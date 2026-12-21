import { useCallback, useEffect, useState } from 'react';
import { BadgeCheck, Check, Loader2, Search, X } from 'lucide-react';
import {
  CATEGORY_LABELS,
  STATUS_LABELS,
  VERIFICATION_LABELS,
  formatDateAr,
  type CategorySlug,
  type ComplaintItem,
  type MaintenanceRequestItem,
  type ServiceCategory,
  type UserProfile,
  type VerificationStatus,
} from '../lib/types.ts';
import { apiFetch } from '../lib/api.ts';
import { AttachmentCountsSummary } from './AttachmentViewer.tsx';
import {
  AlertBanner,
  Button,
  EmptyState,
  InputClassName,
  MetricCell,
  SegmentedTabs,
  StatusIndicator,
  Surface,
} from './ui/DesignSystem.tsx';

interface AdminDashboardProps {
  user: UserProfile;
  onOpenRequest: (requestId: number) => void;
}

interface AdminStats {
  totalCustomers: number;
  totalTechnicians: number;
  pendingVerifications: number;
  totalRequests: number;
  completedJobs: number;
  activeJobs: number;
  urgentRequests: number;
  totalOffers: number;
  openComplaints: number;
  byCategory: { plumbing: number; electrical: number; ac: number };
}

interface AdminUserRow {
  id: number;
  fullName: string;
  email: string | null;
  phone: string;
  role: 'customer' | 'technician' | 'admin';
  city: string;
  isActive: boolean;
  isDemo: boolean;
  createdAt: string;
  specialty: CategorySlug | null;
  yearsExperience: number | null;
  serviceAreas: string[] | null;
  verificationStatus: VerificationStatus | null;
  completedJobsCount: number | null;
}

type AdminTab = 'overview' | 'technicians' | 'requests' | 'customers' | 'categories' | 'complaints';

