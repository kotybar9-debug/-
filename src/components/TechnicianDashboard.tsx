import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BadgeCheck,
  Briefcase,
  LogOut,
  Star,
} from 'lucide-react';
import {
  AVAILABILITY_LABELS,
  CATEGORY_LABELS,
  CITIES,
  VERIFICATION_LABELS,
  formatDateAr,
  type AvailabilityStatus,
  type MaintenanceRequestItem,
  type UserProfile,
} from '../lib/types.ts';
import { apiFetch } from '../lib/api.ts';
import { Avatar } from './Avatar.tsx';
import { AttachmentCountsSummary } from './AttachmentViewer.tsx';
import { MessagesInbox } from './MessagesInbox.tsx';
import type { TechnicianSection } from './MobileBottomNav.tsx';
import {
  AlertBanner,
  Button,
  EmptyState,
  InputClassName,
  SegmentedTabs,
  SkeletonList,
  StatusIndicator,
  Surface,
} from './ui/DesignSystem.tsx';

interface TechnicianDashboardProps {
  user: UserProfile;
  section: TechnicianSection;
  onChangeSection: (section: TechnicianSection) => void;
  onOpenRequest: (requestId: number) => void;
  onProfileUpdated: (user: UserProfile) => void;
  onLogout: () => void;
}

type JobsSubTab = 'active' | 'offers' | 'completed';

interface TechOfferSummary {
  id: number;
  requestId: number;
  price: number;
  estimatedTime: string;
  status: string;
  createdAt: string;
  requestNumber: string;
  problemType: string;
  city: string;
  requestStatus: string;
}

interface TechReviewSummary {
  id: number;
  requestId: number;
  rating: number;
  comment: string;
  createdAt: string;
  customerName: string;
}

