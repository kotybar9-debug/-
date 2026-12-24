import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Building2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Hammer,
  ShieldCheck,
  Star,
  Store,
  Wrench,
} from 'lucide-react';
import {
  PROMO_SLIDES,
  SERVICE_CATEGORIES,
  STORE_CATEGORIES,
  TECHNICIANS,
} from '../../siyanati/mockData.ts';
import {
  ORDER_STATUS_LABELS,
  formatSar,
  type ServiceCategory,
  type ServiceId,
  type ServiceOrder,
  type StoreCategoryId,
  type TechnicianProfile,
} from '../../siyanati/types.ts';
import {
  SERVICE_ICONS,
  STORE_CATEGORY_ICONS,
  TechAvatar,
} from './ServiceIcons.tsx';

interface HomeViewProps {
  activeOrders: ServiceOrder[];
  slaEnabled: boolean;
  services?: ServiceCategory[];
  technicians?: TechnicianProfile[];
  acceptingOrders?: boolean;
  onOrderNow: (serviceId?: ServiceId) => void;
  onOpenTechnicians: () => void;
  onOpenStores: (categoryId?: StoreCategoryId) => void;
  onOpenB2B: () => void;
  onOpenOrderTracking: (orderId: string) => void;
  onSelectTechnician: (tech: TechnicianProfile) => void;
}

