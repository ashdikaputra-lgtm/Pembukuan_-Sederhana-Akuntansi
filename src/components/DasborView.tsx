import React from 'react';
import {
  AlertTriangle,
  ArrowDownCircle,
  Banknote,
  CircleDollarSign,
  FileDown,
  TrendingUp,
} from 'lucide-react';
import { downloadReportPdf } from '../lib/reportExport';
import {
  AKUN,
  Account,
  BLN,
  BULAN,
  JournalEntry,
  PeriodRange,
  formatTgl,
  hitungArus,
  hitungLaporan,
  iso,
  kumulatif,
  lastDay,
  rentang,
  rp,
  saldoAkun,
  todayIso,
} from '../lib/accounting';
import { Invoice, getInvoiceDueInfo } from '../lib/operations';
import { DonutChart, GroupedBarChart } from './SvgCharts';

function DeltaNote({
  current,
  prev,
  invert,
  plabel,
}: {
  current: number;
  prev: number;
  invert?: boolean;
  plabel: string;
}) {
  if (!prev) {
    return (
      <span className="text-xs font-medium text-[var(--muted)]">
        Tanpa pembanding
      </span>
    );
  }
  const d = ((current - prev) / Math.abs(prev)) * 100;
  const good = invert ? d <= 0 : d >= 0;
  return (
    <span
      className={`inline-flex items-center gap-1 text-xs font-semibold ${
        good ? 'text-[var(--good)]' : 'text-[var(--bad)]'
      }`}
    >
      <span aria-hidden="true">{d >= 0 ? '▲' : '▼'}</span>
      {Math.abs(d).toFixed(1).replace('.', ',')}% vs {plabel}
    </span>
  );
}

