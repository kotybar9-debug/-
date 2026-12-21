import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { ArrowRight, RefreshCw, ShieldCheck, Smartphone, Upload, Wrench } from 'lucide-react';
import {
  CATEGORY_LABELS,
  CITIES,
  type CategorySlug,
  type UserProfile,
} from '../lib/types.ts';
import {
  COUNTRY_CODES,
  DEFAULT_COUNTRY_CODE,
  normalizeAndValidatePhone,
  normalizeDigits,
} from '../lib/phone.ts';
import { setSessionToken } from '../lib/api.ts';
import { AlertBanner, Button, InputClassName, Surface } from './ui/DesignSystem.tsx';
import type { AppView } from './Navbar.tsx';

interface AuthPagesProps {
  mode: 'login' | 'register-customer' | 'register-technician';
  onNavigate: (view: AppView) => void;
  onAuthSuccess: (user: UserProfile) => void;
}

type OtpPurpose = 'login' | 'register_customer' | 'register_technician';

function modeToPurpose(mode: AuthPagesProps['mode']): OtpPurpose {
  if (mode === 'register-customer') return 'register_customer';
  if (mode === 'register-technician') return 'register_technician';
  return 'login';
}

function formatCountdown(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return m > 0 ? `${m}:${String(s).padStart(2, '0')}` : `${s} ثانية`;
}

function readImageAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      reject(new Error('يرجى اختيار صورة بصيغة PNG أو JPG أو WebP.'));
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      reject(new Error('حجم الصورة يجب ألا يتجاوز 4 ميجابايت.'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxDim = 480;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = () => reject(new Error('تعذر قراءة الصورة المختارة.'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('تعذر قراءة الملف.'));
    reader.readAsDataURL(file);
  });
}

