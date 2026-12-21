import type { ReactNode, ButtonHTMLAttributes } from 'react';
import { AlertCircle, CheckCircle2, Info, Loader2 } from 'lucide-react';
import { STATUS_LABELS, type RequestStatus } from '../../lib/types.ts';

type ButtonVariant = 'primary' | 'navy' | 'teal' | 'secondary' | 'ghost' | 'danger';
type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  children: ReactNode;
}

const BTN_VARIANTS: Record<ButtonVariant, string> = {
  primary:
    'bg-[#1769AA] text-white hover:bg-[#14588F] border border-transparent focus-visible:ring-[#1769AA]/40',
  navy:
    'bg-[#142B45] text-white hover:bg-[#0F2136] border border-transparent focus-visible:ring-[#142B45]/40',
  teal:
    'bg-[#19A7A1] text-white hover:bg-[#148E89] border border-transparent focus-visible:ring-[#19A7A1]/40',
  secondary:
    'bg-white text-[#172B3A] border border-[#DCE2EA] hover:border-[#B9C4D2] hover:bg-[#F7F8FA] focus-visible:ring-[#1769AA]/30',
  ghost:
    'bg-transparent text-[#697586] border border-transparent hover:text-[#142B45] hover:bg-[#EFF2F6] focus-visible:ring-[#1769AA]/25',
  danger:
    'bg-white text-rose-700 border border-rose-200 hover:bg-rose-50 focus-visible:ring-rose-300',
};

const BTN_SIZES: Record<ButtonSize, string> = {
  sm: 'h-9 px-3.5 text-xs gap-1.5 rounded-lg',
  md: 'h-10 px-4.5 text-sm gap-2 rounded-lg',
  lg: 'h-12 px-6 text-sm sm:text-base gap-2 rounded-xl',
};

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled,
  className = '',
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center font-semibold whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 disabled:opacity-55 disabled:cursor-not-allowed ${BTN_VARIANTS[variant]} ${BTN_SIZES[size]} ${className}`}
      {...rest}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin shrink-0" />}
      {children}
    </button>
  );
}

interface AlertBannerProps {
  tone: 'error' | 'success' | 'warning' | 'info';
  title?: string;
  children: ReactNode;
  className?: string;
}

const ALERT_TONES = {
  error: 'bg-rose-50/80 border-rose-200/80 text-rose-800',
  success: 'bg-[#19A7A1]/[0.08] border-[#19A7A1]/25 text-[#0F5F5C]',
  warning: 'bg-amber-50/80 border-amber-200/80 text-amber-900',
  info: 'bg-[#1769AA]/[0.06] border-[#1769AA]/20 text-[#142B45]',
};

export function AlertBanner({ tone, title, children, className = '' }: AlertBannerProps) {
  const Icon =
    tone === 'success' ? CheckCircle2 : tone === 'info' ? Info : AlertCircle;
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={`flex items-start gap-2.5 px-4 py-3 rounded-xl border text-sm ${ALERT_TONES[tone]} ${className}`}
    >
      <Icon className="h-4 w-4 mt-0.5 shrink-0 opacity-85" strokeWidth={2} />
      <div className="space-y-0.5 flex-1 min-w-0">
        {title && <p className="font-bold">{title}</p>}
        <div className="leading-relaxed text-[13px]">{children}</div>
      </div>
    </div>
  );
}

export function StatusIndicator({ status }: { status: RequestStatus }) {
  const dotColor: Record<RequestStatus, string> = {
    pending: 'bg-slate-400',
    receiving_offers: 'bg-[#1769AA]',
    assigned: 'bg-[#142B45]',
    in_progress: 'bg-amber-500',
    completed: 'bg-[#19A7A1]',
    cancelled: 'bg-rose-500',
  };
  const textColor: Record<RequestStatus, string> = {
    pending: 'text-[#697586]',
    receiving_offers: 'text-[#1769AA]',
    assigned: 'text-[#142B45]',
    in_progress: 'text-amber-700',
    completed: 'text-[#0F6E6A]',
    cancelled: 'text-rose-700',
  };
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap ${textColor[status]}`}>
      <span className={`h-1.5 w-1.5 rounded-full shrink-0 ${dotColor[status]}`} aria-hidden="true" />
      {STATUS_LABELS[status]}
    </span>
  );
}

