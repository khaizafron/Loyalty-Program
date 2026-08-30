import pg from 'pg';
import { Receipt, ReceiptStatus, User, UserWithPassword, Voucher } from '../../shared/types.js';
import { getDatabaseUrl, getSeedUsers, type SeedUserConfig } from '../config/env.js';
import { generateSalt, generateUUID, hashPassword, verifyPassword } from '../utils/crypto.js';
import { AppError } from '../utils/errors.js';
import { createPool } from './pool.js';
import { runMigrations } from './migrate.js';

function hasPgCode(error: unknown, code: string): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && (error as { code?: string }).code === code;
}

function asNumeric(value: unknown): number {
  return Number(value);
}

export class Database {
  private pool: pg.Pool | null = null;
  private isInitialized = false;
  private initPromise: Promise<void> | null = null;
  private rowLocks: Set<string> = new Set();

  public async init(): Promise<void> {
    if (this.isInitialized && this.pool) {
      return;
    }

    const connectionString = getDatabaseUrl();
    this.pool = createPool(connectionString);

    try {
      await this.pool.query('SELECT 1;');
      await runMigrations(this.pool);
      await this.seedDefaultData(this.pool);
      this.isInitialized = true;
    } catch (error) {
      await this.close().catch(() => undefined);
      throw this.wrapDatabaseError(error, 'DATABASE_CONNECTION_ERROR', 'Failed to initialize PostgreSQL connection.');
    }
  }

  /**
   * Returns the initialised pg.Pool for direct SQL access (used by the
   * migration/seed CLIs and database-level tests). Initialises on demand.
   */
  public async getPool(): Promise<pg.Pool> {
    return this.ensureReady();
  }

  private async seedDefaultData(pool: pg.Pool): Promise<void> {
    const seedUsers = getSeedUsers();
    const adminUser = await this.upsertSeedUser(pool, seedUsers[0]);
    await this.upsertSeedUser(pool, seedUsers[1]);
    await this.upsertSeedUser(pool, seedUsers[2]);

  }

  private async upsertSeedUser(pool: pg.Pool, seedUser: SeedUserConfig): Promise<UserWithPassword> {
    const normalizedEmail = seedUser.email.trim().toLowerCase();
    const existing = await pool.query<UserWithPassword>(
      'SELECT * FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1;',
      [normalizedEmail]
    );

    if (existing.rows[0]) {
      const current = existing.rows[0];
      const passwordMatches = await verifyPassword(seedUser.password, current.password_hash, current.password_salt);

      if (!passwordMatches) {
        // Only update password if it differs; never touch user-editable profile fields.
        const passwordSalt = generateSalt();
        const passwordHash = await hashPassword(seedUser.password, passwordSalt);
        const updated = await pool.query<UserWithPassword>(
          `UPDATE users
           SET password_hash = $1,
               password_salt = $2,
               updated_at = NOW()
           WHERE id = $3
           RETURNING *;`,
          [passwordHash, passwordSalt, current.id]
        );
        return updated.rows[0];
      }

      // User exists and password matches: leave profile data (name, phone, role) untouched.
      return current;
    }

    const passwordSalt = generateSalt();
    const passwordHash = await hashPassword(seedUser.password, passwordSalt);
    const inserted = await pool.query<UserWithPassword>(
      `INSERT INTO users (id, email, name, phone, role, password_hash, password_salt, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), NOW())
       RETURNING *;`,
      [seedUser.id, normalizedEmail, seedUser.name, seedUser.phone, seedUser.role, passwordHash, passwordSalt]
    );

    return inserted.rows[0];
  }

  private async ensureReady(): Promise<pg.Pool> {
    if (!this.initPromise) {
      this.initPromise = this.init();
    }

    try {
      await this.initPromise;
    } catch (error) {
      this.initPromise = null;
      throw error;
    }

    if (!this.pool) {
      throw new AppError('DATABASE_ERROR', 'Database pool is not initialized.', 500);
    }

    return this.pool;
  }

