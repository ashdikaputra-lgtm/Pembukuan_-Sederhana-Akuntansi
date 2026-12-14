import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CalendarPlus,
  CheckCircle2,
  FileDown,
  Lock,
  Unlock,
} from 'lucide-react';
import {
  AKUN,
  Account,
  JournalEntry,
  formatBulanTahun,
  hitungLaporan,
  iso,
  kumulatif,
  lastDay,
  pad2,
  rentang,
  rp,
} from '../lib/accounting';
import { PeriodClosingRecord, getNextYm } from '../lib/operations';
import { downloadReportPdf } from '../lib/reportExport';

export function PenutupanView({
  entries,
  closedPeriods,
  openedPeriods,
  activeYm,
  selectedYear,
  accounts = AKUN,
  companyName,
  canClose,
  canReopen,
  onClosePeriod,
  onActivateNextPeriod,
  onReopenPeriod,
  onGoJurnal,
}: {
  entries: JournalEntry[];
  closedPeriods: PeriodClosingRecord[];
  openedPeriods: string[];
  activeYm: string;
  selectedYear: number;
  accounts?: Account[];
  companyName?: string;
  canClose: boolean;
  canReopen: boolean;
  onClosePeriod: (record: PeriodClosingRecord, createNext?: boolean) => void;
  onActivateNextPeriod: (fromYm: string) => void;
  onReopenPeriod: (ym: string) => void;
  onGoJurnal: () => void;
}) {
  const [armedReopenYm, setArmedReopenYm] = useState<string | null>(null);
  const [notice, setNotice] = useState<string>('');

  const months = useMemo(() => {
    const list: string[] = [];
    for (let m = 1; m <= 12; m++) {
      list.push(`${selectedYear}-${pad2(m)}`);
    }
    return list;
  }, [selectedYear]);

  const activeStats = useMemo(() => {
    const [yy, mm] = activeYm.split('-').map(Number);
    const start = iso(yy, mm, 1);
    const end = iso(yy, mm, lastDay(yy, mm));
    const count = entries.filter((e) => e.tgl >= start && e.tgl <= end).length;
    const lapBulan = hitungLaporan(rentang(entries, start, end, accounts), accounts);
    const lapKumulatif = hitungLaporan(kumulatif(entries, end, accounts), accounts);
    const closedRec = closedPeriods.find((c) => c.ym === activeYm);
    const isBalanced =
      lapKumulatif.aset === lapKumulatif.kew + lapKumulatif.ekuitas;
    return { count, lapBulan, lapKumulatif, closedRec, isBalanced };
  }, [activeYm, entries, closedPeriods, accounts]);

  const nextActiveYm = getNextYm(activeYm);

  function buildRecord(
    ym: string,
    labaBulan: number,
    totalAset: number,
    totalPasiva: number
  ): PeriodClosingRecord {
    return {
      ym,
      closedAt: new Date().toISOString(),
      closedBy: '',
      labaBersih: labaBulan,
      totalAset,
      totalPasiva,
    };
  }

  function handleCloseAndNext(
    ym: string,
    labaBulan: number,
    totalAset: number,
    totalPasiva: number
  ) {
    const nextYm = getNextYm(ym);
    onClosePeriod(
      buildRecord(ym, labaBulan, totalAset, totalPasiva),
      true
    );
    setNotice(
      `Periode ${formatBulanTahun(ym)} berhasil disimpan & dikunci. Periode baru ${formatBulanTahun(nextYm)} sudah dibuat dan diaktifkan.`
    );
  }

  function handleCloseOnly(
    ym: string,
    labaBulan: number,
    totalAset: number,
    totalPasiva: number
  ) {
    onClosePeriod(
      buildRecord(ym, labaBulan, totalAset, totalPasiva),
      false
    );
    setNotice(`Periode ${formatBulanTahun(ym)} berhasil disimpan & dikunci.`);
  }

  function handleDownloadPdf() {
    const rows: (string | number)[][] = [
      [
        'Bulan',
        'Transaksi',
        'Laba Bersih Bulan Ini',
        'Total Aset Akhir',
        'Status',
        'Keterangan',
      ],
    ];
    months.forEach((ym) => {
      const [yy, mm] = ym.split('-').map(Number);
      const start = iso(yy, mm, 1);
      const end = iso(yy, mm, lastDay(yy, mm));
      const count = entries.filter(
        (e) => e.tgl >= start && e.tgl <= end
      ).length;
      const lapBulan = hitungLaporan(rentang(entries, start, end, accounts), accounts);
      const lapKum = hitungLaporan(kumulatif(entries, end, accounts), accounts);
      const closedRec = closedPeriods.find((c) => c.ym === ym);
      const isOpened = openedPeriods.includes(ym);
      rows.push([
        formatBulanTahun(ym),
        count,
        Math.round(closedRec ? closedRec.labaBersih : lapBulan.laba),
        Math.round(closedRec ? closedRec.totalAset : lapKum.aset),
        closedRec
          ? 'Ditutup'
          : ym === activeYm
          ? 'Periode Aktif'
          : isOpened
          ? 'Siap Dicatat'
          : 'Terbuka',
        closedRec ? `Ditutup oleh ${closedRec.closedBy}` : '-',
      ]);
    });
    downloadReportPdf({
      fileName: `Rekap-Penutupan-Periode-${selectedYear}`,
      title: 'Rekapitulasi Penutupan Periode Bulanan',
      subtitle: `Tahun Buku ${selectedYear}`,
      companyName,
      rows,
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-xl border border-[var(--line)] bg-[var(--soft)] p-4 text-xs sm:text-sm text-[var(--ink)]">
        <strong className="font-bold">Penutupan Periode Bulanan:</strong> Setelah
        akhir bulan selesai dicatat, simpan dan tutup periode agar data bulan
        lalu terkunci aman, lalu buat periode bulan berikutnya secara otomatis
        dengan saldo awal neraca terbawa.
      </div>

      {/* Kartu Simpan Akhir Bulan & Buat Periode Selanjutnya */}
      <section className="rounded-xl border-2 border-[var(--accent)] bg-[var(--surface)] p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-[var(--brand)]">
              Tutup Akhir Bulan & Periode Selanjutnya
            </div>
            <h2 className="font-head text-lg font-bold text-[var(--ink)] m-0 mt-0.5">
              Periode Aktif: {formatBulanTahun(activeYm)}
            </h2>
            <p className="text-xs text-[var(--muted)] mt-1 mb-0 tabular-nums">
              {activeStats.count} transaksi · Laba bersih bulan ini:{' '}
              <strong className="text-[var(--ink)]">
                {rp(
                  activeStats.closedRec
                    ? activeStats.closedRec.labaBersih
                    : activeStats.lapBulan.laba
                )}
              </strong>{' '}
              · Total aset:{' '}
              <strong className="text-[var(--ink)]">
                {rp(
                  activeStats.closedRec
                    ? activeStats.closedRec.totalAset
                    : activeStats.lapKumulatif.aset
                )}
              </strong>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {activeStats.closedRec ? (
              <button
                type="button"
                onClick={() => {
                  onActivateNextPeriod(activeYm);
                  setNotice(
                    `Periode ${formatBulanTahun(nextActiveYm)} telah dibuat dan diaktifkan.`
                  );
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--brand)] px-4 py-2 text-xs sm:text-sm font-semibold text-[var(--brand-ink)] hover:bg-[var(--brand-hover)] cursor-pointer transition-colors"
              >
                <CalendarPlus className="w-4 h-4" aria-hidden="true" />
                Buat Periode {formatBulanTahun(nextActiveYm)}
              </button>
            ) : canClose ? (
              <>
                <button
                  type="button"
                  disabled={!activeStats.isBalanced}
                  onClick={() =>
                    handleCloseAndNext(
                      activeYm,
                      activeStats.lapBulan.laba,
                      activeStats.lapKumulatif.aset,
                      activeStats.lapKumulatif.kew +
                        activeStats.lapKumulatif.ekuitas
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--brand)] px-4 py-2 text-xs sm:text-sm font-semibold text-[var(--brand-ink)] hover:bg-[var(--brand-hover)] disabled:opacity-45 cursor-pointer transition-colors"
                >
                  <CalendarPlus className="w-4 h-4" aria-hidden="true" />
                  Simpan & Buat Periode {formatBulanTahun(nextActiveYm)}
                </button>
                <button
                  type="button"
                  disabled={!activeStats.isBalanced}
                  onClick={() =>
                    handleCloseOnly(
                      activeYm,
                      activeStats.lapBulan.laba,
                      activeStats.lapKumulatif.aset,
                      activeStats.lapKumulatif.kew +
                        activeStats.lapKumulatif.ekuitas
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3.5 py-2 text-xs font-semibold text-[var(--ink)] hover:border-[var(--brand)] hover:text-[var(--brand)] disabled:opacity-45 cursor-pointer transition-colors"
                >
                  <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                  Simpan Tutup Buku Saja
                </button>
              </>
            ) : (
              <span className="text-xs text-[var(--muted)]">
                Hanya Pemilik atau Akuntan yang dapat menutup periode.
              </span>
            )}
          </div>
        </div>

        {notice && (
          <div className="mt-3 rounded-lg border border-[var(--good)] bg-[var(--good-soft)] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-[var(--good)]">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              {notice}
            </span>
            <button
              type="button"
              onClick={onGoJurnal}
              className="inline-flex items-center gap-1 rounded-md bg-[var(--surface)] border border-[var(--good)] px-2.5 py-1 text-xs font-bold text-[var(--good)] cursor-pointer"
            >
              Catat Jurnal Baru
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        )}
      </section>

      <section className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <h2 className="font-head text-lg font-bold text-[var(--ink)] m-0">
              Status Periode Tahun {selectedYear}
            </h2>
            <span className="text-xs text-[var(--muted)]">
              {closedPeriods.length} periode terkunci
            </span>
          </div>
          <button
            type="button"
            onClick={handleDownloadPdf}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 text-xs font-semibold text-[var(--ink)] hover:border-[var(--brand)] hover:text-[var(--brand)] cursor-pointer transition-colors"
          >
            <FileDown className="w-3.5 h-3.5" aria-hidden="true" />
            Unduh PDF Rekap
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] border-collapse text-sm">
            <thead>
              <tr>
                <th className="text-left text-[11px] uppercase tracking-wider font-bold text-[var(--muted)] py-2 px-2.5 border-b border-[var(--line)]">
                  Bulan
                </th>
                <th className="text-right text-[11px] uppercase tracking-wider font-bold text-[var(--muted)] py-2 px-2.5 border-b border-[var(--line)]">
                  Transaksi
                </th>
                <th className="text-right text-[11px] uppercase tracking-wider font-bold text-[var(--muted)] py-2 px-2.5 border-b border-[var(--line)]">
                  Laba Bersih Bulan Ini
                </th>
                <th className="text-right text-[11px] uppercase tracking-wider font-bold text-[var(--muted)] py-2 px-2.5 border-b border-[var(--line)]">
                  Total Aset Akhir
                </th>
                <th className="text-left text-[11px] uppercase tracking-wider font-bold text-[var(--muted)] py-2 px-2.5 border-b border-[var(--line)]">
                  Status
                </th>
                <th className="text-right text-[11px] uppercase tracking-wider font-bold text-[var(--muted)] py-2 px-2.5 border-b border-[var(--line)]">
                  Aksi
                </th>
              </tr>
            </thead>
            <tbody>
              {months.map((ym) => {
                const [yy, mm] = ym.split('-').map(Number);
                const start = iso(yy, mm, 1);
                const end = iso(yy, mm, lastDay(yy, mm));
                const count = entries.filter(
                  (e) => e.tgl >= start && e.tgl <= end
                ).length;
                const lapBulan = hitungLaporan(rentang(entries, start, end, accounts), accounts);
                const lapKumulatif = hitungLaporan(kumulatif(entries, end, accounts), accounts);
                const closedRec = closedPeriods.find((c) => c.ym === ym);
                const isBalanced =
                  lapKumulatif.aset ===
                  lapKumulatif.kew + lapKumulatif.ekuitas;
                const isCurrent = ym === activeYm;
                const isOpened = openedPeriods.includes(ym);
                const nextRowYm = getNextYm(ym);

                return (
                  <tr
                    key={ym}
                    className={isCurrent ? 'bg-[var(--soft)]/60' : undefined}
                  >
                    <td className="py-2.5 px-2.5 border-b border-[var(--line)] font-semibold text-[var(--ink)]">
                      {formatBulanTahun(ym)}
                    </td>
                    <td className="py-2.5 px-2.5 border-b border-[var(--line)] text-right font-mono-num">
                      {count}
                    </td>
                    <td className="py-2.5 px-2.5 border-b border-[var(--line)] text-right font-mono-num">
                      {rp(closedRec ? closedRec.labaBersih : lapBulan.laba)}
                    </td>
                    <td className="py-2.5 px-2.5 border-b border-[var(--line)] text-right font-mono-num">
                      {rp(closedRec ? closedRec.totalAset : lapKumulatif.aset)}
                    </td>
                    <td className="py-2.5 px-2.5 border-b border-[var(--line)] whitespace-nowrap">
                      {closedRec ? (
                        <div>
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-[var(--good)]">
                            <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                            Ditutup
                          </span>
                          <div className="text-[11px] text-[var(--muted)]">
                            oleh {closedRec.closedBy}
                          </div>
                        </div>
                      ) : isCurrent ? (
                        <span className="text-xs font-bold text-[var(--brand)]">
                          Periode Aktif
                        </span>
                      ) : isOpened ? (
                        <span className="text-xs font-semibold text-[var(--good)]">
                          Siap Dicatat
                        </span>
                      ) : (
                        <span className="text-xs font-semibold text-[var(--muted)]">
                          Terbuka
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-2.5 border-b border-[var(--line)] text-right whitespace-nowrap">
                      {closedRec ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              onActivateNextPeriod(ym);
                              setNotice(
                                `Periode ${formatBulanTahun(nextRowYm)} telah dibuat dan diaktifkan.`
                              );
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1 text-xs font-semibold text-[var(--brand)] hover:border-[var(--brand)] cursor-pointer"
                          >
                            <CalendarPlus
                              className="w-3.5 h-3.5"
                              aria-hidden="true"
                            />
                            Lanjut {formatBulanTahun(nextRowYm).split(' ')[0]}
                          </button>
                          {canReopen && (
                            <button
                              type="button"
                              onClick={() => {
                                if (armedReopenYm === ym) {
                                  setArmedReopenYm(null);
                                  onReopenPeriod(ym);
                                } else {
                                  setArmedReopenYm(ym);
                                }
                              }}
                              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                                armedReopenYm === ym
                                  ? 'border-[var(--bad)] text-[var(--bad)] bg-[var(--bad-soft)]'
                                  : 'border-[var(--line)] text-[var(--ink)] hover:border-[var(--bad)] hover:text-[var(--bad)]'
                              }`}
                            >
                              <Unlock
                                className="w-3.5 h-3.5"
                                aria-hidden="true"
                              />
                              {armedReopenYm === ym
                                ? 'Yakin buka?'
                                : 'Buka Kembali'}
                            </button>
                          )}
                        </div>
                      ) : canClose ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={!isBalanced}
                            onClick={() =>
                              handleCloseAndNext(
                                ym,
                                lapBulan.laba,
                                lapKumulatif.aset,
                                lapKumulatif.kew + lapKumulatif.ekuitas
                              )
                            }
                            className="inline-flex items-center gap-1 rounded-lg bg-[var(--brand)] px-2.5 py-1.5 text-xs font-semibold text-[var(--brand-ink)] hover:bg-[var(--brand-hover)] disabled:opacity-45 cursor-pointer"
                          >
                            <CalendarPlus
                              className="w-3.5 h-3.5"
                              aria-hidden="true"
                            />
                            Tutup & Lanjut
                          </button>
                          <button
                            type="button"
                            disabled={!isBalanced}
                            onClick={() =>
                              handleCloseOnly(
                                ym,
                                lapBulan.laba,
                                lapKumulatif.aset,
                                lapKumulatif.kew + lapKumulatif.ekuitas
                              )
                            }
                            title="Simpan tutup periode tanpa pindah bulan"
                            className="inline-flex items-center gap-1 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1.5 text-xs font-semibold text-[var(--ink)] hover:border-[var(--brand)] disabled:opacity-45 cursor-pointer"
                          >
                            <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                            Tutup
                          </button>
                        </div>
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
      </section>
    </div>
  );
}