interface MetricCellProps {
  label: string;
  value: string | number;
  hint?: string;
}

export function MetricCell({ label, value, hint }: MetricCellProps) {
  return (
    <div className="px-5 py-4 sm:px-6 sm:py-5">
      <p className="text-xs font-medium text-[#697586]">{label}</p>
      <p className="mt-1.5 font-display text-2xl sm:text-[28px] font-bold text-[#142B45] tabular-nums leading-none">
        {value}
      </p>
      {hint && <p className="mt-1.5 text-[11px] text-[#697586]">{hint}</p>}
    </div>
  );
}

interface SegmentedTabItem<T extends string> {
  key: T;
  label: string;
  count?: number;
}

interface SegmentedTabsProps<T extends string> {
  items: Array<SegmentedTabItem<T>>;
  activeKey: T;
  onChange: (key: T) => void;
  className?: string;
}

export function SegmentedTabs<T extends string>({
  items,
  activeKey,
  onChange,
  className = '',
}: SegmentedTabsProps<T>) {
  return (
    <div
      role="tablist"
      className={`flex items-center gap-1 overflow-x-auto border-b border-[#E6EAEF] px-2 sm:px-4 ${className}`}
    >
      {items.map((item) => {
        const active = item.key === activeKey;
        return (
          <button
            key={item.key}
            role="tab"
            type="button"
            aria-selected={active}
            onClick={() => onChange(item.key)}
            className={`relative px-3.5 py-3.5 text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              active ? 'text-[#142B45]' : 'text-[#697586] hover:text-[#172B3A]'
            }`}
          >
            <span>{item.label}</span>
            {item.count !== undefined && (
              <span className={`mr-1.5 tabular-nums text-[11px] ${active ? 'text-[#1769AA]' : 'text-[#94A0B2]'}`}>
                {item.count}
              </span>
            )}
            {active && (
              <span
                aria-hidden="true"
                className="absolute bottom-0 right-3 left-3 h-[2px] bg-[#142B45] rounded-full"
              />
            )}
          </button>
        );
      })}
    </div>
  );
}

interface EmptyStateProps {
  icon?: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}

export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="px-6 py-14 text-center flex flex-col items-center gap-2.5">
      {icon && <div className="text-[#94A0B2] mb-1">{icon}</div>}
      <h3 className="font-display text-base font-bold text-[#142B45]">{title}</h3>
      <p className="text-sm text-[#697586] max-w-md leading-relaxed">{description}</p>
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}

export function Surface({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`bg-white rounded-2xl border border-[#E6EAEF] ${className}`}>
      {children}
    </div>
  );
}

export function InputClassName(extra = ''): string {
  return `w-full px-3.5 py-2.5 rounded-lg border border-[#DCE2EA] bg-white text-sm text-[#172B3A] placeholder:text-[#94A0B2] transition-colors focus:outline-none focus:border-[#1769AA] focus:ring-2 focus:ring-[#1769AA]/15 ${extra}`;
}

export function SkeletonList({ rows = 3 }: { rows?: number }) {
  return (
    <div className="divide-y divide-[#E6EAEF]">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="p-5 sm:px-6 animate-pulse flex items-center justify-between gap-4">
          <div className="space-y-2 flex-1">
            <div className="h-3 w-40 bg-slate-200/80 rounded" />
            <div className="h-4 w-64 max-w-full bg-slate-200 rounded" />
            <div className="h-3 w-32 bg-slate-100 rounded" />
          </div>
          <div className="h-4 w-20 bg-slate-100 rounded" />
        </div>
      ))}
    </div>
  );
}
