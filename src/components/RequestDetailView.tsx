import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BadgeCheck,
  Calendar,
  Check,
  Columns3,
  Flag,
  LayoutList,
  Loader2,
  MapPin,
  MessageSquare,
  Phone,
  Send,
  Star,
  X,
} from 'lucide-react';
import {
  CATEGORY_LABELS,
  ESTIMATED_TIME_OPTIONS,
  STATUS_LABELS,
  formatDateAr,
  formatDateTimeAr,
  type ChatMessage,
  type MaintenanceRequestItem,
  type RequestAttachment,
  type RequestOffer,
  type RequestStatus,
  type ReviewItem,
  type UserProfile,
} from '../lib/types.ts';
import { apiFetch } from '../lib/api.ts';
import { Avatar } from './Avatar.tsx';
import { AttachmentViewer } from './AttachmentViewer.tsx';
import {
  AlertBanner,
  Button,
  EmptyState,
  InputClassName,
  StatusIndicator,
  Surface,
} from './ui/DesignSystem.tsx';

interface RequestDetailViewProps {
  requestId: number;
  user: UserProfile;
  onBack: () => void;
  onViewTechnician: (techId: number) => void;
  onRefreshNotifications: () => void;
}

const WORKFLOW_STEPS: Array<{ status: RequestStatus; label: string }> = [
  { status: 'pending', label: STATUS_LABELS.pending },
  { status: 'receiving_offers', label: STATUS_LABELS.receiving_offers },
  { status: 'assigned', label: STATUS_LABELS.assigned },
  { status: 'in_progress', label: STATUS_LABELS.in_progress },
  { status: 'completed', label: STATUS_LABELS.completed },
];

type OfferSort = 'price_asc' | 'rating_desc' | 'exp_desc';
type OfferDisplayMode = 'cards' | 'compare';

