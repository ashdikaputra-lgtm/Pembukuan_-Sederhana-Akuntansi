import React, { useState, useEffect } from 'react';
import { Copy, FileDown, FileText } from 'lucide-react';
import {
  AKUN,
  Account,
  JournalEntry,
  PeriodRange,
  copyTsvToClipboard,
  formatTgl,
  hitungLaporan,
  isDebitNormal,
  kumulatif,
  num,
  rentang,
  rp,
  saldoAkun,
  sebelum,
} from '../lib/accounting';
import {
  AccountingStatementLine,
  AccountingStatementOptions,
  downloadAccountingStatementPdf,
  downloadAccountingStatementWord,
  downloadReportPdf,
  downloadReportWord,
} from '../lib/reportExport';

function ReportExportBar({
  rows,
  fileName,
  title,
  subtitle,
  companyName,
  statement,
}: {
  rows: (string | number)[][];
  fileName: string;
  title: string;
  subtitle: string;
  companyName?: string;
  statement?: AccountingStatementOptions;
}) {
  const [message, setMessage] = useState('');
  const [busyWord, setBusyWord] = useState(false);

  useEffect(() => {
    setMessage('');
  }, [rows, statement]);

  function handleCopy() {
    if (!rows.length) {
      setMessage('Belum ada data untuk disalin.');
      return;
    }
    copyTsvToClipboard(rows)
      .then(() => setMessage('Tersalin. Tempel di Excel dengan Ctrl+V.'))
      .catch(() =>
        setMessage('Browser menolak menyalin. Pilih tabel lalu salin manual.')
      );
  }

  function handlePdf() {
    if (!rows.length && !statement) {
      setMessage('Belum ada data untuk diunduh.');
      return;
    }
    try {
      if (statement) {
        downloadAccountingStatementPdf(statement);
      } else {
        downloadReportPdf({ fileName, title, subtitle, companyName, rows });
      }
      setMessage('Dokumen PDF berhasil diunduh.');
    } catch {
      setMessage('Gagal membuat dokumen PDF.');
    }
  }

  async function handleWord() {
    if (!rows.length && !statement) {
      setMessage('Belum ada data untuk diunduh.');
      return;
    }
    setBusyWord(true);
    try {
      if (statement) {
        await downloadAccountingStatementWord(statement);
      } else {
        await downloadReportWord({ fileName, title, subtitle, companyName, rows });
      }
      setMessage('Dokumen Word (.docx) berhasil diunduh.');
    } catch {
      setMessage('Gagal membuat dokumen Word.');
    } finally {
      setBusyWord(false);
    }
  }

  return (
    <div className="mt-4 flex flex-wrap items-center gap-2.5">
      <button
        type="button"
        onClick={handlePdf}
        className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--brand)] px-3.5 py-2 text-sm font-semibold text-[var(--brand-ink)] hover:bg-[var(--brand-hover)] cursor-pointer transition-colors"
      >
        <FileDown className="w-4 h-4" aria-hidden="true" />
        Unduh PDF
      </button>
      <button
        type="button"
        onClick={handleWord}
        disabled={busyWord}
        className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--brand)] bg-[var(--soft)] px-3.5 py-2 text-sm font-semibold text-[var(--brand)] hover:brightness-95 disabled:opacity-50 cursor-pointer transition-colors"
      >
        <FileText className="w-4 h-4" aria-hidden="true" />
        {busyWord ? 'Menyiapkan Word...' : 'Unduh Word (.docx)'}
      </button>
      <button
        type="button"
        onClick={handleCopy}
        className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3.5 py-2 text-sm font-semibold text-[var(--ink)] hover:border-[var(--brand)] hover:text-[var(--brand)] cursor-pointer transition-colors"
      >
        <Copy className="w-4 h-4" aria-hidden="true" />
        Salin untuk Excel
      </button>
      <span className="text-xs text-[var(--muted)]" aria-live="polite">
        {message}
      </span>
    </div>
  );
}

