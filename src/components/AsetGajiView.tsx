import React, { useState } from 'react';
import { Building2, Calculator, FileDown, Plus, Users } from 'lucide-react';
import {
  JournalEntry,
  PeriodRange,
  formatBulanTahun,
  formatTgl,
  isPeriodClosed,
  lastDay,
  num,
  rp,
  todayIso,
} from '../lib/accounting';
import { Employee, FixedAsset, PayrollRun } from '../lib/operations';
import { downloadReportPdf } from '../lib/reportExport';

export function AsetGajiView({
  assets,
  employees,
  payrollRuns,
  periode,
  closedMonths,
  companyName,
  canManage,
  currentUserName,
  onAddAsset,
  onPostDepreciation,
  onAddEmployee,
  onToggleEmployee,
  onRunPayroll,
}: {
  assets: FixedAsset[];
  employees: Employee[];
  payrollRuns: PayrollRun[];
  periode: PeriodRange;
  closedMonths: string[];
  companyName?: string;
  canManage: boolean;
  currentUserName: string;
  onAddAsset: (asset: FixedAsset, purchaseJournal?: JournalEntry) => void;
  onPostDepreciation: (assetId: string, ym: string, journal: JournalEntry) => void;
  onAddEmployee: (emp: Employee) => void;
  onToggleEmployee: (id: string) => void;
  onRunPayroll: (run: PayrollRun, journal: JournalEntry) => void;
}) {
  const [subTab, setSubTab] = useState<'aset' | 'gaji'>('aset');
  const [msg, setMsg] = useState('');

  // State form Aset Tetap
  const [namaAset, setNamaAset] = useState('');
  const [tglPerolehan, setTglPerolehan] = useState(todayIso());
  const [hargaStr, setHargaStr] = useState('');
  const [residuStr, setResiduStr] = useState('');
  const [umurBulan, setUmurBulan] = useState('48');
  const [akunAset, setAkunAset] = useState('1-201');
  const [catatJurnalBeli, setCatatJurnalBeli] = useState(true);

  // State form Karyawan
  const [namaEmp, setNamaEmp] = useState('');
  const [jabatan, setJabatan] = useState('');
  const [gapokStr, setGapokStr] = useState('');
  const [tunjanganStr, setTunjanganStr] = useState('');
  const [pphStr, setPphStr] = useState('');

  const targetYm = periode.b.slice(0, 7);
  const isTargetClosed = isPeriodClosed(targetYm + '-01', closedMonths);

  function handleSaveAsset(e: React.FormEvent) {
    e.preventDefault();
    setMsg('');
    const harga = parseInt(hargaStr.replace(/\D/g, ''), 10) || 0;
    const residu = parseInt(residuStr.replace(/\D/g, ''), 10) || 0;
    const umur = Math.max(1, parseInt(umurBulan, 10) || 12);
    if (!namaAset.trim() || harga <= 0) {
      setMsg('Isi nama aset dan harga perolehan yang valid.');
      return;
    }
    if (catatJurnalBeli && isPeriodClosed(tglPerolehan, closedMonths)) {
      setMsg(`Periode ${tglPerolehan.slice(0, 7)} sudah ditutup.`);
      return;
    }
    const asset: FixedAsset = {
      id: 'ast-' + Date.now().toString(36),
      nama: namaAset.trim(),
      tglPerolehan,
      hargaPerolehan: harga,
      nilaiResidu: Math.min(residu, harga),
      umurBulan: umur,
      akunAset,
      postedMonths: [],
    };
    const journal: JournalEntry | undefined = catatJurnalBeli
      ? {
          id: 'astj-' + Date.now().toString(36),
          tgl: tglPerolehan,
          ket: `Pembelian Aset Tetap: ${asset.nama}`,
          baris: [
            { a: akunAset, d: harga, k: 0 },
            { a: '1-101', d: 0, k: harga },
          ],
          sumber: 'aset',
        }
      : undefined;

    onAddAsset(asset, journal);
    setNamaAset('');
    setHargaStr('');
    setResiduStr('');
    setMsg(`Aset "${asset.nama}" ditambahkan.`);
  }

  function handleDepreciate(ast: FixedAsset) {
    setMsg('');
    if (isTargetClosed) {
      setMsg(`Periode ${formatBulanTahun(targetYm)} sudah ditutup.`);
      return;
    }
    if (ast.postedMonths.includes(targetYm)) {
      setMsg(`Penyusutan ${ast.nama} untuk ${formatBulanTahun(targetYm)} sudah dicatat.`);
      return;
    }
    const monthly = Math.round(
      Math.max(0, ast.hargaPerolehan - ast.nilaiResidu) / Math.max(1, ast.umurBulan)
    );
    if (monthly <= 0) {
      setMsg('Nilai penyusutan bulanan nol.');
      return;
    }
    const [yy, mm] = targetYm.split('-').map(Number);
    const tglAkhir = `${targetYm}-${String(lastDay(yy, mm)).padStart(2, '0')}`;
    const journal: JournalEntry = {
      id: 'dep-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 4),
      tgl: tglAkhir,
      ket: `Penyusutan ${ast.nama} (${formatBulanTahun(targetYm)})`,
      baris: [
        { a: '5-104', d: monthly, k: 0 },
        { a: '1-209', d: 0, k: monthly },
      ],
      sumber: 'penyusutan',
    };
    onPostDepreciation(ast.id, targetYm, journal);
    setMsg(
      `Penyusutan ${ast.nama} sebesar ${rp(monthly)} dicatat ke jurnal ${formatBulanTahun(targetYm)}.`
    );
  }

  function handleSaveEmployee(e: React.FormEvent) {
    e.preventDefault();
    setMsg('');
    const gajiPokok = parseInt(gapokStr.replace(/\D/g, ''), 10) || 0;
    const tunjangan = parseInt(tunjanganStr.replace(/\D/g, ''), 10) || 0;
    const pph21 = parseInt(pphStr.replace(/\D/g, ''), 10) || 0;
    if (!namaEmp.trim() || gajiPokok <= 0) {
      setMsg('Lengkapi nama karyawan dan gaji pokok.');
      return;
    }
    onAddEmployee({
      id: 'emp-' + Date.now().toString(36),
      nama: namaEmp.trim(),
      jabatan: jabatan.trim() || 'Staf',
      gajiPokok,
      tunjangan,
      pph21,
      aktif: true,
    });
    setNamaEmp('');
    setJabatan('');
    setGapokStr('');
    setTunjanganStr('');
    setPphStr('');
    setMsg('Data karyawan berhasil ditambahkan.');
  }

  function handleProcessPayroll() {
    setMsg('');
    if (isTargetClosed) {
      setMsg(`Periode ${formatBulanTahun(targetYm)} sudah ditutup.`);
      return;
    }
    const activeEmps = employees.filter((e) => e.aktif);
    if (!activeEmps.length) {
      setMsg('Tidak ada karyawan aktif untuk diproses.');
      return;
    }
    const totalKotor = activeEmps.reduce(
      (s, e) => s + e.gajiPokok + e.tunjangan,
      0
    );
    const totalPph = activeEmps.reduce((s, e) => s + e.pph21, 0);
    const totalBersih = Math.max(0, totalKotor - totalPph);
    if (totalKotor <= 0) return;

    const [yy, mm] = targetYm.split('-').map(Number);
    const tglGaji = `${targetYm}-${String(lastDay(yy, mm)).padStart(2, '0')}`;
    const journalId = 'payr-' + Date.now().toString(36);
    const baris: { a: string; d: number; k: number }[] = [
      { a: '5-101', d: totalKotor, k: 0 },
    ];
    if (totalPph > 0) {
      baris.push({ a: '2-103', d: 0, k: totalPph });
    }
    if (totalBersih > 0) {
      baris.push({ a: '1-101', d: 0, k: totalBersih });
    }

    const journal: JournalEntry = {
      id: journalId,
      tgl: tglGaji,
      ket: `Penggajian ${activeEmps.length} karyawan (${formatBulanTahun(targetYm)})`,
      baris,
      sumber: 'gaji',
    };

    const run: PayrollRun = {
      id: 'run-' + Date.now().toString(36),
      ym: targetYm,
      tgl: tglGaji,
      totalKotor,
      totalPph,
      totalBersih,
      jumlahKaryawan: activeEmps.length,
      journalId,
      createdBy: currentUserName,
    };

    onRunPayroll(run, journal);
    setMsg(
      `Penggajian ${formatBulanTahun(targetYm)} sebesar ${rp(totalKotor)} diposting ke jurnal.`
    );
  }

  const activeEmps = employees.filter((e) => e.aktif);
  const sumKotor = activeEmps.reduce((s, e) => s + e.gajiPokok + e.tunjangan, 0);
  const sumPph = activeEmps.reduce((s, e) => s + e.pph21, 0);
  const sumBersih = Math.max(0, sumKotor - sumPph);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex p-1 rounded-xl bg-[var(--soft)] border border-[var(--line)]">
          <button
            type="button"
            onClick={() => setSubTab('aset')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg cursor-pointer transition-colors ${
              subTab === 'aset'
                ? 'bg-[var(--brand)] text-[var(--brand-ink)]'
                : 'text-[var(--muted)] hover:text-[var(--ink)]'
            }`}
          >
            <Building2 className="w-4 h-4" aria-hidden="true" />
            Aset Tetap & Penyusutan
          </button>
          <button
            type="button"
            onClick={() => setSubTab('gaji')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg cursor-pointer transition-colors ${
              subTab === 'gaji'
                ? 'bg-[var(--brand)] text-[var(--brand-ink)]'
                : 'text-[var(--muted)] hover:text-[var(--ink)]'
            }`}
          >
            <Users className="w-4 h-4" aria-hidden="true" />
            Penggajian Karyawan
          </button>
        </div>

        <span className="text-xs text-[var(--muted)]">
          Bulan target posting: <strong>{formatBulanTahun(targetYm)}</strong>
          {isTargetClosed && ' (Sudah Ditutup)'}
        </span>
      </div>

      {msg && (
        <div className="rounded-xl border border-[var(--brand)] bg-[var(--soft)] px-4 py-2.5 text-xs font-semibold text-[var(--ink)]">
          {msg}
        </div>
      )}

      {subTab === 'aset' ? (
        <>
          {canManage && (
            <section className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4 sm:p-5">
              <h2 className="font-head text-lg font-bold text-[var(--ink)] m-0 mb-3">
                Tambah Aset Tetap
              </h2>
              <form onSubmit={handleSaveAsset} className="flex flex-col gap-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                    Nama Aset
                    <input
                      type="text"
                      placeholder="Contoh: Laptop Kasir"
                      value={namaAset}
                      onChange={(e) => setNamaAset(e.target.value)}
                      className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--ink)]"
                      required
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                    Tanggal Perolehan
                    <input
                      type="date"
                      value={tglPerolehan}
                      onChange={(e) => setTglPerolehan(e.target.value)}
                      className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--ink)]"
                      required
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                    Kategori Akun Aset
                    <select
                      value={akunAset}
                      onChange={(e) => setAkunAset(e.target.value)}
                      className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--ink)]"
                    >
                      <option value="1-201">1-201 · Peralatan</option>
                      <option value="1-202">1-202 · Kendaraan dan Mesin</option>
                    </select>
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                    Harga Perolehan (Rp)
                    <input
                      type="text"
                      inputMode="numeric"
                      placeholder="10.000.000"
                      value={
                        hargaStr
                          ? num(parseInt(hargaStr.replace(/\D/g, ''), 10) || 0)
                          : ''
                      }
                      onChange={(e) => setHargaStr(e.target.value)}
                      className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm text-right font-mono-num text-[var(--ink)]"
                      required
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                    Nilai Residu / Sisa (Rp)
                    <input
                      type="text"
                      inputMode="numeric"
                      placeholder="0"
                      value={
                        residuStr
                          ? num(parseInt(residuStr.replace(/\D/g, ''), 10) || 0)
                          : ''
                      }
                      onChange={(e) => setResiduStr(e.target.value)}
                      className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm text-right font-mono-num text-[var(--ink)]"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                    Umur Ekonomis (Bulan)
                    <input
                      type="number"
                      min="1"
                      max="600"
                      value={umurBulan}
                      onChange={(e) => setUmurBulan(e.target.value)}
                      className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm text-right font-mono-num text-[var(--ink)]"
                      required
                    />
                  </label>
                </div>

                <label className="inline-flex items-center gap-2 text-xs text-[var(--ink)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={catatJurnalBeli}
                    onChange={(e) => setCatatJurnalBeli(e.target.checked)}
                  />
                  <span>Langsung catat jurnal pembelian tunai dari Kas (1-101)</span>
                </label>

                <div>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--brand)] px-4 py-2 text-xs font-semibold text-[var(--brand-ink)] hover:bg-[var(--brand-hover)] cursor-pointer"
                  >
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    Simpan Aset Tetap
                  </button>
                </div>
              </form>
            </section>
          )}

          <section className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <h2 className="font-head text-lg font-bold text-[var(--ink)] m-0">
                Daftar Aset Tetap & Penyusutan Garis Lurus
              </h2>
              {assets.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    let sumHarga = 0;
                    let sumAkum = 0;
                    let sumBuku = 0;
                    const rows: (string | number)[][] = [
                      [
                        'Nama Aset',
                        'Perolehan',
                        'Umur (Bln)',
                        'Harga Perolehan',
                        'Susut / Bulan',
                        'Akumulasi',
                        'Nilai Buku',
                      ],
                    ];
                    assets.forEach((ast) => {
                      const monthly = Math.round(
                        Math.max(0, ast.hargaPerolehan - ast.nilaiResidu) /
                          Math.max(1, ast.umurBulan)
                      );
                      const akumulasi = Math.min(
                        ast.hargaPerolehan - ast.nilaiResidu,
                        ast.postedMonths.length * monthly
                      );
                      const nilaiBuku = Math.max(
                        ast.nilaiResidu,
                        ast.hargaPerolehan - akumulasi
                      );
                      sumHarga += ast.hargaPerolehan;
                      sumAkum += akumulasi;
                      sumBuku += nilaiBuku;
                      rows.push([
                        ast.nama,
                        formatTgl(ast.tglPerolehan),
                        `${ast.umurBulan} bln`,
                        Math.round(ast.hargaPerolehan),
                        Math.round(monthly),
                        Math.round(akumulasi),
                        Math.round(nilaiBuku),
                      ]);
                    });
                    rows.push([
                      'Total Aset Tetap',
                      '',
                      '',
                      Math.round(sumHarga),
                      '',
                      Math.round(sumAkum),
                      Math.round(sumBuku),
                    ]);
                    downloadReportPdf({
                      fileName: `Daftar-Aset-Tetap-${targetYm}`,
                      title: 'Daftar Aset Tetap & Penyusutan',
                      subtitle: `Periode ${formatBulanTahun(targetYm)}`,
                      companyName,
                      rows,
                    });
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 text-xs font-semibold text-[var(--ink)] hover:border-[var(--brand)] hover:text-[var(--brand)] cursor-pointer transition-colors"
                >
                  <FileDown className="w-3.5 h-3.5" aria-hidden="true" />
                  Unduh PDF Aset
                </button>
              )}
            </div>
            {!assets.length ? (
              <div className="rounded-lg border border-dashed border-[var(--line)] p-6 text-center text-sm text-[var(--muted)]">
                Belum ada aset tetap terdaftar.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] border-collapse text-sm">
                  <thead>
                    <tr>
                      <th className="text-left text-[11px] uppercase tracking-wider font-bold text-[var(--muted)] py-2 px-2.5 border-b border-[var(--line)]">
                        Nama Aset
                      </th>
                      <th className="text-right text-[11px] uppercase tracking-wider font-bold text-[var(--muted)] py-2 px-2.5 border-b border-[var(--line)]">
                        Harga Perolehan
                      </th>
                      <th className="text-right text-[11px] uppercase tracking-wider font-bold text-[var(--muted)] py-2 px-2.5 border-b border-[var(--line)]">
                        Susut / Bulan
                      </th>
                      <th className="text-right text-[11px] uppercase tracking-wider font-bold text-[var(--muted)] py-2 px-2.5 border-b border-[var(--line)]">
                        Akumulasi
                      </th>
                      <th className="text-right text-[11px] uppercase tracking-wider font-bold text-[var(--muted)] py-2 px-2.5 border-b border-[var(--line)]">
                        Nilai Buku
                      </th>
                      <th className="text-right text-[11px] uppercase tracking-wider font-bold text-[var(--muted)] py-2 px-2.5 border-b border-[var(--line)]">
                        Penyusutan {formatBulanTahun(targetYm)}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {assets.map((ast) => {
                      const monthly = Math.round(
                        Math.max(0, ast.hargaPerolehan - ast.nilaiResidu) /
                          Math.max(1, ast.umurBulan)
                      );
                      const akumulasi = Math.min(
                        ast.hargaPerolehan - ast.nilaiResidu,
                        ast.postedMonths.length * monthly
                      );
                      const nilaiBuku = Math.max(
                        ast.nilaiResidu,
                        ast.hargaPerolehan - akumulasi
                      );
                      const alreadyPosted = ast.postedMonths.includes(targetYm);
                      return (
                        <tr key={ast.id}>
                          <td className="py-2.5 px-2.5 border-b border-[var(--line)]">
                            <div className="font-semibold text-[var(--ink)]">
                              {ast.nama}
                            </div>
                            <div className="text-xs text-[var(--muted)]">
                              Perolehan {formatTgl(ast.tglPerolehan)} · Umur{' '}
                              {ast.umurBulan} bln ({ast.postedMonths.length}x susut)
                            </div>
                          </td>
                          <td className="py-2.5 px-2.5 border-b border-[var(--line)] text-right font-mono-num whitespace-nowrap">
                            {rp(ast.hargaPerolehan)}
                          </td>
                          <td className="py-2.5 px-2.5 border-b border-[var(--line)] text-right font-mono-num whitespace-nowrap">
                            {rp(monthly)}
                          </td>
                          <td className="py-2.5 px-2.5 border-b border-[var(--line)] text-right font-mono-num whitespace-nowrap text-[var(--muted)]">
                            {rp(akumulasi)}
                          </td>
                          <td className="py-2.5 px-2.5 border-b border-[var(--line)] text-right font-mono-num whitespace-nowrap font-bold">
                            {rp(nilaiBuku)}
                          </td>
                          <td className="py-2.5 px-2.5 border-b border-[var(--line)] text-right whitespace-nowrap">
                            {alreadyPosted ? (
                              <span className="text-xs font-bold text-[var(--good)]">
                                Sudah dicatat
                              </span>
                            ) : canManage ? (
                              <button
                                type="button"
                                disabled={isTargetClosed}
                                onClick={() => handleDepreciate(ast)}
                                className="inline-flex items-center gap-1 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1 text-xs font-semibold text-[var(--brand)] hover:border-[var(--brand)] disabled:opacity-45 cursor-pointer"
                              >
                                <Calculator className="w-3.5 h-3.5" aria-hidden="true" />
                                Catat Penyusutan
                              </button>
                            ) : (
                              <span className="text-xs text-[var(--muted)]">—</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      ) : (
        <>
          {canManage && (
            <section className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4 sm:p-5">
              <h2 className="font-head text-lg font-bold text-[var(--ink)] m-0 mb-3">
                Tambah Data Karyawan
              </h2>
              <form onSubmit={handleSaveEmployee} className="flex flex-col gap-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                  <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                    Nama Karyawan
                    <input
                      type="text"
                      placeholder="Contoh: Siti Aminah"
                      value={namaEmp}
                      onChange={(e) => setNamaEmp(e.target.value)}
                      className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--ink)]"
                      required
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                    Jabatan
                    <input
                      type="text"
                      placeholder="Kasir / Staf"
                      value={jabatan}
                      onChange={(e) => setJabatan(e.target.value)}
                      className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--ink)]"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                    Gaji Pokok (Rp)
                    <input
                      type="text"
                      inputMode="numeric"
                      placeholder="3.500.000"
                      value={
                        gapokStr
                          ? num(parseInt(gapokStr.replace(/\D/g, ''), 10) || 0)
                          : ''
                      }
                      onChange={(e) => setGapokStr(e.target.value)}
                      className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm text-right font-mono-num text-[var(--ink)]"
                      required
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                    Tunjangan (Rp)
                    <input
                      type="text"
                      inputMode="numeric"
                      placeholder="0"
                      value={
                        tunjanganStr
                          ? num(
                              parseInt(tunjanganStr.replace(/\D/g, ''), 10) || 0
                            )
                          : ''
                      }
                      onChange={(e) => setTunjanganStr(e.target.value)}
                      className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm text-right font-mono-num text-[var(--ink)]"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                    Potongan PPh 21 (Rp)
                    <input
                      type="text"
                      inputMode="numeric"
                      placeholder="0"
                      value={
                        pphStr
                          ? num(parseInt(pphStr.replace(/\D/g, ''), 10) || 0)
                          : ''
                      }
                      onChange={(e) => setPphStr(e.target.value)}
                      className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm text-right font-mono-num text-[var(--ink)]"
                    />
                  </label>
                </div>
                <div>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--brand)] px-4 py-2 text-xs font-semibold text-[var(--brand-ink)] hover:bg-[var(--brand-hover)] cursor-pointer"
                  >
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    Tambah Karyawan
                  </button>
                </div>
              </form>
            </section>
          )}

          <section className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
              <div>
                <h2 className="font-head text-lg font-bold text-[var(--ink)] m-0">
                  Daftar Gaji Karyawan
                </h2>
                <p className="text-xs text-[var(--muted)] mt-0.5 mb-0 tabular-nums">
                  Total Kotor Aktif: {rp(sumKotor)} · Potongan PPh 21:{' '}
                  {rp(sumPph)} · Dibayar Kas: <strong>{rp(sumBersih)}</strong>
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {employees.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      const rows: (string | number)[][] = [
                        [
                          'Nama',
                          'Jabatan',
                          'Status',
                          'Gaji Pokok',
                          'Tunjangan',
                          'PPh 21',
                          'Gaji Bersih',
                        ],
                      ];
                      employees.forEach((emp) => {
                        const net = Math.max(
                          0,
                          emp.gajiPokok + emp.tunjangan - emp.pph21
                        );
                        rows.push([
                          emp.nama,
                          emp.jabatan,
                          emp.aktif ? 'Aktif' : 'Nonaktif',
                          Math.round(emp.gajiPokok),
                          Math.round(emp.tunjangan),
                          Math.round(emp.pph21),
                          Math.round(net),
                        ]);
                      });
                      rows.push([
                        'Total Karyawan Aktif',
                        `${activeEmps.length} orang`,
                        '',
                        '',
                        '',
                        Math.round(sumPph),
                        Math.round(sumBersih),
                      ]);
                      downloadReportPdf({
                        fileName: `Daftar-Gaji-${targetYm}`,
                        title: 'Daftar Gaji Karyawan',
                        subtitle: `Periode ${formatBulanTahun(targetYm)}`,
                        companyName,
                        rows,
                      });
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 text-xs font-semibold text-[var(--ink)] hover:border-[var(--brand)] hover:text-[var(--brand)] cursor-pointer transition-colors"
                  >
                    <FileDown className="w-3.5 h-3.5" aria-hidden="true" />
                    Unduh PDF Gaji
                  </button>
                )}
                {canManage && (
                  <button
                    type="button"
                    disabled={isTargetClosed || !activeEmps.length}
                    onClick={handleProcessPayroll}
                    className="rounded-lg bg-[var(--brand)] px-4 py-2 text-xs font-semibold text-[var(--brand-ink)] hover:bg-[var(--brand-hover)] disabled:opacity-45 cursor-pointer"
                  >
                    Proses & Posting Gaji {formatBulanTahun(targetYm)}
                  </button>
                )}
              </div>
            </div>

            {!employees.length ? (
              <div className="rounded-lg border border-dashed border-[var(--line)] p-6 text-center text-sm text-[var(--muted)]">
                Belum ada data karyawan.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[650px] border-collapse text-sm">
                  <thead>
                    <tr>
                      <th className="text-left text-[11px] uppercase tracking-wider font-bold text-[var(--muted)] py-2 px-2.5 border-b border-[var(--line)]">
                        Nama & Jabatan
                      </th>
                      <th className="text-right text-[11px] uppercase tracking-wider font-bold text-[var(--muted)] py-2 px-2.5 border-b border-[var(--line)]">
                        Gaji Pokok
                      </th>
                      <th className="text-right text-[11px] uppercase tracking-wider font-bold text-[var(--muted)] py-2 px-2.5 border-b border-[var(--line)]">
                        Tunjangan
                      </th>
                      <th className="text-right text-[11px] uppercase tracking-wider font-bold text-[var(--muted)] py-2 px-2.5 border-b border-[var(--line)]">
                        PPh 21
                      </th>
                      <th className="text-right text-[11px] uppercase tracking-wider font-bold text-[var(--muted)] py-2 px-2.5 border-b border-[var(--line)]">
                        Gaji Bersih
                      </th>
                      <th className="text-right text-[11px] uppercase tracking-wider font-bold text-[var(--muted)] py-2 px-2.5 border-b border-[var(--line)]">
                        Status
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {employees.map((emp) => {
                      const net = Math.max(
                        0,
                        emp.gajiPokok + emp.tunjangan - emp.pph21
                      );
                      return (
                        <tr key={emp.id} className={!emp.aktif ? 'opacity-55' : ''}>
                          <td className="py-2.5 px-2.5 border-b border-[var(--line)]">
                            <div className="font-semibold text-[var(--ink)]">
                              {emp.nama}
                            </div>
                            <div className="text-xs text-[var(--muted)]">
                              {emp.jabatan}
                            </div>
                          </td>
                          <td className="py-2.5 px-2.5 border-b border-[var(--line)] text-right font-mono-num">
                            {rp(emp.gajiPokok)}
                          </td>
                          <td className="py-2.5 px-2.5 border-b border-[var(--line)] text-right font-mono-num">
                            {rp(emp.tunjangan)}
                          </td>
                          <td className="py-2.5 px-2.5 border-b border-[var(--line)] text-right font-mono-num">
                            {rp(emp.pph21)}
                          </td>
                          <td className="py-2.5 px-2.5 border-b border-[var(--line)] text-right font-mono-num font-bold">
                            {rp(net)}
                          </td>
                          <td className="py-2.5 px-2.5 border-b border-[var(--line)] text-right">
                            {canManage ? (
                              <button
                                type="button"
                                onClick={() => onToggleEmployee(emp.id)}
                                className={`rounded-lg border px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                                  emp.aktif
                                    ? 'border-[var(--good)] text-[var(--good)] bg-[var(--good-soft)]'
                                    : 'border-[var(--line)] text-[var(--muted)]'
                                }`}
                              >
                                {emp.aktif ? 'Aktif' : 'Nonaktif'}
                              </button>
                            ) : (
                              <span className="text-xs">
                                {emp.aktif ? 'Aktif' : 'Nonaktif'}
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {payrollRuns.length > 0 && (
              <div className="mt-5 pt-4 border-t border-[var(--line)]">
                <h3 className="font-head text-sm font-bold text-[var(--ink)] mb-2">
                  Riwayat Penggajian Tercatat
                </h3>
                <ul className="list-none p-0 m-0 flex flex-col gap-1.5 text-xs">
                  {payrollRuns
                    .slice()
                    .reverse()
                    .map((r) => (
                      <li
                        key={r.id}
                        className="flex flex-wrap items-center justify-between gap-2 py-1.5 border-b border-[var(--line)] last:border-b-0"
                      >
                        <span>
                          <strong>{formatBulanTahun(r.ym)}</strong> ·{' '}
                          {r.jumlahKaryawan} karyawan (oleh {r.createdBy})
                        </span>
                        <span className="font-mono-num">
                          Kotor {rp(r.totalKotor)} · Bersih {rp(r.totalBersih)}
                        </span>
                      </li>
                    ))}
                </ul>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