  public async close(): Promise<void> {
    const pool = this.pool;
    this.pool = null;
    this.isInitialized = false;
    this.initPromise = null;

    if (pool) {
      await pool.end();
    }
  }

  public async resetForTests(): Promise<void> {
    await this.close();
  }

  public async acquireLock(key: string): Promise<() => void> {
    while (this.rowLocks.has(key)) {
      await new Promise((resolve) => setTimeout(resolve, 5));
    }

    this.rowLocks.add(key);
    return () => {
      this.rowLocks.delete(key);
    };
  }

  public async findUserByEmail(email: string): Promise<UserWithPassword | null> {
    const pool = await this.ensureReady();
    const res = await pool.query<UserWithPassword>(
      'SELECT * FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1;',
      [email.trim().toLowerCase()]
    );
    return res.rows[0] ? { ...res.rows[0] } : null;
  }

  public async findUserByPhone(phone: string): Promise<UserWithPassword | null> {
    const pool = await this.ensureReady();
    const res = await pool.query<UserWithPassword>(
      'SELECT * FROM users WHERE phone = $1 LIMIT 1;',
      [phone.trim()]
    );
    return res.rows[0] ? { ...res.rows[0] } : null;
  }

  public async findUserById(id: string): Promise<UserWithPassword | null> {
    const pool = await this.ensureReady();
    const res = await pool.query<UserWithPassword>('SELECT * FROM users WHERE id = $1 LIMIT 1;', [id]);
    return res.rows[0] ? { ...res.rows[0] } : null;
  }

  public async createUser(userData: Omit<UserWithPassword, 'id' | 'created_at' | 'updated_at'>): Promise<UserWithPassword> {
    const pool = await this.ensureReady();
    const normalizedEmail = userData.email ? userData.email.trim().toLowerCase() : null;

    try {
      const res = await pool.query<UserWithPassword>(
        `INSERT INTO users (id, email, name, phone, role, password_hash, password_salt, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), NOW())
         RETURNING *;`,
        [
          `usr_${generateUUID()}`,
          normalizedEmail,
          userData.name.trim(),
          userData.phone || null,
          userData.role === 'ADMIN' ? 'ADMIN' : 'USER',
          userData.password_hash,
          userData.password_salt
        ]
      );

      return res.rows[0];
    } catch (error) {
      if (hasPgCode(error, '23505')) {
        // Distinguish which unique constraint fired so API callers get an
        // accurate conflict message (email vs phone).
        const detail = typeof error === 'object' && error !== null && 'detail' in error
          ? String((error as { detail?: string }).detail || '')
          : '';
        if (detail.includes('phone') || (!normalizedEmail && userData.phone)) {
          throw new AppError('PHONE_CONFLICT', `User with phone "${userData.phone}" already exists.`, 409);
        }
        throw new AppError('EMAIL_CONFLICT', `User with email "${normalizedEmail}" already exists.`, 409);
      }

      throw this.wrapDatabaseError(error, 'DATABASE_ERROR', 'Failed to create user.');
    }
  }