export function AdminDashboard({ user, onOpenRequest }: AdminDashboardProps) {
  const [tab, setTab] = useState<AdminTab>('overview');
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [requests, setRequests] = useState<MaintenanceRequestItem[]>([]);
  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [complaints, setComplaints] = useState<ComplaintItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [search, setSearch] = useState('');
  const [reqFilter, setReqFilter] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [editingCat, setEditingCat] = useState<ServiceCategory | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [sRes, uRes, rRes, cRes, compRes] = await Promise.all([
        apiFetch('/api/admin/overview'),
        apiFetch('/api/admin/users'),
        apiFetch('/api/requests'),
        apiFetch('/api/categories'),
        apiFetch('/api/admin/complaints'),
      ]);
      const [sData, uData, rData, cData, compData] = await Promise.all([
        sRes.json(),
        uRes.json(),
        rRes.json(),
        cRes.json(),
        compRes.json(),
      ]);
      if (!sRes.ok) throw new Error(sData.error || 'تعذر تحميل لوحة الإدارة.');
      setStats(sData.stats);
      setUsers(uData.users || []);
      setRequests(rData.requests || []);
      setCategories(cData.categories || []);
      setComplaints(compData.complaints || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'حدث خطأ.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleVerifyTech = async (profileId: number, status: VerificationStatus) => {
    setBusyId(`verify-${profileId}`);
    setFeedback('');
    try {
      const res = await apiFetch(`/api/admin/technicians/${profileId}/verify`, {
        method: 'PATCH',
        body: JSON.stringify({
          status,
          note: status === 'rejected' ? 'يرجى استكمال بيانات الخبرة والتخصص وإعادة المحاولة.' : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'تعذر تحديث حالة الاعتماد.');
      setFeedback(status === 'approved' ? 'تم اعتماد حساب الفني.' : 'تم رفض طلب الاعتماد.');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'حدث خطأ.');
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleActive = async (targetId: number, nextActive: boolean) => {
    setBusyId(`active-${targetId}`);
    setFeedback('');
    try {
      const res = await apiFetch(`/api/admin/users/${targetId}/active`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: nextActive }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'تعذر تحديث حالة الحساب.');
      setFeedback(nextActive ? 'تم تفعيل الحساب.' : 'تم تعليق الحساب.');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'حدث خطأ.');
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveCategory = async () => {
    if (!editingCat) return;
    setBusyId(`cat-${editingCat.id}`);
    setFeedback('');
    try {
      const res = await apiFetch(`/api/admin/categories/${editingCat.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          nameAr: editingCat.nameAr,
          descriptionAr: editingCat.descriptionAr,
          isActive: editingCat.isActive,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'تعذر حفظ التعديل.');
      setEditingCat(null);
      setFeedback('تم تحديث الفئة بنجاح.');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'حدث خطأ.');
    } finally {
      setBusyId(null);
    }
  };

  const handleComplaintStatus = async (id: number, status: 'open' | 'in_review' | 'resolved') => {
    setBusyId(`comp-${id}`);
    try {
      const res = await apiFetch(`/api/admin/complaints/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      if (!res.ok) throw new Error('تعذر تحديث الشكوى.');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'حدث خطأ.');
    } finally {
      setBusyId(null);
    }
  };

  const technicians = users.filter((u) => u.role === 'technician');
  const customers = users.filter((u) => u.role === 'customer');
  const pendingTechs = technicians.filter((t) => t.verificationStatus === 'pending');

  const q = search.trim().toLowerCase();
  const filteredRequests = requests.filter((r) => {
    if (reqFilter && r.status !== reqFilter) return false;
    if (!q) return true;
    return (
      r.requestNumber.toLowerCase().includes(q) ||
      r.problemType.toLowerCase().includes(q) ||
      r.city.toLowerCase().includes(q) ||
      (r.customerName || '').toLowerCase().includes(q)
    );
  });

  const totalCatReqs = stats
    ? Math.max(1, stats.byCategory.plumbing + stats.byCategory.electrical + stats.byCategory.ac)
    : 1;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6">
      <div className="space-y-1">
        <p className="text-xs font-medium text-[#697586]">
          إدارة داخلية {user.isDemo ? '· بيانات معاينة تجريبية' : ''}
        </p>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#142B45]">
          لوحة الإدارة
        </h1>
      </div>

      {error && <AlertBanner tone="error">{error}</AlertBanner>}
      {feedback && <AlertBanner tone="success">{feedback}</AlertBanner>}

      <Surface className="overflow-hidden">
        <SegmentedTabs<AdminTab>
          activeKey={tab}
          onChange={(k) => {
            setTab(k);
            setSearch('');
          }}
          items={[
            { key: 'overview', label: 'نظرة عامة' },
            { key: 'technicians', label: 'الفنيون', count: pendingTechs.length },
            { key: 'requests', label: 'الطلبات', count: requests.length },
            { key: 'customers', label: 'العملاء', count: customers.length },
            { key: 'categories', label: 'الفئات' },
            { key: 'complaints', label: 'الشكاوى', count: stats?.openComplaints ?? 0 },
          ]}
        />

        {loading ? (
          <div className="p-16 flex justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-[#1769AA]" />
          </div>
        ) : (
          <>
            {tab === 'overview' && stats && (
              <div className="divide-y divide-[#E6EAEF]">
                <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x divide-x-reverse divide-[#E6EAEF]">
                  <MetricCell label="العملاء" value={stats.totalCustomers} />
                  <MetricCell label="الفنيون" value={stats.totalTechnicians} />
                  <MetricCell label="بانتظار الاعتماد" value={stats.pendingVerifications} />
                  <MetricCell label="الطلبات المكتملة" value={stats.completedJobs} />
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x lg:divide-x-reverse divide-[#E6EAEF]">
                  <div className="p-6 space-y-5">
                    <h2 className="font-display text-sm font-bold text-[#142B45]">
                      توزيع الطلبات حسب الفئة
                    </h2>
                    {(['plumbing', 'electrical', 'ac'] as CategorySlug[]).map((slug) => {
                      const count = stats.byCategory[slug];
                      const pct = Math.round((count / totalCatReqs) * 100);
                      return (
                        <div key={slug} className="space-y-1.5">
                          <div className="flex items-center justify-between text-sm">
                            <span className="font-medium text-[#172B3A]">
                              {CATEGORY_LABELS[slug]}
                            </span>
                            <span className="text-xs text-[#697586] tabular-nums">
                              {count} · {pct}%
                            </span>
                          </div>
                          <div className="h-1.5 rounded-full bg-[#E6EAEF] overflow-hidden">
                            <div
                              className="h-full rounded-full bg-[#1769AA]"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="p-6 space-y-3">
                    <h2 className="font-display text-sm font-bold text-[#142B45]">
                      ملخص التشغيل
                    </h2>
                    <div className="divide-y divide-[#E6EAEF] text-sm">
                      <div className="py-2.5 flex justify-between">
                        <span className="text-[#697586]">إجمالي الطلبات</span>
                        <span className="font-semibold text-[#142B45] tabular-nums">{stats.totalRequests}</span>
                      </div>
                      <div className="py-2.5 flex justify-between">
                        <span className="text-[#697586]">الطلبات النشطة</span>
                        <span className="font-semibold text-[#142B45] tabular-nums">{stats.activeJobs}</span>
                      </div>
                      <div className="py-2.5 flex justify-between">
                        <span className="text-[#697586]">عروض الأسعار</span>
                        <span className="font-semibold text-[#142B45] tabular-nums">{stats.totalOffers}</span>
                      </div>
                      <div className="py-2.5 flex justify-between">
                        <span className="text-[#697586]">طلبات عاجلة</span>
                        <span className="font-semibold text-amber-700 tabular-nums">{stats.urgentRequests}</span>
                      </div>
                      <div className="py-2.5 flex justify-between">
                        <span className="text-[#697586]">شكاوى مفتوحة</span>
                        <span className="font-semibold text-rose-600 tabular-nums">{stats.openComplaints}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {tab === 'technicians' && (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-right">
                  <thead className="bg-[#F7F8FA] text-xs text-[#697586] border-b border-[#E6EAEF]">
                    <tr>
                      <th className="px-5 py-3 font-semibold">الفني</th>
                      <th className="px-5 py-3 font-semibold">التخصص</th>
                      <th className="px-5 py-3 font-semibold">الخبرة</th>
                      <th className="px-5 py-3 font-semibold">المناطق</th>
                      <th className="px-5 py-3 font-semibold">الحالة</th>
                      <th className="px-5 py-3 font-semibold">إجراء</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E6EAEF]">
                    {technicians.map((t) => (
                      <tr key={t.id} className="hover:bg-[#F7F8FA]/60">
                        <td className="px-5 py-3.5">
                          <div className="font-semibold text-[#142B45] inline-flex items-center gap-1.5">
                            {t.fullName}
                            {t.verificationStatus === 'approved' && (
                              <BadgeCheck className="h-4 w-4 text-[#19A7A1]" />
                            )}
                          </div>
                          <p className="text-xs text-[#697586] tabular-nums">{t.phone}</p>
                        </td>
                        <td className="px-5 py-3.5 text-[#172B3A]">
                          {t.specialty ? CATEGORY_LABELS[t.specialty] : '—'}
                        </td>
                        <td className="px-5 py-3.5 tabular-nums text-[#172B3A]">
                          {t.yearsExperience ?? 0} سنوات
                        </td>
                        <td className="px-5 py-3.5 text-xs text-[#697586]">
                          {t.serviceAreas?.length ? t.serviceAreas.join('، ') : t.city}
                        </td>
                        <td className="px-5 py-3.5 text-xs font-semibold">
                          <span
                            className={
                              t.verificationStatus === 'approved'
                                ? 'text-[#0F6E6A]'
                                : t.verificationStatus === 'rejected'
                                  ? 'text-rose-600'
                                  : 'text-amber-700'
                            }
                          >
                            {t.verificationStatus ? VERIFICATION_LABELS[t.verificationStatus] : '—'}
                          </span>
                          {!t.isActive && <span className="text-rose-600 mr-1.5">(معلق)</span>}
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-2">
                            {t.verificationStatus !== 'approved' && (
                              <Button
                                size="sm"
                                variant="teal"
                                disabled={busyId !== null}
                                onClick={() => handleVerifyTech(t.id, 'approved')}
                              >
                                <Check className="h-3.5 w-3.5" />
                                اعتماد
                              </Button>
                            )}
                            {t.verificationStatus === 'pending' && (
                              <Button
                                size="sm"
                                variant="danger"
                                disabled={busyId !== null}
                                onClick={() => handleVerifyTech(t.id, 'rejected')}
                              >
                                <X className="h-3.5 w-3.5" />
                                رفض
                              </Button>
                            )}
                            <Button
                              size="sm"
                              variant="secondary"
                              disabled={busyId !== null}
                              onClick={() => handleToggleActive(t.id, !t.isActive)}
                            >
                              {t.isActive ? 'تعليق' : 'تفعيل'}
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {tab === 'requests' && (
              <div>
                <div className="p-4 border-b border-[#E6EAEF] flex flex-col sm:flex-row gap-3">
                  <div className="relative flex-1">
                    <Search className="h-4 w-4 text-[#94A0B2] absolute right-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="بحث برقم الطلب أو المشكلة أو المدينة..."
                      className={InputClassName('pr-10')}
                    />
                  </div>
                  <select
                    value={reqFilter}
                    onChange={(e) => setReqFilter(e.target.value)}
                    className={InputClassName('sm:w-48')}
                  >
                    <option value="">كل الحالات</option>
                    {(Object.keys(STATUS_LABELS) as Array<keyof typeof STATUS_LABELS>).map((s) => (
                      <option key={s} value={s}>{STATUS_LABELS[s]}</option>
                    ))}
                  </select>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-right">
                    <thead className="bg-[#F7F8FA] text-xs text-[#697586] border-b border-[#E6EAEF]">
                      <tr>
                        <th className="px-5 py-3 font-semibold">الرقم</th>
                        <th className="px-5 py-3 font-semibold">الطلب</th>
                        <th className="px-5 py-3 font-semibold">العميل</th>
                        <th className="px-5 py-3 font-semibold">العروض</th>
                        <th className="px-5 py-3 font-semibold">الحالة</th>
                        <th className="px-5 py-3 font-semibold">التاريخ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E6EAEF]">
                      {filteredRequests.map((r) => (
                        <tr
                          key={r.id}
                          onClick={() => onOpenRequest(r.id)}
                          className="hover:bg-[#F7F8FA] cursor-pointer"
                        >
                          <td className="px-5 py-3.5 font-mono text-xs font-semibold text-[#142B45] tabular-nums">
                            {r.requestNumber}
                          </td>
                          <td className="px-5 py-3.5 space-y-1">
                            <p className="font-semibold text-[#142B45]">{r.problemType}</p>
                            <p className="text-xs text-[#697586]">
                              {CATEGORY_LABELS[r.categorySlug]} · {r.city}
                            </p>
                            <AttachmentCountsSummary counts={r.attachmentCounts} />
                          </td>
                          <td className="px-5 py-3.5 text-xs text-[#172B3A]">
                            {r.customerName}
                          </td>
                          <td className="px-5 py-3.5 tabular-nums text-[#172B3A]">
                            {r.offersCount ?? 0}
                          </td>
                          <td className="px-5 py-3.5">
                            <StatusIndicator status={r.status} />
                          </td>
                          <td className="px-5 py-3.5 text-xs text-[#697586] tabular-nums">
                            {formatDateAr(r.createdAt)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {tab === 'customers' && (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-right">
                  <thead className="bg-[#F7F8FA] text-xs text-[#697586] border-b border-[#E6EAEF]">
                    <tr>
                      <th className="px-5 py-3 font-semibold">العميل</th>
                      <th className="px-5 py-3 font-semibold">المدينة</th>
                      <th className="px-5 py-3 font-semibold">تاريخ التسجيل</th>
                      <th className="px-5 py-3 font-semibold">الحالة</th>
                      <th className="px-5 py-3 font-semibold">إجراء</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E6EAEF]">
                    {customers.map((c) => (
                      <tr key={c.id} className="hover:bg-[#F7F8FA]/60">
                        <td className="px-5 py-3.5">
                          <p className="font-semibold text-[#142B45]">{c.fullName}</p>
                          <p className="text-xs text-[#697586] tabular-nums">
                            {c.phone} {c.email ? `· ${c.email}` : ''}
                          </p>
                        </td>
                        <td className="px-5 py-3.5 text-xs text-[#172B3A]">{c.city}</td>
                        <td className="px-5 py-3.5 text-xs text-[#697586] tabular-nums">
                          {formatDateAr(c.createdAt)}
                        </td>
                        <td className="px-5 py-3.5 text-xs font-semibold">
                          <span className={c.isActive ? 'text-[#0F6E6A]' : 'text-rose-600'}>
                            {c.isActive ? 'نشط' : 'معلق'}
                          </span>
                        </td>
                        <td className="px-5 py-3.5">
                          <Button
                            size="sm"
                            variant="secondary"
                            disabled={busyId !== null}
                            onClick={() => handleToggleActive(c.id, !c.isActive)}
                          >
                            {c.isActive ? 'تعليق' : 'تفعيل'}
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {tab === 'categories' && (
              <div className="divide-y md:divide-y-0 md:grid md:grid-cols-3 md:divide-x md:divide-x-reverse divide-[#E6EAEF]">
                {categories.map((cat) => (
                  <div key={cat.id} className="p-6 flex flex-col justify-between gap-5">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <h3 className="font-display text-lg font-bold text-[#142B45]">
                          {cat.nameAr}
                        </h3>
                        <span
                          className={`text-xs font-semibold ${
                            cat.isActive ? 'text-[#0F6E6A]' : 'text-[#94A0B2]'
                          }`}
                        >
                          {cat.isActive ? 'فعّالة' : 'موقفة'}
                        </span>
                      </div>
                      <p className="text-sm text-[#697586] leading-relaxed">{cat.descriptionAr}</p>
                    </div>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => setEditingCat(cat)}
                      className="self-start"
                    >
                      تعديل الفئة
                    </Button>
                  </div>
                ))}
              </div>
            )}

            {tab === 'complaints' && (
              <div className="divide-y divide-[#E6EAEF]">
                {complaints.length === 0 ? (
                  <EmptyState
                    title="لا توجد شكاوى"
                    description="ستظهر هنا أي بلاغات أو شكاوى يرسلها العملاء أو الفنيون."
                  />
                ) : (
                  complaints.map((comp) => (
                    <div key={comp.id} className="p-6 space-y-2.5">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="space-y-0.5">
                          <p className="text-xs text-[#697586] tabular-nums">
                            <span className="font-semibold text-[#142B45]">{comp.reporterName}</span>
                            {comp.requestNumber && ` · ${comp.requestNumber}`} ·{' '}
                            {formatDateAr(comp.createdAt)}
                          </p>
                          <h3 className="font-display text-sm font-bold text-[#142B45]">
                            {comp.subject}
                          </h3>
                        </div>
                        <select
                          value={comp.status}
                          disabled={busyId === `comp-${comp.id}`}
                          onChange={(e) =>
                            handleComplaintStatus(
                              comp.id,
                              e.target.value as 'open' | 'in_review' | 'resolved',
                            )
                          }
                          className={InputClassName('sm:w-40 py-1.5 text-xs')}
                        >
                          <option value="open">مفتوحة</option>
                          <option value="in_review">قيد المراجعة</option>
                          <option value="resolved">تم الحل</option>
                        </select>
                      </div>
                      <p className="text-sm text-[#697586] leading-relaxed">{comp.details}</p>
                    </div>
                  ))
                )}
              </div>
            )}
          </>
        )}
      </Surface>

      {/* Edit Category Modal */}
      {editingCat && (
        <div
          className="fixed inset-0 z-50 bg-[#142B45]/40 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setEditingCat(null)}
        >
          <div
            className="w-full max-w-md bg-white rounded-2xl border border-[#E6EAEF] p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-display text-base font-bold text-[#142B45]">
              تعديل فئة {editingCat.nameAr}
            </h3>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#172B3A]">الاسم</label>
              <input
                type="text"
                value={editingCat.nameAr}
                onChange={(e) => setEditingCat({ ...editingCat, nameAr: e.target.value })}
                className={InputClassName()}
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#172B3A]">الوصف</label>
              <textarea
                rows={3}
                value={editingCat.descriptionAr}
                onChange={(e) => setEditingCat({ ...editingCat, descriptionAr: e.target.value })}
                className={InputClassName()}
              />
            </div>
            <label className="flex items-center gap-2 text-sm text-[#172B3A] cursor-pointer">
              <input
                type="checkbox"
                checked={editingCat.isActive}
                onChange={(e) => setEditingCat({ ...editingCat, isActive: e.target.checked })}
              />
              <span>الفئة فعّالة ومتاحة</span>
            </label>
            <div className="flex items-center gap-2 pt-2">
              <Button loading={busyId !== null} onClick={handleSaveCategory}>
                حفظ
              </Button>
              <Button variant="ghost" onClick={() => setEditingCat(null)}>
                إلغاء
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
