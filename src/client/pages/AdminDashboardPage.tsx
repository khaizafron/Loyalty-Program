import React, { useState, useEffect } from 'react';
import { StatCard } from '../components/common/StatCard.js';
import { ReceiptReviewQueue } from '../components/admin/ReceiptReviewQueue.js';
import { Receipt, DashboardStats } from '../../shared/types.js';
import { api } from '../services/api.js';
import { formatCurrency } from '../utils/formatters.js';
import { motion } from 'motion/react';
import {
  DollarSign,
  Ticket,
  Clock,
  TrendingUp
} from 'lucide-react';

interface AdminDashboardPageProps {
  onNavigateTab: (tab: string) => void;
}

export const AdminDashboardPage: React.FC<AdminDashboardPageProps> = ({ onNavigateTab }) => {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [receipts, setReceipts] = useState<Receipt[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const loadAdminData = async () => {
    setIsLoading(true);
    try {
      const [statsData, receiptsData] = await Promise.all([
        api.getStats(),
        api.getAdminReceipts()
      ]);
      setStats(statsData);
      setReceipts(receiptsData);
    } catch (err) {
      console.error('Failed to fetch admin dashboard data:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadAdminData();
  }, []);

  const pendingCount = receipts.filter((r) => r.status === 'PENDING').length;

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="glass-panel rounded-3xl p-6 shadow-lg flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 bg-white/80 border border-white/80 relative overflow-hidden"
      >
        <div className="relative z-10">
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight font-display">
              Administrator Control Center
            </h1>
            <span className="px-3 py-1 rounded-full text-xs font-extrabold bg-purple-500/10 text-purple-900 border border-purple-300/60 backdrop-blur-xs">
              Admin Role
            </span>
          </div>
          <p className="text-xs font-medium text-slate-500 mt-1">
            Review pending customer receipt claims, enforce single-voucher invariant, and audit rewards.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0 relative z-10">
          <div className="px-4 py-2.5 rounded-xl text-xs font-extrabold bg-purple-600 text-white shadow-md shadow-purple-600/20 flex items-center gap-2">
            <span>Pending Review Queue ({pendingCount})</span>
          </div>
        </div>
      </motion.div>

      {/* Metric Cards */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, delay: 0.05 }}
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
      >
        <StatCard
          id="stat-admin-pending"
          title="Pending Review Queue"
          value={stats?.pendingReceipts || 0}
          subtitle={
            (stats?.pendingReceipts || 0) > 0 ? 'Requires administrative action' : 'All receipts reviewed'
          }
          icon={<Clock className="w-5 h-5 text-amber-600" />}
          trend={
            (stats?.pendingReceipts || 0) > 0
              ? { text: 'Action required', positive: false }
              : { text: 'Queue clear', positive: true }
          }
        />
        <StatCard
          id="stat-admin-approved-spend"
          title="Total Approved Spend"
          value={formatCurrency(stats?.totalApprovedSpend || 0)}
          subtitle="System-wide customer receipt volume"
          icon={<DollarSign className="w-5 h-5 text-indigo-600" />}
        />
        <StatCard
          id="stat-admin-vouchers"
          title="Total Vouchers Issued"
          value={stats?.totalVouchers || 0}
          subtitle={`${stats?.activeVouchers || 0} currently active`}
          icon={<Ticket className="w-5 h-5 text-emerald-600" />}
          trend={{ text: '1:1 Invariant enforced', positive: true }}
        />
        <StatCard
          id="stat-admin-reward-payout"
          title="Total Reward Payout"
          value={formatCurrency(stats?.totalRewardValue || 0)}
          subtitle="Total cashback granted to members"
          icon={<TrendingUp className="w-5 h-5 text-purple-600" />}
        />
      </motion.div>

      {/* Main Queue Section */}
      <ReceiptReviewQueue receipts={receipts} onRefresh={loadAdminData} />
    </div>
  );
};
