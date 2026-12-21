import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Bell,
  LogOut,
  Mic,
  Plus,
  User,
  Wind,
  Wrench,
  Zap,
} from 'lucide-react';
import {
  CATEGORY_LABELS,
  CITIES,
  formatDateAr,
  type CategorySlug,
  type MaintenanceRequestItem,
  type UserProfile,
} from '../lib/types.ts';
import { apiFetch } from '../lib/api.ts';
import type { CustomerSection } from './MobileBottomNav.tsx';
import { AttachmentCountsSummary } from './AttachmentViewer.tsx';
import { MessagesInbox } from './MessagesInbox.tsx';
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

interface CustomerDashboardProps {
  user: UserProfile;
  section: CustomerSection;
  unreadNotifications: number;
  onChangeSection: (section: CustomerSection) => void;
  onNewRequest: (category?: CategorySlug) => void;
  onOpenRequest: (requestId: number) => void;
  onOpenNotifications: () => void;
  onProfileUpdated: (user: UserProfile) => void;
  onLogout: () => void;
}

type FilterTab = 'all' | 'offers' | 'ongoing' | 'completed' | 'cancelled';

const QUICK_CATEGORIES: Array<{
  slug: CategorySlug;
  desc: string;
  icon: typeof Wrench;
}> = [
  { slug: 'plumbing', desc: 'تسربات، خلاطات، صرف وسخانات', icon: Wrench },
  { slug: 'electrical', desc: 'قواطع، التماس، إنارة وأفياش', icon: Zap },
  { slug: 'ac', desc: 'تبريد، فريون، غسيل وصيانة', icon: Wind },
];

