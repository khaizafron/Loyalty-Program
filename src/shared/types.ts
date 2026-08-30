export type UserRole = 'USER' | 'ADMIN';

export type ReceiptStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export type VoucherStatus = 'ACTIVE' | 'REDEEMED' | 'EXPIRED';

export interface User {
  id: string;
  name: string;
  email: string | null;
  phone?: string | null;
  role: UserRole;
  created_at: string;
  updated_at: string;
}

export interface UserWithPassword extends User {
  password_hash: string;
  password_salt: string;
}

export interface Receipt {
  id: string;
  user_id: string;
  order_id: string;
  merchant_name: string;
  amount: number;
  currency: string;
  purchase_date: string;
  receipt_date?: string;
  file_path?: string;
  image_url: string;
  image_mime_type: string;
  status: ReceiptStatus;
  rejection_reason?: string | null;
  reviewed_by?: string | null;
  reviewed_at?: string | null;
  submitted_at?: string;
  created_at: string;
  updated_at: string;
  // Joined fields
  user_email?: string;
  user_name?: string;
  user?: { id: string; name: string; email: string; phone?: string | null } | null;
  voucher?: Voucher | null;
}

export interface Voucher {
  id: string;
  user_id: string;
  receipt_id: string;
  code: string;
  title: string;
  description: string;
  discount_amount: number;
  discount_type: 'FIXED' | 'PERCENTAGE';
  status: VoucherStatus;
  expires_at: string;
  redeemed_at?: string | null;
  created_at: string;
  updated_at: string;
  // Joined fields
  order_id?: string;
  merchant_name?: string;
  purchase_amount?: number;
  purchase_date?: string;
  user_email?: string;
  user_name?: string;
  user?: { id: string; name: string; email: string } | null;
}


export interface DashboardStats {
  totalReceipts: number;
  pendingReceipts: number;
  approvedReceipts: number;
  rejectedReceipts: number;
  totalVouchers: number;
  activeVouchers: number;
  redeemedVouchers: number;
  totalApprovedValue: number;
  totalVoucherValue: number;
  totalApprovedSpend?: number;
  totalRewardValue?: number;
}

export interface AuthResponse {
  token: string;
  user: User;
}

export interface ApiSuccessResponse<T = any> {
  success: true;
  data: T;
  message?: string;
}

export interface ApiErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
  } | string;
}

export type ApiResponse<T = any> = ApiSuccessResponse<T> | ApiErrorResponse;
