export interface DetectedLocation {
  latitude: number;
  longitude: number;
  coordsLabel: string;
  addressLabel: string;
  city?: string;
  accuracyMeters?: number;
}

interface NominatimAddress {
  road?: string;
  pedestrian?: string;
  neighbourhood?: string;
  suburb?: string;
  city_district?: string;
  quarter?: string;
  city?: string;
  town?: string;
  village?: string;
  state?: string;
  country?: string;
}

interface NominatimResponse {
  display_name?: string;
  address?: NominatimAddress;
}

function buildArabicAddress(data: NominatimResponse | null, lat: number, lng: number): {
  label: string;
  city?: string;
} {
  const addr = data?.address;
  if (!addr) {
    return {
      label: data?.display_name?.split(',').slice(0, 3).join('، ').trim() || `موقعي الحالي (${lat.toFixed(5)}, ${lng.toFixed(5)})`,
    };
  }

  const streetPart = addr.road || addr.pedestrian;
  const areaPart = addr.neighbourhood || addr.quarter || addr.suburb || addr.city_district;
  const cityPart = addr.city || addr.town || addr.village || addr.state;

  const parts = [streetPart, areaPart, cityPart].filter(
    (p): p is string => Boolean(p && p.trim()),
  );

  // Deduplicate adjacent or repeated names
  const uniqueParts = parts.filter((p, idx) => parts.indexOf(p) === idx);

  if (uniqueParts.length === 0) {
    return {
      label:
        data?.display_name?.split(',').slice(0, 3).join('، ').trim() ||
        `موقعي الحالي (${lat.toFixed(5)}, ${lng.toFixed(5)})`,
      city: cityPart,
    };
  }

  return {
    label: uniqueParts.join('، '),
    city: cityPart,
  };
}

export async function reverseGeocodeArabic(
  lat: number,
  lng: number,
): Promise<{ label: string; city?: string }> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 7000);
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
      String(lat),
    )}&lon=${encodeURIComponent(String(lng))}&accept-language=ar&zoom=18`;
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
      },
    });
    if (!res.ok) throw new Error('Reverse geocode failed');
    const data = (await res.json()) as NominatimResponse;
    return buildArabicAddress(data, lat, lng);
  } catch {
    return {
      label: `موقعي الحالي (${lat.toFixed(5)}, ${lng.toFixed(5)})`,
    };
  } finally {
    window.clearTimeout(timer);
  }
}

export function getRealCurrentLocation(
  onCoordsReady?: (initial: DetectedLocation) => void,
): Promise<DetectedLocation> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      reject(new Error('متصفحك لا يدعم خدمة تحديد الموقع الجغرافي (GPS).'));
      return;
    }

    const requestPosition = (highAccuracy: boolean) => {
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          const latitude = pos.coords.latitude;
          const longitude = pos.coords.longitude;
          const accuracyMeters = Number.isFinite(pos.coords.accuracy)
            ? Math.round(pos.coords.accuracy)
            : undefined;
          const coordsLabel = `${latitude.toFixed(6)}, ${longitude.toFixed(6)}`;

          const initial: DetectedLocation = {
            latitude,
            longitude,
            coordsLabel,
            addressLabel: `موقعي الحالي (${latitude.toFixed(5)}, ${longitude.toFixed(5)})`,
            accuracyMeters,
          };
          onCoordsReady?.(initial);

          const geocoded = await reverseGeocodeArabic(latitude, longitude);
          resolve({
            ...initial,
            addressLabel: geocoded.label,
            city: geocoded.city,
          });
        },
        (err) => {
          // If high accuracy times out or is unavailable on desktop/indoor Wi-Fi, retry once with standard accuracy
          if (
            highAccuracy &&
            (err.code === err.TIMEOUT || err.code === err.POSITION_UNAVAILABLE)
          ) {
            requestPosition(false);
            return;
          }

          let message = 'تعذر الوصول إلى موقعك الحالي. يرجى اختيار الحي يدوياً أو المحاولة مرة أخرى.';
          if (err.code === err.PERMISSION_DENIED) {
            message =
              'تم رفض إذن الوصول للموقع. يرجى السماح للموقع بالوصول إلى GPS من إعدادات المتصفح ثم المحاولة مجدداً.';
          } else if (err.code === err.POSITION_UNAVAILABLE) {
            message = 'تعذر تحديد موقعك حالياً. تأكد من تفعيل خدمة الموقع (GPS) على جهازك.';
          } else if (err.code === err.TIMEOUT) {
            message = 'انتهت مهلة تحديد الموقع. حاول مجدداً أو تأكد من جودة الاتصال وإشارة GPS.';
          }
          reject(new Error(message));
        },
        {
          enableHighAccuracy: highAccuracy,
          timeout: highAccuracy ? 12000 : 10000,
          maximumAge: 0,
        },
      );
    };

    requestPosition(true);
  });
}
