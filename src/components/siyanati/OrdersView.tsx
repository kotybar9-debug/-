import { useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  FileText,
  MapPin,
  Package,
  Plus,
  Star,
} from 'lucide-react';
import {
  ORDER_STATUS_LABELS,
  formatSar,
  type ServiceOrder,
  type StoreOrder,
} from '../../siyanati/types.ts';
import { SERVICE_ICONS } from './ServiceIcons.tsx';

interface OrdersViewProps {
  activeOrders: ServiceOrder[];
  historyOrders: ServiceOrder[];
  storeOrders: StoreOrder[];
  onOpenTracking: (orderId: string) => void;
  onOpenInvoice: (order: ServiceOrder) => void;
  onNewRequest: () => void;
}

export function OrdersView({
  activeOrders,
  historyOrders,
  storeOrders,
  onOpenTracking,
  onOpenInvoice,
  onNewRequest,
}: OrdersViewProps) {
  const [tab, setTab] = useState<'active' | 'history'>('active');
  const displayed = tab === 'active' ? activeOrders : historyOrders;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 sm:pt-6 pb-28 space-y-6 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-[#241016]">الطلبات</h1>
          <p className="text-xs sm:text-sm text-[#6E565D]">
            تابع طلباتك الجارية وراجع الفواتير وشهادات الضمان
          </p>
        </div>
        <button
          type="button"
          onClick={onNewRequest}
          className="h-10 px-4 rounded-xl bg-[#800020] hover:bg-[#6B0E23] text-white font-display font-bold text-xs sm:text-sm inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>طلب جديد</span>
        </button>
      </div>

      {/* Tabs: Active / History */}
      <div
        role="tablist"
        className="grid grid-cols-2 gap-1.5 p-1.5 bg-white border border-[#EFE3E6] rounded-2xl"
      >
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'active'}
          onClick={() => setTab('active')}
          className={`h-11 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer tabular-nums ${
            tab === 'active'
              ? 'bg-[#800020] text-white shadow-sm'
              : 'text-[#6E565D] hover:text-[#241016]'
          }`}
        >
          الطلبات النشطة / الجارية ({activeOrders.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'history'}
          onClick={() => setTab('history')}
          className={`h-11 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer tabular-nums ${
            tab === 'history'
              ? 'bg-[#800020] text-white shadow-sm'
              : 'text-[#6E565D] hover:text-[#241016]'
          }`}
        >
          الطلبات السابقة ({historyOrders.length})
        </button>
      </div>

      {/* Orders List */}
      {displayed.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#EFE3E6] py-14 px-6 text-center space-y-3">
          <p className="font-display text-base font-extrabold text-[#241016]">
            {tab === 'active' ? 'لا توجد طلبات نشطة حالياً' : 'لا توجد طلبات سابقة بعد'}
          </p>
          <p className="text-sm text-[#6E565D] max-w-sm mx-auto">
            {tab === 'active'
              ? 'اطلب خدمة صيانة الآن وسيصل إليك عرض فني معتمد خلال دقائق.'
              : 'ستظهر هنا الطلبات المكتملة مع فواتيرها وشهادات الضمان.'}
          </p>
          {tab === 'active' && (
            <button
              type="button"
              onClick={onNewRequest}
              className="mt-2 h-11 px-6 rounded-xl bg-[#800020] text-white font-display font-bold text-sm cursor-pointer"
            >
              اطلب صيانة الآن
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {displayed.map((order) => {
            const Icon = SERVICE_ICONS[order.serviceId];
            return (
              <div
                key={order.id}
                className="bg-white rounded-2xl border border-[#EFE3E6] p-5 space-y-4 hover:border-[#800020]/30 transition-colors"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3.5 min-w-0">
                    <span className="h-12 w-12 rounded-xl bg-gradient-to-br from-[#800020] to-[#4A0714] text-white flex items-center justify-center shrink-0">
                      <Icon className="h-5 w-5" />
                    </span>
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center flex-wrap gap-2 text-xs text-[#6E565D] tabular-nums">
                        <span className="font-bold text-[#800020]">{order.orderNumber}</span>
                        <span>·</span>
                        <span>{ORDER_STATUS_LABELS[order.status]}</span>
                        {order.businessLocationName && (
                          <>
                            <span>·</span>
                            <span className="text-[#4A0714] font-semibold">
                              {order.businessLocationName}
                            </span>
                          </>
                        )}
                      </div>
                      <h2 className="font-display text-base font-extrabold text-[#241016] truncate">
                        {order.serviceNameAr} — {order.issueType}
                      </h2>
                      <p className="text-xs text-[#6E565D]">
                        الفني:{' '}
                        <strong className="text-[#241016]">
                          {order.acceptedOffer?.technicianName || 'بانتظار اختيار العرض'}
                        </strong>
                      </p>
                    </div>
                  </div>

                  <div className="text-left shrink-0 tabular-nums">
                    <p className="font-display text-lg font-extrabold text-[#4A0714]">
                      {formatSar(order.totalWithVat)}
                    </p>
                    <p className="text-[11px] text-[#6E565D]">شامل الضريبة</p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#6E565D]">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-[#800020]" />
                    <span>{order.locationLabel}</span>
                  </span>
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    <Calendar className="h-3.5 w-3.5 text-[#800020]" />
                    <span>{order.createdAt}</span>
                  </span>
                  {order.rated && (
                    <span className="inline-flex items-center gap-1 text-amber-600 font-bold tabular-nums">
                      <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                      <span>{order.rated}.0</span>
                    </span>
                  )}
                </div>

                <div className="pt-3 border-t border-[#EFE3E6] flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => onOpenTracking(order.id)}
                    className="h-10 px-4 rounded-xl bg-[#800020] hover:bg-[#6B0E23] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <span>
                      {order.status === 'matching'
                        ? 'عرض العروض'
                        : order.status === 'completed'
                          ? 'عرض التفاصيل'
                          : 'تتبع الطلب'}
                    </span>
                    <ArrowLeft className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenInvoice(order)}
                    className="h-10 px-4 rounded-xl bg-[#F5E6E8] hover:bg-[#EAD3D7] text-[#4A0714] text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <FileText className="h-3.5 w-3.5 text-[#800020]" />
                    <span>تفاصيل الفاتورة / الضمان</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Store Material Orders if any */}
      {storeOrders.length > 0 && (
        <section className="space-y-3 pt-2">
          <h2 className="font-display text-lg font-extrabold text-[#1A365D] flex items-center gap-2">
            <Package className="h-5 w-5" />
            <span>طلبات المحلات والمعارض ({storeOrders.length})</span>
          </h2>
          <div className="space-y-3">
            {storeOrders.map((so) => (
              <div
                key={so.id}
                className="bg-white rounded-2xl border border-[#EFE3E6] p-4 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="space-y-0.5">
                  <p className="text-xs font-bold text-[#1A365D] tabular-nums">
                    {so.orderNumber} · {so.status}
                  </p>
                  <p className="text-sm font-bold text-[#241016]">
                    {so.items.map((i) => `${i.nameAr} (×${i.quantity})`).join('، ')}
                  </p>
                </div>
                <span className="font-display text-base font-extrabold text-[#1A365D] tabular-nums">
                  {formatSar(so.total)}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
