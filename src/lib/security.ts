import crypto from 'node:crypto';

const EPHEMERAL_OTP_KEY = crypto.randomBytes(32);

function getOtpHmacKey(): Buffer | string {
  const configured =
    process.env['OTP_SECRET']?.trim() ||
    process.env['SESSION_SECRET']?.trim() ||
    process.env['TWILIO_AUTH_TOKEN']?.trim();
  return configured || EPHEMERAL_OTP_KEY;
}

export function hashOtpCode(phoneE164: string, code: string): string {
  return crypto
    .createHmac('sha256', getOtpHmacKey())
    .update(`${phoneE164}:${code}`)
    .digest('hex');
}

export function verifyOtpHash(phoneE164: string, code: string, storedHash: string): boolean {
  try {
    const computedHex = hashOtpCode(phoneE164, code);
    const computedBuf = Buffer.from(computedHex, 'hex');
    const storedBuf = Buffer.from(storedHash, 'hex');
    if (computedBuf.length !== storedBuf.length) return false;
    return crypto.timingSafeEqual(computedBuf, storedBuf);
  } catch {
    return false;
  }
}

export function generateSessionToken(): { raw: string; hash: string } {
  const raw = crypto.randomBytes(32).toString('base64url');
  const hash = hashToken(raw);
  return { raw, hash };
}

export function hashToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export function isValidImageUrl(url: string): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (trimmed.length > 2_000_000) return false; // max ~1.5MB data URI
  if (trimmed.startsWith('/src/assets/images/') && !trimmed.includes('..')) return true;
  if (/^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed)) return true;
  return false;
}

export const ALLOWED_CITIES = [
  'الرياض',
  'جدة',
  'الدمام',
  'الخبر',
  'مكة المكرمة',
  'المدينة المنورة',
  'أبها',
  'تبوك',
  'بريدة',
  'الطائف',
];

export const ALLOWED_CATEGORIES = ['plumbing', 'electrical', 'ac'] as const;
export type CategorySlug = (typeof ALLOWED_CATEGORIES)[number];

export function sanitizeCsvCell(value: string | number | null | undefined): string {
  const str = String(value ?? '');
  return str.replace(/[\r\n]+/g, ' ').trim();
}
