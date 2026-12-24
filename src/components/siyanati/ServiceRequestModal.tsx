import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  AlertTriangle,
  Building2,
  Calendar,
  Camera,
  Clock,
  Home,
  Trash2,
  X,
} from 'lucide-react';
import { DEFAULT_PRICING_SETTINGS, SERVICE_CATEGORIES } from '../../siyanati/mockData.ts';
import {
  DISTRICT_PRESETS,
  formatSar,
  type BusinessLocation,
  type ClientType,
  type EmergencyLevel,
  type PlatformPricingSettings,
  type ServiceCategory,
  type ServiceId,
} from '../../siyanati/types.ts';
import type { CreateOrderInput } from '../../siyanati/useSiyanatiStore.ts';
import { MapLocationPicker, type SelectedMapLocation } from './MapLocationPicker.tsx';
import { SERVICE_ICONS } from './ServiceIcons.tsx';

interface ServiceRequestModalProps {
  open: boolean;
  initialServiceId: ServiceId;
  initialClientType?: ClientType;
  initialBusinessLocationId?: string;
  preferredTechnicianName?: string;
  businessLocations: BusinessLocation[];
  services?: ServiceCategory[];
  pricingSettings?: PlatformPricingSettings;
  onClose: () => void;
  onSubmit: (input: CreateOrderInput) => void;
}

