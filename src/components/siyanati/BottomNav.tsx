import { ClipboardList, Home, Menu } from 'lucide-react';
import type { MainTab } from '../../siyanati/types.ts';

interface BottomNavProps {
  activeTab: MainTab;
  menuOpen: boolean;
  activeOrdersCount: number;
  onSelectHome: () => void;
  onSelectOrders: () => void;
  onOpenMenu: () => void;
}

export function BottomNav({
  activeTab,
  menuOpen,
  activeOrdersCount,
  onSelectHome,
  onSelectOrders,
  onOpenMenu,
}: BottomNavProps) {
  const isHome = !menuOpen && activeTab !== 'orders';
  const isOrders = !menuOpen && activeTab === 'orders';

  return (
    <nav
      aria-label="التنقل السفلي"
      className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#EFE3E6] shadow-[0_-6px_24px_rgba(74,7,20,0.06)] pb-[env(safe-area-inset-bottom)] no-print"
    >
      <div className="max-w-lg mx-auto grid grid-cols-3 h-16 px-2">
        {/* الرئيسية */}
        <button
          type="button"
          onClick={onSelectHome}
          className={`relative min-h-[48px] flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
            isHome ? 'text-[#800020]' : 'text-[#6E565D] hover:text-[#4A0714]'
          }`}
        >
          {isHome && (
            <span
              className="absolute top-0 w-10 h-1 rounded-b-full bg-[#800020]"
              aria-hidden="true"
            />
          )}
          <div className="relative">
            <Home className="h-[22px] w-[22px]" strokeWidth={isHome ? 2.4 : 1.8} />
            {isHome && (
              <span
                className="absolute -top-0.5 -left-1 h-2 w-2 rounded-full bg-[#800020] ring-2 ring-white"
                aria-hidden="true"
              />
            )}
          </div>
          <span className={`text-[11px] leading-none ${isHome ? 'font-extrabold' : 'font-medium'}`}>
            الرئيسية
          </span>
        </button>

        {/* الطلبات */}
        <button
          type="button"
          onClick={onSelectOrders}
          className={`relative min-h-[48px] flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
            isOrders ? 'text-[#800020]' : 'text-[#6E565D] hover:text-[#4A0714]'
          }`}
        >
          {isOrders && (
            <span
              className="absolute top-0 w-10 h-1 rounded-b-full bg-[#800020]"
              aria-hidden="true"
            />
          )}
          <div className="relative">
            <ClipboardList className="h-[22px] w-[22px]" strokeWidth={isOrders ? 2.4 : 1.8} />
            {activeOrdersCount > 0 && (
              <span className="absolute -top-1.5 -left-2.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#800020] text-white text-[10px] font-bold flex items-center justify-center tabular-nums ring-2 ring-white">
                {activeOrdersCount > 9 ? '9+' : activeOrdersCount}
              </span>
            )}
          </div>
          <span className={`text-[11px] leading-none ${isOrders ? 'font-extrabold' : 'font-medium'}`}>
            الطلبات
          </span>
        </button>

        {/* القائمة */}
        <button
          type="button"
          onClick={onOpenMenu}
          className={`relative min-h-[48px] flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
            menuOpen ? 'text-[#800020]' : 'text-[#6E565D] hover:text-[#4A0714]'
          }`}
        >
          {menuOpen && (
            <span
              className="absolute top-0 w-10 h-1 rounded-b-full bg-[#800020]"
              aria-hidden="true"
            />
          )}
          <Menu className="h-[22px] w-[22px]" strokeWidth={menuOpen ? 2.4 : 1.8} />
          <span className={`text-[11px] leading-none ${menuOpen ? 'font-extrabold' : 'font-medium'}`}>
            القائمة
          </span>
        </button>
      </div>
    </nav>
  );
}
