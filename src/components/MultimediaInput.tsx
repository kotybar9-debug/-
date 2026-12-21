import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  ImagePlus,
  Loader2,
  Mic,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Square,
  Trash2,
  Video,
} from 'lucide-react';
import {
  classifyMimeType,
  formatBytesAr,
  formatDurationMmSs,
  getMaxBytesForType,
  MEDIA_LIMITS,
} from '../lib/mediaConfig.ts';
import { getSessionToken } from '../lib/api.ts';
import {
  PROBLEM_SUGGESTIONS,
  type CategorySlug,
  type RequestAttachment,
} from '../lib/types.ts';
import { AudioPlayerCard } from './AttachmentViewer.tsx';
import { AlertBanner, InputClassName } from './ui/DesignSystem.tsx';

interface UploadTask {
  tempId: string;
  fileType: 'audio' | 'image' | 'video';
  filename: string;
  progress: number;
  error?: string;
  file: Blob;
  durationSeconds?: number;
}

interface MultimediaInputProps {
  categorySlug: CategorySlug;
  problemType: string;
  description: string;
  attachments: RequestAttachment[];
  onProblemTypeChange: (val: string) => void;
  onDescriptionChange: (val: string) => void;
  onAttachmentAdded: (att: RequestAttachment) => void;
  onAttachmentRemoved: (attId: number) => void;
}

function getSupportedAudioMime(): string {
  if (typeof MediaRecorder === 'undefined') return '';
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
    'audio/ogg',
  ];
  for (const mime of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(mime)) return mime;
    } catch {
      // continue checking
    }
  }
  return '';
}

function uploadFileWithProgress(
  file: Blob,
  filename: string,
  durationSeconds: number | undefined,
  onProgress: (pct: number) => void,
): Promise<RequestAttachment> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/attachments');
    xhr.withCredentials = true;
    xhr.setRequestHeader('X-Requested-With', 'SAYANATI-Client');
    const token = getSessionToken();
    if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);

    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable && ev.total > 0) {
        onProgress(Math.min(99, Math.round((ev.loaded / ev.total) * 100)));
      }
    };

    xhr.onload = () => {
      try {
        const data = JSON.parse(xhr.responseText || '{}');
        if (xhr.status >= 200 && xhr.status < 300 && data.attachment) {
          onProgress(100);
          resolve(data.attachment as RequestAttachment);
        } else {
          reject(new Error(data.error || 'تعذر رفع الملف. يرجى المحاولة مرة أخرى.'));
        }
      } catch {
        reject(new Error('استجابة غير متوقعة أثناء رفع الملف.'));
      }
    };

    xhr.onerror = () => reject(new Error('انقطع الاتصال أثناء الرفع. تحقق من الإنترنت وحاول مرة أخرى.'));
    xhr.ontimeout = () => reject(new Error('انتهت مهلة الرفع بسبب بطء الاتصال.'));
    xhr.timeout = 120000;

    const formData = new FormData();
    formData.append('file', file, filename);
    if (durationSeconds && Number.isFinite(durationSeconds)) {
      formData.append('durationSeconds', String(Math.round(durationSeconds * 10) / 10));
    }
    xhr.send(formData);
  });
}

function readVideoDuration(file: File): Promise<number | undefined> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const vid = document.createElement('video');
    vid.preload = 'metadata';
    const cleanup = () => URL.revokeObjectURL(url);
    vid.onloadedmetadata = () => {
      const d = Number.isFinite(vid.duration) ? vid.duration : undefined;
      cleanup();
      resolve(d);
    };
    vid.onerror = () => {
      cleanup();
      resolve(undefined);
    };
    vid.src = url;
  });
}

