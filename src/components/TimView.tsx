import React, { useMemo, useState } from 'react';
import {
  FileDown,
  History,
  KeyRound,
  Plus,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import {
  AuditLogEntry,
  ROLE_LABELS,
  TeamMember,
  TeamRole,
  hashPin,
} from '../lib/team';
import { downloadReportPdf } from '../lib/reportExport';

export function TimView({
  members,
  currentUser,
  auditLogs,
  companyName,
  canManageTeam,
  onAddMember,
  onUpdateMemberRole,
  onSetMemberPin,
  onToggleMemberActive,
  onSwitchUser,
}: {
  members: TeamMember[];
  currentUser: TeamMember;
  auditLogs: AuditLogEntry[];
  companyName?: string;
  canManageTeam: boolean;
  onAddMember: (member: TeamMember) => void;
  onUpdateMemberRole: (id: string, role: TeamRole) => void;
  onSetMemberPin: (id: string, pinHash?: string, pinSalt?: string) => void;
  onToggleMemberActive: (id: string) => void;
  onSwitchUser: (member: TeamMember) => void;
}) {
  const [nama, setNama] = useState('');
  const [peran, setPeran] = useState<TeamRole>('kasir');
  const [pinBaru, setPinBaru] = useState('');
  const [editingPinId, setEditingPinId] = useState<string | null>(null);
  const [editPinVal, setEditPinVal] = useState('');
  const [filterKategori, setFilterKategori] = useState('semua');
  const [searchLog, setSearchLog] = useState('');
  const [msg, setMsg] = useState('');

  async function handleCreateMember(e: React.FormEvent) {
    e.preventDefault();
    setMsg('');
    if (!nama.trim()) return;
    let pinHash: string | undefined;
    let pinSalt: string | undefined;
    if (pinBaru.trim()) {
      const hashed = await hashPin(pinBaru.trim());
      pinHash = hashed.hash;
      pinSalt = hashed.salt;
    }
    onAddMember({
      id: 'usr-' + Date.now().toString(36),
      nama: nama.trim(),
      peran,
      pinHash,
      pinSalt,
      aktif: true,
    });
    setNama('');
    setPinBaru('');
    setMsg('Anggota tim berhasil ditambahkan.');
  }

  async function handleSavePin(memberId: string) {
    if (!editPinVal.trim()) {
      onSetMemberPin(memberId, undefined, undefined);
      setEditingPinId(null);
      setMsg('PIN dihapus (akun dapat masuk tanpa PIN).');
      return;
    }
    const { hash, salt } = await hashPin(editPinVal.trim());
    onSetMemberPin(memberId, hash, salt);
    setEditingPinId(null);
    setEditPinVal('');
    setMsg('PIN akun berhasil diperbarui.');
  }

  const filteredLogs = useMemo(() => {
    return auditLogs.filter((l) => {
      if (filterKategori !== 'semua' && l.kategori !== filterKategori) {
        return false;
      }
      if (searchLog.trim()) {
        const q = searchLog.toLowerCase();
        return (
          l.userName.toLowerCase().includes(q) ||
          l.aksi.toLowerCase().includes(q) ||
          l.detail.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [auditLogs, filterKategori, searchLog]);

  const formatTimestamp = (isoStr: string) => {
    try {
      return new Date(isoStr).toLocaleString('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return isoStr;
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4">
          <div className="text-xs font-bold text-[var(--brand)] mb-1">
            Pemilik
          </div>
          <div className="text-xs text-[var(--muted)]">
            Akses penuh: jurnal, faktur, rekonsiliasi, pajak, aset & gaji, tutup
            & buka periode, kelola tim, serta reset data.
          </div>
        </div>
        <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4">
          <div className="text-xs font-bold text-[var(--brand)] mb-1">
            Akuntan
          </div>
          <div className="text-xs text-[var(--muted)]">
            Pembukuan lengkap: jurnal, faktur, kas & bank, aset & gaji, pajak &
            e-Faktur, serta menutup periode bulanan.
          </div>
        </div>
        <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4">
          <div className="text-xs font-bold text-[var(--brand)] mb-1">
            Kasir
          </div>
          <div className="text-xs text-[var(--muted)]">
            Transaksi harian: melihat dasbor, mencatat jurnal baru beserta foto
            struk, serta membuat dan melunasi faktur.
          </div>
        </div>
      </div>

      {msg && (
        <div className="rounded-xl border border-[var(--brand)] bg-[var(--soft)] px-4 py-2.5 text-xs font-semibold text-[var(--ink)]">
          {msg}
        </div>
      )}

      {canManageTeam && (
        <section className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4 sm:p-5">
          <h2 className="font-head text-lg font-bold text-[var(--ink)] m-0 mb-3">
            Tambah Anggota Tim
          </h2>
          <form onSubmit={handleCreateMember} className="flex flex-col gap-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                Nama Lengkap
                <input
                  type="text"
                  placeholder="Contoh: Dewi Kartika"
                  value={nama}
                  onChange={(e) => setNama(e.target.value)}
                  className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--ink)]"
                  required
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                Peran
                <select
                  value={peran}
                  onChange={(e) => setPeran(e.target.value as TeamRole)}
                  className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--ink)]"
                >
                  <option value="kasir">Kasir</option>
                  <option value="akuntan">Akuntan</option>
                  <option value="pemilik">Pemilik</option>
                </select>
              </label>
              <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                PIN Masuk (Opsional)
                <input
                  type="password"
                  inputMode="numeric"
                  placeholder="Kosongkan jika tanpa PIN"
                  value={pinBaru}
                  onChange={(e) => setPinBaru(e.target.value)}
                  className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--ink)]"
                />
              </label>
            </div>
            <div>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--brand)] px-4 py-2 text-xs font-semibold text-[var(--brand-ink)] hover:bg-[var(--brand-hover)] cursor-pointer"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                Tambah Anggota
              </button>
            </div>
          </form>
        </section>
      )}

      <section className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4">
        <h2 className="font-head text-lg font-bold text-[var(--ink)] m-0 mb-3 flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-[var(--brand)]" aria-hidden="true" />
          Daftar Pengguna & Peran
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[620px] border-collapse text-sm">
            <thead>
              <tr>
                <th className="text-left text-[11px] uppercase tracking-wider font-bold text-[var(--muted)] py-2 px-2.5 border-b border-[var(--line)]">
                  Nama
                </th>
                <th className="text-left text-[11px] uppercase tracking-wider font-bold text-[var(--muted)] py-2 px-2.5 border-b border-[var(--line)]">
                  Peran
                </th>
                <th className="text-left text-[11px] uppercase tracking-wider font-bold text-[var(--muted)] py-2 px-2.5 border-b border-[var(--line)]">
                  Keamanan PIN
                </th>
                <th className="text-right text-[11px] uppercase tracking-wider font-bold text-[var(--muted)] py-2 px-2.5 border-b border-[var(--line)]">
                  Aksi
                </th>
              </tr>
            </thead>
            <tbody>
              {members.map((m) => {
                const isSelf = m.id === currentUser.id;
                const isEditingPin = editingPinId === m.id;
                return (
                  <React.Fragment key={m.id}>
                    <tr className={!m.aktif ? 'opacity-55' : ''}>
                      <td className="py-2.5 px-2.5 border-b border-[var(--line)] font-semibold text-[var(--ink)]">
                        {m.nama}{' '}
                        {isSelf && (
                          <span className="text-xs font-bold text-[var(--good)]">
                            (Sedang Aktif)
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-2.5 border-b border-[var(--line)]">
                        {canManageTeam && !isSelf ? (
                          <select
                            aria-label={`Ubah peran ${m.nama}`}
                            value={m.peran}
                            onChange={(e) =>
                              onUpdateMemberRole(
                                m.id,
                                e.target.value as TeamRole
                              )
                            }
                            className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2 py-1 text-xs text-[var(--ink)]"
                          >
                            <option value="pemilik">Pemilik</option>
                            <option value="akuntan">Akuntan</option>
                            <option value="kasir">Kasir</option>
                          </select>
                        ) : (
                          <span className="text-xs font-semibold">
                            {ROLE_LABELS[m.peran]}
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-2.5 border-b border-[var(--line)] text-xs text-[var(--muted)]">
                        {m.pinHash ? 'PIN aktif (terenkripsi)' : 'Tanpa PIN'}
                      </td>
                      <td className="py-2.5 px-2.5 border-b border-[var(--line)] text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {!isSelf && m.aktif && (
                            <button
                              type="button"
                              onClick={() => onSwitchUser(m)}
                              className="inline-flex items-center gap-1 rounded-lg border border-[var(--line)] px-2.5 py-1 text-xs font-semibold text-[var(--brand)] hover:border-[var(--brand)] cursor-pointer"
                            >
                              <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                              Masuk sebagai
                            </button>
                          )}
                          {(canManageTeam || isSelf) && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingPinId(isEditingPin ? null : m.id);
                                setEditPinVal('');
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-[var(--line)] px-2.5 py-1 text-xs font-semibold text-[var(--ink)] hover:border-[var(--brand)] cursor-pointer"
                            >
                              <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
                              Atur PIN
                            </button>
                          )}
                          {canManageTeam && !isSelf && (
                            <button
                              type="button"
                              onClick={() => onToggleMemberActive(m.id)}
                              className="rounded-lg border border-[var(--line)] px-2.5 py-1 text-xs font-semibold text-[var(--muted)] hover:border-[var(--bad)] hover:text-[var(--bad)] cursor-pointer"
                            >
                              {m.aktif ? 'Nonaktifkan' : 'Aktifkan'}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                    {isEditingPin && (
                      <tr>
                        <td
                          colSpan={4}
                          className="p-3 bg-[var(--soft)] border-b border-[var(--line)]"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <input
                              type="password"
                              inputMode="numeric"
                              placeholder="PIN baru (kosongkan untuk hapus PIN)"
                              value={editPinVal}
                              onChange={(e) => setEditPinVal(e.target.value)}
                              className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 text-xs text-[var(--ink)] min-w-[230px]"
                            />
                            <button
                              type="button"
                              onClick={() => handleSavePin(m.id)}
                              className="rounded-lg bg-[var(--brand)] px-3 py-1.5 text-xs font-semibold text-[var(--brand-ink)] cursor-pointer"
                            >
                              Simpan PIN
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingPinId(null)}
                              className="rounded-lg border border-[var(--line)] px-3 py-1.5 text-xs font-semibold text-[var(--muted)] cursor-pointer"
                            >
                              Batal
                            </button>
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <h2 className="font-head text-lg font-bold text-[var(--ink)] m-0 flex items-center gap-2">
            <History className="w-5 h-5 text-[var(--brand)]" aria-hidden="true" />
            Log Perubahan (Audit Trail)
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            {filteredLogs.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  const rows: (string | number)[][] = [
                    ['Waktu', 'Pengguna', 'Peran', 'Kategori', 'Aksi', 'Detail'],
                    ...filteredLogs.map((l) => [
                      formatTimestamp(l.waktu),
                      l.userName,
                      ROLE_LABELS[l.userRole],
                      l.kategori,
                      l.aksi,
                      l.detail,
                    ]),
                  ];
                  downloadReportPdf({
                    fileName: `Log-Perubahan-${new Date().toISOString().slice(0, 10)}`,
                    title: 'Log Perubahan (Audit Trail)',
                    subtitle: `${filteredLogs.length} catatan aktivitas (${filterKategori})`,
                    companyName,
                    rows,
                  });
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 text-xs font-semibold text-[var(--ink)] hover:border-[var(--brand)] hover:text-[var(--brand)] cursor-pointer transition-colors"
              >
                <FileDown className="w-3.5 h-3.5" aria-hidden="true" />
                Unduh PDF Log
              </button>
            )}
            <input
              type="text"
              placeholder="Cari nama atau aktivitas..."
              value={searchLog}
              onChange={(e) => setSearchLog(e.target.value)}
              className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 text-xs text-[var(--ink)]"
            />
            <select
              aria-label="Filter kategori log"
              value={filterKategori}
              onChange={(e) => setFilterKategori(e.target.value)}
              className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1.5 text-xs text-[var(--ink)]"
            >
              <option value="semua">Semua kategori</option>
              <option value="Jurnal">Jurnal</option>
              <option value="Faktur">Faktur</option>
              <option value="Kas & Bank">Kas & Bank</option>
              <option value="Aset">Aset</option>
              <option value="Gaji">Gaji</option>
              <option value="Pajak">Pajak</option>
              <option value="Periode">Periode</option>
              <option value="Tim">Tim</option>
            </select>
          </div>
        </div>

        {!filteredLogs.length ? (
          <div className="rounded-lg border border-dashed border-[var(--line)] p-6 text-center text-sm text-[var(--muted)]">
            Belum ada catatan perubahan. Setiap aktivitas transaksi, faktur,
            tutup periode, dan login tim akan tercatat otomatis di sini.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] border-collapse text-xs">
              <thead>
                <tr>
                  <th className="text-left uppercase tracking-wider font-bold text-[var(--muted)] py-2 px-2 border-b border-[var(--line)]">
                    Waktu
                  </th>
                  <th className="text-left uppercase tracking-wider font-bold text-[var(--muted)] py-2 px-2 border-b border-[var(--line)]">
                    Siapa
                  </th>
                  <th className="text-left uppercase tracking-wider font-bold text-[var(--muted)] py-2 px-2 border-b border-[var(--line)]">
                    Kategori
                  </th>
                  <th className="text-left uppercase tracking-wider font-bold text-[var(--muted)] py-2 px-2 border-b border-[var(--line)]">
                    Perubahan
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredLogs.slice(0, 100).map((l) => (
                  <tr key={l.id}>
                    <td className="py-2 px-2 border-b border-[var(--line)] whitespace-nowrap text-[var(--muted)] tabular-nums">
                      {formatTimestamp(l.waktu)}
                    </td>
                    <td className="py-2 px-2 border-b border-[var(--line)] whitespace-nowrap">
                      <span className="font-semibold text-[var(--ink)]">
                        {l.userName}
                      </span>{' '}
                      <span className="text-[var(--muted)]">
                        ({ROLE_LABELS[l.userRole]})
                      </span>
                    </td>
                    <td className="py-2 px-2 border-b border-[var(--line)] font-semibold text-[var(--brand)] whitespace-nowrap">
                      {l.kategori}
                    </td>
                    <td className="py-2 px-2 border-b border-[var(--line)]">
                      <span className="font-semibold text-[var(--ink)]">
                        {l.aksi}:
                      </span>{' '}
                      <span className="text-[var(--muted)]">{l.detail}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
