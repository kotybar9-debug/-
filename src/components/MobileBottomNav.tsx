import {
  Bell,
  Briefcase,
  ClipboardList,
  Home,
  MessageSquare,
  User,
} from 'lucide-react';
import type { UserRole } from '../lib/types.ts';

export type CustomerSection = 'home' | 'requests' | 'messages' | 'account';
export type TechnicianSection = 'home' | 'requests' | 'jobs' | 'messages' | 'account';

interface MobileBottomNavProps {
  role: UserRole;
  activeSection: string;
  unreadNotifications: number;
  onSelectCustomerSection: (section: CustomerSection) => void;
  onSelectTechnicianSection: (section: TechnicianSection) => void;
  onOpenNotifications: () => void;
}

export function MobileBottomNav({
  role,
  activeSection,
  unreadNotifications,
  onSelectCustomerSection,
  onSelectTechnicianSection,
  onOpenNotifications,
}: MobileBottomNavProps) {
  if (role === 'admin') return null;

  const isCustomer = role === 'customer';

  const items = isCustomer
    ? [
        { key: 'home', label: 'الرئيسية', icon: Home, onClick: () => onSelectCustomerSection('home') },
        { key: 'requests', label: 'طلباتي', icon: ClipboardList, onClick: () => onSelectCustomerSection('requests') },
        { key: 'messages', label: 'الرسائل', icon: MessageSquare, onClick: () => onSelectCustomerSection('messages') },
        { key: 'notifications', label: 'الإشعارات', icon: Bell, badge: unreadNotifications, onClick: onOpenNotifications },
        { key: 'account', label: 'حسابي', icon: User, onClick: () => onSelectCustomerSection('account') },
      ]
    : [
        { key: 'home', label: 'الرئيسية', icon: Home, onClick: () => onSelectTechnicianSection('home') },
        { key: 'requests', label: 'الطلبات', icon: ClipboardList, onClick: () => onSelectTechnicianSection('requests') },
        { key: 'jobs', label: 'أعمالي', icon: Briefcase, onClick: () => onSelectTechnicianSection('jobs') },
        { key: 'messages', label: 'الرسائل', icon: MessageSquare, onClick: () => onSelectTechnicianSection('messages') },
        { key: 'account', label: 'حسابي', icon: User, onClick: () => onSelectTechnicianSection('account') },
      ];

  return (
    <nav
      aria-label="التنقل الرئيسي للجوال"
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#E5E9EF] pb-[env(safe-area-inset-bottom)]"
    >
      <div className="grid grid-cols-5 h-16">
        {items.map((item) => {
          const Icon = item.icon;
          const active = activeSection === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={item.onClick}
              className={`relative min-h-[48px] flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                active ? 'text-[#1769AA]' : 'text-[#697586] hover:text-[#142B45]'
              }`}
            >
              <div className="relative">
                <Icon className="h-[21px] w-[21px]" strokeWidth={active ? 2.2 : 1.75} />
                {item.badge !== undefined && item.badge > 0 && (
                  <span className="absolute -top-1.5 -left-2 min-w-[16px] h-4 px-1 rounded-full bg-[#19A7A1] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {item.badge > 9 ? '9+' : item.badge}
                  </span>
                )}
              </div>
              <span className={`text-[10px] leading-none whitespace-nowrap ${active ? 'font-bold' : 'font-medium'}`}>
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
