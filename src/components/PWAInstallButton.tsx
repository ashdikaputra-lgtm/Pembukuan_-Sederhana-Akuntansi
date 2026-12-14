import React, { useState } from 'react';
import { Download, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../lib/usePWAInstall';

export const PWAInstallButton: React.FC<{
  variant?: 'hero' | 'surface';
}> = ({ variant = 'hero' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => {
          void install();
        }}
        className={
          variant === 'hero'
            ? 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--accent)] text-[var(--accent-ink)] text-xs font-bold hover:brightness-105 whitespace-nowrap shrink-0 cursor-pointer transition-all shadow-sm'
            : 'inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[var(--brand)] text-[var(--brand-ink)] text-xs font-semibold hover:bg-[var(--brand-hover)] whitespace-nowrap shrink-0 cursor-pointer transition-colors'
        }
      >
        <Download className="w-3.5 h-3.5" aria-hidden="true" />
        <span>Instal Aplikasi</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={
            variant === 'hero'
              ? 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-black/25 border border-white/20 text-xs font-semibold text-white hover:bg-white/15 whitespace-nowrap shrink-0 cursor-pointer transition-colors'
              : 'inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[var(--line)] bg-[var(--soft)] text-xs font-semibold text-[var(--ink)] hover:border-[var(--brand)] whitespace-nowrap shrink-0 cursor-pointer transition-colors'
          }
        >
          <Smartphone className="w-3.5 h-3.5 text-[var(--accent)]" aria-hidden="true" />
          <span>Instal di iOS</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
            onClick={() => setShowIOSGuide(false)}
            role="dialog"
            aria-modal="true"
            aria-label="Panduan instalasi iOS"
          >
            <div
              className="w-full max-w-sm rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 shadow-xl text-[var(--ink)]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-2">
                <h3 className="font-head text-base font-bold m-0">
                  Instal di iPhone / iPad
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Tutup panduan"
                  className="p-1 rounded-lg text-[var(--muted)] hover:text-[var(--ink)] cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
              <ol className="mt-3 pl-4 text-xs sm:text-sm text-[var(--muted)] flex flex-col gap-2">
                <li>
                  Ketuk tombol <strong className="text-[var(--ink)]">Bagikan (Share)</strong> di bilah Safari.
                </li>
                <li>
                  Gulir ke bawah lalu pilih{' '}
                  <strong className="text-[var(--ink)]">Tambah ke Layar Utama (Add to Home Screen)</strong>.
                </li>
                <li>
                  Ketuk <strong className="text-[var(--ink)]">Tambah</strong> agar ikon aplikasi muncul di layar utama dan bisa dipakai offline.
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 w-full rounded-lg bg-[var(--brand)] py-2 text-xs font-semibold text-[var(--brand-ink)] hover:bg-[var(--brand-hover)] cursor-pointer"
              >
                Mengerti
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white shadow-lg"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>Mode Offline — Aplikasi berjalan dari cache & data lokal.</span>
    </div>
  );
};
