import { useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Building2,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  FileText,
  Home,
  Lock,
  LogIn,
  ShieldCheck,
  Trash2,
  Upload,
  User,
  UserPlus,
  Wrench,
  X,
} from 'lucide-react';
import {
  DISTRICT_PRESETS,
  type ClientType,
  type ServiceCategory,
  type ServiceId,
} from '../../siyanati/types.ts';
import type {
  AuthResult,
  RegisterClientInput,
  RegisterTechnicianInput,
} from '../../siyanati/useSiyanatiStore.ts';

type AuthMode = 'login' | 'signup';
type AuthRole = 'client' | 'technician';

const YEMEN_CITIES = ['صنعاء', 'عدن', 'تعز', 'الحديدة', 'المكلا', 'إب', 'ذمار'];

interface AuthModalProps {
  open: boolean;
  initialMode?: AuthMode;
  initialRole?: AuthRole;
  services: ServiceCategory[];
  onClose: () => void;
  onLogin: (
    username: string,
    password: string,
    role: AuthRole,
  ) => Promise<AuthResult>;
  onRegisterClient: (input: RegisterClientInput) => Promise<AuthResult>;
  onRegisterTechnician: (input: RegisterTechnicianInput) => Promise<AuthResult>;
  onQuickDemoLogin: (role: AuthRole) => AuthResult;
  onOpenAdminFromPending?: () => void;
  onToast: (msg: string) => void;
}

