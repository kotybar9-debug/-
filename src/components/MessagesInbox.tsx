import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, MessageSquare } from 'lucide-react';
import {
  CATEGORY_LABELS,
  formatDateTimeAr,
  type ConversationSummary,
} from '../lib/types.ts';
import { apiFetch } from '../lib/api.ts';
import { Avatar } from './Avatar.tsx';
import { EmptyState, SkeletonList, StatusIndicator, Surface } from './ui/DesignSystem.tsx';

interface MessagesInboxProps {
  onOpenRequest: (requestId: number) => void;
}

export function MessagesInbox({ onOpenRequest }: MessagesInboxProps) {
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadInbox = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch('/api/conversations');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'تعذر تحميل الرسائل.');
      setConversations(data.conversations || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تحميل المحادثات.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadInbox();
  }, [loadInbox]);

  return (
    <Surface className="overflow-hidden">
      <div className="px-5 py-4 border-b border-[#E5E9EF] flex items-center justify-between gap-2">
        <h2 className="font-display text-base font-bold text-[#142B45]">الرسائل والمحادثات</h2>
        <span className="text-xs text-[#697586] tabular-nums">
          {conversations.length} محادثة
        </span>
      </div>

      {error && (
        <div className="p-4 text-sm text-rose-700 bg-rose-50/70 border-b border-rose-200/80">
          {error}
        </div>
      )}

      {loading ? (
        <SkeletonList rows={3} />
      ) : conversations.length === 0 ? (
        <EmptyState
          icon={<MessageSquare className="h-7 w-7" strokeWidth={1.5} />}
          title="لا توجد محادثات بعد"
          description="تُفتح المحادثة المباشرة تلقائياً فور اختيار الفني لطلب الصيانة."
        />
      ) : (
        <div className="divide-y divide-[#E5E9EF]">
          {conversations.map((conv) => (
            <button
              key={conv.id}
              type="button"
              onClick={() => onOpenRequest(conv.requestId)}
              className="w-full text-right px-5 py-4 hover:bg-[#F7F8FA] transition-colors flex items-center justify-between gap-3 cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <Avatar src={conv.otherPartyAvatar} name={conv.otherPartyName} size="md" />
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-display text-sm font-bold text-[#142B45] truncate">
                      {conv.otherPartyName}
                    </p>
                    {conv.lastMessageAt && (
                      <span className="text-[11px] text-[#697586] tabular-nums shrink-0">
                        {formatDateTimeAr(conv.lastMessageAt)}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#697586] truncate">
                    {conv.lastMessageBody || 'ابدأ المحادثة للتنسيق حول الموعد'}
                  </p>
                  <div className="flex items-center gap-2 text-[11px] text-[#697586]">
                    <span className="font-mono font-semibold text-[#142B45] tabular-nums">
                      {conv.requestNumber}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{CATEGORY_LABELS[conv.categorySlug]}</span>
                    <span aria-hidden="true">·</span>
                    <StatusIndicator status={conv.requestStatus} />
                  </div>
                </div>
              </div>
              <ArrowLeft className="h-4 w-4 text-[#94A0B2] shrink-0" />
            </button>
          ))}
        </div>
      )}
    </Surface>
  );
}
