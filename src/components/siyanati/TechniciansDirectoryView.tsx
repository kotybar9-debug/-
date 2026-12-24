import { useState } from 'react';
import { ArrowLeft, ArrowRight, BadgeCheck, Clock, Star } from 'lucide-react';
import { SERVICE_CATEGORIES, TECHNICIANS } from '../../siyanati/mockData.ts';
import {
  formatSar,
  type ServiceCategory,
  type ServiceId,
  type TechnicianProfile,
} from '../../siyanati/types.ts';
import { SERVICE_ICONS, TechAvatar } from './ServiceIcons.tsx';

interface TechniciansDirectoryViewProps {
  services?: ServiceCategory[];
  technicians?: TechnicianProfile[];
  onBack: () => void;
  onHireTechnician: (tech: TechnicianProfile) => void;
}

export function TechniciansDirectoryView({
  services = SERVICE_CATEGORIES,
  technicians = TECHNICIANS,
  onBack,
  onHireTechnician,
}: TechniciansDirectoryViewProps) {
  const [filter, setFilter] = useState<ServiceId | 'all'>('all');

  const filtered =
    filter === 'all' ? technicians : technicians.filter((t) => t.serviceId === filter);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 pb-28 space-y-6 animate-fade-in">
      <div className="space-y-1">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#800020] hover:text-[#4A0714] cursor-pointer"
        >
          <ArrowRight className="h-3.5 w-3.5" />
          <span>العودة للرئيسية</span>
        </button>
        <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#241016]">
          فني — نخبة الفنيين المعتمدين
        </h1>
        <p className="text-sm text-[#6E565D]">
          اختر الفني الأنسب حسب التقييم والمسافة أو أرسل طلباً عاماً للمقارنة
        </p>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        <button
          type="button"
          onClick={() => setFilter('all')}
          className={`h-10 px-4 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 border cursor-pointer ${
            filter === 'all'
              ? 'bg-[#800020] text-white border-[#800020]'
              : 'bg-white text-[#241016] border-[#EFE3E6]'
          }`}
        >
          جميع التخصصات
        </button>
        {services.map((s) => {
          const Icon = SERVICE_ICONS[s.id];
          const active = filter === s.id;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => setFilter(s.id)}
              className={`h-10 px-4 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 border inline-flex items-center gap-1.5 cursor-pointer ${
                active
                  ? 'bg-[#800020] text-white border-[#800020]'
                  : 'bg-white text-[#241016] border-[#EFE3E6]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{s.nameAr}</span>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((tech) => (
          <div
            key={tech.id}
            className="bg-white rounded-2xl border border-[#EFE3E6] p-5 flex flex-col justify-between gap-4 hover:border-[#800020]/35 transition-colors"
          >
            <div className="space-y-3">
              <div className="flex items-start gap-3.5">
                <TechAvatar src={tech.avatarUrl} name={tech.nameAr} size="lg" />
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-1.5">
                    <h2 className="font-display text-base font-extrabold text-[#241016] truncate">
                      {tech.nameAr}
                    </h2>
                    {tech.verified && <BadgeCheck className="h-4 w-4 text-[#800020] shrink-0" />}
                  </div>
                  <p className="text-xs font-semibold text-[#800020]">{tech.specialtyLabel}</p>
                  <p className="text-xs text-[#6E565D] tabular-nums">
                    {tech.yearsExperience} سنوات خبرة · {tech.completedJobs} مهمة
                  </p>
                </div>
              </div>

              <p className="text-xs sm:text-sm text-[#6E565D] leading-relaxed">{tech.bio}</p>

              <div className="flex items-center justify-between pt-2 border-t border-[#EFE3E6] text-xs tabular-nums">
                <span className="inline-flex items-center gap-1 font-bold text-[#241016]">
                  <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                  <span>{tech.rating.toFixed(1)}</span>
                  <span className="text-[#6E565D] font-normal">({tech.reviewsCount})</span>
                </span>
                <span className="inline-flex items-center gap-1 text-[#6E565D]">
                  <Clock className="h-3.5 w-3.5 text-[#800020]" />
                  <span>
                    {tech.distanceKm} كم · {tech.etaMinutes} د
                  </span>
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3">
              <div className="tabular-nums">
                <p className="text-[11px] text-[#6E565D]">تبدأ من</p>
                <p className="font-display text-base font-extrabold text-[#4A0714]">
                  {formatSar(tech.baseQuote)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onHireTechnician(tech)}
                className="h-10 px-4 rounded-xl bg-[#800020] hover:bg-[#6B0E23] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <span>اطلب الخدمة</span>
                <ArrowLeft className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
