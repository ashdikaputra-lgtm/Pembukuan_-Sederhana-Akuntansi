import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Building,
  CheckCircle2,
  DatabaseBackup,
  Download,
  ImagePlus,
  ListTree,
  Plus,
  RotateCcw,
  Smartphone,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  AKUN,
  Account,
  AccountType,
  JournalEntry,
  StoreState,
} from '../lib/accounting';
import {
  BusinessProfile,
  OperationsState,
  TaxConfig,
} from '../lib/operations';
import { AuditLogEntry, TeamMember } from '../lib/team';
import { usePWAInstall } from '../lib/usePWAInstall';
import { PWAInstallButton } from './PWAInstallButton';

export interface BackupPayload {
  app: string;
  version: number;
  exportedAt: string;
  store: StoreState;
  ops: OperationsState;
  team: TeamMember[];
  auditLogs: AuditLogEntry[];
}

const TIPE_LABELS: Record<AccountType, string> = {
  aset: 'Aset (Harta)',
  kewajiban: 'Kewajiban (Utang)',
  modal: 'Modal',
  prive: 'Prive (Pengambilan Pemilik)',
  pendapatan: 'Pendapatan',
  beban: 'Beban (Pengeluaran)',
};

const TIPE_PREFIX: Record<AccountType, string> = {
  aset: '1-1',
  kewajiban: '2-1',
  modal: '3-1',
  prive: '3-1',
  pendapatan: '4-1',
  beban: '5-1',
};

function suggestCode(type: AccountType, accounts: Account[]): string {
  const prefix = TIPE_PREFIX[type];
  const existing = new Set(accounts.map((a) => a.k));
  for (let i = 1; i <= 99; i++) {
    const code = `${prefix}${String(i).padStart(2, '0')}`;
    if (!existing.has(code)) return code;
  }
  return `${prefix}99`;
}

function resizeLogoToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const size = 192;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas tidak tersedia'));
          return;
        }
        ctx.clearRect(0, 0, size, size);
        const scale = Math.min(size / img.width, size / img.height);
        const w = img.width * scale;
        const h = img.height * scale;
        ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
        resolve(canvas.toDataURL('image/png'));
      };
      img.onerror = () => reject(new Error('File gambar tidak valid'));
      if (typeof reader.result === 'string') img.src = reader.result;
    };
    reader.onerror = () => reject(new Error('Gagal membaca file'));
    reader.readAsDataURL(file);
  });
}