export function DasborView({
  entries,
  invoices,
  periode,
  accounts = AKUN,
  companyName,
  onGoJurnal,
  onGoFaktur,
}: {
  entries: JournalEntry[];
  invoices: Invoice[];
  periode: PeriodRange;
  accounts?: Account[];
  companyName?: string;
  onGoJurnal: () => void;
  onGoFaktur: () => void;
}) {
  if (!entries.length) {
    return (
      <div className="rounded-xl border border-dashed border-[var(--line)] bg-[var(--surface)] p-8 text-center">
        <p className="text-[var(--muted)] mb-4">
          Belum ada transaksi. Mulai dari menu Jurnal, atau muat data contoh di bagian bawah.
        </p>
        <button
          type="button"
          onClick={onGoJurnal}
          className="inline-flex items-center justify-center rounded-lg bg-[var(--brand)] px-4 py-2 text-sm font-semibold text-[var(--brand-ink)] hover:bg-[var(--brand-hover)] transition-colors cursor-pointer"
        >
          Catat Transaksi Pertama
        </button>
      </div>
    );
  }

  const today = todayIso();
  const urgentInvoices = invoices.filter((inv) => {
    const st = getInvoiceDueInfo(inv, today).status;
    return st === 'terlambat' || st === 'segera';
  });

  const cur = hitungArus(rentang(entries, periode.a, periode.b, accounts), accounts);
  const prv = hitungArus(rentang(entries, periode.pa, periode.pb, accounts), accounts);
  const lap = hitungLaporan(kumulatif(entries, periode.b, accounts), accounts);

  const ey = Number(periode.b.slice(0, 4));
  const em = Number(periode.b.slice(5, 7));
  const months: { y: number; m: number }[] = [];
  for (let i = 5; i >= 0; i--) {
    let mm = em - i;
    let yy = ey;
    while (mm <= 0) {
      mm += 12;
      yy--;
    }
    months.push({ y: yy, m: mm });
  }

  const tr = months.map((x) =>
    hitungArus(
      rentang(
        entries,
        iso(x.y, x.m, 1),
        iso(x.y, x.m, lastDay(x.y, x.m)),
        accounts
      ),
      accounts
    )
  );
  const lbl = months.map((x) => BLN[x.m - 1]);

  const serPendBeban = [
    { n: 'Pendapatan', c: 'var(--c1)', v: tr.map((f) => f.pend) },
    { n: 'Beban', c: 'var(--c3)', v: tr.map((f) => f.beban) },
  ];
  const serKas = [
    { n: 'Kas masuk', c: 'var(--c1)', v: tr.map((f) => f.masuk) },
    { n: 'Kas keluar', c: 'var(--c3)', v: tr.map((f) => f.keluar) },
  ];

  const palette = ['var(--c1)', 'var(--c2)', 'var(--c3)', 'var(--c4)'];
  const parts = accounts
    .filter((x) => x.t === 'aset' && !x.contra)
    .map((x, i) => ({
      n: x.n,
      v: saldoAkun(x, lap.m),
      c: palette[i % palette.length],
    }))
    .filter((p) => p.v > 0);
  const totalAset = parts.reduce((s, p) => s + p.v, 0);

  const kal = cur.laba >= prv.laba ? 'naik' : 'turun';

  return (
    <div className="flex flex-col gap-4">
      {urgentInvoices.length > 0 && (
        <div className="rounded-xl border border-[var(--accent)] bg-[var(--soft)] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs sm:text-sm text-[var(--ink)]">
            <AlertTriangle
              className="w-4 h-4 text-[var(--bad)] shrink-0"
              aria-hidden="true"
            />
            <span>
              <strong>Pengingat Jatuh Tempo:</strong> Ada{' '}
              <strong>{urgentInvoices.length}</strong> faktur yang sudah lewat
              atau mendekati tanggal jatuh tempo.
            </span>
          </div>
          <button
            type="button"
            onClick={onGoFaktur}
            className="rounded-lg bg-[var(--brand)] px-3 py-1.5 text-xs font-semibold text-[var(--brand-ink)] cursor-pointer whitespace-nowrap"
          >
            Lihat Faktur
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-[var(--muted)] m-0">
          {periode.label}: laba bersih{' '}
          <span className="font-semibold text-[var(--ink)] tabular-nums">
            {rp(cur.laba)}
          </span>
          , {kal} dibanding {periode.plabel}.
        </p>
        <button
          type="button"
          onClick={() =>
            downloadReportPdf({
              fileName: `Ringkasan-Dasbor-${periode.a}`,
              title: 'Ringkasan Keuangan Usaha',
              subtitle: `Periode ${periode.label} (vs ${periode.plabel})`,
              companyName,
              rows: [
                ['Indikator Keuangan', periode.label, periode.plabel],
                ['Kas Masuk', Math.round(cur.masuk), Math.round(prv.masuk)],
                ['Kas Keluar', Math.round(cur.keluar), Math.round(prv.keluar)],
                ['Arus Kas Bersih', Math.round(cur.net), Math.round(prv.net)],
                ['Pendapatan', Math.round(cur.pend), Math.round(prv.pend)],
                ['Beban', Math.round(cur.beban), Math.round(prv.beban)],
                [
                  cur.laba < 0 ? 'Rugi Bersih' : 'Laba Bersih',
                  Math.round(cur.laba),
                  Math.round(prv.laba),
                ],
                ['Komposisi Aset', 'Nilai (Rp)', 'Porsi'],
                ...parts.map((p) => [
                  p.n,
                  Math.round(p.v),
                  totalAset ? `${((p.v / totalAset) * 100).toFixed(0)}%` : '0%',
                ]),
                ['Total Aset (Bruto)', Math.round(totalAset), '100%'],
              ],
            })
          }
          className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 text-xs font-semibold text-[var(--ink)] hover:border-[var(--brand)] hover:text-[var(--brand)] cursor-pointer transition-colors"
        >
          <FileDown className="w-3.5 h-3.5" aria-hidden="true" />
          Unduh PDF Ringkasan
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4 flex flex-col gap-1.5 min-w-0">
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--muted)]">
            <span className="w-7 h-7 rounded-lg bg-[var(--soft)] text-[var(--brand)] grid place-items-center shrink-0">
              <Banknote className="w-4 h-4" aria-hidden="true" />
            </span>
            <span>Arus kas bersih</span>
          </div>
          <div className="font-head text-xl font-extrabold tabular-nums tracking-tight text-[var(--ink)]">
            {rp(cur.net)}
          </div>
          <DeltaNote current={cur.net} prev={prv.net} plabel={periode.plabel} />
          <div className="text-xs text-[var(--muted)] tabular-nums">
            Masuk {rp(cur.masuk)} · keluar {rp(cur.keluar)}
          </div>
        </div>

        <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4 flex flex-col gap-1.5 min-w-0">
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--muted)]">
            <span className="w-7 h-7 rounded-lg bg-[var(--soft)] text-[var(--brand)] grid place-items-center shrink-0">
              <CircleDollarSign className="w-4 h-4" aria-hidden="true" />
            </span>
            <span>Pendapatan</span>
          </div>
          <div className="font-head text-xl font-extrabold tabular-nums tracking-tight text-[var(--ink)]">
            {rp(cur.pend)}
          </div>
          <DeltaNote
            current={cur.pend}
            prev={prv.pend}
            plabel={periode.plabel}
          />
          <div className="text-xs text-[var(--muted)]">
            Dari jasa dalam periode ini
          </div>
        </div>

        <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4 flex flex-col gap-1.5 min-w-0">
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--muted)]">
            <span className="w-7 h-7 rounded-lg bg-[var(--soft)] text-[var(--brand)] grid place-items-center shrink-0">
              <ArrowDownCircle className="w-4 h-4" aria-hidden="true" />
            </span>
            <span>Beban</span>
          </div>
          <div className="font-head text-xl font-extrabold tabular-nums tracking-tight text-[var(--ink)]">
            {rp(cur.beban)}
          </div>
          <DeltaNote
            current={cur.beban}
            prev={prv.beban}
            invert
            plabel={periode.plabel}
          />
          <div className="text-xs text-[var(--muted)]">
            Gaji, sewa, listrik, dan penyusutan
          </div>
        </div>

        <div className="rounded-xl border-2 border-[var(--accent)] bg-[var(--surface)] p-4 flex flex-col gap-1.5 min-w-0">
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--muted)]">
            <span className="w-7 h-7 rounded-lg bg-[var(--soft)] text-[var(--brand)] grid place-items-center shrink-0">
              <TrendingUp className="w-4 h-4" aria-hidden="true" />
            </span>
            <span>Laba bersih</span>
          </div>
          <div
            className={`font-head text-xl font-extrabold tabular-nums tracking-tight ${
              cur.laba < 0 ? 'text-[var(--bad)]' : 'text-[var(--good)]'
            }`}
          >
            {rp(cur.laba)}
          </div>
          <DeltaNote
            current={cur.laba}
            prev={prv.laba}
            plabel={periode.plabel}
          />
          <div className="text-xs text-[var(--muted)]">
            Pendapatan dikurangi beban
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1.6fr_1fr] gap-4">
        <section className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4 min-w-0">
          <h2 className="font-head text-base font-bold text-[var(--ink)] m-0">
            Pendapatan vs beban
          </h2>
          <p className="text-xs text-[var(--muted)] mt-0.5 mb-3">
            6 bulan terakhir, berakhir {BULAN[em - 1]} {ey}
          </p>
          <GroupedBarChart
            labels={lbl}
            series={serPendBeban}
            ariaLabel="Diagram batang pendapatan dan beban 6 bulan terakhir"
          />
        </section>

        <section className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4 min-w-0">
          <h2 className="font-head text-base font-bold text-[var(--ink)] m-0">
            Komposisi aset
          </h2>
          <p className="text-xs text-[var(--muted)] mt-0.5 mb-3">
            Per {formatTgl(periode.b)}
          </p>
          {parts.length ? (
            <>
              <DonutChart parts={parts} total={totalAset} />
              <ul className="mt-3 grid gap-2 text-xs list-none p-0 m-0">
                {parts.map((p) => (
                  <li
                    key={p.n}
                    className="grid grid-cols-[auto_1fr_auto_auto] gap-2 items-center"
                  >
                    <i
                      className="inline-block w-2.5 h-2.5 rounded-[3px]"
                      style={{ backgroundColor: p.c }}
                    />
                    <span className="truncate text-[var(--ink)]">{p.n}</span>
                    <b className="font-mono-num text-[var(--ink)]">
                      {rp(p.v)}
                    </b>
                    <span className="text-[var(--muted)] tabular-nums">
                      {totalAset ? ((p.v / totalAset) * 100).toFixed(0) : 0}%
                    </span>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <div className="rounded-lg border border-dashed border-[var(--line)] p-6 text-center text-sm text-[var(--muted)]">
              Belum ada aset.
            </div>
          )}
        </section>
      </div>

      <section className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4 min-w-0">
        <h2 className="font-head text-base font-bold text-[var(--ink)] m-0">
          Arus kas per bulan
        </h2>
        <p className="text-xs text-[var(--muted)] mt-0.5 mb-3">
          Kas masuk dan keluar, 6 bulan terakhir
        </p>
        <GroupedBarChart
          labels={lbl}
          series={serKas}
          ariaLabel="Diagram batang arus kas masuk dan keluar 6 bulan terakhir"
        />
      </section>
    </div>
  );
}
