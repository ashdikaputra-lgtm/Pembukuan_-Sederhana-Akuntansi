import React, { useState } from 'react';
import {
  AlertCircle,
  Copy,
  Download,
  FileDown,
  FileSpreadsheet,
  FileText,
} from 'lucide-react';
import {
  AKUN,
  Account,
  JournalEntry,
  PeriodRange,
  copyTsvToClipboard,
  hitungLaporan,
  rentang,
  rp,
  saldoAkun,
} from '../lib/accounting';
import { Invoice, TaxConfig, buildEFakturRows } from '../lib/operations';
import { downloadReportPdf, downloadReportWord } from '../lib/reportExport';

export function PajakView({
  entries,
  invoices,
  periode,
  taxConfig,
  accounts = AKUN,
  canManage,
  onSaveTaxConfig,
}: {
  entries: JournalEntry[];
  invoices: Invoice[];
  periode: PeriodRange;
  taxConfig: TaxConfig;
  accounts?: Account[];
  canManage: boolean;
  onSaveTaxConfig: (cfg: TaxConfig) => void;
}) {
  const [draftCfg, setDraftCfg] = useState<TaxConfig>(taxConfig);
  const [savedMsg, setSavedMsg] = useState('');
  const [copyMsg, setCopyMsg] = useState('');

  const cur = hitungLaporan(rentang(entries, periode.a, periode.b, accounts), accounts);
  const ppnKeluaran = saldoAkun(
    accounts.find((a) => a.k === '2-102')!,
    cur.m
  );
  const ppnMasukan = saldoAkun(
    accounts.find((a) => a.k === '1-104')!,
    cur.m
  );
  const ppnNeto = ppnKeluaran - ppnMasukan;
  const utangPph = saldoAkun(accounts.find((a) => a.k === '2-103')!, cur.m);
  const estimasiPphFinal = Math.round(
    (Math.max(0, cur.pend) * taxConfig.pphFinalTarif) / 100
  );

  const eFakturRows = buildEFakturRows(
    invoices,
    taxConfig,
    periode.a,
    periode.b
  );
  const salesInvoicesCount = invoices.filter(
    (i) => i.jenis === 'penjualan' && i.tgl >= periode.a && i.tgl <= periode.b
  ).length;

  function handleSaveConfig(e: React.FormEvent) {
    e.preventDefault();
    onSaveTaxConfig(draftCfg);
    setSavedMsg('Pengaturan tarif pajak & identitas PKP disimpan.');
    window.setTimeout(() => setSavedMsg(''), 3000);
  }

  function handleCopyEFaktur() {
    copyTsvToClipboard(eFakturRows)
      .then(() =>
        setCopyMsg('Format e-Faktur tersalin (TSV). Siap ditempel di spreadsheet.')
      )
      .catch(() => setCopyMsg('Gagal menyalin otomatis. Gunakan tombol unduh CSV.'));
  }

  function handleDownloadCsv() {
    const csv = eFakturRows
      .map((r) =>
        r
          .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
          .join(',')
      )
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `eFaktur-${periode.a}_sd_${periode.b}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  const taxSummaryRows: (string | number)[][] = [
    ['Komponen Pajak', 'Keterangan', 'Nilai (Rp)'],
    ['Pendapatan Periode', 'Dasar perhitungan PPh Final UMKM', Math.round(cur.pend)],
    ['PPN Keluaran (2-102)', `Tarif ${taxConfig.ppnTarif}%`, Math.round(ppnKeluaran)],
    ['PPN Masukan (1-104)', 'Kredit pajak masukan', Math.round(ppnMasukan)],
    [
      ppnNeto >= 0 ? 'PPN Kurang Bayar' : 'PPN Lebih Bayar',
      'PPN Keluaran - PPN Masukan',
      Math.round(Math.abs(ppnNeto)),
    ],
    [
      'Estimasi PPh Final UMKM',
      `Tarif ${taxConfig.pphFinalTarif}% dari peredaran bruto`,
      Math.round(estimasiPphFinal),
    ],
    ['Utang PPh Potong/Pungut (2-103)', 'PPh 21 & PPh 23 terutang', Math.round(utangPph)],
  ];

  function handleDownloadTaxPdf() {
    downloadReportPdf({
      fileName: `Rekap-Pajak-${periode.a}`,
      title: 'Rekapitulasi Pajak (PPN & PPh)',
      subtitle: `Periode ${periode.label} (Perlu verifikasi konsultan pajak)`,
      companyName: taxConfig.namaPkp,
      rows: taxSummaryRows,
    });
    setCopyMsg('Rekap pajak PDF berhasil diunduh.');
  }

  async function handleDownloadTaxWord() {
    await downloadReportWord({
      fileName: `Rekap-Pajak-${periode.a}`,
      title: 'Rekapitulasi Pajak (PPN & PPh)',
      subtitle: `Periode ${periode.label} (Perlu verifikasi konsultan pajak)`,
      companyName: taxConfig.namaPkp,
      rows: taxSummaryRows,
    });
    setCopyMsg('Rekap pajak Word (.docx) berhasil diunduh.');
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="rounded-xl border border-[var(--accent)] bg-[var(--soft)] p-4 flex items-start gap-3">
        <AlertCircle
          className="w-5 h-5 text-[var(--brand)] shrink-0 mt-0.5"
          aria-hidden="true"
        />
        <div className="text-xs sm:text-sm text-[var(--ink)]">
          <strong className="font-bold">
            Perlu Pemeriksaan Akuntan / Konsultan Pajak:
          </strong>{' '}
          Perhitungan PPN, PPh, dan format e-Faktur di bawah ini bersifat
          estimasi pembukuan. Tarif dan ketentuan pajak dapat berubah sewaktu-waktu
          mengikuti regulasi terbaru, sehingga perlu diperiksa kembali oleh
          akuntan atau konsultan pajak sebelum pelaporan resmi.
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4">
          <div className="text-xs font-semibold text-[var(--muted)]">
            PPN Keluaran (2-102)
          </div>
          <div className="font-head text-xl font-extrabold tabular-nums text-[var(--ink)] mt-1">
            {rp(ppnKeluaran)}
          </div>
          <div className="text-xs text-[var(--muted)] mt-1">
            Dari penjualan periode {periode.label}
          </div>
        </div>

        <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4">
          <div className="text-xs font-semibold text-[var(--muted)]">
            PPN Masukan (1-104)
          </div>
          <div className="font-head text-xl font-extrabold tabular-nums text-[var(--ink)] mt-1">
            {rp(ppnMasukan)}
          </div>
          <div className="text-xs text-[var(--muted)] mt-1">
            Dari pembelian periode {periode.label}
          </div>
        </div>

        <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4">
          <div className="text-xs font-semibold text-[var(--muted)]">
            PPN {ppnNeto >= 0 ? 'Kurang Bayar' : 'Lebih Bayar'}
          </div>
          <div
            className={`font-head text-xl font-extrabold tabular-nums mt-1 ${
              ppnNeto > 0 ? 'text-[var(--bad)]' : 'text-[var(--good)]'
            }`}
          >
            {rp(Math.abs(ppnNeto))}
          </div>
          <div className="text-xs text-[var(--muted)] mt-1">
            PPN Keluaran dikurangi PPN Masukan
          </div>
        </div>

        <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4">
          <div className="text-xs font-semibold text-[var(--muted)]">
            Estimasi PPh Final ({taxConfig.pphFinalTarif}%)
          </div>
          <div className="font-head text-xl font-extrabold tabular-nums text-[var(--ink)] mt-1">
            {rp(estimasiPphFinal)}
          </div>
          <div className="text-xs text-[var(--muted)] mt-1">
            Utang PPh Potong/Pungut: {rp(utangPph)}
          </div>
        </div>
      </div>

      {canManage && (
        <section className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4 sm:p-5">
          <h2 className="font-head text-lg font-bold text-[var(--ink)] m-0 mb-3">
            Pengaturan Tarif Pajak & Identitas PKP
          </h2>
          <form onSubmit={handleSaveConfig} className="flex flex-col gap-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                Tarif PPN (%)
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  max="100"
                  value={draftCfg.ppnTarif}
                  onChange={(e) =>
                    setDraftCfg({
                      ...draftCfg,
                      ppnTarif: parseFloat(e.target.value) || 0,
                    })
                  }
                  className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm font-mono-num text-[var(--ink)]"
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                Tarif PPh Final UMKM (%)
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  max="100"
                  value={draftCfg.pphFinalTarif}
                  onChange={(e) =>
                    setDraftCfg({
                      ...draftCfg,
                      pphFinalTarif: parseFloat(e.target.value) || 0,
                    })
                  }
                  className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm font-mono-num text-[var(--ink)]"
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                Tarif PPh 23 Jasa (%)
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  max="100"
                  value={draftCfg.pph23Tarif}
                  onChange={(e) =>
                    setDraftCfg({
                      ...draftCfg,
                      pph23Tarif: parseFloat(e.target.value) || 0,
                    })
                  }
                  className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm font-mono-num text-[var(--ink)]"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                Nama Pengusaha Kena Pajak (PKP)
                <input
                  type="text"
                  value={draftCfg.namaPkp}
                  onChange={(e) =>
                    setDraftCfg({ ...draftCfg, namaPkp: e.target.value })
                  }
                  className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--ink)]"
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                NPWP Perusahaan
                <input
                  type="text"
                  value={draftCfg.npwpPerusahaan}
                  onChange={(e) =>
                    setDraftCfg({ ...draftCfg, npwpPerusahaan: e.target.value })
                  }
                  className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm font-mono-num text-[var(--ink)]"
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                Alamat PKP
                <input
                  type="text"
                  value={draftCfg.alamatPkp}
                  onChange={(e) =>
                    setDraftCfg({ ...draftCfg, alamatPkp: e.target.value })
                  }
                  className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--ink)]"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="submit"
                className="rounded-lg bg-[var(--brand)] px-4 py-2 text-xs font-semibold text-[var(--brand-ink)] hover:bg-[var(--brand-hover)] cursor-pointer"
              >
                Simpan Pengaturan Pajak
              </button>
              {savedMsg && (
                <span className="text-xs font-semibold text-[var(--good)]">
                  {savedMsg}
                </span>
              )}
            </div>
          </form>
        </section>
      )}

      <section className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <h2 className="font-head text-lg font-bold text-[var(--ink)] m-0 flex items-center gap-2">
              <FileSpreadsheet className="w-5 h-5 text-[var(--brand)]" aria-hidden="true" />
              Pratinjau Format e-Faktur ({periode.label})
            </h2>
            <p className="text-xs text-[var(--muted)] mt-0.5 mb-0">
              Menampilkan baris FK / LT / OF dari {salesInvoicesCount} faktur penjualan pada periode ini.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadTaxPdf}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 text-xs font-semibold text-[var(--ink)] hover:border-[var(--brand)] hover:text-[var(--brand)] cursor-pointer"
            >
              <FileDown className="w-3.5 h-3.5" aria-hidden="true" />
              Unduh PDF Pajak
            </button>
            <button
              type="button"
              onClick={handleDownloadTaxWord}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 text-xs font-semibold text-[var(--ink)] hover:border-[var(--brand)] hover:text-[var(--brand)] cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" aria-hidden="true" />
              Unduh Word Pajak
            </button>
            <button
              type="button"
              onClick={handleCopyEFaktur}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 text-xs font-semibold text-[var(--ink)] hover:border-[var(--brand)] hover:text-[var(--brand)] cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
              Salin e-Faktur
            </button>
            <button
              type="button"
              onClick={handleDownloadCsv}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--brand)] px-3 py-1.5 text-xs font-semibold text-[var(--brand-ink)] hover:bg-[var(--brand-hover)] cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Unduh CSV e-Faktur
            </button>
          </div>
        </div>

        {copyMsg && (
          <p className="text-xs font-medium text-[var(--brand)] mb-2">
            {copyMsg}
          </p>
        )}

        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] border-collapse text-xs font-mono-num">
            <thead>
              <tr>
                {eFakturRows[0].slice(0, 10).map((col, idx) => (
                  <th
                    key={idx}
                    className="text-left uppercase tracking-wider font-bold text-[var(--muted)] py-2 px-2 border-b border-[var(--line)]"
                  >
                    {String(col)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {eFakturRows.slice(1).map((row, idx) => (
                <tr key={idx}>
                  {row.slice(0, 10).map((cell, cidx) => (
                    <td
                      key={cidx}
                      className="py-2 px-2 border-b border-[var(--line)] whitespace-nowrap"
                    >
                      {String(cell)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
