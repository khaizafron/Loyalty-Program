import { db } from '../db/index.js';
import { generateSalt, hashPassword, verifyPassword, signToken } from '../utils/crypto.js';
import { User, AuthResponse, UserRole, UserWithPassword } from '../../shared/types.js';
import { AppError } from '../utils/errors.js';

export class AuthService {
  public static async register(data: {
    email?: string;
    password: string;
    name: string;
    phone?: string;
    role?: UserRole;
  }): Promise<AuthResponse> {
    const emailRaw = data.email?.trim().toLowerCase();
    const email = emailRaw && emailRaw.length > 0 ? emailRaw : null;
    const name = data.name?.trim();
    const password = data.password;
    const phoneRaw = data.phone ? data.phone.replace(/[\s\-()]/g, '') : '';
    const phone = phoneRaw.length > 0 ? phoneRaw : null;

    // Assessment PDF §3.1: registration via email address OR phone number.
    if (!email && !phone) {
      throw new AppError('INVALID_INPUT', 'Please provide an email address or a phone number.', 400);
    }

    if (email && (!email.includes('@') || !email.includes('.'))) {
      throw new AppError('INVALID_INPUT', 'Please provide a valid email address.', 400);
    }

    if (phone && !/^\+?[0-9]{8,15}$/.test(phone)) {
      throw new AppError('INVALID_INPUT', 'Please provide a valid phone number (8-15 digits, optional leading +).', 400);
    }

    if (!name || name.length < 2) {
      throw new AppError('INVALID_INPUT', 'Name must be at least 2 characters long.', 400);
    }

    if (!password || password.length < 8) {
      throw new AppError('INVALID_INPUT', 'Password must be at least 8 characters long.', 400);
    }

    if (email) {
      const existing = await db.findUserByEmail(email);
      if (existing) {
        throw new AppError('EMAIL_CONFLICT', 'An account with this email address already exists.', 409);
      }
    }

    if (phone) {
      const existingByPhone = await db.findUserByPhone(phone);
      if (existingByPhone) {
        throw new AppError('PHONE_CONFLICT', 'An account with this phone number already exists.', 409);
      }
    }

    const salt = generateSalt();
    const hash = await hashPassword(password, salt);
    // Public registration (AuthController) never forwards `role`, so API
    // signups always create USER accounts. Server-side callers (test suites,
    // seed tooling) may provision ADMIN accounts explicitly.
    const role: UserRole = data.role === 'ADMIN' ? 'ADMIN' : 'USER';

    const newUser = await db.createUser({
      email,
      name,
      phone,
      role,
      password_hash: hash,
      password_salt: salt
    });

    const token = signToken({
      userId: newUser.id,
      email: newUser.email,
      role: newUser.role
    });

    const userClean: User = {
      id: newUser.id,
      email: newUser.email,
      name: newUser.name,
      phone: newUser.phone,
      role: newUser.role,
      created_at: newUser.created_at,
      updated_at: newUser.updated_at
    };

    return { token, user: userClean };
  }

  public static async login(credentials: { email?: string; phone?: string; password: string }): Promise<AuthResponse> {
    // The identifier may be an email address or a phone number (PDF §3.1).
    // The frontend keeps the historical `email` field name; an explicit
    // `phone` field is also accepted.
    const identifier = (credentials.email || credentials.phone || '').trim();
    const password = credentials.password;

    if (!identifier || !password) {
      throw new AppError('INVALID_INPUT', 'Email (or phone number) and password are required.', 400);
    }

    let user: UserWithPassword | null = null;
    if (identifier.includes('@')) {
      user = await db.findUserByEmail(identifier.toLowerCase());
    } else {
      user = await db.findUserByPhone(identifier.replace(/[\s\-()]/g, ''));
    }
    if (!user) {
      throw new AppError('INVALID_CREDENTIALS', 'Invalid email or password.', 401);
    }

    const isMatch = await verifyPassword(password, user.password_hash, user.password_salt);
    if (!isMatch) {
      throw new AppError('INVALID_CREDENTIALS', 'Invalid email or password.', 401);
    }

    const token = signToken({
      userId: user.id,
      email: user.email,
      role: user.role
    });

    const userClean: User = {
      id: user.id,
      email: user.email,
      name: user.name,
      phone: user.phone,
      role: user.role,
      created_at: user.created_at,
      updated_at: user.updated_at
    };

    return { token, user: userClean };
  }

  public static async getCurrentUser(userId: string): Promise<User | null> {
    const user = await db.findUserById(userId);
    if (!user) return null;

    return {
      id: user.id,
      email: user.email,
      name: user.name,
      phone: user.phone,
      role: user.role,
      created_at: user.created_at,
      updated_at: user.updated_at
    };
  }
}
