import { useEffect, useState } from 'react';
import {
  ArrowRight,
  BadgeCheck,
  Check,
  Clock,
  FileText,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  Radar,
  ShieldCheck,
  Star,
} from 'lucide-react';
import {
  TRACKING_STEPS,
  formatSar,
  type OrderStatus,
  type ServiceOrder,
  type TechOffer,
} from '../../siyanati/types.ts';
import { TechAvatar } from './ServiceIcons.tsx';

interface DispatchOffersViewProps {
  order: ServiceOrder;
  onBack: () => void;
  onAcceptOffer: (orderId: string, offer: TechOffer) => void;
  onAdvanceStatus: (orderId: string, nextStatus: OrderStatus) => void;
  onOpenInvoice: (order: ServiceOrder) => void;
  onRateOrder: (orderId: string, stars: number) => void;
  onToast: (message: string) => void;
}

export function DispatchOffersView({
  order,
  onBack,
  onAcceptOffer,
  onAdvanceStatus,
  onOpenInvoice,
  onRateOrder,
  onToast,
}: DispatchOffersViewProps) {
  const [matchingPhase, setMatchingPhase] = useState(order.status === 'matching');

  useEffect(() => {
    if (order.status === 'matching') {
      setMatchingPhase(true);
      const timer = window.setTimeout(() => setMatchingPhase(false), 1400);
      return () => window.clearTimeout(timer);
    }
    setMatchingPhase(false);
  }, [order.id, order.status]);

  const currentStepIdx = TRACKING_STEPS.findIndex((s) => s.status === order.status);
  const nextStep =
    currentStepIdx >= 0 && currentStepIdx < TRACKING_STEPS.length - 1
      ? TRACKING_STEPS[currentStepIdx + 1]
      : null;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 pb-28 space-y-6 animate-fade-in">
      {/* Header breadcrumb */}
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 min-h-[40px] text-sm font-bold text-[#6B0E23] hover:text-[#4A0714] cursor-pointer"
        >
          <ArrowRight className="h-4 w-4" />
          <span>العودة</span>
        </button>
        <span className="text-xs font-bold text-[#6E565D] tabular-nums">
          طلب رقم {order.orderNumber}
        </span>
      </div>

      {/* Request Summary Card */}
      <div className="bg-white rounded-2xl border border-[#EFE3E6] p-5 sm:p-6 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <p className="text-xs font-bold text-[#800020]">
              {order.serviceNameAr} ·{' '}
              {order.emergencyLevel === 'emergency' ? 'عاجل فوراً - طوارئ' : 'مجدول'}
              {order.businessLocationName ? ` · ${order.businessLocationName}` : ''}
            </p>
            <h1 className="font-display text-xl sm:text-2xl font-extrabold text-[#241016]">
              {order.issueType}
            </h1>
          </div>
          <div className="text-left tabular-nums">
            <p className="text-[11px] text-[#6E565D]">المبلغ شامل الضريبة</p>
            <p className="font-display text-xl font-extrabold text-[#4A0714]">
              {formatSar(order.totalWithVat)}
            </p>
          </div>
        </div>

        <p className="text-sm text-[#6E565D] leading-relaxed">{order.description}</p>

        <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-[#EFE3E6] text-xs text-[#6E565D]">
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 text-[#800020] shrink-0" />
            <span>{order.locationLabel}</span>
          </span>
          {order.coordinatesLabel && (
            <a
              href={`https://www.google.com/maps?q=${encodeURIComponent(order.coordinatesLabel.replace(/\s+/g, ''))}`}
              target="_blank"
              rel="noopener noreferrer"
              className="font-bold text-[#1A365D] hover:underline"
            >
              عرض الموقع على الخريطة
            </a>
          )}
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-[#800020]" />
            <span>ضمان معتمد {order.warrantyDays} يوماً</span>
          </span>
        </div>

        {order.photos.length > 0 && (
          <div className="flex items-center gap-2.5 pt-1 overflow-x-auto no-scrollbar">
            {order.photos.map((src, i) => (
              <img
                key={i}
                src={src}
                alt={`صورة الطلب ${i + 1}`}
                referrerPolicy="no-referrer"
                className="h-16 w-16 rounded-xl object-cover border border-[#EFE3E6] shrink-0"
              />
            ))}
          </div>
        )}
      </div>

      {/* Matching Simulation Phase */}
      {order.status === 'matching' && matchingPhase && (
        <div className="bg-white rounded-2xl border border-[#EFE3E6] py-14 px-6 flex flex-col items-center justify-center text-center gap-5">
          <div className="relative h-24 w-24 flex items-center justify-center">
            <span
              className="absolute inset-0 rounded-full bg-[#800020]/20 animate-radar-pulse"
              aria-hidden="true"
            />
            <span className="relative h-16 w-16 rounded-full bg-gradient-to-br from-[#800020] to-[#4A0714] text-white flex items-center justify-center shadow-md">
              <Radar className="h-8 w-8" />
            </span>
          </div>
          <div className="space-y-1.5">
            <h2 className="font-display text-lg font-extrabold text-[#241016]">
              جاري مطابقة أقرب الفنيين المعتمدين...
            </h2>
            <p className="text-sm text-[#6E565D] max-w-sm">
              نُرسل طلبك الآن إلى نخبة متخصصي {order.serviceNameAr} في {order.locationLabel}
            </p>
          </div>
        </div>
      )}

      {/* Offers List */}
      {order.status === 'matching' && !matchingPhase && (
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="h-5 w-1 rounded-full bg-[#800020]" aria-hidden="true" />
              <h2 className="font-display text-lg font-extrabold text-[#241016]">
                عروض الفنيين المتاحة ({order.offers.length})
              </h2>
            </div>
            <span className="text-xs text-[#6E565D]">اختر العرض الأنسب لبدء التتبع الفوري</span>
          </div>

          <div className="space-y-3.5">
            {order.offers.map((offer, idx) => (
              <div
                key={offer.id}
                className={`bg-white rounded-2xl border p-5 space-y-4 transition-all ${
                  idx === 0 ? 'border-[#800020]/45 shadow-sm' : 'border-[#EFE3E6]'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    <TechAvatar src={offer.avatarUrl} name={offer.technicianName} size="lg" />
                    <div className="space-y-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <h3 className="font-display text-base font-extrabold text-[#241016]">
                          {offer.technicianName}
                        </h3>
                        <BadgeCheck className="h-4 w-4 text-[#800020]" />
                        {idx === 0 && (
                          <span className="text-[11px] font-bold text-[#800020]">
                            · الأقرب والأسرع
                          </span>
                        )}
                      </div>
                      <div className="flex items-center flex-wrap gap-2 text-xs text-[#6E565D] tabular-nums">
                        <span className="inline-flex items-center gap-1 font-bold text-[#241016]">
                          <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                          {offer.rating.toFixed(1)}
                        </span>
                        <span>({offer.reviewsCount} تقييم)</span>
                        <span>·</span>
                        <span>{offer.distanceKm} كم</span>
                        <span>·</span>
                        <span className="inline-flex items-center gap-1 text-[#6B0E23] font-semibold">
                          <Clock className="h-3 w-3" />
                          وصول خلال {offer.etaMinutes} دقيقة
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="sm:text-left bg-[#FBF8F9] sm:bg-transparent rounded-xl px-4 py-2.5 sm:p-0 border border-[#EFE3E6] sm:border-0 shrink-0 tabular-nums">
                    <p className="text-[11px] text-[#6E565D]">سعر العرض (قبل الضريبة)</p>
                    <p className="font-display text-2xl font-extrabold text-[#4A0714]">
                      {formatSar(offer.price)}
                    </p>
                  </div>
                </div>

                <p className="text-sm text-[#6E565D] leading-relaxed">{offer.note}</p>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => onAcceptOffer(order.id, offer)}
                    className="flex-1 sm:flex-none h-11 px-7 rounded-xl bg-gradient-to-l from-[#4A0714] to-[#800020] hover:from-[#6B0E23] hover:to-[#9B2226] text-white font-display font-bold text-sm inline-flex items-center justify-center gap-2 transition-all cursor-pointer"
                  >
                    <Check className="h-4 w-4" />
                    <span>قبول العرض</span>
                  </button>
                  <span className="text-xs text-[#6E565D] inline-flex items-center gap-1">
                    <ShieldCheck className="h-3.5 w-3.5 text-[#800020]" />
                    <span>ضمان {offer.warrantyDays} يوم</span>
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Live Tracking View (after offer accepted) */}
      {order.status !== 'matching' && order.acceptedOffer && (
        <div className="space-y-5">
          {/* Tracking Route Visual + Steps */}
          <div className="bg-white rounded-2xl border border-[#EFE3E6] overflow-hidden">
            {/* Simulated Live Route Banner */}
            <div className="relative h-40 bg-gradient-to-bl from-[#F5E6E8] via-[#FBF8F9] to-[#EFE3E6] p-5 flex flex-col justify-between overflow-hidden">
              <div
                aria-hidden="true"
                className="absolute inset-0 opacity-30"
                style={{
                  backgroundImage:
                    'linear-gradient(to left, #C9A9B0 1px, transparent 1px), linear-gradient(to bottom, #C9A9B0 1px, transparent 1px)',
                  backgroundSize: '32px 32px',
                }}
              />
              <div className="relative z-10 flex items-center justify-between gap-2">
                <span className="bg-white/95 border border-[#EFE3E6] px-3 py-1.5 rounded-xl text-xs font-bold text-[#4A0714] inline-flex items-center gap-1.5 shadow-xs">
                  <Navigation className="h-3.5 w-3.5 text-[#800020]" />
                  <span>{TRACKING_STEPS[Math.max(0, currentStepIdx)].labelAr}</span>
                </span>
                <span className="bg-[#800020] text-white px-3 py-1.5 rounded-xl text-xs font-bold tabular-nums shadow-xs">
                  {order.status === 'completed'
                    ? 'مكتمل 100%'
                    : `الوصول المتوقع: ${order.acceptedOffer.etaMinutes} د`}
                </span>
              </div>

              {/* Clean SVG route indicator */}
              <div className="relative z-10 flex items-center justify-between px-4 sm:px-10">
                <div className="flex flex-col items-center gap-1">
                  <span className="h-9 w-9 rounded-full bg-[#800020] text-white flex items-center justify-center shadow-md">
                    <MapPin className="h-4 w-4" />
                  </span>
                  <span className="text-[11px] font-bold text-[#4A0714]">موقعك</span>
                </div>
                <div className="flex-1 mx-3 h-1 rounded-full bg-[#D8BFC5] relative overflow-hidden">
                  <div
                    className="h-full bg-[#800020] transition-all duration-500 rounded-full"
                    style={{
                      width: `${Math.max(15, ((currentStepIdx + 1) / TRACKING_STEPS.length) * 100)}%`,
                    }}
                  />
                </div>
                <div className="flex flex-col items-center gap-1">
                  <TechAvatar
                    src={order.acceptedOffer.avatarUrl}
                    name={order.acceptedOffer.technicianName}
                    size="sm"
                  />
                  <span className="text-[11px] font-bold text-[#4A0714]">الفني</span>
                </div>
              </div>
            </div>

            {/* 4-Step Progress Timeline */}
            <div className="p-5 sm:p-6 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                {TRACKING_STEPS.map((step, idx) => {
                  const done = idx <= currentStepIdx;
                  const active = idx === currentStepIdx;
                  return (
                    <div key={step.status} className="flex sm:flex-col items-start gap-3">
                      <span
                        className={`h-8 w-8 rounded-full flex items-center justify-center text-xs font-extrabold shrink-0 transition-colors ${
                          done
                            ? 'bg-[#800020] text-white'
                            : 'bg-[#F5E6E8] text-[#8A7279]'
                        }`}
                      >
                        {done ? <Check className="h-4 w-4" /> : idx + 1}
                      </span>
                      <div className="space-y-0.5">
                        <p
                          className={`text-sm font-bold leading-tight ${
                            active
                              ? 'text-[#800020]'
                              : done
                                ? 'text-[#241016]'
                                : 'text-[#8A7279]'
                          }`}
                        >
                          {step.labelAr}
                        </p>
                        <p className="text-[11px] text-[#6E565D] leading-snug">{step.descAr}</p>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Interactive Simulation Button + Invoice */}
              <div className="pt-4 border-t border-[#EFE3E6] flex flex-wrap items-center gap-3">
                {nextStep && (
                  <button
                    type="button"
                    onClick={() => onAdvanceStatus(order.id, nextStep.status)}
                    className="flex-1 sm:flex-none h-11 px-6 rounded-xl bg-[#800020] hover:bg-[#6B0E23] text-white font-display font-bold text-sm transition-colors cursor-pointer"
                  >
                    محاكاة الخطوة التالية: {nextStep.labelAr}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onOpenInvoice(order)}
                  className="h-11 px-5 rounded-xl bg-[#F5E6E8] hover:bg-[#EAD3D7] text-[#4A0714] font-bold text-sm inline-flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <FileText className="h-4 w-4 text-[#800020]" />
                  <span>تفاصيل الفاتورة / الضمان</span>
                </button>
              </div>
            </div>
          </div>

          {/* Assigned Technician Card */}
          <div className="bg-white rounded-2xl border border-[#EFE3E6] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <TechAvatar
                src={order.acceptedOffer.avatarUrl}
                name={order.acceptedOffer.technicianName}
                size="lg"
              />
              <div className="space-y-0.5">
                <div className="flex items-center gap-1.5">
                  <h3 className="font-display text-base font-extrabold text-[#241016]">
                    {order.acceptedOffer.technicianName}
                  </h3>
                  <BadgeCheck className="h-4 w-4 text-[#800020]" />
                </div>
                <p className="text-xs text-[#6E565D] tabular-nums">
                  {order.acceptedOffer.rating.toFixed(1)} ★ · {order.acceptedOffer.distanceKm} كم ·
                  السعر المتفق عليه {formatSar(order.acceptedOffer.price)}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => onToast(`جاري الاتصال بالفني ${order.acceptedOffer?.technicianName}...`)}
                className="flex-1 sm:flex-none h-11 px-5 rounded-xl bg-[#800020] text-white text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Phone className="h-4 w-4" />
                <span>اتصال</span>
              </button>
              <button
                type="button"
                onClick={() => onToast(`تم فتح محادثة مباشرة مع ${order.acceptedOffer?.technicianName}`)}
                className="flex-1 sm:flex-none h-11 px-5 rounded-xl bg-white border border-[#E6D5D9] text-[#4A0714] text-sm font-bold inline-flex items-center justify-center gap-2 hover:bg-[#FBF8F9] cursor-pointer"
              >
                <MessageCircle className="h-4 w-4 text-[#800020]" />
                <span>محادثة</span>
              </button>
            </div>
          </div>

          {/* Rating Prompt When Completed */}
          {order.status === 'completed' && (
            <div className="bg-white rounded-2xl border border-[#EFE3E6] p-5 space-y-3">
              <h3 className="font-display text-base font-extrabold text-[#241016]">
                {order.rated ? 'شكراً لتقييمك الخدمة!' : 'قيّم تجربتك مع الفني'}
              </h3>
              <div className="flex items-center gap-2">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => {
                      onRateOrder(order.id, star);
                      onToast(`تم تسجيل تقييمك (${star} نجوم) بنجاح`);
                    }}
                    aria-label={`${star} نجوم`}
                    className="h-10 w-10 rounded-xl bg-[#FBF8F9] hover:bg-[#F5E6E8] flex items-center justify-center cursor-pointer transition-colors"
                  >
                    <Star
                      className={`h-5 w-5 ${
                        (order.rated ?? 0) >= star
                          ? 'fill-amber-400 text-amber-400'
                          : 'text-[#C9B3B8]'
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