export function BukuBesarView({
  entries,
  periode,
  accounts = AKUN,
  companyName,
}: {
  entries: JournalEntry[];
  periode: PeriodRange;
  accounts?: Account[];
  companyName?: string;
}) {
  const [bbAkun, setBbAkun] = useState('1-101');
  const a = accounts.find((x) => x.k === bbAkun) || accounts[0];
  const awal = saldoAkun(a, sebelum(entries, periode.a, accounts));

  let run = awal;
  const sortedEntries = entries
    .slice()
    .sort((x, y) => x.tgl.localeCompare(y.tgl));

  const txRows: {
    tgl: string;
    ket: string;
    d: number;
    k: number;
    run: number;
  }[] = [];
  const exportRows: (string | number)[][] = [
    ['Tanggal', 'Keterangan', 'Debit', 'Kredit', 'Saldo'],
    ['', 'Saldo awal', 0, 0, awal],
  ];

  sortedEntries.forEach((e) =>
    e.baris.forEach((r) => {
      if (r.a !== a.k || e.tgl < periode.a || e.tgl > periode.b) return;
      const d = r.d || 0;
      const k = r.k || 0;
      run += isDebitNormal(a.t, a.contra) ? d - k : k - d;
      txRows.push({ tgl: formatTgl(e.tgl), ket: e.ket, d, k, run });
      exportRows.push([formatTgl(e.tgl), e.ket, d, k, run]);
    })
  );
  exportRows.push(['', 'Saldo akhir', 0, 0, run]);

  return (
    <section>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <h2 className="font-head text-lg font-bold text-[var(--ink)] m-0">
          Buku besar · {periode.label}
        </h2>
      </div>

      <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4">
        <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)] max-w-md">
          Akun
          <select
            id="sel-bb"
            value={a.k}
            onChange={(e) => setBbAkun(e.target.value)}
            className="w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--ink)]"
          >
            {accounts.map((x) => (
              <option key={x.k} value={x.k}>
                {x.k} · {x.n}
              </option>
            ))}
          </select>
        </label>
        <p className="text-xs text-[var(--muted)] mt-2.5 mb-0">
          Saldo normal akun ini di sisi{' '}
          {isDebitNormal(a.t, a.contra) ? 'debit' : 'kredit'}.
        </p>
      </div>

      <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4 mt-3 overflow-x-auto">
        {txRows.length ? (
          <table className="w-full min-w-[460px] border-collapse text-sm">
            <thead>
              <tr>
                <th className="text-left text-[11px] uppercase tracking-wider font-bold text-[var(--muted)] py-2 px-2.5 border-b border-[var(--line)]">
                  Tanggal
                </th>
                <th className="text-left text-[11px] uppercase tracking-wider font-bold text-[var(--muted)] py-2 px-2.5 border-b border-[var(--line)]">
                  Keterangan
                </th>
                <th className="text-right text-[11px] uppercase tracking-wider font-bold text-[var(--muted)] py-2 px-2.5 border-b border-[var(--line)]">
                  Debit
                </th>
                <th className="text-right text-[11px] uppercase tracking-wider font-bold text-[var(--muted)] py-2 px-2.5 border-b border-[var(--line)]">
                  Kredit
                </th>
                <th className="text-right text-[11px] uppercase tracking-wider font-bold text-[var(--muted)] py-2 px-2.5 border-b border-[var(--line)]">
                  Saldo
                </th>
              </tr>
            </thead>
            <tbody>
              <tr className="text-[var(--muted)]">
                <td
                  colSpan={4}
                  className="py-2 px-2.5 border-b border-[var(--line)]"
                >
                  Saldo awal
                </td>
                <td className="py-2 px-2.5 border-b border-[var(--line)] text-right font-mono-num whitespace-nowrap">
                  {num(awal)}
                </td>
              </tr>
              {txRows.map((row, idx) => (
                <tr key={idx}>
                  <td className="py-2 px-2.5 border-b border-[var(--line)] whitespace-nowrap">
                    {row.tgl}
                  </td>
                  <td className="py-2 px-2.5 border-b border-[var(--line)]">
                    {row.ket}
                  </td>
                  <td className="py-2 px-2.5 border-b border-[var(--line)] text-right font-mono-num whitespace-nowrap">
                    {row.d ? num(row.d) : ''}
                  </td>
                  <td className="py-2 px-2.5 border-b border-[var(--line)] text-right font-mono-num whitespace-nowrap">
                    {row.k ? num(row.k) : ''}
                  </td>
                  <td className="py-2 px-2.5 border-b border-[var(--line)] text-right font-mono-num whitespace-nowrap">
                    {num(row.run)}
                  </td>
                </tr>
              ))}
              <tr className="font-bold">
                <td
                  colSpan={4}
                  className="py-2.5 px-2.5 border-t-2 border-[var(--ink)]"
                >
                  Saldo akhir
                </td>
                <td className="py-2.5 px-2.5 border-t-2 border-[var(--ink)] text-right font-mono-num whitespace-nowrap">
                  {rp(run)}
                </td>
              </tr>
            </tbody>
          </table>
        ) : (
          <>
            <table className="w-full min-w-[460px] border-collapse text-sm">
              <tbody>
                <tr className="text-[var(--muted)]">
                  <td className="py-2 px-2.5 border-b border-[var(--line)]">
                    Saldo awal
                  </td>
                  <td className="py-2 px-2.5 border-b border-[var(--line)] text-right font-mono-num whitespace-nowrap">
                    {num(awal)}
                  </td>
                </tr>
              </tbody>
            </table>
            <div className="mt-3 rounded-lg border border-dashed border-[var(--line)] p-5 text-center text-sm text-[var(--muted)]">
              Tidak ada transaksi pada akun ini di periode ini.
            </div>
          </>
        )}
      </div>

      <ReportExportBar
        rows={exportRows}
        fileName={`Buku-Besar-${a.k}-${periode.a}`}
        title={`Buku Besar — ${a.k} ${a.n}`}
        subtitle={`Periode ${periode.label}`}
        companyName={companyName}
      />
    </section>
  );
}

