import { Router } from 'express';
import { AuthController } from '../controllers/authController.js';
import { UserController } from '../controllers/userController.js';
import { ReceiptController } from '../controllers/receiptController.js';
import { VoucherController } from '../controllers/voucherController.js';
import { AdminController } from '../controllers/adminController.js';
import { StatsController } from '../controllers/statsController.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';

export const apiRouter = Router();

// Health Check
apiRouter.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    project: 'Loyalty Program Web Application',
    author: 'Khairulanuar Khaidir',
    timestamp: new Date().toISOString()
  });
});

// Authentication Routes
const authRoutes = Router();
authRoutes.post('/register', AuthController.register);
authRoutes.post('/login', AuthController.login);
authRoutes.post('/logout', requireAuth, AuthController.logout);
authRoutes.get('/me', requireAuth, AuthController.me);
apiRouter.use('/auth', authRoutes);

// Current User Routes (/api/me)
apiRouter.get('/me', requireAuth, UserController.getProfile);
apiRouter.patch('/me', requireAuth, UserController.updateProfile);

// User Receipt Routes (/api/receipts)
const receiptRoutes = Router();
receiptRoutes.post('/', requireAuth, ReceiptController.submit);
receiptRoutes.get('/', requireAuth, ReceiptController.getMyReceipts);
receiptRoutes.get('/my', requireAuth, ReceiptController.getMyReceipts);
receiptRoutes.get('/:id', requireAuth, ReceiptController.getById);
receiptRoutes.get('/:receiptId', requireAuth, ReceiptController.getById);
apiRouter.use('/receipts', receiptRoutes);


// User Voucher Routes (/api/vouchers)
const voucherRoutes = Router();
voucherRoutes.get('/', requireAuth, VoucherController.getMyVouchers);
voucherRoutes.get('/my', requireAuth, VoucherController.getMyVouchers);
voucherRoutes.get('/:id', requireAuth, VoucherController.getById);
apiRouter.use('/vouchers', voucherRoutes);

// Admin Routes (Strictly Protected by requireAdmin RBAC)
const adminRoutes = Router();
adminRoutes.get('/stats', requireAdmin, StatsController.getStats);
adminRoutes.get('/receipts', requireAdmin, AdminController.getReceiptsQueue);
adminRoutes.get('/receipts/:id', requireAdmin, AdminController.getReceiptById);
adminRoutes.get('/receipts/:receiptId', requireAdmin, AdminController.getReceiptById);
adminRoutes.post('/receipts/:id/approve', requireAdmin, AdminController.approveReceipt);
adminRoutes.post('/receipts/:receiptId/approve', requireAdmin, AdminController.approveReceipt);
adminRoutes.post('/receipts/:id/reject', requireAdmin, AdminController.rejectReceipt);
adminRoutes.post('/receipts/:receiptId/reject', requireAdmin, AdminController.rejectReceipt);
adminRoutes.get('/vouchers', requireAdmin, AdminController.getAllVouchers);
apiRouter.use('/admin', adminRoutes);

// Global Stats
const statsRoutes = Router();
statsRoutes.get('/', requireAuth, StatsController.getStats);
apiRouter.use('/stats', statsRoutes);