  public async updateUser(id: string, updates: { name?: string; phone?: string | null; email?: string }): Promise<User> {
    const pool = await this.ensureReady();
    const user = await this.findUserById(id);
    if (!user) {
      throw new AppError('USER_NOT_FOUND', 'User not found.', 404);
    }

    let newEmail = user.email;
    if (updates.email !== undefined && updates.email.trim() !== '') {
      const normalizedEmail = updates.email.trim().toLowerCase();
      if (!normalizedEmail.includes('@') || !normalizedEmail.includes('.')) {
        throw new AppError('INVALID_INPUT', 'Please provide a valid email address.', 400);
      }
      newEmail = normalizedEmail;
    }

    const newName = updates.name !== undefined ? updates.name.trim() : user.name;

    let newPhone: string | null = user.phone ?? null;
    if (updates.phone !== undefined) {
      const normalizedPhone = updates.phone === null ? '' : updates.phone.replace(/[\s\-()]/g, '');
      if (normalizedPhone === '') {
        newPhone = null;
      } else {
        if (!/^\+?[0-9]{8,15}$/.test(normalizedPhone)) {
          throw new AppError('INVALID_INPUT', 'Please provide a valid phone number (8-15 digits, optional leading +).', 400);
        }
        newPhone = normalizedPhone;
      }
    }

    try {
      const res = await pool.query<User>(
        `UPDATE users
         SET name = $1, phone = $2, email = $3, updated_at = NOW()
         WHERE id = $4
         RETURNING id, email, name, phone, role, created_at, updated_at;`,
        [newName, newPhone, newEmail, id]
      );

      return res.rows[0];
    } catch (error) {
      if (hasPgCode(error, '23505')) {
        const detail = typeof error === 'object' && error !== null && 'detail' in error
          ? String((error as { detail?: string }).detail || '')
          : '';
        if (detail.includes('phone') || (updates.phone !== undefined && updates.email === undefined)) {
          throw new AppError('PHONE_CONFLICT', `An account with phone "${newPhone}" already exists.`, 409);
        }
        throw new AppError('EMAIL_CONFLICT', `An account with email "${newEmail}" already exists.`, 409);
      }

      throw this.wrapDatabaseError(error, 'DATABASE_ERROR', 'Failed to update user.');
    }
  }

  public async createReceipt(data: {
    user_id: string;
    order_id: string;
    merchant_name: string;
    amount: number;
    currency?: string;
    purchase_date: string;
    file_path?: string;
    image_url: string;
    image_mime_type: string;
  }): Promise<Receipt> {
    const pool = await this.ensureReady();

    const user = await this.findUserById(data.user_id);
    if (!user) {
      throw new AppError('USER_NOT_FOUND', `User ${data.user_id} does not exist.`, 404);
    }

    if (!data.order_id || data.order_id.trim().length === 0) {
      throw new AppError('INVALID_INPUT', 'Order ID is required and cannot be empty.', 400);
    }

    if (!data.amount || Number(data.amount) <= 0) {
      throw new AppError('INVALID_INPUT', 'Receipt amount must be strictly greater than 0.', 400);
    }

    const res = await pool.query<Receipt>(
      `INSERT INTO receipts (
         id, user_id, order_id, merchant_name, amount, currency,
         purchase_date, receipt_date, file_path, image_url, image_mime_type,
         status, submitted_at, created_at, updated_at
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, 'PENDING', NOW(), NOW(), NOW())
       RETURNING *;`,
      [
        `rec_${generateUUID()}`,
        data.user_id,
        data.order_id.trim(),
        data.merchant_name.trim(),
        Number(data.amount),
        data.currency || 'MYR',
        data.purchase_date,
        data.purchase_date,
        data.file_path || data.image_url,
        data.image_url,
        data.image_mime_type
      ]
    );

    return {
      ...res.rows[0],
      amount: asNumeric(res.rows[0].amount)
    };
  }

  public async findReceiptById(id: string): Promise<Receipt | null> {
    const pool = await this.ensureReady();
    const res = await pool.query<any>(
      `SELECT r.*,
              u.email AS user_email,
              u.name AS user_name,
              u.phone AS user_phone,
              v.id AS voucher_id,
              v.code AS voucher_code,
              v.title AS voucher_title,
              v.description AS voucher_description,
              v.discount_amount AS voucher_discount_amount,
              v.discount_type AS voucher_discount_type,
              v.status AS voucher_status,
              v.expires_at AS voucher_expires_at,
              v.created_at AS voucher_created_at,
              v.updated_at AS voucher_updated_at
       FROM receipts r
       LEFT JOIN users u ON r.user_id = u.id
       LEFT JOIN vouchers v ON v.receipt_id = r.id
       WHERE r.id = $1
       LIMIT 1;`,
      [id]
    );

    const row = res.rows[0];
    if (!row) {
      return null;
    }

    return {
      ...row,
      amount: asNumeric(row.amount),
      user: { id: row.user_id, name: row.user_name, email: row.user_email, phone: row.user_phone },
      voucher: row.voucher_id
        ? {
            id: row.voucher_id,
            user_id: row.user_id,
            receipt_id: row.id,
            code: row.voucher_code,
            title: row.voucher_title,
            description: row.voucher_description,
            discount_amount: asNumeric(row.voucher_discount_amount),
            discount_type: row.voucher_discount_type,
            status: row.voucher_status,
            expires_at: row.voucher_expires_at,
            created_at: row.voucher_created_at,
            updated_at: row.voucher_updated_at
          }
        : null
    };
  }