export function ServiceRequestModal({
  open,
  initialServiceId,
  initialClientType = 'individual',
  initialBusinessLocationId,
  preferredTechnicianName,
  businessLocations,
  services = SERVICE_CATEGORIES,
  pricingSettings = DEFAULT_PRICING_SETTINGS,
  onClose,
  onSubmit,
}: ServiceRequestModalProps) {
  const safeServices = services.length > 0 ? services : SERVICE_CATEGORIES;
  const [serviceId, setServiceId] = useState<ServiceId>(
    safeServices.some((s) => s.id === initialServiceId) ? initialServiceId : safeServices[0].id,
  );
  const [clientType, setClientType] = useState<ClientType>(initialClientType);
  const [businessLocationId, setBusinessLocationId] = useState<string>(
    initialBusinessLocationId || businessLocations[0]?.id || '',
  );
  const activeService =
    safeServices.find((s) => s.id === serviceId) ?? safeServices[0];
  const [issueType, setIssueType] = useState<string>(activeService.issues[0]);
  const [emergencyLevel, setEmergencyLevel] = useState<EmergencyLevel>('emergency');
  const [scheduledDate, setScheduledDate] = useState('2026-12-26');
  const [scheduledTime, setScheduledTime] = useState('04:00 م');
  const [description, setDescription] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);
  const defaultPreset = DISTRICT_PRESETS[0];
  const [defaultLat, defaultLng] = defaultPreset.coords
    .split(',')
    .map((s) => Number(s.trim()));
  const [mapLocation, setMapLocation] = useState<SelectedMapLocation>({
    lat: defaultLat || 15.327,
    lng: defaultLng || 44.191,
    coordsLabel: defaultPreset.coords,
    cityLabel: defaultPreset.label,
  });
  const [street, setStreet] = useState('');
  const [landmark, setLandmark] = useState('');
  const [formError, setFormError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!open) return null;

  const handleChangeService = (nextId: ServiceId) => {
    setServiceId(nextId);
    const nextSvc = safeServices.find((s) => s.id === nextId);
    if (nextSvc) setIssueType(nextSvc.issues[0]);
  };

  const handlePhotoUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setFormError('');
    const remaining = Math.max(0, 4 - photos.length);
    if (remaining === 0) {
      setFormError('يمكنك إرفاق 4 صور كحد أقصى.');
      return;
    }
    files.slice(0, remaining).forEach((file) => {
      if (!file.type.startsWith('image/')) {
        setFormError('يرجى اختيار ملفات صور فقط.');
        return;
      }
      if (file.size > 5 * 1024 * 1024) {
        setFormError('حجم الصورة يجب ألا يتجاوز 5 ميجابايت.');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setPhotos((prev) => [...prev.slice(0, 3), reader.result as string]);
        }
      };
      reader.readAsDataURL(file);
    });
    e.target.value = '';
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!issueType) {
      setFormError('يرجى تحديد نوع المشكلة.');
      return;
    }
    if (clientType === 'business' && !businessLocationId) {
      setFormError('يرجى اختيار فرع المنشأة.');
      return;
    }
    const cleanStreet = street.trim();
    const cleanLandmark = landmark.trim();
    const labelParts = [
      cleanStreet || mapLocation.cityLabel,
      cleanLandmark ? `جوار: ${cleanLandmark}` : '',
    ].filter(Boolean);
    const finalLabel = labelParts.join(' — ');
    onSubmit({
      serviceId,
      clientType,
      businessLocationId: clientType === 'business' ? businessLocationId : undefined,
      issueType,
      emergencyLevel,
      scheduledDate: emergencyLevel === 'scheduled' ? scheduledDate : undefined,
      scheduledTime: emergencyLevel === 'scheduled' ? scheduledTime : undefined,
      description,
      photos,
      locationLabel: finalLabel,
      street: cleanStreet || undefined,
      landmark: cleanLandmark || undefined,
      coordinatesLabel: mapLocation.coordsLabel,
      preferredTechnicianName,
    });
  };

  const emergencyFactor = 1 + pricingSettings.emergencyPercent / 100;
  const businessFactor = 1 + pricingSettings.businessFactorPercent / 100;
  const estimatedBase =
    Math.round(
      (activeService.basePrice *
        (emergencyLevel === 'emergency' ? emergencyFactor : 1) *
        (clientType === 'business' ? businessFactor : 1)) /
        500,
    ) * 500;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#241016]/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-in"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="request-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-2xl bg-white rounded-t-3xl sm:rounded-3xl max-h-[92vh] flex flex-col overflow-hidden shadow-2xl shadow-[#4A0714]/25 animate-slide-up"
      >
        {/* Drag handle on mobile */}
        <div className="sm:hidden pt-3 pb-1 flex justify-center shrink-0">
          <span className="w-10 h-1.5 rounded-full bg-[#EFE3E6]" aria-hidden="true" />
        </div>

        {/* Header */}
        <div className="px-5 sm:px-6 py-4 border-b border-[#EFE3E6] flex items-center justify-between gap-3 shrink-0">
          <div>
            <h2
              id="request-modal-title"
              className="font-display text-lg sm:text-xl font-extrabold text-[#241016]"
            >
              طلب خدمة صيانة
            </h2>
            <p className="text-xs text-[#6E565D]">
              {preferredTechnicianName
                ? `طلب مباشر مع الفني: ${preferredTechnicianName}`
                : 'حدد تفاصيل المشكلة لتصلك عروض الفنيين المعتمدين فوراً'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="h-10 w-10 rounded-xl text-[#6E565D] hover:bg-[#F5E6E8] hover:text-[#4A0714] flex items-center justify-center cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-5">
          {formError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">
              {formError}
            </div>
          )}

          {/* 1. User Type Toggle */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-[#4A0714]">نوع العميل</label>
            <div className="grid grid-cols-2 gap-2.5 p-1.5 rounded-2xl bg-[#FBF8F9] border border-[#EFE3E6]">
              <button
                type="button"
                onClick={() => setClientType('individual')}
                className={`h-11 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 transition-all cursor-pointer ${
                  clientType === 'individual'
                    ? 'bg-[#800020] text-white shadow-sm'
                    : 'text-[#6E565D] hover:text-[#241016]'
                }`}
              >
                <Home className="h-4 w-4" />
                <span>فرد / منزل</span>
              </button>
              <button
                type="button"
                onClick={() => setClientType('business')}
                className={`h-11 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 transition-all cursor-pointer ${
                  clientType === 'business'
                    ? 'bg-[#800020] text-white shadow-sm'
                    : 'text-[#6E565D] hover:text-[#241016]'
                }`}
              >
                <Building2 className="h-4 w-4" />
                <span>منشأة / فندق / مطعم</span>
              </button>
            </div>
          </div>

          {/* Business Branch Picker */}
          {clientType === 'business' && (
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#4A0714]">الفرع / الموقع</label>
              <select
                value={businessLocationId}
                onChange={(e) => setBusinessLocationId(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl bg-white border border-[#E6D5D9] text-sm font-medium focus:outline-none focus:border-[#800020] focus:ring-2 focus:ring-[#800020]/15"
              >
                {businessLocations.map((loc) => (
                  <option key={loc.id} value={loc.id}>
                    {loc.nameAr} — {loc.district}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* 2. Service Category Chips */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-[#4A0714]">قسم الخدمة</label>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
              {safeServices.map((s) => {
                const Icon = SERVICE_ICONS[s.id];
                const selected = s.id === serviceId;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => handleChangeService(s.id)}
                    className={`rounded-xl p-2.5 flex flex-col items-center justify-center gap-1.5 text-center border transition-all cursor-pointer min-h-[70px] ${
                      selected
                        ? 'bg-[#800020] text-white border-[#800020] shadow-sm'
                        : 'bg-[#FBF8F9] text-[#241016] border-[#EFE3E6] hover:border-[#800020]/40'
                    }`}
                  >
                    <Icon className="h-4 w-4" strokeWidth={2} />
                    <span className="text-[11px] font-bold leading-tight">{s.nameAr}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. Issue Type Dropdown */}
          <div className="space-y-1.5">
            <label htmlFor="issue-type-select" className="text-xs font-bold text-[#4A0714]">
              نوع العطل / المشكلة
            </label>
            <select
              id="issue-type-select"
              value={issueType}
              onChange={(e) => setIssueType(e.target.value)}
              className="w-full h-11 px-3.5 rounded-xl bg-white border border-[#E6D5D9] text-sm font-medium focus:outline-none focus:border-[#800020] focus:ring-2 focus:ring-[#800020]/15"
            >
              {activeService.issues.map((issue) => (
                <option key={issue} value={issue}>
                  {issue}
                </option>
              ))}
            </select>
          </div>

          {/* 4. Emergency Level */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-[#4A0714]">مستوى الأهمية</label>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setEmergencyLevel('emergency')}
                className={`p-3 rounded-xl border text-right flex items-start gap-2.5 transition-all cursor-pointer ${
                  emergencyLevel === 'emergency'
                    ? 'bg-[#F5E6E8] border-[#800020] text-[#4A0714]'
                    : 'bg-white border-[#EFE3E6] text-[#6E565D] hover:border-[#800020]/30'
                }`}
              >
                <AlertTriangle
                  className={`h-4 w-4 mt-0.5 shrink-0 ${
                    emergencyLevel === 'emergency' ? 'text-[#800020]' : 'text-[#8A7279]'
                  }`}
                />
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-bold leading-tight">
                    عاجل فوراً - طوارئ
                  </p>
                  <p className="text-[11px] opacity-80 mt-0.5">وصول خلال 20–45 دقيقة</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setEmergencyLevel('scheduled')}
                className={`p-3 rounded-xl border text-right flex items-start gap-2.5 transition-all cursor-pointer ${
                  emergencyLevel === 'scheduled'
                    ? 'bg-[#F5E6E8] border-[#800020] text-[#4A0714]'
                    : 'bg-white border-[#EFE3E6] text-[#6E565D] hover:border-[#800020]/30'
                }`}
              >
                <Calendar
                  className={`h-4 w-4 mt-0.5 shrink-0 ${
                    emergencyLevel === 'scheduled' ? 'text-[#800020]' : 'text-[#8A7279]'
                  }`}
                />
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-bold leading-tight">مجدول</p>
                  <p className="text-[11px] opacity-80 mt-0.5">اختر اليوم والوقت المناسب</p>
                </div>
              </button>
            </div>

            {emergencyLevel === 'scheduled' && (
              <div className="grid grid-cols-2 gap-3 pt-1 animate-fade-in">
                <input
                  type="date"
                  value={scheduledDate}
                  onChange={(e) => setScheduledDate(e.target.value)}
                  className="h-11 px-3 rounded-xl border border-[#E6D5D9] text-sm tabular-nums focus:outline-none focus:border-[#800020]"
                />
                <select
                  value={scheduledTime}
                  onChange={(e) => setScheduledTime(e.target.value)}
                  className="h-11 px-3 rounded-xl border border-[#E6D5D9] text-sm focus:outline-none focus:border-[#800020]"
                >
                  <option>09:00 ص</option>
                  <option>12:00 م</option>
                  <option>04:00 م</option>
                  <option>07:30 م</option>
                </select>
              </div>
            )}
          </div>

          {/* 5. Description */}
          <div className="space-y-1.5">
            <label htmlFor="req-desc" className="text-xs font-bold text-[#4A0714]">
              وصف المشكلة
            </label>
            <textarea
              id="req-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="مثال: يوجد تسرب مياه مستمر أسفل حوض المطبخ منذ الصباح..."
              className="w-full p-3.5 rounded-xl bg-white border border-[#E6D5D9] text-sm placeholder:text-[#8A7279] focus:outline-none focus:border-[#800020] focus:ring-2 focus:ring-[#800020]/15"
            />
          </div>

          {/* 6. Photo Upload Preview */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-[#4A0714]">صور المشكلة (اختياري)</label>
              <span className="text-[11px] text-[#6E565D] tabular-nums">{photos.length} / 4</span>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              onChange={handlePhotoUpload}
              className="hidden"
            />

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="h-20 w-24 rounded-xl border-2 border-dashed border-[#D8BFC5] bg-[#FBF8F9] hover:border-[#800020] hover:bg-[#F5E6E8]/50 text-[#6B0E23] flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer"
              >
                <Camera className="h-5 w-5" />
                <span className="text-[11px] font-bold">إضافة صورة</span>
              </button>

              {photos.map((src, idx) => (
                <div
                  key={idx}
                  className="relative h-20 w-20 rounded-xl overflow-hidden border border-[#EFE3E6]"
                >
                  <img
                    src={src}
                    alt={`صورة المشكلة ${idx + 1}`}
                    className="h-full w-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => setPhotos((prev) => prev.filter((_, i) => i !== idx))}
                    aria-label="حذف الصورة"
                    className="absolute top-1 left-1 h-6 w-6 rounded-lg bg-[#4A0714]/80 text-white flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* 7. Interactive Google Map + Street & Landmark Picker */}
          {clientType === 'individual' && (
            <MapLocationPicker
              value={mapLocation}
              street={street}
              landmark={landmark}
              onChangeLocation={setMapLocation}
              onChangeStreet={setStreet}
              onChangeLandmark={setLandmark}
            />
          )}

          {/* Price Estimate Summary */}
          <div className="rounded-xl bg-[#F5E6E8]/70 border border-[#E6C7CD] px-4 py-3 flex items-center justify-between text-xs sm:text-sm">
            <span className="text-[#4A0714] font-semibold inline-flex items-center gap-1.5">
              <Clock className="h-4 w-4 text-[#800020]" />
              <span>التكلفة التقديرية المبدئية</span>
            </span>
            <span className="font-display font-extrabold text-[#4A0714] tabular-nums">
              {formatSar(estimatedBase)} تقريباً
            </span>
          </div>

          <button
            type="submit"
            className="w-full h-12 rounded-xl bg-gradient-to-l from-[#4A0714] via-[#6B0E23] to-[#800020] hover:from-[#6B0E23] hover:to-[#9B2226] text-white font-display font-extrabold text-sm sm:text-base shadow-md shadow-[#800020]/20 active:scale-[0.99] transition-all cursor-pointer"
          >
            إرسال طلب الصيانة
          </button>
        </form>
      </div>
    </div>
  );
}