export function PengaturanView({
  store,
  ops,
  team,
  auditLogs,
  allAccounts,
  canManageSettings,
  canRestore,
  onSaveProfile,
  onAddCustomAccount,
  onDeleteCustomAccount,
  onRestoreBackup,
}: {
  store: StoreState;
  ops: OperationsState;
  team: TeamMember[];
  auditLogs: AuditLogEntry[];
  allAccounts: Account[];
  canManageSettings: boolean;
  canRestore: boolean;
  onSaveProfile: (profile: BusinessProfile, taxPatch: Partial<TaxConfig>) => void;
  onAddCustomAccount: (account: Account) => void;
  onDeleteCustomAccount: (code: string) => void;
  onRestoreBackup: (payload: BackupPayload) => void;
}) {
  // Profil Usaha
  const [namaUsaha, setNamaUsaha] = useState(ops.taxConfig.namaPkp);
  const [tagline, setTagline] = useState(ops.businessProfile.tagline);
  const [alamat, setAlamat] = useState(ops.taxConfig.alamatPkp);
  const [kontak, setKontak] = useState(ops.businessProfile.kontak);
  const [npwp, setNpwp] = useState(ops.taxConfig.npwpPerusahaan);
  const [customLogo, setCustomLogo] = useState<string | undefined>(
    ops.businessProfile.customLogo
  );
  const [profileMsg, setProfileMsg] = useState('');
  const logoInputRef = useRef<HTMLInputElement | null>(null);

  // Akun Kustom
  const [accTipe, setAccTipe] = useState<AccountType>('beban');
  const [accKode, setAccKode] = useState(() => suggestCode('beban', allAccounts));
  const [accNama, setAccNama] = useState('');
  const [accContra, setAccContra] = useState(false);
  const [accMsg, setAccMsg] = useState('');

  // Backup & Restore
  const [backupMsg, setBackupMsg] = useState('');
  const [backupErr, setBackupErr] = useState('');
  const [pendingBackup, setPendingBackup] = useState<BackupPayload | null>(null);
  const restoreInputRef = useRef<HTMLInputElement | null>(null);
  const { isInstallable, isInstalled, isIOS } = usePWAInstall();

  const coreCodes = useMemo(() => new Set(AKUN.map((a) => a.k)), []);
  const usedCodes = useMemo(() => {
    const set = new Set<string>();
    store.entries.forEach((e: JournalEntry) =>
      e.baris.forEach((b) => set.add(b.a))
    );
    ops.invoices.forEach((inv) => set.add(inv.akunLawan));
    ops.assets.forEach((ast) => set.add(ast.akunAset));
    return set;
  }, [store.entries, ops.invoices, ops.assets]);

  async function handleLogoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await resizeLogoToDataUrl(file);
      setCustomLogo(dataUrl);
      setProfileMsg('Logo siap. Klik Simpan Profil Usaha untuk menerapkan.');
    } catch {
      setProfileMsg('Gagal memproses file logo. Gunakan PNG/JPG.');
    }
    e.target.value = '';
  }

  function handleSubmitProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!namaUsaha.trim()) return;
    onSaveProfile(
      {
        tagline: tagline.trim() || 'Pembukuan & laporan keuangan usaha.',
        kontak: kontak.trim(),
        customLogo,
      },
      {
        namaPkp: namaUsaha.trim(),
        alamatPkp: alamat.trim(),
        npwpPerusahaan: npwp.trim(),
      }
    );
    setProfileMsg('Profil usaha berhasil disimpan.');
    window.setTimeout(() => setProfileMsg(''), 3500);
  }

  function handleCreateAccount(e: React.FormEvent) {
    e.preventDefault();
    setAccMsg('');
    const kode = accKode.trim();
    const nama = accNama.trim();
    if (!kode || !nama) {
      setAccMsg('Isi kode dan nama akun.');
      return;
    }
    if (allAccounts.some((a) => a.k.toLowerCase() === kode.toLowerCase())) {
      setAccMsg(`Kode akun "${kode}" sudah digunakan.`);
      return;
    }
    const newAcc: Account = {
      k: kode,
      n: nama,
      t: accTipe,
      ...(accTipe === 'aset' && accContra ? { contra: true } : {}),
    };
    onAddCustomAccount(newAcc);
    setAccNama('');
    setAccContra(false);
    setAccKode(suggestCode(accTipe, [...allAccounts, newAcc]));
    setAccMsg(`Akun ${kode} · ${nama} ditambahkan.`);
  }

  function handleExportBackup() {
    setBackupErr('');
    const payload: BackupPayload = {
      app: 'Pembukuan Sederhana',
      version: 1,
      exportedAt: new Date().toISOString(),
      store,
      ops,
      team,
      auditLogs,
    };
    const json = JSON.stringify(payload, null, 2);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cadangan-pembukuan-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setBackupMsg('File cadangan (.json) berhasil diunduh.');
  }

  function handleSelectRestoreFile(e: React.ChangeEvent<HTMLInputElement>) {
    setBackupErr('');
    setBackupMsg('');
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || ''));
        if (
          !parsed ||
          !parsed.store ||
          !Array.isArray(parsed.store.entries) ||
          !parsed.ops ||
          !Array.isArray(parsed.team)
        ) {
          setBackupErr('Format file cadangan tidak valid.');
          return;
        }
        setPendingBackup(parsed as BackupPayload);
      } catch {
        setBackupErr('File tidak dapat dibaca sebagai JSON cadangan.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  }

  function handleConfirmRestore() {
    if (!pendingBackup) return;
    onRestoreBackup(pendingBackup);
    setNamaUsaha(pendingBackup.ops.taxConfig?.namaPkp || 'Usaha Saya');
    setTagline(pendingBackup.ops.businessProfile?.tagline || '');
    setAlamat(pendingBackup.ops.taxConfig?.alamatPkp || '');
    setKontak(pendingBackup.ops.businessProfile?.kontak || '');
    setNpwp(pendingBackup.ops.taxConfig?.npwpPerusahaan || '');
    setCustomLogo(pendingBackup.ops.businessProfile?.customLogo);
    setPendingBackup(null);
    setBackupMsg('Data berhasil dipulihkan dari file cadangan.');
  }

  return (
    <div className="flex flex-col gap-5">
      {/* 1. PROFIL USAHA */}
      <section className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h2 className="font-head text-lg font-bold text-[var(--ink)] m-0 flex items-center gap-2">
            <Building className="w-5 h-5 text-[var(--brand)]" aria-hidden="true" />
            Profil Usaha & Identitas Laporan
          </h2>
          <span className="text-xs text-[var(--muted)]">
            Tampil di header aplikasi dan kop laporan PDF / Word
          </span>
        </div>

        <form onSubmit={handleSubmitProfile} className="flex flex-col gap-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
              Nama Usaha
              <input
                type="text"
                value={namaUsaha}
                onChange={(e) => setNamaUsaha(e.target.value)}
                disabled={!canManageSettings}
                placeholder="Contoh: Toko Berkah Mandiri"
                className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--ink)] disabled:opacity-60"
                required
              />
            </label>
            <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
              Tagline / Bidang Usaha
              <input
                type="text"
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                disabled={!canManageSettings}
                placeholder="Contoh: Pembukuan Jasa & Dagang"
                className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--ink)] disabled:opacity-60"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
              Alamat Usaha
              <input
                type="text"
                value={alamat}
                onChange={(e) => setAlamat(e.target.value)}
                disabled={!canManageSettings}
                placeholder="Jl. Merdeka No. 12"
                className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--ink)] disabled:opacity-60"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
              Telepon / Email Kontak
              <input
                type="text"
                value={kontak}
                onChange={(e) => setKontak(e.target.value)}
                disabled={!canManageSettings}
                placeholder="0812-xxxx / admin@usaha.id"
                className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--ink)] disabled:opacity-60"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
              NPWP Usaha (Opsional)
              <input
                type="text"
                value={npwp}
                onChange={(e) => setNpwp(e.target.value)}
                disabled={!canManageSettings}
                placeholder="01.234.567.8-901.000"
                className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm font-mono-num text-[var(--ink)] disabled:opacity-60"
              />
            </label>
          </div>

          {canManageSettings && (
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => logoInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 text-xs font-semibold text-[var(--ink)] hover:border-[var(--brand)] cursor-pointer"
              >
                <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
                Ganti Logo Usaha
              </button>
              <input
                ref={logoInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleLogoChange}
                className="hidden"
              />
              {customLogo && (
                <button
                  type="button"
                  onClick={() => {
                    setCustomLogo(undefined);
                    setProfileMsg('Logo dikembalikan ke bawaan. Klik Simpan Profil Usaha.');
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--line)] px-3 py-1.5 text-xs font-semibold text-[var(--muted)] hover:text-[var(--ink)] cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  Logo Bawaan
                </button>
              )}
              <button
                type="submit"
                className="rounded-lg bg-[var(--brand)] px-4 py-2 text-xs font-semibold text-[var(--brand-ink)] hover:bg-[var(--brand-hover)] cursor-pointer sm:ml-auto"
              >
                Simpan Profil Usaha
              </button>
            </div>
          )}

          {profileMsg && (
            <p className="text-xs font-semibold text-[var(--good)] m-0">
              {profileMsg}
            </p>
          )}
        </form>
      </section>

      {/* 2. BAGAN AKUN & AKUN KUSTOM */}
      <section className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h2 className="font-head text-lg font-bold text-[var(--ink)] m-0 flex items-center gap-2">
            <ListTree className="w-5 h-5 text-[var(--brand)]" aria-hidden="true" />
            Bagan Akun & Akun Kustom
          </h2>
          <span className="text-xs text-[var(--muted)]">
            {allAccounts.length} akun aktif ({ops.customAccounts.length} kustom)
          </span>
        </div>

        {canManageSettings && (
          <form
            onSubmit={handleCreateAccount}
            className="rounded-xl border border-[var(--line)] bg-[var(--soft)] p-3.5 mb-4 flex flex-col gap-3"
          >
            <div className="grid grid-cols-1 sm:grid-cols-[1fr_140px_1.5fr] gap-3">
              <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                Tipe Akun
                <select
                  value={accTipe}
                  onChange={(e) => {
                    const nextT = e.target.value as AccountType;
                    setAccTipe(nextT);
                    setAccKode(suggestCode(nextT, allAccounts));
                    if (nextT !== 'aset') setAccContra(false);
                  }}
                  className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--ink)]"
                >
                  {(Object.keys(TIPE_LABELS) as AccountType[]).map((t) => (
                    <option key={t} value={t}>
                      {TIPE_LABELS[t]}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                Kode Akun
                <input
                  type="text"
                  value={accKode}
                  onChange={(e) => setAccKode(e.target.value)}
                  placeholder="1-105"
                  className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm font-mono-num text-[var(--ink)]"
                  required
                />
              </label>

              <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                Nama Akun Baru
                <input
                  type="text"
                  value={accNama}
                  onChange={(e) => setAccNama(e.target.value)}
                  placeholder="Contoh: Bank BCA / Persediaan Barang / Beban Promosi"
                  className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--ink)]"
                  required
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              {accTipe === 'aset' ? (
                <label className="inline-flex items-center gap-2 text-xs text-[var(--ink)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={accContra}
                    onChange={(e) => setAccContra(e.target.checked)}
                  />
                  <span>Akun kontra aset (pengurang nilai aset, saldo normal kredit)</span>
                </label>
              ) : (
                <span className="text-xs text-[var(--muted)]">
                  Akun baru langsung muncul di Jurnal, Buku Besar, dan Laporan.
                </span>
              )}

              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--brand)] px-3.5 py-2 text-xs font-semibold text-[var(--brand-ink)] hover:bg-[var(--brand-hover)] cursor-pointer"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                Tambah Akun
              </button>
            </div>

            {accMsg && (
              <p className="text-xs font-semibold text-[var(--brand)] m-0">
                {accMsg}
              </p>
            )}
          </form>
        )}

        <div className="overflow-x-auto max-h-[340px] overflow-y-auto">
          <table className="w-full min-w-[540px] border-collapse text-xs sm:text-sm">
            <thead>
              <tr>
                <th className="text-left text-[11px] uppercase tracking-wider font-bold text-[var(--muted)] py-2 px-2.5 border-b border-[var(--line)]">
                  Kode
                </th>
                <th className="text-left text-[11px] uppercase tracking-wider font-bold text-[var(--muted)] py-2 px-2.5 border-b border-[var(--line)]">
                  Nama Akun
                </th>
                <th className="text-left text-[11px] uppercase tracking-wider font-bold text-[var(--muted)] py-2 px-2.5 border-b border-[var(--line)]">
                  Kelompok
                </th>
                <th className="text-right text-[11px] uppercase tracking-wider font-bold text-[var(--muted)] py-2 px-2.5 border-b border-[var(--line)]">
                  Jenis
                </th>
              </tr>
            </thead>
            <tbody>
              {allAccounts.map((acc) => {
                const isCore = coreCodes.has(acc.k);
                const isUsed = usedCodes.has(acc.k);
                return (
                  <tr key={acc.k}>
                    <td className="py-2 px-2.5 border-b border-[var(--line)] font-mono-num text-[var(--muted)]">
                      {acc.k}
                    </td>
                    <td className="py-2 px-2.5 border-b border-[var(--line)] font-medium text-[var(--ink)]">
                      {acc.n}
                      {acc.contra && (
                        <span className="ml-1.5 text-[11px] text-[var(--muted)]">
                          (Kontra)
                        </span>
                      )}
                    </td>
                    <td className="py-2 px-2.5 border-b border-[var(--line)] text-[var(--muted)]">
                      {TIPE_LABELS[acc.t]}
                    </td>
                    <td className="py-2 px-2.5 border-b border-[var(--line)] text-right whitespace-nowrap">
                      {isCore ? (
                        <span className="text-[11px] font-semibold text-[var(--muted)]">
                          Bawaan
                        </span>
                      ) : canManageSettings && !isUsed ? (
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteCustomAccount(acc.k);
                            setAccMsg(`Akun ${acc.k} · ${acc.n} dihapus.`);
                          }}
                          className="inline-flex items-center gap-1 rounded-md border border-[var(--line)] px-2 py-1 text-xs font-semibold text-[var(--bad)] hover:border-[var(--bad)] cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" aria-hidden="true" />
                          Hapus
                        </button>
                      ) : (
                        <span className="text-[11px] font-semibold text-[var(--brand)]">
                          {isUsed ? 'Dipakai di transaksi' : 'Kustom'}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* 3. BACKUP & RESTORE DATA */}
      <section className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h2 className="font-head text-lg font-bold text-[var(--ink)] m-0 flex items-center gap-2">
            <DatabaseBackup
              className="w-5 h-5 text-[var(--brand)]"
              aria-hidden="true"
            />
            Cadangan & Pemulihan Data (Backup / Restore)
          </h2>
        </div>

        <p className="text-xs sm:text-sm text-[var(--muted)] mb-4">
          Karena data pembukuan tersimpan lokal di browser ini, unduh file
          cadangan (<code>.json</code>) secara berkala untuk disimpan di komputer,
          flashdisk, atau Google Drive Anda. File ini dapat dipulihkan kapan saja
          atau dipindahkan ke perangkat lain.
        </p>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mb-4 text-xs">
          <div className="rounded-lg border border-[var(--line)] bg-[var(--soft)] p-3">
            <div className="text-[var(--muted)]">Jurnal Transaksi</div>
            <div className="font-head text-base font-bold text-[var(--ink)] mt-0.5 tabular-nums">
              {store.entries.length} entri
            </div>
          </div>
          <div className="rounded-lg border border-[var(--line)] bg-[var(--soft)] p-3">
            <div className="text-[var(--muted)]">Faktur & Jatuh Tempo</div>
            <div className="font-head text-base font-bold text-[var(--ink)] mt-0.5 tabular-nums">
              {ops.invoices.length} faktur
            </div>
          </div>
          <div className="rounded-lg border border-[var(--line)] bg-[var(--soft)] p-3">
            <div className="text-[var(--muted)]">Aset & Karyawan</div>
            <div className="font-head text-base font-bold text-[var(--ink)] mt-0.5 tabular-nums">
              {ops.assets.length} aset · {ops.employees.length} staf
            </div>
          </div>
          <div className="rounded-lg border border-[var(--line)] bg-[var(--soft)] p-3">
            <div className="text-[var(--muted)]">Periode Terkunci</div>
            <div className="font-head text-base font-bold text-[var(--ink)] mt-0.5 tabular-nums">
              {ops.closedPeriods.length} bulan
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleExportBackup}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--brand)] px-4 py-2 text-xs sm:text-sm font-semibold text-[var(--brand-ink)] hover:bg-[var(--brand-hover)] cursor-pointer transition-colors"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            Unduh File Cadangan (.json)
          </button>

          {canRestore ? (
            <>
              <button
                type="button"
                onClick={() => restoreInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-4 py-2 text-xs sm:text-sm font-semibold text-[var(--ink)] hover:border-[var(--brand)] hover:text-[var(--brand)] cursor-pointer transition-colors"
              >
                <Upload className="w-4 h-4" aria-hidden="true" />
                Pulihkan dari File (.json)
              </button>
              <input
                ref={restoreInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleSelectRestoreFile}
                className="hidden"
              />
            </>
          ) : (
            <span className="text-xs text-[var(--muted)]">
              Hanya Pemilik yang dapat memulihkan data dari cadangan.
            </span>
          )}
        </div>

        {backupMsg && (
          <div className="mt-3 flex items-center gap-1.5 text-xs font-semibold text-[var(--good)]">
            <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
            <span>{backupMsg}</span>
          </div>
        )}

        {backupErr && (
          <div className="mt-3 flex items-center gap-1.5 text-xs font-semibold text-[var(--bad)]">
            <AlertTriangle className="w-4 h-4" aria-hidden="true" />
            <span>{backupErr}</span>
          </div>
        )}

        {pendingBackup && (
          <div className="mt-4 rounded-xl border-2 border-[var(--accent)] bg-[var(--soft)] p-4">
            <div className="text-xs font-bold text-[var(--ink)] mb-1">
              Konfirmasi Pemulihan Data Cadangan
            </div>
            <p className="text-xs text-[var(--muted)] mb-3">
              Usaha:{' '}
              <strong>
                {pendingBackup.ops.taxConfig?.namaPkp || 'Pembukuan'}
              </strong>{' '}
              · Diekspor pada{' '}
              {new Date(pendingBackup.exportedAt).toLocaleString('id-ID')} ·
              Berisi {pendingBackup.store.entries.length} jurnal dan{' '}
              {pendingBackup.ops.invoices?.length || 0} faktur. Mengklik pulihkan
              akan mengganti data yang ada di browser ini.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleConfirmRestore}
                className="rounded-lg bg-[var(--brand)] px-3.5 py-1.5 text-xs font-semibold text-[var(--brand-ink)] cursor-pointer"
              >
                Ya, Pulihkan Data Sekarang
              </button>
              <button
                type="button"
                onClick={() => setPendingBackup(null)}
                className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3.5 py-1.5 text-xs font-semibold text-[var(--muted)] cursor-pointer"
              >
                Batal
              </button>
            </div>
          </div>
        )}
      </section>

      {/* 4. Instal Aplikasi ke HP / Laptop (PWA Offline) */}
      <section className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <div className="p-2 rounded-lg bg-[var(--soft)] text-[var(--brand)] shrink-0">
              <Smartphone className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="font-head text-base font-bold text-[var(--ink)] m-0">
                Instal Sebagai Aplikasi (PWA & Offline)
              </h2>
              <p className="text-xs text-[var(--muted)] m-0 mt-0.5">
                Pasang Pembukuan Sederhana di layar utama HP Android, iPhone, atau
                Desktop Windows/Mac agar bisa dibuka layaknya software biasa tanpa
                koneksi internet.
              </p>
            </div>
          </div>
          <PWAInstallButton variant="surface" />
        </div>

        <div className="mt-3 rounded-lg bg-[var(--soft)] border border-[var(--line)] p-3 text-xs text-[var(--muted)]">
          {isInstalled ? (
            <span className="font-semibold text-[var(--good)]">
              Aplikasi ini sudah berjalan sebagai aplikasi terinstal di perangkat Anda.
            </span>
          ) : isInstallable ? (
            <span>
              Browser Anda siap menginstal aplikasi ini. Klik tombol{' '}
              <strong className="text-[var(--ink)]">Instal Aplikasi</strong> di atas
              untuk menambahkan ikon ke Desktop / Layar Utama.
            </span>
          ) : isIOS ? (
            <span>
              Pada iPhone/iPad, ketuk tombol{' '}
              <strong className="text-[var(--ink)]">Instal di iOS</strong> di atas atau
              buka menu <strong className="text-[var(--ink)]">Bagikan (Share)</strong>{' '}
              di Safari lalu pilih{' '}
              <strong className="text-[var(--ink)]">Tambah ke Layar Utama</strong>.
            </span>
          ) : (
            <span>
              Untuk menginstal di Laptop/PC (Chrome/Edge) atau Android: buka alamat
              aplikasi langsung di tab browser (bukan di dalam pratinjau), lalu klik
              ikon <strong className="text-[var(--ink)]">Instal</strong> di ujung kanan
              bilah alamat atau pilih{' '}
              <strong className="text-[var(--ink)]">Instal Aplikasi / Tambahkan ke Layar Utama</strong>{' '}
              pada menu browser.
            </span>
          )}
        </div>
      </section>
    </div>
  );
}
