export const MAX_UPLOAD_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export type AllowedImageFormat = 'jpg' | 'png' | 'webp' | 'gif';

const MIME_TO_FORMAT = new Map<string, AllowedImageFormat>([
  ['image/jpeg', 'jpg'],
  ['image/jpg', 'jpg'],
  ['image/png', 'png'],
  ['image/webp', 'webp'],
  ['image/gif', 'gif'],
]);

const EXT_TO_FORMAT = new Map<string, AllowedImageFormat>([
  ['jpg', 'jpg'],
  ['jpeg', 'jpg'],
  ['png', 'png'],
  ['webp', 'webp'],
  ['gif', 'gif'],
]);

/**
 * Inspects file magic bytes to determine the actual image format.
 */
export function detectImageFormatFromBytes(bytes: Uint8Array): AllowedImageFormat | null {
  if (bytes.length < 12) return null;

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'jpg';
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return 'png';
  }

  // GIF: GIF87a or GIF89a
  if (
    bytes[0] === 0x47 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x38 &&
    (bytes[4] === 0x37 || bytes[4] === 0x39) &&
    bytes[5] === 0x61
  ) {
    return 'gif';
  }

  // WebP: RIFF....WEBP
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return 'webp';
  }

  return null;
}

export function validateImageUpload(params: {
  mimeType: string;
  originalName: string;
  size: number;
  bytes: Uint8Array;
}): { ok: true; format: AllowedImageFormat } | { ok: false; error: string } {
  const { mimeType, originalName, size, bytes } = params;

  if (size <= 0 || bytes.length === 0) {
    return { ok: false, error: 'Boş dosya yüklenemez.' };
  }

  if (size > MAX_UPLOAD_SIZE_BYTES || bytes.length > MAX_UPLOAD_SIZE_BYTES) {
    return { ok: false, error: 'Dosya boyutu en fazla 5 MB olabilir.' };
  }

  const declaredFormat = MIME_TO_FORMAT.get(mimeType.toLowerCase());
  if (!declaredFormat) {
    return { ok: false, error: 'Sadece JPG, PNG, WebP veya GIF görselleri yüklenebilir.' };
  }

  const dotIndex = originalName.lastIndexOf('.');
  if (dotIndex !== -1) {
    const ext = originalName.slice(dotIndex + 1).toLowerCase();
    const extFormat = EXT_TO_FORMAT.get(ext);
    if (!extFormat || extFormat !== declaredFormat) {
      return { ok: false, error: 'Dosya uzantısı ile içerik türü uyuşmuyor.' };
    }
  }

  const actualFormat = detectImageFormatFromBytes(bytes);
  if (!actualFormat || actualFormat !== declaredFormat) {
    return { ok: false, error: 'Geçersiz veya bozuk görsel dosyası.' };
  }

  return { ok: true, format: actualFormat };
}
