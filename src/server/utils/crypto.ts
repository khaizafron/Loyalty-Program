import crypto from 'crypto';
import { UserRole } from '../../shared/types.js';
import { getJwtSecret } from '../config/env.js';

const KEY_LENGTH = 64;
const DIGEST = 'sha512';

export interface TokenPayload {
  userId: string;
  email: string | null;
  role: UserRole;
  exp: number;
}

export function generateUUID(): string {
  return crypto.randomUUID();
}

export function generateSalt(): string {
  return crypto.randomBytes(16).toString('hex');
}

function getIterations(): number {
  return 100000;
}

export function hashPassword(password: string, salt: string): Promise<string> {
  return new Promise((resolve, reject) => {
    crypto.pbkdf2(password, salt, getIterations(), KEY_LENGTH, DIGEST, (err, derivedKey) => {
      if (err) reject(err);
      else resolve(derivedKey.toString('hex'));
    });
  });
}

export async function verifyPassword(password: string, hash: string, salt: string): Promise<boolean> {
  const computedHash = await hashPassword(password, salt);
  const hashBuf = Buffer.from(hash, 'hex');
  const computedBuf = Buffer.from(computedHash, 'hex');
  if (hashBuf.length !== computedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(hashBuf, computedBuf);
}

export function signToken(payload: Omit<TokenPayload, 'exp'>, expiresInSeconds: number = 86400): string {
  const jwtSecret = getJwtSecret();
  const exp = Math.floor(Date.now() / 1000) + expiresInSeconds;
  const fullPayload: TokenPayload = { ...payload, exp };
  
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const body = Buffer.from(JSON.stringify(fullPayload)).toString('base64url');
  const signature = crypto.createHmac('sha256', jwtSecret).update(`${header}.${body}`).digest('base64url');
  
  return `${header}.${body}.${signature}`;
}

export function verifyToken(token: string): TokenPayload | null {
  try {
    const jwtSecret = getJwtSecret();
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const [header, body, signature] = parts;
    
    const expectedSignature = crypto.createHmac('sha256', jwtSecret).update(`${header}.${body}`).digest('base64url');
    const sigBuf = Buffer.from(signature);
    const expSigBuf = Buffer.from(expectedSignature);
    
    if (sigBuf.length !== expSigBuf.length || !crypto.timingSafeEqual(sigBuf, expSigBuf)) {
      return null;
    }
    
    const payload: TokenPayload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (payload.exp && payload.exp < Math.floor(Date.now() / 1000)) {
      return null; // Expired
    }
    
    return payload;
  } catch {
    return null;
  }
}

export function generateVoucherCode(prefix: string = 'LOYAL'): string {
  const randomChars = crypto.randomBytes(6).toString('hex').toUpperCase();
  const chunk1 = randomChars.slice(0, 4);
  const chunk2 = randomChars.slice(4, 8);
  const chunk3 = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `${prefix}-${chunk1}-${chunk2}-${chunk3}`;
}