export function AuthPages({ mode, onNavigate, onAuthSuccess }: AuthPagesProps) {
  const [step, setStep] = useState<'phone' | 'otp'>('phone');
  const [dialCode, setDialCode] = useState<string>(DEFAULT_COUNTRY_CODE);
  const [phone, setPhone] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [sentPhoneE164, setSentPhoneE164] = useState('');

  // Unified customer & shared registration fields
  const [fullName, setFullName] = useState('');
  const [city, setCity] = useState('الرياض');

  // Technician-specific registration fields
  const [specialty, setSpecialty] = useState<CategorySlug>('plumbing');
  const [yearsExperience, setYearsExperience] = useState('3');
  const [serviceAreas, setServiceAreas] = useState<string[]>(['الرياض']);
  const [bio, setBio] = useState('');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);

  // Timers & status
  const [smsConfigured, setSmsConfigured] = useState<boolean | null>(null);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [expirySeconds, setExpirySeconds] = useState(0);

  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState('');
  const [infoMessage, setInfoMessage] = useState('');

  const selectedCountry = useMemo(
    () => COUNTRY_CODES.find((c) => c.dialCode === dialCode) ?? COUNTRY_CODES[0],
    [dialCode],
  );

  // Check real SMS provider configuration status from backend
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch('/api/auth/sms-status');
        if (res.ok) {
          const data = await res.json();
          if (active) setSmsConfigured(Boolean(data.configured));
        } else if (active) {
          setSmsConfigured(false);
        }
      } catch {
        if (active) setSmsConfigured(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  // Reset step when switching between login / register tabs
  useEffect(() => {
    setStep('phone');
    setOtpCode('');
    setError('');
    setInfoMessage('');
  }, [mode]);

  // Countdown timers for OTP resend cooldown and expiry
  useEffect(() => {
    if (resendCooldown <= 0 && expirySeconds <= 0) return;
    const timer = window.setInterval(() => {
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
      setExpirySeconds((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldown, expirySeconds]);

  const toggleArea = (area: string) => {
    setServiceAreas((prev) =>
      prev.includes(area) ? prev.filter((a) => a !== area) : [...prev, area],
    );
  };

  const handlePhotoUpload = async (file?: File) => {
    if (!file) return;
    setError('');
    try {
      const dataUrl = await readImageAsDataUrl(file);
      setAvatarUrl(dataUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر رفع الصورة.');
    }
  };

  const validatePreSendFields = (): boolean => {
    const phoneCheck = normalizeAndValidatePhone(dialCode, phone);
    if (!phoneCheck.valid) {
      setError(phoneCheck.error || 'رقم الجوال غير صحيح.');
      return false;
    }

    if (mode === 'register-customer' || mode === 'register-technician') {
      if (fullName.trim().length < 2) {
        setError('يرجى إدخال الاسم الكامل.');
        return false;
      }
    }

    if (mode === 'register-technician') {
      if (serviceAreas.length === 0) {
        setError('يرجى اختيار منطقة خدمة واحدة على الأقل.');
        return false;
      }
    }

    return true;
  };

  const requestOtp = async (isResend = false) => {
    setError('');
    setInfoMessage('');
    if (!validatePreSendFields()) return;

    if (isResend) setResending(true);
    else setSubmitting(true);

    try {
      const res = await fetch('/api/auth/otp/send', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'SAYANATI-Client',
        },
        credentials: 'include',
        body: JSON.stringify({
          dialCode,
          phone,
          purpose: modeToPurpose(mode),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (typeof data.retryAfterSeconds === 'number') {
          setResendCooldown(data.retryAfterSeconds);
        }
        if (data.smsConfigured === false) {
          setSmsConfigured(false);
        }
        throw new Error(data.error || 'تعذر إرسال رمز التحقق.');
      }

      setSentPhoneE164(data.phoneE164);
      setResendCooldown(Number(data.resendCooldownSeconds) || 60);
      setExpirySeconds(Number(data.expiresInSeconds) || 300);
      setOtpCode('');
      setStep('otp');
      setInfoMessage('تم إرسال رمز التحقق المكون من 6 أرقام عبر رسالة نصية إلى جوالك.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر إرسال رمز التحقق حالياً.');
    } finally {
      setSubmitting(false);
      setResending(false);
    }
  };

  const handleSendSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await requestOtp(false);
  };

  const handleVerifySubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setInfoMessage('');

    const cleanCode = normalizeDigits(otpCode);
    if (!/^\d{6}$/.test(cleanCode)) {
      setError('يرجى إدخال رمز التحقق المكون من 6 أرقام.');
      return;
    }

    setSubmitting(true);
    try {
      const payload: Record<string, unknown> = {
        dialCode,
        phone,
        code: cleanCode,
        purpose: modeToPurpose(mode),
      };

      if (mode === 'register-customer') {
        payload.fullName = fullName.trim();
        payload.city = city;
      } else if (mode === 'register-technician') {
        payload.fullName = fullName.trim();
        payload.city = serviceAreas[0] || city;
        payload.specialty = specialty;
        payload.yearsExperience = Number(yearsExperience) || 1;
        payload.serviceAreas = serviceAreas;
        payload.bio = bio.trim();
        payload.avatarUrl = avatarUrl;
      }

      const res = await fetch('/api/auth/otp/verify', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'SAYANATI-Client',
        },
        credentials: 'include',
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'تعذر التحقق من الرمز.');
      }

      setSessionToken(data.token);
      onAuthSuccess(data.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر التحقق من الرمز.');
    } finally {
      setSubmitting(false);
    }
  };

  const isRegister = mode !== 'login';

  return (
    <div className="max-w-lg mx-auto px-4 sm:px-6 py-10 sm:py-16">
      <div className="text-center mb-7">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#142B45] tracking-tight">
          {mode === 'login' && 'تسجيل الدخول برقم الجوال'}
          {mode === 'register-customer' && 'إنشاء حساب عميل'}
          {mode === 'register-technician' && 'تسجيل فني صيانة'}
        </h1>
        <p className="text-sm text-[#697586] mt-2">
          {mode === 'login' && 'أدخل رقم جوالك لاستلام رمز التحقق عبر رسالة نصية SMS.'}
          {mode === 'register-customer' &&
            'حساب موحد للمنازل والفنادق والمطاعم والمكاتب باستخدام رقم الجوال.'}
          {mode === 'register-technician' &&
            'وثّق رقم جوالك وقدّم ملفك المهني للمراجعة والاعتماد في السباكة أو الكهرباء أو التكييف.'}
        </p>
      </div>

      {/* Role/mode switcher tabs */}
      <div className="grid grid-cols-3 p-1 bg-[#EDF0F4] rounded-xl mb-5">
        {[
          { id: 'login' as AppView, label: 'دخول' },
          { id: 'register-customer' as AppView, label: 'عميل جديد' },
          { id: 'register-technician' as AppView, label: 'فني صيانة' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => {
              setError('');
              setInfoMessage('');
              onNavigate(tab.id);
            }}
            className={`py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              mode === tab.id
                ? 'bg-white text-[#142B45] shadow-xs'
                : 'text-[#697586] hover:text-[#172B3A]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <Surface className="overflow-hidden">
        <div className="p-6 sm:p-7 space-y-5">
          {smsConfigured === false && (
            <AlertBanner tone="warning">
              خدمة إرسال رموز التحقق عبر الرسائل النصية (SMS) غير مفعّلة بعد على الخادم. يجب إضافة
              بيانات مزود Twilio (TWILIO_ACCOUNT_SID، TWILIO_AUTH_TOKEN، TWILIO_FROM_NUMBER) لتشغيل
              تسجيل الدخول والتحقق الفعلي.
            </AlertBanner>
          )}

          {error && <AlertBanner tone="error">{error}</AlertBanner>}
          {infoMessage && !error && <AlertBanner tone="success">{infoMessage}</AlertBanner>}

          {step === 'phone' ? (
            <form onSubmit={handleSendSubmit} className="space-y-4">
              {mode === 'register-customer' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label htmlFor="cust-name" className="block text-xs font-semibold text-[#172B3A]">
                      الاسم الكامل
                    </label>
                    <input
                      id="cust-name"
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="مثال: أحمد المنصوري"
                      className={InputClassName()}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="cust-city" className="block text-xs font-semibold text-[#172B3A]">
                      المدينة
                    </label>
                    <select
                      id="cust-city"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className={InputClassName()}
                    >
                      {CITIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              {mode === 'register-technician' && (
                <>
                  <div className="space-y-1.5">
                    <label htmlFor="tech-name" className="block text-xs font-semibold text-[#172B3A]">
                      الاسم الكامل
                    </label>
                    <input
                      id="tech-name"
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="الاسم الثلاثي"
                      className={InputClassName()}
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label htmlFor="tech-spec" className="block text-xs font-semibold text-[#172B3A]">
                        التخصص
                      </label>
                      <select
                        id="tech-spec"
                        value={specialty}
                        onChange={(e) => setSpecialty(e.target.value as CategorySlug)}
                        className={InputClassName()}
                      >
                        {(['plumbing', 'electrical', 'ac'] as CategorySlug[]).map((slug) => (
                          <option key={slug} value={slug}>
                            {CATEGORY_LABELS[slug]}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1.5">
                      <label htmlFor="tech-exp" className="block text-xs font-semibold text-[#172B3A]">
                        سنوات الخبرة
                      </label>
                      <input
                        id="tech-exp"
                        type="number"
                        min={0}
                        max={50}
                        required
                        value={yearsExperience}
                        onChange={(e) => setYearsExperience(e.target.value)}
                        className={InputClassName('tabular-nums')}
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <span className="block text-xs font-semibold text-[#172B3A]">مناطق الخدمة</span>
                    <div className="flex flex-wrap gap-1.5">
                      {CITIES.map((c) => {
                        const active = serviceAreas.includes(c);
                        return (
                          <button
                            key={c}
                            type="button"
                            onClick={() => toggleArea(c)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                              active
                                ? 'bg-[#142B45] text-white border-[#142B45]'
                                : 'bg-white text-[#697586] border-[#DCE2EA] hover:border-[#1769AA]'
                            }`}
                          >
                            {c}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="tech-bio" className="block text-xs font-semibold text-[#172B3A]">
                      نبذة مهنية
                    </label>
                    <textarea
                      id="tech-bio"
                      rows={3}
                      value={bio}
                      onChange={(e) => setBio(e.target.value)}
                      placeholder="أبرز الأعمال والخبرات العملية..."
                      className={InputClassName()}
                    />
                  </div>

                  <div className="flex items-center gap-3.5 pt-1">
                    {avatarUrl ? (
                      <img
                        src={avatarUrl}
                        alt="الصورة الشخصية"
                        className="h-12 w-12 rounded-full object-cover border border-[#E6EAEF]"
                      />
                    ) : (
                      <div className="h-12 w-12 rounded-full bg-[#F7F8FA] border border-[#E6EAEF] flex items-center justify-center text-[#94A0B2]">
                        <Wrench className="h-4 w-4" />
                      </div>
                    )}
                    <label className="h-9 px-3.5 rounded-lg border border-[#DCE2EA] text-xs font-semibold text-[#172B3A] hover:bg-[#F7F8FA] cursor-pointer inline-flex items-center gap-2 transition-colors">
                      <Upload className="h-3.5 w-3.5" />
                      <span>{avatarUrl ? 'تغيير الصورة' : 'رفع صورة شخصية'}</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="hidden"
                        onChange={(e) => handlePhotoUpload(e.target.files?.[0])}
                      />
                    </label>
                  </div>
                </>
              )}

              {/* Phone number input with selectable country calling code (Yemen +967 default) */}
              <div className="space-y-1.5">
                <label htmlFor="auth-phone" className="block text-xs font-semibold text-[#172B3A]">
                  رقم الجوال
                </label>
                <div className="grid grid-cols-[140px_1fr] gap-2.5">
                  <select
                    id="auth-dial-code"
                    aria-label="رمز الدولة"
                    value={dialCode}
                    onChange={(e) => setDialCode(e.target.value)}
                    dir="ltr"
                    className={InputClassName('tabular-nums text-left px-2.5')}
                  >
                    {COUNTRY_CODES.map((c) => (
                      <option key={c.iso} value={c.dialCode}>
                        {c.dialCode} ({c.nameAr})
                      </option>
                    ))}
                  </select>
                  <input
                    id="auth-phone"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel-national"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder={selectedCountry.placeholder}
                    dir="ltr"
                    className={InputClassName('tabular-nums text-left')}
                  />
                </div>
                <p className="text-[11px] text-[#697586] flex items-center gap-1.5 pt-0.5">
                  <Smartphone className="h-3.5 w-3.5 text-[#1769AA]" />
                  <span>
                    سيُرسل رمز تحقق مكون من 6 أرقام عبر رسالة SMS إلى الرقم المختار (الافتراضي: اليمن
                    967+).
                  </span>
                </p>
              </div>

              <Button type="submit" variant="navy" size="lg" loading={submitting} className="w-full">
                إرسال رمز التحقق
              </Button>

              <p className="text-[11px] text-center text-[#697586] pt-1">
                الدخول والتسجيل في صيانتي يتم حصراً عبر رقم الجوال ورمز التحقق (OTP).
              </p>
            </form>
          ) : (
            <form onSubmit={handleVerifySubmit} className="space-y-4">
              <div className="rounded-xl border border-[#E6EAEF] bg-[#F7F8FA] p-4 flex items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <p className="text-xs text-[#697586]">تم إرسال رمز التحقق إلى</p>
                  <p className="text-sm font-bold text-[#142B45] tabular-nums" dir="ltr">
                    {sentPhoneE164}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setStep('phone');
                    setOtpCode('');
                    setError('');
                    setInfoMessage('');
                  }}
                  className="text-xs font-semibold text-[#1769AA] hover:text-[#142B45] inline-flex items-center gap-1 cursor-pointer"
                >
                  <ArrowRight className="h-3.5 w-3.5" />
                  تعديل الرقم
                </button>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="auth-otp" className="block text-xs font-semibold text-[#172B3A]">
                  رمز التحقق (6 أرقام)
                </label>
                <input
                  id="auth-otp"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  required
                  value={otpCode}
                  onChange={(e) => setOtpCode(normalizeDigits(e.target.value).slice(0, 6))}
                  placeholder="••••••"
                  dir="ltr"
                  className={InputClassName(
                    'tabular-nums text-center text-xl font-bold tracking-[0.45em]',
                  )}
                />
                <div className="flex items-center justify-between text-[11px] text-[#697586] pt-1">
                  <span className="inline-flex items-center gap-1">
                    <ShieldCheck className="h-3.5 w-3.5 text-[#19A7A1]" />
                    {expirySeconds > 0
                      ? `ينتهي الرمز خلال ${formatCountdown(expirySeconds)}`
                      : 'انتهت صلاحية الرمز — اطلب رمزاً جديداً'}
                  </span>
                  <button
                    type="button"
                    disabled={resendCooldown > 0 || resending}
                    onClick={() => requestOtp(true)}
                    className={`inline-flex items-center gap-1 font-semibold transition-colors ${
                      resendCooldown > 0 || resending
                        ? 'text-[#94A0B2] cursor-not-allowed'
                        : 'text-[#1769AA] hover:text-[#142B45] cursor-pointer'
                    }`}
                  >
                    <RefreshCw className={`h-3 w-3 ${resending ? 'animate-spin' : ''}`} />
                    {resendCooldown > 0
                      ? `إعادة الإرسال (${resendCooldown}ث)`
                      : 'إعادة إرسال الرمز'}
                  </button>
                </div>
              </div>

              <Button type="submit" variant="navy" size="lg" loading={submitting} className="w-full">
                {isRegister ? 'تحقق وإنشاء الحساب' : 'تحقق وتسجيل الدخول'}
              </Button>
            </form>
          )}
        </div>
      </Surface>
    </div>
  );
}
