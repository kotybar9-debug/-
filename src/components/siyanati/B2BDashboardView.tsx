import { useMemo, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  Building2,
  Check,
  FileSpreadsheet,
  MapPin,
  Plus,
  Printer,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import {
  DISTRICT_PRESETS,
  TAX_LABEL,
  TAX_RATE,
  formatSar,
  type BusinessLocation,
  type ServiceOrder,
} from '../../siyanati/types.ts';

interface B2BDashboardViewProps {
  locations: BusinessLocation[];
  orders: ServiceOrder[];
  slaEnabled: boolean;
  onToggleSla: () => void;
  onAddLocation: (loc: Omit<BusinessLocation, 'id' | 'monthlySpend' | 'activeRequests'>) => void;
  onRemoveLocation: (id: string) => void;
  onRequestForLocation: (locationId: string) => void;
  onBack: () => void;
  onToast: (msg: string) => void;
}

export function B2BDashboardView({
  locations,
  orders,
  slaEnabled,
  onToggleSla,
  onAddLocation,
  onRemoveLocation,
  onRequestForLocation,
  onBack,
  onToast,
}: B2BDashboardViewProps) {
  const [showAddForm, setShowAddForm] = useState(false);
  const [nameAr, setNameAr] = useState('');
  const [type, setType] = useState<BusinessLocation['type']>('فندق');
  const [district, setDistrict] = useState(DISTRICT_PRESETS[0].label);
  const [address, setAddress] = useState('');
  const [managerName, setManagerName] = useState('');
  const [phone, setPhone] = useState('');

  const businessOrders = useMemo(
    () => orders.filter((o) => o.clientType === 'business'),
    [orders],
  );

  const [selectedOrderIds, setSelectedOrderIds] = useState<string[]>(() =>
    businessOrders.map((o) => o.id),
  );
  const [showVatReport, setShowVatReport] = useState(false);

  const totalMonthlySpend = locations.reduce((sum, l) => sum + l.monthlySpend, 0);
  const totalOpenReqs = locations.reduce((sum, l) => sum + l.activeRequests, 0);

  const selectedOrders = businessOrders.filter((o) => selectedOrderIds.includes(o.id));
  const reportSubtotal = selectedOrders.reduce((s, o) => s + o.cost, 0);
  const reportVat = Number((reportSubtotal * TAX_RATE).toFixed(2));
  const reportTotal = Number((reportSubtotal + reportVat).toFixed(2));

  const toggleOrderSelection = (id: string) => {
    setSelectedOrderIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const handleAddSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!nameAr.trim() || !address.trim()) return;
    onAddLocation({
      nameAr: nameAr.trim(),
      type,
      district,
      address: address.trim(),
      managerName: managerName.trim() || 'مدير الفرع',
      phone: phone.trim() || '770000000',
    });
    setNameAr('');
    setAddress('');
    setManagerName('');
    setPhone('');
    setShowAddForm(false);
    onToast('تمت إضافة الموقع الجديد بنجاح');
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 pb-28 space-y-6 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#800020] hover:text-[#4A0714] cursor-pointer"
          >
            <ArrowRight className="h-3.5 w-3.5" />
            <span>العودة للرئيسية</span>
          </button>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#241016]">
            لوحة المنشآت والفنادق والمطاعم
          </h1>
        </div>
        <button
          type="button"
          onClick={() => setShowAddForm(true)}
          className="h-11 px-5 rounded-xl bg-[#800020] hover:bg-[#6B0E23] text-white font-display font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>إضافة موقع جديد</span>
        </button>
      </div>

      {/* Metrics Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
        <div className="bg-white rounded-2xl border border-[#EFE3E6] p-5 space-y-1">
          <p className="text-xs text-[#6E565D]">المواقع المُدارة</p>
          <p className="font-display text-2xl font-extrabold text-[#4A0714] tabular-nums">
            {locations.length}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-[#EFE3E6] p-5 space-y-1">
          <p className="text-xs text-[#6E565D]">الطلبات المفتوحة</p>
          <p className="font-display text-2xl font-extrabold text-[#800020] tabular-nums">
            {totalOpenReqs}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-[#EFE3E6] p-5 space-y-1">
          <p className="text-xs text-[#6E565D]">مصروفات الشهر</p>
          <p className="font-display text-2xl font-extrabold text-[#4A0714] tabular-nums">
            {formatSar(totalMonthlySpend)}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-[#EFE3E6] p-5 space-y-1">
          <p className="text-xs text-[#6E565D]">الالتزام باتفاقية SLA</p>
          <p className="font-display text-2xl font-extrabold text-[#1A365D] tabular-nums">
            {slaEnabled ? '98.4%' : 'قياسي'}
          </p>
        </div>
      </div>

      {/* SLA Emergency Service Toggle */}
      <div className="rounded-2xl bg-gradient-to-l from-[#4A0714] via-[#6B0E23] to-[#800020] text-white p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <span className="h-12 w-12 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
            <ShieldCheck className="h-6 w-6 text-white" />
          </span>
          <div className="space-y-1">
            <h2 className="font-display text-lg font-extrabold text-white">
              خدمة الطوارئ السريعة SLA (استجابة 45 دقيقة)
            </h2>
            <p className="text-xs sm:text-sm text-[#F5E6E8]/85 max-w-2xl">
              {slaEnabled
                ? 'الاتفاقية مفعّلة حالياً: تحصل جميع فنادقك ومطاعمك على أولوية فورية وفني احتياطي مضمون 24/7.'
                : 'فعّل اتفاقية SLA لمنح جميع فروعك أولوية قصوى في أعطال السباكة والكهرباء والتكييف.'}
            </p>
          </div>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={slaEnabled}
          onClick={() => {
            onToggleSla();
            onToast(
              !slaEnabled
                ? 'تم تفعيل أولوية الطوارئ SLA لجميع المواقع'
                : 'تم تحويل الحساب إلى الاستجابة القياسية',
            );
          }}
          className={`relative h-10 w-[76px] rounded-full transition-colors shrink-0 cursor-pointer flex items-center px-1 ${
            slaEnabled ? 'bg-white' : 'bg-white/25'
          }`}
        >
          <span
            className={`h-8 w-8 rounded-full transition-transform ${
              slaEnabled ? 'bg-[#800020] translate-x-0' : 'bg-white -translate-x-9'
            }`}
          />
          <span className="sr-only">تفعيل اتفاقية SLA</span>
        </button>
      </div>

      {/* Multi-location Management */}
      <section className="space-y-4">
        <div className="flex items-center gap-2.5">
          <span className="h-5 w-1 rounded-full bg-[#800020]" aria-hidden="true" />
          <h2 className="font-display text-xl font-extrabold text-[#241016]">
            إدارة الفروع والمواقع ({locations.length})
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {locations.map((loc) => (
            <div
              key={loc.id}
              className="bg-white rounded-2xl border border-[#EFE3E6] p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="h-10 w-10 rounded-xl bg-[#F5E6E8] text-[#800020] flex items-center justify-center shrink-0">
                      <Building2 className="h-5 w-5" />
                    </span>
                    <div>
                      <h3 className="font-display text-sm sm:text-base font-extrabold text-[#241016]">
                        {loc.nameAr}
                      </h3>
                      <p className="text-xs text-[#800020] font-semibold">{loc.type}</p>
                    </div>
                  </div>
                  {locations.length > 1 && (
                    <button
                      type="button"
                      onClick={() => onRemoveLocation(loc.id)}
                      aria-label={`حذف ${loc.nameAr}`}
                      className="h-8 w-8 rounded-lg text-[#8A7279] hover:bg-rose-50 hover:text-rose-700 flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>

                <p className="text-xs text-[#6E565D] flex items-start gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-[#800020] mt-0.5 shrink-0" />
                  <span>
                    {loc.district} — {loc.address}
                  </span>
                </p>

                <div className="pt-2 border-t border-[#EFE3E6] grid grid-cols-2 gap-2 text-xs tabular-nums">
                  <div>
                    <p className="text-[#6E565D]">مصروف الشهر</p>
                    <p className="font-bold text-[#241016]">{formatSar(loc.monthlySpend)}</p>
                  </div>
                  <div>
                    <p className="text-[#6E565D]">طلبات نشطة</p>
                    <p className="font-bold text-[#800020]">{loc.activeRequests}</p>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onRequestForLocation(loc.id)}
                className="w-full h-10 rounded-xl bg-[#F5E6E8] hover:bg-[#800020] text-[#4A0714] hover:text-white text-xs font-bold transition-colors cursor-pointer"
              >
                طلب صيانة لهذا الموقع
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* VAT Receipts & Consolidated Invoice Generator */}
      <section className="bg-white rounded-2xl border border-[#EFE3E6] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#EFE3E6] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <FileSpreadsheet className="h-5 w-5 text-[#800020]" />
            <div>
              <h2 className="font-display text-base sm:text-lg font-extrabold text-[#241016]">
                مولّد الفواتير وإيصالات {TAX_LABEL}
              </h2>
              <p className="text-xs text-[#6E565D]">
                اختر طلبات المنشآت لإنشاء كشف فاتورة ضريبية موحّد
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={selectedOrders.length === 0}
            onClick={() => setShowVatReport(true)}
            className="h-10 px-5 rounded-xl bg-[#800020] hover:bg-[#6B0E23] disabled:opacity-50 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
          >
            <Printer className="h-4 w-4" />
            <span>إصدار الفاتورة الموحّدة ({selectedOrders.length})</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-right">
            <thead className="bg-[#FBF8F9] text-xs text-[#6E565D] border-b border-[#EFE3E6]">
              <tr>
                <th className="px-4 py-3 font-bold">تحديد</th>
                <th className="px-4 py-3 font-bold">رقم الفاتورة</th>
                <th className="px-4 py-3 font-bold">الفرع</th>
                <th className="px-4 py-3 font-bold">الخدمة</th>
                <th className="px-4 py-3 font-bold">المبلغ</th>
                <th className="px-4 py-3 font-bold">الضريبة (5%)</th>
                <th className="px-4 py-3 font-bold">الإجمالي</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE3E6] tabular-nums">
              {businessOrders.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-sm text-[#6E565D]">
                    لا توجد طلبات منشآت بعد — يمكنك إنشاء طلب جديد لأي فرع أعلاه.
                  </td>
                </tr>
              ) : (
                businessOrders.map((ord) => {
                  const checked = selectedOrderIds.includes(ord.id);
                  return (
                    <tr key={ord.id} className="hover:bg-[#FBF8F9]">
                      <td className="px-4 py-3.5">
                        <button
                          type="button"
                          onClick={() => toggleOrderSelection(ord.id)}
                          aria-label={`تحديد ${ord.invoiceNumber}`}
                          className={`h-5 w-5 rounded-md border flex items-center justify-center cursor-pointer ${
                            checked
                              ? 'bg-[#800020] border-[#800020] text-white'
                              : 'bg-white border-[#C9B3B8]'
                          }`}
                        >
                          {checked && <Check className="h-3.5 w-3.5" />}
                        </button>
                      </td>
                      <td className="px-4 py-3.5 font-bold text-[#4A0714]">{ord.invoiceNumber}</td>
                      <td className="px-4 py-3.5 text-[#241016]">
                        {ord.businessLocationName || 'الفرع الرئيسي'}
                      </td>
                      <td className="px-4 py-3.5 text-[#6E565D]">{ord.serviceNameAr}</td>
                      <td className="px-4 py-3.5 text-[#241016]">{formatSar(ord.cost)}</td>
                      <td className="px-4 py-3.5 text-[#6E565D]">{formatSar(ord.vatAmount)}</td>
                      <td className="px-4 py-3.5 font-extrabold text-[#4A0714]">
                        {formatSar(ord.totalWithVat)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="px-5 py-4 bg-[#FBF8F9] border-t border-[#EFE3E6] flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm tabular-nums">
          <span className="text-[#6E565D]">
            إجمالي الطلبات المحددة: <strong className="text-[#241016]">{selectedOrders.length}</strong>
          </span>
          <div className="flex items-center gap-4">
            <span className="text-[#6E565D]">
              الضريبة: <strong>{formatSar(reportVat)}</strong>
            </span>
            <span className="font-display font-extrabold text-[#800020] text-base">
              الصافي: {formatSar(reportTotal)}
            </span>
          </div>
        </div>
      </section>

      {/* Add Location Modal */}
      {showAddForm && (
        <div
          className="fixed inset-0 z-50 bg-[#241016]/55 flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-in"
          onClick={() => setShowAddForm(false)}
        >
          <form
            onSubmit={handleAddSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl p-6 space-y-4 animate-slide-up"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-extrabold text-[#241016]">
                إضافة فرع / منشأة جديدة
              </h3>
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="h-9 w-9 rounded-lg text-[#6E565D] hover:bg-[#F5E6E8] flex items-center justify-center cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <input
              type="text"
              required
              value={nameAr}
              onChange={(e) => setNameAr(e.target.value)}
              placeholder="اسم الفرع (مثال: فندق الواحة - فرع خور مكسر، عدن)"
              className="w-full h-11 px-3.5 rounded-xl border border-[#E6D5D9] text-sm focus:outline-none focus:border-[#800020]"
            />
            <div className="grid grid-cols-2 gap-3">
              <select
                value={type}
                onChange={(e) => setType(e.target.value as BusinessLocation['type'])}
                className="h-11 px-3 rounded-xl border border-[#E6D5D9] text-sm"
              >
                <option value="فندق">فندق</option>
                <option value="مطعم">مطعم</option>
                <option value="مكتب">مكتب</option>
                <option value="منشأة تجارية">منشأة تجارية</option>
              </select>
              <select
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                className="h-11 px-3 rounded-xl border border-[#E6D5D9] text-sm"
              >
                {DISTRICT_PRESETS.map((p) => (
                  <option key={p.label} value={p.label}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>
            <input
              type="text"
              required
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="العنوان التفصيلي ورقم المبنى"
              className="w-full h-11 px-3.5 rounded-xl border border-[#E6D5D9] text-sm focus:outline-none focus:border-[#800020]"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                value={managerName}
                onChange={(e) => setManagerName(e.target.value)}
                placeholder="اسم المسؤول"
                className="h-11 px-3.5 rounded-xl border border-[#E6D5D9] text-sm focus:outline-none focus:border-[#800020]"
              />
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="رقم الجوال"
                dir="ltr"
                className="h-11 px-3.5 rounded-xl border border-[#E6D5D9] text-sm text-right focus:outline-none focus:border-[#800020]"
              />
            </div>
            <button
              type="submit"
              className="w-full h-11 rounded-xl bg-[#800020] hover:bg-[#6B0E23] text-white font-display font-bold text-sm cursor-pointer"
            >
              حفظ الموقع
            </button>
          </form>
        </div>
      )}

      {/* Consolidated VAT Invoice Preview Modal */}
      {showVatReport && (
        <div
          className="fixed inset-0 z-50 bg-[#241016]/60 flex items-center justify-center p-4 animate-fade-in"
          onClick={() => setShowVatReport(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-white rounded-3xl overflow-hidden shadow-2xl animate-slide-up"
          >
            <div className="bg-gradient-to-l from-[#4A0714] to-[#800020] text-white px-6 py-5 flex items-center justify-between">
              <div>
                <p className="text-xs text-[#F5E6E8]/85">فاتورة ضريبية موحّدة (B2B)</p>
                <h3 className="font-display text-lg font-extrabold text-white tabular-nums">
                  VAT-CONSOL-2026-12
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowVatReport(false)}
                className="h-9 w-9 rounded-lg bg-white/15 flex items-center justify-center cursor-pointer no-print"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div className="space-y-2 text-xs sm:text-sm">
                {selectedOrders.map((ord) => (
                  <div
                    key={ord.id}
                    className="flex items-center justify-between pb-2 border-b border-[#EFE3E6]"
                  >
                    <div>
                      <p className="font-bold text-[#241016]">
                        {ord.businessLocationName || 'فرع'} — {ord.serviceNameAr}
                      </p>
                      <p className="text-[11px] text-[#6E565D] tabular-nums">
                        {ord.invoiceNumber}
                      </p>
                    </div>
                    <span className="font-bold text-[#4A0714] tabular-nums">
                      {formatSar(ord.cost)}
                    </span>
                  </div>
                ))}
              </div>
              <div className="space-y-1.5 text-sm tabular-nums">
                <div className="flex justify-between text-[#6E565D]">
                  <span>الإجمالي قبل الضريبة</span>
                  <span>{formatSar(reportSubtotal)}</span>
                </div>
                <div className="flex justify-between text-[#6E565D]">
                  <span>{TAX_LABEL}</span>
                  <span>{formatSar(reportVat)}</span>
                </div>
                <div className="flex justify-between pt-2 border-t border-[#EFE3E6] font-display text-lg font-extrabold text-[#800020]">
                  <span>الإجمالي المستحق</span>
                  <span>{formatSar(reportTotal)}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => window.print()}
                className="w-full h-11 rounded-xl bg-[#800020] hover:bg-[#6B0E23] text-white font-display font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer no-print"
              >
                <Printer className="h-4 w-4" />
                <span>طباعة كشف الفاتورة الضريبية</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
