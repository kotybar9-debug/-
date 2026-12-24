import { useMemo, useRef, useState, useEffect } from 'react';
import { Bell, LogIn, Menu, Search, Store, User, Wrench, X } from 'lucide-react';
import {
  HARDWARE_STORES,
  SERVICE_CATEGORIES,
  TECHNICIANS,
} from '../../siyanati/mockData.ts';
import type {
  AppRole,
  ServiceCategory,
  ServiceId,
  SessionUser,
  StoreCategoryId,
  TechnicianProfile,
} from '../../siyanati/types.ts';
import { SERVICE_ICONS } from './ServiceIcons.tsx';

interface TopHeaderProps {
  role: AppRole;
  unreadCount: number;
  currentUser?: SessionUser | null;
  services?: ServiceCategory[];
  technicians?: TechnicianProfile[];
  onOpenMenu: () => void;
  onOpenAuth?: () => void;
  onOpenNotifications: () => void;
  onSelectService: (serviceId: ServiceId) => void;
  onSelectTechnician: (tech: TechnicianProfile) => void;
  onSelectStoreCategory: (categoryId: StoreCategoryId) => void;
  onGoHome: () => void;
}

export function TopHeader({
  role,
  unreadCount,
  currentUser = null,
  services = SERVICE_CATEGORIES,
  technicians = TECHNICIANS,
  onOpenMenu,
  onOpenAuth,
  onOpenNotifications,
  onSelectService,
  onSelectTechnician,
  onSelectStoreCategory,
  onGoHome,
}: TopHeaderProps) {
  const [query, setQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const searchWrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (searchWrapRef.current && !searchWrapRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return null;
    const matchedServices = services.filter(
      (s) => s.nameAr.includes(q) || s.shortDesc.includes(q) || s.issues.some((i) => i.includes(q)),
    );
    const techs = technicians.filter(
      (t) => t.nameAr.includes(q) || t.specialtyLabel.includes(q) || t.district.includes(q),
    );
    const stores = HARDWARE_STORES.filter(
      (st) => st.nameAr.includes(q) || st.district.includes(q),
    );
    return {
      services: matchedServices,
      techs,
      stores,
      total: matchedServices.length + techs.length + stores.length,
    };
  }, [query, services, technicians]);

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-[#EFE3E6] no-print">
      <div className="max-w-6xl mx-auto px-3 sm:px-6 lg:px-8 h-16 flex items-center gap-2.5 sm:gap-4">
        {/* Right side: Hamburger Menu + Brand */}
        <button
          type="button"
          onClick={onOpenMenu}
          aria-label="فتح القائمة"
          className="h-11 w-11 rounded-xl text-[#4A0714] hover:bg-[#F5E6E8] flex items-center justify-center shrink-0 transition-colors cursor-pointer"
        >
          <Menu className="h-5 w-5" strokeWidth={2} />
        </button>

        <button
          type="button"
          onClick={onGoHome}
          className="hidden sm:flex items-center shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#800020]/30 rounded-lg"
        >
          <span className="font-display text-xl font-extrabold text-[#800020] whitespace-nowrap">
            صيانتي
          </span>
        </button>

        {/* Center: Search Bar */}
        <div ref={searchWrapRef} className="relative flex-1 min-w-0">
          <div className="relative flex items-center">
            <Search
              className="h-4 w-4 text-[#800020]/70 absolute right-3.5 pointer-events-none"
              strokeWidth={2}
            />
            <input
              type="text"
              value={query}
              onFocus={() => setSearchFocused(true)}
              onChange={(e) => {
                setQuery(e.target.value);
                setSearchFocused(true);
              }}
              placeholder="ابحث عن خدمة، فني، أو محل..."
              className="w-full h-11 pr-10 pl-9 rounded-xl bg-[#FBF8F9] border border-[#EFE3E6] text-xs sm:text-sm text-[#241016] placeholder:text-[#8A7279] focus:outline-none focus:bg-white focus:border-[#800020] focus:ring-2 focus:ring-[#800020]/15 transition-colors"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="مسح البحث"
                className="h-7 w-7 rounded-lg absolute left-2 text-[#6E565D] hover:bg-[#F5E6E8] flex items-center justify-center cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {searchFocused && results && (
            <div className="absolute top-12 right-0 left-0 bg-white rounded-2xl border border-[#EFE3E6] shadow-xl shadow-[#4A0714]/10 max-h-80 overflow-y-auto z-50 animate-fade-in">
              {results.total === 0 ? (
                <p className="p-5 text-center text-sm text-[#6E565D]">
                  لا توجد نتائج مطابقة لـ «{query}»
                </p>
              ) : (
                <div className="divide-y divide-[#EFE3E6]">
                  {results.services.length > 0 && (
                    <div className="p-2.5">
                      <p className="px-2.5 py-1 text-[11px] font-bold text-[#800020]">
                        الخدمات
                      </p>
                      {results.services.map((s) => {
                        const Icon = SERVICE_ICONS[s.id];
                        return (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => {
                              setSearchFocused(false);
                              setQuery('');
                              onSelectService(s.id);
                            }}
                            className="w-full px-2.5 py-2.5 rounded-xl hover:bg-[#F5E6E8]/70 flex items-center gap-3 text-right cursor-pointer"
                          >
                            <span className="h-9 w-9 rounded-lg bg-[#800020] text-white flex items-center justify-center shrink-0">
                              <Icon className="h-4 w-4" />
                            </span>
                            <div className="min-w-0">
                              <p className="text-sm font-bold text-[#241016]">{s.nameAr}</p>
                              <p className="text-xs text-[#6E565D] truncate">{s.shortDesc}</p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {results.techs.length > 0 && (
                    <div className="p-2.5">
                      <p className="px-2.5 py-1 text-[11px] font-bold text-[#800020]">
                        الفنيون
                      </p>
                      {results.techs.map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => {
                            setSearchFocused(false);
                            setQuery('');
                            onSelectTechnician(t);
                          }}
                          className="w-full px-2.5 py-2.5 rounded-xl hover:bg-[#F5E6E8]/70 flex items-center gap-3 text-right cursor-pointer"
                        >
                          <span className="h-9 w-9 rounded-lg bg-[#F5E6E8] text-[#800020] flex items-center justify-center shrink-0">
                            <Wrench className="h-4 w-4" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-bold text-[#241016]">{t.nameAr}</p>
                            <p className="text-xs text-[#6E565D] truncate tabular-nums">
                              {t.specialtyLabel} · {t.rating.toFixed(1)} ★ · {t.distanceKm} كم
                            </p>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}

                  {results.stores.length > 0 && (
                    <div className="p-2.5">
                      <p className="px-2.5 py-1 text-[11px] font-bold text-[#1A365D]">
                        المحلات والمعارض
                      </p>
                      {results.stores.map((st) => (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => {
                            setSearchFocused(false);
                            setQuery('');
                            onSelectStoreCategory(st.categoryId);
                          }}
                          className="w-full px-2.5 py-2.5 rounded-xl hover:bg-[#1A365D]/5 flex items-center gap-3 text-right cursor-pointer"
                        >
                          <span className="h-9 w-9 rounded-lg bg-[#1A365D] text-white flex items-center justify-center shrink-0">
                            <Store className="h-4 w-4" />
                          </span>
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-[#241016]">{st.nameAr}</p>
                            <p className="text-xs text-[#6E565D] truncate">
                              {st.district} · توصيل {st.deliveryTime}
                            </p>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Left side: Notifications + Greeting Profile */}
        <button
          type="button"
          onClick={onOpenNotifications}
          aria-label="الإشعارات"
          className="relative h-11 w-11 rounded-xl text-[#4A0714] hover:bg-[#F5E6E8] flex items-center justify-center shrink-0 transition-colors cursor-pointer"
        >
          <Bell className="h-5 w-5" strokeWidth={1.9} />
          {unreadCount > 0 && (
            <span className="absolute top-1.5 left-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#800020] text-white text-[10px] font-bold flex items-center justify-center tabular-nums ring-2 ring-white">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </button>

        {!currentUser && onOpenAuth ? (
          <button
            type="button"
            onClick={onOpenAuth}
            className="h-10 px-3 rounded-xl bg-[#800020] hover:bg-[#6B0E23] text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer"
          >
            <LogIn className="h-4 w-4" />
            <span>دخول</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onOpenMenu}
            className="flex items-center gap-2.5 shrink-0 h-11 pl-1 pr-2 rounded-xl hover:bg-[#F5E6E8]/70 transition-colors cursor-pointer"
          >
            <div className="hidden md:flex flex-col text-right leading-tight">
              <span className="text-xs font-bold text-[#241016] whitespace-nowrap">
                {currentUser ? `أهلاً ${currentUser.nameAr.split(' ')[0]} 👋` : 'صباح الخير 👋'}
              </span>
              <span className="text-[11px] text-[#6E565D] whitespace-nowrap">
                {role === 'admin'
                  ? 'وضع الإدارة نشط'
                  : role === 'technician'
                    ? 'وضع الفني نشط'
                    : currentUser
                      ? `@${currentUser.username}`
                      : 'أهلاً بك'}
              </span>
            </div>
            <span className="h-9 w-9 rounded-full bg-gradient-to-br from-[#800020] to-[#4A0714] text-white flex items-center justify-center shrink-0">
              <User className="h-4 w-4" strokeWidth={2} />
            </span>
          </button>
        )}
      </div>
    </header>
  );
}