export function CustomerDashboard({
  user,
  section,
  unreadNotifications,
  onChangeSection,
  onNewRequest,
  onOpenRequest,
  onOpenNotifications,
  onProfileUpdated,
  onLogout,
}: CustomerDashboardProps) {
  const [requests, setRequests] = useState<MaintenanceRequestItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState<FilterTab>('all');

  const [fullName, setFullName] = useState(user.fullName);
  const [city, setCity] = useState(user.city);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState('');

  const loadRequests = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch('/api/requests');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'تعذر تحميل الطلبات.');
      setRequests(data.requests || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'حدث خطأ.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRequests();
  }, [loadRequests]);

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setProfileMsg('');
    setError('');
    try {
      const res = await apiFetch('/api/profile', {
        method: 'PATCH',
        body: JSON.stringify({ fullName: fullName.trim(), city }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'تعذر حفظ التغييرات.');
      onProfileUpdated(data.user);
      setProfileMsg('تم تحديث بيانات حسابك بنجاح.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'حدث خطأ.');
    } finally {
      setSavingProfile(false);
    }
  };

  const activeRequests = requests.filter((r) =>
    ['pending', 'receiving_offers', 'assigned', 'in_progress'].includes(r.status),
  );
  const recentActivity = requests.slice(0, 3);

  const pendingOffersCount = requests.filter((r) =>
    ['pending', 'receiving_offers'].includes(r.status),
  ).length;
  const ongoingCount = requests.filter((r) =>
    ['assigned', 'in_progress'].includes(r.status),
  ).length;
  const completedCount = requests.filter((r) => r.status === 'completed').length;

  const filteredRequests = requests.filter((r) => {
    if (activeTab === 'all') return true;
    if (activeTab === 'offers') return ['pending', 'receiving_offers'].includes(r.status);
    if (activeTab === 'ongoing') return ['assigned', 'in_progress'].includes(r.status);
    if (activeTab === 'completed') return r.status === 'completed';
    if (activeTab === 'cancelled') return r.status === 'cancelled';
    return true;
  });

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-24 md:py-10 space-y-6">
      {error && <AlertBanner tone="error">{error}</AlertBanner>}

      {/* CUSTOMER HOME SCREEN — ultra simple, one primary action */}
      {section === 'home' && (
        <div className="space-y-6">
          {/* Welcome Header with profile & notifications shortcuts */}
          <div className="flex items-center justify-between gap-4">
            <div className="space-y-0.5 min-w-0">
              <p className="text-xs font-medium text-[#697586]">{user.city}</p>
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#142B45] truncate">
                أهلاً، {user.fullName}
              </h1>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onOpenNotifications}
                aria-label="الإشعارات"
                className="relative h-11 w-11 rounded-xl bg-white border border-[#E5E9EF] text-[#142B45] hover:bg-[#F7F8FA] flex items-center justify-center cursor-pointer"
              >
                <Bell className="h-5 w-5" strokeWidth={1.8} />
                {unreadNotifications > 0 && (
                  <span className="absolute top-1.5 left-1.5 min-w-[16px] h-4 px-1 rounded-full bg-[#19A7A1] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {unreadNotifications > 9 ? '9+' : unreadNotifications}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => onChangeSection('account')}
                aria-label="حسابي"
                className="h-11 w-11 rounded-xl bg-white border border-[#E5E9EF] text-[#142B45] hover:bg-[#F7F8FA] flex items-center justify-center cursor-pointer"
              >
                <User className="h-5 w-5" strokeWidth={1.8} />
              </button>
            </div>
          </div>

          {/* Primary Prominent Action Card */}
          <section className="rounded-2xl bg-[#142B45] text-white p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div className="space-y-2 max-w-md">
              <h2 className="font-display text-xl sm:text-2xl font-extrabold text-white">
                تحتاج صيانة اليوم؟
              </h2>
              <p className="text-sm text-white/80 leading-relaxed flex items-start gap-2">
                <Mic className="h-4 w-4 text-[#19A7A1] mt-1 shrink-0" />
                <span>اشرح المشكلة بالصوت أو الصور أو الفيديو أو الكتابة، واستقبل عروض الفنيين المعتمدين.</span>
              </p>
            </div>
            <Button
              variant="teal"
              size="lg"
              onClick={() => onNewRequest()}
              className="w-full sm:w-auto min-h-[54px] px-7 text-base font-extrabold"
            >
              <Plus className="h-5 w-5" />
              <span>اطلب خدمة صيانة</span>
            </Button>
          </section>

          {/* Three Clear Service Categories */}
          <section className="space-y-3">
            <h2 className="font-display text-lg font-bold text-[#142B45]">اختر الخدمة</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              {QUICK_CATEGORIES.map(({ slug, desc, icon: Icon }) => (
                <button
                  key={slug}
                  type="button"
                  onClick={() => onNewRequest(slug)}
                  className="bg-white rounded-2xl border border-[#E5E9EF] hover:border-[#1769AA] p-5 text-right flex items-center sm:flex-col sm:items-start gap-4 transition-colors cursor-pointer group"
                >
                  <div className="h-12 w-12 rounded-xl bg-[#F7F8FA] text-[#1769AA] group-hover:bg-[#1769AA] group-hover:text-white flex items-center justify-center shrink-0 transition-colors">
                    <Icon className="h-6 w-6" strokeWidth={1.8} />
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-display text-base font-bold text-[#142B45]">
                        {CATEGORY_LABELS[slug]}
                      </h3>
                      <ArrowLeft className="h-4 w-4 text-[#94A0B2] group-hover:text-[#1769AA] shrink-0" />
                    </div>
                    <p className="text-xs text-[#697586]">{desc}</p>
                  </div>
                </button>
              ))}
            </div>
          </section>

          {/* Active Maintenance Requests */}
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold text-[#142B45]">طلباتك النشطة</h2>
              {requests.length > 0 && (
                <button
                  type="button"
                  onClick={() => onChangeSection('requests')}
                  className="text-xs font-semibold text-[#1769AA] hover:underline cursor-pointer"
                >
                  عرض كل الطلبات ({requests.length})
                </button>
              )}
            </div>

            <Surface className="overflow-hidden">
              {loading ? (
                <SkeletonList rows={2} />
              ) : activeRequests.length === 0 ? (
                <EmptyState
                  icon={<Wrench className="h-7 w-7" strokeWidth={1.5} />}
                  title="لا توجد طلبات نشطة حالياً"
                  description="ابدأ بطلب خدمة سباكة أو كهرباء أو تكييف، وسنوصلك بالفنيين المناسبين."
                />
              ) : (
                <div className="divide-y divide-[#E5E9EF]">
                  {activeRequests.slice(0, 4).map((req) => (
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
                        <div className="flex items-center gap-3 flex-wrap text-xs text-[#697586]">
                          <span className="tabular-nums">
                            {req.assignedTechnicianName
                              ? `الفني: ${req.assignedTechnicianName}`
                              : (req.offersCount ?? 0) > 0
                                ? `${req.offersCount} عروض جاهزة للمقارنة`
                                : 'بانتظار عروض الفنيين'}
                          </span>
                          <AttachmentCountsSummary counts={req.attachmentCounts} />
                        </div>
                      </div>
                      <div className="flex items-center gap-3 shrink-0 self-start sm:self-center">
                        <StatusIndicator status={req.status} />
                        <ArrowLeft className="h-4 w-4 text-[#94A0B2]" />
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </Surface>
          </section>

          {/* Recent Activity (only when available) */}
          {recentActivity.length > 0 && activeRequests.length !== recentActivity.length && (
            <section className="space-y-3">
              <h2 className="font-display text-base font-bold text-[#142B45]">آخر النشاطات</h2>
              <Surface className="divide-y divide-[#E5E9EF]">
                {recentActivity.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onOpenRequest(item.id)}
                    className="w-full text-right px-5 py-3.5 hover:bg-[#F7F8FA] flex items-center justify-between gap-3 cursor-pointer text-xs"
                  >
                    <span className="text-[#172B3A] font-medium truncate">
                      {item.problemType} · <span className="text-[#697586]">{CATEGORY_LABELS[item.categorySlug]}</span>
                    </span>
                    <StatusIndicator status={item.status} />
                  </button>
                ))}
              </Surface>
            </section>
          )}
        </div>
      )}

      {/* CUSTOMER REQUESTS & TRACKING */}
      {section === 'requests' && (
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h1 className="font-display text-2xl font-bold text-[#142B45]">طلباتي</h1>
              <p className="text-sm text-[#697586] mt-0.5">تابع حالة جميع طلباتك وقارن عروض الفنيين.</p>
            </div>
            <Button onClick={() => onNewRequest()}>
              <Plus className="h-4 w-4" />
              <span>اطلب خدمة صيانة</span>
            </Button>
          </div>

          <Surface className="overflow-hidden">
            <SegmentedTabs<FilterTab>
              activeKey={activeTab}
              onChange={setActiveTab}
              items={[
                { key: 'all', label: 'الكل', count: requests.length },
                { key: 'offers', label: 'بانتظار العروض', count: pendingOffersCount },
                { key: 'ongoing', label: 'قيد التنفيذ', count: ongoingCount },
                { key: 'completed', label: 'مكتمل', count: completedCount },
                { key: 'cancelled', label: 'ملغي' },
              ]}
            />

            {loading ? (
              <SkeletonList rows={3} />
            ) : filteredRequests.length === 0 ? (
              <EmptyState
                icon={<Wrench className="h-7 w-7" strokeWidth={1.5} />}
                title="لا توجد طلبات في هذا القسم"
                description="أنشئ طلب صيانة جديد لتصلك عروض الفنيين المعتمدين."
                action={
                  <Button onClick={() => onNewRequest()}>
                    <Plus className="h-4 w-4" />
                    <span>اطلب خدمة صيانة</span>
                  </Button>
                }
              />
            ) : (
              <div className="divide-y divide-[#E5E9EF]">
                {filteredRequests.map((req) => (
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
                        <span className="tabular-nums">{formatDateAr(req.createdAt)}</span>
                      </div>
                      <h3 className="font-display text-base font-bold text-[#142B45] truncate">
                        {req.problemType}
                      </h3>
                      <p className="text-xs text-[#697586] line-clamp-1">{req.description}</p>
                      <AttachmentCountsSummary counts={req.attachmentCounts} />
                    </div>
                    <div className="flex items-center gap-3 shrink-0 self-start sm:self-center">
                      <StatusIndicator status={req.status} />
                      <ArrowLeft className="h-4 w-4 text-[#94A0B2]" />
                    </div>
                  </button>
                ))}
              </div>
            )}
          </Surface>
        </div>
      )}

      {/* CUSTOMER MESSAGES */}
      {section === 'messages' && (
        <div className="space-y-4">
          <h1 className="font-display text-2xl font-bold text-[#142B45]">الرسائل</h1>
          <MessagesInbox onOpenRequest={onOpenRequest} />
        </div>
      )}

      {/* CUSTOMER ACCOUNT */}
      {section === 'account' && (
        <div className="max-w-xl space-y-5">
          <h1 className="font-display text-2xl font-bold text-[#142B45]">حسابي</h1>
          {profileMsg && <AlertBanner tone="success">{profileMsg}</AlertBanner>}

          <Surface className="p-6 space-y-5">
            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#172B3A]">الاسم الكامل</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className={InputClassName('min-h-[46px]')}
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#172B3A]">رقم الجوال المسجل</label>
                <input
                  type="tel"
                  disabled
                  dir="ltr"
                  value={user.phone}
                  className={InputClassName('min-h-[46px] bg-[#F7F8FA] text-[#697586] tabular-nums text-left')}
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#172B3A]">المدينة</label>
                <select
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className={InputClassName('min-h-[46px]')}
                >
                  {CITIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <Button type="submit" variant="navy" size="lg" loading={savingProfile} className="w-full sm:w-auto">
                حفظ التغييرات
              </Button>
            </form>

            <div className="pt-4 border-t border-[#E5E9EF]">
              <Button variant="danger" onClick={onLogout}>
                <LogOut className="h-4 w-4" />
                <span>تسجيل الخروج</span>
              </Button>
            </div>
          </Surface>
        </div>
      )}
    </div>
  );
}