export function MultimediaInput({
  categorySlug,
  problemType,
  description,
  attachments,
  onProblemTypeChange,
  onDescriptionChange,
  onAttachmentAdded,
  onAttachmentRemoved,
}: MultimediaInputProps) {
  // Voice recorder states: ready -> recording <-> paused -> completed
  const [recState, setRecState] = useState<'ready' | 'recording' | 'paused' | 'completed'>('ready');
  const [recSeconds, setRecSeconds] = useState(0);
  const [levels, setLevels] = useState<number[]>(() => Array(18).fill(0.18));
  const [draftAudioBlob, setDraftAudioBlob] = useState<{ blob: Blob; url: string; duration: number; mime: string } | null>(null);
  const [mediaError, setMediaError] = useState('');

  const [uploadTasks, setUploadTasks] = useState<UploadTask[]>([]);
  const [replacingId, setReplacingId] = useState<number | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const timerRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const rafRef = useRef<number | null>(null);
  const recSecondsRef = useRef(0);

  const imageGalleryInputRef = useRef<HTMLInputElement | null>(null);
  const imageCameraInputRef = useRef<HTMLInputElement | null>(null);
  const videoGalleryInputRef = useRef<HTMLInputElement | null>(null);
  const videoCameraInputRef = useRef<HTMLInputElement | null>(null);
  const replaceImageInputRef = useRef<HTMLInputElement | null>(null);
  const replaceVideoInputRef = useRef<HTMLInputElement | null>(null);

  const audios = attachments.filter((a) => a.fileType === 'audio');
  const images = attachments.filter((a) => a.fileType === 'image');
  const videos = attachments.filter((a) => a.fileType === 'video');

  const cleanupStreams = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
      analyserRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      cleanupStreams();
      if (draftAudioBlob) URL.revokeObjectURL(draftAudioBlob.url);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const startVisualizer = (stream: MediaStream) => {
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      source.connect(analyser);
      audioCtxRef.current = ctx;
      analyserRef.current = analyser;
      const data = new Uint8Array(analyser.frequencyBinCount);

      const tick = () => {
        if (!analyserRef.current) return;
        analyserRef.current.getByteFrequencyData(data);
        const bars = Array.from({ length: 18 }, (_, i) => {
          const val = data[i % data.length] ?? 0;
          return Math.max(0.16, Math.min(1, val / 200));
        });
        setLevels(bars);
        rafRef.current = requestAnimationFrame(tick);
      };
      rafRef.current = requestAnimationFrame(tick);
    } catch {
      // Fallback bars remain rendered smoothly
    }
  };

  const stopTimer = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  const startTimer = () => {
    stopTimer();
    timerRef.current = window.setInterval(() => {
      recSecondsRef.current += 1;
      setRecSeconds(recSecondsRef.current);
      if (recSecondsRef.current >= MEDIA_LIMITS.maxAudioDurationSeconds) {
        stopRecording();
      }
    }, 1000);
  };

  const startRecording = async () => {
    setMediaError('');
    if (audios.length >= MEDIA_LIMITS.maxAudiosPerRequest) {
      setMediaError(`يمكنك إرفاق حتى ${MEDIA_LIMITS.maxAudiosPerRequest} تسجيلات صوتية لكل طلب.`);
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setMediaError('متصفحك الحالي لا يدعم التسجيل الصوتي المباشر. يمكنك إضافة صور أو فيديو أو كتابة وصف المشكلة.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];
      recSecondsRef.current = 0;
      setRecSeconds(0);

      const mime = getSupportedAudioMime();
      const recorder = mime
        ? new MediaRecorder(stream, { mimeType: mime })
        : new MediaRecorder(stream);

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = () => {
        const finalMime = recorder.mimeType || mime || 'audio/webm';
        const baseMime = finalMime.split(';')[0] || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: baseMime });
        const url = URL.createObjectURL(blob);
        const dur = Math.max(1, recSecondsRef.current);
        cleanupStreams();
        if (draftAudioBlob) URL.revokeObjectURL(draftAudioBlob.url);
        setDraftAudioBlob({ blob, url, duration: dur, mime: baseMime });
        setRecState('completed');
        setLevels(Array(18).fill(0.18));
      };

      mediaRecorderRef.current = recorder;
      recorder.start(250);
      setRecState('recording');
      startTimer();
      startVisualizer(stream);
    } catch (err) {
      cleanupStreams();
      const name = err instanceof Error ? err.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setMediaError('تم رفض صلاحية الميكروفون. يرجى السماح بالوصول إلى الميكروفون من إعدادات المتصفح ثم المحاولة مجدداً.');
      } else if (name === 'NotFoundError') {
        setMediaError('لم يتم العثور على ميكروفون متصل بهذا الجهاز.');
      } else {
        setMediaError('تعذر بدء التسجيل الصوتي. يمكنك إضافة صور أو فيديو أو كتابة وصف المشكلة.');
      }
      setRecState('ready');
    }
  };

  const pauseRecording = () => {
    const rec = mediaRecorderRef.current;
    if (rec && rec.state === 'recording') {
      rec.pause();
      stopTimer();
      setRecState('paused');
    }
  };

  const resumeRecording = () => {
    const rec = mediaRecorderRef.current;
    if (rec && rec.state === 'paused') {
      rec.resume();
      startTimer();
      setRecState('recording');
    }
  };

  const stopRecording = () => {
    const rec = mediaRecorderRef.current;
    if (rec && (rec.state === 'recording' || rec.state === 'paused')) {
      stopTimer();
      rec.stop();
    }
  };

  const discardDraftAudio = () => {
    if (draftAudioBlob) URL.revokeObjectURL(draftAudioBlob.url);
    setDraftAudioBlob(null);
    setRecSeconds(0);
    recSecondsRef.current = 0;
    setRecState('ready');
  };

  const saveDraftAudio = async () => {
    if (!draftAudioBlob) return;
    const ext = draftAudioBlob.mime.includes('mp4')
      ? 'm4a'
      : draftAudioBlob.mime.includes('ogg')
        ? 'ogg'
        : 'webm';
    const filename = `voice-note-${Date.now()}.${ext}`;
    const tempId = `aud-${Date.now()}`;
    const blobToUpload = draftAudioBlob.blob;
    const durationToSend = draftAudioBlob.duration;

    if (blobToUpload.size > MEDIA_LIMITS.maxAudioBytes) {
      setMediaError(`حجم التسجيل الصوتي يتجاوز الحد المسموح (${Math.round(MEDIA_LIMITS.maxAudioBytes / (1024 * 1024))} م.ب).`);
      return;
    }

    discardDraftAudio();
    await performUpload(tempId, 'audio', blobToUpload, filename, durationToSend);
  };

  const performUpload = async (
    tempId: string,
    fileType: 'audio' | 'image' | 'video',
    blob: Blob,
    filename: string,
    durationSeconds?: number,
    replaceTargetId?: number,
  ) => {
    setMediaError('');
    setUploadTasks((prev) => [
      ...prev.filter((t) => t.tempId !== tempId),
      { tempId, fileType, filename, progress: 5, file: blob, durationSeconds },
    ]);

    try {
      const uploaded = await uploadFileWithProgress(blob, filename, durationSeconds, (pct) => {
        setUploadTasks((prev) =>
          prev.map((t) => (t.tempId === tempId ? { ...t, progress: pct } : t)),
        );
      });
      setUploadTasks((prev) => prev.filter((t) => t.tempId !== tempId));
      onAttachmentAdded(uploaded);
      if (replaceTargetId !== undefined) {
        onAttachmentRemoved(replaceTargetId);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'تعذر رفع الملف.';
      setUploadTasks((prev) =>
        prev.map((t) => (t.tempId === tempId ? { ...t, progress: 0, error: msg } : t)),
      );
      setMediaError(msg);
    }
  };

  const handleFilesSelected = async (
    files: FileList | null,
    expectedType: 'image' | 'video',
    replaceTargetId?: number,
  ) => {
    if (!files || files.length === 0) return;
    setMediaError('');

    const currentCount = expectedType === 'image' ? images.length : videos.length;
    const maxCount =
      expectedType === 'image' ? MEDIA_LIMITS.maxImagesPerRequest : MEDIA_LIMITS.maxVideosPerRequest;
    const availableSlots = replaceTargetId !== undefined ? 1 : maxCount - currentCount;

    if (availableSlots <= 0) {
      setMediaError(
        expectedType === 'image'
          ? `الحد الأقصى للصور هو ${maxCount} صور لكل طلب.`
          : `الحد الأقصى لمقاطع الفيديو هو ${maxCount} لكل طلب.`,
      );
      return;
    }

    const picked = Array.from(files).slice(0, availableSlots);
    for (const file of picked) {
      const detected = classifyMimeType(file.type);
      if (detected !== expectedType) {
        setMediaError(
          expectedType === 'image'
            ? 'يرجى اختيار صورة بصيغة مدعومة (JPG أو PNG أو WebP).'
            : 'يرجى اختيار مقطع فيديو بصيغة مدعومة (MP4 أو WebM أو MOV).',
        );
        continue;
      }

      const maxBytes = getMaxBytesForType(expectedType);
      if (file.size > maxBytes) {
        setMediaError(
          expectedType === 'image'
            ? `حجم الصورة يتجاوز الحد الأقصى (${Math.round(maxBytes / (1024 * 1024))} م.ب).`
            : `حجم الفيديو يتجاوز الحد الأقصى (${Math.round(maxBytes / (1024 * 1024))} م.ب).`,
        );
        continue;
      }

      let durationSeconds: number | undefined;
      if (expectedType === 'video') {
        durationSeconds = await readVideoDuration(file);
        if (durationSeconds && durationSeconds > MEDIA_LIMITS.maxVideoDurationSeconds + 2) {
          setMediaError(
            `مدة الفيديو طويلة جداً. الحد الأقصى هو ${MEDIA_LIMITS.maxVideoDurationSeconds} ثانية.`,
          );
          continue;
        }
      }

      const tempId = `${expectedType}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      void performUpload(tempId, expectedType, file, file.name, durationSeconds, replaceTargetId);
    }
  };

  const retryTask = (task: UploadTask) => {
    void performUpload(task.tempId, task.fileType, task.file, task.filename, task.durationSeconds);
  };

  const dismissTask = (tempId: string) => {
    setUploadTasks((prev) => prev.filter((t) => t.tempId !== tempId));
  };

  return (
    <div className="space-y-6">
      <div className="space-y-1.5">
        <h1 className="font-display text-2xl font-bold text-[#142B45]">
          اشرح لنا المشكلة
        </h1>
        <p className="text-sm text-[#697586] leading-relaxed">
          اختر الطريقة الأسهل لك: صوت، صور، فيديو، أو كتابة — يمكنك الجمع بينها أو الاكتفاء بواحدة فقط.
        </p>
      </div>

      {mediaError && <AlertBanner tone="error">{mediaError}</AlertBanner>}

      {/* OPTION 1: VOICE RECORDING */}
      <section className="rounded-2xl border border-[#E5E9EF] bg-[#F7F8FA] p-4 sm:p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-0.5">
            <h2 className="font-display text-base font-bold text-[#142B45] flex items-center gap-2">
              <Mic className="h-5 w-5 text-[#1769AA] shrink-0" />
              <span>سجل شرح المشكلة بالصوت</span>
            </h2>
            <p className="text-xs text-[#697586]">
              اختياري · حتى {Math.round(MEDIA_LIMITS.maxAudioDurationSeconds / 60)} دقائق للتسجيل ({formatBytesAr(MEDIA_LIMITS.maxAudioBytes)} كحد أقصى)
            </p>
          </div>
          <span className="text-xs font-semibold whitespace-nowrap shrink-0 text-[#1769AA]">
            {recState === 'ready' && 'جاهز للتسجيل'}
            {recState === 'recording' && 'جاري التسجيل'}
            {recState === 'paused' && 'متوقف مؤقتاً'}
            {recState === 'completed' && 'اكتمل التسجيل'}
          </span>
        </div>

        {/* Ready state */}
        {recState === 'ready' && (
          <button
            type="button"
            onClick={startRecording}
            disabled={audios.length >= MEDIA_LIMITS.maxAudiosPerRequest}
            className="w-full min-h-[56px] px-5 py-3.5 rounded-xl bg-[#1769AA] hover:bg-[#14588F] disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold text-sm sm:text-base flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
          >
            <Mic className="h-5 w-5" />
            <span>
              {audios.length > 0 ? 'تسجيل شرح صوتي إضافي' : 'اضغط لبدء التسجيل الصوتي'}
            </span>
          </button>
        )}

        {/* Active recording / paused state */}
        {(recState === 'recording' || recState === 'paused') && (
          <div className="rounded-xl bg-white border border-[#E5E9EF] p-4 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span
                  className={`h-2.5 w-2.5 rounded-full shrink-0 ${
                    recState === 'recording' ? 'bg-rose-600 animate-pulse' : 'bg-amber-500'
                  }`}
                />
                <span className="text-sm font-bold text-[#142B45]">
                  {recState === 'recording' ? 'جاري التسجيل...' : 'متوقف مؤقتاً'}
                </span>
              </div>
              <span className="font-mono text-base font-bold text-[#142B45] tabular-nums" dir="ltr">
                {formatDurationMmSs(recSeconds)} / {formatDurationMmSs(MEDIA_LIMITS.maxAudioDurationSeconds)}
              </span>
            </div>

            {/* Waveform indicator */}
            <div className="h-12 flex items-center justify-center gap-1" aria-hidden="true">
              {levels.map((lv, idx) => (
                <div
                  key={idx}
                  className={`w-1.5 rounded-full transition-transform duration-100 ${
                    recState === 'recording' ? 'bg-[#1769AA]' : 'bg-[#CBD5E1]'
                  }`}
                  style={{
                    height: '40px',
                    transform: `scaleY(${recState === 'recording' ? lv : 0.2})`,
                  }}
                />
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {recState === 'recording' ? (
                <button
                  type="button"
                  onClick={pauseRecording}
                  className="min-h-[48px] px-4 rounded-xl border border-[#DCE2EA] bg-white hover:bg-[#F7F8FA] text-[#142B45] font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Pause className="h-4 w-4" />
                  <span>إيقاف مؤقت</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={resumeRecording}
                  className="min-h-[48px] px-4 rounded-xl bg-[#1769AA] hover:bg-[#14588F] text-white font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Play className="h-4 w-4" />
                  <span>متابعة التسجيل</span>
                </button>
              )}

              <button
                type="button"
                onClick={stopRecording}
                className="min-h-[48px] px-4 rounded-xl bg-[#142B45] hover:bg-[#0F2136] text-white font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <Square className="h-3.5 w-3.5 fill-current" />
                <span>إنهاء التسجيل</span>
              </button>
            </div>
          </div>
        )}

        {/* Completed draft awaiting user review before upload */}
        {recState === 'completed' && draftAudioBlob && (
          <div className="space-y-3">
            <AudioPlayerCard
              src={draftAudioBlob.url}
              title="معاينة التسجيل قبل الإرفاق"
              durationSeconds={draftAudioBlob.duration}
              fileSize={draftAudioBlob.blob.size}
            />
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={saveDraftAudio}
                className="flex-1 min-h-[48px] px-4 rounded-xl bg-[#19A7A1] hover:bg-[#148E89] text-white font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>اعتماد وإرفاق التسجيل</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  discardDraftAudio();
                  void startRecording();
                }}
                className="min-h-[48px] px-4 rounded-xl border border-[#DCE2EA] bg-white hover:bg-[#F7F8FA] text-[#142B45] font-semibold text-sm flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
                <span>إعادة</span>
              </button>
              <button
                type="button"
                onClick={discardDraftAudio}
                aria-label="حذف التسجيل"
                className="min-h-[48px] px-3.5 rounded-xl border border-rose-200 bg-white hover:bg-rose-50 text-rose-600 font-semibold text-sm flex items-center justify-center cursor-pointer"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {/* Uploaded audio attachments */}
        {audios.length > 0 && (
          <div className="space-y-2 pt-1">
            {audios.map((att, idx) => (
              <AudioPlayerCard
                key={att.id}
                src={att.url}
                title={`تسجيل صوتي مرفق ${audios.length > 1 ? idx + 1 : ''}`.trim()}
                durationSeconds={att.durationSeconds}
                fileSize={att.fileSize}
                onDelete={() => onAttachmentRemoved(att.id)}
              />
            ))}
          </div>
        )}
      </section>

      {/* OPTION 2: PHOTOS */}
      <section className="rounded-2xl border border-[#E5E9EF] bg-white p-4 sm:p-5 space-y-4">
        <div className="space-y-0.5">
          <h2 className="font-display text-base font-bold text-[#142B45] flex items-center gap-2">
            <ImagePlus className="h-5 w-5 text-[#19A7A1] shrink-0" />
            <span>أضف صور المشكلة</span>
          </h2>
          <p className="text-xs text-[#697586]">
            اختياري · JPG أو PNG أو WebP · حتى {MEDIA_LIMITS.maxImagesPerRequest} صور ({formatBytesAr(MEDIA_LIMITS.maxImageBytes)} للصورة)
          </p>
        </div>

        <input
          ref={imageCameraInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          capture="environment"
          className="hidden"
          onChange={(e) => {
            void handleFilesSelected(e.target.files, 'image');
            e.target.value = '';
          }}
        />
        <input
          ref={imageGalleryInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          className="hidden"
          onChange={(e) => {
            void handleFilesSelected(e.target.files, 'image');
            e.target.value = '';
          }}
        />
        <input
          ref={replaceImageInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={(e) => {
            if (replacingId !== null) {
              void handleFilesSelected(e.target.files, 'image', replacingId);
            }
            setReplacingId(null);
            e.target.value = '';
          }}
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={images.length >= MEDIA_LIMITS.maxImagesPerRequest}
            onClick={() => imageCameraInputRef.current?.click()}
            className="min-h-[48px] px-4 rounded-xl border border-[#DCE2EA] bg-[#F7F8FA] hover:border-[#1769AA] hover:bg-[#1769AA]/[0.04] disabled:opacity-50 text-[#142B45] font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Camera className="h-4 w-4 text-[#1769AA]" />
            <span>التقاط صورة بالكاميرا</span>
          </button>
          <button
            type="button"
            disabled={images.length >= MEDIA_LIMITS.maxImagesPerRequest}
            onClick={() => imageGalleryInputRef.current?.click()}
            className="min-h-[48px] px-4 rounded-xl border border-[#DCE2EA] bg-white hover:border-[#1769AA] hover:bg-[#F7F8FA] disabled:opacity-50 text-[#142B45] font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <ImagePlus className="h-4 w-4 text-[#19A7A1]" />
            <span>اختيار صور من الجهاز</span>
          </button>
        </div>

        {images.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-1">
            {images.map((img) => (
              <div
                key={img.id}
                className="relative aspect-square rounded-xl overflow-hidden border border-[#E5E9EF] bg-[#F7F8FA]"
              >
                <img
                  src={img.url}
                  alt={img.originalFilename}
                  className="w-full h-full object-cover"
                />
                <div className="absolute top-2 left-2 flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setReplacingId(img.id);
                      replaceImageInputRef.current?.click();
                    }}
                    aria-label="استبدال الصورة"
                    className="h-8 w-8 rounded-lg bg-[#142B45]/80 text-white hover:bg-[#1769AA] flex items-center justify-center cursor-pointer"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onAttachmentRemoved(img.id)}
                    aria-label="حذف الصورة"
                    className="h-8 w-8 rounded-lg bg-[#142B45]/80 text-white hover:bg-rose-600 flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* OPTION 3: VIDEO */}
      <section className="rounded-2xl border border-[#E5E9EF] bg-white p-4 sm:p-5 space-y-4">
        <div className="space-y-0.5">
          <h2 className="font-display text-base font-bold text-[#142B45] flex items-center gap-2">
            <Video className="h-5 w-5 text-[#142B45] shrink-0" />
            <span>صور فيديو للمشكلة</span>
          </h2>
          <p className="text-xs text-[#697586]">
            اختياري · MP4 أو WebM أو MOV · حتى {MEDIA_LIMITS.maxVideoDurationSeconds} ثانية ({formatBytesAr(MEDIA_LIMITS.maxVideoBytes)} كحد أقصى)
          </p>
        </div>

        <input
          ref={videoCameraInputRef}
          type="file"
          accept="video/mp4,video/webm,video/quicktime"
          capture="environment"
          className="hidden"
          onChange={(e) => {
            void handleFilesSelected(e.target.files, 'video');
            e.target.value = '';
          }}
        />
        <input
          ref={videoGalleryInputRef}
          type="file"
          accept="video/mp4,video/webm,video/quicktime"
          className="hidden"
          onChange={(e) => {
            void handleFilesSelected(e.target.files, 'video');
            e.target.value = '';
          }}
        />
        <input
          ref={replaceVideoInputRef}
          type="file"
          accept="video/mp4,video/webm,video/quicktime"
          className="hidden"
          onChange={(e) => {
            if (replacingId !== null) {
              void handleFilesSelected(e.target.files, 'video', replacingId);
            }
            setReplacingId(null);
            e.target.value = '';
          }}
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={videos.length >= MEDIA_LIMITS.maxVideosPerRequest}
            onClick={() => videoCameraInputRef.current?.click()}
            className="min-h-[48px] px-4 rounded-xl border border-[#DCE2EA] bg-[#F7F8FA] hover:border-[#142B45] disabled:opacity-50 text-[#142B45] font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Video className="h-4 w-4 text-[#142B45]" />
            <span>تصوير فيديو مباشر</span>
          </button>
          <button
            type="button"
            disabled={videos.length >= MEDIA_LIMITS.maxVideosPerRequest}
            onClick={() => videoGalleryInputRef.current?.click()}
            className="min-h-[48px] px-4 rounded-xl border border-[#DCE2EA] bg-white hover:border-[#142B45] hover:bg-[#F7F8FA] disabled:opacity-50 text-[#142B45] font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Video className="h-4 w-4 text-[#697586]" />
            <span>اختيار فيديو من الجهاز</span>
          </button>
        </div>

        {videos.length > 0 && (
          <div className="space-y-3 pt-1">
            {videos.map((vid) => (
              <div
                key={vid.id}
                className="rounded-xl overflow-hidden border border-[#E5E9EF] bg-[#F7F8FA]"
              >
                <video
                  src={vid.url}
                  controls
                  playsInline
                  preload="metadata"
                  className="w-full max-h-64 bg-black object-contain"
                />
                <div className="px-3.5 py-2.5 bg-white border-t border-[#E5E9EF] flex items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-[#172B3A] truncate">
                    {vid.originalFilename} · {formatBytesAr(vid.fileSize)}
                  </span>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setReplacingId(vid.id);
                        replaceVideoInputRef.current?.click();
                      }}
                      className="text-[#1769AA] font-semibold hover:underline cursor-pointer"
                    >
                      استبدال
                    </button>
                    <button
                      type="button"
                      onClick={() => onAttachmentRemoved(vid.id)}
                      className="text-rose-600 font-semibold hover:underline cursor-pointer"
                    >
                      حذف
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Active Upload Progress & Failed Upload Retry List */}
      {uploadTasks.length > 0 && (
        <div className="space-y-2">
          {uploadTasks.map((task) => (
            <div
              key={task.tempId}
              className="rounded-xl border border-[#E5E9EF] bg-white p-3.5 space-y-2"
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-2 font-semibold text-[#142B45] truncate">
                  {!task.error && <Loader2 className="h-3.5 w-3.5 animate-spin text-[#1769AA] shrink-0" />}
                  <span className="truncate">{task.filename}</span>
                </span>
                {task.error ? (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => retryTask(task)}
                      className="text-[#1769AA] font-semibold hover:underline cursor-pointer"
                    >
                      إعادة الرفع
                    </button>
                    <button
                      type="button"
                      onClick={() => dismissTask(task.tempId)}
                      className="text-[#697586] hover:text-rose-600 cursor-pointer"
                    >
                      إلغاء
                    </button>
                  </div>
                ) : (
                  <span className="tabular-nums text-[#697586] shrink-0">{task.progress}%</span>
                )}
              </div>
              {task.error ? (
                <p className="text-xs text-rose-700">{task.error}</p>
              ) : (
                <div className="h-1.5 w-full bg-[#E5E9EF] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#1769AA] transition-all duration-150"
                    style={{ width: `${task.progress}%` }}
                  />
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* OPTION 4: OPTIONAL WRITTEN DESCRIPTION */}
      <section className="rounded-2xl border border-[#E5E9EF] bg-white p-4 sm:p-5 space-y-4">
        <div className="space-y-1">
          <label htmlFor="prob-desc" className="block font-display text-base font-bold text-[#142B45]">
            اكتب تفاصيل إضافية عن المشكلة{' '}
            <span className="text-xs font-normal text-[#697586]">(اختياري إذا أرفقت صوتاً أو صوراً أو فيديو)</span>
          </label>
        </div>

        <div className="space-y-2">
          <label htmlFor="prob-type" className="block text-xs font-semibold text-[#172B3A]">
            عنوان مختصر <span className="font-normal text-[#94A0B2]">(اختياري)</span>
          </label>
          <input
            id="prob-type"
            type="text"
            value={problemType}
            onChange={(e) => onProblemTypeChange(e.target.value)}
            placeholder="مثال: تسرب مياه أسفل حوض المطبخ"
            className={InputClassName()}
          />
          <div className="flex flex-wrap gap-1.5">
            {PROBLEM_SUGGESTIONS[categorySlug].map((sug) => (
              <button
                key={sug}
                type="button"
                onClick={() => onProblemTypeChange(sug)}
                className="px-2.5 py-1.5 rounded-lg bg-[#F7F8FA] hover:bg-[#EAEEF3] text-xs text-[#172B3A] transition-colors cursor-pointer"
              >
                {sug}
              </button>
            ))}
          </div>
        </div>

        <textarea
          id="prob-desc"
          rows={3}
          value={description}
          onChange={(e) => onDescriptionChange(e.target.value)}
          placeholder="مثال: يوجد تسرب مياه أسفل حوض المطبخ..."
          className={InputClassName()}
        />
      </section>
    </div>
  );
}
