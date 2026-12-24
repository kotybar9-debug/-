import { Bell, CheckCheck, X } from 'lucide-react';
import type { AppNotification } from '../../siyanati/types.ts';

interface NotificationsDrawerProps {
  open: boolean;
  notifications: AppNotification[];
  onClose: () => void;
  onMarkAllRead: () => void;
  onSelectNotification: (notif: AppNotification) => void;
}

export function NotificationsDrawer({
  open,
  notifications,
  onClose,
  onMarkAllRead,
  onSelectNotification,
}: NotificationsDrawerProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#241016]/55 backdrop-blur-xs flex justify-end animate-fade-in no-print"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="الإشعارات"
        onClick={(e) => e.stopPropagation()}
        className="w-[90%] max-w-sm bg-white h-full flex flex-col shadow-2xl animate-slide-in-right"
      >
        <div className="px-5 py-4 border-b border-[#EFE3E6] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Bell className="h-5 w-5 text-[#800020]" />
            <h2 className="font-display text-base font-extrabold text-[#241016]">الإشعارات</h2>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onMarkAllRead}
              className="text-xs font-bold text-[#800020] hover:underline inline-flex items-center gap-1 px-2 py-1 cursor-pointer"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              <span>قراءة الكل</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق"
              className="h-9 w-9 rounded-lg text-[#6E565D] hover:bg-[#F5E6E8] flex items-center justify-center cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-[#EFE3E6]">
          {notifications.length === 0 ? (
            <p className="py-12 px-6 text-center text-sm text-[#6E565D]">
              لا توجد إشعارات حالياً.
            </p>
          ) : (
            notifications.map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => onSelectNotification(n)}
                className={`w-full text-right p-4 transition-colors cursor-pointer ${
                  n.read ? 'bg-white hover:bg-[#FBF8F9]' : 'bg-[#F5E6E8]/45 hover:bg-[#F5E6E8]/70'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-bold text-[#241016]">{n.title}</p>
                  {!n.read && (
                    <span className="h-2 w-2 rounded-full bg-[#800020] shrink-0" aria-hidden="true" />
                  )}
                </div>
                <p className="text-xs text-[#6E565D] mt-1 leading-relaxed">{n.body}</p>
                <p className="text-[11px] text-[#8A7279] mt-1.5">{n.timeAgo}</p>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
