/**
 * Client-side receipt image utilities.
 * Shared by upload (compression), preview, admin inspector and download.
 */

export interface PreparedImage {
  dataUrl: string;
  mimeType: string;
  fileName: string;
  originalSize: number;
  finalSize: number;
  compressed: boolean;
}

const MAX_DIMENSION = 2000;
const JPEG_QUALITY = 0.85;
const TARGET_BYTES = 4.5 * 1024 * 1024; // stay under the 5MB server ceiling

function loadImage(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not read the selected image.'));
    img.src = dataUrl;
  });
}

function readAsDataURL(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error('Could not read the selected file.'));
    reader.readAsDataURL(file);
  });
}

/**
 * Read a File and produce a base64 data URL, downscaling large images to keep
 * receipts under the server size limit while preserving OCR legibility.
 * Falls back to the raw data URL when canvas processing is unavailable.
 */
export async function prepareImageFile(file: File): Promise<PreparedImage> {
  const originalSize = file.size;
  const rawDataUrl = await readAsDataURL(file);

  // Only attempt canvas re-encode for raster formats.
  // PDFs and other non-raster formats pass through unchanged.
  const isRaster = /^image\/(jpeg|jpg|png|webp)$/i.test(file.type);
  const isPdf = file.type === 'application/pdf';
  if (!isRaster || isPdf) {
    return {
      dataUrl: rawDataUrl,
      mimeType: file.type || (isPdf ? 'application/pdf' : 'image/jpeg'),
      fileName: file.name,
      originalSize,
      finalSize: originalSize,
      compressed: false
    };
  }

  try {
    const img = await loadImage(rawDataUrl);
    const { width, height } = img;

    const needsResize = width > MAX_DIMENSION || height > MAX_DIMENSION || originalSize > TARGET_BYTES;
    if (!needsResize) {
      return {
        dataUrl: rawDataUrl,
        mimeType: file.type,
        fileName: file.name,
        originalSize,
        finalSize: originalSize,
        compressed: false
      };
    }

    const scale = Math.min(1, MAX_DIMENSION / width, MAX_DIMENSION / height);
    const w = Math.max(1, Math.round(width * scale));
    const h = Math.max(1, Math.round(height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas not supported');

    // White background flattens transparency for JPEG output.
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);

    const outMime = 'image/jpeg';
    const dataUrl = canvas.toDataURL(outMime, JPEG_QUALITY);
    const finalSize = Math.round((dataUrl.length - `data:${outMime};base64,`.length) * 0.75);

    return {
      dataUrl,
      mimeType: outMime,
      fileName: file.name.replace(/\.[^.]+$/, '') + '.jpg',
      originalSize,
      finalSize,
      compressed: true
    };
  } catch {
    // Graceful fallback: use original if the browser can't process it.
    return {
      dataUrl: rawDataUrl,
      mimeType: file.type || 'image/jpeg',
      fileName: file.name,
      originalSize,
      finalSize: originalSize,
      compressed: false
    };
  }
}


/** Convert a base64 data URL to a Blob. Returns null for non-data URLs. */
export function dataUrlToBlob(dataUrl: string): Blob | null {
  const m = /^data:([^;,]+)(;base64)?,([\s\S]*)$/.exec(dataUrl);
  if (!m) return null;
  const mime = m[1];
  if (m[2]) {
    const bin = atob(m[3]);
    const len = bin.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) bytes[i] = bin.charCodeAt(i);
    return new Blob([bytes], { type: mime });
  }
  return new Blob([decodeURIComponent(m[3])], { type: mime });
}

function extFromMime(mime: string): string {
  const map: Record<string, string> = {
    'image/jpeg': 'jpg',
    'image/jpg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/gif': 'gif',
    'image/svg+xml': 'svg',
    'application/pdf': 'pdf'
  };
  return map[mime.toLowerCase()] || 'png';
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
}

/**
 * Build a sensible download filename, e.g. receipt-mydin-20260822-ORD-1.png.
 */
export function buildReceiptFilename(opts: {
  merchantName?: string;
  orderId?: string;
  purchaseDate?: string;
  receiptId: string;
  mimeType?: string;
}): string {
  const ext = extFromMime(opts.mimeType || 'image/png');
  const parts: string[] = ['receipt'];
  if (opts.merchantName) {
    const s = slugify(opts.merchantName);
    if (s) parts.push(s);
  }
  if (opts.purchaseDate) {
    const d = opts.purchaseDate.replace(/[^0-9]/g, '');
    if (d.length >= 8) parts.push(d.slice(0, 8));
  }
  if (opts.orderId) {
    const s = slugify(opts.orderId);
    if (s) parts.push(s);
  }
  if (parts.length === 1) {
    parts.push(opts.receiptId.replace(/[^a-zA-Z0-9]/g, '').slice(0, 12) || 'file');
  }
  return `${parts.join('-')}.${ext}`;
}

/**
 * Download a receipt from its stored source (base64 data URL today; also
 * supports http(s) paths for future object-storage migration).
 */
export function downloadReceiptSource(source: string, filename: string): void {
  let url = source;
  let revoke = false;

  if (source.startsWith('data:')) {
    const blob = dataUrlToBlob(source);
    if (!blob) return;
    url = URL.createObjectURL(blob);
    revoke = true;
  }

  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);

  if (revoke) {
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