export function NeracaSaldoView({
  entries,
  periode,
  accounts = AKUN,
  companyName,
}: {
  entries: JournalEntry[];
  periode: PeriodRange;
  accounts?: Account[];
  companyName?: string;
}) {
  const m = kumulatif(entries, periode.b, accounts);
  let td = 0;
  let tk = 0;
  const exportRows: (string | number)[][] = [
    ['Kode', 'Akun', 'Debit', 'Kredit'],
  ];

  const rows = accounts.map((a) => {
    const net = (m[a.k]?.d || 0) - (m[a.k]?.k || 0);
    const d = net > 0 ? net : 0;
    const k = net < 0 ? -net : 0;
    td += d;
    tk += k;
    exportRows.push([a.k, a.n, d, k]);
    return { k: a.k, n: a.n, d, kd: k };
  });
  exportRows.push(['', 'Total', td, tk]);
  const ok = td === tk;

  return (
    <section>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <h2 className="font-head text-lg font-bold text-[var(--ink)] m-0">
          Neraca saldo
        </h2>
        <div className="text-xs text-[var(--muted)] flex items-center gap-2">
          <span>Per {formatTgl(periode.b)}</span>
          <span aria-hidden="true">·</span>
          <span
            className={`font-bold ${
              ok ? 'text-[var(--good)]' : 'text-[var(--bad)]'
            }`}
          >
            {ok ? 'Seimbang' : 'Tidak seimbang'}
          </span>
        </div>
      </div>

      <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4 overflow-x-auto">
        <table className="w-full min-w-[460px] border-collapse text-sm">
          <thead>
            <tr>
              <th className="text-left text-[11px] uppercase tracking-wider font-bold text-[var(--muted)] py-2 px-2.5 border-b border-[var(--line)]">
                Kode
              </th>
              <th className="text-left text-[11px] uppercase tracking-wider font-bold text-[var(--muted)] py-2 px-2.5 border-b border-[var(--line)]">
                Akun
              </th>
              <th className="text-right text-[11px] uppercase tracking-wider font-bold text-[var(--muted)] py-2 px-2.5 border-b border-[var(--line)]">
                Debit (Rp)
              </th>
              <th className="text-right text-[11px] uppercase tracking-wider font-bold text-[var(--muted)] py-2 px-2.5 border-b border-[var(--line)]">
                Kredit (Rp)
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.k}>
                <td className="py-2 px-2.5 border-b border-[var(--line)] text-[var(--muted)] font-mono-num">
                  {r.k}
                </td>
                <td className="py-2 px-2.5 border-b border-[var(--line)]">
                  {r.n}
                </td>
                <td className="py-2 px-2.5 border-b border-[var(--line)] text-right font-mono-num whitespace-nowrap">
                  {r.d ? num(r.d) : '–'}
                </td>
                <td className="py-2 px-2.5 border-b border-[var(--line)] text-right font-mono-num whitespace-nowrap">
                  {r.kd ? num(r.kd) : '–'}
                </td>
              </tr>
            ))}
            <tr className="font-bold">
              <td className="py-2.5 px-2.5 border-t-2 border-[var(--ink)]" />
              <td className="py-2.5 px-2.5 border-t-2 border-[var(--ink)]">
                Total
              </td>
              <td className="py-2.5 px-2.5 border-t-2 border-[var(--ink)] text-right font-mono-num whitespace-nowrap">
                {num(td)}
              </td>
              <td className="py-2.5 px-2.5 border-t-2 border-[var(--ink)] text-right font-mono-num whitespace-nowrap">
                {num(tk)}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <ReportExportBar
        rows={exportRows}
        fileName={`Neraca-Saldo-${periode.b}`}
        title="Neraca Saldo"
        subtitle={`Per ${formatTgl(periode.b)} (${ok ? 'Seimbang' : 'Tidak seimbang'})`}
        companyName={companyName}
      />
    </section>
  );
}

