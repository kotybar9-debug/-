import { useMemo, useState } from 'react';
import {
  ArrowRight,
  BadgeCheck,
  CheckCircle2,
  ClipboardList,
  DollarSign,
  Eye,
  FileText,
  LayoutDashboard,
  MapPin,
  Phone,
  Power,
  Search,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  UserX,
  Users,
  Wrench,
  X,
  XCircle,
} from 'lucide-react';
import {
  ORDER_STATUS_LABELS,
  formatSar,
  type ManagedUser,
  type OrderStatus,
  type PlatformPricingSettings,
  type ServiceCategory,
  type ServiceId,
  type ServiceOrder,
  type TechApprovalStatus,
  type TechnicianProfile,
} from '../../siyanati/types.ts';
import { SERVICE_ICONS, TechAvatar } from './ServiceIcons.tsx';

type AdminTab = 'overview' | 'pricing' | 'technicians' | 'users' | 'orders';

interface AdminDashboardViewProps {
  services: ServiceCategory[];
  technicians: TechnicianProfile[];
  users: ManagedUser[];
  orders: ServiceOrder[];
  pricingSettings: PlatformPricingSettings;
  onUpdateService: (
    serviceId: ServiceId,
    patch: Partial<Pick<ServiceCategory, 'basePrice' | 'warrantyDays' | 'enabled'>>,
  ) => void;
  onUpdatePricing: (patch: Partial<PlatformPricingSettings>) => void;
  onSetTechApproval: (techId: string, status: TechApprovalStatus, note?: string) => void;
  onToggleUserStatus: (userId: string) => void;
  onUpdateOrderStatus: (orderId: string, status: OrderStatus) => void;
  onOpenInvoice: (order: ServiceOrder) => void;
  onExitAdmin: () => void;
  onToast: (msg: string) => void;
}

const TECH_STATUS_META: Record<
  TechApprovalStatus,
  { label: string; badgeClass: string }
> = {
  pending: {
    label: 'بانتظار المراجعة',
    badgeClass: 'bg-amber-50 text-amber-800 border border-amber-200',
  },
  approved: {
    label: 'معتمد ونشط',
    badgeClass: 'bg-emerald-50 text-emerald-800 border border-emerald-200',
  },
  rejected: {
    label: 'مرفوض',
    badgeClass: 'bg-rose-50 text-rose-800 border border-rose-200',
  },
  suspended: {
    label: 'موقوف مؤقتاً',
    badgeClass: 'bg-slate-100 text-slate-700 border border-slate-200',
  },
};

const USER_TYPE_LABELS: Record<ManagedUser['userType'], string> = {
  individual: 'عميل فردي',
  business: 'منشأة / فندق / مطعم',
  technician: 'فني',
};

