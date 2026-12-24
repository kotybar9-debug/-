import { useState } from 'react';
import {
  Check,
  Clock,
  MapPin,
  Navigation,
  Power,
  Star,
  Wrench,
} from 'lucide-react';
import {
  ORDER_STATUS_LABELS,
  TRACKING_STEPS,
  formatSar,
  type OrderStatus,
  type ServiceOrder,
} from '../../siyanati/types.ts';
import { SERVICE_ICONS } from './ServiceIcons.tsx';

interface TechnicianModeViewProps {
  orders: ServiceOrder[];
  available: boolean;
  onToggleAvailable: () => void;
  onAcceptRequest: (orderId: string, price: number) => void;
  onUpdateStatus: (orderId: string, status: OrderStatus) => void;
  onSwitchBackToClient: () => void;
  onToast: (msg: string) => void;
}

export function TechnicianModeView({
  orders,
  available,
  onToggleAvailable,
  onAcceptRequest,
  onUpdateStatus,
  onSwitchBackToClient,
  onToast,
}: TechnicianModeViewProps) {
  const [tab, setTab] = useState<'available' | 'active' | 'done'>('available');
  const [customQuotes, setCustomQuotes] = useState<Record<string, string>>({});

  const availableJobs = orders.filter((o) => o.status === 'matching');
  const activeJobs = orders.filter((o) =>
    ['accepted', 'on_the_way', 'in_progress'].includes(o.status),
  );
  const completedJobs = orders.filter((o) => o.status === 'completed');
  const totalEarnings = completedJobs.reduce((sum, o) => sum + o.cost, 0);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 pb-28 space-y-6 animate-fade-in">
      {/* Technician Banner */}
      <div className="rounded-3xl bg-gradient-to-l from-[#4A0714] via-[#6B0E23] to-[#800020] text-white p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5 shadow-md">
        <div className="space-y-1.5">
          <p className="text-xs font-bold text-[#F5E6E8]/85 inline-flex items-center gap-1.5">
            <Wrench className="h-3.5 w-3.5" />
            <span>وضع الفني النشط · عبدالله التوهمي</span>
          </p>
          <h1 className="font-display text-2xl font-extrabold text-white">
            لوحة طلبات الفني
          </h1>
          <p className="text-xs sm:text-sm text-[#F5E6E8]/85 tabular-nums">
            أرباح مكتملة: {formatSar(totalEarnings)} · مهام منجزة: {completedJobs.length} · تقييم 4.9 ★
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              onToggleAvailable();
              onToast(
                !available ? 'تم تفعيل حالة: متاح لاستقبال الطلبات' : 'تم إيقاف استقبال الطلبات مؤقتاً',
              );
            }}
            className={`h-11 px-4 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-colors cursor-pointer ${
              available
                ? 'bg-white text-[#4A0714]'
                : 'bg-white/20 text-white border border-white/30'
            }`}
          >
            <Power className="h-4 w-4" />
            <span>{available ? 'متاح للطلبات' : 'غير متاح'}</span>
          </button>
          <button
            type="button"
            onClick={onSwitchBackToClient}
            className="h-11 px-4 rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/25 text-xs sm:text-sm font-bold cursor-pointer"
          >
            العودة لوضع العميل
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div
        role="tablist"
        className="grid grid-cols-3 gap-1.5 p-1.5 bg-white border border-[#EFE3E6] rounded-2xl"
      >
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'available'}
          onClick={() => setTab('available')}
          className={`h-11 rounded-xl text-xs sm:text-sm font-bold cursor-pointer tabular-nums ${
            tab === 'available' ? 'bg-[#800020] text-white' : 'text-[#6E565D]'
          }`}
        >
          متاحة ({availableJobs.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'active'}
          onClick={() => setTab('active')}
          className={`h-11 rounded-xl text-xs sm:text-sm font-bold cursor-pointer tabular-nums ${
            tab === 'active' ? 'bg-[#800020] text-white' : 'text-[#6E565D]'
          }`}
        >
          مهامي ({activeJobs.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'done'}
          onClick={() => setTab('done')}
          className={`h-11 rounded-xl text-xs sm:text-sm font-bold cursor-pointer tabular-nums ${
            tab === 'done' ? 'bg-[#800020] text-white' : 'text-[#6E565D]'
          }`}
        >
          مكتملة ({completedJobs.length})
        </button>
      </div>

      {/* Available Incoming Requests */}
      {tab === 'available' && (
        <div className="space-y-4">
          {availableJobs.length === 0 ? (
            <div className="bg-white rounded-2xl border border-[#EFE3E6] py-12 px-6 text-center space-y-2">
              <p className="font-display text-base font-extrabold text-[#241016]">
                لا توجد طلبات جديدة بانتظار القبول
              </p>
              <p className="text-sm text-[#6E565D]">
                عد لوضع العميل وأنشئ طلب صيانة جديداً ليظهر لك هنا فوراً لتقبله كفني!
              </p>
            </div>
          ) : (
            availableJobs.map((job) => {
              const Icon = SERVICE_ICONS[job.serviceId];
              const quoteVal = customQuotes[job.id] ?? String(job.cost);
              return (
                <div
                  key={job.id}
                  className="bg-white rounded-2xl border border-[#EFE3E6] p-5 space-y-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <span className="h-11 w-11 rounded-xl bg-[#F5E6E8] text-[#800020] flex items-center justify-center shrink-0">
                        <Icon className="h-5 w-5" />
                      </span>
                      <div className="space-y-0.5">
                        <p className="text-xs font-bold text-[#800020]">
                          {job.orderNumber} · {job.emergencyLevel === 'emergency' ? 'طوارئ عاجلة' : 'مجدول'}
                        </p>
                        <h3 className="font-display text-base font-extrabold text-[#241016]">
                          {job.serviceNameAr} — {job.issueType}
                        </h3>
                        <p className="text-xs text-[#6E565D] flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5 text-[#800020]" />
                          <span>
                            {job.businessLocationName ? `${job.businessLocationName} · ` : ''}
                            {job.locationLabel}
                          </span>
                        </p>
                      </div>
                    </div>
                  </div>

                  <p className="text-sm text-[#6E565D]">{job.description}</p>

                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-2 border-t border-[#EFE3E6]">
                    <div className="flex items-center gap-2">
                      <label className="text-xs font-bold text-[#4A0714] whitespace-nowrap">
                        سعرك (ر.ي):
                      </label>
                      <input
                        type="number"
                        min={1000}
                        step={500}
                        value={quoteVal}
                        onChange={(e) =>
                          setCustomQuotes((prev) => ({ ...prev, [job.id]: e.target.value }))
                        }
                        className="w-32 h-10 px-3 rounded-xl border border-[#E6D5D9] text-sm font-bold tabular-nums focus:outline-none focus:border-[#800020]"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const parsed = Math.max(1000, Number(quoteVal) || job.cost);
                        onAcceptRequest(job.id, parsed);
                        setTab('active');
                        onToast(`تم قبول الطلب ${job.orderNumber} بسعر ${formatSar(parsed)}`);
                      }}
                      className="sm:mr-auto h-10 px-6 rounded-xl bg-[#800020] hover:bg-[#6B0E23] text-white text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Check className="h-4 w-4" />
                      <span>قبول الطلب الآن</span>
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Active Assigned Jobs */}
      {tab === 'active' && (
        <div className="space-y-4">
          {activeJobs.length === 0 ? (
            <div className="bg-white rounded-2xl border border-[#EFE3E6] py-12 px-6 text-center text-sm text-[#6E565D]">
              لا توجد مهام قيد التنفيذ حالياً.
            </div>
          ) : (
            activeJobs.map((job) => {
              const stepIdx = TRACKING_STEPS.findIndex((s) => s.status === job.status);
              const nextStep =
                stepIdx >= 0 && stepIdx < TRACKING_STEPS.length - 1
                  ? TRACKING_STEPS[stepIdx + 1]
                  : null;
              return (
                <div
                  key={job.id}
                  className="bg-white rounded-2xl border border-[#EFE3E6] p-5 space-y-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <p className="text-xs font-bold text-[#800020] inline-flex items-center gap-1.5">
                        <Navigation className="h-3.5 w-3.5" />
                        <span>
                          {job.orderNumber} · {ORDER_STATUS_LABELS[job.status]}
                        </span>
                      </p>
                      <h3 className="font-display text-base font-extrabold text-[#241016]">
                        {job.serviceNameAr} — {job.issueType}
                      </h3>
                      <p className="text-xs text-[#6E565D] flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5 text-[#800020]" />
                        <span>
                          {job.businessLocationName ? `${job.businessLocationName} · ` : ''}
                          {job.locationLabel}
                        </span>
                      </p>
                    </div>
                    <span className="font-display text-lg font-extrabold text-[#4A0714] tabular-nums">
                      {formatSar(job.cost)}
                    </span>
                  </div>

                  {/* Quick status stepper controls */}
                  <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[#EFE3E6]">
                    {nextStep && (
                      <button
                        type="button"
                        onClick={() => {
                          onUpdateStatus(job.id, nextStep.status);
                          onToast(`تم تحديث حالة ${job.orderNumber} إلى: ${nextStep.labelAr}`);
                        }}
                        className="h-10 px-5 rounded-xl bg-[#800020] hover:bg-[#6B0E23] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
                      >
                        <Clock className="h-4 w-4" />
                        <span>تحديث إلى: {nextStep.labelAr}</span>
                      </button>
                    )}
                    <div className="flex items-center gap-1.5 mr-auto">
                      {TRACKING_STEPS.map((st, idx) => (
                        <span
                          key={st.status}
                          title={st.labelAr}
                          className={`h-2 w-7 rounded-full ${
                            idx <= stepIdx ? 'bg-[#800020]' : 'bg-[#EFE3E6]'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Completed Jobs */}
      {tab === 'done' && (
        <div className="space-y-3">
          {completedJobs.map((job) => (
            <div
              key={job.id}
              className="bg-white rounded-2xl border border-[#EFE3E6] p-4 flex items-center justify-between gap-3"
            >
              <div>
                <p className="text-xs font-bold text-[#6E565D] tabular-nums">
                  {job.orderNumber} · {job.createdAt}
                </p>
                <p className="font-display text-sm font-extrabold text-[#241016]">
                  {job.serviceNameAr} — {job.issueType}
                </p>
              </div>
              <div className="text-left tabular-nums">
                <p className="font-display text-base font-extrabold text-[#4A0714]">
                  {formatSar(job.cost)}
                </p>
                {job.rated && (
                  <p className="text-xs text-amber-600 font-bold inline-flex items-center gap-0.5">
                    <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                    {job.rated}.0
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
