import {
  ArrowLeft,
  BadgeCheck,
  CheckCircle2,
  Clock3,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  Star,
} from 'lucide-react';
import {
  CATEGORY_LABELS,
  type CategorySlug,
  type PublicTechnician,
  type ServiceCategory,
} from '../lib/types.ts';
import { Avatar, ServiceImage } from './Avatar.tsx';
import { Button } from './ui/DesignSystem.tsx';
import type { AppView } from './Navbar.tsx';

interface HomeOverviewData {
  categories: ServiceCategory[];
  featuredTechnicians: PublicTechnician[];
  testimonials: Array<{
    id: number;
    rating: number;
    comment: string;
    createdAt: string;
    customerName: string;
    accountType: string;
    companyName: string | null;
    isDemo: boolean;
  }>;
  stats: {
    approvedTechnicians: number;
    completedRequests: number;
    registeredCustomers: number;
  };
}

interface HomePageProps {
  overview: HomeOverviewData | null;
  loading: boolean;
  onRequestService: (category?: CategorySlug) => void;
  onNavigate: (view: AppView, sectionId?: string) => void;
  onViewTechnician: (techId: number) => void;
}

const FALLBACK_CATEGORIES: ServiceCategory[] = [
  {
    id: 1,
    slug: 'plumbing',
    nameAr: 'السباكة',
    nameEn: 'Plumbing',
    descriptionAr: 'كشف وإصلاح التسربات، استبدال الخلاطات والمواسير، تسليك الصرف وصيانة السخانات والخزانات.',
    imageUrl: '/src/assets/images/service_plumbing_1797818087549.jpg',
    isActive: true,
    sortOrder: 1,
  },
  {
    id: 2,
    slug: 'electrical',
    nameAr: 'الكهرباء',
    nameEn: 'Electrical',
    descriptionAr: 'فحص لوحات التوزيع والقواطع، إصلاح الأعطال والالتماس، تركيب الإنارة والأفياش وتأسيس النقاط.',
    imageUrl: '/src/assets/images/service_electrical_1797818087625.jpg',
    isActive: true,
    sortOrder: 2,
  },
  {
    id: 3,
    slug: 'ac',
    nameAr: 'التكييف',
    nameEn: 'Air Conditioning',
    descriptionAr: 'تنظيف وغسيل المكيفات، تعبئة الفريون، إصلاح أعطال السبليت والمركزي وصيانة الوحدات.',
    imageUrl: '/src/assets/images/service_ac_1797818088352.jpg',
    isActive: true,
    sortOrder: 3,
  },
];

const STEPS = [
  {
    num: '01',
    title: 'اختر الخدمة',
    desc: 'السباكة أو الكهرباء أو التكييف.',
  },
  {
    num: '02',
    title: 'اشرح المشكلة بطريقتك',
    desc: 'سجّل صوتاً، أو التقط صوراً وفيديو، أو اكتب وصفاً.',
  },
  {
    num: '03',
    title: 'استقبل عروض الفنيين',
    desc: 'تصل عروض أسعار من فنيين معتمدين بالقرب منك.',
  },
  {
    num: '04',
    title: 'قارن واختر الفني',
    desc: 'راجع السعر والتقييم ووقت الوصول ثم اختر الفني الأنسب.',
  },
];

const TRUST_POINTS = [
  {
    icon: ShieldCheck,
    title: 'فنيون معتمدون ومراجعون',
    desc: 'يُراجع كل حساب فني قبل ظهوره أو السماح له بتقديم عروض الأسعار.',
  },
  {
    icon: CheckCircle2,
    title: 'مقارنة شفافة قبل التعيين',
    desc: 'اعرض السعر المقترح، سنوات الخبرة، والتقييمات الفعلية جنباً إلى جنب.',
  },
  {
    icon: Clock3,
    title: 'حساب واحد لكل العقارات',
    desc: 'اطلب الصيانة للمنازل، الفنادق، المطاعم، المكاتب، والمنشآت التجارية من حساب واحد.',
  },
];