  public async findReceiptByUserAndOrderId(userId: string, orderId: string): Promise<Receipt | null> {
    const pool = await this.ensureReady();
    const res = await pool.query<any>(
      `SELECT * FROM receipts 
       WHERE user_id = $1 AND order_id = $2 
       LIMIT 1;`,
      [userId, orderId]
    );

    const row = res.rows[0];
    if (!row) {
      return null;
    }

    return {
      ...row,
      amount: asNumeric(row.amount)
    };
  }


  public async findReceiptsByUserId(userId: string): Promise<Receipt[]> {
    const pool = await this.ensureReady();
    const res = await pool.query<any>(
      `SELECT r.*,
              u.email AS user_email,
              u.name AS user_name,
              u.phone AS user_phone,
              v.id AS voucher_id,
              v.code AS voucher_code,
              v.title AS voucher_title,
              v.description AS voucher_description,
              v.discount_amount AS voucher_discount_amount,
              v.discount_type AS voucher_discount_type,
              v.status AS voucher_status,
              v.expires_at AS voucher_expires_at,
              v.created_at AS voucher_created_at,
              v.updated_at AS voucher_updated_at
       FROM receipts r
       LEFT JOIN users u ON r.user_id = u.id
       LEFT JOIN vouchers v ON v.receipt_id = r.id
       WHERE r.user_id = $1
       ORDER BY r.created_at DESC;`,
      [userId]
    );

    return res.rows.map((row: any) => ({
      ...row,
      amount: asNumeric(row.amount),
      user: { id: row.user_id, name: row.user_name, email: row.user_email, phone: row.user_phone },
      voucher: row.voucher_id
        ? {
            id: row.voucher_id,
            user_id: row.user_id,
            receipt_id: row.id,
            code: row.voucher_code,
            title: row.voucher_title,
            description: row.voucher_description,
            discount_amount: asNumeric(row.voucher_discount_amount),
            discount_type: row.voucher_discount_type,
            status: row.voucher_status,
            expires_at: row.voucher_expires_at,
            created_at: row.voucher_created_at,
            updated_at: row.voucher_updated_at
          }
        : null
    }));
  }

  public async findAllReceipts(statusFilter?: ReceiptStatus): Promise<Receipt[]> {
    const pool = await this.ensureReady();
    let query = `
      SELECT r.*,
             u.email AS user_email,
             u.name AS user_name,
             u.phone AS user_phone,
             v.id AS voucher_id,
             v.code AS voucher_code,
             v.title AS voucher_title,
             v.description AS voucher_description,
             v.discount_amount AS voucher_discount_amount,
             v.discount_type AS voucher_discount_type,
             v.status AS voucher_status,
             v.expires_at AS voucher_expires_at,
             v.created_at AS voucher_created_at,
             v.updated_at AS voucher_updated_at
      FROM receipts r
      LEFT JOIN users u ON r.user_id = u.id
      LEFT JOIN vouchers v ON v.receipt_id = r.id
    `;
    const params: unknown[] = [];

    if (statusFilter) {
      query += ' WHERE r.status = $1';
      params.push(statusFilter);
    }

    query += ' ORDER BY r.created_at DESC;';

    const res = await pool.query<any>(query, params);

    return res.rows.map((row: any) => ({
      ...row,
      amount: asNumeric(row.amount),
      user: { id: row.user_id, name: row.user_name, email: row.user_email, phone: row.user_phone },
      voucher: row.voucher_id
        ? {
            id: row.voucher_id,
            user_id: row.user_id,
            receipt_id: row.id,
            code: row.voucher_code,
            title: row.voucher_title,
            description: row.voucher_description,
            discount_amount: asNumeric(row.voucher_discount_amount),
            discount_type: row.voucher_discount_type,
            status: row.voucher_status,
            expires_at: row.voucher_expires_at,
            created_at: row.voucher_created_at,
            updated_at: row.voucher_updated_at
          }
        : null
    }));
  }

