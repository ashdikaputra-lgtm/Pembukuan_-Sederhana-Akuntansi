import React, { useEffect, useRef, useState } from 'react';
import { Camera, ImagePlus, Trash2, X } from 'lucide-react';

function compressImageToDataUrl(
  source: HTMLVideoElement | HTMLImageElement,
  maxWidth = 720
): string {
  const sw =
    source instanceof HTMLVideoElement
      ? source.videoWidth
      : source.naturalWidth;
  const sh =
    source instanceof HTMLVideoElement
      ? source.videoHeight
      : source.naturalHeight;
  if (!sw || !sh) return '';
  const scale = Math.min(1, maxWidth / sw);
  const w = Math.round(sw * scale);
  const h = Math.round(sh * scale);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  ctx.drawImage(source, 0, 0, w, h);
  return canvas.toDataURL('image/jpeg', 0.7);
}

export function ReceiptCamera({
  value,
  onChange,
  disabled,
}: {
  value?: string;
  onChange: (dataUrl: string | undefined) => void;
  disabled?: boolean;
}) {
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [previewOpen, setPreviewOpen] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  function stopStream() {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  }

  useEffect(() => {
    return () => stopStream();
  }, []);

  async function startCamera() {
    setCameraError('');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError(
        'Browser ini tidak mendukung akses kamera langsung. Gunakan tombol Unggah Foto.'
      );
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
      streamRef.current = stream;
      setCameraOpen(true);
      window.setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 60);
    } catch {
      setCameraError(
        'Izin kamera ditolak atau kamera tidak tersedia. Gunakan Unggah Foto sebagai alternatif.'
      );
    }
  }

  function closeCamera() {
    stopStream();
    setCameraOpen(false);
  }

  function capturePhoto() {
    if (!videoRef.current) return;
    const dataUrl = compressImageToDataUrl(videoRef.current);
    if (dataUrl) {
      onChange(dataUrl);
    }
    closeCamera();
  }

  function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const dataUrl = compressImageToDataUrl(img);
        if (dataUrl) onChange(dataUrl);
      };
      if (typeof reader.result === 'string') {
        img.src = reader.result;
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={disabled}
          onClick={cameraOpen ? closeCamera : startCamera}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 text-xs font-semibold text-[var(--ink)] hover:border-[var(--brand)] hover:text-[var(--brand)] disabled:opacity-45 cursor-pointer transition-colors"
        >
          <Camera className="w-3.5 h-3.5" aria-hidden="true" />
          {cameraOpen ? 'Tutup kamera' : 'Foto struk (kamera)'}
        </button>

        <button
          type="button"
          disabled={disabled}
          onClick={() => fileInputRef.current?.click()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 text-xs font-semibold text-[var(--ink)] hover:border-[var(--brand)] hover:text-[var(--brand)] disabled:opacity-45 cursor-pointer transition-colors"
        >
          <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
          Unggah gambar struk
        </button>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={handleFileUpload}
          className="hidden"
        />

        {value && (
          <button
            type="button"
            disabled={disabled}
            onClick={() => onChange(undefined)}
            className="inline-flex items-center gap-1 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1.5 text-xs font-semibold text-[var(--bad)] hover:border-[var(--bad)] cursor-pointer transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            Hapus foto
          </button>
        )}
      </div>

      {cameraError && (
        <p className="text-xs text-[var(--bad)] m-0">{cameraError}</p>
      )}

      {cameraOpen && (
        <div className="rounded-xl border border-[var(--line)] bg-black/90 p-3 flex flex-col gap-2 max-w-md">
          <video
            ref={videoRef}
            playsInline
            muted
            className="w-full rounded-lg bg-black max-h-64 object-contain"
          />
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={closeCamera}
              className="rounded-lg border border-white/30 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/10 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={capturePhoto}
              className="rounded-lg bg-[var(--accent)] px-3.5 py-1.5 text-xs font-bold text-[var(--accent-ink)] cursor-pointer"
            >
              Ambil foto struk
            </button>
          </div>
        </div>
      )}

      {value && (
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setPreviewOpen(true)}
            className="rounded-lg border border-[var(--line)] overflow-hidden w-16 h-16 shrink-0 cursor-pointer hover:border-[var(--brand)] transition-colors"
            title="Klik untuk memperbesar foto struk"
          >
            <img
              src={value}
              alt="Lampiran struk transaksi"
              className="w-full h-full object-cover"
            />
          </button>
          <span className="text-xs text-[var(--muted)]">
            Foto struk terlampir. Klik gambar untuk memperbesar.
          </span>
        </div>
      )}

      {previewOpen && value && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
          onClick={() => setPreviewOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Pratinjau foto struk"
        >
          <div
            className="relative max-w-xl w-full rounded-2xl bg-[var(--surface)] p-3 border border-[var(--line)]"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setPreviewOpen(false)}
              aria-label="Tutup pratinjau"
              className="absolute top-3 right-3 w-8 h-8 rounded-lg bg-black/60 text-white grid place-items-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            <img
              src={value}
              alt="Struk transaksi ukuran penuh"
              className="w-full max-h-[75vh] object-contain rounded-xl"
            />
          </div>
        </div>
      )}
    </div>
  );
}
