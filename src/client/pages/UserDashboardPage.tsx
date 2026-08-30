import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext.js';
import { StatCard } from '../components/common/StatCard.js';
import { Badge } from '../components/common/Badge.js';
import { VoucherCard } from '../components/vouchers/VoucherCard.js';
import { ReceiptViewerModal } from '../components/receipts/ReceiptViewerModal.js';
import { Receipt, Voucher, DashboardStats } from '../../shared/types.js';
import { api } from '../services/api.js';
import { formatCurrency, formatDate } from '../utils/formatters.js';
import { motion } from 'motion/react';
import {
  Receipt as ReceiptIcon,
  Ticket,
  DollarSign,
  TrendingUp,
  Upload,
  ArrowRight,
  Clock,
  Eye
} from 'lucide-react';

interface UserDashboardPageProps {
  onOpenUploadModal: () => void;
  onNavigateTab: (tab: string) => void;
}

export const UserDashboardPage: React.FC<UserDashboardPageProps> = ({
  onOpenUploadModal,
  onNavigateTab
}) => {
  const { user } = useAuth();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [recentReceipts, setRecentReceipts] = useState<Receipt[]>([]);
  const [activeVouchers, setActiveVouchers] = useState<Voucher[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Modal inspection states
  const [inspectReceipt, setInspectReceipt] = useState<Receipt | null>(null);

  const loadDashboardData = async () => {
    setIsLoading(true);
    try {
      const [statsData, receiptsData, vouchersData] = await Promise.all([
        api.getStats(),
        api.getMyReceipts(),
        api.getMyVouchers()
      ]);
      setStats(statsData);
      setRecentReceipts(receiptsData.slice(0, 3));
      setActiveVouchers(vouchersData.filter(v => v.status === 'ACTIVE').slice(0, 2));
    } catch (err) {
      console.error('Failed to load dashboard data:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadDashboardData();
  }, []);

  if (isLoading) {
    return <div className="p-12 text-center text-xs font-medium text-slate-500">Loading dashboard...</div>;
  }

  const welcomeName = user?.name || 'Member';

  return (
    <div className="space-y-6">
      {/* Welcome banner */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="relative rounded-3xl overflow-hidden glass-panel p-6 shadow-lg bg-white/80 border border-white/80"
      >
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight font-display">
              Welcome back, {welcomeName}!
            </h1>
            <p className="text-xs font-semibold text-slate-500 mt-1">
              Upload purchase receipts to collect cashback reward vouchers.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenUploadModal}
            className="glass-button-primary px-4 py-2.5 rounded-xl text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 shadow-xs shrink-0 self-start sm:self-auto cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            Upload New Receipt
          </button>
        </div>
      </motion.div>

      {/* Counters Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <StatCard
          title="Pending Receipts"
          value={stats?.pendingReceipts || 0}
          icon={<Clock className="w-5 h-5 text-indigo-600" />}
        />
        <StatCard
          title="Approved Receipts"
          value={stats?.approvedReceipts || 0}
          icon={<ReceiptIcon className="w-5 h-5 text-emerald-600" />}
        />
        <StatCard
          title="Available Vouchers"
          value={stats?.activeVouchers || 0}
          icon={<Ticket className="w-5 h-5 text-violet-600" />}
        />
      </div>

      {/* Main sections layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Receipts Queue (Left 2 cols) */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-slate-800 tracking-tight uppercase flex items-center gap-1.5">
              <ReceiptIcon className="w-4 h-4 text-slate-500" />
              Recent Receipt Submissions
            </h3>
            <button
              type="button"
              onClick={() => onNavigateTab('receipts')}
              className="text-[11px] font-bold text-indigo-600 hover:text-indigo-800 inline-flex items-center gap-1"
            >
              View History <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          <div className="glass-panel border border-slate-200/80 rounded-2xl overflow-hidden shadow-xs bg-white">
            {recentReceipts.length === 0 ? (
              <div className="p-12 text-center">
                <ReceiptIcon className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                <p className="text-xs font-bold text-slate-700">No Receipts Submitted</p>
                <p className="text-xs text-slate-400 mt-0.5">
                  Click Upload New Receipt above to get started.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {recentReceipts.map((receipt) => (
                  <div
                    key={receipt.id}
                    className="p-4 flex items-center justify-between gap-4 hover:bg-slate-50/60 transition-colors"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[11px] font-bold text-slate-500">{receipt.order_id}</span>
                        <Badge status={receipt.status} />
                      </div>
                      <h4 className="text-xs font-bold text-slate-800 mt-1 truncate">{receipt.merchant_name}</h4>
                      <p className="text-[10px] text-slate-500 mt-0.5">Submitted {formatDate(receipt.submitted_at || receipt.created_at)}</p>
                    </div>

                    <div className="text-right shrink-0 flex items-center gap-3">
                      <div>
                        <div className="text-xs font-mono font-bold text-slate-900">{formatCurrency(receipt.amount)}</div>
                        <div className="text-[9px] text-slate-400 font-semibold">{receipt.currency}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setInspectReceipt(receipt)}
                        className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:text-slate-800 hover:bg-slate-50 transition-all cursor-pointer"
                        title="View Details"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Active Vouchers (Right 1 col) */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-slate-800 tracking-tight uppercase flex items-center gap-1.5">
              <Ticket className="w-4 h-4 text-slate-500" />
              Active Vouchers
            </h3>
            <button
              type="button"
              onClick={() => onNavigateTab('vouchers')}
              className="text-[11px] font-bold text-indigo-600 hover:text-indigo-800 inline-flex items-center gap-1"
            >
              Go to Wallet <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          <div className="space-y-3">
            {activeVouchers.length === 0 ? (
              <div className="glass-panel rounded-2xl border border-white/80 p-8 text-center bg-white/80">
                <Ticket className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                <p className="text-xs font-bold text-slate-700">No Active Vouchers</p>
                <p className="text-xs text-slate-400 mt-0.5">
                  Approved receipts automatically grant reward vouchers here.
                </p>
              </div>
            ) : (
              activeVouchers.map((voucher) => (
                <VoucherCard
                  key={voucher.id}
                  voucher={voucher}
                />
              ))
            )}
          </div>
        </div>
      </div>

      {/* Inspector Modal */}
      <ReceiptViewerModal
        receipt={inspectReceipt}
        isOpen={Boolean(inspectReceipt)}
        onClose={() => setInspectReceipt(null)}
      />
    </div>
  );
};
