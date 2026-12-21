import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import {
  classifyMimeType,
  MEDIA_LIMITS,
  normalizeMime,
  type AttachmentFileType,
} from './mediaConfig.ts';

export const ATTACHMENTS_DIR = path.resolve(process.cwd(), 'uploads', 'attachments');

export function ensureAttachmentsDir(): void {
  fs.mkdirSync(ATTACHMENTS_DIR, { recursive: true });
}

const MIME_EXT_MAP: Record<string, string> = {
  'audio/webm': '.webm',
  'audio/mp4': '.m4a',
  'audio/x-m4a': '.m4a',
  'audio/m4a': '.m4a',
  'audio/ogg': '.ogg',
  'audio/mpeg': '.mp3',
  'audio/mp3': '.mp3',
  'audio/wav': '.wav',
  'audio/x-wav': '.wav',
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'video/mp4': '.mp4',
  'video/webm': '.webm',
  'video/quicktime': '.mov',
  'video/x-m4v': '.m4v',
};

export function resolveSafeAttachmentPath(storageFilename: string): string | null {
  if (!storageFilename || typeof storageFilename !== 'string') return null;
  const base = path.basename(storageFilename);
  // Allow only strict UUID + simple extension format
  if (!/^[a-f0-9-]{36}\.[a-z0-9]{2,5}$/i.test(base)) return null;
  const resolved = path.resolve(ATTACHMENTS_DIR, base);
  if (!resolved.startsWith(ATTACHMENTS_DIR + path.sep)) return null;
  return resolved;
}

export function safeUnlink(storageFilename: string): void {
  try {
    const resolved = resolveSafeAttachmentPath(storageFilename);
    if (resolved && fs.existsSync(resolved)) {
      fs.unlinkSync(resolved);
    }
  } catch (err) {
    console.error('Failed to remove attachment file:', err);
  }
}

export function sanitizeOriginalFilename(name: string | undefined, fallback: string): string {
  if (!name) return fallback;
  const cleaned = path
    .basename(name)
    .replace(/[\x00-\x1f\x7f\\/:*?"<>|]/g, '')
    .trim();
  return cleaned.slice(0, 120) || fallback;
}

/**
 * Verifies leading file magic bytes match the declared file type category
 * to prevent spoofed file uploads (e.g., HTML/JS disguised as an image or audio).
 */
export function verifyFileMagicBytes(
  filePath: string,
  expectedType: AttachmentFileType,
): boolean {
  let fd: number | null = null;
  try {
    fd = fs.openSync(filePath, 'r');
    const buf = Buffer.alloc(16);
    const bytesRead = fs.readSync(fd, buf, 0, 16, 0);
    if (bytesRead < 4) return false;

    // JPEG: FF D8 FF
    const isJpeg = buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
    // PNG: 89 50 4E 47
    const isPng =
      buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
    // RIFF container (WebP or WAV)
    const isRiff = buf.subarray(0, 4).toString('ascii') === 'RIFF';
    const isWebp = isRiff && bytesRead >= 12 && buf.subarray(8, 12).toString('ascii') === 'WEBP';
    const isWav = isRiff && bytesRead >= 12 && buf.subarray(8, 12).toString('ascii') === 'WAVE';
    // WebM / Matroska: 1A 45 DF A3
    const isWebm =
      buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3;
    // ISO Base Media (MP4 / M4A / MOV): bytes 4..7 === 'ftyp'
    const isFtyp = bytesRead >= 8 && buf.subarray(4, 8).toString('ascii') === 'ftyp';
    // OGG: 'OggS'
    const isOgg = buf.subarray(0, 4).toString('ascii') === 'OggS';
    // MP3: 'ID3' or frame sync FF E0..FF
    const isMp3 =
      buf.subarray(0, 3).toString('ascii') === 'ID3' ||
      (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0);

    if (expectedType === 'image') return isJpeg || isPng || isWebp;
    if (expectedType === 'audio') return isWebm || isFtyp || isOgg || isWav || isMp3;
    if (expectedType === 'video') return isFtyp || isWebm;
    return false;
  } catch {
    return false;
  } finally {
    if (fd !== null) {
      try {
        fs.closeSync(fd);
      } catch {
        // ignore close error
      }
    }
  }
}

ensureAttachmentsDir();

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    ensureAttachmentsDir();
    cb(null, ATTACHMENTS_DIR);
  },
  filename: (_req, file, cb) => {
    const mime = normalizeMime(file.mimetype);
    const ext = MIME_EXT_MAP[mime] || '.bin';
    cb(null, `${crypto.randomUUID()}${ext}`);
  },
});

export const attachmentUpload = multer({
  storage,
  limits: {
    fileSize: MEDIA_LIMITS.maxVideoBytes,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    const fileType = classifyMimeType(file.mimetype);
    if (!fileType) {
      cb(new Error('نوع الملف غير مدعوم. يمكنك رفع صور أو تسجيلات صوتية أو مقاطع فيديو مدعومة فقط.'));
      return;
    }
    cb(null, true);
  },
});
