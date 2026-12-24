import { useState } from 'react';
import { Download, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from './usePWAInstall.ts';

interface PWAInstallButtonProps {
  variant?: 'menu' | 'compact';
  onToast?: (msg: string) => void;
}

export function PWAInstallButton({ variant = 'menu', onToast }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  const handleClick = async () => {
    if (isInstallable) {
      const ok = await install();
      if (ok && onToast) onToast('تم تثبيت تطبيق صيانتي على جهازك بنجاح');
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      {variant === 'compact' ? (
        <button
          type="button"
          onClick={handleClick}
          className="h-9 px-3 rounded-lg bg-[#F5E6E8] hover:bg-[#EAD3D7] text-[#6B0E23] text-xs font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
        >
          <Download className="h-3.5 w-3.5" />
          <span>تثبيت</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={handleClick}
          className="w-full h-12 px-3.5 rounded-xl bg-[#F5E6E8] hover:bg-[#EAD3D7] flex items-center gap-3 text-sm font-bold text-[#6B0E23] cursor-pointer transition-colors"
        >
          <Download className="h-5 w-5 text-[#800020] shrink-0" />
          <span className="truncate">تثبيت التطبيق على الجوال</span>
        </button>
      )}

      {showGuide && (
        <div
          className="fixed inset-0 z-[60] bg-[#241016]/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in"
          onClick={() => setShowGuide(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm bg-white rounded-3xl overflow-hidden shadow-2xl animate-slide-up"
          >
            <div className="bg-gradient-to-l from-[#4A0714] to-[#800020] text-white px-5 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Smartphone className="h-5 w-5" />
                <h3 className="font-display text-base font-extrabold text-white">
                  تثبيت تطبيق صيانتي
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="إغلاق"
                className="h-8 w-8 rounded-lg bg-white/15 flex items-center justify-center cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-sm text-[#241016] leading-relaxed">
              {isIOS ? (
                <div className="space-y-2">
                  <p className="font-bold text-[#4A0714]">على أجهزة iPhone و iPad (Safari):</p>
                  <ol className="list-decimal pr-5 space-y-1.5 text-xs sm:text-sm text-[#6E565D]">
                    <li>اضغط على زر <strong>المشاركة (Share)</strong> أسفل المتصفح.</li>
                    <li>مرّر للأسفل واختر <strong>إضافة إلى الشاشة الرئيسية</strong>.</li>
                    <li>اضغط <strong>إضافة</strong> وسيظهر تطبيق صيانتي بأيقونته على شاشتك.</li>
                  </ol>
                </div>
              ) : (
                <div className="space-y-2">
                  <p className="font-bold text-[#4A0714]">التثبيت المباشر على Android (Chrome):</p>
                  <ol className="list-decimal pr-5 space-y-1.5 text-xs sm:text-sm text-[#6E565D]">
                    <li>افتح رابط التطبيق المنشور في متصفح <strong>Chrome</strong> خارج إطار المعاينة.</li>
                    <li>اضغط قائمة النقاط الثلاث <strong>⋮</strong> ثم <strong>تثبيت التطبيق</strong>.</li>
                    <li>يعمل التطبيق بملء الشاشة بدون شريط المتصفح وبأيقونة صيانتي العنابية.</li>
                  </ol>
                </div>
              )}

              <div className="p-3 rounded-xl bg-[#FBF8F9] border border-[#EFE3E6] text-xs text-[#6E565D]">
                <strong className="text-[#4A0714] block mb-1">لتحويله إلى ملف APK جاهز:</strong>
                بعد نشر التطبيق برابط HTTPS عام، الصق الرابط في موقع <strong>PWABuilder.com</strong> لتحميل حزمة <strong>Android APK</strong> الموقّعة مباشرة.
              </div>

              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="w-full h-11 rounded-xl bg-[#800020] hover:bg-[#6B0E23] text-white font-display font-bold text-sm cursor-pointer"
              >
                حسناً، فهمت
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 right-4 z-50 px-3.5 py-2 rounded-xl bg-[#4A0714] text-white text-xs font-bold shadow-lg flex items-center gap-2 no-print"
    >
      <WifiOff className="h-3.5 w-3.5 text-[#F5E6E8]" />
      <span>وضع عدم الاتصال — يتم عرض البيانات المحفوظة</span>
    </div>
  );
}
