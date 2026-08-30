import 'dotenv/config';
import { AppError } from '../utils/errors.js';

const DEFAULT_PORT = 3000;
const DEFAULT_NODE_ENV = 'development';

export function getRequiredEnv(name: 'DATABASE_URL' | 'JWT_SECRET'): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new AppError('CONFIG_ERROR', `Missing required environment variable: ${name}`, 500);
  }
  return value;
}

export function getPort(): number {
  const raw = process.env.PORT?.trim();
  if (!raw) {
    return DEFAULT_PORT;
  }

  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed <= 0 || parsed > 65535) {
    throw new AppError('CONFIG_ERROR', 'PORT must be a valid TCP port number.', 500);
  }

  return parsed;
}

export function getNodeEnv(): string {
  return process.env.NODE_ENV?.trim() || DEFAULT_NODE_ENV;
}

export function getJwtSecret(): string {
  return getRequiredEnv('JWT_SECRET');
}

export function getDatabaseUrl(): string {
  return getRequiredEnv('DATABASE_URL');
}

/**
 * Server-side OCR provider configuration (OCR.space compatible).
 * Returns undefined when not configured; OCR is optional and the app must
 * gracefully fall back to manual receipt entry.
 */
export function getOcrApiKey(): string | undefined {
  return process.env.OCR_SPACE_API_KEY?.trim() || undefined;
}

export function getOcrApiUrl(): string {
  return process.env.OCR_API_URL?.trim() || 'https://api.ocr.space/parse/image';
}

export function getMaxFileSizeBytes(): number {
  const raw = process.env.MAX_FILE_SIZE_BYTES?.trim();
  if (!raw) {
    return 5 * 1024 * 1024;
  }

  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new AppError('CONFIG_ERROR', 'MAX_FILE_SIZE_BYTES must be a positive integer.', 500);
  }

  return parsed;
}

export interface SeedUserConfig {
  id: string;
  email: string;
  name: string;
  phone: string;
  role: 'USER' | 'ADMIN';
  password: string;
}

export function getSeedUsers(): SeedUserConfig[] {
  return [
    {
      id: 'usr_admin_001',
      email: process.env.DEFAULT_ADMIN_EMAIL?.trim().toLowerCase() || 'admin@loyaltypro.com',
      name: 'System Administrator',
      phone: '+60123456789',
      role: 'ADMIN',
      password: process.env.DEFAULT_ADMIN_PASSWORD || 'AdminPassword123!'
    },
    {
      id: 'usr_user_001',
      email: process.env.DEFAULT_MEMBER_EMAIL?.trim().toLowerCase() || 'khairul@loyaltypro.com',
      name: 'Khairulanuar Khaidir',
      phone: '+60198765432',
      role: 'USER',
      password: process.env.DEFAULT_MEMBER_PASSWORD || 'UserPassword123!'
    },
    {
      id: 'usr_user_002',
      email: process.env.DEFAULT_SECOND_MEMBER_EMAIL?.trim().toLowerCase() || 'sarah@loyaltypro.com',
      name: 'Sarah Tan',
      phone: '+60112233445',
      role: 'USER',
      password: process.env.DEFAULT_SECOND_MEMBER_PASSWORD || 'UserPassword123!'
    }
  ];
}
