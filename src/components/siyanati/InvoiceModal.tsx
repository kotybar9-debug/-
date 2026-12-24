import { CheckCircle2, Printer, ShieldCheck, X } from 'lucide-react';
import { TAX_LABEL, formatSar, type ServiceOrder } from '../../siyanati/types.ts';

interface InvoiceModalProps {
  order: ServiceOrder | null;
  onClose: () => void;
}

export function InvoiceModal({ order, onClose }: InvoiceModalProps) {
  if (!order) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#241016]/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-in"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-3xl max-h-[92vh] flex flex-col overflow-hidden shadow-2xl animate-slide-up"
      >
        <div className="bg-gradient-to-l from-[#4A0714] to-[#800020] text-white px-6 py-5 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs text-[#F5E6E8]/85">فاتورة ضريبية وشهادة ضمان</p>
            <h2 className="font-display text-lg font-extrabold text-white tabular-nums">
              {order.invoiceNumber}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق الفاتورة"
            className="h-9 w-9 rounded-xl bg-white/15 hover:bg-white/25 flex items-center justify-center text-white cursor-pointer no-print"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Merchant & Order Meta */}
          <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#EFE3E6] text-xs">
            <div className="space-y-1">
              <p className="font-display text-sm font-extrabold text-[#4A0714]">
                منصة صيانتي للخدمات
              </p>
              <p className="text-[#6E565D]">صنعاء، الجمهورية اليمنية · رقم ضريبي: 1004598217</p>
              <p className="text-[#6E565D]">
                العميل:{' '}
                <strong className="text-[#241016]">
                  {order.businessLocationName || 'عميل فردي / منزلي'}
                </strong>
              </p>
            </div>
            <div className="text-left space-y-1 tabular-nums text-[#6E565D]">
              <p>
                رقم الطلب: <strong className="text-[#241016]">{order.orderNumber}</strong>
              </p>
              <p>{order.createdAt}</p>
              <p>{order.locationLabel}</p>
            </div>
          </div>

          {/* Line Items */}
          <div className="space-y-3 text-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-bold text-[#241016]">
                  {order.serviceNameAr} — {order.issueType}
                </p>
                <p className="text-xs text-[#6E565D]">
                  الفني: {order.acceptedOffer?.technicianName || 'فني معتمد'}
                </p>
              </div>
              <span className="font-bold text-[#241016] tabular-nums">{formatSar(order.cost)}</span>
            </div>

            <div className="pt-3 border-t border-[#EFE3E6] space-y-2 text-xs sm:text-sm tabular-nums">
              <div className="flex justify-between text-[#6E565D]">
                <span>المجموع الفرعي</span>
                <span>{formatSar(order.cost)}</span>
              </div>
              <div className="flex justify-between text-[#6E565D]">
                <span>{TAX_LABEL}</span>
                <span>{formatSar(order.vatAmount)}</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-[#EFE3E6] font-display text-base font-extrabold text-[#4A0714]">
                <span>الإجمالي المستحق</span>
                <span>{formatSar(order.totalWithVat)}</span>
              </div>
            </div>
          </div>

          {/* Warranty Certificate */}
          <div className="rounded-2xl bg-[#F5E6E8]/75 border border-[#E6C7CD] p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-sm font-extrabold text-[#4A0714]">
                <ShieldCheck className="h-5 w-5 text-[#800020]" />
                <span>شهادة الضمان المعتمدة</span>
              </span>
              <span className="inline-flex items-center gap-1 text-xs font-bold text-[#6B0E23]">
                <CheckCircle2 className="h-3.5 w-3.5" />
                سارية
              </span>
            </div>
            <p className="text-xs text-[#6B0E23]/90 leading-relaxed tabular-nums">
              رمز الضمان: <strong>{order.warrantyCode}</strong> · مدة التغطية:{' '}
              <strong>{order.warrantyDays} يوماً</strong> ضد عيوب التنفيذ وأعمال الصيانة المنفذة.
            </p>
          </div>

          <button
            type="button"
            onClick={() => window.print()}
            className="w-full h-11 rounded-xl bg-[#800020] hover:bg-[#6B0E23] text-white font-display font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer no-print"
          >
            <Printer className="h-4 w-4" />
            <span>طباعة / حفظ الفاتورة (PDF)</span>
          </button>
        </div>
      </div>
    </div>
  );
}
