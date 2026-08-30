import React, { useState, useEffect } from 'react';
import { Voucher, VoucherStatus } from '../../shared/types.js';
import { VoucherCard } from '../components/vouchers/VoucherCard.js';
import { api } from '../services/api.js';
import { formatCurrency } from '../utils/formatters.js';
import { Ticket, Search, Filter } from 'lucide-react';
import { motion } from 'motion/react';

export const UserVouchersPage: React.FC = () => {
  const [vouchers, setVouchers] = useState<Voucher[]>([]);
  const [statusFilter, setStatusFilter] = useState<VoucherStatus | 'ALL'>('ACTIVE');
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  const fetchVouchers = async () => {
    setIsLoading(true);
    try {
      const data = await api.getMyVouchers();
      setVouchers(data);
    } catch (err) {
      console.error('Failed to fetch vouchers:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchVouchers();
  }, []);

  const filteredVouchers = vouchers.filter((v) => {
    const query = searchQuery.toLowerCase();
    const matchesSearch =
      v.code.toLowerCase().includes(query) ||
      (v.title && v.title.toLowerCase().includes(query)) ||
      (v.merchant_name && v.merchant_name.toLowerCase().includes(query));
    const matchesStatus = statusFilter === 'ALL' || v.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const activeVouchers = vouchers.filter((v) => v.status === 'ACTIVE');
  const redeemedVouchers = vouchers.filter((v) => v.status === 'REDEEMED');

  const activeTotalValue = activeVouchers.reduce((acc, v) => acc + v.discount_amount, 0);
  const redeemedTotalValue = redeemedVouchers.reduce((acc, v) => acc + v.discount_amount, 0);
  const totalEarnedValue = vouchers.reduce((acc, v) => acc + v.discount_amount, 0);

  const summaryStats = [
    { label: 'Active Rewards', value: formatCurrency(activeTotalValue), accent: 'text-emerald-700' },
    { label: 'Available Vouchers', value: String(activeVouchers.length), accent: 'text-indigo-700' },
    { label: 'Redeemed Rewards', value: formatCurrency(redeemedTotalValue), accent: 'text-slate-700' },
    { label: 'Total Rewards Earned', value: formatCurrency(totalEarnedValue), accent: 'text-violet-700' }
  ];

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
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight font-display flex items-center gap-2.5">
            <div className="p-2 rounded-xl glass-pill text-emerald-600">
              <Ticket className="w-5 h-5" />
            </div>
            Voucher Wallet
          </h1>
          <p className="text-xs font-medium text-slate-500 mt-1">
            Your earned cashback reward vouchers. Use in-store or online during checkout.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 w-full sm:w-auto relative z-10">
          {summaryStats.map((s) => (
            <div
              key={s.label}
              className="rounded-2xl bg-white border border-slate-200 px-4 py-3 shadow-xs min-w-[110px]"
            >
              <div className="text-[10px] uppercase font-bold text-slate-500 tracking-wider leading-tight">{s.label}</div>
              <div className={`text-lg font-extrabold font-mono leading-tight tracking-tight mt-1 ${s.accent}`}>
                {s.value}
              </div>
            </div>
          ))}
        </div>
      </motion.div>

      {/* Filter & Search Bar */}
      <div className="glass-panel p-4 rounded-2xl border border-white/80 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3 bg-white/70">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            id="search-user-vouchers"
            type="text"
            placeholder="Search voucher code or merchant..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-3.5 py-2 text-xs rounded-xl glass-input text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
          />
        </div>

        <div className="flex items-center gap-1.5 w-full sm:w-auto">
          <span className="text-xs font-bold text-slate-500 mr-1 flex items-center gap-1">
            <Filter className="w-3.5 h-3.5 text-indigo-500" /> Status:
          </span>
          {(['ACTIVE', 'REDEEMED', 'ALL'] as const).map((st) => (
            <button
              key={st}
              id={`voucher-filter-${st.toLowerCase()}`}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                statusFilter === st
                  ? 'glass-button-primary text-white shadow-xs'
                  : 'glass-pill text-slate-600 hover:text-slate-900 hover:bg-white/80'
              }`}
            >
              {st === 'ACTIVE' ? 'Active Vouchers' : st === 'REDEEMED' ? 'Redeemed' : 'All Vouchers'}
            </button>
          ))}
        </div>
      </div>

      {/* Vouchers Grid */}
      {isLoading ? (
        <div className="p-12 text-center text-xs font-medium text-slate-500">Loading vouchers...</div>
      ) : filteredVouchers.length === 0 ? (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-3xl border border-slate-200 bg-white p-14 text-center shadow-sm"
        >
          <div className="mx-auto mb-4 w-16 h-16 rounded-2xl bg-gradient-to-br from-indigo-50 to-violet-50 border border-indigo-100 flex items-center justify-center">
            {searchQuery ? <Search className="w-7 h-7 text-indigo-300" /> : <Ticket className="w-7 h-7 text-indigo-300" />}
          </div>
          <h4 className="text-base font-extrabold text-slate-800 font-display">
            {searchQuery ? 'No matching vouchers' : statusFilter === 'REDEEMED' ? 'No redeemed rewards yet' : 'No vouchers yet'}
          </h4>
          <p className="text-xs text-slate-500 mt-1.5 max-w-xs mx-auto leading-relaxed">
            {searchQuery
              ? `Nothing matched "${searchQuery}". Try a different code or merchant name.`
              : statusFilter === 'REDEEMED'
              ? 'Redeemed rewards will appear here once you use a voucher in-store.'
              : 'Submit a purchase receipt and, once approved, your cashback reward will appear here as a collectible pass.'}
          </p>
        </motion.div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredVouchers.map((voucher, i) => (
            <VoucherCard
              key={voucher.id}
              voucher={voucher}
              index={i}
            />
          ))}
        </div>
      )}
    </div>
  );
};
