import {
  User,
  Receipt,
  Voucher,
  DashboardStats,
  AuthResponse,
  ReceiptStatus
} from '../../shared/types.js';

const API_BASE = '/api';

class ApiService {
  private getToken(): string | null {
    return localStorage.getItem('loyalty_auth_token');
  }

  private async request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const token = this.getToken();
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(options.headers as Record<string, string> || {})
    };

    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const response = await fetch(`${API_BASE}${endpoint}`, {
      ...options,
      headers
    });

    let json: any = null;
    try {
      json = await response.json();
    } catch {
      throw new Error(`Server returned HTTP ${response.status}: ${response.statusText}`);
    }

    if (!response.ok || (json && json.success === false)) {
      const errorMsg =
        (typeof json?.error === 'string' ? json.error : json?.error?.message) ||
        `Request failed with status ${response.status}`;
      const err = new Error(errorMsg) as any;
      err.code = json?.error?.code || json?.code;
      err.status = response.status;
      throw err;
    }

    return json.data !== undefined ? json.data : json;
  }

  // --- Auth ---
  public async login(credentials: { email: string; password: string }): Promise<AuthResponse> {
    return this.request<AuthResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(credentials)
    });
  }

  public async register(data: {
    email: string;
    password: string;
    name: string;
    phone?: string;
    role?: 'USER' | 'ADMIN';
  }): Promise<AuthResponse> {
    return this.request<AuthResponse>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  }

  public async logout(): Promise<void> {
    try {
      await this.request<{ success: boolean }>('/auth/logout', {
        method: 'POST'
      });
    } catch {
      // Ignore network failures on logout
    }
  }

  public async getMe(): Promise<User> {
    return this.request<User>('/me');
  }

  public async updateProfile(data: { name?: string; phone?: string }): Promise<User> {
    return this.request<User>('/me', {
      method: 'PATCH',
      body: JSON.stringify(data)
    });
  }

  // --- Receipts (User) ---
  public async getMyReceipts(): Promise<Receipt[]> {
    return this.request<Receipt[]>('/receipts');
  }

  public async submitReceipt(data: {
    order_id?: string;
    merchant_name?: string;
    amount: number;
    currency?: string;
    purchase_date: string;
    file_path?: string;
    image_url: string;
    image_mime_type: string;
  }): Promise<Receipt> {
    return this.request<Receipt>('/receipts', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  }

  public async getReceiptById(id: string): Promise<Receipt> {
    return this.request<Receipt>(`/receipts/${id}`);
  }


  // --- Vouchers (User) ---
  public async getMyVouchers(): Promise<Voucher[]> {
    return this.request<Voucher[]>('/vouchers');
  }

  public async getVoucherById(id: string): Promise<Voucher> {
    return this.request<Voucher>(`/vouchers/${id}`);
  }


  // --- Admin API ---
  public async getAdminStats(): Promise<DashboardStats> {
    return this.request<DashboardStats>('/admin/stats');
  }

  public async getAdminReceipts(status?: ReceiptStatus): Promise<Receipt[]> {
    const query = status ? `?status=${status}` : '';
    return this.request<Receipt[]>(`/admin/receipts${query}`);
  }

  public async getAdminReceiptById(id: string): Promise<Receipt> {
    return this.request<Receipt>(`/admin/receipts/${id}`);
  }

  public async approveReceipt(
    id: string,
    options?: { discount_amount?: number; title?: string; description?: string }
  ): Promise<{ receipt: Receipt; voucher: Voucher }> {
    return this.request<{ receipt: Receipt; voucher: Voucher }>(`/admin/receipts/${id}/approve`, {
      method: 'POST',
      body: JSON.stringify(options || {})
    });
  }

  public async rejectReceipt(id: string, reason: string): Promise<Receipt> {
    return this.request<Receipt>(`/admin/receipts/${id}/reject`, {
      method: 'POST',
      body: JSON.stringify({ reason })
    });
  }

  public async getAllVouchers(): Promise<Voucher[]> {
    return this.request<Voucher[]>('/admin/vouchers');
  }


  // --- User Stats ---
  public async getStats(): Promise<DashboardStats> {
    return this.request<DashboardStats>('/stats');
  }
}

export const api = new ApiService();
