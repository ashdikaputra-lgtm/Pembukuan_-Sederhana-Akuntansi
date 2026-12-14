import React, { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';

interface SplashScreenProps {
  logoSrc: string;
  companyName: string;
  tagline: string;
  durationMs?: number;
  onFinish: () => void;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({
  logoSrc,
  companyName,
  tagline,
  durationMs = 2500,
  onFinish,
}) => {
  const [closing, setClosing] = useState(false);
  const [logoFailed, setLogoFailed] = useState(false);
  const [progressStarted, setProgressStarted] = useState(false);

  useEffect(() => {
    const raf = window.requestAnimationFrame(() => setProgressStarted(true));
    const fadeTimer = window.setTimeout(() => setClosing(true), durationMs);
    const doneTimer = window.setTimeout(onFinish, durationMs + 380);
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
    };
  }, [durationMs, onFinish]);

  function handleSkip() {
    setClosing(true);
    window.setTimeout(onFinish, 220);
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Membuka ${companyName}`}
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-between px-6 py-10 text-white select-none overflow-hidden transition-opacity duration-300 motion-reduce:transition-none ${
        closing ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      style={{
        background:
          'linear-gradient(160deg, #092c7a 0%, #0d47c9 52%, #395ef5 100%)',
      }}
    >
      {/* Latar ilustrasi vektor akuntansi lembut (non-teks) */}
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 w-full h-full opacity-[0.11]"
        viewBox="0 0 430 840"
        preserveAspectRatio="xMidYMid slice"
      >
        {/* Kalkulator di kiri atas */}
        <g transform="translate(26 44) rotate(-12)">
          <rect
            x="0"
            y="0"
            width="136"
            height="174"
            rx="18"
            fill="none"
            stroke="#ffffff"
            strokeWidth="6"
          />
          <rect x="18" y="20" width="100" height="34" rx="8" fill="#ffffff" />
          <rect x="18" y="72" width="26" height="22" rx="5" fill="#ffffff" />
          <rect x="55" y="72" width="26" height="22" rx="5" fill="#ffffff" />
          <rect x="92" y="72" width="26" height="22" rx="5" fill="#ffffff" />
          <rect x="18" y="104" width="26" height="22" rx="5" fill="#ffffff" />
          <rect x="55" y="104" width="26" height="22" rx="5" fill="#ffffff" />
          <rect x="92" y="104" width="26" height="54" rx="5" fill="#ffc425" />
          <rect x="18" y="136" width="63" height="22" rx="5" fill="#ffffff" />
        </g>

        {/* Grafik batang naik di kanan atas */}
        <g transform="translate(256 68) rotate(10)">
          <rect
            x="0"
            y="0"
            width="150"
            height="138"
            rx="16"
            fill="none"
            stroke="#ffffff"
            strokeWidth="6"
          />
          <rect x="24" y="74" width="20" height="40" rx="4" fill="#ffffff" />
          <rect x="58" y="54" width="20" height="60" rx="4" fill="#ffffff" />
          <rect x="92" y="34" width="20" height="80" rx="4" fill="#ffc425" />
          <path
            d="M22 62 L58 40 L84 44 L120 18"
            fill="none"
            stroke="#ffffff"
            strokeWidth="5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>

        {/* Buku besar terbuka di bagian bawah */}
        <g transform="translate(25 600)">
          <path
            d="M190 42 C140 16, 70 16, 12 38 L12 195 C70 173, 140 173, 190 198 C240 173, 310 173, 368 195 L368 38 C310 16, 240 16, 190 42 Z"
            fill="none"
            stroke="#ffffff"
            strokeWidth="6"
            strokeLinejoin="round"
          />
          <line
            x1="190"
            y1="42"
            x2="190"
            y2="198"
            stroke="#ffffff"
            strokeWidth="5"
          />
          <line
            x1="44"
            y1="78"
            x2="156"
            y2="72"
            stroke="#ffffff"
            strokeWidth="5"
            strokeLinecap="round"
          />
          <line
            x1="44"
            y1="106"
            x2="156"
            y2="100"
            stroke="#ffffff"
            strokeWidth="5"
            strokeLinecap="round"
          />
          <line
            x1="224"
            y1="72"
            x2="336"
            y2="78"
            stroke="#ffffff"
            strokeWidth="5"
            strokeLinecap="round"
          />
          <line
            x1="224"
            y1="100"
            x2="336"
            y2="106"
            stroke="#ffc425"
            strokeWidth="5"
            strokeLinecap="round"
          />
        </g>
      </svg>

      {/* Penyeimbang ruang atas */}
      <div className="h-10" aria-hidden="true" />

      {/* Konten utama tengah */}
      <div className="relative z-10 flex flex-col items-center text-center max-w-md w-full">
        <div
          className={`w-28 h-28 sm:w-32 sm:h-32 rounded-3xl bg-white p-1.5 border-[3px] border-[var(--accent)] shadow-2xl overflow-hidden flex items-center justify-center transition-transform duration-500 motion-reduce:transition-none ${
            progressStarted ? 'scale-100' : 'scale-90'
          }`}
        >
          {!logoFailed ? (
            <img
              src={logoSrc}
              alt={`Logo ${companyName}`}
              referrerPolicy="no-referrer"
              onError={() => setLogoFailed(true)}
              className="w-full h-full object-contain rounded-2xl"
            />
          ) : (
            <svg
              className="w-full h-full"
              viewBox="0 0 64 64"
              aria-hidden="true"
            >
              <rect width="64" height="64" rx="14" fill="#092c7a" />
              <path d="M16 20c6-2.5 11-2 16 1.5V46c-5-3-10-3.5-16-1.5V20z" fill="#ffffff" />
              <path d="M48 20c-6-2.5-11-2-16 1.5V46c5-3 10-3.5 16-1.5V20z" fill="#ffc425" />
            </svg>
          )}
        </div>

        <h1
          className="mt-6 font-head text-2xl sm:text-3xl font-extrabold tracking-tight text-white leading-tight m-0"
          style={{ textWrap: 'balance' }}
        >
          {companyName}
        </h1>

        <p className="mt-2 text-sm sm:text-base font-semibold text-[#ffd769] m-0">
          Akuntansi UMKM & Pembelajaran
        </p>

        <p
          className="mt-2.5 text-xs sm:text-sm text-blue-100/90 leading-relaxed m-0 max-w-sm"
          style={{ textWrap: 'balance' }}
        >
          {tagline}
        </p>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-2 text-xs text-blue-100/80">
          <span>Jurnal Berimbang</span>
          <span aria-hidden="true">·</span>
          <span>Laporan PDF & Word</span>
          <span aria-hidden="true">·</span>
          <span>Offline Ready</span>
        </div>

        {/* Bilah progres jeda pembuka 2.5 detik */}
        <div
          aria-hidden="true"
          className="mt-6 w-48 h-1.5 rounded-full bg-white/20 overflow-hidden"
        >
          <div
            className="h-full w-full rounded-full bg-[var(--accent)] origin-left motion-reduce:transition-none"
            style={{
              transform: progressStarted ? 'scaleX(1)' : 'scaleX(0.08)',
              transitionProperty: 'transform',
              transitionDuration: `${durationMs}ms`,
              transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
            }}
          />
        </div>
      </div>

      {/* Tombol lewati di area jangkauan ibu jari */}
      <div className="relative z-10 w-full flex justify-center">
        <button
          type="button"
          onClick={handleSkip}
          className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 px-6 py-2.5 text-xs sm:text-sm font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
        >
          <span>Mulai Sekarang</span>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};
