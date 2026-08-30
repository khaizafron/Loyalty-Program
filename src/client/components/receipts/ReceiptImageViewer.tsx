import React, { useRef, useState, useCallback } from 'react';
import { ZoomIn, ZoomOut, RotateCw, RefreshCw, Maximize, Minimize, Download, FileText } from 'lucide-react';
import { buildReceiptFilename, downloadReceiptSource } from '../../utils/image.js';

export interface ReceiptImageViewerProps {
  src: string;
  alt?: string;
  merchantName?: string;
  orderId?: string;
  purchaseDate?: string;
  receiptId: string;
  mimeType?: string;
  /** Dark immersive background (admin inspector / fullscreen). Default true. */
  dark?: boolean;
  heightClass?: string;
  showDownload?: boolean;
  onDownloaded?: () => void;
}

/**
 * Reusable, inspectable receipt image viewport.
 * Supports button zoom, mouse-wheel zoom, rotate, reset and true fullscreen.
 * Used by the member receipt viewer and the admin inspector so image handling
 * logic is never duplicated.
 */
export const ReceiptImageViewer: React.FC<ReceiptImageViewerProps> = ({
  src,
  alt = 'Receipt image',
  merchantName,
  orderId,
  purchaseDate,
  receiptId,
  mimeType,
  dark = true,
  heightClass = 'h-96',
  showDownload = true,
  onDownloaded
}) => {
  const frameRef = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Detect if this is a PDF file
  const isPdf = mimeType === 'application/pdf' || src.startsWith('data:application/pdf');

  const clamp = (z: number) => Math.min(4, Math.max(0.4, z));
  const zoomIn = useCallback(() => setZoom((z) => clamp(Number((z + 0.25).toFixed(2)))), []);
  const zoomOut = useCallback(() => setZoom((z) => clamp(Number((z - 0.25).toFixed(2)))), []);
  const rotate = useCallback(() => setRotation((r) => (r + 90) % 360), []);
  const reset = useCallback(() => {
    setZoom(1);
    setRotation(0);
  }, []);

  const handleWheel = useCallback((e: React.WheelEvent) => {
    e.preventDefault();
    setZoom((z) => clamp(Number((z + (e.deltaY < 0 ? 0.15 : -0.15)).toFixed(2))));
  }, []);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement && frameRef.current) {
        await frameRef.current.requestFullscreen();
        setIsFullscreen(true);
      } else if (document.fullscreenElement) {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {
      // Fullscreen unsupported; ignore.
    }
  }, []);

  // Sync state if user exits fullscreen via ESC / system UI.
  React.useEffect(() => {
    const onChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  const handleDownload = useCallback(() => {
    const filename = buildReceiptFilename({ merchantName, orderId, purchaseDate, receiptId, mimeType });
    downloadReceiptSource(src, filename);
    onDownloaded?.();
  }, [src, merchantName, orderId, purchaseDate, receiptId, mimeType, onDownloaded]);

  const toolBtn =
    'p-1.5 sm:p-2 rounded-lg text-slate-200 hover:bg-white/10 hover:text-white transition-colors disabled:opacity-40';
  const frameBg = dark ? 'bg-slate-950' : 'bg-slate-100';

  return (
    <div className="flex flex-col w-full">
      {/* Toolbar */}
      <div
        className={`flex flex-wrap items-center gap-1 rounded-t-xl px-2 py-1.5 border ${
          dark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
        }`}
      >
        <button
          type="button"
          onClick={zoomIn}
          disabled={isPdf}
          className={toolBtn}
          title={isPdf ? "Zoom not available for PDFs" : "Zoom in"}
          aria-label="Zoom in"
        >
          <ZoomIn className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={zoomOut}
          disabled={isPdf}
          className={toolBtn}
          title={isPdf ? "Zoom not available for PDFs" : "Zoom out"}
          aria-label="Zoom out"
        >
          <ZoomOut className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={rotate}
          disabled={isPdf}
          className={toolBtn}
          title={isPdf ? "Rotate not available for PDFs" : "Rotate 90°"}
          aria-label="Rotate"
        >
          <RotateCw className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={reset}
          disabled={isPdf}
          className={toolBtn}
          title={isPdf ? "Reset not available for PDFs" : "Reset view"}
          aria-label="Reset view"
        >
          <RefreshCw className="w-4 h-4" />
        </button>
        <span className={`text-[11px] font-mono font-bold mx-1 ${dark ? 'text-slate-400' : 'text-slate-500'}`}>
          {isPdf ? 'PDF' : `${Math.round(zoom * 100)}%`}
        </span>
        <div className="ml-auto flex items-center gap-1">
          <button
            type="button"
            onClick={toggleFullscreen}
            className={toolBtn}
            title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
            aria-label="Toggle fullscreen"
          >
            {isFullscreen ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
          </button>
          {showDownload && (
            <button
              type="button"
              onClick={handleDownload}
              className="p-1.5 sm:p-2 rounded-lg text-emerald-300 hover:bg-emerald-500/20 hover:text-emerald-200 transition-colors"
              title="Download receipt"
              aria-label="Download receipt"
            >
              <Download className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Viewport */}
      <div
        ref={frameRef}
        onWheel={handleWheel}
        className={`w-full ${heightClass} ${frameBg} rounded-b-xl overflow-auto relative flex items-center justify-center ${
          isPdf ? 'p-0' : 'p-4'
        } border border-t-0 ${
          dark ? 'border-slate-800' : 'border-slate-200'
        } cursor-grab`}
        style={{ touchAction: 'manipulation' }}
      >
        {isPdf ? (
          <div className="w-full h-full flex flex-col">
            {/* PDF Info Bar */}
            <div className={`px-3 py-2 flex items-center gap-2 text-xs font-bold ${
              dark ? 'bg-slate-900 text-slate-300 border-b border-slate-800' : 'bg-slate-100 text-slate-700 border-b border-slate-200'
            }`}>
              <FileText className="w-4 h-4 text-rose-500" />
              <span>PDF Document</span>
              <span className="ml-auto text-[10px] font-mono opacity-70">
                Zoom and rotate not available for PDFs
              </span>
            </div>
            {/* PDF Viewer using iframe */}
            <iframe
              src={src}
              title={alt}
              className="w-full flex-1 border-0"
              style={{ minHeight: '400px' }}
            />
          </div>
        ) : (
          <img
            src={src}
            alt={alt}
            draggable={false}
            className="max-w-full max-h-full object-contain select-none transition-transform duration-150 shadow-lg"
            style={{ transform: `scale(${zoom}) rotate(${rotation}deg)` }}
          />
        )}
      </div>
    </div>
  );
};