export function HomeView({
  activeOrders,
  slaEnabled,
  services = SERVICE_CATEGORIES,
  technicians = TECHNICIANS,
  acceptingOrders = true,
  onOrderNow,
  onOpenTechnicians,
  onOpenStores,
  onOpenB2B,
  onOpenOrderTracking,
  onSelectTechnician,
}: HomeViewProps) {
  const [slideIdx, setSlideIdx] = useState(0);
  const currentSlide = PROMO_SLIDES[slideIdx];
  const latestActive = activeOrders[0];

  useEffect(() => {
    const timer = window.setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % PROMO_SLIDES.length);
    }, 6500);
    return () => window.clearInterval(timer);
  }, []);

  const prevSlide = () =>
    setSlideIdx((prev) => (prev - 1 + PROMO_SLIDES.length) % PROMO_SLIDES.length);
  const nextSlide = () =>
    setSlideIdx((prev) => (prev + 1) % PROMO_SLIDES.length);

  return (
    <div className="max-w-5xl mx-auto px-3.5 sm:px-6 pt-3 sm:pt-4 pb-24 space-y-5 sm:space-y-6 animate-fade-in">
      {/* Mobile greeting strip */}
      <div className="flex md:hidden items-center justify-between gap-2">
        <p className="font-display text-base font-extrabold text-[#241016] truncate">
          صباح الخير 👋 أهلاً بك
        </p>
        <button
          type="button"
          onClick={onOpenB2B}
          className="h-8 px-2.5 rounded-lg bg-[#F5E6E8] text-[#6B0E23] text-[11px] font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer"
        >
          <Building2 className="h-3.5 w-3.5" />
          <span>للمنشآت</span>
        </button>
      </div>

      {/* 1. Compact Deep Burgundy Promo Slider / Banner */}
      <section
        aria-label="العروض الرئيسية"
        className={`relative rounded-2xl overflow-hidden bg-gradient-to-l ${currentSlide.gradientClass} text-white shadow-md shadow-[#4A0714]/15`}
      >
        {currentSlide.imageUrl && (
          <img
            src={currentSlide.imageUrl}
            alt={currentSlide.title}
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover opacity-20 mix-blend-luminosity pointer-events-none"
          />
        )}
        <div
          className="absolute inset-0 bg-gradient-to-l from-[#4A0714]/92 via-[#6B0E23]/82 to-[#800020]/68 pointer-events-none"
          aria-hidden="true"
        />

        <div className="relative z-10 px-4 pt-4 pb-3 sm:px-7 sm:pt-5 sm:pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
          <div className="space-y-1.5 max-w-xl">
            <p className="text-[11px] font-semibold text-[#F5E6E8]/90">
              {currentSlide.eyebrow}
            </p>
            <h1 className="font-display text-lg sm:text-2xl font-extrabold text-white leading-snug">
              {currentSlide.title}
            </h1>
            <p className="text-xs sm:text-sm text-white/80 line-clamp-1">
              {currentSlide.subtitle}
            </p>
            <div className="pt-1.5 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => onOrderNow(currentSlide.targetService)}
                className="h-9 sm:h-10 px-5 rounded-xl bg-white text-[#6B0E23] font-display font-extrabold text-xs sm:text-sm inline-flex items-center gap-1.5 hover:bg-[#F5E6E8] active:scale-[0.98] transition-all cursor-pointer shadow-xs"
              >
                <span>{currentSlide.ctaLabel}</span>
                <ArrowLeft className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={onOpenB2B}
                className="hidden sm:inline-flex h-10 px-4 rounded-xl bg-white/12 text-white border border-white/25 font-semibold text-xs items-center gap-1.5 hover:bg-white/20 transition-colors cursor-pointer"
              >
                <Building2 className="h-3.5 w-3.5" />
                <span>بوابة المنشآت</span>
              </button>
            </div>
          </div>

          <div className="hidden lg:flex flex-col items-start gap-2 shrink-0 bg-white/10 backdrop-blur-sm border border-white/15 rounded-xl p-3.5 text-xs min-w-[205px]">
            <div className="flex items-center gap-1.5 font-bold text-white">
              <ShieldCheck className="h-4 w-4 text-[#F5E6E8]" />
              <span>ضمان معتمد 60–120 يوم</span>
            </div>
            <div className="flex items-center gap-1.5 text-white/85">
              <Clock className="h-3.5 w-3.5 text-[#F5E6E8]" />
              <span>طوارئ SLA خلال 45 دقيقة</span>
            </div>
            <div className="pt-1.5 border-t border-white/15 w-full flex items-center justify-between text-[11px] text-[#F5E6E8]">
              <span>اتفاقية المنشآت</span>
              <span className="font-bold">{slaEnabled ? 'مفعّلة' : 'متاحة'}</span>
            </div>
          </div>
        </div>

        {/* Compact Slider Controls */}
        <div className="relative z-10 px-4 pb-3 sm:px-7 flex items-center justify-between">
          <div className="flex items-center gap-1.5" role="tablist" aria-label="شرائح العرض">
            {PROMO_SLIDES.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                role="tab"
                aria-selected={idx === slideIdx}
                aria-label={`شريحة ${idx + 1}`}
                onClick={() => setSlideIdx(idx)}
                className={`h-1.5 rounded-full transition-all cursor-pointer ${
                  idx === slideIdx ? 'w-6 bg-white' : 'w-1.5 bg-white/40 hover:bg-white/70'
                }`}
              />
            ))}
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={prevSlide}
              aria-label="الشريحة السابقة"
              className="h-7 w-7 rounded-lg bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={nextSlide}
              aria-label="الشريحة التالية"
              className="h-7 w-7 rounded-lg bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </section>

      {!acceptingOrders && (
        <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-2.5 text-xs font-bold text-amber-900">
          تم إيقاف استقبال طلبات الصيانة الجديدة مؤقتاً من إدارة التطبيق.
        </div>
      )}

      {/* Active Order Quick Tracker Strip */}
      {latestActive && (
        <button
          type="button"
          onClick={() => onOpenOrderTracking(latestActive.id)}
          className="w-full text-right bg-white rounded-xl border border-[#EFE3E6] hover:border-[#800020]/35 px-3.5 py-2.5 flex items-center justify-between gap-3 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="h-8 w-8 rounded-lg bg-[#F5E6E8] text-[#800020] flex items-center justify-center shrink-0">
              <Clock className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-bold text-[#800020] leading-tight">
                {ORDER_STATUS_LABELS[latestActive.status]} · {latestActive.orderNumber}
              </p>
              <p className="text-xs sm:text-sm font-bold text-[#241016] truncate">
                {latestActive.serviceNameAr} — {latestActive.issueType}
                {latestActive.acceptedOffer ? ` · ${latestActive.acceptedOffer.technicianName}` : ''}
              </p>
            </div>
          </div>
          <span className="text-xs font-bold text-[#800020] inline-flex items-center gap-1 shrink-0 whitespace-nowrap">
            <span>{latestActive.status === 'matching' ? 'عرض العروض' : 'تتبع'}</span>
            <ArrowLeft className="h-3.5 w-3.5" />
          </span>
        </button>
      )}

      {/* 2. «الأقسام» Section: فني & المحلات */}
      <section className="space-y-2.5">
        <div className="flex items-center gap-2">
          <span className="h-4 w-1 rounded-full bg-[#800020]" aria-hidden="true" />
          <h2 className="font-display text-base sm:text-lg font-extrabold text-[#241016]">
            الأقسام
          </h2>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:gap-4">
          {/* Card 1: Deep Burgundy - فني */}
          <button
            type="button"
            onClick={onOpenTechnicians}
            className="group relative overflow-hidden rounded-2xl bg-gradient-to-l from-[#4A0714] via-[#6B0E23] to-[#800020] text-white p-4 sm:p-5 text-right flex items-center justify-between gap-2.5 shadow-sm hover:shadow-md active:scale-[0.99] transition-all cursor-pointer min-h-[88px] sm:min-h-[100px]"
          >
            <div className="space-y-0.5 min-w-0">
              <h3 className="font-display text-lg sm:text-xl font-extrabold text-white leading-tight">
                فني
              </h3>
              <p className="text-[11px] sm:text-xs text-[#F5E6E8]/90 line-clamp-1">
                ابحث عن أفضل فني
              </p>
            </div>
            <div className="h-11 w-11 sm:h-14 sm:w-14 rounded-xl bg-white/15 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
              <div className="relative flex items-center justify-center">
                <Wrench className="h-5 w-5 sm:h-6 sm:w-6 text-white" strokeWidth={2} />
                <Hammer
                  className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-[#F5E6E8] absolute -bottom-1 -left-1"
                  strokeWidth={2.2}
                />
              </div>
            </div>
          </button>

          {/* Card 2: Navy Blue (#1A365D) - المحلات */}
          <button
            type="button"
            onClick={() => onOpenStores()}
            className="group relative overflow-hidden rounded-2xl bg-gradient-to-l from-[#10243E] via-[#1A365D] to-[#234A80] text-white p-4 sm:p-5 text-right flex items-center justify-between gap-2.5 shadow-sm hover:shadow-md active:scale-[0.99] transition-all cursor-pointer min-h-[88px] sm:min-h-[100px]"
          >
            <div className="space-y-0.5 min-w-0">
              <h3 className="font-display text-lg sm:text-xl font-extrabold text-white leading-tight">
                المحلات
              </h3>
              <p className="text-[11px] sm:text-xs text-white/85 line-clamp-1">
                تصفّح المحلات المتاحة
              </p>
            </div>
            <div className="h-11 w-11 sm:h-14 sm:w-14 rounded-xl bg-white/15 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
              <Store className="h-6 w-6 sm:h-7 sm:w-7 text-white" strokeWidth={1.9} />
            </div>
          </button>
        </div>
      </section>

      {/* 3. «أقسام الخدمات» Section */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="h-4 w-1 rounded-full bg-[#800020]" aria-hidden="true" />
            <h2 className="font-display text-base sm:text-lg font-extrabold text-[#241016]">
              أقسام الخدمات
            </h2>
          </div>
          <button
            type="button"
            onClick={onOpenTechnicians}
            className="text-xs font-bold text-[#800020] hover:text-[#4A0714] inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>عرض الكل</span>
            <ArrowLeft className="h-3 w-3" />
          </button>
        </div>

        <div className="flex lg:grid lg:grid-cols-6 gap-2.5 overflow-x-auto no-scrollbar pb-1 -mx-3.5 px-3.5 lg:mx-0 lg:px-0">
          {services.map((service) => {
            const Icon = SERVICE_ICONS[service.id];
            return (
              <button
                key={service.id}
                type="button"
                onClick={() => onOrderNow(service.id)}
                className="group shrink-0 w-[98px] lg:w-auto rounded-xl bg-gradient-to-b from-[#800020] to-[#6B0E23] text-white py-3 px-2 flex flex-col items-center justify-center gap-2 text-center shadow-xs hover:from-[#9B2226] hover:to-[#6B0E23] active:scale-[0.97] transition-all cursor-pointer min-h-[92px]"
              >
                <span className="h-9 w-9 rounded-lg bg-white/15 flex items-center justify-center group-hover:scale-105 transition-transform">
                  <Icon className="h-[18px] w-[18px] text-white" strokeWidth={2} />
                </span>
                <div className="space-y-0.5">
                  <span className="block font-display text-xs font-bold text-white leading-tight whitespace-nowrap">
                    {service.nameAr}
                  </span>
                  <span className="block text-[10px] text-[#F5E6E8]/80 tabular-nums">
                    من {formatSar(service.basePrice)}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 4. «أقسام المحلات والمعارض» Section */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="h-4 w-1 rounded-full bg-[#800020]" aria-hidden="true" />
            <h2 className="font-display text-base sm:text-lg font-extrabold text-[#241016]">
              أقسام المحلات والمعارض
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onOpenStores()}
            className="text-xs font-bold text-[#800020] hover:text-[#4A0714] inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>عرض الكل</span>
            <ArrowLeft className="h-3 w-3" />
          </button>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
          {STORE_CATEGORIES.map((cat) => {
            const Icon = STORE_CATEGORY_ICONS[cat.id];
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => onOpenStores(cat.id)}
                className="group rounded-xl bg-gradient-to-br from-[#6B0E23] to-[#4A0714] text-white p-3.5 flex flex-col items-start justify-between gap-2.5 text-right shadow-xs hover:from-[#800020] hover:to-[#6B0E23] active:scale-[0.98] transition-all cursor-pointer min-h-[92px]"
              >
                <div className="w-full flex items-center justify-between">
                  <span className="h-8 w-8 rounded-lg bg-white/15 flex items-center justify-center group-hover:scale-105 transition-transform">
                    <Icon className="h-4 w-4 text-white" strokeWidth={2} />
                  </span>
                  <span className="text-[10px] font-medium text-[#F5E6E8]/85 tabular-nums">
                    {cat.storeCount} معرض
                  </span>
                </div>
                <h3 className="font-display text-xs sm:text-sm font-bold text-white leading-tight">
                  {cat.nameAr}
                </h3>
              </button>
            );
          })}
        </div>
      </section>

      {/* 5. Featured Top Technicians + B2B Shortcut */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-8 space-y-2.5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="h-4 w-1 rounded-full bg-[#800020]" aria-hidden="true" />
              <h2 className="font-display text-base sm:text-lg font-extrabold text-[#241016]">
                فنيون متاحون بالقرب منك
              </h2>
            </div>
            <button
              type="button"
              onClick={onOpenTechnicians}
              className="text-xs font-bold text-[#800020] hover:text-[#4A0714] cursor-pointer"
            >
              تصفّح الكل
            </button>
          </div>

          <div className="bg-white rounded-2xl border border-[#EFE3E6] divide-y divide-[#EFE3E6]">
            {technicians.slice(0, 3).map((tech) => (
              <button
                key={tech.id}
                type="button"
                onClick={() => onSelectTechnician(tech)}
                className="w-full px-3.5 py-2.5 sm:px-4 sm:py-3 flex items-center justify-between gap-3 hover:bg-[#FBF8F9] transition-colors text-right cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <TechAvatar src={tech.avatarUrl} name={tech.nameAr} size="sm" />
                  <div className="min-w-0">
                    <p className="font-display text-sm font-bold text-[#241016] truncate">
                      {tech.nameAr}
                    </p>
                    <p className="text-[11px] text-[#6E565D] truncate">
                      {tech.specialtyLabel} · {tech.district}
                    </p>
                  </div>
                </div>
                <div className="text-left shrink-0 space-y-0.5 tabular-nums">
                  <div className="inline-flex items-center gap-1 text-xs font-bold text-[#241016]">
                    <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                    <span>{tech.rating.toFixed(1)}</span>
                  </div>
                  <p className="text-[10px] text-[#800020] font-semibold">
                    {tech.distanceKm} كم · {tech.etaMinutes} د
                  </p>
                </div>
              </button>
            ))}
          </div>
        </div>

        <div className="lg:col-span-4 flex">
          <div className="w-full rounded-2xl bg-[#F5E6E8] border border-[#E6C7CD] p-4 sm:p-5 flex flex-col justify-between gap-3.5">
            <div className="space-y-2">
              <div className="h-9 w-9 rounded-lg bg-[#800020] text-white flex items-center justify-center">
                <Building2 className="h-4 w-4" />
              </div>
              <h3 className="font-display text-base font-extrabold text-[#4A0714]">
                حلول الفنادق والمطاعم والمنشآت
              </h3>
              <p className="text-xs text-[#6B0E23]/85 leading-relaxed">
                إدارة مواقع متعددة، أولوية طوارئ SLA، وفواتير ضريبية مجمّعة (5%).
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenB2B}
              className="w-full h-10 rounded-xl bg-[#800020] hover:bg-[#6B0E23] text-white font-display font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <span>فتح لوحة المنشآت</span>
              <ArrowLeft className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
