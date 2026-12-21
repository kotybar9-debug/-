import { useEffect, useState } from 'react';
import { BadgeCheck, Loader2, MapPin, Star, X } from 'lucide-react';
import {
  AVAILABILITY_LABELS,
  CATEGORY_LABELS,
  formatDateAr,
  type PublicTechnician,
} from '../lib/types.ts';
import { Avatar } from './Avatar.tsx';
import { AlertBanner } from './ui/DesignSystem.tsx';

interface TechnicianProfileModalProps {
  technicianId: number | null;
  onClose: () => void;
}

export function TechnicianProfileModal({ technicianId, onClose }: TechnicianProfileModalProps) {
  const [tech, setTech] = useState<PublicTechnician | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!technicianId) {
      setTech(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError('');
    fetch(`/api/technicians/public/${technicianId}`)
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'تعذر تحميل ملف الفني');
        if (!cancelled) setTech(data.technician);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'حدث خطأ');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [technicianId]);

  if (!technicianId) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#142B45]/40 backdrop-blur-[2px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-white rounded-2xl border border-[#E6EAEF] overflow-hidden max-h-[88vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 h-14 border-b border-[#E6EAEF] flex items-center justify-between shrink-0">
          <h3 className="font-display text-sm font-bold text-[#142B45]">الملف المهني للفني</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="h-8 w-8 rounded-lg text-[#697586] hover:bg-[#F7F8FA] flex items-center justify-center cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-6">
          {loading && (
            <div className="py-12 flex justify-center">
              <Loader2 className="h-6 w-6 animate-spin text-[#1769AA]" />
            </div>
          )}

          {error && <AlertBanner tone="error">{error}</AlertBanner>}

          {tech && !loading && (
            <>
              <div className="flex items-center gap-4">
                <Avatar src={tech.avatarUrl} name={tech.fullName} size="lg" />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <h4 className="font-display text-xl font-bold text-[#142B45]">
                      {tech.fullName}
                    </h4>
                    {tech.verificationStatus === 'approved' && (
                      <BadgeCheck className="h-5 w-5 text-[#19A7A1] shrink-0" aria-label="فني معتمد" />
                    )}
                  </div>
                  <p className="mt-1 text-sm text-[#697586]">
                    {CATEGORY_LABELS[tech.specialty]} · {AVAILABILITY_LABELS[tech.availabilityStatus]}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-3 divide-x divide-x-reverse divide-[#E6EAEF] border-y border-[#E6EAEF] py-4 text-center">
                <div>
                  <div className="font-display text-lg font-bold text-[#142B45] tabular-nums inline-flex items-center gap-1">
                    <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                    {tech.ratingAvg > 0 ? tech.ratingAvg.toFixed(1) : 'جديد'}
                  </div>
                  <p className="text-xs text-[#697586] mt-0.5 tabular-nums">{tech.reviewsCount} تقييم</p>
                </div>
                <div>
                  <p className="font-display text-lg font-bold text-[#142B45] tabular-nums">
                    {tech.completedJobsCount}
                  </p>
                  <p className="text-xs text-[#697586] mt-0.5">عمل مكتمل</p>
                </div>
                <div>
                  <p className="font-display text-lg font-bold text-[#142B45] tabular-nums">
                    {tech.yearsExperience}
                  </p>
                  <p className="text-xs text-[#697586] mt-0.5">سنوات خبرة</p>
                </div>
              </div>

              <div className="space-y-2">
                <h5 className="font-display text-xs font-bold text-[#697586]">نبذة مهنية</h5>
                <p className="text-sm text-[#172B3A] leading-relaxed">
                  {tech.bio || 'فني متخصص معتمد في منصة صيانتي.'}
                </p>
              </div>

              <div className="flex items-start gap-2 text-sm text-[#697586]">
                <MapPin className="h-4 w-4 text-[#19A7A1] mt-0.5 shrink-0" />
                <span>
                  {tech.serviceAreas.length > 0 ? tech.serviceAreas.join(' · ') : tech.city}
                </span>
              </div>

              <div className="space-y-3 pt-4 border-t border-[#E6EAEF]">
                <h5 className="font-display text-sm font-bold text-[#142B45]">تقييمات العملاء</h5>
                {tech.recentReviews && tech.recentReviews.length > 0 ? (
                  <div className="divide-y divide-[#E6EAEF]">
                    {tech.recentReviews.map((rev) => (
                      <div key={rev.id} className="py-3 first:pt-0 last:pb-0 space-y-1">
                        <div className="flex items-center justify-between text-xs text-[#697586]">
                          <span className="font-semibold text-[#142B45]">{rev.customerName}</span>
                          <span className="tabular-nums">
                            {rev.rating}/5 · {formatDateAr(rev.createdAt)}
                          </span>
                        </div>
                        {rev.comment && (
                          <p className="text-sm text-[#172B3A] leading-relaxed">{rev.comment}</p>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-[#697586]">لا توجد تقييمات مضافة بعد.</p>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