export function LabaRugiView({
  entries,
  periode,
  accounts = AKUN,
  companyName,
}: {
  entries: JournalEntry[];
  periode: PeriodRange;
  accounts?: Account[];
  companyName?: string;
}) {
  const cur = hitungLaporan(rentang(entries, periode.a, periode.b, accounts), accounts);
  const prv = hitungLaporan(rentang(entries, periode.pa, periode.pb, accounts), accounts);

  const exportRows: (string | number)[][] = [
    ['Keterangan', periode.label, periode.plabel],
    ['Pendapatan', '', ''],
    ...accounts.filter((x) => x.t === 'pendapatan').map((x) => [
      x.n,
      Math.round(saldoAkun(x, cur.m)),
      Math.round(saldoAkun(x, prv.m)),
    ]),
    ['Total pendapatan', Math.round(cur.pend), Math.round(prv.pend)],
    ['Beban', '', ''],
    ...accounts.filter((x) => x.t === 'beban').map((x) => [
      x.n,
      Math.round(saldoAkun(x, cur.m)),
      Math.round(saldoAkun(x, prv.m)),
    ]),
    ['Total beban', Math.round(cur.beban), Math.round(prv.beban)],
    [
      cur.laba < 0 ? 'Rugi bersih' : 'Laba bersih',
      Math.round(cur.laba),
      Math.round(prv.laba),
    ],
  ];

  const pendAkun = accounts.filter((x) => x.t === 'pendapatan');
  const bebanUsahaAkun = accounts.filter(
    (x) => x.t === 'beban' && x.k !== '5-105'
  );
  const pajakAkun = accounts.find((x) => x.k === '5-105');
  const totalBebanUsaha = bebanUsahaAkun.reduce(
    (s, x) => s + saldoAkun(x, cur.m),
    0
  );
  const bebanPajak = pajakAkun ? saldoAkun(pajakAkun, cur.m) : 0;
  const labaUsaha = cur.pend - totalBebanUsaha;

  const statementLines: AccountingStatementLine[] = [
    { label: 'PENDAPATAN USAHA', indent: 0, bold: true },
    ...(pendAkun.length === 1
      ? [
          {
            label: pendAkun[0].n,
            indent: 1 as const,
            totalCol: Math.round(saldoAkun(pendAkun[0], cur.m)),
          },
        ]
      : [
          ...pendAkun.map((x, idx) => ({
            label: x.n,
            indent: 1 as const,
            detailCol: Math.round(saldoAkun(x, cur.m)),
            underlineDetail:
              idx === pendAkun.length - 1 ? ('single' as const) : undefined,
          })),
          {
            label: 'Jumlah Pendapatan Usaha',
            indent: 2 as const,
            totalCol: Math.round(cur.pend),
            bold: true,
          },
        ]),
    {
      label: 'Beban-beban Usaha:',
      indent: 0,
      bold: true,
      spacerBefore: true,
    },
    ...bebanUsahaAkun.map((x, idx) => ({
      label: x.n,
      indent: 1 as const,
      detailCol: Math.round(saldoAkun(x, cur.m)),
      underlineDetail:
        idx === bebanUsahaAkun.length - 1 ? ('single' as const) : undefined,
    })),
    {
      label: 'Jumlah Beban Usaha',
      indent: 2,
      totalCol: Math.round(totalBebanUsaha),
      isParensTotal: totalBebanUsaha >= 0,
      underlineTotal: 'single',
      bold: true,
    },
    {
      label: labaUsaha < 0 ? 'Rugi Usaha' : 'Laba Usaha',
      indent: 2,
      totalCol: Math.round(labaUsaha),
      bold: true,
    },
    {
      label: 'Pajak Penghasilan',
      indent: 1,
      totalCol: Math.round(bebanPajak),
      isParensTotal: bebanPajak >= 0,
      underlineTotal: 'single',
    },
    {
      label: cur.laba < 0 ? 'Rugi bersih' : 'Laba bersih',
      indent: 2,
      totalCol: Math.round(cur.laba),
      underlineTotal: 'double',
      bold: true,
    },
  ];

  const statement: AccountingStatementOptions = {
    fileName: `Laba-Rugi-${periode.a}`,
    companyName,
    title: 'Laporan Laba Rugi',
    periodLine: `Periode ${periode.label} (berakhir ${formatTgl(periode.b)})`,
    unitLine: '(dalam rupiah)',
    lines: statementLines,
  };

  return (
    <section>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <h2 className="font-head text-lg font-bold text-[var(--ink)] m-0">
          Laporan laba rugi
        </h2>
        <span className="text-xs text-[var(--muted)]">
          {periode.label} dibandingkan {periode.plabel}
        </span>
      </div>

      <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4 overflow-x-auto">
        <table className="w-full min-w-[460px] border-collapse text-sm">
          <thead>
            <tr>
              <th className="text-left text-[11px] uppercase tracking-wider font-bold text-[var(--muted)] py-2 px-2.5 border-b border-[var(--line)]">
                Keterangan
              </th>
              <th className="text-right text-[11px] uppercase tracking-wider font-bold text-[var(--muted)] py-2 px-2.5 border-b border-[var(--line)]">
                {periode.label}
              </th>
              <th className="text-right text-[11px] uppercase tracking-wider font-bold text-[var(--muted)] py-2 px-2.5 border-b border-[var(--line)]">
                Pembanding
              </th>
            </tr>
          </thead>
          <tbody>
            <tr className="font-bold text-[var(--brand)] bg-[var(--soft)]">
              <td colSpan={3} className="py-2 px-2.5 border-b border-[var(--line)]">
                Pendapatan
              </td>
            </tr>
            {accounts.filter((x) => x.t === 'pendapatan').map((x) => (
              <tr key={x.k}>
                <td className="py-2 px-2.5 border-b border-[var(--line)]">
                  {x.n}
                </td>
                <td className="py-2 px-2.5 border-b border-[var(--line)] text-right font-mono-num whitespace-nowrap">
                  {num(saldoAkun(x, cur.m))}
                </td>
                <td className="py-2 px-2.5 border-b border-[var(--line)] text-right font-mono-num whitespace-nowrap">
                  {num(saldoAkun(x, prv.m))}
                </td>
              </tr>
            ))}
            <tr className="font-bold">
              <td className="py-2 px-2.5 border-b border-[var(--line)]">
                Total pendapatan
              </td>
              <td className="py-2 px-2.5 border-b border-[var(--line)] text-right font-mono-num whitespace-nowrap">
                {num(cur.pend)}
              </td>
              <td className="py-2 px-2.5 border-b border-[var(--line)] text-right font-mono-num whitespace-nowrap">
                {num(prv.pend)}
              </td>
            </tr>

            <tr className="font-bold text-[var(--brand)] bg-[var(--soft)]">
              <td colSpan={3} className="py-2 px-2.5 border-b border-[var(--line)]">
                Beban
              </td>
            </tr>
            {accounts.filter((x) => x.t === 'beban').map((x) => (
              <tr key={x.k}>
                <td className="py-2 px-2.5 border-b border-[var(--line)]">
                  {x.n}
                </td>
                <td className="py-2 px-2.5 border-b border-[var(--line)] text-right font-mono-num whitespace-nowrap">
                  {num(saldoAkun(x, cur.m))}
                </td>
                <td className="py-2 px-2.5 border-b border-[var(--line)] text-right font-mono-num whitespace-nowrap">
                  {num(saldoAkun(x, prv.m))}
                </td>
              </tr>
            ))}
            <tr className="font-bold">
              <td className="py-2 px-2.5 border-b border-[var(--line)]">
                Total beban
              </td>
              <td className="py-2 px-2.5 border-b border-[var(--line)] text-right font-mono-num whitespace-nowrap">
                {num(cur.beban)}
              </td>
              <td className="py-2 px-2.5 border-b border-[var(--line)] text-right font-mono-num whitespace-nowrap">
                {num(prv.beban)}
              </td>
            </tr>

            <tr className="font-bold">
              <td className="py-2.5 px-2.5 border-t-2 border-[var(--ink)]">
                {cur.laba < 0 ? 'Rugi bersih' : 'Laba bersih'}
              </td>
              <td className="py-2.5 px-2.5 border-t-2 border-[var(--ink)] text-right font-mono-num whitespace-nowrap">
                {num(cur.laba)}
              </td>
              <td className="py-2.5 px-2.5 border-t-2 border-[var(--ink)] text-right font-mono-num whitespace-nowrap">
                {num(prv.laba)}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <ReportExportBar
        rows={exportRows}
        fileName={`Laba-Rugi-${periode.a}`}
        title="Laporan Laba Rugi"
        subtitle={`${periode.label} dibandingkan ${periode.plabel}`}
        companyName={companyName}
        statement={statement}
      />
    </section>
  );
}

