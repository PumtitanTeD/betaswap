/**
 * Small image ingestion for local-only attachments and covers.
 *
 * localStorage is the only persistence mechanism, so images are downscaled and
 * re-encoded to a compact data URL. Large binaries (video, big PNGs) are never
 * claimed to be stored: callers surface that limitation in the UI.
 */

export const IMAGE_INPUT_MAX_BYTES = 3 * 1024 * 1024; // 3 MB source cap
export const IMAGE_STORED_MAX_BYTES = 140 * 1024; // ~140 KB data URL cap
export const MAX_ATTACHMENTS_PER_SUBMISSION = 3;

const MAX_DIMENSION = 960;

export interface CompressResult {
  dataUrl: string;
  bytes: number;
  width: number;
  height: number;
}

export class ImageTooLargeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ImageTooLargeError';
  }
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('อ่านไฟล์ไม่สำเร็จ'));
    reader.readAsDataURL(file);
  });
}

function dataUrlBytes(dataUrl: string): number {
  const base64 = dataUrl.split(',')[1] ?? '';
  // Base64 is ~4/3 of the binary size; also count the URL header itself.
  return Math.round((base64.length * 3) / 4) + dataUrl.length - base64.length;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('ไฟล์นี้ไม่ใช่รูปภาพที่อ่านได้'));
    img.src = src;
  });
}

export async function compressImage(file: File): Promise<CompressResult> {
  if (!file.type.startsWith('image/')) {
    throw new ImageTooLargeError('รองรับเฉพาะไฟล์รูปภาพ (PNG, JPG, WebP)');
  }
  if (file.size > IMAGE_INPUT_MAX_BYTES) {
    throw new ImageTooLargeError(
      `ไฟล์ใหญ่เกิน ${Math.round(IMAGE_INPUT_MAX_BYTES / 1024 / 1024)} MB — กรุณาเลือกรูปที่เล็กลง`,
    );
  }

  const original = await readFileAsDataUrl(file);
  const img = await loadImage(original);
  const scale = Math.min(1, MAX_DIMENSION / Math.max(img.width, img.height));
  const width = Math.max(1, Math.round(img.width * scale));
  const height = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('เบราว์เซอร์ไม่รองรับการย่อรูปภาพ');
  ctx.drawImage(img, 0, 0, width, height);

  let quality = 0.72;
  let dataUrl = canvas.toDataURL('image/webp', quality);
  if (!dataUrl.startsWith('data:image/webp')) {
    dataUrl = canvas.toDataURL('image/jpeg', quality);
  }
  while (dataUrlBytes(dataUrl) > IMAGE_STORED_MAX_BYTES && quality > 0.32) {
    quality -= 0.08;
    dataUrl = canvas.toDataURL('image/webp', quality);
    if (!dataUrl.startsWith('data:image/webp')) {
      dataUrl = canvas.toDataURL('image/jpeg', quality);
    }
  }

  const bytes = dataUrlBytes(dataUrl);
  if (bytes > IMAGE_STORED_MAX_BYTES) {
    throw new ImageTooLargeError(
      'รูปนี้ยังใหญ่เกินพื้นที่จัดเก็บในเครื่อง กรุณาใช้ลิงก์รูปภาพแทน',
    );
  }
  return { dataUrl, bytes, width, height };
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}