export function RequestDetailView({
  requestId,
  user,
  onBack,
  onViewTechnician,
  onRefreshNotifications,
}: RequestDetailViewProps) {
  const [request, setRequest] = useState<MaintenanceRequestItem | null>(null);
  const [attachments, setAttachments] = useState<RequestAttachment[]>([]);
  const [offers, setOffers] = useState<RequestOffer[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [review, setReview] = useState<ReviewItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  // Offer comparison controls
  const [offerMode, setOfferMode] = useState<OfferDisplayMode>('cards');
  const [offerSort, setOfferSort] = useState<OfferSort>('price_asc');

  // Technician offer form
  const [offerPrice, setOfferPrice] = useState('');
  const [offerTime, setOfferTime] = useState(ESTIMATED_TIME_OPTIONS[1]);
  const [offerMessage, setOfferMessage] = useState('');
  const [offerSubmitting, setOfferSubmitting] = useState(false);

  const [actionBusy, setActionBusy] = useState<string | null>(null);
  const [messageBody, setMessageBody] = useState('');
  const [sendingMessage, setSendingMessage] = useState(false);

  const [rating, setRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  const [showComplaint, setShowComplaint] = useState(false);
  const [complaintSubject, setComplaintSubject] = useState('');
  const [complaintDetails, setComplaintDetails] = useState('');
  const [submittingComplaint, setSubmittingComplaint] = useState(false);

  const loadDetail = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch(`/api/requests/${requestId}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'تعذر تحميل تفاصيل الطلب.');
      setRequest(data.request);
      setAttachments(data.attachments || []);
      setOffers(data.offers || []);
      setMessages(data.messages || []);
      setReview(data.review || null);
      if (user.role === 'technician' && data.offers?.[0]) {
        setOfferPrice(String(data.offers[0].price));
        setOfferTime(data.offers[0].estimatedTime);
        setOfferMessage(data.offers[0].message || '');
      }
      if (data.review) {
        setRating(data.review.rating);
        setReviewComment(data.review.comment || '');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'حدث خطأ أثناء التحميل.');
    } finally {
      setLoading(false);
    }
  }, [requestId, user.role]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const sortedOffers = useMemo(() => {
    const copy = [...offers];
    if (offerSort === 'price_asc') copy.sort((a, b) => a.price - b.price);
    if (offerSort === 'rating_desc') copy.sort((a, b) => b.technician.ratingAvg - a.technician.ratingAvg);
    if (offerSort === 'exp_desc') copy.sort((a, b) => b.technician.yearsExperience - a.technician.yearsExperience);
    return copy;
  }, [offers, offerSort]);

  const lowestPrice = useMemo(
    () => (offers.length > 0 ? Math.min(...offers.map((o) => o.price)) : null),
    [offers],
  );

  const handleOfferSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setFeedback('');
    const numPrice = Number(offerPrice);
    if (!Number.isFinite(numPrice) || numPrice < 1000) {
      setError('يرجى إدخال سعر عرض صحيح (1,000 ر.ي على الأقل).');
      return;
    }
    setOfferSubmitting(true);
    try {
      const res = await apiFetch(`/api/requests/${requestId}/offers`, {
        method: 'POST',
        body: JSON.stringify({
          price: Math.round(numPrice),
          estimatedTime: offerTime,
          message: offerMessage.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'تعذر إرسال العرض.');
      setFeedback('تم إرسال عرض السعر بنجاح.');
      await loadDetail();
      onRefreshNotifications();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'حدث خطأ');
    } finally {
      setOfferSubmitting(false);
    }
  };

  const handleAcceptOffer = async (offerId: number) => {
    setActionBusy(`accept-${offerId}`);
    setError('');
    setFeedback('');
    try {
      const res = await apiFetch(`/api/requests/${requestId}/offers/${offerId}/accept`, {
        method: 'POST',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'تعذر قبول العرض.');
      setFeedback('تم تعيين الفني بنجاح. يمكنك الآن التواصل معه مباشرة عبر المحادثة أدناه.');
      await loadDetail();
      onRefreshNotifications();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'حدث خطأ');
    } finally {
      setActionBusy(null);
    }
  };

  const handleRejectOffer = async (offerId: number) => {
    setActionBusy(`reject-${offerId}`);
    setError('');
    try {
      const res = await apiFetch(`/api/requests/${requestId}/offers/${offerId}/reject`, {
        method: 'POST',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'تعذر رفض العرض.');
      await loadDetail();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'حدث خطأ');
    } finally {
      setActionBusy(null);
    }
  };

  const handleStatusAction = async (
    action: 'start_job' | 'technician_complete' | 'customer_confirm' | 'cancel',
  ) => {
    setActionBusy(action);
    setError('');
    setFeedback('');
    try {
      const res = await apiFetch(`/api/requests/${requestId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'تعذر تحديث الحالة.');
      const labels: Record<string, string> = {
        start_job: 'تم بدء تنفيذ المهمة.',
        technician_complete: 'تم تسجيل إتمام العمل وبانتظار تأكيد العميل.',
        customer_confirm: 'تم تأكيد إتمام الخدمة بنجاح.',
        cancel: 'تم إلغاء الطلب.',
      };
      setFeedback(labels[action]);
      await loadDetail();
      onRefreshNotifications();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'حدث خطأ');
    } finally {
      setActionBusy(null);
    }
  };

  const handleSendMessage = async (e: FormEvent) => {
    e.preventDefault();
    if (!messageBody.trim()) return;
    setSendingMessage(true);
    setError('');
    try {
      const res = await apiFetch(`/api/requests/${requestId}/messages`, {
        method: 'POST',
        body: JSON.stringify({ body: messageBody.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'تعذر إرسال الرسالة.');
      setMessages((prev) => [...prev, data.message]);
      setMessageBody('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'حدث خطأ');
    } finally {
      setSendingMessage(false);
    }
  };

  const handleSubmitReview = async (e: FormEvent) => {
    e.preventDefault();
    setSubmittingReview(true);
    setError('');
    setFeedback('');
    try {
      const res = await apiFetch(`/api/requests/${requestId}/review`, {
        method: 'POST',
        body: JSON.stringify({ rating, comment: reviewComment.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'تعذر حفظ التقييم.');
      setReview(data.review);
      setFeedback('شكراً لك، تم حفظ التقييم بنجاح.');
      await loadDetail();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'حدث خطأ');
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleComplaintSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmittingComplaint(true);
    setError('');
    try {
      const res = await apiFetch('/api/complaints', {
        method: 'POST',
        body: JSON.stringify({
          requestId,
          subject: complaintSubject.trim(),
          details: complaintDetails.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'تعذر إرسال البلاغ.');
      setFeedback('تم استلام ملاحظتك وسيتابعها فريق الإدارة.');
      setShowComplaint(false);
      setComplaintSubject('');
      setComplaintDetails('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'حدث خطأ');
    } finally {
      setSubmittingComplaint(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-20 flex justify-center">
        <Loader2 className="h-7 w-7 animate-spin text-[#1769AA]" />
      </div>
    );
  }

  if (!request) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-12 space-y-4">
        <Button variant="ghost" onClick={onBack}>
          <ArrowRight className="h-4 w-4" />
          العودة
        </Button>
        <AlertBanner tone="error">{error || 'لم يتم العثور على هذا الطلب.'}</AlertBanner>
      </div>
    );
  }

  const currentStepIdx = WORKFLOW_STEPS.findIndex((s) => s.status === request.status);
  const isOwner = user.role === 'customer' && request.customerId === user.id;
  const isAssignedTech = user.role === 'technician' && request.assignedTechnicianId === user.id;
  const canChat =
    Boolean(request.assignedTechnicianId) &&
    (isOwner || isAssignedTech || user.role === 'admin');
  const canTechSubmitOffer =
    user.role === 'technician' &&
    user.technicianProfile?.verificationStatus === 'approved' &&
    user.technicianProfile.specialty === request.categorySlug &&
    ['pending', 'receiving_offers'].includes(request.status);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 pb-24 md:pb-10 space-y-6">
      {/* Top breadcrumb action bar */}
      <div className="flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 min-h-[40px] text-sm font-semibold text-[#697586] hover:text-[#142B45] cursor-pointer"
        >
          <ArrowRight className="h-4 w-4" />
          <span>العودة</span>
        </button>
        {(isOwner || isAssignedTech) && (
          <button
            type="button"
            onClick={() => setShowComplaint((v) => !v)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#697586] hover:text-rose-600 cursor-pointer"
          >
            <Flag className="h-3.5 w-3.5" />
            <span>إبلاغ</span>
          </button>
        )}
      </div>

      {error && <AlertBanner tone="error">{error}</AlertBanner>}
      {feedback && <AlertBanner tone="success">{feedback}</AlertBanner>}

      {/* Primary Request Surface */}
      <Surface className="p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-xs text-[#697586] flex-wrap">
              <span className="font-mono font-semibold text-[#142B45] tabular-nums">
                {request.requestNumber}
              </span>
              <span>·</span>
              <span>{CATEGORY_LABELS[request.categorySlug]}</span>
              <span>·</span>
              <span className="tabular-nums">{formatDateAr(request.createdAt)}</span>
              {request.isDemo && (
                <>
                  <span>·</span>
                  <span className="text-[#1769AA] font-medium">بيانات تجريبية للعرض</span>
                </>
              )}
              {request.priority === 'urgent' && (
                <>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1 font-semibold text-amber-700">
                    <AlertTriangle className="h-3 w-3" />
                    عاجل
                  </span>
                </>
              )}
            </div>
            <h1 className="font-display text-2xl font-bold text-[#142B45]">
              {request.problemType}
            </h1>
          </div>
          <div className="self-start shrink-0 pt-1">
            <StatusIndicator status={request.status} />
          </div>
        </div>

        {/* Clean Stepper */}
        {request.status !== 'cancelled' && (
          <div className="py-4 border-y border-[#E6EAEF] grid grid-cols-5 gap-2">
            {WORKFLOW_STEPS.map((step, idx) => {
              const done = idx <= currentStepIdx;
              return (
                <div key={step.status} className="space-y-2">
                  <div
                    className={`h-1 rounded-full transition-colors ${
                      done ? 'bg-[#19A7A1]' : 'bg-[#E6EAEF]'
                    }`}
                  />
                  <p
                    className={`text-[11px] sm:text-xs text-center truncate ${
                      done ? 'text-[#142B45] font-semibold' : 'text-[#94A0B2]'
                    }`}
                  >
                    {step.label}
                  </p>
                </div>
              );
            })}
          </div>
        )}

        {request.description && (
          <p className="text-sm text-[#172B3A] leading-relaxed whitespace-pre-line">
            {request.description}
          </p>
        )}

        <AttachmentViewer
          attachments={attachments}
          legacyPhotos={request.photos || []}
          title="شرح العميل والمرفقات"
        />

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 pt-5 border-t border-[#E6EAEF] text-sm">
          <div className="flex items-start gap-2.5">
            <MapPin className="h-4 w-4 text-[#19A7A1] mt-0.5 shrink-0" />
            <div>
              <p className="text-xs text-[#697586]">الموقع</p>
              <p className="font-semibold text-[#142B45] mt-0.5">{request.city}</p>
              <p className="text-xs text-[#697586] mt-0.5">{request.address}</p>
              {request.locationNotes && (
                <p className="text-xs text-[#697586] mt-0.5">{request.locationNotes}</p>
              )}
            </div>
          </div>
          <div className="flex items-start gap-2.5">
            <Calendar className="h-4 w-4 text-[#1769AA] mt-0.5 shrink-0" />
            <div>
              <p className="text-xs text-[#697586]">الموعد المفضل</p>
              <p className="font-semibold text-[#142B45] mt-0.5 tabular-nums">
                {request.preferredDate || 'أقرب وقت متاح'}
              </p>
              <p className="text-xs text-[#697586] mt-0.5">{request.preferredTime || '—'}</p>
            </div>
          </div>
          <div className="flex items-start gap-2.5">
            <Phone className="h-4 w-4 text-[#142B45] mt-0.5 shrink-0" />
            <div>
              <p className="text-xs text-[#697586]">التواصل</p>
              <p className="font-semibold text-[#142B45] mt-0.5">
                {request.customerName || 'العميل'}
              </p>
              <p className="text-xs text-[#697586] mt-0.5 tabular-nums">{request.contactPhone}</p>
            </div>
          </div>
        </div>

        {(isAssignedTech || isOwner || user.role === 'admin') && (
          <div className="pt-5 border-t border-[#E6EAEF] flex flex-wrap items-center gap-3">
            {isAssignedTech && request.status === 'assigned' && (
              <Button
                loading={actionBusy === 'start_job'}
                disabled={actionBusy !== null}
                onClick={() => handleStatusAction('start_job')}
              >
                بدء تنفيذ المهمة
              </Button>
            )}
            {isAssignedTech && ['assigned', 'in_progress'].includes(request.status) && (
              <Button
                variant="teal"
                loading={actionBusy === 'technician_complete'}
                disabled={actionBusy !== null}
                onClick={() => handleStatusAction('technician_complete')}
              >
                تسجيل إتمام العمل
              </Button>
            )}
            {isOwner &&
              ['in_progress', 'completed'].includes(request.status) &&
              !request.customerConfirmedAt && (
                <Button
                  variant="teal"
                  loading={actionBusy === 'customer_confirm'}
                  disabled={actionBusy !== null}
                  onClick={() => handleStatusAction('customer_confirm')}
                >
                  تأكيد إتمام الخدمة
                </Button>
              )}
            {(isOwner || user.role === 'admin') &&
              !['completed', 'cancelled'].includes(request.status) && (
                <Button
                  variant="danger"
                  disabled={actionBusy !== null}
                  onClick={() => handleStatusAction('cancel')}
                >
                  إلغاء الطلب
                </Button>
              )}
            {request.acceptedPrice != null && (
              <div className="mr-auto text-sm text-[#697586] tabular-nums">
                السعر المتفق عليه{' '}
                <strong className="font-display text-lg font-bold text-[#142B45]">
                  {request.acceptedPrice} ر.ي
                </strong>
              </div>
            )}
          </div>
        )}
      </Surface>

      {/* Complaint form */}
      {showComplaint && (
        <Surface className="p-6 border-rose-200/80">
          <form onSubmit={handleComplaintSubmit} className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-bold text-[#142B45]">
                إرسال شكوى أو ملاحظة للإدارة
              </h3>
              <button
                type="button"
                onClick={() => setShowComplaint(false)}
                className="text-[#697586] hover:text-[#142B45] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <input
              type="text"
              required
              value={complaintSubject}
              onChange={(e) => setComplaintSubject(e.target.value)}
              placeholder="عنوان الشكوى"
              className={InputClassName()}
            />
            <textarea
              rows={3}
              required
              value={complaintDetails}
              onChange={(e) => setComplaintDetails(e.target.value)}
              placeholder="اشرح التفاصيل لمساعدة الإدارة على الحل..."
              className={InputClassName()}
            />
            <Button type="submit" variant="danger" loading={submittingComplaint}>
              إرسال البلاغ
            </Button>
          </form>
        </Surface>
      )}

      {/* Technician Offer Submission */}
      {canTechSubmitOffer && (
        <Surface className="p-6 space-y-4">
          <h2 className="font-display text-base font-bold text-[#142B45]">
            {offers.length > 0 ? 'تحديث عرض السعر' : 'تقديم عرض سعر'}
          </h2>
          <form onSubmit={handleOfferSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#172B3A]">السعر المقترح (ر.ي)</label>
                <input
                  type="number"
                  min={1000}
                  step={500}
                  required
                  value={offerPrice}
                  onChange={(e) => setOfferPrice(e.target.value)}
                  placeholder="مثال: 200"
                  className={InputClassName('tabular-nums')}
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#172B3A]">المدة المتوقعة</label>
                <select
                  value={offerTime}
                  onChange={(e) => setOfferTime(e.target.value)}
                  className={InputClassName()}
                >
                  {ESTIMATED_TIME_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>{opt}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#172B3A]">تفاصيل العرض للعميل</label>
              <textarea
                rows={3}
                value={offerMessage}
                onChange={(e) => setOfferMessage(e.target.value)}
                placeholder="اذكر ما يشمله السعر والأدوات أو الضمان..."
                className={InputClassName()}
              />
            </div>
            <Button type="submit" loading={offerSubmitting}>
              {offers.length > 0 ? 'تحديث العرض' : 'إرسال العرض'}
            </Button>
          </form>
        </Surface>
      )}

      {/* Offers Cards & Side-by-Side Comparison */}
      {(isOwner || user.role === 'admin' || (user.role === 'technician' && offers.length > 0)) && (
        <Surface className="overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E6EAEF] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="font-display text-base font-bold text-[#142B45]">
              {user.role === 'technician' ? 'عرضك المقدم' : `عروض الفنيين (${offers.length})`}
            </h2>

            {user.role !== 'technician' && offers.length > 0 && (
              <div className="flex items-center gap-2 flex-wrap">
                <select
                  value={offerSort}
                  onChange={(e) => setOfferSort(e.target.value as OfferSort)}
                  aria-label="ترتيب العروض"
                  className="h-8 px-2.5 rounded-lg border border-[#DCE2EA] bg-white text-xs font-medium text-[#172B3A]"
                >
                  <option value="price_asc">الأقل سعراً</option>
                  <option value="rating_desc">الأعلى تقييماً</option>
                  <option value="exp_desc">الأكثر خبرة</option>
                </select>
                <div className="inline-flex p-0.5 bg-[#F7F8FA] border border-[#E6EAEF] rounded-lg">
                  <button
                    type="button"
                    onClick={() => setOfferMode('cards')}
                    className={`h-7 px-2.5 rounded-md text-xs font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                      offerMode === 'cards' ? 'bg-white text-[#142B45] shadow-sm' : 'text-[#697586]'
                    }`}
                  >
                    <LayoutList className="h-3.5 w-3.5" />
                    <span>بطاقات</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setOfferMode('compare')}
                    className={`h-7 px-2.5 rounded-md text-xs font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                      offerMode === 'compare' ? 'bg-white text-[#142B45] shadow-sm' : 'text-[#697586]'
                    }`}
                  >
                    <Columns3 className="h-3.5 w-3.5" />
                    <span>مقارنة</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {offers.length === 0 ? (
            <EmptyState
              title="بانتظار عروض الفنيين"
              description="تم إشعار الفنيين المعتمدين في مدينتك، وستظهر عروضهم هنا للمقارنة فور تقديمها."
            />
          ) : offerMode === 'compare' && user.role !== 'technician' ? (
            /* Side-by-Side Comparison Table */
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-right">
                <thead className="bg-[#F7F8FA] text-xs text-[#697586] border-b border-[#E6EAEF]">
                  <tr>
                    <th className="px-5 py-3.5 font-semibold">الفني</th>
                    <th className="px-5 py-3.5 font-semibold">السعر</th>
                    <th className="px-5 py-3.5 font-semibold">التقييم</th>
                    <th className="px-5 py-3.5 font-semibold">الخبرة</th>
                    <th className="px-5 py-3.5 font-semibold">الأعمال المكتملة</th>
                    <th className="px-5 py-3.5 font-semibold">المدة المتوقعة</th>
                    <th className="px-5 py-3.5 font-semibold">إجراء</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E6EAEF]">
                  {sortedOffers.map((offer) => {
                    const isBestPrice = lowestPrice !== null && offer.price === lowestPrice && offers.length > 1;
                    return (
                      <tr key={offer.id} className="hover:bg-[#F7F8FA]/70">
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-2.5">
                            <Avatar src={offer.technician.avatarUrl} name={offer.technician.fullName} size="sm" />
                            <div>
                              <button
                                type="button"
                                onClick={() => onViewTechnician(offer.technician.id)}
                                className="font-bold text-[#142B45] hover:text-[#1769AA] inline-flex items-center gap-1 cursor-pointer"
                              >
                                {offer.technician.fullName}
                                {offer.technician.verificationStatus === 'approved' && (
                                  <BadgeCheck className="h-3.5 w-3.5 text-[#19A7A1]" />
                                )}
                              </button>
                              <p className="text-[11px] text-[#697586]">
                                {CATEGORY_LABELS[request.categorySlug]} · {offer.technician.city}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-5 py-4 tabular-nums">
                          <span className="font-display font-bold text-base text-[#142B45]">
                            {offer.price} ر.ي
                          </span>
                          {isBestPrice && (
                            <span className="block text-[11px] font-semibold text-[#0F6E6A]">أقل سعر</span>
                          )}
                        </td>
                        <td className="px-5 py-4 tabular-nums">
                          <span className="inline-flex items-center gap-1 font-semibold text-[#172B3A]">
                            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                            {offer.technician.ratingAvg > 0 ? offer.technician.ratingAvg.toFixed(1) : 'جديد'}
                          </span>
                          <span className="text-xs text-[#697586] mr-1">
                            ({offer.technician.reviewsCount})
                          </span>
                        </td>
                        <td className="px-5 py-4 tabular-nums text-[#172B3A]">
                          {offer.technician.yearsExperience} سنوات
                        </td>
                        <td className="px-5 py-4 tabular-nums text-[#172B3A]">
                          {offer.technician.completedJobsCount}
                        </td>
                        <td className="px-5 py-4 text-xs text-[#172B3A]">{offer.estimatedTime}</td>
                        <td className="px-5 py-4">
                          {isOwner &&
                          offer.status === 'pending' &&
                          ['pending', 'receiving_offers'].includes(request.status) ? (
                            <Button
                              size="sm"
                              variant="teal"
                              loading={actionBusy === `accept-${offer.id}`}
                              disabled={actionBusy !== null}
                              onClick={() => handleAcceptOffer(offer.id)}
                            >
                              اختيار الفني
                            </Button>
                          ) : (
                            <span className="text-xs font-semibold text-[#697586]">
                              {offer.status === 'accepted'
                                ? 'مختار'
                                : offer.status === 'rejected'
                                  ? 'مرفوض'
                                  : '—'}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            /* Clean Offer Rows / Cards */
            <div className="divide-y divide-[#E6EAEF]">
              {sortedOffers.map((offer) => {
                const isBestPrice =
                  lowestPrice !== null && offer.price === lowestPrice && offers.length > 1;
                return (
                  <div key={offer.id} className="p-5 sm:p-6 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                      <div className="flex items-start gap-3.5">
                        <Avatar
                          src={offer.technician.avatarUrl}
                          name={offer.technician.fullName}
                          size="md"
                        />
                        <div className="space-y-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <h3 className="font-display text-base font-bold text-[#142B45]">
                              {offer.technician.fullName}
                            </h3>
                            {offer.technician.verificationStatus === 'approved' && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0F6E6A]">
                                <BadgeCheck className="h-4 w-4 text-[#19A7A1]" aria-label="فني موثق" />
                                <span>موثق</span>
                              </span>
                            )}
                            {offer.status === 'accepted' && (
                              <span className="text-xs font-bold text-[#0F6E6A]">· تم اختيار الفني</span>
                            )}
                            {offer.status === 'rejected' && (
                              <span className="text-xs text-rose-600">· مرفوض</span>
                            )}
                          </div>
                          <p className="text-xs text-[#697586]">
                            {CATEGORY_LABELS[request.categorySlug]} · {offer.technician.yearsExperience} سنوات خبرة
                            {request.isDemo ? ' · بيانات تجريبية' : ''}
                          </p>
                          <div className="flex items-center gap-2 text-xs text-[#697586] flex-wrap tabular-nums">
                            <span className="inline-flex items-center gap-1 text-[#172B3A] font-semibold">
                              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                              {offer.technician.ratingAvg > 0
                                ? offer.technician.ratingAvg.toFixed(1)
                                : 'جديد'}
                              <span className="text-[#697586] font-normal">
                                ({offer.technician.reviewsCount} تقييم)
                              </span>
                            </span>
                            <span>·</span>
                            <span>وقت الوصول: {offer.estimatedTime}</span>
                          </div>
                        </div>
                      </div>

                      <div className="sm:text-left shrink-0 bg-[#F7F8FA] sm:bg-transparent rounded-xl px-4 py-2.5 sm:p-0 border border-[#E5E9EF] sm:border-0">
                        <p className="text-[11px] text-[#697586] sm:hidden">السعر المقترح</p>
                        <div className="font-display text-2xl font-extrabold text-[#142B45] tabular-nums">
                          {offer.price}{' '}
                          <span className="text-xs font-semibold text-[#697586]">ر.ي</span>
                        </div>
                        {isBestPrice && (
                          <p className="text-[11px] font-semibold text-[#0F6E6A]">أقل سعر معروض</p>
                        )}
                      </div>
                    </div>

                    <p className="text-sm text-[#172B3A]/85 leading-relaxed">
                      {offer.message || offer.technician.bio}
                    </p>

                    <div className="flex flex-wrap items-center gap-2.5">
                      {isOwner &&
                        offer.status === 'pending' &&
                        ['pending', 'receiving_offers'].includes(request.status) && (
                          <Button
                            size="md"
                            variant="teal"
                            className="flex-1 sm:flex-none min-h-[44px]"
                            loading={actionBusy === `accept-${offer.id}`}
                            disabled={actionBusy !== null}
                            onClick={() => handleAcceptOffer(offer.id)}
                          >
                            <Check className="h-4 w-4" />
                            <span>اختيار الفني</span>
                          </Button>
                        )}
                      <Button
                        size="md"
                        variant="secondary"
                        className="min-h-[44px]"
                        onClick={() => onViewTechnician(offer.technician.id)}
                      >
                        عرض الملف
                      </Button>
                      {isOwner &&
                        offer.status === 'pending' &&
                        ['pending', 'receiving_offers'].includes(request.status) && (
                          <Button
                            size="sm"
                            variant="ghost"
                            disabled={actionBusy !== null}
                            onClick={() => handleRejectOffer(offer.id)}
                            className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                          >
                            رفض
                          </Button>
                        )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Surface>
      )}

      {/* Messaging Thread */}
      {canChat && (
        <Surface className="overflow-hidden flex flex-col">
          <div className="px-6 py-4 border-b border-[#E6EAEF] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MessageSquare className="h-4 w-4 text-[#1769AA]" />
              <h2 className="font-display text-sm font-bold text-[#142B45]">المحادثة المباشرة</h2>
            </div>
            {request.assignedTechnicianName && (
              <span className="text-xs text-[#697586]">{request.assignedTechnicianName}</span>
            )}
          </div>

          <div className="p-5 space-y-3 max-h-80 overflow-y-auto bg-[#F7F8FA]">
            {messages.length === 0 ? (
              <p className="text-center text-xs text-[#697586] py-6">
                ابدأ المحادثة للتنسيق حول موعد الوصول والتفاصيل.
              </p>
            ) : (
              messages.map((msg) => {
                const mine = msg.senderId === user.id;
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${mine ? 'items-start' : 'items-end'}`}
                  >
                    <div
                      className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                        mine
                          ? 'bg-[#142B45] text-white'
                          : 'bg-white text-[#172B3A] border border-[#E6EAEF]'
                      }`}
                    >
                      {!mine && (
                        <p className="text-[11px] font-bold text-[#19A7A1] mb-0.5">
                          {msg.senderName}
                        </p>
                      )}
                      <p>{msg.body}</p>
                    </div>
                    <span className="text-[10px] text-[#94A0B2] mt-1 px-1 tabular-nums">
                      {formatDateTimeAr(msg.createdAt)}
                    </span>
                  </div>
                );
              })
            )}
          </div>

          {(isOwner || isAssignedTech) && (
            <form
              onSubmit={handleSendMessage}
              className="p-3.5 border-t border-[#E6EAEF] bg-white flex items-center gap-2"
            >
              <input
                type="text"
                value={messageBody}
                onChange={(e) => setMessageBody(e.target.value)}
                placeholder="اكتب رسالتك..."
                className={InputClassName()}
              />
              <Button
                type="submit"
                variant="navy"
                loading={sendingMessage}
                disabled={!messageBody.trim()}
              >
                <Send className="h-4 w-4" />
                <span>إرسال</span>
              </Button>
            </form>
          )}
        </Surface>
      )}

      {/* Rating & Review */}
      {request.status === 'completed' && (isOwner || review) && (
        <Surface className="p-6 space-y-4">
          <h2 className="font-display text-base font-bold text-[#142B45]">تقييم الخدمة</h2>
          {review && !isOwner ? (
            <div className="space-y-2">
              <div className="flex items-center gap-0.5">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Star
                    key={i}
                    className={`h-4 w-4 ${
                      i < review.rating ? 'fill-amber-400 text-amber-400' : 'text-slate-200'
                    }`}
                  />
                ))}
              </div>
              <p className="text-sm text-[#172B3A]">{review.comment || 'تم التقييم بنجاح.'}</p>
            </div>
          ) : isOwner ? (
            <form onSubmit={handleSubmitReview} className="space-y-4">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-semibold text-[#697586] ml-2">التقييم:</span>
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRating(star)}
                    aria-label={`${star} نجوم`}
                    className="p-0.5 cursor-pointer"
                  >
                    <Star
                      className={`h-6 w-6 transition-colors ${
                        star <= rating
                          ? 'fill-amber-400 text-amber-400'
                          : 'text-slate-300 hover:text-amber-300'
                      }`}
                    />
                  </button>
                ))}
              </div>
              <textarea
                rows={3}
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder="شاركنا تجربتك مع الفني..."
                className={InputClassName()}
              />
              <Button type="submit" variant="teal" loading={submittingReview}>
                {review ? 'تحديث التقييم' : 'إرسال التقييم'}
              </Button>
            </form>
          ) : null}
        </Surface>
      )}

    </div>
  );
}
