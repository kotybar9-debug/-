export type AttachmentFileType = 'audio' | 'image' | 'video';

export interface MediaLimitsConfig {
  maxAudioBytes: number;
  maxImageBytes: number;
  maxVideoBytes: number;
  maxAudioDurationSeconds: number;
  maxVideoDurationSeconds: number;
  maxAudiosPerRequest: number;
  maxImagesPerRequest: number;
  maxVideosPerRequest: number;
  allowedAudioMimes: readonly string[];
  allowedImageMimes: readonly string[];
  allowedVideoMimes: readonly string[];
}

export const MEDIA_LIMITS: MediaLimitsConfig = {
  maxAudioBytes: 10 * 1024 * 1024, // 10 MB
  maxImageBytes: 8 * 1024 * 1024, // 8 MB
  maxVideoBytes: 35 * 1024 * 1024, // 35 MB
  maxAudioDurationSeconds: 180, // 3 minutes
  maxVideoDurationSeconds: 60, // 1 minute
  maxAudiosPerRequest: 3,
  maxImagesPerRequest: 6,
  maxVideosPerRequest: 2,
  allowedAudioMimes: [
    'audio/webm',
    'audio/mp4',
    'audio/x-m4a',
    'audio/m4a',
    'audio/ogg',
    'audio/mpeg',
    'audio/mp3',
    'audio/wav',
    'audio/x-wav',
  ],
  allowedImageMimes: ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'],
  allowedVideoMimes: ['video/mp4', 'video/webm', 'video/quicktime', 'video/x-m4v'],
};

export function normalizeMime(rawMime: string | undefined | null): string {
  if (!rawMime) return '';
  return rawMime.split(';')[0].trim().toLowerCase();
}

export function classifyMimeType(rawMime: string | undefined | null): AttachmentFileType | null {
  const mime = normalizeMime(rawMime);
  if (MEDIA_LIMITS.allowedAudioMimes.includes(mime)) return 'audio';
  if (MEDIA_LIMITS.allowedImageMimes.includes(mime)) return 'image';
  if (MEDIA_LIMITS.allowedVideoMimes.includes(mime)) return 'video';
  return null;
}

export function getMaxBytesForType(fileType: AttachmentFileType): number {
  if (fileType === 'audio') return MEDIA_LIMITS.maxAudioBytes;
  if (fileType === 'image') return MEDIA_LIMITS.maxImageBytes;
  return MEDIA_LIMITS.maxVideoBytes;
}

export function formatBytesAr(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 ك.ب';
  if (bytes < 1024) return `${bytes} بايت`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} ك.ب`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} م.ب`;
}

export function formatDurationMmSs(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds || 0));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
