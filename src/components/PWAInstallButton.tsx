import React, { useState } from 'react';
import { Download } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  onFallbackClick: () => void;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ onFallbackClick }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    if (isIOS) {
      setShowIOSGuide(true);
      return;
    }
    onFallbackClick();
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className="inline-flex items-center gap-2 min-h-[40px] px-4 py-2 rounded-lg bg-amber-500 text-slate-950 text-xs font-semibold hover:bg-amber-400 active:scale-[0.98] transition-all whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
      >
        <Download className="w-3.5 h-3.5" />
        {isInstallable ? 'Uygulamayı Kur' : 'APK ve İndir'}
      </button>

      {showIOSGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ios-install-title"
        >
          <div className="w-full max-w-sm rounded-2xl bg-slate-900 border border-slate-700 p-6">
            <h3 id="ios-install-title" className="font-display text-lg font-semibold text-slate-50">
              iPhone / iPad Kurulumu
            </h3>
            <p className="mt-2.5 text-sm text-slate-300 leading-relaxed">
              1. Safari araç çubuğundaki <strong>Paylaş</strong> düğmesine dokun.
              <br />
              2. Aşağı kaydırıp <strong>Ana Ekrana Ekle</strong> seçeneğine dokun.
            </p>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="mt-5 w-full min-h-[44px] rounded-xl bg-amber-500 text-slate-950 font-semibold text-sm hover:bg-amber-400 transition-colors"
            >
              Tamam
            </button>
          </div>
        </div>
      )}
    </>
  );
};