  public async approveReceiptTransaction(
    receiptId: string,
    adminId: string,
    voucherDetails: {
      code: string;
      title: string;
      description: string;
      discount_amount: number;
      discount_type: 'FIXED' | 'PERCENTAGE';
      expiresInDays?: number;
    }
  ): Promise<{ receipt: Receipt; voucher: Voucher }> {
    const releaseLock = await this.acquireLock(`receipt_lock_${receiptId}`);
    const pool = await this.ensureReady();
    const client = await pool.connect();

    try {
      await client.query('BEGIN;');

      const receiptRes = await client.query<Receipt>('SELECT * FROM receipts WHERE id = $1 FOR UPDATE;', [receiptId]);
      if (!receiptRes.rows[0]) {
        throw new AppError('NOT_FOUND', 'Receipt not found.', 404);
      }

      const receipt = receiptRes.rows[0];
      if (receipt.status === 'APPROVED') {
        throw new AppError('DUPLICATE_APPROVAL_ERROR', 'DUPLICATE_APPROVAL_ERROR: Receipt has already been processed and issued a voucher.', 409);
      }
      if (receipt.status === 'REJECTED') {
        throw new AppError('INVALID_STATE_TRANSITION', 'Cannot approve a rejected receipt.', 422);
      }
      if (receipt.status !== 'PENDING') {
        throw new AppError('INVALID_STATE_TRANSITION', `Receipt is in ${receipt.status} status.`, 422);
      }

      const updatedReceiptRes = await client.query<Receipt>(
        `UPDATE receipts
         SET status = 'APPROVED', rejection_reason = NULL, reviewed_by = $1, reviewed_at = NOW(), updated_at = NOW()
         WHERE id = $2
         RETURNING *;`,
        [adminId, receiptId]
      );

      const voucherRes = await client.query<Voucher>(
        `INSERT INTO vouchers (
           id, user_id, receipt_id, code, title, description,
           discount_amount, discount_type, status, expires_at, created_at, updated_at
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'ACTIVE', NOW() + ($9 || ' days')::INTERVAL, NOW(), NOW())
         RETURNING *;`,
        [
          `vch_${generateUUID()}`,
          receipt.user_id,
          receiptId,
          voucherDetails.code,
          voucherDetails.title,
          voucherDetails.description,
          voucherDetails.discount_amount,
          voucherDetails.discount_type,
          String(voucherDetails.expiresInDays || 45)
        ]
      );
      await client.query('COMMIT;');

      return {
        receipt: {
          ...updatedReceiptRes.rows[0],
          amount: asNumeric(updatedReceiptRes.rows[0].amount)
        },
        voucher: {
          ...voucherRes.rows[0],
          discount_amount: asNumeric(voucherRes.rows[0].discount_amount)
        }
      };
    } catch (error) {
      await client.query('ROLLBACK;').catch(() => undefined);

      if (hasPgCode(error, '23505')) {
        throw new AppError('DUPLICATE_APPROVAL_ERROR', 'DUPLICATE_APPROVAL_ERROR: Receipt has already been processed and issued a voucher.', 409);
      }

      if (error instanceof AppError) {
        throw error;
      }

      throw this.wrapDatabaseError(error, 'DATABASE_ERROR', 'Failed to approve receipt.');
    } finally {
      client.release();
      releaseLock();
    }
  }