export function HomePage({
  overview,
  loading,
  onRequestService,
  onNavigate,
  onViewTechnician,
}: HomePageProps) {
  const categories =
    overview?.categories && overview.categories.length > 0
      ? overview.categories.slice(0, 3)
      : FALLBACK_CATEGORIES;
  const technicians = overview?.featuredTechnicians ?? [];
  const testimonials = overview?.testimonials ?? [];

  return (
    <div className="bg-[#F7F8FA]">
      {/* Hero */}
      <section className="bg-white border-b border-[#E6EAEF]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-12 lg:pt-16 lg:pb-14">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
              <p className="text-sm font-semibold text-[#19A7A1]">
                صيانة موثوقة، بخطوات بسيطة
              </p>
              <h1 className="font-display text-3xl sm:text-4xl lg:text-[48px] font-extrabold text-[#142B45] leading-[1.18] tracking-tight">
                تحتاج صيانة؟ نحن نوصلك بالفني المناسب
              </h1>
              <p className="text-base sm:text-lg text-[#697586] leading-relaxed max-w-lg">
                اطلب خدمات السباكة والكهرباء والتكييف لمنزلك أو منشأتك — اشرح المشكلة بالصوت أو الصور أو الفيديو أو الكتابة، وقارن عروض الفنيين المعتمدين قبل الاختيار.
              </p>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-2">
                <Button size="lg" onClick={() => onRequestService()}>
                  <span>اطلب خدمة صيانة</span>
                  <ArrowLeft className="h-4 w-4" />
                </Button>
                <Button
                  size="lg"
                  variant="secondary"
                  onClick={() => onNavigate('register-technician')}
                >
                  انضم كفني
                </Button>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="relative h-72 sm:h-96 lg:h-full lg:min-h-[410px] rounded-2xl overflow-hidden bg-[#EEF1F5]">
                <img
                  src="/src/assets/images/hero_sayanati_home_1797818088197.jpg"
                  alt="فني صيانة معتمد يفحص جهاز تكييف في منزل حديث"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>

          {/* Quiet hairline metrics bar */}
          <div className="mt-12 pt-8 border-t border-[#E6EAEF] grid grid-cols-3 gap-6 sm:gap-10">
            <div>
              <p className="font-display text-2xl sm:text-3xl font-bold text-[#142B45] tabular-nums">
                {overview ? overview.stats.approvedTechnicians : '—'}
              </p>
              <p className="text-xs sm:text-sm text-[#697586] mt-1">فني معتمد</p>
            </div>
            <div>
              <p className="font-display text-2xl sm:text-3xl font-bold text-[#142B45] tabular-nums">
                {overview ? overview.stats.completedRequests : '—'}
              </p>
              <p className="text-xs sm:text-sm text-[#697586] mt-1">طلب مكتمل</p>
            </div>
            <div>
              <p className="font-display text-2xl sm:text-3xl font-bold text-[#142B45] tabular-nums">
                {overview ? overview.stats.registeredCustomers : '—'}
              </p>
              <p className="text-xs sm:text-sm text-[#697586] mt-1">عميل مسجل</p>
            </div>
          </div>
        </div>
      </section>

      {/* Three Service Categories */}
      <section id="services" className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
        <div className="max-w-xl mb-10">
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#142B45]">
            ثلاث خدمات أساسية
          </h2>
          <p className="mt-2 text-sm sm:text-base text-[#697586]">
            نركز على السباكة والكهرباء والتكييف لتجربة أكثر جودة وسرعة ووضوحاً.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {categories.map((cat) => (
            <button
              key={cat.slug}
              type="button"
              onClick={() => onRequestService(cat.slug)}
              className="group text-right flex flex-col cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769AA] rounded-2xl"
            >
              <div className="w-full aspect-[4/3] rounded-2xl overflow-hidden bg-[#EEF1F5] border border-[#E6EAEF]">
                <ServiceImage
                  src={cat.imageUrl}
                  alt={cat.nameAr}
                  category={cat.slug}
                  className="w-full h-full transition-transform duration-300 group-hover:scale-[1.03]"
                />
              </div>
              <div className="pt-4 flex items-center justify-between gap-2">
                <h3 className="font-display text-lg font-bold text-[#142B45] group-hover:text-[#1769AA] transition-colors">
                  {cat.nameAr}
                </h3>
                <ArrowLeft className="h-4 w-4 text-[#94A0B2] group-hover:text-[#1769AA] transition-transform group-hover:-translate-x-0.5" />
              </div>
              <p className="mt-1.5 text-sm text-[#697586] leading-relaxed">
                {cat.descriptionAr}
              </p>
            </button>
          ))}
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="bg-white border-y border-[#E6EAEF] py-16 lg:py-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-xl mb-12">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#142B45]">
              كيف تعمل صيانتي
            </h2>
            <p className="mt-2 text-sm sm:text-base text-[#697586]">
              من شرح المشكلة بالصوت أو الصور أو الفيديو إلى اختيار الفني وتقييم الخدمة.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 lg:gap-10">
            {STEPS.map((step) => (
              <div key={step.num} className="pt-5 border-t border-[#E6EAEF] space-y-2.5">
                <span className="font-display text-sm font-bold text-[#19A7A1] tabular-nums block">
                  {step.num}.
                </span>
                <h3 className="font-display text-base font-bold text-[#142B45]">{step.title}</h3>
                <p className="text-sm text-[#697586] leading-relaxed">{step.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Featured Verified Technicians */}
      <section id="technicians" className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#142B45]">
              فنيون معتمدون
            </h2>
            <p className="mt-2 text-sm sm:text-base text-[#697586]">
              تعرّف على الفنيين الذين تم التحقق من خبراتهم وتقييماتهم.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('register-technician')}
            className="text-sm font-semibold text-[#1769AA] hover:text-[#142B45] transition-colors cursor-pointer self-start sm:self-auto"
          >
            سجّل كفني محترف
          </button>
        </div>

        {loading && technicians.length === 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => (
              <div key={i} className="bg-white rounded-2xl border border-[#E6EAEF] p-6 animate-pulse space-y-4">
                <div className="flex items-center gap-3">
                  <div className="h-12 w-12 rounded-full bg-slate-200" />
                  <div className="space-y-2 flex-1">
                    <div className="h-4 bg-slate-200 rounded w-1/2" />
                    <div className="h-3 bg-slate-100 rounded w-2/3" />
                  </div>
                </div>
                <div className="h-10 bg-slate-100 rounded" />
              </div>
            ))}
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-[#E6EAEF] divide-y md:divide-y-0 md:grid md:grid-cols-3 md:divide-x md:divide-x-reverse divide-[#E6EAEF]">
            {technicians.map((tech) => (
              <button
                key={tech.id}
                type="button"
                onClick={() => onViewTechnician(tech.id)}
                className="w-full text-right p-6 hover:bg-[#F7F8FA] transition-colors flex flex-col justify-between gap-5 cursor-pointer"
              >
                <div className="space-y-4">
                  <div className="flex items-center gap-3.5">
                    <Avatar src={tech.avatarUrl} name={tech.fullName} size="md" />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <h3 className="font-display text-base font-bold text-[#142B45] truncate">
                          {tech.fullName}
                        </h3>
                        <BadgeCheck className="h-4 w-4 text-[#19A7A1] shrink-0" />
                      </div>
                      <p className="text-xs text-[#697586] mt-0.5 tabular-nums">
                        {CATEGORY_LABELS[tech.specialty]} · {tech.yearsExperience} سنوات خبرة
                      </p>
                      {tech.isDemo && (
                        <p className="text-[11px] font-medium text-[#1769AA] mt-0.5">
                          بيانات تجريبية للعرض
                        </p>
                      )}
                    </div>
                  </div>
                  <p className="text-sm text-[#697586] leading-relaxed line-clamp-2">
                    {tech.bio}
                  </p>
                </div>

                <div className="flex items-center justify-between text-xs pt-3 border-t border-[#E6EAEF]/80">
                  <span className="inline-flex items-center gap-1 text-[#172B3A] font-semibold tabular-nums">
                    <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                    {tech.ratingAvg > 0 ? tech.ratingAvg.toFixed(1) : 'جديد'}
                    <span className="text-[#697586] font-normal">
                      ({tech.completedJobsCount} عمل)
                    </span>
                  </span>
                  <span className="font-semibold text-[#1769AA]">عرض الملف</span>
                </div>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Why Choose SAYANATI */}
      <section className="bg-[#142B45] text-white py-16 lg:py-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
            <div className="lg:col-span-5 space-y-4">
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-white leading-snug">
                تجربة صيانة هادئة وواضحة من البداية للنهاية
              </h2>
              <p className="text-sm sm:text-base text-white/75 leading-relaxed">
                للمنازل والفلل، وللفنادق والمطاعم والمكاتب والشركات — اطلب الخدمة، قارن العروض، وتواصل مباشرة مع الفني المعيّن.
              </p>
              <div className="pt-2">
                <Button
                  variant="teal"
                  size="lg"
                  onClick={() => onNavigate('register-customer')}
                >
                  إنشاء حساب عميل
                </Button>
              </div>
            </div>

            <div className="lg:col-span-7 divide-y divide-white/10">
              {TRUST_POINTS.map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.title} className="py-5 first:pt-0 last:pb-0 flex items-start gap-4">
                    <Icon className="h-5 w-5 text-[#19A7A1] mt-1 shrink-0" strokeWidth={1.8} />
                    <div className="space-y-1">
                      <h3 className="font-display text-base font-bold text-white">
                        {item.title}
                      </h3>
                      <p className="text-sm text-white/70 leading-relaxed">{item.desc}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Testimonials */}
      {testimonials.length > 0 && (
        <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#142B45] mb-10">
            آراء العملاء
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {testimonials.map((t) => (
              <div key={t.id} className="pt-5 border-t border-[#E6EAEF] space-y-4 flex flex-col justify-between">
                <div className="space-y-3">
                  <div className="flex items-center gap-0.5 text-amber-400">
                    {Array.from({ length: 5 }).map((_, idx) => (
                      <Star
                        key={idx}
                        className={`h-3.5 w-3.5 ${idx < t.rating ? 'fill-amber-400' : 'text-slate-200'}`}
                      />
                    ))}
                  </div>
                  <p className="text-sm text-[#172B3A] leading-relaxed">
                    «{t.comment || 'خدمة منظمة والتزام واضح بالموعد.'}»
                  </p>
                </div>
                <div className="text-xs text-[#697586]">
                  <span className="font-bold text-[#142B45]">{t.customerName}</span>
                  {t.isDemo && <span> · تقييم تجريبي للعرض</span>}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Quiet Footer */}
      <footer className="bg-white border-t border-[#E6EAEF] py-12">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
            <div className="md:col-span-2 space-y-2.5">
              <div className="font-display text-xl font-extrabold text-[#142B45]">صيانتي</div>
              <p className="text-sm text-[#697586] max-w-sm leading-relaxed">
                صيانة موثوقة، بخطوات بسيطة. منصة لربط العملاء بفنيي السباكة والكهرباء والتكييف المعتمدين.
              </p>
            </div>
            <div className="space-y-2.5 text-sm">
              <h4 className="font-display font-bold text-[#142B45]">المنصة</h4>
              <ul className="space-y-2 text-[#697586]">
                <li>
                  <button type="button" onClick={() => onRequestService()} className="hover:text-[#142B45] cursor-pointer">
                    اطلب خدمة صيانة
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => onNavigate('register-customer')} className="hover:text-[#142B45] cursor-pointer">
                    إنشاء حساب عميل
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => onNavigate('register-technician')} className="hover:text-[#142B45] cursor-pointer">
                    انضم كفني
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => onNavigate('login')} className="hover:text-[#142B45] cursor-pointer">
                    تسجيل الدخول
                  </button>
                </li>
              </ul>
            </div>
            <div className="space-y-2.5 text-sm">
              <h4 className="font-display font-bold text-[#142B45]">التواصل</h4>
              <ul className="space-y-2 text-[#697586]">
                <li className="flex items-center gap-2">
                  <Mail className="h-4 w-4 text-[#19A7A1]" />
                  <span>support@sayanati.sa</span>
                </li>
                <li className="flex items-center gap-2 tabular-nums">
                  <Phone className="h-4 w-4 text-[#19A7A1]" />
                  <span dir="ltr">+966 11 000 4422</span>
                </li>
                <li className="flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-[#19A7A1]" />
                  <span>الرياض، المملكة العربية السعودية</span>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-10 pt-6 border-t border-[#E6EAEF] flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#697586]">
            <span>© {new Date().getFullYear()} صيانتي | SAYANATI</span>
            <span>السباكة · الكهرباء · التكييف</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
