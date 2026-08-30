import React, { useState, useEffect } from 'react';
import { Receipt, ReceiptStatus } from '../../shared/types.js';
import { Badge } from '../components/common/Badge.js';
import { ReceiptViewerModal } from '../components/receipts/ReceiptViewerModal.js';
import { api } from '../services/api.js';
import { formatCurrency, formatDate } from '../utils/formatters.js';
import { motion } from 'motion/react';
import {
  Receipt as ReceiptIcon,
  Search,
  Filter,
  Eye,
  Upload,
  Clock
} from 'lucide-react';

interface UserReceiptsPageProps {
  onOpenUploadModal: () => void;
}

export const UserReceiptsPage: React.FC<UserReceiptsPageProps> = ({
  onOpenUploadModal
}) => {
  const [receipts, setReceipts] = useState<Receipt[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<ReceiptStatus | 'ALL'>('ALL');
  const [isLoading, setIsLoading] = useState(true);
  const [selectedReceipt, setSelectedReceipt] = useState<Receipt | null>(null);

  const fetchReceipts = async () => {
    setIsLoading(true);
    try {
      const data = await api.getMyReceipts();
      setReceipts(data);
    } catch (err) {
      console.error('Failed to fetch receipts:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchReceipts();
  }, []);

  const filteredReceipts = receipts.filter((r) => {
    const query = searchQuery.toLowerCase();
    const matchesSearch =
      (r.merchant_name && r.merchant_name.toLowerCase().includes(query)) ||
      (r.order_id && r.order_id.toLowerCase().includes(query)) ||
      r.id.toLowerCase().includes(query);
    const matchesStatus = statusFilter === 'ALL' || r.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="glass-panel p-6 rounded-3xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-white/80 border border-white/80"
      >
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight font-display flex items-center gap-2.5">
            <div className="p-2 rounded-xl glass-pill text-indigo-600">
              <ReceiptIcon className="w-5 h-5" />
            </div>
            My Submitted Receipts
          </h1>
          <p className="text-xs font-medium text-slate-500 mt-1">
            Track verification progress and review issued voucher rewards for all your purchases.
          </p>
        </div>

        <motion.button
          id="user-receipts-upload-button"
          type="button"
          onClick={onOpenUploadModal}
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          className="glass-button-primary text-white font-bold text-xs px-5 py-2.5 rounded-xl shadow-md transition-all flex items-center gap-2 shrink-0 cursor-pointer"
        >
          <Upload className="w-4 h-4" />
          <span>Submit Receipt</span>
        </motion.button>
      </motion.div>

      {/* Filter & Search Bar */}
      <div className="glass-panel p-4 rounded-2xl border border-white/80 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3 bg-white/70">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            id="search-user-receipts"
            type="text"
            placeholder="Search merchant, Order ID or receipt ID..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-3.5 py-2 text-xs rounded-xl glass-input text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
          />
        </div>

        <div className="flex items-center gap-1.5 w-full sm:w-auto overflow-x-auto">
          <span className="text-xs font-bold text-slate-500 mr-1 flex items-center gap-1">
            <Filter className="w-3.5 h-3.5 text-indigo-500" /> Status:
          </span>
          {(['ALL', 'PENDING', 'APPROVED', 'REJECTED'] as const).map((st) => (
            <button
              key={st}
              id={`tab-filter-${st.toLowerCase()}`}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                statusFilter === st
                  ? 'glass-button-primary text-white shadow-xs'
                  : 'glass-pill text-slate-600 hover:text-slate-900 hover:bg-white/80'
              }`}
            >
              {st === 'ALL' ? 'All Submissions' : st}
            </button>
          ))}
        </div>
      </div>

      {/* Receipts Table / List */}
      <div className="glass-panel rounded-3xl border border-white/80 shadow-xs overflow-hidden bg-white/85">
        {isLoading ? (
          <div className="p-12 text-center text-xs font-medium text-slate-500">Loading receipts...</div>
        ) : filteredReceipts.length === 0 ? (
          <div className="p-12 text-center">
            <Clock className="w-10 h-10 text-slate-300 mx-auto mb-3" />
            <h4 className="text-sm font-bold text-slate-700 font-display">No Receipts Found</h4>
            <p className="text-xs text-slate-400 mt-1">
              Submit your purchase receipts to earn loyalty reward vouchers.
            </p>
            <button
              onClick={onOpenUploadModal}
              className="mt-4 px-4 py-2 rounded-xl glass-button-emerald text-emerald-900 text-xs font-bold hover:bg-emerald-100/80 transition-all shadow-xs"
            >
              Submit First Receipt
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100/80 border-b border-slate-200/80 text-slate-600 uppercase tracking-wider font-extrabold text-[11px]">
                <tr>
                  <th className="px-5 py-3.5">Preview</th>
                  <th className="px-5 py-3.5">Merchant &amp; Order</th>
                  <th className="px-5 py-3.5">Purchase Date</th>
                  <th className="px-5 py-3.5">Amount</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredReceipts.map((receipt) => (
                  <motion.tr
                    key={receipt.id}
                    whileHover={{ backgroundColor: 'rgba(248, 250, 252, 0.8)' }}
                    className="transition-colors"
                  >
                    <td className="px-5 py-3.5">
                      <div className="w-12 h-14 rounded-xl glass-pill overflow-hidden flex items-center justify-center p-1 border border-slate-200/80">
                        <img
                          src={receipt.image_url}
                          alt={receipt.merchant_name}
                          className="max-w-full max-h-full object-contain"
                        />
                      </div>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="font-extrabold text-slate-900 text-sm">{receipt.merchant_name}</div>
                      <div className="text-[11px] text-slate-500 font-mono">
                        {receipt.order_id ? `Order: ${receipt.order_id}` : `ID: ${receipt.id.slice(0, 8)}...`}
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-slate-600 font-semibold">
                      {formatDate(receipt.purchase_date || receipt.receipt_date)}
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="font-mono font-extrabold text-slate-900 text-sm">
                        {formatCurrency(receipt.amount)}
                      </span>
                    </td>
                    <td className="px-5 py-3.5">
                      <Badge status={receipt.status} size="sm" />
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <button
                        id={`inspect-receipt-${receipt.id}`}
                        type="button"
                        onClick={() => setSelectedReceipt(receipt)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl glass-pill hover:bg-slate-200/60 text-slate-700 text-xs font-bold transition-all shadow-2xs"
                      >
                        <Eye className="w-3.5 h-3.5 text-indigo-600" />
                        Inspect
                      </button>
                    </td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Inspector Modal */}
      <ReceiptViewerModal
        receipt={selectedReceipt}
        isOpen={Boolean(selectedReceipt)}
        onClose={() => setSelectedReceipt(null)}
      />
    </div>
  );
};

