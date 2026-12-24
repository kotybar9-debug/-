import { useEffect, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  Map as GoogleMap,
  Pin,
  useMap,
  type MapMouseEvent,
} from '@vis.gl/react-google-maps';
import { Check, ExternalLink, Loader2, LocateFixed, MapPin, Navigation } from 'lucide-react';
import { DISTRICT_PRESETS } from '../../siyanati/types.ts';
import { getRealCurrentLocation } from '../../lib/geolocation.ts';

export interface SelectedMapLocation {
  lat: number;
  lng: number;
  coordsLabel: string;
  cityLabel: string;
  accuracyMeters?: number;
}

interface MapLocationPickerProps {
  value: SelectedMapLocation;
  street: string;
  landmark: string;
  onChangeLocation: (next: SelectedMapLocation) => void;
  onChangeStreet: (val: string) => void;
  onChangeLandmark: (val: string) => void;
}

const MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';
const DEFAULT_ZOOM = 15;

function MapCameraSync({ center, panNonce }: { center: { lat: number; lng: number }; panNonce: number }) {
  const map = useMap();

  useEffect(() => {
    if (!map || panNonce === 0) return;
    map.panTo(center);
    if ((map.getZoom() ?? 0) < 15) {
      map.setZoom(16);
    }
  }, [map, center.lat, center.lng, panNonce]);

  return null;
}

function InteractiveMapCanvas({
  position,
  panNonce,
  onPickPosition,
}: {
  position: { lat: number; lng: number };
  panNonce: number;
  onPickPosition: (lat: number, lng: number) => void;
}) {
  const handleMapClick = (ev: MapMouseEvent) => {
    const latLng = ev.detail.latLng;
    if (!latLng) return;
    onPickPosition(latLng.lat, latLng.lng);
  };

  const handleMarkerDragEnd = (ev: { latLng?: { lat: () => number; lng: () => number } | null }) => {
    const latLng = ev.latLng;
    if (!latLng) return;
    onPickPosition(latLng.lat(), latLng.lng());
  };

  return (
    <GoogleMap
      mapId="DEMO_MAP_ID"
      internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
      defaultCenter={position}
      defaultZoom={DEFAULT_ZOOM}
      gestureHandling="greedy"
      streetViewControl={false}
      mapTypeControl={false}
      fullscreenControl={false}
      onClick={handleMapClick}
      className="h-full w-full"
    >
      <MapCameraSync center={position} panNonce={panNonce} />
      <AdvancedMarker
        position={position}
        draggable
        onDragEnd={handleMarkerDragEnd}
        title="اسحب الدبوس لتحديد موقعك بدقة"
      >
        <Pin
          background="#800020"
          borderColor="#4A0714"
          glyphColor="#FFFFFF"
          scale={1.15}
        />
      </AdvancedMarker>
    </GoogleMap>
  );
}