export function AdminDashboardView({
  services,
  technicians,
  users,
  orders,
  pricingSettings,
  onUpdateService,
  onUpdatePricing,
  onSetTechApproval,
  onToggleUserStatus,
  onUpdateOrderStatus,
  onOpenInvoice,
  onExitAdmin,
  onToast,
}: AdminDashboardViewProps) {
  const [tab, setTab] = useState<AdminTab>('overview');
  const [techFilter, setTechFilter] = useState<'all' | TechApprovalStatus>('pending');
  const [reviewingTech, setReviewingTech] = useState<TechnicianProfile | null>(null);
  const [reviewNote, setReviewNote] = useState('');

  const [userSearch, setUserSearch] = useState('');
  const [userFilter, setUserFilter] = useState<'all' | 'active' | 'suspended' | ManagedUser['userType']>('all');

  const [priceDrafts, setPriceDrafts] = useState<Record<string, { basePrice: string; warrantyDays: string }>>({});

  const getTechStatus = (t: TechnicianProfile): TechApprovalStatus =>
    t.approvalStatus ?? (t.verified ? 'approved' : 'pending');

  const pendingTechs = useMemo(
    () => technicians.filter((t) => getTechStatus(t) === 'pending'),
    [technicians],
  );
  const approvedTechs = useMemo(
    () => technicians.filter((t) => getTechStatus(t) === 'approved'),
    [technicians],
  );
  const activeUsersCount = users.filter((u) => u.status === 'active').length;
  const totalRevenueYer = orders.reduce((sum, o) => sum + o.totalWithVat, 0);
  const estimatedCommissionYer = Math.round(
    (orders.reduce((sum, o) => sum + o.cost, 0) * pricingSettings.commissionPercent) / 100,
  );

  const filteredTechs = useMemo(() => {
    if (techFilter === 'all') return technicians;
    return technicians.filter((t) => getTechStatus(t) === techFilter);
  }, [technicians, techFilter]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return users.filter((u) => {
      if (userFilter === 'active' && u.status !== 'active') return false;
      if (userFilter === 'suspended' && u.status !== 'suspended') return false;
      if (
        (userFilter === 'individual' || userFilter === 'business' || userFilter === 'technician') &&
        u.userType !== userFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        u.nameAr.toLowerCase().includes(q) ||
        u.phone.includes(q) ||
        u.city.toLowerCase().includes(q)
      );
    });
  }, [users, userSearch, userFilter]);

  const openTechReview = (tech: TechnicianProfile) => {
    setReviewingTech(tech);
    setReviewNote(tech.reviewNote || '');
  };

  const handleTechDecision = (status: TechApprovalStatus) => {
    if (!reviewingTech) return;
    onSetTechApproval(reviewingTech.id, status, reviewNote.trim() || undefined);
    const label =
      status === 'approved'
        ? `تم اعتماد وتفعيل الفني "${reviewingTech.nameAr}"`
        : status === 'rejected'
          ? `تم رفض طلب "${reviewingTech.nameAr}"`
          : `تم إيقاف حساب "${reviewingTech.nameAr}"`;
    onToast(label);
    setReviewingTech(null);
    setReviewNote('');
  };

  const handleSaveServicePrice = (svc: ServiceCategory) => {
    const draft = priceDrafts[svc.id];
    const nextPrice = Number(draft?.basePrice ?? svc.basePrice);
    const nextWarranty = Number(draft?.warrantyDays ?? svc.warrantyDays);
    if (!Number.isFinite(nextPrice) || nextPrice < 1000) {
      onToast('السعر الأساسي يجب أن لا يقل عن 1,000 ر.ي');
      return;
    }
    onUpdateService(svc.id, {
      basePrice: nextPrice,
      warrantyDays: Number.isFinite(nextWarranty) ? nextWarranty : svc.warrantyDays,
    });
    onToast(`تم تحديث سعر خدمة "${svc.nameAr}" إلى ${formatSar(nextPrice)} فورياً`);
  };

  return (
    <div className="max-w-6xl mx-auto px-3.5 sm:px-6 lg:px-8 pt-4 pb-28 space-y-5 animate-fade-in">
      {/* Top Admin Banner */}
      <div className="rounded-2xl sm:rounded-3xl bg-gradient-to-l from-[#4A0714] via-[#6B0E23] to-[#800020] text-white p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-md">
        <div className="space-y-1">
          <p className="text-xs font-bold text-[#F5E6E8]/85 inline-flex items-center gap-1.5">
            <ShieldCheck className="h-4 w-4" />
            <span>لوحة الإدارة والتحكم · صيانتي اليمن</span>
          </p>
          <h1 className="font-display text-xl sm:text-2xl font-extrabold text-white">
            إدارة التطبيق والأسعار والمستخدمين
          </h1>
          <p className="text-xs sm:text-sm text-[#F5E6E8]/85">
            أي تعديل في الأسعار أو اعتماد الفنيين يُطبّق مباشرةً داخل التطبيق.
          </p>
        </div>

        <button
          type="button"
          onClick={onExitAdmin}
          className="h-10 px-4 rounded-xl bg-white text-[#4A0714] hover:bg-[#F5E6E8] text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
        >
          <ArrowRight className="h-4 w-4" />
          <span>العودة لواجهة العميل</span>
        </button>
      </div>

      {/* Navigation Tabs */}
      <div
        role="tablist"
        aria-label="أقسام الإدارة"
        className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1"
      >
        {(
          [
            { id: 'overview', label: 'نظرة عامة', icon: LayoutDashboard },
            { id: 'pricing', label: 'الأسعار والخدمات', icon: DollarSign },
            {
              id: 'technicians',
              label: `اعتماد الفنيين${pendingTechs.length ? ` (${pendingTechs.length})` : ''}`,
              icon: UserCheck,
            },
            { id: 'users', label: `المستخدمون (${users.length})`, icon: Users },
            { id: 'orders', label: `الطلبات (${orders.length})`, icon: ClipboardList },
          ] as Array<{ id: AdminTab; label: string; icon: typeof LayoutDashboard }>
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(item.id)}
              className={`h-10 px-4 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 border inline-flex items-center gap-2 transition-colors cursor-pointer ${
                active
                  ? 'bg-[#800020] text-white border-[#800020] shadow-xs'
                  : 'bg-white text-[#241016] border-[#EFE3E6] hover:border-[#800020]/40'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: OVERVIEW */}
      {tab === 'overview' && (
        <div className="space-y-5">
          {/* KPI Grid */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div className="bg-white rounded-2xl border border-[#EFE3E6] p-4 sm:p-5 space-y-1">
              <p className="text-xs text-[#6E565D]">إجمالي الطلبات</p>
              <p className="font-display text-2xl font-extrabold text-[#4A0714] tabular-nums">
                {orders.length}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setTechFilter('pending');
                setTab('technicians');
              }}
              className="text-right bg-amber-50/70 rounded-2xl border border-amber-200 p-4 sm:p-5 space-y-1 hover:border-amber-400 transition-colors cursor-pointer"
            >
              <p className="text-xs text-amber-800 font-semibold">فنيون بانتظار المراجعة</p>
              <p className="font-display text-2xl font-extrabold text-amber-900 tabular-nums">
                {pendingTechs.length}
              </p>
            </button>
            <div className="bg-white rounded-2xl border border-[#EFE3E6] p-4 sm:p-5 space-y-1">
              <p className="text-xs text-[#6E565D]">المستخدمون النشطون</p>
              <p className="font-display text-2xl font-extrabold text-[#1A365D] tabular-nums">
                {activeUsersCount} / {users.length}
              </p>
            </div>
            <div className="bg-white rounded-2xl border border-[#EFE3E6] p-4 sm:p-5 space-y-1">
              <p className="text-xs text-[#6E565D]">إجمالي قيمة الطلبات</p>
              <p className="font-display text-lg sm:text-xl font-extrabold text-[#800020] tabular-nums">
                {formatSar(totalRevenueYer)}
              </p>
              <p className="text-[11px] text-[#6E565D] tabular-nums">
                عمولة المنصة ({pricingSettings.commissionPercent}%): {formatSar(estimatedCommissionYer)}
              </p>
            </div>
          </div>

          {/* Global Platform Switch */}
          <div className="bg-white rounded-2xl border border-[#EFE3E6] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <h2 className="font-display text-base font-extrabold text-[#241016] inline-flex items-center gap-2">
                <Power className={`h-4 w-4 ${pricingSettings.acceptingOrders ? 'text-emerald-600' : 'text-rose-600'}`} />
                <span>حالة استقبال الطلبات الجديدة</span>
              </h2>
              <p className="text-xs text-[#6E565D]">
                {pricingSettings.acceptingOrders
                  ? 'التطبيق مفتوح حالياً ويستقبل طلبات الصيانة من العملاء والمنشآت.'
                  : 'تم إيقاف استقبال الطلبات الجديدة مؤقتاً (وضع الصيانة).'}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={pricingSettings.acceptingOrders}
              onClick={() => {
                const next = !pricingSettings.acceptingOrders;
                onUpdatePricing({ acceptingOrders: next });
                onToast(
                  next
                    ? 'تم تفعيل استقبال الطلبات الجديدة في التطبيق'
                    : 'تم إيقاف استقبال الطلبات مؤقتاً',
                );
              }}
              className={`h-10 px-5 rounded-xl text-xs font-bold shrink-0 cursor-pointer transition-colors ${
                pricingSettings.acceptingOrders
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                  : 'bg-rose-600 hover:bg-rose-700 text-white'
              }`}
            >
              {pricingSettings.acceptingOrders ? 'التطبيق نشط · إيقاف مؤقت' : 'موقوف · إعادة التشغيل'}
            </button>
          </div>

          {/* Pending Technician Queue */}
          <div className="bg-white rounded-2xl border border-[#EFE3E6] overflow-hidden">
            <div className="px-5 py-4 border-b border-[#EFE3E6] flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-extrabold text-[#241016]">
                طلبات اعتماد الفنيين العاجلة
              </h2>
              <button
                type="button"
                onClick={() => setTab('technicians')}
                className="text-xs font-bold text-[#800020] hover:underline cursor-pointer"
              >
                عرض الجميع ({technicians.length})
              </button>
            </div>

            {pendingTechs.length === 0 ? (
              <div className="p-8 text-center text-sm text-[#6E565D]">
                لا توجد ملفات فنيين بانتظار المراجعة حالياً. جميع الطلبات تمت معالجتها.
              </div>
            ) : (
              <div className="divide-y divide-[#EFE3E6]">
                {pendingTechs.map((tech) => (
                  <div
                    key={tech.id}
                    className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <TechAvatar src={tech.avatarUrl} name={tech.nameAr} size="md" />
                      <div className="min-w-0">
                        <p className="font-display text-sm font-extrabold text-[#241016] truncate">
                          {tech.nameAr}
                        </p>
                        <p className="text-xs text-[#6E565D] truncate">
                          {tech.specialtyLabel} · {tech.district} · {tech.yearsExperience} سنوات خبرة
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => openTechReview(tech)}
                      className="h-9 px-4 rounded-xl bg-[#F5E6E8] hover:bg-[#800020] text-[#4A0714] hover:text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer transition-colors"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      <span>فحص الملف والاعتماد</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: PRICING & SERVICES */}
      {tab === 'pricing' && (
        <div className="space-y-5">
          {/* Global Platform Rules */}
          <section className="bg-white rounded-2xl border border-[#EFE3E6] p-5 space-y-4">
            <div className="space-y-0.5">
              <h2 className="font-display text-base font-extrabold text-[#241016]">
                قواعد التسعير والعمولة العامة
              </h2>
              <p className="text-xs text-[#6E565D]">
                تتحكم هذه النسب في العروض التلقائية وضريبة المبيعات وأرباح المنصة.
              </p>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
              <label className="space-y-1.5">
                <span className="text-xs font-bold text-[#4A0714]">عمولة المنصة (%)</span>
                <input
                  type="number"
                  min={0}
                  max={50}
                  value={pricingSettings.commissionPercent}
                  onChange={(e) =>
                    onUpdatePricing({
                      commissionPercent: Math.min(50, Math.max(0, Number(e.target.value) || 0)),
                    })
                  }
                  className="w-full h-10 px-3 rounded-xl border border-[#E6D5D9] text-sm font-bold tabular-nums focus:outline-none focus:border-[#800020]"
                />
              </label>

              <label className="space-y-1.5">
                <span className="text-xs font-bold text-[#4A0714]">رسوم الطوارئ (+%)</span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={pricingSettings.emergencyPercent}
                  onChange={(e) =>
                    onUpdatePricing({
                      emergencyPercent: Math.min(100, Math.max(0, Number(e.target.value) || 0)),
                    })
                  }
                  className="w-full h-10 px-3 rounded-xl border border-[#E6D5D9] text-sm font-bold tabular-nums focus:outline-none focus:border-[#800020]"
                />
              </label>

              <label className="space-y-1.5">
                <span className="text-xs font-bold text-[#4A0714]">نسبة المنشآت B2B (+%)</span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={pricingSettings.businessFactorPercent}
                  onChange={(e) =>
                    onUpdatePricing({
                      businessFactorPercent: Math.min(100, Math.max(0, Number(e.target.value) || 0)),
                    })
                  }
                  className="w-full h-10 px-3 rounded-xl border border-[#E6D5D9] text-sm font-bold tabular-nums focus:outline-none focus:border-[#800020]"
                />
              </label>

              <label className="space-y-1.5">
                <span className="text-xs font-bold text-[#4A0714]">ضريبة المبيعات (%)</span>
                <input
                  type="number"
                  min={0}
                  max={30}
                  value={pricingSettings.salesTaxPercent}
                  onChange={(e) =>
                    onUpdatePricing({
                      salesTaxPercent: Math.min(30, Math.max(0, Number(e.target.value) || 0)),
                    })
                  }
                  className="w-full h-10 px-3 rounded-xl border border-[#E6D5D9] text-sm font-bold tabular-nums focus:outline-none focus:border-[#800020]"
                />
              </label>
            </div>
          </section>

          {/* Service Prices Grid */}
          <section className="space-y-3">
            <h2 className="font-display text-base sm:text-lg font-extrabold text-[#241016]">
              أسعار الخدمات الأساسية (الريال اليمني)
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {services.map((svc) => {
                const Icon = SERVICE_ICONS[svc.id];
                const isEnabled = svc.enabled !== false;
                const draft = priceDrafts[svc.id] ?? {
                  basePrice: String(svc.basePrice),
                  warrantyDays: String(svc.warrantyDays),
                };

                return (
                  <div
                    key={svc.id}
                    className={`bg-white rounded-2xl border p-4 space-y-3.5 transition-colors ${
                      isEnabled ? 'border-[#EFE3E6]' : 'border-slate-200 opacity-75'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <span className="h-11 w-11 rounded-xl bg-[#F5E6E8] text-[#800020] flex items-center justify-center shrink-0">
                          <Icon className="h-5 w-5" />
                        </span>
                        <div>
                          <h3 className="font-display text-sm sm:text-base font-extrabold text-[#241016]">
                            {svc.nameAr}
                          </h3>
                          <p className="text-[11px] text-[#6E565D] line-clamp-1">{svc.shortDesc}</p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          onUpdateService(svc.id, { enabled: !isEnabled });
                          onToast(
                            !isEnabled
                              ? `تم تفعيل خدمة "${svc.nameAr}" في التطبيق`
                              : `تم إخفاء خدمة "${svc.nameAr}" مؤقتاً`,
                          );
                        }}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold shrink-0 cursor-pointer border ${
                          isEnabled
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : 'bg-slate-100 text-slate-600 border-slate-200'
                        }`}
                      >
                        {isEnabled ? 'مفعّلة' : 'موقوفة'}
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <label className="space-y-1">
                        <span className="text-[11px] font-bold text-[#6E565D]">السعر الأساسي (ر.ي)</span>
                        <input
                          type="number"
                          min={1000}
                          step={500}
                          value={draft.basePrice}
                          onChange={(e) =>
                            setPriceDrafts((prev) => ({
                              ...prev,
                              [svc.id]: { ...draft, basePrice: e.target.value },
                            }))
                          }
                          className="w-full h-10 px-3 rounded-xl border border-[#E6D5D9] text-sm font-bold tabular-nums focus:outline-none focus:border-[#800020]"
                        />
                      </label>

                      <label className="space-y-1">
                        <span className="text-[11px] font-bold text-[#6E565D]">الضمان (أيام)</span>
                        <input
                          type="number"
                          min={0}
                          max={365}
                          value={draft.warrantyDays}
                          onChange={(e) =>
                            setPriceDrafts((prev) => ({
                              ...prev,
                              [svc.id]: { ...draft, warrantyDays: e.target.value },
                            }))
                          }
                          className="w-full h-10 px-3 rounded-xl border border-[#E6D5D9] text-sm font-bold tabular-nums focus:outline-none focus:border-[#800020]"
                        />
                      </label>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleSaveServicePrice(svc)}
                      className="w-full h-10 rounded-xl bg-[#800020] hover:bg-[#6B0E23] text-white text-xs font-bold cursor-pointer transition-colors"
                    >
                      حفظ التعديل وتطبيقه
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* TAB 3: TECHNICIAN APPROVALS */}
      {tab === 'technicians' && (
        <div className="space-y-4">
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
            {(
              [
                { id: 'pending', label: `بانتظار المراجعة (${pendingTechs.length})` },
                { id: 'approved', label: `معتمدون (${approvedTechs.length})` },
                { id: 'rejected', label: 'مرفوضون' },
                { id: 'suspended', label: 'موقوفون' },
                { id: 'all', label: `الكل (${technicians.length})` },
              ] as Array<{ id: 'all' | TechApprovalStatus; label: string }>
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setTechFilter(f.id)}
                className={`h-9 px-3.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 border cursor-pointer ${
                  techFilter === f.id
                    ? 'bg-[#4A0714] text-white border-[#4A0714]'
                    : 'bg-white text-[#241016] border-[#EFE3E6]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {filteredTechs.length === 0 ? (
            <div className="bg-white rounded-2xl border border-[#EFE3E6] p-10 text-center text-sm text-[#6E565D]">
              لا يوجد فنيون ضمن هذا التصنيف حالياً.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredTechs.map((tech) => {
                const status = getTechStatus(tech);
                const meta = TECH_STATUS_META[status];
                return (
                  <div
                    key={tech.id}
                    className="bg-white rounded-2xl border border-[#EFE3E6] p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-3 min-w-0">
                          <TechAvatar src={tech.avatarUrl} name={tech.nameAr} size="md" />
                          <div className="min-w-0">
                            <h3 className="font-display text-sm sm:text-base font-extrabold text-[#241016] truncate inline-flex items-center gap-1">
                              <span>{tech.nameAr}</span>
                              {status === 'approved' && (
                                <BadgeCheck className="h-4 w-4 text-[#800020] shrink-0" />
                              )}
                            </h3>
                            <p className="text-xs font-semibold text-[#800020]">
                              {tech.specialtyLabel}
                            </p>
                          </div>
                        </div>
                        <span className={`px-2.5 py-1 rounded-lg text-[11px] font-bold shrink-0 ${meta.badgeClass}`}>
                          {meta.label}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-xs text-[#6E565D]">
                        <span className="inline-flex items-center gap-1 truncate">
                          <MapPin className="h-3.5 w-3.5 text-[#800020] shrink-0" />
                          <span>{tech.district}</span>
                        </span>
                        <span className="inline-flex items-center gap-1 tabular-nums" dir="ltr">
                          <Phone className="h-3.5 w-3.5 text-[#800020] shrink-0" />
                          <span>+967 {tech.phone || '—'}</span>
                        </span>
                      </div>

                      <p className="text-xs text-[#6E565D] leading-relaxed line-clamp-2">
                        {tech.bio}
                      </p>

                      {tech.documents && tech.documents.length > 0 && (
                        <p className="text-[11px] text-[#4A0714] font-semibold inline-flex items-center gap-1.5">
                          <FileText className="h-3.5 w-3.5 text-[#800020]" />
                          <span>المرفقات: {tech.documents.length} مستندات جاهزة للفحص</span>
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2 pt-3 border-t border-[#EFE3E6]">
                      <button
                        type="button"
                        onClick={() => openTechReview(tech)}
                        className="flex-1 h-10 rounded-xl bg-[#800020] hover:bg-[#6B0E23] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>فحص الملف والمستندات</span>
                      </button>
                      {status === 'pending' && (
                        <button
                          type="button"
                          onClick={() => {
                            onSetTechApproval(tech.id, 'approved');
                            onToast(`تم اعتماد وتفعيل الفني "${tech.nameAr}" فوراً`);
                          }}
                          className="h-10 px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>اعتماد</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: USERS MANAGEMENT */}
      {tab === 'users' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#8A7279]" />
              <input
                type="search"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="ابحث بالاسم أو رقم الجوال أو المدينة..."
                className="w-full h-11 pr-10 pl-3 rounded-xl bg-white border border-[#EFE3E6] text-sm focus:outline-none focus:border-[#800020]"
              />
            </div>
            <select
              value={userFilter}
              onChange={(e) =>
                setUserFilter(e.target.value as typeof userFilter)
              }
              className="h-11 px-3.5 rounded-xl bg-white border border-[#EFE3E6] text-xs sm:text-sm font-bold text-[#241016] focus:outline-none focus:border-[#800020]"
            >
              <option value="all">جميع المستخدمين ({users.length})</option>
              <option value="active">نشطون فقط</option>
              <option value="suspended">موقوفون فقط</option>
              <option value="individual">عملاء أفراد</option>
              <option value="business">منشآت وفنادق</option>
              <option value="technician">فنيون</option>
            </select>
          </div>

          <div className="bg-white rounded-2xl border border-[#EFE3E6] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-right">
                <thead className="bg-[#FBF8F9] text-xs text-[#6E565D] border-b border-[#EFE3E6]">
                  <tr>
                    <th className="px-4 py-3 font-bold">المستخدم</th>
                    <th className="px-4 py-3 font-bold">الجوال</th>
                    <th className="px-4 py-3 font-bold">النوع</th>
                    <th className="px-4 py-3 font-bold">المدينة</th>
                    <th className="px-4 py-3 font-bold">الطلبات</th>
                    <th className="px-4 py-3 font-bold">الحالة</th>
                    <th className="px-4 py-3 font-bold">إجراء</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFE3E6]">
                  {filteredUsers.map((u) => {
                    const active = u.status === 'active';
                    return (
                      <tr key={u.id} className="hover:bg-[#FBF8F9]">
                        <td className="px-4 py-3.5">
                          <p className="font-bold text-[#241016] whitespace-nowrap">{u.nameAr}</p>
                          {u.note && (
                            <p className="text-[11px] text-rose-700 mt-0.5">{u.note}</p>
                          )}
                        </td>
                        <td className="px-4 py-3.5 tabular-nums whitespace-nowrap text-[#6E565D]" dir="ltr">
                          +967 {u.phone}
                        </td>
                        <td className="px-4 py-3.5 text-xs font-semibold text-[#4A0714] whitespace-nowrap">
                          {USER_TYPE_LABELS[u.userType]}
                        </td>
                        <td className="px-4 py-3.5 text-xs text-[#6E565D] whitespace-nowrap">
                          {u.city}
                        </td>
                        <td className="px-4 py-3.5 tabular-nums text-xs font-bold text-[#241016]">
                          {u.ordersCount}
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <span
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                              active
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                : 'bg-rose-50 text-rose-800 border-rose-200'
                            }`}
                          >
                            {active ? 'نشط' : 'موقوف'}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => {
                              onToggleUserStatus(u.id);
                              onToast(
                                active
                                  ? `تم إيقاف حساب "${u.nameAr}" مؤقتاً`
                                  : `تم إعادة تفعيل حساب "${u.nameAr}"`,
                              );
                            }}
                            className={`h-8 px-3 rounded-lg text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                              active
                                ? 'bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white'
                                : 'bg-emerald-50 hover:bg-emerald-600 text-emerald-700 hover:text-white'
                            }`}
                          >
                            {active ? (
                              <>
                                <UserX className="h-3.5 w-3.5" />
                                <span>إيقاف</span>
                              </>
                            ) : (
                              <>
                                <UserCheck className="h-3.5 w-3.5" />
                                <span>تفعيل</span>
                              </>
                            )}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {filteredUsers.length === 0 && (
              <p className="p-8 text-center text-sm text-[#6E565D]">
                لا توجد حسابات مطابقة للبحث.
              </p>
            )}
          </div>
        </div>
      )}

      {/* TAB 5: ORDERS MONITORING */}
      {tab === 'orders' && (
        <div className="space-y-3.5">
          {orders.map((ord) => (
            <div
              key={ord.id}
              className="bg-white rounded-2xl border border-[#EFE3E6] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="space-y-1 min-w-0">
                <p className="text-xs font-bold text-[#800020] tabular-nums">
                  {ord.orderNumber} · {ord.serviceNameAr} · {ord.createdAt}
                </p>
                <h3 className="font-display text-sm sm:text-base font-extrabold text-[#241016]">
                  {ord.issueType}
                  {ord.businessLocationName ? ` — ${ord.businessLocationName}` : ''}
                </h3>
                <p className="text-xs text-[#6E565D] flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-[#800020]" />
                    <span>{ord.locationLabel}</span>
                  </span>
                  {ord.acceptedOffer && (
                    <span className="inline-flex items-center gap-1 text-[#4A0714] font-semibold">
                      <Wrench className="h-3.5 w-3.5" />
                      <span>{ord.acceptedOffer.technicianName}</span>
                    </span>
                  )}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <span className="font-display text-sm font-extrabold text-[#4A0714] tabular-nums ml-1">
                  {formatSar(ord.totalWithVat)}
                </span>
                <select
                  value={ord.status}
                  onChange={(e) => {
                    const next = e.target.value as OrderStatus;
                    onUpdateOrderStatus(ord.id, next);
                    onToast(`تم تحديث حالة ${ord.orderNumber} إلى: ${ORDER_STATUS_LABELS[next]}`);
                  }}
                  aria-label={`تغيير حالة ${ord.orderNumber}`}
                  className="h-9 px-2.5 rounded-lg border border-[#E6D5D9] text-xs font-bold bg-[#FBF8F9] cursor-pointer"
                >
                  {(Object.keys(ORDER_STATUS_LABELS) as OrderStatus[]).map((st) => (
                    <option key={st} value={st}>
                      {ORDER_STATUS_LABELS[st]}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => onOpenInvoice(ord)}
                  className="h-9 px-3 rounded-lg bg-[#F5E6E8] hover:bg-[#800020] text-[#4A0714] hover:text-white text-xs font-bold cursor-pointer transition-colors"
                >
                  الفاتورة
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Technician Dossier Review Modal */}
      {reviewingTech && (
        <div
          className="fixed inset-0 z-50 bg-[#241016]/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-in"
          onClick={() => setReviewingTech(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-3xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl animate-slide-up"
          >
            <div className="bg-gradient-to-l from-[#4A0714] to-[#800020] text-white px-5 py-4 flex items-center justify-between">
              <div>
                <p className="text-[11px] text-[#F5E6E8]/85">فحص ملف الفني قبل الاعتماد</p>
                <h2 className="font-display text-lg font-extrabold text-white">
                  {reviewingTech.nameAr}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setReviewingTech(null)}
                aria-label="إغلاق"
                className="h-9 w-9 rounded-xl bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              <div className="flex items-center gap-3.5">
                <TechAvatar src={reviewingTech.avatarUrl} name={reviewingTech.nameAr} size="lg" />
                <div className="space-y-0.5 text-xs">
                  <p className="font-bold text-[#800020] text-sm">{reviewingTech.specialtyLabel}</p>
                  <p className="text-[#6E565D]">{reviewingTech.district}</p>
                  <p className="text-[#6E565D] tabular-nums" dir="ltr">
                    +967 {reviewingTech.phone || '—'} · رقم الهوية: {reviewingTech.nationalIdRef || '—'}
                  </p>
                  <p className="text-[#6E565D]">
                    الخبرة: {reviewingTech.yearsExperience} سنوات · {reviewingTech.submittedAt || 'حديثاً'}
                  </p>
                </div>
              </div>

              <div className="rounded-xl bg-[#FBF8F9] border border-[#EFE3E6] p-3.5 text-xs text-[#241016] leading-relaxed">
                <p className="font-bold text-[#4A0714] mb-1">النبذة التعريفية:</p>
                <p>{reviewingTech.bio}</p>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-bold text-[#4A0714]">المستندات المرفقة للمراجعة:</p>
                <div className="space-y-1.5">
                  {(reviewingTech.documents || ['صورة البطاقة الشخصية']).map((doc) => (
                    <div
                      key={doc}
                      className="flex items-center justify-between px-3.5 py-2.5 rounded-xl border border-[#EFE3E6] bg-white text-xs"
                    >
                      <span className="inline-flex items-center gap-2 font-semibold text-[#241016]">
                        <FileText className="h-4 w-4 text-[#800020]" />
                        <span>{doc}</span>
                      </span>
                      <span className="text-[11px] font-bold text-emerald-700">تم الرفع</span>
                    </div>
                  ))}
                </div>
              </div>

              <label className="block space-y-1.5">
                <span className="text-xs font-bold text-[#4A0714]">
                  ملاحظة الإدارة (اختيارية / سبب الرفض أو الإيقاف)
                </span>
                <textarea
                  rows={2}
                  value={reviewNote}
                  onChange={(e) => setReviewNote(e.target.value)}
                  placeholder="مثال: تم التحقق من الهوية والشهادات بنجاح..."
                  className="w-full p-3 rounded-xl border border-[#E6D5D9] text-xs sm:text-sm focus:outline-none focus:border-[#800020]"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => handleTechDecision('approved')}
                  className="h-11 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>اعتماد وتفعيل</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleTechDecision('rejected')}
                  className="h-11 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <XCircle className="h-4 w-4" />
                  <span>رفض الطلب</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleTechDecision('suspended')}
                  className="h-11 rounded-xl bg-slate-700 hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <ShieldAlert className="h-4 w-4" />
                  <span>تعليق الحساب</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
