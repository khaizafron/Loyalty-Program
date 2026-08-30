import React, { useState, useEffect } from 'react';
import { Voucher, VoucherStatus } from '../../shared/types.js';
import { Badge } from '../components/common/Badge.js';
import { api } from '../services/api.js';
import { Ticket, Search, Filter, RefreshCw, Copy, Check } from 'lucide-react';
import { useToast } from '../components/common/Toast.js';
import { formatCurrency, formatDate } from '../utils/formatters.js';
import { motion } from 'motion/react';

export const AdminVouchersPage: React.FC = () => {
  const { addToast } = useToast();
  const [vouchers, setVouchers] = useState<Voucher[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<VoucherStatus | 'ALL'>('ALL');
  const [isLoading, setIsLoading] = useState(true);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const fetchVouchers = async () => {
    setIsLoading(true);
    try {
      const data = await api.getAllVouchers();
      setVouchers(data);
    } catch (err) {
      console.error('Failed to fetch admin vouchers:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchVouchers();
  }, []);

  const handleCopyCode = (voucher: Voucher) => {
    navigator.clipboard.writeText(voucher.code);
    setCopiedId(voucher.id);
    addToast({
      type: 'info',
      title: 'Code Copied',
      message: `Voucher ${voucher.code} copied to clipboard.`
    });
    setTimeout(() => setCopiedId(null), 2000);
  };

  const filteredVouchers = vouchers.filter((v) => {
    const query = searchQuery.toLowerCase();
    const matchesSearch =
      v.code.toLowerCase().includes(query) ||
      (v.title && v.title.toLowerCase().includes(query)) ||
      (v.merchant_name && v.merchant_name.toLowerCase().includes(query)) ||
      (v.user?.email && v.user.email.toLowerCase().includes(query)) ||
      (v.user?.name && v.user.name.toLowerCase().includes(query)) ||
      v.user_id.toLowerCase().includes(query);
    const matchesStatus = statusFilter === 'ALL' || v.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="glass-panel p-6 rounded-3xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-white/80 border border-white/80"
      >
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight font-display flex items-center gap-2.5">
            <div className="p-2 rounded-xl glass-pill text-purple-600">
              <Ticket className="w-5 h-5" />
            </div>
            Issued Vouchers Registry
          </h1>
          <p className="text-xs font-medium text-slate-500 mt-1">
            System-wide registry of all issued loyalty vouchers, user ownership, and redemption statuses.
          </p>
        </div>

        <motion.button
          onClick={fetchVouchers}
          disabled={isLoading}
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl glass-pill hover:bg-white/80 text-slate-700 text-xs font-bold transition-all shadow-2xs shrink-0 cursor-pointer"
        >
          <RefreshCw className={`w-4 h-4 text-purple-600 ${isLoading ? 'animate-spin' : ''}`} />
          <span>Refresh Registry</span>
        </motion.button>
      </motion.div>

      {/* Filter & Search */}
      <div className="glass-panel p-4 rounded-2xl border border-white/80 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3 bg-white/70">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search code, title, merchant, or member..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-3.5 py-2 text-xs rounded-xl glass-input text-slate-900 focus:outline-none focus:ring-2 focus:ring-purple-500/50"
          />
        </div>

        <div className="flex items-center gap-1.5 w-full sm:w-auto overflow-x-auto">
          <span className="text-xs font-bold text-slate-500 mr-1 flex items-center gap-1">
            <Filter className="w-3.5 h-3.5 text-purple-500" /> Status:
          </span>
          {(['ALL', 'ACTIVE', 'REDEEMED', 'EXPIRED'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                statusFilter === st
                  ? 'bg-purple-600 text-white shadow-xs'
                  : 'glass-pill text-slate-600 hover:text-slate-900 hover:bg-white/80'
              }`}
            >
              {st === 'ALL' ? 'All' : st}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="glass-panel rounded-3xl border border-white/80 shadow-xs overflow-hidden bg-white/85">
        {isLoading ? (
          <div className="p-12 text-center text-xs font-medium text-slate-500">Loading vouchers registry...</div>
        ) : filteredVouchers.length === 0 ? (
          <div className="p-12 text-center text-xs font-medium text-slate-500">
            No issued vouchers match the selected filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-purple-50/60 border-b border-purple-100 text-purple-900 uppercase tracking-wider font-extrabold text-[11px]">
                <tr>
                  <th className="px-5 py-3.5">Voucher Code</th>
                  <th className="px-5 py-3.5">Title &amp; Value</th>
                  <th className="px-5 py-3.5">Recipient Member</th>
                  <th className="px-5 py-3.5">Linked Receipt ID</th>
                  <th className="px-5 py-3.5">Expiry Date</th>
                  <th className="px-5 py-3.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredVouchers.map((voucher) => (
                  <tr key={voucher.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-extrabold text-indigo-950 glass-input px-2.5 py-1 rounded-lg border border-indigo-200/60">
                          {voucher.code}
                        </span>
                        <button
                          onClick={() => handleCopyCode(voucher)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-purple-600 hover:bg-purple-50 transition-colors cursor-pointer"
                          title="Copy Code"
                        >
                          {copiedId === voucher.id ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="font-extrabold text-slate-900">{voucher.title}</div>
                      <div className="text-emerald-700 font-mono font-extrabold">
                        {formatCurrency(voucher.discount_amount)}
                      </div>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="font-bold text-slate-800">
                        {voucher.user?.name || voucher.user?.email || 'Member'}
                      </div>
                      <div className="text-[10px] text-slate-400 font-mono">
                        ID: {voucher.user_id.slice(0, 8)}...
                      </div>
                    </td>
                    <td className="px-5 py-3.5 font-mono text-[11px] text-slate-500 font-semibold">
                      {voucher.receipt_id ? `${voucher.receipt_id.slice(0, 8)}...` : 'Direct Award'}
                    </td>
                    <td className="px-5 py-3.5 text-slate-600 font-semibold">
                      {formatDate(voucher.expires_at)}
                    </td>
                    <td className="px-5 py-3.5">
                      <Badge status={voucher.status} size="sm" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

