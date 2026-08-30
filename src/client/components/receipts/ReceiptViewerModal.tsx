import React from 'react';
import { Modal } from '../common/Modal.js';
import { Badge } from '../common/Badge.js';
import { Receipt } from '../../../shared/types.js';
import { formatCurrency, formatDate, formatDateTime } from '../../utils/formatters.js';
import { ReceiptImageViewer } from './ReceiptImageViewer.js';
import { Calendar, Store, ShieldCheck, AlertCircle, Ticket, Hash } from 'lucide-react';

interface ReceiptViewerModalProps {
  receipt: Receipt | null;
  isOpen: boolean;
  onClose: () => void;
}

export const ReceiptViewerModal: React.FC<ReceiptViewerModalProps> = ({ receipt, isOpen, onClose }) => {
  if (!receipt) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Receipt Inspection: ${receipt.merchant_name}`}
      subtitle={`Submitted on ${formatDate(receipt.created_at)} • Order: ${receipt.order_id || receipt.id}`}
      maxWidth="3xl"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Image viewport */}
        <div className="lg:col-span-7">
          <ReceiptImageViewer
            src={receipt.image_url}
            alt={`Receipt from ${receipt.merchant_name}`}
            merchantName={receipt.merchant_name}
            orderId={receipt.order_id}
            purchaseDate={receipt.purchase_date || receipt.receipt_date}
            receiptId={receipt.id}
            mimeType={receipt.image_mime_type}
            dark
            heightClass="h-80 sm:h-96"
            showDownload
          />
        </div>

        {/* Details */}
        <div className="lg:col-span-5 flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-extrabold text-slate-900 font-display">Receipt Details</h4>
              <Badge status={receipt.status} size="sm" />
            </div>

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-600 flex items-center gap-1.5 font-medium">
                  <Store className="w-3.5 h-3.5 text-slate-400" /> Merchant
                </span>
                <span className="font-bold text-slate-900 text-right">{receipt.merchant_name}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600 font-medium">Purchase Amount</span>
                <span className="font-mono font-extrabold text-slate-900">{formatCurrency(receipt.amount)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600 flex items-center gap-1.5 font-medium">
                  <Hash className="w-3.5 h-3.5 text-slate-400" /> Receipt / Order ID
                </span>
                <span className="font-mono font-bold text-slate-800">{receipt.order_id || '—'}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600 flex items-center gap-1.5 font-medium">
                  <Calendar className="w-3.5 h-3.5 text-slate-400" /> Purchase Date
                </span>
                <span className="font-semibold text-slate-800">{formatDate(receipt.purchase_date || receipt.receipt_date)}</span>
              </div>
              <div className="flex items-center justify-between border-t border-slate-200/80 pt-2">
                <span className="text-slate-600">Receipt Record ID</span>
                <span className="font-mono text-[11px] text-slate-600 truncate max-w-[140px]">{receipt.id}</span>
              </div>
            </div>

            {receipt.status === 'APPROVED' && (
              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs space-y-2">
                <div className="flex items-center gap-1.5 font-bold text-emerald-800">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  Admin Review: Approved
                </div>
                {receipt.voucher && (
                  <div className="bg-white p-2.5 rounded-lg border border-emerald-200">
                    <div className="text-[11px] text-emerald-700 font-semibold flex items-center gap-1">
                      <Ticket className="w-3.5 h-3.5" /> Issued Voucher Code:
                    </div>
                    <div className="font-mono font-bold text-slate-900 text-sm mt-0.5">{receipt.voucher.code}</div>
                    <div className="text-[11px] text-slate-500">Reward Value: {formatCurrency(receipt.voucher.discount_amount)}</div>
                  </div>
                )}
                {receipt.reviewed_at && <p className="text-[11px] text-emerald-700">Reviewed on {formatDateTime(receipt.reviewed_at)}</p>}
              </div>
            )}

            {receipt.status === 'REJECTED' && (
              <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs space-y-2">
                <div className="flex items-center gap-1.5 font-bold text-rose-800">
                  <AlertCircle className="w-4 h-4 text-rose-600" />
                  Admin Review: Rejected
                </div>
                <div className="bg-white p-2.5 rounded-lg border border-rose-200 text-rose-900 text-xs leading-relaxed">
                  <strong className="block text-[10px] uppercase font-bold text-rose-600 mb-0.5">Rejection Reason</strong>
                  {receipt.rejection_reason || 'Does not meet promotional terms and conditions.'}
                </div>
                {receipt.reviewed_at && <p className="text-[11px] text-rose-700">Reviewed on {formatDateTime(receipt.reviewed_at)}</p>}
              </div>
            )}
          </div>

          <div className="pt-4">
            <button
              type="button"
              onClick={onClose}
              className="w-full py-2.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors"
            >
              Close Inspector
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
};