  public async rejectReceiptTransaction(receiptId: string, adminId: string, rejectionReason: string): Promise<Receipt> {
    const releaseLock = await this.acquireLock(`receipt_lock_${receiptId}`);
    const pool = await this.ensureReady();
    const client = await pool.connect();

    try {
      await client.query('BEGIN;');

      const receiptRes = await client.query<Receipt>('SELECT * FROM receipts WHERE id = $1 FOR UPDATE;', [receiptId]);
      if (!receiptRes.rows[0]) {
        throw new AppError('NOT_FOUND', 'Receipt not found.', 404);
      }

      const receipt = receiptRes.rows[0];
      if (receipt.status === 'APPROVED') {
        throw new AppError('INVALID_STATE_TRANSITION', 'Cannot reject an already approved receipt.', 422);
      }
      if (receipt.status === 'REJECTED') {
        throw new AppError('INVALID_STATE_TRANSITION', 'Receipt is already rejected.', 422);
      }
      if (receipt.status !== 'PENDING') {
        throw new AppError('INVALID_STATE_TRANSITION', `Receipt is in ${receipt.status} status.`, 422);
      }

      const updatedReceiptRes = await client.query<Receipt>(
        `UPDATE receipts
         SET status = 'REJECTED', rejection_reason = $1, reviewed_by = $2, reviewed_at = NOW(), updated_at = NOW()
         WHERE id = $3
         RETURNING *;`,
        [rejectionReason.trim(), adminId, receiptId]
      );
      await client.query('COMMIT;');
      return {
        ...updatedReceiptRes.rows[0],
        amount: asNumeric(updatedReceiptRes.rows[0].amount)
      };
    } catch (error) {
      await client.query('ROLLBACK;').catch(() => undefined);

      if (error instanceof AppError) {
        throw error;
      }

      throw this.wrapDatabaseError(error, 'DATABASE_ERROR', 'Failed to reject receipt.');
    } finally {
      client.release();
      releaseLock();
    }
  }

  public async findVouchersByUserId(userId: string): Promise<Voucher[]> {
    const pool = await this.ensureReady();
    const res = await pool.query<any>(
      `SELECT v.*,
              r.order_id,
              r.merchant_name,
              r.amount AS purchase_amount,
              r.purchase_date,
              u.email AS user_email,
              u.name AS user_name
       FROM vouchers v
       LEFT JOIN receipts r ON v.receipt_id = r.id
       LEFT JOIN users u ON v.user_id = u.id
       WHERE v.user_id = $1
       ORDER BY v.created_at DESC;`,
      [userId]
    );

    return res.rows.map((row: any) => ({
      ...row,
      discount_amount: asNumeric(row.discount_amount),
      purchase_amount: row.purchase_amount !== null && row.purchase_amount !== undefined ? asNumeric(row.purchase_amount) : undefined,
      user: { id: row.user_id, name: row.user_name, email: row.user_email }
    }));
  }

  public async findAllVouchers(): Promise<Voucher[]> {
    const pool = await this.ensureReady();
    const res = await pool.query<any>(
      `SELECT v.*,
              r.order_id,
              r.merchant_name,
              r.amount AS purchase_amount,
              r.purchase_date,
              u.email AS user_email,
              u.name AS user_name
       FROM vouchers v
       LEFT JOIN receipts r ON v.receipt_id = r.id
       LEFT JOIN users u ON v.user_id = u.id
       ORDER BY v.created_at DESC;`
    );

    return res.rows.map((row: any) => ({
      ...row,
      discount_amount: asNumeric(row.discount_amount),
      purchase_amount: row.purchase_amount !== null && row.purchase_amount !== undefined ? asNumeric(row.purchase_amount) : undefined,
      user: { id: row.user_id, name: row.user_name, email: row.user_email }
    }));
  }