export function AuthModal({
  open,
  initialMode = 'login',
  initialRole = 'client',
  services,
  onClose,
  onLogin,
  onRegisterClient,
  onRegisterTechnician,
  onQuickDemoLogin,
  onOpenAdminFromPending,
  onToast,
}: AuthModalProps) {
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [role, setRole] = useState<AuthRole>(initialRole);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [pendingNotice, setPendingNotice] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // Login fields
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Shared signup fields
  const [fullName, setFullName] = useState('');
  const [signupUsername, setSignupUsername] = useState('');
  const [phone, setPhone] = useState('');
  const [signupPassword, setSignupPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Client signup fields
  const [city, setCity] = useState('صنعاء');
  const [clientType, setClientType] = useState<ClientType>('individual');

  // Technician signup fields
  const [serviceId, setServiceId] = useState<ServiceId>(services[0]?.id ?? 'plumbing');
  const [district, setDistrict] = useState(DISTRICT_PRESETS[0].label);
  const [yearsExperience, setYearsExperience] = useState('3');
  const [nationalIdRef, setNationalIdRef] = useState('');
  const [bio, setBio] = useState('');
  const [docNames, setDocNames] = useState<string[]>([]);

  if (!open) return null;

  const resetFeedback = () => {
    setErrorMsg('');
    setPendingNotice(false);
  };

  const handleFilePick = (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;
    const nextNames = files.map((f) => f.name.slice(0, 60));
    setDocNames((prev) => Array.from(new Set([...prev, ...nextNames])).slice(0, 4));
    e.target.value = '';
  };

  const handleLoginSubmit = async (e: FormEvent) => {
    e.preventDefault();
    resetFeedback();
    setSubmitting(true);
    try {
      const res = await onLogin(loginUsername, loginPassword, role);
      if (!res.ok) {
        if (res.pendingApproval) setPendingNotice(true);
        setErrorMsg(res.error ?? 'تعذر تسجيل الدخول.');
        return;
      }
      onToast(
        role === 'technician'
          ? `أهلاً بك يا ${res.user?.nameAr} — تم الدخول إلى وضع الفني`
          : `أهلاً بك يا ${res.user?.nameAr} — تم تسجيل الدخول بنجاح`,
      );
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignupSubmit = async (e: FormEvent) => {
    e.preventDefault();
    resetFeedback();
    if (signupPassword !== confirmPassword) {
      setErrorMsg('كلمتا المرور غير متطابقتين.');
      return;
    }

    setSubmitting(true);
    try {
      if (role === 'client') {
        const res = await onRegisterClient({
          nameAr: fullName,
          username: signupUsername,
          phone,
          city,
          clientType,
          password: signupPassword,
        });
        if (!res.ok) {
          setErrorMsg(res.error ?? 'تعذر إنشاء الحساب.');
          return;
        }
        onToast(`تم إنشاء حسابك بنجاح! مرحباً بك يا ${res.user?.nameAr}`);
        onClose();
      } else {
        const res = await onRegisterTechnician({
          nameAr: fullName,
          username: signupUsername,
          phone,
          serviceId,
          district,
          yearsExperience: Number(yearsExperience) || 1,
          nationalIdRef,
          bio,
          documents: docNames,
          password: signupPassword,
        });
        if (!res.ok) {
          setErrorMsg(res.error ?? 'تعذر إرسال طلب التسجيل.');
          return;
        }
        setPendingNotice(true);
        onToast('تم إرسال طلب انضمامك كفني بانتظار مراجعة الإدارة');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoClick = () => {
    const res = onQuickDemoLogin(role);
    if (res.ok) {
      onToast(
        role === 'technician'
          ? 'تم الدخول التجريبي إلى حساب الفني (عبدالله التوهمي)'
          : 'تم الدخول التجريبي إلى حساب العميل (أحمد العماري)',
      );
      onClose();
    }
  };

  const isTechPendingSuccess = mode === 'signup' && role === 'technician' && pendingNotice && !errorMsg;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#241016]/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-in"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-3xl max-h-[94vh] flex flex-col overflow-hidden shadow-2xl shadow-[#4A0714]/30 animate-slide-up"
      >
        {/* Top Burgundy Header */}
        <div className="bg-gradient-to-l from-[#4A0714] via-[#6B0E23] to-[#800020] text-white px-5 py-4 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <span className="h-11 w-11 rounded-2xl bg-white/15 flex items-center justify-center shrink-0">
              <Lock className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h2
                id="auth-modal-title"
                className="font-display text-lg font-extrabold text-white leading-tight"
              >
                {mode === 'login' ? 'تسجيل الدخول إلى صيانتي' : 'إنشاء حساب جديد'}
              </h2>
              <p className="text-[11px] text-[#F5E6E8]/85 truncate">
                {role === 'technician'
                  ? 'بوابة الفنيين المعتمدين لإدارة الطلبات'
                  : 'بوابة العملاء للأفراد والفنادق والمطاعم'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="h-9 w-9 rounded-xl bg-white/15 hover:bg-white/25 flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-4">
          {isTechPendingSuccess ? (
            <div className="py-4 text-center space-y-4">
              <div className="mx-auto h-16 w-16 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center">
                <CheckCircle2 className="h-8 w-8" />
              </div>
              <div className="space-y-1.5">
                <h3 className="font-display text-lg font-extrabold text-[#241016]">
                  تم استلام طلب انضمامك كفني
                </h3>
                <p className="text-xs sm:text-sm text-[#6E565D] leading-relaxed">
                  أُضيف ملفك واسم المستخدم{' '}
                  <span dir="ltr" className="font-bold text-[#800020]">
                    @{signupUsername.trim().toLowerCase()}
                  </span>{' '}
                  إلى قائمة الانتظار. يمكنك تسجيل الدخول مباشرة بعد موافقة إدارة التطبيق.
                </p>
              </div>
              <div className="rounded-xl bg-[#FBF8F9] border border-[#EFE3E6] p-3 text-right text-xs text-[#6B0E23] flex items-start gap-2">
                <Clock className="h-4 w-4 shrink-0 mt-0.5 text-[#800020]" />
                <span>
                  لتجربة الاعتماد الآن: افتح{' '}
                  <strong>لوحة إدارة التطبيق ← اعتماد الفنيين</strong> واعتمد ملفك ثم عد
                  لتسجيل الدخول بنفس اسم المستخدم وكلمة المرور.
                </span>
              </div>
              <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                {onOpenAdminFromPending && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenAdminFromPending();
                    }}
                    className="flex-1 h-11 rounded-xl bg-[#800020] hover:bg-[#6B0E23] text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <ShieldCheck className="h-4 w-4" />
                    <span>مراجعة الطلب في لوحة الإدارة</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setLoginUsername(signupUsername.trim().toLowerCase());
                    setLoginPassword('');
                    setPendingNotice(false);
                    setErrorMsg('');
                  }}
                  className="flex-1 h-11 rounded-xl bg-[#F5E6E8] text-[#4A0714] hover:bg-[#EBD5DA] text-xs sm:text-sm font-bold cursor-pointer"
                >
                  الانتقال لتسجيل الدخول
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Mode Tabs: Login vs Signup */}
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-[#FBF8F9] border border-[#EFE3E6]">
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    resetFeedback();
                  }}
                  className={`h-10 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                    mode === 'login'
                      ? 'bg-[#800020] text-white shadow-xs'
                      : 'text-[#6E565D] hover:text-[#241016]'
                  }`}
                >
                  <LogIn className="h-4 w-4" />
                  <span>تسجيل الدخول</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('signup');
                    resetFeedback();
                  }}
                  className={`h-10 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                    mode === 'signup'
                      ? 'bg-[#800020] text-white shadow-xs'
                      : 'text-[#6E565D] hover:text-[#241016]'
                  }`}
                >
                  <UserPlus className="h-4 w-4" />
                  <span>إنشاء حساب جديد</span>
                </button>
              </div>

              {/* Account Role Selector: Client vs Technician */}
              <div className="space-y-1.5">
                <p className="text-xs font-bold text-[#4A0714]">اختر نوع الحساب</p>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setRole('client');
                      resetFeedback();
                    }}
                    className={`p-3 rounded-xl border text-right flex items-center gap-2.5 transition-all cursor-pointer ${
                      role === 'client'
                        ? 'bg-[#F5E6E8] border-[#800020] text-[#4A0714]'
                        : 'bg-white border-[#EFE3E6] text-[#6E565D] hover:border-[#800020]/30'
                    }`}
                  >
                    <span
                      className={`h-9 w-9 rounded-lg flex items-center justify-center shrink-0 ${
                        role === 'client'
                          ? 'bg-[#800020] text-white'
                          : 'bg-[#FBF8F9] text-[#800020]'
                      }`}
                    >
                      <User className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-bold leading-tight">عميل</p>
                      <p className="text-[10px] opacity-80 truncate">فرد / فندق / مطعم</p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setRole('technician');
                      resetFeedback();
                    }}
                    className={`p-3 rounded-xl border text-right flex items-center gap-2.5 transition-all cursor-pointer ${
                      role === 'technician'
                        ? 'bg-[#F5E6E8] border-[#800020] text-[#4A0714]'
                        : 'bg-white border-[#EFE3E6] text-[#6E565D] hover:border-[#800020]/30'
                    }`}
                  >
                    <span
                      className={`h-9 w-9 rounded-lg flex items-center justify-center shrink-0 ${
                        role === 'technician'
                          ? 'bg-[#800020] text-white'
                          : 'bg-[#FBF8F9] text-[#800020]'
                      }`}
                    >
                      <Wrench className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-bold leading-tight">فني صيانة</p>
                      <p className="text-[10px] opacity-80 truncate">مقدم خدمة معتمد</p>
                    </div>
                  </button>
                </div>
              </div>

              {/* Error / Pending Banner */}
              {errorMsg && (
                <div
                  role="alert"
                  className={`rounded-xl border px-3.5 py-2.5 text-xs font-semibold leading-relaxed ${
                    pendingNotice
                      ? 'bg-amber-50 border-amber-200 text-amber-900'
                      : 'bg-rose-50 border-rose-200 text-rose-800'
                  }`}
                >
                  {errorMsg}
                </div>
              )}

              {/* LOGIN FORM */}
              {mode === 'login' ? (
                <form onSubmit={handleLoginSubmit} className="space-y-3.5">
                  <div className="space-y-1">
                    <label
                      htmlFor="login-username"
                      className="text-xs font-bold text-[#4A0714]"
                    >
                      اسم المستخدم
                    </label>
                    <input
                      id="login-username"
                      type="text"
                      dir="ltr"
                      autoComplete="username"
                      value={loginUsername}
                      onChange={(e) => setLoginUsername(e.target.value)}
                      placeholder="ahmed_ye"
                      required
                      className="w-full h-11 px-3.5 rounded-xl bg-white border border-[#E6D5D9] text-sm text-left placeholder:text-[#8A7279] focus:outline-none focus:border-[#800020] focus:ring-2 focus:ring-[#800020]/15"
                    />
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor="login-password"
                      className="text-xs font-bold text-[#4A0714]"
                    >
                      كلمة المرور
                    </label>
                    <div className="relative flex items-center">
                      <input
                        id="login-password"
                        type={showPassword ? 'text' : 'password'}
                        dir="ltr"
                        autoComplete="current-password"
                        value={loginPassword}
                        onChange={(e) => setLoginPassword(e.target.value)}
                        placeholder="••••••••"
                        required
                        className="w-full h-11 pr-3.5 pl-10 rounded-xl bg-white border border-[#E6D5D9] text-sm text-left placeholder:text-[#8A7279] focus:outline-none focus:border-[#800020] focus:ring-2 focus:ring-[#800020]/15"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                        className="absolute left-2 h-8 w-8 rounded-lg text-[#6E565D] hover:bg-[#F5E6E8] flex items-center justify-center cursor-pointer"
                      >
                        {showPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full h-12 rounded-xl bg-gradient-to-l from-[#4A0714] via-[#6B0E23] to-[#800020] hover:from-[#6B0E23] hover:to-[#9B2226] text-white font-display font-extrabold text-sm shadow-md shadow-[#800020]/20 disabled:opacity-60 transition-all cursor-pointer"
                  >
                    {submitting
                      ? 'جاري التحقق...'
                      : role === 'technician'
                        ? 'دخول كفني'
                        : 'دخول كعميل'}
                  </button>

                  <div className="relative py-1 flex items-center justify-center">
                    <div className="w-full border-t border-[#EFE3E6]" />
                    <span className="bg-white px-3 text-[11px] font-semibold text-[#8A7279] absolute">
                      أو
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={handleDemoClick}
                    className="w-full h-11 rounded-xl bg-[#F5E6E8]/80 hover:bg-[#F5E6E8] border border-[#E6C7CD] text-[#4A0714] text-xs font-bold transition-colors cursor-pointer"
                  >
                    {role === 'technician'
                      ? 'دخول تجريبي سريع كفني (عبدالله التوهمي)'
                      : 'دخول تجريبي سريع كعميل (أحمد العماري)'}
                  </button>

                  <p className="text-[11px] text-center text-[#6E565D]">
                    ليس لديك حساب بعد؟{' '}
                    <button
                      type="button"
                      onClick={() => {
                        setMode('signup');
                        resetFeedback();
                      }}
                      className="font-bold text-[#800020] hover:underline cursor-pointer"
                    >
                      أنشئ حساباً جديداً الآن
                    </button>
                  </p>
                </form>
              ) : (
                /* SIGNUP FORM (Client & Technician) */
                <form onSubmit={handleSignupSubmit} className="space-y-3.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label htmlFor="su-name" className="text-xs font-bold text-[#4A0714]">
                        الاسم الكامل
                      </label>
                      <input
                        id="su-name"
                        type="text"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder={role === 'technician' ? 'مثال: سالم الحميري' : 'مثال: خالد العامري'}
                        required
                        className="w-full h-11 px-3.5 rounded-xl bg-white border border-[#E6D5D9] text-sm placeholder:text-[#8A7279] focus:outline-none focus:border-[#800020] focus:ring-2 focus:ring-[#800020]/15"
                      />
                    </div>

                    <div className="space-y-1">
                      <label htmlFor="su-username" className="text-xs font-bold text-[#4A0714]">
                        اسم المستخدم
                      </label>
                      <input
                        id="su-username"
                        type="text"
                        dir="ltr"
                        autoComplete="username"
                        value={signupUsername}
                        onChange={(e) => setSignupUsername(e.target.value)}
                        placeholder="user_ye"
                        required
                        className="w-full h-11 px-3.5 rounded-xl bg-white border border-[#E6D5D9] text-sm text-left placeholder:text-[#8A7279] focus:outline-none focus:border-[#800020] focus:ring-2 focus:ring-[#800020]/15"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label htmlFor="su-phone" className="text-xs font-bold text-[#4A0714]">
                        رقم الجوال (اليمن)
                      </label>
                      <div className="relative flex items-center">
                        <input
                          id="su-phone"
                          type="tel"
                          dir="ltr"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="77XXXXXXX"
                          required
                          className="w-full h-11 pr-3.5 pl-14 rounded-xl bg-white border border-[#E6D5D9] text-sm text-left placeholder:text-[#8A7279] focus:outline-none focus:border-[#800020] focus:ring-2 focus:ring-[#800020]/15"
                        />
                        <span
                          dir="ltr"
                          className="absolute left-3 text-xs font-bold text-[#800020] tabular-nums pointer-events-none"
                        >
                          +967
                        </span>
                      </div>
                    </div>

                    {role === 'client' ? (
                      <div className="space-y-1">
                        <label htmlFor="su-city" className="text-xs font-bold text-[#4A0714]">
                          المدينة
                        </label>
                        <select
                          id="su-city"
                          value={city}
                          onChange={(e) => setCity(e.target.value)}
                          className="w-full h-11 px-3 rounded-xl bg-white border border-[#E6D5D9] text-sm focus:outline-none focus:border-[#800020]"
                        >
                          {YEMEN_CITIES.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      </div>
                    ) : (
                      <div className="space-y-1">
                        <label htmlFor="su-service" className="text-xs font-bold text-[#4A0714]">
                          التخصص
                        </label>
                        <select
                          id="su-service"
                          value={serviceId}
                          onChange={(e) => setServiceId(e.target.value as ServiceId)}
                          className="w-full h-11 px-3 rounded-xl bg-white border border-[#E6D5D9] text-sm focus:outline-none focus:border-[#800020]"
                        >
                          {services.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.nameAr}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>

                  {role === 'client' ? (
                    <div className="space-y-1.5">
                      <p className="text-xs font-bold text-[#4A0714]">فئة العميل</p>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setClientType('individual')}
                          className={`h-10 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                            clientType === 'individual'
                              ? 'bg-[#800020] text-white border-[#800020]'
                              : 'bg-[#FBF8F9] text-[#6E565D] border-[#EFE3E6]'
                          }`}
                        >
                          <Home className="h-3.5 w-3.5" />
                          <span>فرد / منزل</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setClientType('business')}
                          className={`h-10 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                            clientType === 'business'
                              ? 'bg-[#800020] text-white border-[#800020]'
                              : 'bg-[#FBF8F9] text-[#6E565D] border-[#EFE3E6]'
                          }`}
                        >
                          <Building2 className="h-3.5 w-3.5" />
                          <span>منشأة / فندق / مطعم</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <label htmlFor="su-district" className="text-xs font-bold text-[#4A0714]">
                            المدينة / الحي
                          </label>
                          <select
                            id="su-district"
                            value={district}
                            onChange={(e) => setDistrict(e.target.value)}
                            className="w-full h-11 px-3 rounded-xl bg-white border border-[#E6D5D9] text-sm focus:outline-none focus:border-[#800020]"
                          >
                            {DISTRICT_PRESETS.map((d) => (
                              <option key={d.label} value={d.label}>
                                {d.label}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="space-y-1">
                          <label htmlFor="su-exp" className="text-xs font-bold text-[#4A0714]">
                            سنوات الخبرة
                          </label>
                          <input
                            id="su-exp"
                            type="number"
                            min={1}
                            max={40}
                            value={yearsExperience}
                            onChange={(e) => setYearsExperience(e.target.value)}
                            className="w-full h-11 px-3.5 rounded-xl bg-white border border-[#E6D5D9] text-sm tabular-nums focus:outline-none focus:border-[#800020]"
                          />
                        </div>
                      </div>

                      <div className="space-y-1">
                        <label htmlFor="su-nid" className="text-xs font-bold text-[#4A0714]">
                          رقم البطاقة الشخصية (اختياري للمراجعة)
                        </label>
                        <input
                          id="su-nid"
                          type="text"
                          dir="ltr"
                          value={nationalIdRef}
                          onChange={(e) => setNationalIdRef(e.target.value)}
                          placeholder="01020XXXXXX"
                          className="w-full h-11 px-3.5 rounded-xl bg-white border border-[#E6D5D9] text-sm text-left tabular-nums focus:outline-none focus:border-[#800020]"
                        />
                      </div>

                      <div className="space-y-1">
                        <label htmlFor="su-bio" className="text-xs font-bold text-[#4A0714]">
                          نبذة قصيرة عن خبرتك
                        </label>
                        <textarea
                          id="su-bio"
                          rows={2}
                          value={bio}
                          onChange={(e) => setBio(e.target.value)}
                          placeholder="مثال: صيانة شبكات المياه والسخانات الشمسية وكشف التسربات..."
                          className="w-full p-3 rounded-xl bg-white border border-[#E6D5D9] text-xs sm:text-sm focus:outline-none focus:border-[#800020]"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-[#4A0714]">
                          إرفاق المستندات (صورة الهوية / الشهادات)
                        </label>
                        <label className="w-full h-11 px-3.5 rounded-xl border border-dashed border-[#D8BFC5] bg-[#FBF8F9] hover:border-[#800020] text-[#6B0E23] text-xs font-bold flex items-center justify-center gap-2 cursor-pointer">
                          <Upload className="h-4 w-4" />
                          <span>اختر ملفاً أو صورة (حد أقصى 4 ملفات)</span>
                          <input
                            type="file"
                            accept="image/*,.pdf"
                            multiple
                            onChange={handleFilePick}
                            className="hidden"
                          />
                        </label>
                        {docNames.length > 0 && (
                          <div className="space-y-1">
                            {docNames.map((name) => (
                              <div
                                key={name}
                                className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-[#F5E6E8]/60 text-[11px] text-[#4A0714]"
                              >
                                <span className="inline-flex items-center gap-1.5 truncate">
                                  <FileText className="h-3.5 w-3.5 shrink-0 text-[#800020]" />
                                  <span className="truncate">{name}</span>
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setDocNames((prev) => prev.filter((item) => item !== name))
                                  }
                                  aria-label="حذف الملف"
                                  className="text-rose-700 hover:text-rose-900 cursor-pointer"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </>
                  )}

                  {/* Password + Confirm Password */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label htmlFor="su-pass" className="text-xs font-bold text-[#4A0714]">
                        كلمة المرور
                      </label>
                      <div className="relative flex items-center">
                        <input
                          id="su-pass"
                          type={showPassword ? 'text' : 'password'}
                          dir="ltr"
                          autoComplete="new-password"
                          value={signupPassword}
                          onChange={(e) => setSignupPassword(e.target.value)}
                          placeholder="6 أحرف على الأقل"
                          required
                          minLength={6}
                          className="w-full h-11 pr-3.5 pl-10 rounded-xl bg-white border border-[#E6D5D9] text-sm text-left placeholder:text-[#8A7279] focus:outline-none focus:border-[#800020] focus:ring-2 focus:ring-[#800020]/15"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((prev) => !prev)}
                          aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                          className="absolute left-2 h-8 w-8 rounded-lg text-[#6E565D] hover:bg-[#F5E6E8] flex items-center justify-center cursor-pointer"
                        >
                          {showPassword ? (
                            <EyeOff className="h-4 w-4" />
                          ) : (
                            <Eye className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label htmlFor="su-confirm" className="text-xs font-bold text-[#4A0714]">
                        تأكيد كلمة المرور
                      </label>
                      <div className="relative flex items-center">
                        <input
                          id="su-confirm"
                          type={showConfirmPassword ? 'text' : 'password'}
                          dir="ltr"
                          autoComplete="new-password"
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder="أعد إدخال كلمة المرور"
                          required
                          minLength={6}
                          className="w-full h-11 pr-3.5 pl-10 rounded-xl bg-white border border-[#E6D5D9] text-sm text-left placeholder:text-[#8A7279] focus:outline-none focus:border-[#800020] focus:ring-2 focus:ring-[#800020]/15"
                        />
                        <button
                          type="button"
                          onClick={() => setShowConfirmPassword((prev) => !prev)}
                          aria-label={
                            showConfirmPassword ? 'إخفاء تأكيد كلمة المرور' : 'إظهار تأكيد كلمة المرور'
                          }
                          className="absolute left-2 h-8 w-8 rounded-lg text-[#6E565D] hover:bg-[#F5E6E8] flex items-center justify-center cursor-pointer"
                        >
                          {showConfirmPassword ? (
                            <EyeOff className="h-4 w-4" />
                          ) : (
                            <Eye className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    </div>
                  </div>

                  {role === 'technician' && (
                    <div className="rounded-xl bg-[#FBF8F9] border border-[#EFE3E6] px-3 py-2 text-[11px] text-[#6E565D] leading-relaxed">
                      بعد إرسال الطلب سيُعرض ملفك في{' '}
                      <strong className="text-[#4A0714]">لوحة إدارة التطبيق ← اعتماد الفنيين</strong>{' '}
                      للمراجعة والموافقة قبل تفعيل الحساب.
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full h-12 rounded-xl bg-gradient-to-l from-[#4A0714] via-[#6B0E23] to-[#800020] hover:from-[#6B0E23] hover:to-[#9B2226] text-white font-display font-extrabold text-sm shadow-md shadow-[#800020]/20 disabled:opacity-60 transition-all cursor-pointer"
                  >
                    {submitting
                      ? 'جاري الإنشاء...'
                      : role === 'technician'
                        ? 'إرسال طلب انضمام فني'
                        : 'إنشاء حساب عميل'}
                  </button>

                  <p className="text-[11px] text-center text-[#6E565D]">
                    لديك حساب بالفعل؟{' '}
                    <button
                      type="button"
                      onClick={() => {
                        setMode('login');
                        resetFeedback();
                      }}
                      className="font-bold text-[#800020] hover:underline cursor-pointer"
                    >
                      سجّل الدخول الآن
                    </button>
                  </p>
                </form>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
