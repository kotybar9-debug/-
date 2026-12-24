import { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  Loader2,
  MapPin,
  Wind,
  Wrench,
  Zap,
} from 'lucide-react';
import {
  CATEGORY_LABELS,
  CITIES,
  PROPERTY_TYPES,
  type CategorySlug,
  type PriorityType,
  type RequestAttachment,
  type UserProfile,
} from '../lib/types.ts';
import { apiFetch } from '../lib/api.ts';
import { getRealCurrentLocation } from '../lib/geolocation.ts';
import { MultimediaInput } from './MultimediaInput.tsx';
import { AttachmentViewer } from './AttachmentViewer.tsx';
import { AlertBanner, Button, InputClassName, Surface } from './ui/DesignSystem.tsx';

interface RequestFormPageProps {
  user: UserProfile | null;
  initialCategory?: CategorySlug;
  onCancel: () => void;
  onRequireLogin: () => void;
  onCreated: (requestId: number) => void;
}

const STEP_LABELS = [
  'اختر الخدمة',
  'اشرح المشكلة',
  'العقار والموقع',
  'الأولوية والموعد',
  'المراجعة والإرسال',
];

export function RequestFormPage({
  user,
  initialCategory = 'plumbing',
  onCancel,
  onRequireLogin,
  onCreated,
}: RequestFormPageProps) {
  const [step, setStep] = useState(1);
  const [categorySlug, setCategorySlug] = useState<CategorySlug>(initialCategory);
  const [propertyType, setPropertyType] = useState<string>(PROPERTY_TYPES[0]);
  const [problemType, setProblemType] = useState('');
  const [description, setDescription] = useState('');
  const [attachments, setAttachments] = useState<RequestAttachment[]>([]);
  const [city, setCity] = useState(user?.city || 'صنعاء');
  const [address, setAddress] = useState('');
  const [locationNotes, setLocationNotes] = useState('');
  const [contactPhone, setContactPhone] = useState(user?.phone || '');
  const [locating, setLocating] = useState(false);
  const [priority, setPriority] = useState<PriorityType>('normal');
  const [preferredDate, setPreferredDate] = useState('');
  const [preferredTime, setPreferredTime] = useState('10:00 صباحاً');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!user) {
    return (
      <div className="max-w-lg mx-auto px-4 py-14">
        <Surface className="p-7 sm:p-8 text-center space-y-4">
          <h2 className="font-display text-2xl font-bold text-[#142B45]">
            سجّل دخولك لتقديم طلب صيانة
          </h2>
          <p className="text-sm text-[#697586] leading-relaxed">
            لضمان خصوصية بياناتك ومرفقاتك واستقبال عروض الفنيين المعتمدين، يرجى تسجيل الدخول برقم الجوال.
          </p>
          <div className="flex flex-col sm:flex-row gap-2.5 justify-center pt-2">
            <Button size="lg" onClick={onRequireLogin}>
              الدخول برقم الجوال
            </Button>
            <Button size="lg" variant="secondary" onClick={onCancel}>
              العودة
            </Button>
          </div>
        </Surface>
      </div>
    );
  }

  if (user.role !== 'customer') {
    return (
      <div className="max-w-lg mx-auto px-4 py-14">
        <Surface className="p-7 sm:p-8 text-center space-y-4">
          <h2 className="font-display text-xl font-bold text-[#142B45]">
            تقديم طلبات الصيانة متاح لحسابات العملاء
          </h2>
          <p className="text-sm text-[#697586]">
            يمكنك التبديل إلى حساب «العميل» من شريط المعاينة بالأعلى لتجربة خطوات إنشاء الطلب.
          </p>
          <Button variant="navy" onClick={onCancel}>
            العودة
          </Button>
        </Surface>
      </div>
    );
  }

  const handleAttachmentRemoved = async (attId: number) => {
    setAttachments((prev) => prev.filter((a) => a.id !== attId));
    try {
      await apiFetch(`/api/attachments/${attId}`, { method: 'DELETE' });
    } catch {
      // ignore cleanup error on client
    }
  };

  const handleUseCurrentLocation = async () => {
    setLocating(true);
    setError('');
    try {
      const detected = await getRealCurrentLocation((initial) => {
        const coordsNote = `إحداثيات GPS: ${initial.coordsLabel}`;
        setLocationNotes((prev) =>
          prev.includes('GPS:') ? prev : [prev, coordsNote].filter(Boolean).join(' — '),
        );
      });
      setAddress(detected.addressLabel);
      const matchedCity = detected.city
        ? CITIES.find((c) => detected.city?.includes(c) || c.includes(detected.city!))
        : undefined;
      if (matchedCity) setCity(matchedCity);
      const coordsNote = `إحداثيات GPS: ${detected.coordsLabel}`;
      setLocationNotes((prev) =>
        prev.includes('GPS:')
          ? prev.replace(/إحداثيات GPS:\s*[^—]+/, coordsNote)
          : [prev, coordsNote].filter(Boolean).join(' — '),
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'لم يتم منح صلاحية الموقع. يمكنك كتابة العنوان يدوياً بكل سهولة.',
      );
    } finally {
      setLocating(false);
    }
  };

  const validateStep = (s: number): string => {
    if (s === 2) {
      const hasMedia = attachments.length > 0;
      const hasText = description.trim().length >= 5 || problemType.trim().length >= 5;
      if (!hasMedia && !hasText) {
        return 'يرجى شرح المشكلة بالصوت أو الصور أو الفيديو أو كتابة وصف مختصر.';
      }
    }
    if (s === 3) {
      if (address.trim().length < 3) return 'يرجى كتابة العنوان أو تحديد الموقع.';
      if (contactPhone.trim().length < 8) return 'يرجى إدخال رقم جوال صحيح للتواصل.';
    }
    return '';
  };

  const goNext = () => {
    const err = validateStep(step);
    if (err) {
      setError(err);
      return;
    }
    setError('');
    setStep((s) => Math.min(5, s + 1));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const goBack = () => {
    setError('');
    if (step === 1) {
      onCancel();
      return;
    }
    setStep((s) => Math.max(1, s - 1));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmit = async () => {
    setError('');
    const err2 = validateStep(2);
    const err3 = validateStep(3);
    if (err2) {
      setStep(2);
      setError(err2);
      return;
    }
    if (err3) {
      setStep(3);
      setError(err3);
      return;
    }

    setSubmitting(true);
    try {
      const notesCombined = [
        propertyType ? `نوع العقار: ${propertyType}` : '',
        locationNotes.trim(),
      ]
        .filter(Boolean)
        .join(' — ');

      const res = await apiFetch('/api/requests', {
        method: 'POST',
        body: JSON.stringify({
          categorySlug,
          problemType: problemType.trim(),
          description: description.trim(),
          attachmentIds: attachments.map((a) => a.id),
          photos: [],
          city,
          address: address.trim(),
          locationNotes: notesCombined || null,
          priority,
          preferredDate: preferredDate || null,
          preferredTime: priority === 'normal' ? preferredTime || null : 'أقرب وقت متاح',
          contactPhone: contactPhone.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'تعذر إرسال طلب الصيانة.');
      onCreated(data.request.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'حدث خطأ أثناء إرسال الطلب.');
    } finally {
      setSubmitting(false);
    }
  };

  const categories: Array<{ slug: CategorySlug; desc: string; icon: typeof Wrench }> = [
    { slug: 'plumbing', desc: 'تسربات، خلاطات، صرف، سخانات وخزانات', icon: Wrench },
    { slug: 'electrical', desc: 'قواطع، التماس، إنارة، أفياش ولوحات توزيع', icon: Zap },
    { slug: 'ac', desc: 'تنظيف، فريون، أعطال السبليت والمركزي', icon: Wind },
  ];

  const progressPct = (step / 5) * 100;

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 pt-5 pb-28 md:py-10 space-y-5">
      {/* Guided Progress Header */}
      <div className="space-y-3">
        <div className="flex items-center justify-between text-xs gap-2">
          <button
            type="button"
            onClick={goBack}
            className="min-h-[40px] inline-flex items-center gap-1.5 font-semibold text-[#697586] hover:text-[#142B45] cursor-pointer"
          >
            <ArrowRight className="h-4 w-4" />
            <span>{step === 1 ? 'إلغاء' : 'السابق'}</span>
          </button>
          <span className="font-semibold text-[#697586] tabular-nums whitespace-nowrap">
            خطوة {step} من 5 · <span className="text-[#142B45]">{STEP_LABELS[step - 1]}</span>
          </span>
        </div>

        <div className="h-1.5 w-full bg-[#E5E9EF] rounded-full overflow-hidden">
          <div
            className="h-full bg-[#1769AA] rounded-full transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {/* Clean clickable step labels on larger screens */}
        <div className="hidden sm:grid grid-cols-5 gap-2 text-[11px] text-center">
          {STEP_LABELS.map((label, idx) => {
            const num = idx + 1;
            const reached = num <= step;
            return (
              <button
                key={label}
                type="button"
                disabled={num > step}
                onClick={() => {
                  if (num < step) {
                    setError('');
                    setStep(num);
                  }
                }}
                className={`truncate transition-colors ${
                  num === step
                    ? 'font-bold text-[#142B45]'
                    : reached
                      ? 'text-[#1769AA] hover:underline cursor-pointer'
                      : 'text-[#94A0B2] cursor-default'
                }`}
              >
                {num}. {label}
              </button>
            );
          })}
        </div>
      </div>

      <Surface className="p-5 sm:p-8 space-y-6">
        {error && <AlertBanner tone="error">{error}</AlertBanner>}

        {/* STEP 1 — SELECT SERVICE CATEGORY */}
        {step === 1 && (
          <div className="space-y-5">
            <div className="space-y-1.5">
              <h1 className="font-display text-2xl font-bold text-[#142B45]">
                اختر نوع الخدمة
              </h1>
              <p className="text-sm text-[#697586]">
                نوفر لك فنيين متخصصين في السباكة والكهرباء والتكييف.
              </p>
            </div>

            <div className="space-y-3">
              {categories.map(({ slug, desc, icon: Icon }) => {
                const selected = categorySlug === slug;
                return (
                  <button
                    key={slug}
                    type="button"
                    onClick={() => {
                      setCategorySlug(slug);
                      setProblemType('');
                    }}
                    className={`w-full min-h-[76px] p-4 sm:p-5 rounded-2xl border text-right flex items-center justify-between gap-4 transition-colors cursor-pointer ${
                      selected
                        ? 'border-[#1769AA] bg-[#1769AA]/[0.05]'
                        : 'border-[#E5E9EF] bg-white hover:border-[#B9C4D2] hover:bg-[#F7F8FA]'
                    }`}
                  >
                    <div className="flex items-center gap-4">
                      <div
                        className={`h-12 w-12 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                          selected ? 'bg-[#1769AA] text-white' : 'bg-[#F7F8FA] text-[#142B45]'
                        }`}
                      >
                        <Icon className="h-6 w-6" strokeWidth={1.8} />
                      </div>
                      <div>
                        <p className="font-display text-lg font-bold text-[#142B45]">
                          {CATEGORY_LABELS[slug]}
                        </p>
                        <p className="text-xs sm:text-sm text-[#697586] mt-0.5">{desc}</p>
                      </div>
                    </div>
                    <div
                      className={`h-6 w-6 rounded-full border flex items-center justify-center shrink-0 ${
                        selected
                          ? 'bg-[#1769AA] border-[#1769AA] text-white'
                          : 'border-[#CBD5E1]'
                      }`}
                    >
                      {selected && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* STEP 2 — MULTIMEDIA PROBLEM DESCRIPTION */}
        {step === 2 && (
          <MultimediaInput
            categorySlug={categorySlug}
            problemType={problemType}
            description={description}
            attachments={attachments}
            onProblemTypeChange={setProblemType}
            onDescriptionChange={setDescription}
            onAttachmentAdded={(att) => {
              setAttachments((prev) => [...prev, att]);
              setError('');
            }}
            onAttachmentRemoved={(attId) => void handleAttachmentRemoved(attId)}
          />
        )}

        {/* STEP 3 — PROPERTY & LOCATION */}
        {step === 3 && (
          <div className="space-y-5">
            <div className="space-y-1.5">
              <h1 className="font-display text-2xl font-bold text-[#142B45]">
                نوع العقار والموقع
              </h1>
              <p className="text-sm text-[#697586]">
                لا يظهر عنوانك التفصيلي أو رقم جوالك إلا للفني الذي تختاره.
              </p>
            </div>

            <div className="space-y-2">
              <span className="block text-xs font-semibold text-[#172B3A]">نوع العقار</span>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {PROPERTY_TYPES.map((pt) => {
                  const active = propertyType === pt;
                  return (
                    <button
                      key={pt}
                      type="button"
                      onClick={() => setPropertyType(pt)}
                      className={`min-h-[44px] px-3 rounded-xl text-sm font-semibold border transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#142B45] text-white border-[#142B45]'
                          : 'bg-white text-[#172B3A] border-[#E5E9EF] hover:border-[#1769AA]'
                      }`}
                    >
                      {pt}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="req-city" className="block text-xs font-semibold text-[#172B3A]">
                  المدينة
                </label>
                <select
                  id="req-city"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className={InputClassName('min-h-[46px]')}
                >
                  {CITIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label htmlFor="req-phone" className="block text-xs font-semibold text-[#172B3A]">
                  رقم التواصل
                </label>
                <input
                  id="req-phone"
                  type="tel"
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  placeholder="77xxxxxxx أو 05xxxxxxxx"
                  dir="ltr"
                  className={InputClassName('min-h-[46px] tabular-nums text-left')}
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="req-address" className="block text-xs font-semibold text-[#172B3A]">
                  العنوان أو وصف الموقع
                </label>
                <button
                  type="button"
                  disabled={locating}
                  onClick={handleUseCurrentLocation}
                  className="text-xs font-semibold text-[#1769AA] hover:text-[#142B45] inline-flex items-center gap-1 cursor-pointer"
                >
                  {locating ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <MapPin className="h-3.5 w-3.5" />
                  )}
                  <span>تحديد موقعي الحالي</span>
                </button>
              </div>
              <input
                id="req-address"
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="الحي، الشارع، رقم المبنى أو اسم المنشأة"
                className={InputClassName('min-h-[46px]')}
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="req-notes" className="block text-xs font-semibold text-[#172B3A]">
                ملاحظات الوصول <span className="text-[#94A0B2] font-normal">(اختياري)</span>
              </label>
              <input
                id="req-notes"
                type="text"
                value={locationNotes}
                onChange={(e) => setLocationNotes(e.target.value)}
                placeholder="مثال: البوابة الجانبية أو استقبال الصيانة"
                className={InputClassName('min-h-[46px]')}
              />
            </div>
          </div>
        )}

        {/* STEP 4 — PRIORITY & APPOINTMENT */}
        {step === 4 && (
          <div className="space-y-5">
            <div className="space-y-1.5">
              <h1 className="font-display text-2xl font-bold text-[#142B45]">
                الأولوية والموعد المناسب
              </h1>
              <p className="text-sm text-[#697586]">
                حدد إذا كنت تحتاج خدمة عاجلة اليوم أم موعداً مجدولاً.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setPriority('normal')}
                className={`min-h-[84px] p-4 rounded-2xl border text-right transition-colors cursor-pointer space-y-1 ${
                  priority === 'normal'
                    ? 'border-[#1769AA] bg-[#1769AA]/[0.05]'
                    : 'border-[#E5E9EF] hover:bg-[#F7F8FA]'
                }`}
              >
                <p className="font-display text-base font-bold text-[#142B45]">طلب عادي (مجدول)</p>
                <p className="text-xs text-[#697586]">اختر اليوم والوقت الأنسب لك</p>
              </button>

              <button
                type="button"
                onClick={() => setPriority('urgent')}
                className={`min-h-[84px] p-4 rounded-2xl border text-right transition-colors cursor-pointer space-y-1 ${
                  priority === 'urgent'
                    ? 'border-amber-500 bg-amber-50/70'
                    : 'border-[#E5E9EF] hover:bg-[#F7F8FA]'
                }`}
              >
                <p className="font-display text-base font-bold text-[#142B45] flex items-center gap-1.5">
                  <AlertTriangle className="h-4 w-4 text-amber-600" />
                  <span>طلب عاجل</span>
                </p>
                <p className="text-xs text-[#697586]">يصل بأولوية للفنيين المتاحين اليوم</p>
              </button>
            </div>

            {priority === 'normal' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                <div className="space-y-1.5">
                  <label htmlFor="req-date" className="block text-xs font-semibold text-[#172B3A]">
                    التاريخ المفضل <span className="font-normal text-[#94A0B2]">(اختياري)</span>
                  </label>
                  <input
                    id="req-date"
                    type="date"
                    value={preferredDate}
                    onChange={(e) => setPreferredDate(e.target.value)}
                    className={InputClassName('min-h-[46px] tabular-nums')}
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="req-time" className="block text-xs font-semibold text-[#172B3A]">
                    الوقت المناسب
                  </label>
                  <select
                    id="req-time"
                    value={preferredTime}
                    onChange={(e) => setPreferredTime(e.target.value)}
                    className={InputClassName('min-h-[46px]')}
                  >
                    <option>09:00 صباحاً</option>
                    <option>10:00 صباحاً</option>
                    <option>12:00 ظهراً</option>
                    <option>02:00 ظهراً</option>
                    <option>05:00 مساءً</option>
                    <option>08:00 مساءً</option>
                  </select>
                </div>
              </div>
            )}
          </div>
        )}

        {/* STEP 5 — REVIEW & SUBMIT */}
        {step === 5 && (
          <div className="space-y-6">
            <div className="space-y-1.5">
              <h1 className="font-display text-2xl font-bold text-[#142B45]">
                مراجعة الطلب وإرساله
              </h1>
              <p className="text-sm text-[#697586]">
                راجع التفاصيل والمرفقات قبل الإرسال إلى الفنيين المعتمدين في منطقتك.
              </p>
            </div>

            <div className="divide-y divide-[#E5E9EF] border-y border-[#E5E9EF] text-sm">
              <div className="py-3.5 flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs text-[#697586]">الخدمة</p>
                  <p className="font-bold text-[#142B45] mt-0.5">{CATEGORY_LABELS[categorySlug]}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="text-xs font-semibold text-[#1769AA] hover:underline cursor-pointer"
                >
                  تعديل
                </button>
              </div>

              <div className="py-3.5 flex items-start justify-between gap-4">
                <div className="min-w-0 space-y-1">
                  <p className="text-xs text-[#697586]">شرح المشكلة</p>
                  {problemType.trim() && (
                    <p className="font-bold text-[#142B45]">{problemType}</p>
                  )}
                  <p className="text-xs text-[#172B3A] leading-relaxed">
                    {description.trim() || 'تم توضيح المشكلة عبر المرفقات الصوتية أو المرئية أدناه.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="text-xs font-semibold text-[#1769AA] hover:underline cursor-pointer shrink-0"
                >
                  تعديل
                </button>
              </div>

              <div className="py-3.5 flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs text-[#697586]">العقار والموقع</p>
                  <p className="font-bold text-[#142B45] mt-0.5">
                    {propertyType} · {city}
                  </p>
                  <p className="text-xs text-[#697586] mt-0.5">{address}</p>
                  <p className="text-xs text-[#697586] mt-0.5 tabular-nums" dir="ltr">
                    {contactPhone}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  className="text-xs font-semibold text-[#1769AA] hover:underline cursor-pointer shrink-0"
                >
                  تعديل
                </button>
              </div>

              <div className="py-3.5 flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs text-[#697586]">الأولوية والموعد</p>
                  <p className="font-bold text-[#142B45] mt-0.5">
                    {priority === 'urgent' ? 'طلب عاجل' : 'طلب عادي (مجدول)'}
                    {priority === 'normal' && preferredDate ? ` · ${preferredDate}` : ''}
                    {priority === 'normal' && preferredTime ? ` · ${preferredTime}` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setStep(4)}
                  className="text-xs font-semibold text-[#1769AA] hover:underline cursor-pointer shrink-0"
                >
                  تعديل
                </button>
              </div>
            </div>

            {attachments.length > 0 && (
              <AttachmentViewer
                attachments={attachments}
                title="المرفقات الجاهزة للإرسال"
                onDeleteAttachment={(id) => void handleAttachmentRemoved(id)}
              />
            )}
          </div>
        )}

        {/* Footer actions */}
        <div className="pt-4 border-t border-[#E5E9EF] flex items-center justify-between gap-3">
          <Button variant="ghost" size="md" onClick={goBack}>
            {step === 1 ? 'إلغاء' : 'السابق'}
          </Button>
          {step < 5 ? (
            <Button size="lg" onClick={goNext} className="min-w-[140px]">
              <span>التالي</span>
              <ArrowLeft className="h-4 w-4" />
            </Button>
          ) : (
            <Button
              size="lg"
              variant="teal"
              loading={submitting}
              onClick={handleSubmit}
              className="min-w-[180px]"
            >
              إرسال طلب الصيانة
            </Button>
          )}
        </div>
      </Surface>
    </div>
  );
}