  public async findVoucherById(id: string): Promise<Voucher | null> {
    const pool = await this.ensureReady();
    const res = await pool.query<any>(
      `SELECT v.*,
              r.order_id,
              r.merchant_name,
              r.amount AS purchase_amount,
              r.purchase_date,
              u.email AS user_email,
              u.name AS user_name
       FROM vouchers v
       LEFT JOIN receipts r ON v.receipt_id = r.id
       LEFT JOIN users u ON v.user_id = u.id
       WHERE v.id = $1
       LIMIT 1;`,
      [id]
    );

    const row = res.rows[0];
    if (!row) {
      return null;
    }

    return {
      ...row,
      discount_amount: asNumeric(row.discount_amount),
      purchase_amount: row.purchase_amount !== null && row.purchase_amount !== undefined ? asNumeric(row.purchase_amount) : undefined,
      user: { id: row.user_id, name: row.user_name, email: row.user_email }
    };
  }





  public async getStats(userId?: string) {
    const pool = await this.ensureReady();

    let receiptStatsQuery = `
      SELECT
        COUNT(*) AS total_receipts,
        COUNT(*) FILTER (WHERE status = 'PENDING') AS pending_receipts,
        COUNT(*) FILTER (WHERE status = 'APPROVED') AS approved_receipts,
        COUNT(*) FILTER (WHERE status = 'REJECTED') AS rejected_receipts,
        COALESCE(SUM(amount) FILTER (WHERE status = 'APPROVED'), 0) AS total_approved_spend
      FROM receipts
    `;

    let voucherStatsQuery = `
      SELECT
        COUNT(*) AS total_vouchers,
        COUNT(*) FILTER (WHERE status = 'ACTIVE') AS active_vouchers,
        COUNT(*) FILTER (WHERE status = 'REDEEMED') AS redeemed_vouchers,
        COALESCE(SUM(discount_amount), 0) AS total_voucher_value
      FROM vouchers
    `;

    const params: unknown[] = [];
    if (userId) {
      receiptStatsQuery += ' WHERE user_id = $1';
      voucherStatsQuery += ' WHERE user_id = $1';
      params.push(userId);
    }

    const [receiptStats, voucherStats] = await Promise.all([
      pool.query<any>(receiptStatsQuery, params),
      pool.query<any>(voucherStatsQuery, params)
    ]);

    const receipts = receiptStats.rows[0];
    const vouchers = voucherStats.rows[0];
    const totalApprovedSpend = Number.parseFloat(receipts.total_approved_spend || '0');
    const totalVoucherValue = Number.parseFloat(vouchers.total_voucher_value || '0');

    return {
      totalReceipts: Number.parseInt(receipts.total_receipts || '0', 10),
      pendingReceipts: Number.parseInt(receipts.pending_receipts || '0', 10),
      approvedReceipts: Number.parseInt(receipts.approved_receipts || '0', 10),
      rejectedReceipts: Number.parseInt(receipts.rejected_receipts || '0', 10),
      totalVouchers: Number.parseInt(vouchers.total_vouchers || '0', 10),
      activeVouchers: Number.parseInt(vouchers.active_vouchers || '0', 10),
      redeemedVouchers: Number.parseInt(vouchers.redeemed_vouchers || '0', 10),
      totalApprovedValue: Number(totalApprovedSpend.toFixed(2)),
      totalVoucherValue: Number(totalVoucherValue.toFixed(2)),
      totalApprovedSpend: Number(totalApprovedSpend.toFixed(2)),
      totalRewardValue: Number(totalVoucherValue.toFixed(2))
    };
  }

  private wrapDatabaseError(error: unknown, code: string, message: string): AppError {
    if (error instanceof AppError) {
      return error;
    }

    if (error instanceof Error) {
      return new AppError(code, error.message || message, 500);
    }

    return new AppError(code, message, 500);
  }
}

export const db = new Database();
