import { Bell, CheckCheck, X } from 'lucide-react';
import { formatDateTimeAr, type NotificationItem } from '../lib/types.ts';
import { EmptyState } from './ui/DesignSystem.tsx';

interface NotificationsPanelProps {
  open: boolean;
  notifications: NotificationItem[];
  onClose: () => void;
  onMarkAllRead: () => void;
  onSelectNotification: (notif: NotificationItem) => void;
}

export function NotificationsPanel({
  open,
  notifications,
  onClose,
  onMarkAllRead,
  onSelectNotification,
}: NotificationsPanelProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#142B45]/35 backdrop-blur-[2px] flex justify-end"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm bg-white h-full border-r border-[#E6EAEF] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 h-16 border-b border-[#E6EAEF] flex items-center justify-between shrink-0">
          <h3 className="font-display text-base font-bold text-[#142B45]">الإشعارات</h3>
          <div className="flex items-center gap-1">
            {notifications.some((n) => !n.isRead) && (
              <button
                type="button"
                onClick={onMarkAllRead}
                className="text-xs font-semibold text-[#1769AA] hover:text-[#142B45] px-2.5 py-1.5 rounded-lg hover:bg-[#F7F8FA] flex items-center gap-1 cursor-pointer transition-colors"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                قراءة الكل
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق"
              className="h-9 w-9 rounded-lg text-[#697586] hover:bg-[#F7F8FA] flex items-center justify-center cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-[#E6EAEF]">
          {notifications.length === 0 ? (
            <EmptyState
              icon={<Bell className="h-7 w-7" strokeWidth={1.5} />}
              title="لا توجد إشعارات"
              description="ستظهر هنا العروض الجديدة وتحديثات الطلبات والرسائل."
            />
          ) : (
            notifications.map((notif) => (
              <button
                key={notif.id}
                type="button"
                onClick={() => onSelectNotification(notif)}
                className={`w-full text-right px-5 py-4 transition-colors hover:bg-[#F7F8FA] cursor-pointer ${
                  !notif.isRead ? 'bg-[#1769AA]/[0.03]' : ''
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2 min-w-0">
                    {!notif.isRead && (
                      <span className="h-1.5 w-1.5 rounded-full bg-[#19A7A1] shrink-0" />
                    )}
                    <p
                      className={`text-sm truncate ${
                        !notif.isRead ? 'font-bold text-[#142B45]' : 'font-medium text-[#172B3A]'
                      }`}
                    >
                      {notif.title}
                    </p>
                  </div>
                  <span className="text-[11px] text-[#94A0B2] shrink-0 tabular-nums">
                    {formatDateTimeAr(notif.createdAt)}
                  </span>
                </div>
                <p className="mt-1 text-xs text-[#697586] leading-relaxed pr-3.5">{notif.body}</p>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