export function NeracaView({
  entries,
  periode,
  accounts = AKUN,
  companyName,
}: {
  entries: JournalEntry[];
  periode: PeriodRange;
  accounts?: Account[];
  companyName?: string;
}) {
  const lap = hitungLaporan(kumulatif(entries, periode.b, accounts), accounts);
  const pasiva = lap.kew + lap.ekuitas;
  const ok = lap.aset === pasiva;

  const asetAkun = accounts.filter((x) => x.t === 'aset');
  const kewajibanAkun = accounts.filter((x) => x.t === 'kewajiban');
  const modalAkun = accounts.filter((x) => x.t === 'modal');
  const priveAkun = accounts.filter((x) => x.t === 'prive');

  const exportRows: (string | number)[][] = [
    ['Keterangan', 'Jumlah'],
    ['ASET', ''],
    ...asetAkun.map((x) => [x.n, saldoAkun(x, lap.m)]),
    ['Total aset', lap.aset],
    ['KEWAJIBAN DAN EKUITAS', ''],
    ...kewajibanAkun.map((x) => [x.n, saldoAkun(x, lap.m)]),
    ...modalAkun.map((x) => [x.n, saldoAkun(x, lap.m)]),
    ['Laba (rugi) berjalan', lap.laba],
    ...priveAkun.map((x) => [x.n, -saldoAkun(x, lap.m)]),
    ['Total ekuitas', lap.ekuitas],
    ['Total kewajiban dan ekuitas', pasiva],
  ];

  const neracaStatementLines: AccountingStatementLine[] = [
    { label: 'ASET', indent: 0, bold: true },
    ...asetAkun.map((x, idx) => ({
      label: x.n,
      indent: 1 as const,
      detailCol: Math.round(saldoAkun(x, lap.m)),
      underlineDetail:
        idx === asetAkun.length - 1 ? ('single' as const) : undefined,
    })),
    {
      label: 'Jumlah Aset',
      indent: 2,
      totalCol: Math.round(lap.aset),
      underlineTotal: 'double',
      bold: true,
    },
    {
      label: 'KEWAJIBAN DAN EKUITAS',
      indent: 0,
      bold: true,
      spacerBefore: true,
    },
    { label: 'Kewajiban:', indent: 1, bold: true },
    ...kewajibanAkun.map((x, idx) => ({
      label: x.n,
      indent: 2 as const,
      detailCol: Math.round(saldoAkun(x, lap.m)),
      underlineDetail:
        idx === kewajibanAkun.length - 1 ? ('single' as const) : undefined,
    })),
    {
      label: 'Jumlah Kewajiban',
      indent: 2,
      totalCol: Math.round(lap.kew),
      bold: true,
    },
    { label: 'Ekuitas:', indent: 1, bold: true, spacerBefore: true },
    ...modalAkun.map((x) => ({
      label: x.n,
      indent: 2 as const,
      detailCol: Math.round(saldoAkun(x, lap.m)),
    })),
    {
      label: 'Laba (rugi) berjalan',
      indent: 2,
      detailCol: Math.round(lap.laba),
    },
    ...priveAkun.map((x, idx) => {
      const val = saldoAkun(x, lap.m);
      return {
        label: x.n,
        indent: 2 as const,
        detailCol: Math.round(-val),
        isParensDetail: val > 0,
        underlineDetail:
          idx === priveAkun.length - 1 ? ('single' as const) : undefined,
      };
    }),
    {
      label: 'Jumlah Ekuitas',
      indent: 2,
      totalCol: Math.round(lap.ekuitas),
      underlineTotal: 'single',
      bold: true,
    },
    {
      label: 'Jumlah Kewajiban dan Ekuitas',
      indent: 1,
      totalCol: Math.round(pasiva),
      underlineTotal: 'double',
      bold: true,
    },
  ];

  const neracaStatement: AccountingStatementOptions = {
    fileName: `Neraca-${periode.b}`,
    companyName,
    title: 'Laporan Posisi Keuangan (Neraca)',
    periodLine: `Per ${formatTgl(periode.b)}`,
    unitLine: '(dalam rupiah)',
    lines: neracaStatementLines,
  };

  return (
    <section>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <h2 className="font-head text-lg font-bold text-[var(--ink)] m-0">
          Neraca
        </h2>
        <div className="text-xs text-[var(--muted)] flex items-center gap-2">
          <span>Per {formatTgl(periode.b)}</span>
          <span aria-hidden="true">·</span>
          <span
            className={`font-bold ${
              ok ? 'text-[var(--good)]' : 'text-[var(--bad)]'
            }`}
          >
            {ok ? 'Seimbang' : 'Tidak seimbang'}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4 overflow-x-auto">
          <h3 className="font-head text-base font-bold text-[var(--ink)] mb-2">
            Aset
          </h3>
          <table className="w-full min-w-[280px] border-collapse text-sm">
            <tbody>
              {asetAkun.map((x) => (
                <tr key={x.k}>
                  <td className="py-2 px-2.5 border-b border-[var(--line)]">
                    {x.n}
                  </td>
                  <td className="py-2 px-2.5 border-b border-[var(--line)] text-right font-mono-num whitespace-nowrap">
                    {num(saldoAkun(x, lap.m))}
                  </td>
                </tr>
              ))}
              <tr className="font-bold">
                <td className="py-2.5 px-2.5 border-t-2 border-[var(--ink)]">
                  Total aset
                </td>
                <td className="py-2.5 px-2.5 border-t-2 border-[var(--ink)] text-right font-mono-num whitespace-nowrap">
                  {rp(lap.aset)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4 overflow-x-auto">
          <h3 className="font-head text-base font-bold text-[var(--ink)] mb-2">
            Kewajiban dan ekuitas
          </h3>
          <table className="w-full min-w-[280px] border-collapse text-sm">
            <tbody>
              <tr className="font-bold text-[var(--brand)] bg-[var(--soft)]">
                <td
                  colSpan={2}
                  className="py-2 px-2.5 border-b border-[var(--line)]"
                >
                  Kewajiban
                </td>
              </tr>
              {kewajibanAkun.map((x) => (
                <tr key={x.k}>
                  <td className="py-2 px-2.5 border-b border-[var(--line)]">
                    {x.n}
                  </td>
                  <td className="py-2 px-2.5 border-b border-[var(--line)] text-right font-mono-num whitespace-nowrap">
                    {num(saldoAkun(x, lap.m))}
                  </td>
                </tr>
              ))}

              <tr className="font-bold text-[var(--brand)] bg-[var(--soft)]">
                <td
                  colSpan={2}
                  className="py-2 px-2.5 border-b border-[var(--line)]"
                >
                  Ekuitas
                </td>
              </tr>
              {modalAkun.map((x) => (
                <tr key={x.k}>
                  <td className="py-2 px-2.5 border-b border-[var(--line)]">
                    {x.n}
                  </td>
                  <td className="py-2 px-2.5 border-b border-[var(--line)] text-right font-mono-num whitespace-nowrap">
                    {num(saldoAkun(x, lap.m))}
                  </td>
                </tr>
              ))}
              <tr>
                <td className="py-2 px-2.5 border-b border-[var(--line)]">
                  Laba (rugi) berjalan
                </td>
                <td className="py-2 px-2.5 border-b border-[var(--line)] text-right font-mono-num whitespace-nowrap">
                  {num(lap.laba)}
                </td>
              </tr>
              {priveAkun.map((x) => {
                const v = saldoAkun(x, lap.m);
                return (
                  <tr key={x.k}>
                    <td className="py-2 px-2.5 border-b border-[var(--line)]">
                      {x.n}
                    </td>
                    <td className="py-2 px-2.5 border-b border-[var(--line)] text-right font-mono-num whitespace-nowrap">
                      {(v ? '-' : '') + num(v)}
                    </td>
                  </tr>
                );
              })}
              <tr className="font-bold">
                <td className="py-2 px-2.5 border-b border-[var(--line)]">
                  Total ekuitas
                </td>
                <td className="py-2 px-2.5 border-b border-[var(--line)] text-right font-mono-num whitespace-nowrap">
                  {num(lap.ekuitas)}
                </td>
              </tr>
              <tr className="font-bold">
                <td className="py-2.5 px-2.5 border-t-2 border-[var(--ink)]">
                  Total kewajiban dan ekuitas
                </td>
                <td className="py-2.5 px-2.5 border-t-2 border-[var(--ink)] text-right font-mono-num whitespace-nowrap">
                  {rp(pasiva)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <ReportExportBar
        rows={exportRows}
        fileName={`Neraca-${periode.b}`}
        title="Laporan Neraca"
        subtitle={`Per ${formatTgl(periode.b)} (${ok ? 'Seimbang' : 'Tidak seimbang'})`}
        companyName={companyName}
        statement={neracaStatement}
      />
    </section>
  );
}
