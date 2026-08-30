import React from 'react';
import { Download } from 'lucide-react';
import { buildReceiptFilename, downloadReceiptSource } from '../../utils/image.js';

interface ReceiptDownloadButtonProps {
  src: string;
  receiptId: string;
  merchantName?: string;
  orderId?: string;
  purchaseDate?: string;
  mimeType?: string;
  className?: string;
  label?: string;
}

/** Standalone button that downloads the original stored receipt image. */
export const ReceiptDownloadButton: React.FC<ReceiptDownloadButtonProps> = ({
  src,
  receiptId,
  merchantName,
  orderId,
  purchaseDate,
  mimeType,
  className = '',
  label = 'Download'
}) => {
  const handle = () => {
    const filename = buildReceiptFilename({ merchantName, orderId, purchaseDate, receiptId, mimeType });
    downloadReceiptSource(src, filename);
  };

  return (
    <button
      type="button"
      onClick={handle}
      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition-colors ${className}`}
      aria-label="Download receipt"
    >
      <Download className="w-4 h-4" />
      {label}
    </button>
  );
};
