import {
  Building2,
  ClipboardList,
  Headphones,
  LogIn,
  LogOut,
  RotateCcw,
  Settings,
  ShieldCheck,
  Store,
  User,
  Wrench,
  X,
} from 'lucide-react';
import type { AppRole, MainTab, SessionUser } from '../../siyanati/types.ts';
import { PWAInstallButton } from './PWAInstallButton.tsx';

interface MenuDrawerProps {
  open: boolean;
  role: AppRole;
  currentUser?: SessionUser | null;
  pendingTechsCount?: number;
  onClose: () => void;
  onToggleRole: (next: AppRole) => void;
  onNavigateTab: (tab: MainTab) => void;
  onOpenAuth?: (mode?: 'login' | 'signup', authRole?: 'client' | 'technician') => void;
  onLogout?: () => void;
  onResetDemo: () => void;
  onToast: (msg: string) => void;
}

export function MenuDrawer({
  open,
  role,
  currentUser = null,
  pendingTechsCount = 0,
  onClose,
  onToggleRole,
  onNavigateTab,
  onOpenAuth,
  onLogout,
  onResetDemo,
  onToast,
}: MenuDrawerProps) {
  if (!open) return null;

  const isTech = role === 'technician';
  const isAdmin = role === 'admin';

  return (
    <div
      className="fixed inset-0 z-50 bg-[#241016]/55 backdrop-blur-xs flex justify-start animate-fade-in no-print"
      onClick={onClose}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="القائمة الرئيسية"
        onClick={(e) => e.stopPropagation()}
        className="w-[86%] max-w-sm bg-white h-full flex flex-col shadow-2xl animate-slide-in-right"
      >
        {/* Profile Header */}
        <div className="bg-gradient-to-l from-[#4A0714] via-[#6B0E23] to-[#800020] text-white px-5 py-6 space-y-4">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <span className="h-12 w-12 rounded-2xl bg-white/15 flex items-center justify-center shrink-0">
                {isAdmin ? (
                  <ShieldCheck className="h-6 w-6" />
                ) : isTech ? (
                  <Wrench className="h-6 w-6" />
                ) : (
                  <User className="h-6 w-6" />
                )}
              </span>
              <div>
                <p className="font-display text-base font-extrabold text-white">
                  {isAdmin
                    ? 'مدير النظام'
                    : currentUser
                      ? currentUser.nameAr
                      : isTech
                        ? 'عبدالله التوهمي'
                        : 'زائر صيانتي'}
                </p>
                <p className="text-xs text-[#F5E6E8]/85">
                  {isAdmin
                    ? 'لوحة الإدارة · صلاحية كاملة'
                    : currentUser
                      ? `@${currentUser.username} · ${currentUser.role === 'technician' ? 'فني معتمد' : 'عميل'}`
                      : isTech
                        ? 'فني معتمد · وضع الفني'
                        : 'سجّل الدخول لحفظ حسابك وطلباتك'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق القائمة"
              className="h-9 w-9 rounded-xl bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Technician Mode Toggle */}
          <div className="rounded-2xl bg-white/12 border border-white/20 p-3.5 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-bold text-white">التبديل إلى وضع الفني</p>
              <p className="text-[11px] text-[#F5E6E8]/80">
                استقبال الطلبات وتحديث حالتها مباشرة
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={isTech}
              onClick={() => {
                const next: AppRole = isTech ? 'client' : 'technician';
                onToggleRole(next);
                onClose();
                onToast(
                  next === 'technician'
                    ? 'تم التبديل إلى لوحة الفني'
                    : 'تم العودة إلى وضع العميل',
                );
              }}
              className={`relative h-8 w-14 rounded-full transition-colors shrink-0 cursor-pointer flex items-center px-1 ${
                isTech ? 'bg-white' : 'bg-white/25'
              }`}
            >
              <span
                className={`h-6 w-6 rounded-full transition-transform ${
                  isTech ? 'bg-[#800020] translate-x-0' : 'bg-white -translate-x-6'
                }`}
              />
            </button>
          </div>
        </div>

        {/* Links */}
        <div className="flex-1 overflow-y-auto p-4 space-y-1.5">
          {/* Login / Signup or Logout */}
          {!currentUser && onOpenAuth ? (
            <div className="grid grid-cols-2 gap-2 pb-1.5">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAuth('login', isTech ? 'technician' : 'client');
                }}
                className="h-11 rounded-xl bg-[#800020] hover:bg-[#6B0E23] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <LogIn className="h-4 w-4" />
                <span>تسجيل الدخول</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAuth('signup', isTech ? 'technician' : 'client');
                }}
                className="h-11 rounded-xl bg-[#F5E6E8] hover:bg-[#EBD5DA] text-[#4A0714] border border-[#E6C7CD] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <User className="h-4 w-4" />
                <span>حساب جديد</span>
              </button>
            </div>
          ) : (
            currentUser &&
            onLogout && (
              <button
                type="button"
                onClick={() => {
                  onLogout();
                  onClose();
                  onToast('تم تسجيل الخروج بنجاح');
                }}
                className="w-full h-11 px-3.5 rounded-xl bg-[#FBF8F9] hover:bg-rose-50 border border-[#EFE3E6] text-rose-800 flex items-center justify-center gap-2 text-xs font-bold cursor-pointer mb-1.5"
              >
                <LogOut className="h-4 w-4" />
                <span>تسجيل الخروج (@{currentUser.username})</span>
              </button>
            )
          )}

          {/* Admin Dashboard Entry */}
          <button
            type="button"
            onClick={() => {
              onToggleRole('admin');
              onClose();
              onToast('تم فتح لوحة إدارة التطبيق');
            }}
            className={`w-full h-12 px-3.5 rounded-xl flex items-center justify-between gap-3 text-sm font-bold transition-colors cursor-pointer ${
              isAdmin
                ? 'bg-[#800020] text-white'
                : 'bg-[#F5E6E8]/75 hover:bg-[#F5E6E8] text-[#4A0714] border border-[#E6C7CD]'
            }`}
          >
            <span className="inline-flex items-center gap-3 min-w-0">
              <ShieldCheck
                className={`h-5 w-5 shrink-0 ${isAdmin ? 'text-white' : 'text-[#800020]'}`}
              />
              <span className="truncate">لوحة إدارة التطبيق (الأدمن)</span>
            </span>
            {pendingTechsCount > 0 && (
              <span
                className={`min-w-[22px] h-[22px] px-1.5 rounded-full text-[11px] font-extrabold tabular-nums flex items-center justify-center shrink-0 ${
                  isAdmin ? 'bg-white text-[#800020]' : 'bg-[#800020] text-white'
                }`}
              >
                {pendingTechsCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              onToggleRole('client');
              onNavigateTab('b2b');
              onClose();
            }}
            className="w-full h-12 px-3.5 rounded-xl hover:bg-[#F5E6E8]/70 flex items-center gap-3 text-sm font-bold text-[#241016] cursor-pointer"
          >
            <Building2 className="h-5 w-5 text-[#800020]" />
            <span>لوحة المنشآت (فنادق ومطاعم)</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onToggleRole('client');
              onNavigateTab('technicians');
              onClose();
            }}
            className="w-full h-12 px-3.5 rounded-xl hover:bg-[#F5E6E8]/70 flex items-center gap-3 text-sm font-bold text-[#241016] cursor-pointer"
          >
            <Wrench className="h-5 w-5 text-[#800020]" />
            <span>فني — دليل الفنيين</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onToggleRole('client');
              onNavigateTab('stores');
              onClose();
            }}
            className="w-full h-12 px-3.5 rounded-xl hover:bg-[#F5E6E8]/70 flex items-center gap-3 text-sm font-bold text-[#241016] cursor-pointer"
          >
            <Store className="h-5 w-5 text-[#1A365D]" />
            <span>المحلات والمعارض</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onToggleRole('client');
              onNavigateTab('orders');
              onClose();
            }}
            className="w-full h-12 px-3.5 rounded-xl hover:bg-[#F5E6E8]/70 flex items-center gap-3 text-sm font-bold text-[#241016] cursor-pointer"
          >
            <ClipboardList className="h-5 w-5 text-[#800020]" />
            <span>سجل الطلبات والفواتير</span>
          </button>

          <div className="my-3 border-t border-[#EFE3E6]" />

          <PWAInstallButton variant="menu" onToast={onToast} />

          <button
            type="button"
            onClick={() => {
              onClose();
              onToast('فريق الدعم الفني متاح 24/7 على الرقم +967 770 004 422');
            }}
            className="w-full h-12 px-3.5 rounded-xl hover:bg-[#F5E6E8]/70 flex items-center gap-3 text-sm font-bold text-[#241016] cursor-pointer"
          >
            <Headphones className="h-5 w-5 text-[#6E565D]" />
            <span>الدعم والمساعدة</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              onToast('الإعدادات: اللغة العربية (RTL) · اليمن (ر.ي) · ضريبة المبيعات 5%');
            }}
            className="w-full h-12 px-3.5 rounded-xl hover:bg-[#F5E6E8]/70 flex items-center gap-3 text-sm font-bold text-[#241016] cursor-pointer"
          >
            <Settings className="h-5 w-5 text-[#6E565D]" />
            <span>الإعدادات</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onResetDemo();
              onClose();
              onToast('تمت إعادة ضبط البيانات التجريبية بنجاح');
            }}
            className="w-full h-12 px-3.5 rounded-xl hover:bg-rose-50 flex items-center gap-3 text-sm font-bold text-rose-700 cursor-pointer"
          >
            <RotateCcw className="h-5 w-5" />
            <span>إعادة ضبط بيانات العرض</span>
          </button>
        </div>

        <div className="p-4 border-t border-[#EFE3E6] text-center text-xs text-[#6E565D]">
          صيانتي | منصة الصيانة الفورية © 2026
        </div>
      </aside>
    </div>
  );
}
