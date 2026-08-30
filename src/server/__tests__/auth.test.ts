import './helpers/testEnv.js';
import { AuthService } from '../services/authService.js';
import { db } from '../db/index.js';
import { verifyPassword, verifyToken } from '../utils/crypto.js';
import { AuthController } from '../controllers/authController.js';
import { AppError } from '../utils/errors.js';
import { createMockResponse } from './helpers/testEnv.js';

export async function runAuthTests(): Promise<{ name: string; passed: boolean; error?: string }[]> {
  const results: { name: string; passed: boolean; error?: string }[] = [];

  // Test 0: Public registration cannot self-assign ADMIN role
  try {
    const originalRegister = AuthService.register;
    let receivedRole: unknown = '__unset__';
    AuthService.register = (async (payload: any) => {
      receivedRole = payload.role;
      return {
        token: 'token',
        user: {
          id: 'usr_test',
          email: payload.email,
          name: payload.name,
          phone: payload.phone || null,
          role: 'USER',
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        }
      };
    }) as typeof AuthService.register;

    const req: any = {
      body: {
        email: 'role-escalation@example.com',
        password: 'StrongPassword123!',
        name: 'Role Escalation',
        role: 'ADMIN'
      }
    };
    const res = createMockResponse();

    await AuthController.register(req, res as any);
    AuthService.register = originalRegister;

    if (res.statusCode !== 201) {
      throw new Error(`Expected 201, got ${res.statusCode}`);
    }

    if (receivedRole !== undefined) {
      throw new Error('Public registration forwarded a client-supplied role.');
    }

    results.push({ name: 'Auth - Public Registration Rejects Client Role Escalation', passed: true });
  } catch (err: any) {
    results.push({ name: 'Auth - Public Registration Rejects Client Role Escalation', passed: false, error: err.message });
  }

  // Test 0b: Login controller must not map infrastructure failures to 401
  try {
    const originalLogin = AuthService.login;
    AuthService.login = (async () => {
      throw new AppError('DATABASE_ERROR', 'Database connection failed.', 500);
    }) as typeof AuthService.login;

    const req: any = { body: { email: 'admin@loyaltypro.com', password: 'AdminPassword123!' } };
    const res = createMockResponse();

    await AuthController.login(req, res as any);
    AuthService.login = originalLogin;

    if (res.statusCode !== 500) {
      throw new Error(`Expected 500 for infrastructure failure, got ${res.statusCode}`);
    }

    const body = res.body as any;
    if (body?.error?.code !== 'DATABASE_ERROR') {
      throw new Error(`Expected DATABASE_ERROR code, got ${body?.error?.code}`);
    }

    results.push({ name: 'Auth - Login Preserves Database Failures as Server Errors', passed: true });
  } catch (err: any) {
    results.push({ name: 'Auth - Login Preserves Database Failures as Server Errors', passed: false, error: err.message });
  }

  // Test 1: User Registration
  try {
    const email = `test_user_${Date.now()}@example.com`;
    const regResult = await AuthService.register({
      email,
      name: 'Test Tester',
      password: 'StrongPassword123!',
      role: 'USER'
    });

    if (!regResult.token || !regResult.user || regResult.user.email !== email) {
      throw new Error('Registration did not return expected user payload');
    }
    if (regResult.user.role !== 'USER') {
      throw new Error(`Expected role USER, got ${regResult.user.role}`);
    }

    // Verify password is not plaintext
    const dbUser = await db.findUserById(regResult.user.id);
    if (!dbUser || dbUser.password_hash === 'StrongPassword123!') {
      throw new Error('Password was stored in plaintext or user missing');
    }

    // Verify token validity
    const verified = verifyToken(regResult.token);
    if (!verified || verified.userId !== regResult.user.id) {
      throw new Error('JWT token verification failed');
    }

    results.push({ name: 'Auth - Successful User Registration & Password Hashing', passed: true });
  } catch (err: any) {
    results.push({ name: 'Auth - Successful User Registration & Password Hashing', passed: false, error: err.message });
  }

  // Test 2: Reject Duplicate Email Registration
  try {
    const email = 'duplicate_test@example.com';
    await AuthService.register({ email, name: 'First User', password: 'Password123!' });

    let duplicateRejected = false;
    try {
      await AuthService.register({ email, name: 'Second User', password: 'Password123!' });
    } catch {
      duplicateRejected = true;
    }

    if (!duplicateRejected) {
      throw new Error('System allowed duplicate email registration');
    }

    results.push({ name: 'Auth - Reject Duplicate Email Registration', passed: true });
  } catch (err: any) {
    results.push({ name: 'Auth - Reject Duplicate Email Registration', passed: false, error: err.message });
  }

  // Test 3: Login Authentication
  try {
    const email = `login_test_${Date.now()}@example.com`;
    const pass = 'CorrectPassword99!';
    await AuthService.register({ email, name: 'Login User', password: pass });

    const loginRes = await AuthService.login({ email, password: pass });
    if (!loginRes.token || loginRes.user.email !== email) {
      throw new Error('Login failed with valid credentials');
    }

    let invalidRejected = false;
    try {
      await AuthService.login({ email, password: 'WrongPassword!' });
    } catch {
      invalidRejected = true;
    }

    if (!invalidRejected) {
      throw new Error('System allowed login with invalid password');
    }

    results.push({ name: 'Auth - Password Verification & Invalid Credentials Rejection', passed: true });
  } catch (err: any) {
    results.push({ name: 'Auth - Password Verification & Invalid Credentials Rejection', passed: false, error: err.message });
  }

  // Test 3b: Seeded admin and member credentials authenticate
  try {
    const adminLogin = await AuthService.login({
      email: 'admin@loyaltypro.com',
      password: 'AdminPassword123!'
    });
    const memberLogin = await AuthService.login({
      email: 'khairul@loyaltypro.com',
      password: 'UserPassword123!'
    });

    if (adminLogin.user.role !== 'ADMIN') {
      throw new Error(`Expected seeded admin role ADMIN, got ${adminLogin.user.role}`);
    }

    if (memberLogin.user.role !== 'USER') {
      throw new Error(`Expected seeded member role USER, got ${memberLogin.user.role}`);
    }

    results.push({ name: 'Auth - Seeded Member and Admin Credentials Login Successfully', passed: true });
  } catch (err: any) {
    results.push({ name: 'Auth - Seeded Member and Admin Credentials Login Successfully', passed: false, error: err.message });
  }

  // Test 4: Profile Email & Phone Update with Conflict Guard
  try {
    const email1 = `profile1_${Date.now()}@example.com`;
    const user1 = await AuthService.register({ email: email1, name: 'Profile User 1', password: 'Password123!' });

    const email2 = `profile2_${Date.now()}@example.com`;
    await AuthService.register({ email: email2, name: 'Profile User 2', password: 'Password123!' });

    const newEmail = `profile1_updated_${Date.now()}@example.com`;
    const updated = await db.updateUser(user1.user.id, {
      name: 'Updated Name',
      phone: '+60129998888',
      email: newEmail
    });

    if (updated.email !== newEmail || updated.name !== 'Updated Name' || updated.phone !== '+60129998888') {
      throw new Error('User profile update failed to update fields');
    }

    // Try updating user1's email to user2's email (must fail)
    let duplicateRejected = false;
    try {
      await db.updateUser(user1.user.id, { email: email2 });
    } catch (err: any) {
      if (err.message.includes('already exists')) {
        duplicateRejected = true;
      }
    }

    if (!duplicateRejected) {
      throw new Error('System allowed updating profile to an already taken email address');
    }

    results.push({ name: 'User Profile - Email, Name, Phone Update & Duplicate Email Guard', passed: true });
  } catch (err: any) {
    results.push({ name: 'User Profile - Email, Name, Phone Update & Duplicate Email Guard', passed: false, error: err.message });
  }

  // Test 5: Phone-only registration, phone login, duplicate phone guard (PDF §3.1)
  try {
    const phone = `+601${Date.now().toString().slice(-9)}`;
    const regResult = await AuthService.register({
      phone,
      name: 'Phone Member',
      password: 'Password123!'
    });

    if (!regResult.token || regResult.user.role !== 'USER') {
      throw new Error('Phone-only registration failed to return a USER account with a JWT.');
    }
    if (regResult.user.phone !== phone) {
      throw new Error('Phone number was not stored on the account.');
    }

    // Login using the phone number as the identifier (via the `email` field,
    // matching the frontend contract).
    const loginRes = await AuthService.login({ email: phone, password: 'Password123!' });
    if (loginRes.user.phone !== phone) {
      throw new Error('Login with phone number identifier failed.');
    }

    // Duplicate phone registration must be rejected with 409.
    let duplicateRejected = false;
    try {
      await AuthService.register({ phone, name: 'Phone Clone', password: 'Password123!' });
    } catch (err: any) {
      duplicateRejected = err.statusCode === 409;
    }
    if (!duplicateRejected) {
      throw new Error('Duplicate phone registration was not rejected with 409.');
    }

    // Registration without BOTH email and phone must fail.
    let noIdentifierBlocked = false;
    try {
      await AuthService.register({ name: 'No Contact', password: 'Password123!' });
    } catch (err: any) {
      noIdentifierBlocked = err.statusCode === 400;
    }
    if (!noIdentifierBlocked) {
      throw new Error('Registration without email and phone was not rejected.');
    }

    // Cleanup so reruns stay deterministic (phone-only users have NULL email
    // and would not be caught by the email-based purge).
    const pool = await db.getPool();
    await pool.query('DELETE FROM users WHERE phone = $1', [phone]);

    results.push({ name: 'Auth - Phone-Only Registration, Phone Login & Duplicate Phone Guard', passed: true });
  } catch (err: any) {
    results.push({ name: 'Auth - Phone-Only Registration, Phone Login & Duplicate Phone Guard', passed: false, error: err.message });
  }

  return results;
}

if (process.argv.some(arg => arg.includes('auth.test'))) {
  process.env.NODE_ENV = 'test';
  runAuthTests().then(res => {
    console.log('AUTH TEST RESULTS:', JSON.stringify(res, null, 2));
    process.exit(res.every(r => r.passed) ? 0 : 1);
  }).catch(err => {
    console.error('AUTH TEST ERROR:', err);
    process.exit(1);
  });
}
