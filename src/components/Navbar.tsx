import { useState } from 'react';
import { Bell, LogOut, Menu, X } from 'lucide-react';
import type { UserProfile } from '../lib/types.ts';
import type { CustomerSection, TechnicianSection } from './MobileBottomNav.tsx';
import { Button } from './ui/DesignSystem.tsx';

export type AppView =
  | 'home'
  | 'login'
  | 'register-customer'
  | 'register-technician'
  | 'new-request'
  | 'dashboard'
  | 'request-detail';

interface NavbarProps {
  user: UserProfile | null;
  activeView: AppView;
  customerSection: CustomerSection;
  technicianSection: TechnicianSection;
  unreadNotifications: number;
  onNavigate: (view: AppView, sectionId?: string) => void;
  onSelectCustomerSection: (section: CustomerSection) => void;
  onSelectTechnicianSection: (section: TechnicianSection) => void;
  onOpenNotifications: () => void;
  onLogout: () => void;
}

export function Navbar({
  user,
  activeView,
  customerSection,
  technicianSection,
  unreadNotifications,
  onNavigate,
  onSelectCustomerSection,
  onSelectTechnicianSection,
  onOpenNotifications,
  onLogout,
}: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const go = (view: AppView, sectionId?: string) => {
    setMobileOpen(false);
    onNavigate(view, sectionId);
  };

  const navLinkClass = (active: boolean) =>
    `hover:text-[#142B45] transition-colors whitespace-nowrap shrink-0 cursor-pointer py-1 ${
      active ? 'text-[#142B45] font-bold' : 'text-[#697586] font-medium'
    }`;

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-[#E5E9EF]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-14 md:h-16 flex items-center justify-between gap-6">
        {/* Zone 1: Single clean wordmark */}
        <button
          type="button"
          onClick={() => {
            if (user?.role === 'customer') onSelectCustomerSection('home');
            else if (user?.role === 'technician') onSelectTechnicianSection('home');
            else go('home');
          }}
          className="font-display text-xl font-extrabold tracking-tight text-[#142B45] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769AA]/40 rounded-md"
        >
          صيانتي
        </button>

        {/* Zone 2: Clean role-based desktop nav links */}
        <nav className="hidden md:flex items-center gap-7 text-sm">
          {!user && (
            <>
              <button type="button" onClick={() => go('home', 'services')} className={navLinkClass(false)}>
                الخدمات
              </button>
              <button type="button" onClick={() => go('home', 'how-it-works')} className={navLinkClass(false)}>
                كيف تعمل
              </button>
              <button type="button" onClick={() => go('home', 'technicians')} className={navLinkClass(false)}>
                الفنيون
              </button>
              <button type="button" onClick={() => go('login')} className={navLinkClass(activeView === 'login')}>
                دخول
              </button>
            </>
          )}

          {user?.role === 'customer' && (
            <>
              <button
                type="button"
                onClick={() => onSelectCustomerSection('home')}
                className={navLinkClass(activeView === 'dashboard' && customerSection === 'home')}
              >
                الرئيسية
              </button>
              <button
                type="button"
                onClick={() => onSelectCustomerSection('requests')}
                className={navLinkClass(activeView === 'dashboard' && customerSection === 'requests')}
              >
                طلباتي
              </button>
              <button
                type="button"
                onClick={() => onSelectCustomerSection('messages')}
                className={navLinkClass(activeView === 'dashboard' && customerSection === 'messages')}
              >
                الرسائل
              </button>
              <button
                type="button"
                onClick={() => onSelectCustomerSection('account')}
                className={navLinkClass(activeView === 'dashboard' && customerSection === 'account')}
              >
                حسابي
              </button>
            </>
          )}

          {user?.role === 'technician' && (
            <>
              <button
                type="button"
                onClick={() => onSelectTechnicianSection('home')}
                className={navLinkClass(activeView === 'dashboard' && technicianSection === 'home')}
              >
                الرئيسية
              </button>
              <button
                type="button"
                onClick={() => onSelectTechnicianSection('requests')}
                className={navLinkClass(activeView === 'dashboard' && technicianSection === 'requests')}
              >
                الطلبات
              </button>
              <button
                type="button"
                onClick={() => onSelectTechnicianSection('jobs')}
                className={navLinkClass(activeView === 'dashboard' && technicianSection === 'jobs')}
              >
                أعمالي
              </button>
              <button
                type="button"
                onClick={() => onSelectTechnicianSection('messages')}
                className={navLinkClass(activeView === 'dashboard' && technicianSection === 'messages')}
              >
                الرسائل
              </button>
              <button
                type="button"
                onClick={() => onSelectTechnicianSection('account')}
                className={navLinkClass(activeView === 'dashboard' && technicianSection === 'account')}
              >
                حسابي
              </button>
            </>
          )}

          {user?.role === 'admin' && (
            <button
              type="button"
              onClick={() => go('dashboard')}
              className={navLinkClass(activeView === 'dashboard')}
            >
              لوحة الإدارة
            </button>
          )}
        </nav>

        {/* Zone 3: Single primary action + utility icons when signed in */}
        <div className="hidden md:flex items-center gap-2 shrink-0">
          {user && (
            <>
              <button
                type="button"
                onClick={onOpenNotifications}
                aria-label="الإشعارات"
                className="relative h-10 w-10 rounded-lg text-[#697586] hover:bg-[#F7F8FA] hover:text-[#142B45] flex items-center justify-center transition-colors cursor-pointer"
              >
                <Bell className="h-[18px] w-[18px]" strokeWidth={1.8} />
                {unreadNotifications > 0 && (
                  <span className="absolute top-1.5 left-1.5 min-w-[16px] h-4 px-1 rounded-full bg-[#19A7A1] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {unreadNotifications > 9 ? '9+' : unreadNotifications}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={onLogout}
                aria-label="تسجيل الخروج"
                title="تسجيل الخروج"
                className="h-10 w-10 rounded-lg text-[#697586] hover:bg-rose-50 hover:text-rose-600 flex items-center justify-center transition-colors cursor-pointer"
              >
                <LogOut className="h-4 w-4" strokeWidth={1.8} />
              </button>
            </>
          )}
          {!user || user.role === 'customer' ? (
            <Button size="md" onClick={() => go('new-request')}>
              اطلب صيانة
            </Button>
          ) : null}
        </div>

        {/* Mobile triggers */}
        <div className="flex md:hidden items-center gap-1 shrink-0">
          {user ? (
            <>
              <button
                type="button"
                onClick={onOpenNotifications}
                aria-label="الإشعارات"
                className="relative h-11 w-11 rounded-lg text-[#172B3A] hover:bg-[#F7F8FA] flex items-center justify-center cursor-pointer"
              >
                <Bell className="h-5 w-5" strokeWidth={1.8} />
                {unreadNotifications > 0 && (
                  <span className="absolute top-2 left-2 min-w-[16px] h-4 px-1 rounded-full bg-[#19A7A1] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {unreadNotifications > 9 ? '9+' : unreadNotifications}
                  </span>
                )}
              </button>
              {user.role === 'admin' && (
                <button
                  type="button"
                  onClick={onLogout}
                  aria-label="تسجيل الخروج"
                  className="h-11 w-11 rounded-lg text-rose-600 hover:bg-rose-50 flex items-center justify-center cursor-pointer"
                >
                  <LogOut className="h-5 w-5" strokeWidth={1.8} />
                </button>
              )}
            </>
          ) : (
            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label="القائمة"
              className="h-11 w-11 rounded-lg text-[#142B45] hover:bg-[#F7F8FA] flex items-center justify-center cursor-pointer"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          )}
        </div>
      </div>

      {/* Guest Mobile Menu */}
      {!user && mobileOpen && (
        <div className="md:hidden border-t border-[#E5E9EF] bg-white px-4 py-4 space-y-1">
          <button
            type="button"
            onClick={() => go('home', 'services')}
            className="block w-full text-right min-h-[44px] px-3 rounded-lg text-sm font-medium text-[#172B3A] hover:bg-[#F7F8FA]"
          >
            الخدمات
          </button>
          <button
            type="button"
            onClick={() => go('home', 'how-it-works')}
            className="block w-full text-right min-h-[44px] px-3 rounded-lg text-sm font-medium text-[#172B3A] hover:bg-[#F7F8FA]"
          >
            كيف تعمل
          </button>
          <button
            type="button"
            onClick={() => go('home', 'technicians')}
            className="block w-full text-right min-h-[44px] px-3 rounded-lg text-sm font-medium text-[#172B3A] hover:bg-[#F7F8FA]"
          >
            الفنيون
          </button>
          <div className="pt-3 mt-2 border-t border-[#E5E9EF] flex flex-col gap-2">
            <Button size="lg" className="w-full" onClick={() => go('new-request')}>
              اطلب خدمة صيانة
            </Button>
            <Button size="md" variant="secondary" className="w-full" onClick={() => go('register-technician')}>
              انضم كفني
            </Button>
            <Button size="md" variant="ghost" className="w-full" onClick={() => go('login')}>
              تسجيل الدخول برقم الجوال
            </Button>
          </div>
        </div>
      )}
    </header>
  );
}