export function MapLocationPicker({
  value,
  street,
  landmark,
  onChangeLocation,
  onChangeStreet,
  onChangeLandmark,
}: MapLocationPickerProps) {
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsConfirmed, setGpsConfirmed] = useState(false);
  const [gpsError, setGpsError] = useState('');
  const [panNonce, setPanNonce] = useState(0);

  const selectedPresetIdx = Math.max(
    0,
    DISTRICT_PRESETS.findIndex((p) => p.label === value.cityLabel),
  );

  const handlePickFromMap = (lat: number, lng: number) => {
    setGpsError('');
    onChangeLocation({
      ...value,
      lat,
      lng,
      coordsLabel: `${lat.toFixed(6)}, ${lng.toFixed(6)}`,
      accuracyMeters: undefined,
    });
    setGpsConfirmed(true);
  };

  const handlePresetChange = (idx: number) => {
    const preset = DISTRICT_PRESETS[idx];
    if (!preset) return;
    const [latStr, lngStr] = preset.coords.split(',').map((s) => s.trim());
    const lat = Number(latStr);
    const lng = Number(lngStr);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
    setGpsError('');
    setGpsConfirmed(false);
    onChangeLocation({
      lat,
      lng,
      coordsLabel: `${lat.toFixed(6)}, ${lng.toFixed(6)}`,
      cityLabel: preset.label,
      accuracyMeters: undefined,
    });
    setPanNonce((n) => n + 1);
  };

  const handleRealGps = async () => {
    setGpsLoading(true);
    setGpsConfirmed(false);
    setGpsError('');
    try {
      const detected = await getRealCurrentLocation((initial) => {
        onChangeLocation({
          lat: initial.latitude,
          lng: initial.longitude,
          coordsLabel: initial.coordsLabel,
          cityLabel: value.cityLabel,
          accuracyMeters: initial.accuracyMeters,
        });
        setPanNonce((n) => n + 1);
      });

      onChangeLocation({
        lat: detected.latitude,
        lng: detected.longitude,
        coordsLabel: detected.coordsLabel,
        cityLabel: detected.city || value.cityLabel,
        accuracyMeters: detected.accuracyMeters,
      });

      if (!street.trim() && detected.addressLabel && !detected.addressLabel.startsWith('موقعي الحالي')) {
        onChangeStreet(detected.addressLabel);
      }

      setPanNonce((n) => n + 1);
      setGpsConfirmed(true);
    } catch (err) {
      setGpsError(
        err instanceof Error
          ? err.message
          : 'تعذر تحديد موقعك الحالي. يمكنك الضغط مباشرة على الخريطة أو اختيار الحي يدوياً.',
      );
      setGpsConfirmed(false);
    } finally {
      setGpsLoading(false);
    }
  };

  return (
    <div className="space-y-3">
      {/* Section Header + GPS Button */}
      <div className="flex items-center justify-between gap-2">
        <label className="text-xs font-bold text-[#4A0714] inline-flex items-center gap-1.5">
          <MapPin className="h-3.5 w-3.5 text-[#800020]" />
          <span>الموقع والعنوان على الخريطة</span>
        </label>
        <button
          type="button"
          onClick={handleRealGps}
          disabled={gpsLoading}
          className="text-xs font-bold text-[#800020] hover:text-[#4A0714] disabled:opacity-60 inline-flex items-center gap-1 cursor-pointer"
        >
          {gpsLoading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : gpsConfirmed ? (
            <Check className="h-3.5 w-3.5 text-emerald-700" />
          ) : (
            <LocateFixed className="h-3.5 w-3.5" />
          )}
          <span>{gpsLoading ? 'جاري تحديد الموقع...' : 'تحديد موقعي الحالي'}</span>
        </button>
      </div>

      {gpsError && (
        <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-[11px] font-semibold leading-relaxed">
          {gpsError}
        </div>
      )}

      {/* District Preset Quick Jump */}
      <div className="flex items-center gap-2 rounded-xl border border-[#EFE3E6] bg-[#FBF8F9] px-3 h-10">
        <Navigation className="h-3.5 w-3.5 text-[#800020] shrink-0" />
        <span className="text-[11px] font-semibold text-[#6E565D] shrink-0">المدينة / الحي:</span>
        <select
          value={selectedPresetIdx}
          onChange={(e) => handlePresetChange(Number(e.target.value))}
          className="flex-1 bg-transparent text-xs font-bold text-[#241016] focus:outline-none cursor-pointer"
        >
          {DISTRICT_PRESETS.map((p, idx) => (
            <option key={p.label} value={idx}>
              {p.label}
            </option>
          ))}
        </select>
      </div>

      {/* Interactive Google Map */}
      <div className="space-y-1.5">
        <div className="relative h-56 sm:h-64 w-full rounded-2xl overflow-hidden border border-[#E6D5D9] bg-[#F5E6E8]/40">
          {MAPS_API_KEY ? (
            <APIProvider apiKey={MAPS_API_KEY} language="ar" region="YE">
              <InteractiveMapCanvas
                position={{ lat: value.lat, lng: value.lng }}
                panNonce={panNonce}
                onPickPosition={handlePickFromMap}
              />
            </APIProvider>
          ) : (
            <div className="h-full w-full flex flex-col items-center justify-center p-4 text-center text-xs text-[#6E565D] gap-1.5">
              <MapPin className="h-6 w-6 text-[#800020]" />
              <p className="font-bold text-[#4A0714]">تعذر تحميل الخريطة التفاعلية حالياً</p>
              <p>يمكنك كتابة الشارع والمعلم البارز أو الضغط على زر تحديد موقعي الحالي.</p>
            </div>
          )}

          {/* Subtle hint pill overlaid cleanly at bottom of map */}
          <div className="pointer-events-none absolute bottom-2 right-2 left-2 flex justify-center">
            <span className="px-3 py-1 rounded-full bg-[#241016]/80 backdrop-blur-xs text-white text-[10px] sm:text-[11px] font-semibold shadow-sm">
              اضغط على الخريطة أو اسحب الدبوس لتحديد الموقع بدقة
            </span>
          </div>
        </div>

        {/* Coordinates & External Link Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] text-[#6E565D]">
          <span className="tabular-nums" dir="ltr">
            {value.coordsLabel}
            {value.accuracyMeters ? ` (±${value.accuracyMeters}m)` : ''}
          </span>
          <a
            href={`https://www.google.com/maps?q=${value.lat},${value.lng}`}
            target="_blank"
            rel="noopener noreferrer"
            className="font-bold text-[#1A365D] hover:underline inline-flex items-center gap-1"
          >
            <span>فتح في خرائط Google</span>
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      </div>

      {/* Street & Landmark Inputs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div className="space-y-1">
          <label htmlFor="req-street" className="text-[11px] font-bold text-[#4A0714]">
            اسم الشارع / الحي
          </label>
          <input
            id="req-street"
            type="text"
            value={street}
            onChange={(e) => onChangeStreet(e.target.value)}
            placeholder="مثال: شارع حدة، تقاطع شارع إيران"
            className="w-full h-10 px-3 rounded-xl bg-white border border-[#E6D5D9] text-xs sm:text-sm text-[#241016] placeholder:text-[#8A7279] focus:outline-none focus:border-[#800020] focus:ring-2 focus:ring-[#800020]/15"
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="req-landmark" className="text-[11px] font-bold text-[#4A0714]">
            جوار معلم بارز
          </label>
          <input
            id="req-landmark"
            type="text"
            value={landmark}
            onChange={(e) => onChangeLandmark(e.target.value)}
            placeholder="مثال: جوار مسجد الصالح أو أمام مستشفى الثورة"
            className="w-full h-10 px-3 rounded-xl bg-white border border-[#E6D5D9] text-xs sm:text-sm text-[#241016] placeholder:text-[#8A7279] focus:outline-none focus:border-[#800020] focus:ring-2 focus:ring-[#800020]/15"
          />
        </div>
      </div>
    </div>
  );
}