export function TechnicianDashboard({
  user,
  section,
  onChangeSection,
  onOpenRequest,
  onProfileUpdated,
  onLogout,
}: TechnicianDashboardProps) {
  const [requests, setRequests] = useState<MaintenanceRequestItem[]>([]);
  const [offers, setOffers] = useState<TechOfferSummary[]>([]);
  const [reviews, setReviews] = useState<TechReviewSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [jobsTab, setJobsTab] = useState<JobsSubTab>('active');

  const tp = user.technicianProfile;
  const [availability, setAvailability] = useState<AvailabilityStatus>(
    tp?.availabilityStatus || 'available',
  );
  const [bio, setBio] = useState(tp?.bio || '');
  const [yearsExp, setYearsExp] = useState(String(tp?.yearsExperience ?? 1));
  const [serviceAreas, setServiceAreas] = useState<string[]>(tp?.serviceAreas || []);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [reqRes, sumRes] = await Promise.all([
        apiFetch('/api/requests'),
        apiFetch('/api/technician/summary'),
      ]);
      const reqData = await reqRes.json();
      const sumData = await sumRes.json();
      if (!reqRes.ok) throw new Error(reqData.error || 'تعذر تحميل الطلبات.');
      setRequests(reqData.requests || []);
      setOffers(sumData.offers || []);
      setReviews(sumData.reviews || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'حدث خطأ.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleAvailabilityChange = async (next: AvailabilityStatus) => {
    setAvailability(next);
    try {
      const res = await apiFetch('/api/profile', {
        method: 'PATCH',
        body: JSON.stringify({ availabilityStatus: next }),
      });
      const data = await res.json();
      if (res.ok && data.user) onProfileUpdated(data.user);
    } catch {
      // ignore
    }
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedMsg('');
    setError('');
    try {
      const res = await apiFetch('/api/profile', {
        method: 'PATCH',
        body: JSON.stringify({
          bio: bio.trim(),
          yearsExperience: Number(yearsExp) || 1,
          serviceAreas,
          availabilityStatus: availability,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'تعذر تحديث الملف المهني.');
      onProfileUpdated(data.user);
      setSavedMsg('تم حفظ الملف المهني بنجاح.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'حدث خطأ.');
    } finally {
      setSaving(false);
    }
  };

  const toggleArea = (c: string) => {
    setServiceAreas((prev) =>
      prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c],
    );
  };

  const availableRequests = requests.filter(
    (r) => !r.assignedTechnicianId && ['pending', 'receiving_offers'].includes(r.status),
  );
  const pendingOffers = offers.filter((o) => o.status === 'pending');
  const activeJobs = requests.filter(
    (r) => r.assignedTechnicianId === user.id && ['assigned', 'in_progress'].includes(r.status),
  );
  const completedJobs = requests.filter(
    (r) => r.assignedTechnicianId === user.id && r.status === 'completed',
  );

  const renderRequestRow = (req: MaintenanceRequestItem) => (
    <button
      key={req.id}
      type="button"
      onClick={() => onOpenRequest(req.id)}
      className="w-full text-right p-4 sm:px-6 sm:py-5 hover:bg-[#F7F8FA] transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer"
    >
      <div className="space-y-1.5 min-w-0">
        <div className="flex items-center gap-2 text-xs text-[#697586] flex-wrap">
          <span className="font-mono font-semibold text-[#142B45] tabular-nums">
            {req.requestNumber}
          </span>
          <span aria-hidden="true">·</span>
          <span>{CATEGORY_LABELS[req.categorySlug]}</span>
          <span aria-hidden="true">·</span>
          <span>{req.city}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{formatDateAr(req.createdAt)}</span>
          {req.priority === 'urgent' && (
            <>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 font-semibold text-amber-700">
                <AlertTriangle className="h-3 w-3" />
                عاجل
              </span>
            </>
          )}
        </div>
        <h3 className="font-display text-base font-bold text-[#142B45] truncate">
          {req.problemType}
        </h3>
        <p className="text-xs text-[#697586] line-clamp-1">{req.description}</p>
        <div className="flex items-center gap-3 flex-wrap">
          <AttachmentCountsSummary counts={req.attachmentCounts} />
          {req.myOffer && (
            <span className="text-xs font-semibold text-[#0F6E6A] tabular-nums">
              عرضك: {req.myOffer.price} ر.ي · {req.myOffer.estimatedTime}
            </span>
          )}
        </div>
      </div>
      <div className="flex items-center gap-3 shrink-0 self-start sm:self-center">
        <StatusIndicator status={req.status} />
        <ArrowLeft className="h-4 w-4 text-[#94A0B2]" />
      </div>
    </button>
  );

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-24 md:py-10 space-y-6">
      {tp?.verificationStatus === 'pending' && (
        <AlertBanner tone="warning" title="حسابك بانتظار اعتماد الإدارة">
          يتم مراجعة ملفك حالياً. ستظهر الطلبات المناسبة وتتمكن من تقديم العروض فور الاعتماد.
        </AlertBanner>
      )}
      {tp?.verificationStatus === 'rejected' && (
        <AlertBanner tone="error" title="تم رفض طلب الاعتماد">
          {tp.verificationNote || 'يرجى تحديث بياناتك المهنية والتواصل مع الإدارة.'}
        </AlertBanner>
      )}
      {error && <AlertBanner tone="error">{error}</AlertBanner>}

      {/* TECHNICIAN HOME SCREEN */}
      {section === 'home' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <Avatar src={user.avatarUrl} name={user.fullName} size="lg" />
              <div>
                <div className="flex items-center gap-1.5">
                  <h1 className="font-display text-2xl font-bold text-[#142B45]">{user.fullName}</h1>
                  {tp?.verificationStatus === 'approved' && (
                    <BadgeCheck className="h-5 w-5 text-[#19A7A1]" aria-label="فني معتمد" />
                  )}
                </div>
                <p className="text-xs sm:text-sm text-[#697586] mt-0.5 tabular-nums">
                  {tp ? CATEGORY_LABELS[tp.specialty] : 'فني صيانة'} · {tp?.yearsExperience ?? 0} سنوات خبرة ·{' '}
                  <span className="inline-flex items-center gap-1 text-[#172B3A] font-semibold">
                    <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                    {tp && tp.ratingAvg > 0 ? tp.ratingAvg.toFixed(1) : 'جديد'}
                  </span>
                </p>
              </div>
            </div>

            <div className="inline-flex items-center p-1 bg-white border border-[#E5E9EF] rounded-xl self-start">
              {(['available', 'busy', 'offline'] as AvailabilityStatus[]).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => handleAvailabilityChange(s)}
                  className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    availability === s ? 'bg-[#142B45] text-white' : 'text-[#697586] hover:text-[#142B45]'
                  }`}
                >
                  {s === 'available' ? 'متاح' : s === 'busy' ? 'مشغول' : 'غير متاح'}
                </button>
              ))}
            </div>
          </div>

          {/* Clean compact priority counts */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: 'طلبات جديدة', count: availableRequests.length, onClick: () => onChangeSection('requests') },
              { label: 'عروض معلّقة', count: pendingOffers.length, onClick: () => { setJobsTab('offers'); onChangeSection('jobs'); } },
              { label: 'أعمال جارية', count: activeJobs.length, onClick: () => { setJobsTab('active'); onChangeSection('jobs'); } },
              { label: 'مكتملة', count: tp?.completedJobsCount ?? completedJobs.length, onClick: () => { setJobsTab('completed'); onChangeSection('jobs'); } },
            ].map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={item.onClick}
                className="bg-white rounded-2xl border border-[#E5E9EF] hover:border-[#1769AA] p-4 text-right transition-colors cursor-pointer"
              >
                <p className="text-xs text-[#697586]">{item.label}</p>
                <p className="font-display text-2xl font-extrabold text-[#142B45] mt-1 tabular-nums">
                  {item.count}
                </p>
              </button>
            ))}
          </div>

          {/* Active Jobs First */}
          {activeJobs.length > 0 && (
            <section className="space-y-3">
              <h2 className="font-display text-lg font-bold text-[#142B45]">أعمالك الجارية</h2>
              <Surface className="divide-y divide-[#E5E9EF] overflow-hidden">
                {activeJobs.slice(0, 3).map(renderRequestRow)}
              </Surface>
            </section>
          )}

          {/* New Suitable Requests */}
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold text-[#142B45]">طلبات جديدة تناسب تخصصك</h2>
              {availableRequests.length > 0 && (
                <button
                  type="button"
                  onClick={() => onChangeSection('requests')}
                  className="text-xs font-semibold text-[#1769AA] hover:underline cursor-pointer"
                >
                  عرض الكل
                </button>
              )}
            </div>
            <Surface className="overflow-hidden">
              {loading ? (
                <SkeletonList rows={2} />
              ) : availableRequests.length === 0 ? (
                <EmptyState
                  title="لا توجد طلبات جديدة حالياً"
                  description="ستظهر هنا الطلبات المطابقة لتخصصك ومناطق خدمتك فور إرسالها."
                />
              ) : (
                <div className="divide-y divide-[#E5E9EF]">
                  {availableRequests.slice(0, 4).map(renderRequestRow)}
                </div>
              )}
            </Surface>
          </section>
        </div>
      )}

      {/* AVAILABLE REQUESTS */}
      {section === 'requests' && (
        <div className="space-y-4">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#142B45]">الطلبات المتاحة</h1>
            <p className="text-sm text-[#697586] mt-0.5">
              اطّلع على شرح المشكلة والمرفقات المصرّح بها، ثم قدّم عرضك.
            </p>
          </div>
          <Surface className="overflow-hidden">
            {loading ? (
              <SkeletonList rows={3} />
            ) : availableRequests.length === 0 ? (
              <EmptyState
                title="لا توجد طلبات متاحة حالياً"
                description="سنشعرك فور وصول طلب صيانة جديد في تخصصك ومدينتك."
              />
            ) : (
              <div className="divide-y divide-[#E5E9EF]">
                {availableRequests.map(renderRequestRow)}
              </div>
            )}
          </Surface>
        </div>
      )}

      {/* MY JOBS & OFFERS */}
      {section === 'jobs' && (
        <div className="space-y-4">
          <h1 className="font-display text-2xl font-bold text-[#142B45]">أعمالي</h1>
          <Surface className="overflow-hidden">
            <SegmentedTabs<JobsSubTab>
              activeKey={jobsTab}
              onChange={setJobsTab}
              items={[
                { key: 'active', label: 'أعمال جارية', count: activeJobs.length },
                { key: 'offers', label: 'عروضي', count: offers.length },
                { key: 'completed', label: 'مكتملة', count: completedJobs.length },
              ]}
            />

            {loading ? (
              <SkeletonList rows={3} />
            ) : jobsTab === 'active' ? (
              activeJobs.length === 0 ? (
                <EmptyState
                  icon={<Briefcase className="h-7 w-7" strokeWidth={1.5} />}
                  title="لا توجد أعمال جارية"
                  description="عند اختيار العميل لعرضك ستظهر المهمة هنا لإدارتها والتواصل معه."
                />
              ) : (
                <div className="divide-y divide-[#E5E9EF]">{activeJobs.map(renderRequestRow)}</div>
              )
            ) : jobsTab === 'completed' ? (
              completedJobs.length === 0 ? (
                <EmptyState
                  title="لا توجد أعمال مكتملة بعد"
                  description="ستظهر هنا المهام التي أنجزتها وأكّدها العملاء."
                />
              ) : (
                <div className="divide-y divide-[#E5E9EF]">{completedJobs.map(renderRequestRow)}</div>
              )
            ) : offers.length === 0 ? (
              <EmptyState
                title="لم تقدّم أي عروض بعد"
                description="استعرض الطلبات المتاحة لتقديم عرض سعر ومدة وصول."
              />
            ) : (
              <div className="divide-y divide-[#E5E9EF]">
                {offers.map((off) => (
                  <button
                    key={off.id}
                    type="button"
                    onClick={() => onOpenRequest(off.requestId)}
                    className="w-full text-right p-4 sm:px-6 hover:bg-[#F7F8FA] flex items-center justify-between gap-4 cursor-pointer"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="text-xs text-[#697586] flex items-center gap-2 tabular-nums">
                        <span className="font-mono font-semibold text-[#142B45]">{off.requestNumber}</span>
                        <span>·</span>
                        <span>{off.city}</span>
                        <span>·</span>
                        <span>{formatDateAr(off.createdAt)}</span>
                      </div>
                      <p className="font-display font-bold text-sm text-[#142B45] truncate">{off.problemType}</p>
                      <p className="text-xs text-[#697586] tabular-nums">{off.price} ر.ي · {off.estimatedTime}</p>
                    </div>
                    <span
                      className={`text-xs font-semibold shrink-0 ${
                        off.status === 'accepted'
                          ? 'text-[#0F6E6A]'
                          : off.status === 'rejected'
                            ? 'text-rose-600'
                            : 'text-[#697586]'
                      }`}
                    >
                      {off.status === 'accepted' ? 'مقبول' : off.status === 'rejected' ? 'مرفوض' : 'بانتظار الرد'}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </Surface>
        </div>
      )}

      {/* TECHNICIAN MESSAGES */}
      {section === 'messages' && (
        <div className="space-y-4">
          <h1 className="font-display text-2xl font-bold text-[#142B45]">الرسائل</h1>
          <MessagesInbox onOpenRequest={onOpenRequest} />
        </div>
      )}

      {/* TECHNICIAN ACCOUNT, PROFILE & REVIEWS */}
      {section === 'account' && (
        <div className="space-y-6 max-w-2xl">
          <h1 className="font-display text-2xl font-bold text-[#142B45]">حسابي والملف المهني</h1>
          {savedMsg && <AlertBanner tone="success">{savedMsg}</AlertBanner>}

          <Surface className="p-6 space-y-5">
            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[#172B3A]">سنوات الخبرة</label>
                  <input
                    type="number"
                    min={0}
                    max={60}
                    value={yearsExp}
                    onChange={(e) => setYearsExp(e.target.value)}
                    className={InputClassName('min-h-[46px] tabular-nums')}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[#172B3A]">التخصص</label>
                  <input
                    type="text"
                    disabled
                    value={tp ? CATEGORY_LABELS[tp.specialty] : ''}
                    className={InputClassName('min-h-[46px] bg-[#F7F8FA] text-[#697586]')}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <span className="text-xs font-semibold text-[#172B3A] block">مناطق الخدمة</span>
                <div className="flex flex-wrap gap-2">
                  {CITIES.map((c) => {
                    const active = serviceAreas.includes(c);
                    return (
                      <button
                        key={c}
                        type="button"
                        onClick={() => toggleArea(c)}
                        className={`min-h-[38px] px-3 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                          active
                            ? 'bg-[#142B45] text-white border-[#142B45]'
                            : 'bg-white text-[#697586] border-[#DCE2EA]'
                        }`}
                      >
                        {c}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#172B3A]">
                  النبذة المهنية · <span className="text-[#697586] font-normal">{AVAILABILITY_LABELS[availability]} · {tp ? VERIFICATION_LABELS[tp.verificationStatus] : ''}</span>
                </label>
                <textarea
                  rows={3}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  className={InputClassName()}
                />
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Button type="submit" size="lg" loading={saving}>
                  حفظ الملف المهني
                </Button>
                <Button type="button" variant="danger" onClick={onLogout}>
                  <LogOut className="h-4 w-4" />
                  <span>تسجيل الخروج</span>
                </Button>
              </div>
            </form>
          </Surface>

          {reviews.length > 0 && (
            <Surface className="overflow-hidden">
              <div className="px-6 py-4 border-b border-[#E5E9EF]">
                <h2 className="font-display text-base font-bold text-[#142B45]">
                  تقييمات العملاء ({reviews.length})
                </h2>
              </div>
              <div className="divide-y divide-[#E5E9EF]">
                {reviews.map((rev) => (
                  <div key={rev.id} className="p-5 space-y-1.5">
                    <div className="flex items-center justify-between text-xs text-[#697586]">
                      <span className="font-bold text-sm text-[#142B45]">{rev.customerName}</span>
                      <span className="tabular-nums">{rev.rating}/5 · {formatDateAr(rev.createdAt)}</span>
                    </div>
                    <p className="text-sm text-[#172B3A]">{rev.comment || 'تقييم بدون تعليق.'}</p>
                  </div>
                ))}
              </div>
            </Surface>
          )}
        </div>
      )}
    </div>
  );
}
