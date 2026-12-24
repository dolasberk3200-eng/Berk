import React, { useState } from 'react';
import { Check, Download, FileCode2, FolderArchive, Smartphone } from 'lucide-react';
import { downloadApkBuildKitZip } from '../game/apkKitGenerator';
import { downloadStandaloneGameHtml } from '../game/standaloneHtml';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const DownloadPanel: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [kitStatus, setKitStatus] = useState<'idle' | 'building' | 'done'>('idle');
  const [htmlStatus, setHtmlStatus] = useState<'idle' | 'done'>('idle');
  const [showInstallHelp, setShowInstallHelp] = useState(false);

  const handleDownloadKit = async () => {
    setKitStatus('building');
    try {
      await downloadApkBuildKitZip();
      setKitStatus('done');
      setTimeout(() => setKitStatus('idle'), 3000);
    } catch {
      setKitStatus('idle');
    }
  };

  const handleDownloadHtml = () => {
    downloadStandaloneGameHtml();
    setHtmlStatus('done');
    setTimeout(() => setHtmlStatus('idle'), 3000);
  };

  const handleInstallClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowInstallHelp((prev) => !prev);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Honest explanation regarding binary APK compilation */}
      <div className="rounded-xl bg-slate-900/65 border border-slate-700/60 p-4">
        <div className="text-sm font-semibold text-slate-100">Android APK hakkında</div>
        <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
          Bu web ortamında Java ve Android SDK bulunmadığı için doğrudan imzalı bir{' '}
          <span className="font-mono text-slate-100">.apk</span> dosyası derlenemiyor. Bozuk veya
          sahte bir dosya yerine aşağıdan hemen oynayabileceğin ve gerçek APK üretebileceğin 3
          çalışan seçenek hazırlandı.
        </p>
      </div>

      {/* Option 1: Capacitor + GitHub Actions APK Build Kit */}
      <div className="pb-5 border-b border-slate-700/50">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-100">01. APK Derleme Paketi (.zip)</h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-400">
              Capacitor projesi, oyun dosyası ve otomatik GitHub Actions iş akışı. GitHub&apos;a
              yükleyince yaklaşık 2 dakikada gerçek, kurulabilir{' '}
              <span className="font-mono text-slate-200">app-debug.apk</span> üretir.
            </p>
          </div>
          <FolderArchive className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
        </div>
        <button
          type="button"
          onClick={handleDownloadKit}
          disabled={kitStatus === 'building'}
          className="mt-3.5 w-full inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl bg-amber-500 text-slate-950 font-semibold text-sm hover:bg-amber-400 active:scale-[0.98] disabled:opacity-60 transition-all whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
        >
          {kitStatus === 'done' ? (
            <>
              <Check className="w-4 h-4" />
              Paket İndirildi
            </>
          ) : kitStatus === 'building' ? (
            'Hazırlanıyor...'
          ) : (
            <>
              <Download className="w-4 h-4" />
              APK Paketini İndir (.zip)
            </>
          )}
        </button>
      </div>

      {/* Option 2: Direct PWA Install */}
      <div className="pb-5 border-b border-slate-700/50">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-100">02. Telefona Uygulama Olarak Kur</h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-400">
              APK beklemeden tam ekran ve çevrimdışı çalışan uygulama simgesini ana ekrana ekler.
            </p>
          </div>
          <Smartphone className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
        </div>

        {isInstalled ? (
          <div className="mt-3.5 flex items-center gap-2 text-xs font-medium text-emerald-400">
            <Check className="w-4 h-4" />
            Uygulama olarak kurulu
          </div>
        ) : (
          <>
            <button
              type="button"
              onClick={handleInstallClick}
              className="mt-3.5 w-full inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-800 border border-slate-600/70 text-slate-100 font-medium text-sm hover:bg-slate-700 active:scale-[0.98] transition-all whitespace-nowrap focus-visible:outline-2 focus-visible:outline-amber-400"
            >
              <Smartphone className="w-4 h-4" />
              {isInstallable ? 'Ana Ekrana Kur' : 'Kurulum Adımlarını Göster'}
            </button>

            {showInstallHelp && !isInstallable && (
              <div className="mt-3 text-xs leading-relaxed text-slate-300 bg-slate-900/55 border border-slate-700/50 rounded-lg p-3">
                {isIOS ? (
                  <>
                    1. Safari&apos;de <strong>Paylaş</strong> simgesine dokun.
                    <br />
                    2. <strong>Ana Ekrana Ekle</strong> seçeneğini seç.
                  </>
                ) : (
                  <>
                    1. Chrome menüsünü (üç nokta) aç.
                    <br />
                    2. <strong>Ana ekrana ekle</strong> veya <strong>Uygulamayı yükle</strong>{' '}
                    seçeneğine dokun.
                  </>
                )}
              </div>
            )}
          </>
        )}
      </div>

      {/* Option 3: Standalone Offline HTML */}
      <div>
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-100">03. Tek Dosya Çevrimdışı Oyun</h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-400">
              İnternetsiz çalışan, tek dosyalık <span className="font-mono text-slate-200">kule-oyunu.html</span>{' '}
              sürümü. Her cihazda tarayıcıyla açılır.
            </p>
          </div>
          <FileCode2 className="w-4 h-4 text-slate-300 shrink-0 mt-0.5" aria-hidden="true" />
        </div>
        <button
          type="button"
          onClick={handleDownloadHtml}
          className="mt-3.5 w-full inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-800 border border-slate-600/70 text-slate-100 font-medium text-sm hover:bg-slate-700 active:scale-[0.98] transition-all whitespace-nowrap focus-visible:outline-2 focus-visible:outline-amber-400"
        >
          {htmlStatus === 'done' ? (
            <>
              <Check className="w-4 h-4" />
              HTML İndirildi
            </>
          ) : (
            <>
              <Download className="w-4 h-4" />
              Oyunu İndir (.html)
            </>
          )}
        </button>
      </div>

      {/* Clean unboxed metadata footer */}
      <div className="pt-2 flex items-center gap-2 text-xs text-slate-400">
        <span>Çevrimdışı</span>
        <span aria-hidden="true">·</span>
        <span>Reklamsız</span>
        <span aria-hidden="true">·</span>
        <span>Tek Dosya</span>
      </div>
    </div>
  );
};
