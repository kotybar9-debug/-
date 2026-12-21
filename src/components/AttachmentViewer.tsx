import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  Mic,
  Pause,
  Play,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import { formatBytesAr, formatDurationMmSs } from '../lib/mediaConfig.ts';
import type { AttachmentCounts, RequestAttachment } from '../lib/types.ts';

export function AttachmentCountsSummary({
  counts,
  className = '',
}: {
  counts?: AttachmentCounts | null;
  className?: string;
}) {
  if (!counts || counts.total <= 0) return null;
  const parts: Array<{ key: string; icon: typeof Mic; label: string }> = [];
  if (counts.audio > 0) {
    parts.push({
      key: 'audio',
      icon: Mic,
      label: counts.audio === 1 ? 'تسجيل صوتي' : `${counts.audio} صوت`,
    });
  }
  if (counts.image > 0) {
    parts.push({
      key: 'image',
      icon: Camera,
      label: counts.image === 1 ? 'صورة' : `${counts.image} صور`,
    });
  }
  if (counts.video > 0) {
    parts.push({
      key: 'video',
      icon: Video,
      label: counts.video === 1 ? 'فيديو' : `${counts.video} فيديو`,
    });
  }

  return (
    <div className={`flex items-center flex-wrap gap-x-2.5 gap-y-1 text-xs text-[#1769AA] font-medium ${className}`}>
      {parts.map((p, idx) => {
        const Icon = p.icon;
        return (
          <span key={p.key} className="inline-flex items-center gap-1 whitespace-nowrap">
            {idx > 0 && <span className="text-[#CBD5E1]" aria-hidden="true">·</span>}
            <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={1.9} />
            <span>{p.label}</span>
          </span>
        );
      })}
    </div>
  );
}

interface AudioPlayerCardProps {
  src: string;
  title?: string;
  durationSeconds?: number | null;
  fileSize?: number;
  onDelete?: () => void;
}

