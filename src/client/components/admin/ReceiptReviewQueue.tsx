import React, { useState } from 'react';
import { Receipt, ReceiptStatus } from '../../../shared/types.js';
import { Badge } from '../common/Badge.js';
import { Modal } from '../common/Modal.js';
import { useToast } from '../common/Toast.js';
import { api } from '../../services/api.js';
import { formatCurrency, formatDate } from '../../utils/formatters.js';
import { motion } from 'motion/react';
import { ReceiptImageViewer } from '../receipts/ReceiptImageViewer.js';
import {
  CheckCircle2,
  XCircle,
  Eye,
  Search,
  Filter,
  AlertTriangle,
  Clock
} from 'lucide-react';

interface ReceiptReviewQueueProps {
  receipts: Receipt[];
  onRefresh: () => void;
}

export const ReceiptReviewQueue: React.FC<ReceiptReviewQueueProps> = ({
  receipts,
  onRefresh
}) => {
  const { addToast } = useToast();

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<ReceiptStatus | 'ALL'>('ALL');
  const [selectedReceipt, setSelectedReceipt] = useState<Receipt | null>(null);

  // Review Workbench State
  const [isProcessing, setIsProcessing] = useState(false);
  const [conflictError, setConflictError] = useState<string | null>(null);
  const [customDiscount, setCustomDiscount] = useState<string>('');
  const [rejectionReason, setRejectionReason] = useState('');
  const [showRejectInput, setShowRejectInput] = useState(false);

  const filteredReceipts = receipts.filter((r) => {
    const query = searchQuery.toLowerCase();
    const matchesSearch =
      (r.merchant_name && r.merchant_name.toLowerCase().includes(query)) ||
      (r.order_id && r.order_id.toLowerCase().includes(query)) ||
      r.id.toLowerCase().includes(query) ||
      (r.user?.email && r.user.email.toLowerCase().includes(query)) ||
      (r.user?.name && r.user.name.toLowerCase().includes(query));

    const matchesStatus = statusFilter === 'ALL' || r.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const openReviewModal = (receipt: Receipt) => {
    setSelectedReceipt(receipt);
    setConflictError(null);
    setShowRejectInput(false);
    setRejectionReason('');
    // Suggest 10% reward
    const calculatedReward = Math.max(1.0, Number((receipt.amount * 0.1).toFixed(2)));
    setCustomDiscount(calculatedReward.toString());
  };

  const handleApprove = async () => {
    if (!selectedReceipt) return;
    setIsProcessing(true);
    setConflictError(null);

    try {
      const discount = customDiscount ? parseFloat(customDiscount) : undefined;
      const res = await api.approveReceipt(selectedReceipt.id, {
        discount_amount: discount
      });

      addToast({
        type: 'success',
        title: 'Receipt Approved & Voucher Issued',
        message: `Voucher ${res.voucher.code} (${formatCurrency(res.voucher.discount_amount)}) generated successfully.`
      });

      setSelectedReceipt(null);
      onRefresh();
    } catch (err: any) {
      if (err.code === 'DUPLICATE_APPROVAL_CONFLICT' || err.status === 409) {
        setConflictError('DUPLICATE DETECTED: This receipt was already approved by another process or admin.');
      } else {
        setConflictError(err.message || 'Failed to approve receipt.');
      }
    } finally {
      setIsProcessing(false);
    }
  };

  const handleReject = async () => {
    if (!selectedReceipt) return;
    if (!rejectionReason.trim()) {
      setConflictError('Please enter a specific rejection reason for the member.');
      return;
    }

    setIsProcessing(true);
    setConflictError(null);

    try {
      await api.rejectReceipt(selectedReceipt.id, rejectionReason.trim());
      addToast({
        type: 'info',
        title: 'Receipt Rejected',
        message: `Receipt for ${selectedReceipt.merchant_name} has been rejected. No voucher was issued.`
      });
      setSelectedReceipt(null);
      onRefresh();
    } catch (err: any) {
      setConflictError(err.message || 'Failed to reject receipt.');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Search & Filter Bar */}
      <div className="glass-panel p-4 rounded-2xl border border-white/80 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3 bg-white/70">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            id="admin-search-receipts"
            type="text"
            placeholder="Search merchant, order ID, or member..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-3.5 py-2 text-xs rounded-xl glass-input text-slate-900 focus:outline-none focus:ring-2 focus:ring-purple-500/50"
          />
        </div>

        <div className="flex items-center gap-1.5 w-full sm:w-auto overflow-x-auto">
          <span className="text-xs font-bold text-slate-500 mr-1 flex items-center gap-1">
            <Filter className="w-3.5 h-3.5 text-purple-500" /> Status:
          </span>
          {(['ALL', 'PENDING', 'APPROVED', 'REJECTED'] as const).map((st) => (
            <button
              key={st}
              id={`filter-${st.toLowerCase()}`}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                statusFilter === st
                  ? 'bg-purple-600 text-white shadow-xs'
                  : 'glass-pill text-slate-600 hover:text-slate-900 hover:bg-white/80'
              }`}
            >
              {st === 'ALL' ? 'All Receipts' : st}
            </button>
          ))}
        </div>
      </div>

      {/* Receipts Table */}
      <div className="glass-panel rounded-3xl border border-white/80 shadow-xs overflow-hidden bg-white/85">
        {filteredReceipts.length === 0 ? (
          <div className="p-12 text-center">
            <Clock className="w-10 h-10 text-slate-300 mx-auto mb-3" />
            <h4 className="text-sm font-bold text-slate-700 font-display">No Receipts Found</h4>
            <p className="text-xs text-slate-400 mt-1">Try adjusting your search query or status filter.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-purple-50/60 border-b border-purple-100 text-purple-900 uppercase tracking-wider font-extrabold text-[11px]">
                <tr>
                  <th className="px-5 py-3.5">Receipt Preview</th>
                  <th className="px-5 py-3.5">Merchant / Order ID</th>
                  <th className="px-5 py-3.5">Amount</th>
                  <th className="px-5 py-3.5">Submitter / Purchase Date</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredReceipts.map((receipt) => (
                  <tr key={receipt.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="px-5 py-3.5">
                      <div className="w-14 h-16 rounded-xl glass-pill overflow-hidden flex items-center justify-center p-1 border border-slate-200/80">
                        <img
                          src={receipt.image_url}
                          alt={receipt.merchant_name}
                          className="max-w-full max-h-full object-contain"
                        />
                      </div>
                    </td>
                    <td className="px-5 py-3.5 font-semibold text-slate-900">
                      <div className="text-sm font-extrabold text-slate-900">{receipt.merchant_name}</div>
                      <div className="text-[11px] text-slate-500 font-mono">
                        {receipt.order_id ? `Order: ${receipt.order_id}` : `ID: ${receipt.id.slice(0, 8)}...`}
                      </div>
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="font-mono font-extrabold text-slate-900 text-sm">
                        {formatCurrency(receipt.amount)}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-slate-600">
                      <div className="font-bold text-slate-800">{receipt.user?.name || receipt.user?.email || 'Member'}</div>
                      <div className="text-[11px] text-slate-500 font-medium">
                        {formatDate(receipt.purchase_date || receipt.receipt_date)}
                      </div>
                    </td>
                    <td className="px-5 py-3.5">
                      <Badge status={receipt.status} size="sm" />
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <motion.button
                        id={`review-receipt-btn-${receipt.id}`}
                        type="button"
                        onClick={() => openReviewModal(receipt)}
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.98 }}
                        className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                          receipt.status === 'PENDING'
                            ? 'bg-purple-600 hover:bg-purple-700 text-white shadow-md shadow-purple-600/20'
                            : 'glass-pill hover:bg-slate-200/60 text-slate-700'
                        }`}
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>{receipt.status === 'PENDING' ? 'Review & Decide' : 'Inspect'}</span>
                      </motion.button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Review Workbench Modal */}
      {selectedReceipt && (
        <Modal
          isOpen={true}
          onClose={() => setSelectedReceipt(null)}
          title={`Administrative Review: ${selectedReceipt.merchant_name}`}
          subtitle={`Submitted on ${formatDate(selectedReceipt.created_at)} • Order ID: ${selectedReceipt.order_id || selectedReceipt.id}`}
          maxWidth="4xl"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left Column: Shared Receipt Inspector (zoom / rotate / fullscreen / download) */}
            <div className="lg:col-span-7">
              <ReceiptImageViewer
                src={selectedReceipt.image_url}
                alt={`Receipt from ${selectedReceipt.merchant_name}`}
                merchantName={selectedReceipt.merchant_name}
                orderId={selectedReceipt.order_id}
                purchaseDate={selectedReceipt.purchase_date || selectedReceipt.receipt_date}
                receiptId={selectedReceipt.id}
                mimeType={selectedReceipt.image_mime_type}
                dark
                heightClass="h-80 sm:h-[26rem]"
                showDownload
              />
            </div>

            {/* Right Column: Decision Panel */}
            <div className="lg:col-span-5 flex flex-col justify-between space-y-4">
              <div className="space-y-3.5">
                {conflictError && (
                  <div className="p-3.5 rounded-2xl bg-rose-50/80 border border-rose-300/60 text-rose-950 text-xs font-bold flex items-start gap-2.5 backdrop-blur-xs">
                    <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                    <span>{conflictError}</span>
                  </div>
                )}

                <div className="p-4 rounded-2xl glass-panel bg-slate-50/70 border border-slate-200/80 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500 font-medium">Merchant</span>
                    <span className="font-extrabold text-slate-900">{selectedReceipt.merchant_name}</span>
                  </div>
                  {selectedReceipt.order_id && (
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500 font-medium">Order ID</span>
                      <span className="font-mono font-bold text-slate-900">{selectedReceipt.order_id}</span>
                    </div>
                  )}
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500 font-medium">Purchase Amount</span>
                    <span className="font-mono font-extrabold text-slate-900 text-sm">
                      {formatCurrency(selectedReceipt.amount)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500 font-medium">Purchase Date</span>
                    <span className="font-semibold text-slate-800">
                      {formatDate(selectedReceipt.purchase_date || selectedReceipt.receipt_date)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500 font-medium">Current Status</span>
                    <Badge status={selectedReceipt.status} size="sm" />
                  </div>
                </div>

                {/* If Pending: Decision Controls */}
                {selectedReceipt.status === 'PENDING' ? (
                  <div className="space-y-3">
                    <div className="p-4 rounded-2xl bg-purple-50 border border-purple-200 space-y-2.5">
                      <label className="block text-xs font-extrabold text-purple-950">
                        Voucher Reward Amount (MYR / RM)
                      </label>
                      <div className="relative">
                        <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-purple-600 font-extrabold text-xs">RM</span>
                        <input
                          id="input-custom-discount"
                          type="number"
                          step="0.01"
                          min="0.01"
                          value={customDiscount}
                          onChange={(e) => setCustomDiscount(e.target.value)}
                          className="w-full pl-10 pr-3.5 py-2 text-xs font-mono font-bold rounded-xl glass-input text-slate-900 focus:outline-none focus:ring-2 focus:ring-purple-500/50"
                        />
                      </div>
                      <p className="text-[11px] text-purple-800 font-medium">
                        Standard 10% cashback: {formatCurrency(selectedReceipt.amount * 0.1)}
                      </p>
                    </div>

                    {showRejectInput && (
                      <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 space-y-2">
                        <label className="block text-xs font-extrabold text-rose-950">
                          Rejection Reason (Required)
                        </label>
                        <textarea
                          id="input-rejection-reason"
                          rows={2}
                          placeholder="e.g. Blurry photo, duplicate submission, illegible store name..."
                          value={rejectionReason}
                          onChange={(e) => setRejectionReason(e.target.value)}
                          className="w-full p-3 text-xs rounded-xl glass-input text-slate-900 focus:outline-none focus:ring-2 focus:ring-rose-500/50"
                        />
                      </div>
                    )}

                    <div className="space-y-2 pt-2">
                      {!showRejectInput ? (
                        <>
                          <motion.button
                            id="admin-approve-button"
                            type="button"
                            disabled={isProcessing}
                            onClick={handleApprove}
                            whileHover={{ scale: 1.01 }}
                            whileTap={{ scale: 0.99 }}
                            className="w-full py-2.5 rounded-xl glass-button-emerald text-emerald-950 text-xs font-extrabold shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                          >
                            {isProcessing ? (
                              <span className="w-4 h-4 border-2 border-emerald-950 border-t-transparent rounded-full animate-spin" />
                            ) : (
                              <CheckCircle2 className="w-4 h-4" />
                            )}
                            Approve &amp; Issue 1 Voucher
                          </motion.button>

                          <motion.button
                            id="admin-start-reject-button"
                            type="button"
                            disabled={isProcessing}
                            onClick={() => setShowRejectInput(true)}
                            whileHover={{ scale: 1.01 }}
                            whileTap={{ scale: 0.99 }}
                            className="w-full py-2 rounded-xl bg-white/80 border border-rose-300/80 text-rose-800 hover:bg-rose-50/80 text-xs font-extrabold transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
                          >
                            <XCircle className="w-4 h-4" />
                            Reject Receipt...
                          </motion.button>
                        </>
                      ) : (
                        <>
                          <motion.button
                            id="admin-confirm-reject-button"
                            type="button"
                            disabled={isProcessing}
                            onClick={handleReject}
                            whileHover={{ scale: 1.01 }}
                            whileTap={{ scale: 0.99 }}
                            className="w-full py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                          >
                            {isProcessing ? (
                              <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                            ) : (
                              <XCircle className="w-4 h-4" />
                            )}
                            Confirm Rejection (No Voucher)
                          </motion.button>

                          <button
                            type="button"
                            disabled={isProcessing}
                            onClick={() => setShowRejectInput(false)}
                            className="w-full py-1.5 text-xs text-slate-500 hover:text-slate-800 font-bold cursor-pointer"
                          >
                            Cancel Rejection
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="p-4 rounded-2xl glass-panel bg-slate-100/80 text-xs text-slate-600 space-y-1">
                    <p className="font-extrabold text-slate-900">Review Completed</p>
                    <p className="font-medium">This receipt has reached terminal status ({selectedReceipt.status}).</p>
                    {selectedReceipt.rejection_reason && (
                      <p className="text-rose-700 mt-2 font-bold">
                        Reason: {selectedReceipt.rejection_reason}
                      </p>
                    )}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => setSelectedReceipt(null)}
                className="w-full py-2.5 rounded-xl glass-pill hover:bg-slate-200/80 text-slate-700 text-xs font-bold transition-all cursor-pointer mt-4 shadow-2xs"
              >
                Close Inspector
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};

