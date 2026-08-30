import React, { useRef, useState } from 'react';
import { Modal } from '../common/Modal.js';
import { useToast } from '../common/Toast.js';
import { api } from '../../services/api.js';
import { prepareImageFile, PreparedImage } from '../../utils/image.js';
import {
  Upload,
  Check,
  AlertCircle,
  Camera,
  Image as ImageIcon,
  X
} from 'lucide-react';
import { formatCurrency } from '../../utils/formatters.js';

interface ReceiptUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

const MAX_BYTES = 5 * 1024 * 1024;

export const ReceiptUploadModal: React.FC<ReceiptUploadModalProps> = ({
  isOpen,
  onClose,
  onSuccess
}) => {
  const { addToast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [merchantName, setMerchantName] = useState('');
  const [orderId, setOrderId] = useState('');
  const [amount, setAmount] = useState('');
  const [receiptDate, setReceiptDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [image, setImage] = useState<PreparedImage | null>(null);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const resetForm = () => {
    setMerchantName('');
    setOrderId('');
    setAmount('');
    setReceiptDate(new Date().toISOString().split('T')[0]);
    setImage(null);
    setError(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

  const processFile = async (file: File) => {
    setError(null);

    const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif', 'image/svg+xml', 'application/pdf'];
    const looksLikeImage = file.type.startsWith('image/');
    const isPdf = file.type === 'application/pdf';
    if (!looksLikeImage && !isPdf && !validTypes.includes(file.type)) {
      setError('Please upload a PNG, JPG, JPEG, or PDF file.');
      return;
    }

    try {
      const prepared = await prepareImageFile(file);
      if (prepared.finalSize > MAX_BYTES) {
        setError('This image is too large. Please choose a smaller image.');
        return;
      }
      setImage(prepared);
    } catch (err: any) {
      setError(err?.message || "We couldn't upload your receipt. Please try again.");
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) void processFile(file);
  };

  const handleDragOver = (e: React.DragEvent) => e.preventDefault();
  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file) void processFile(file);
  };

  const handlePresetSelect = (sample: { merchant: string; orderId: string; amount: number; date: string; imagePath: string }) => {
    setMerchantName(sample.merchant);
    setOrderId(sample.orderId);
    setAmount(sample.amount.toString());
    setReceiptDate(sample.date);
    setImage({
      dataUrl: sample.imagePath,
      mimeType: 'image/svg+xml',
      fileName: `${sample.merchant.toLowerCase().replace(/\s+/g, '-')}-receipt.svg`,
      originalSize: 0,
      finalSize: 0,
      compressed: false
    });
    setError(null);
  };

  const clearImage = () => {
    setImage(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!merchantName.trim()) return setError('Please enter the merchant name.');
    if (!orderId.trim()) return setError('Please enter the order / receipt number.');

    const parsedAmount = parseFloat(amount);
    if (isNaN(parsedAmount) || parsedAmount <= 0) return setError('Please enter a valid amount greater than RM0.00.');
    if (!receiptDate) return setError('Please enter the purchase date.');
    if (!image) return setError('Please upload a receipt image.');

    setIsSubmitting(true);
    try {
      await api.submitReceipt({
        merchant_name: merchantName.trim(),
        order_id: orderId.trim(),
        amount: parsedAmount,
        currency: 'MYR',
        purchase_date: receiptDate,
        image_url: image.dataUrl,
        image_mime_type: image.mimeType
      });

      addToast({
        type: 'success',
        title: 'Receipt Submitted Successfully',
        message: `Your receipt for ${merchantName} (${formatCurrency(parsedAmount)}) is now queued for administrator review.`
      });

      onSuccess();
      handleClose();
    } catch (err: any) {
      setError(err?.message || "We couldn't upload your receipt. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="Submit Purchase Receipt"
      subtitle="Upload your receipt to earn reward vouchers upon administrative review"
      maxWidth="2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        {error && (
          <div className="flex items-center gap-2 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Sample presets (dev aid) */}
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5">
          <div className="flex items-center justify-between gap-2 mb-2.5">
            <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
              Sample Receipts for Verification
            </span>
            <span className="text-[11px] text-slate-500">Click to autofill</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {[
              { merchant: 'Metro Tech Superstore', orderId: 'ORD-98214', amount: 149.5, date: '2026-08-22', imagePath: '/assets/sample-receipt-1.svg', label: 'Metro Tech' },
              { merchant: 'Green Grocers & Cafe', orderId: 'ORD-54120', amount: 78.2, date: '2026-08-26', imagePath: '/assets/sample-receipt-2.svg', label: 'Green Grocers' },
              { merchant: 'Urban Books & Stationery', orderId: 'ORD-30117', amount: 45.0, date: '2026-08-27', imagePath: '/assets/sample-receipt-3.svg', label: 'Urban Books' }
            ].map((s) => (
              <button
                key={s.orderId}
                type="button"
                onClick={() => handlePresetSelect(s)}
                className="px-2.5 py-2 rounded-lg bg-white border border-slate-200 hover:border-indigo-300 hover:bg-indigo-50/50 text-left text-xs transition-colors"
              >
                <div className="font-semibold text-slate-800 truncate">{s.label}</div>
                <div className="text-indigo-600 font-mono font-bold">{formatCurrency(s.amount)}</div>
              </button>
            ))}
          </div>
        </div>

        {/* Upload zone */}
        <div>
          <span className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
            Receipt Image or PDF *
          </span>
          <input
            ref={fileInputRef}
            id="receipt-file-input"
            type="file"
            accept="image/*,application/pdf"
            onChange={handleFileChange}
            className="sr-only"
            aria-label="Upload receipt image or PDF"
          />

          {image ? (
            <div className="rounded-xl border-2 border-emerald-300 bg-emerald-50/40 p-4">
              <div className="flex flex-col sm:flex-row items-center gap-4">
                <div className="w-28 h-32 rounded-lg overflow-hidden border border-slate-200 bg-white p-1 shadow-xs shrink-0 flex items-center justify-center">
                  {image.mimeType === 'application/pdf' ? (
                    <div className="flex flex-col items-center justify-center text-rose-500">
                      <svg className="w-12 h-12" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4z" clipRule="evenodd" />
                        <text x="10" y="14" fontSize="6" fontWeight="bold" textAnchor="middle" fill="white">PDF</text>
                      </svg>
                      <span className="text-[10px] font-bold text-slate-600 mt-1">PDF File</span>
                    </div>
                  ) : (
                    <img src={image.dataUrl} alt="Receipt preview" className="w-full h-full object-contain" />
                  )}
                </div>
                <div className="flex-1 text-center sm:text-left">
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700">
                    <Check className="w-4 h-4" /> Receipt selected
                  </div>
                  <div className="text-xs text-slate-600 font-mono mt-1 truncate max-w-xs mx-auto sm:mx-0">
                    {image.fileName || 'Captured image'}
                  </div>
                  {image.mimeType === 'application/pdf' && (
                    <div className="text-[11px] text-indigo-600 font-semibold mt-0.5">
                      📄 PDF Document
                    </div>
                  )}
                  {image.compressed && (
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      Optimized to {(image.finalSize / 1024).toFixed(0)} KB for upload
                    </div>
                  )}
                  <div className="flex items-center justify-center sm:justify-start gap-3 mt-3">
                    <label
                      htmlFor="receipt-file-input"
                      className="cursor-pointer text-xs font-bold text-indigo-600 hover:text-indigo-800 inline-flex items-center gap-1"
                    >
                      <ImageIcon className="w-3.5 h-3.5" /> Change Image
                    </label>
                    <button
                      type="button"
                      onClick={clearImage}
                      className="text-xs font-bold text-rose-600 hover:text-rose-800 inline-flex items-center gap-1"
                    >
                      <X className="w-3.5 h-3.5" /> Remove
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <label
              htmlFor="receipt-file-input"
              onDragOver={handleDragOver}
              onDrop={handleDrop}
              className="block cursor-pointer rounded-xl border-2 border-dashed border-slate-300 hover:border-indigo-400 bg-slate-50/60 p-6 text-center transition-all active:bg-indigo-50/40"
            >
              <div className="flex flex-col items-center justify-center py-2">
                <div className="flex items-center gap-2 mb-3">
                  <span className="w-11 h-11 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center">
                    <Camera className="w-5 h-5" />
                  </span>
                  <span className="w-11 h-11 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center">
                    <Upload className="w-5 h-5" />
                  </span>
                </div>
                <p className="text-sm font-bold text-slate-800">Upload Receipt</p>
                <p className="text-xs text-slate-500 mt-1 max-w-xs">
                  Take a clear photo, upload an image, or upload a PDF of your purchase receipt.
                </p>
                <p className="text-[11px] text-slate-400 mt-2 font-semibold tracking-wide">
                  Supported: PNG &bull; JPG &bull; JPEG &bull; PDF (max 5MB)
                </p>
              </div>
            </label>
          )}
        </div>

        {/* Review fields */}
        <div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="input-merchant-name" className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                Merchant / Store Name *
              </label>
              <input
                id="input-merchant-name"
                type="text"
                required
                placeholder="e.g. Lotus's, Jaya Grocer, Uniqlo"
                value={merchantName}
                onChange={(e) => setMerchantName(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label htmlFor="input-order-id" className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                Receipt / Order Number *
              </label>
              <input
                id="input-order-id"
                type="text"
                required
                placeholder="e.g. ORD-10928"
                value={orderId}
                onChange={(e) => setOrderId(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label htmlFor="input-receipt-amount" className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                Total Amount (MYR / RM) *
              </label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400 font-bold text-xs">RM</span>
                <input
                  id="input-receipt-amount"
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  placeholder="0.00"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 pl-10 pr-3 py-2 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            <div>
              <label htmlFor="input-receipt-date" className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                Purchase Date *
              </label>
              <input
                id="input-receipt-date"
                type="date"
                required
                value={receiptDate}
                onChange={(e) => setReceiptDate(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-3 pt-3 border-t border-slate-100">
          <button
            type="button"
            onClick={handleClose}
            disabled={isSubmitting}
            className="px-4 py-2.5 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
          >
            Cancel
          </button>
          <button
            id="submit-receipt-modal-button"
            type="submit"
            disabled={isSubmitting}
            className="inline-flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold px-5 py-2.5 rounded-lg shadow-xs transition-colors disabled:opacity-50"
          >
            {isSubmitting ? (
              <>
                <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                Processing Upload...
              </>
            ) : (
              <>
                <Upload className="w-3.5 h-3.5" />
                Submit for Approval
              </>
            )}
          </button>
        </div>
      </form>
    </Modal>
  );
};