export function AudioPlayerCard({
  src,
  title = 'تسجيل صوتي',
  durationSeconds,
  fileSize,
  onDelete,
}: AudioPlayerCardProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState<number>(durationSeconds ?? 0);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    setLoadError(false);
    setPlaying(false);
    setCurrentTime(0);
    if (durationSeconds) setDuration(durationSeconds);
  }, [src, durationSeconds]);

  const togglePlay = async () => {
    const el = audioRef.current;
    if (!el || loadError) return;
    try {
      if (playing) {
        el.pause();
      } else {
        await el.play();
      }
    } catch {
      setLoadError(true);
    }
  };

  const handleSeek = (val: number) => {
    const el = audioRef.current;
    if (!el || !Number.isFinite(val)) return;
    el.currentTime = val;
    setCurrentTime(val);
  };

  return (
    <div className="rounded-xl border border-[#E5E9EF] bg-[#F7F8FA] p-3.5 space-y-2">
      <audio
        ref={audioRef}
        src={src}
        preload="metadata"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => {
          setPlaying(false);
          setCurrentTime(0);
        }}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration;
          if (Number.isFinite(d) && d > 0) setDuration(d);
        }}
        onError={() => setLoadError(true)}
      />

      {loadError ? (
        <div className="flex items-center justify-between gap-3 text-xs text-rose-700">
          <span className="inline-flex items-center gap-1.5">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>تعذر تشغيل التسجيل الصوتي على هذا المتصفح.</span>
          </span>
          {onDelete && (
            <button
              type="button"
              onClick={onDelete}
              className="text-rose-700 hover:underline font-semibold shrink-0 cursor-pointer"
            >
              حذف
            </button>
          )}
        </div>
      ) : (
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={togglePlay}
            aria-label={playing ? 'إيقاف مؤقت' : 'تشغيل التسجيل الصوتي'}
            className="h-11 w-11 rounded-full bg-[#1769AA] text-white flex items-center justify-center shrink-0 hover:bg-[#14588F] transition-colors cursor-pointer"
          >
            {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 mr-0.5" />}
          </button>

          <div className="flex-1 min-w-0 space-y-1">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-[#142B45] truncate">{title}</span>
              <span className="text-[#697586] tabular-nums shrink-0" dir="ltr">
                {formatDurationMmSs(currentTime)} / {formatDurationMmSs(duration)}
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={duration > 0 ? duration : 1}
              step={0.1}
              value={Math.min(currentTime, duration > 0 ? duration : 1)}
              onChange={(e) => handleSeek(Number(e.target.value))}
              aria-label="مؤشر تشغيل الصوت"
              dir="ltr"
              className="w-full h-1.5 accent-[#1769AA] cursor-pointer"
            />
            {fileSize !== undefined && (
              <p className="text-[11px] text-[#697586] tabular-nums">{formatBytesAr(fileSize)}</p>
            )}
          </div>

          {onDelete && (
            <button
              type="button"
              onClick={onDelete}
              aria-label="حذف التسجيل الصوتي"
              className="h-9 w-9 rounded-lg text-[#697586] hover:bg-rose-50 hover:text-rose-600 flex items-center justify-center shrink-0 cursor-pointer"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}

interface AttachmentViewerProps {
  attachments: RequestAttachment[];
  legacyPhotos?: string[];
  onDeleteAttachment?: (id: number) => void;
  title?: string;
}

export function AttachmentViewer({
  attachments,
  legacyPhotos = [],
  onDeleteAttachment,
  title = 'المرفقات المضافة من العميل',
}: AttachmentViewerProps) {
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [videoErrors, setVideoErrors] = useState<Record<number, boolean>>({});

  const audios = attachments.filter((a) => a.fileType === 'audio');
  const videos = attachments.filter((a) => a.fileType === 'video');
  const images = [
    ...attachments
      .filter((a) => a.fileType === 'image')
      .map((a) => ({ key: `att-${a.id}`, id: a.id, url: a.url, alt: a.originalFilename })),
    ...legacyPhotos.map((url, idx) => ({
      key: `legacy-${idx}`,
      id: null as number | null,
      url,
      alt: `صورة المشكلة ${idx + 1}`,
    })),
  ];

  if (audios.length === 0 && videos.length === 0 && images.length === 0) {
    return null;
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-[#142B45]">{title}</h3>
        <span className="text-xs text-[#697586] tabular-nums">
          {audios.length + videos.length + images.length} مرفق
        </span>
      </div>

      {/* Audio Recordings */}
      {audios.length > 0 && (
        <div className="space-y-2.5">
          {audios.map((att, idx) => (
            <AudioPlayerCard
              key={att.id}
              src={att.url}
              title={`تسجيل صوتي ${audios.length > 1 ? idx + 1 : ''}`.trim()}
              durationSeconds={att.durationSeconds}
              fileSize={att.fileSize}
              onDelete={onDeleteAttachment ? () => onDeleteAttachment(att.id) : undefined}
            />
          ))}
        </div>
      )}

      {/* Images Gallery */}
      {images.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
          {images.map((img) => (
            <div
              key={img.key}
              className="relative aspect-square rounded-xl overflow-hidden bg-[#F7F8FA] border border-[#E5E9EF] group"
            >
              <button
                type="button"
                onClick={() => setLightboxUrl(img.url)}
                className="w-full h-full cursor-pointer block"
              >
                <img
                  src={img.url}
                  alt={img.alt}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
                />
              </button>
              {onDeleteAttachment && img.id !== null && (
                <button
                  type="button"
                  onClick={() => onDeleteAttachment(img.id!)}
                  aria-label="حذف الصورة"
                  className="absolute top-2 left-2 h-8 w-8 rounded-lg bg-[#142B45]/80 text-white flex items-center justify-center hover:bg-rose-600 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Video Previews */}
      {videos.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {videos.map((vid) => (
            <div
              key={vid.id}
              className="rounded-xl overflow-hidden border border-[#E5E9EF] bg-[#142B45]/[0.03]"
            >
              {videoErrors[vid.id] ? (
                <div className="p-5 flex items-center justify-between gap-2 text-xs text-rose-700">
                  <span className="inline-flex items-center gap-1.5">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>تعذر تشغيل مقطع الفيديو.</span>
                  </span>
                  {onDeleteAttachment && (
                    <button
                      type="button"
                      onClick={() => onDeleteAttachment(vid.id)}
                      className="font-semibold hover:underline cursor-pointer"
                    >
                      حذف
                    </button>
                  )}
                </div>
              ) : (
                <video
                  src={vid.url}
                  controls
                  playsInline
                  preload="metadata"
                  onError={() => setVideoErrors((prev) => ({ ...prev, [vid.id]: true }))}
                  className="w-full max-h-72 bg-black object-contain"
                />
              )}
              <div className="px-3.5 py-2.5 bg-white border-t border-[#E5E9EF] flex items-center justify-between gap-2 text-xs">
                <span className="text-[#172B3A] font-medium truncate">{vid.originalFilename}</span>
                <div className="flex items-center gap-2.5 shrink-0">
                  <span className="text-[#697586] tabular-nums">{formatBytesAr(vid.fileSize)}</span>
                  {onDeleteAttachment && (
                    <button
                      type="button"
                      onClick={() => onDeleteAttachment(vid.id)}
                      aria-label="حذف الفيديو"
                      className="text-rose-600 hover:text-rose-700 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Lightbox */}
      {lightboxUrl && (
        <div
          className="fixed inset-0 z-50 bg-[#142B45]/90 flex items-center justify-center p-4"
          onClick={() => setLightboxUrl(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxUrl(null)}
            aria-label="إغلاق المعاينة"
            className="absolute top-4 left-4 h-11 w-11 rounded-full bg-white/15 text-white hover:bg-white/25 flex items-center justify-center cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
          <img
            src={lightboxUrl}
            alt="صورة مكبرة"
            onClick={(e) => e.stopPropagation()}
            className="max-w-full max-h-[88vh] rounded-xl object-contain"
          />
        </div>
      )}
    </div>
  );
}
