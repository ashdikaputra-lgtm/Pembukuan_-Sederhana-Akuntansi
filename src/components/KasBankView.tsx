import React, { useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  FileDown,
  FileUp,
  Landmark,
  Link2,
  Plus,
  Unlink,
} from 'lucide-react';
import {
  AKUN,
  Account,
  JournalEntry,
  PeriodRange,
  formatTgl,
  isPeriodClosed,
  kumulatif,
  rp,
  saldoAkun,
} from '../lib/accounting';
import { BankMutation, parseBankStatementText } from '../lib/operations';
import { downloadReportPdf } from '../lib/reportExport';

export function KasBankView({
  entries,
  mutations,
  periode,
  closedMonths,
  accounts = AKUN,
  companyName,
  canManage,
  onImportMutations,
  onMatchMutation,
  onCreateJournalFromMutation,
}: {
  entries: JournalEntry[];
  mutations: BankMutation[];
  periode: PeriodRange;
  closedMonths: string[];
  accounts?: Account[];
  companyName?: string;
  canManage: boolean;
  onImportMutations: (items: BankMutation[]) => void;
  onMatchMutation: (mutationId: string, journalId?: string) => void;
  onCreateJournalFromMutation: (
    mutationId: string,
    journal: JournalEntry
  ) => void;
}) {
  const [rawPaste, setRawPaste] = useState('');
  const [importMsg, setImportMsg] = useState('');
  const [creatingForId, setCreatingForId] = useState<string | null>(null);
  const [counterAccount, setCounterAccount] = useState('5-103');
  const fileRef = useRef<HTMLInputElement | null>(null);

  const lapKas = saldoAkun(
    accounts.find((a) => a.k === '1-101')!,
    kumulatif(entries, periode.b, accounts)
  );

  // Semua transaksi jurnal yang melibatkan akun Kas (1-101)
  const kasJournals = useMemo(() => {
    return entries
      .filter((e) => e.baris.some((b) => b.a === '1-101'))
      .map((e) => {
        const line = e.baris.find((b) => b.a === '1-101')!;
        return {
          id: e.id,
          tgl: e.tgl,
          ket: e.ket,
          tipe: line.d > 0 ? ('masuk' as const) : ('keluar' as const),
          nominal: line.d > 0 ? line.d : line.k,
        };
      });
  }, [entries]);

  const periodMutations = useMemo(() => {
    return mutations
      .filter((m) => m.tgl >= periode.a && m.tgl <= periode.b)
      .slice()
      .sort((a, b) => a.tgl.localeCompare(b.tgl));
  }, [mutations, periode]);

  const netBankPeriod = periodMutations.reduce(
    (s, m) => s + (m.tipe === 'masuk' ? m.nominal : -m.nominal),
    0
  );
  const unmatchedCount = periodMutations.filter(
    (m) => !m.matchedJournalId
  ).length;

  function processImportText(text: string) {
    setImportMsg('');
    const parsed = parseBankStatementText(text);
    if (!parsed.length) {
      setImportMsg(
        'Tidak ada baris mutasi yang valid. Gunakan format: Tanggal (YYYY-MM-DD atau DD/MM/YYYY), Keterangan, Masuk, Keluar.'
      );
      return;
    }
    onImportMutations(parsed);
    setRawPaste('');
    setImportMsg(`Berhasil mengimpor ${parsed.length} mutasi rekening.`);
  }

  function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        processImportText(reader.result);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  }

  function findSuggestedMatch(m: BankMutation) {
    const usedIds = new Set(
      mutations.map((x) => x.matchedJournalId).filter(Boolean)
    );
    return kasJournals.find((j) => {
      if (usedIds.has(j.id)) return false;
      if (j.tipe !== m.tipe || j.nominal !== m.nominal) return false;
      const diffDays = Math.abs(
        (Date.parse(j.tgl) - Date.parse(m.tgl)) / 86400000
      );
      return diffDays <= 4;
    });
  }

  function handleCreateJournal(m: BankMutation) {
    if (isPeriodClosed(m.tgl, closedMonths)) {
      setImportMsg(`Periode ${m.tgl.slice(0, 7)} sudah ditutup.`);
      return;
    }
    const journalId =
      'rekon-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
    const journal: JournalEntry = {
      id: journalId,
      tgl: m.tgl,
      ket: `Mutasi Bank: ${m.ket}`,
      baris:
        m.tipe === 'masuk'
          ? [
              { a: '1-101', d: m.nominal, k: 0 },
              { a: counterAccount, d: 0, k: m.nominal },
            ]
          : [
              { a: counterAccount, d: m.nominal, k: 0 },
              { a: '1-101', d: 0, k: m.nominal },
            ],
      sumber: 'rekonsiliasi',
    };
    onCreateJournalFromMutation(m.id, journal);
    setCreatingForId(null);
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4">
          <div className="text-xs font-semibold text-[var(--muted)]">
            Saldo Kas di Pembukuan (1-101)
          </div>
          <div className="font-head text-xl font-extrabold tabular-nums text-[var(--ink)] mt-1">
            {rp(lapKas)}
          </div>
          <div className="text-xs text-[var(--muted)] mt-1">
            Akumulasi per {formatTgl(periode.b)}
          </div>
        </div>

        <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4">
          <div className="text-xs font-semibold text-[var(--muted)]">
            Arus Mutasi Bank ({periode.label})
          </div>
          <div className="font-head text-xl font-extrabold tabular-nums text-[var(--ink)] mt-1">
            {rp(netBankPeriod)}
          </div>
          <div className="text-xs text-[var(--muted)] mt-1">
            {periodMutations.length} baris mutasi rekening pada periode ini
          </div>
        </div>

        <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4">
          <div className="text-xs font-semibold text-[var(--muted)]">
            Status Rekonsiliasi
          </div>
          <div
            className={`font-head text-xl font-extrabold tabular-nums mt-1 ${
              unmatchedCount === 0 ? 'text-[var(--good)]' : 'text-[var(--brand)]'
            }`}
          >
            {unmatchedCount === 0
              ? 'Semua cocok'
              : `${unmatchedCount} belum cocok`}
          </div>
          <div className="text-xs text-[var(--muted)] mt-1">
            Mutasi yang belum terhubung ke jurnal
          </div>
        </div>
      </div>

      {canManage && (
        <section className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h2 className="font-head text-lg font-bold text-[var(--ink)] m-0 flex items-center gap-2">
              <Landmark className="w-5 h-5 text-[var(--brand)]" aria-hidden="true" />
              Impor Mutasi Rekening Bank
            </h2>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 text-xs font-semibold text-[var(--ink)] hover:border-[var(--brand)] hover:text-[var(--brand)] cursor-pointer"
            >
              <FileUp className="w-3.5 h-3.5" aria-hidden="true" />
              Unggah CSV / TSV Bank
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".csv,.tsv,.txt"
              onChange={handleFileUpload}
              className="hidden"
            />
          </div>

          <p className="text-xs text-[var(--muted)] mb-2">
            Tempel isi mutasi rekening (format: <code>Tanggal, Keterangan, Masuk, Keluar</code> atau <code>Tanggal, Keterangan, Nominal</code>) lalu klik Impor.
          </p>

          <textarea
            rows={4}
            value={rawPaste}
            onChange={(e) => setRawPaste(e.target.value)}
            placeholder={
              '2026-12-12, TRF PELANGGAN JASA, 3500000, 0\n2026-12-13, BIAYA ADMIN BANK, 0, 15000'
            }
            className="w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] p-3 text-xs font-mono-num text-[var(--ink)]"
          />

          <div className="mt-3 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => processImportText(rawPaste)}
              disabled={!rawPaste.trim()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--brand)] px-4 py-2 text-xs font-semibold text-[var(--brand-ink)] hover:bg-[var(--brand-hover)] disabled:opacity-45 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              Impor Mutasi
            </button>
            <button
              type="button"
              onClick={() =>
                setRawPaste(
                  '2026-12-12, TRF MASUK JASA DESAIN, 3500000, 0\n2026-12-13, POTONGAN ADMIN REKENING, 0, 15000'
                )
              }
              className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-xs font-semibold text-[var(--ink)] hover:border-[var(--brand)] cursor-pointer"
            >
              Isi Contoh Mutasi
            </button>
            {importMsg && (
              <span className="text-xs font-medium text-[var(--brand)]">
                {importMsg}
              </span>
            )}
          </div>
        </section>
      )}

      <section className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <h2 className="font-head text-lg font-bold text-[var(--ink)] m-0">
              Rekonsiliasi Mutasi ({periode.label})
            </h2>
            <span className="text-xs text-[var(--muted)]">
              Cocokkan mutasi rekening dengan jurnal Kas (1-101)
            </span>
          </div>
          {periodMutations.length > 0 && (
            <button
              type="button"
              onClick={() => {
                let sumIn = 0;
                let sumOut = 0;
                const rows: (string | number)[][] = [
                  ['Tanggal', 'Keterangan Bank', 'Masuk', 'Keluar', 'Status'],
                ];
                periodMutations.forEach((m) => {
                  if (m.tipe === 'masuk') sumIn += m.nominal;
                  else sumOut += m.nominal;
                  const matched = m.matchedJournalId
                    ? entries.find((e) => e.id === m.matchedJournalId)
                    : undefined;
                  rows.push([
                    formatTgl(m.tgl),
                    m.ket,
                    m.tipe === 'masuk' ? Math.round(m.nominal) : '',
                    m.tipe === 'keluar' ? Math.round(m.nominal) : '',
                    matched ? `Cocok (${matched.ket})` : 'Belum cocok',
                  ]);
                });
                rows.push([
                  '',
                  'Total Arus Mutasi',
                  Math.round(sumIn),
                  Math.round(sumOut),
                  unmatchedCount === 0
                    ? 'Semua cocok'
                    : `${unmatchedCount} belum cocok`,
                ]);
                downloadReportPdf({
                  fileName: `Rekonsiliasi-Kas-Bank-${periode.a}`,
                  title: 'Laporan Rekonsiliasi Kas & Bank',
                  subtitle: `Periode ${periode.label} · Saldo Kas Pembukuan ${rp(lapKas)}`,
                  companyName,
                  rows,
                });
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 text-xs font-semibold text-[var(--ink)] hover:border-[var(--brand)] hover:text-[var(--brand)] cursor-pointer transition-colors"
            >
              <FileDown className="w-3.5 h-3.5" aria-hidden="true" />
              Unduh PDF Rekonsiliasi
            </button>
          )}
        </div>

        {!periodMutations.length ? (
          <div className="rounded-lg border border-dashed border-[var(--line)] p-6 text-center text-sm text-[var(--muted)]">
            Belum ada mutasi rekening pada periode {periode.label}. Impor CSV di atas untuk memulai rekonsiliasi.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] border-collapse text-sm">
              <thead>
                <tr>
                  <th className="text-left text-[11px] uppercase tracking-wider font-bold text-[var(--muted)] py-2 px-2.5 border-b border-[var(--line)]">
                    Tanggal
                  </th>
                  <th className="text-left text-[11px] uppercase tracking-wider font-bold text-[var(--muted)] py-2 px-2.5 border-b border-[var(--line)]">
                    Keterangan Bank
                  </th>
                  <th className="text-right text-[11px] uppercase tracking-wider font-bold text-[var(--muted)] py-2 px-2.5 border-b border-[var(--line)]">
                    Masuk
                  </th>
                  <th className="text-right text-[11px] uppercase tracking-wider font-bold text-[var(--muted)] py-2 px-2.5 border-b border-[var(--line)]">
                    Keluar
                  </th>
                  <th className="text-left text-[11px] uppercase tracking-wider font-bold text-[var(--muted)] py-2 px-2.5 border-b border-[var(--line)]">
                    Status
                  </th>
                  <th className="text-right text-[11px] uppercase tracking-wider font-bold text-[var(--muted)] py-2 px-2.5 border-b border-[var(--line)]">
                    Tindakan
                  </th>
                </tr>
              </thead>
              <tbody>
                {periodMutations.map((m) => {
                  const matched = m.matchedJournalId
                    ? entries.find((e) => e.id === m.matchedJournalId)
                    : undefined;
                  const suggestion = !matched ? findSuggestedMatch(m) : undefined;
                  const isCreating = creatingForId === m.id;
                  return (
                    <React.Fragment key={m.id}>
                      <tr>
                        <td className="py-2.5 px-2.5 border-b border-[var(--line)] whitespace-nowrap">
                          {formatTgl(m.tgl)}
                        </td>
                        <td className="py-2.5 px-2.5 border-b border-[var(--line)]">
                          <div className="font-medium text-[var(--ink)]">
                            {m.ket}
                          </div>
                          {matched && (
                            <div className="text-xs text-[var(--good)]">
                              Jurnal: {matched.ket}
                            </div>
                          )}
                          {!matched && suggestion && (
                            <div className="text-xs text-[var(--brand)]">
                              Saran cocok: {suggestion.ket} ({formatTgl(suggestion.tgl)})
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-2.5 border-b border-[var(--line)] text-right font-mono-num whitespace-nowrap text-[var(--good)]">
                          {m.tipe === 'masuk' ? rp(m.nominal) : '–'}
                        </td>
                        <td className="py-2.5 px-2.5 border-b border-[var(--line)] text-right font-mono-num whitespace-nowrap text-[var(--bad)]">
                          {m.tipe === 'keluar' ? rp(m.nominal) : '–'}
                        </td>
                        <td className="py-2.5 px-2.5 border-b border-[var(--line)] whitespace-nowrap">
                          {matched ? (
                            <span className="inline-flex items-center gap-1 text-xs font-bold text-[var(--good)]">
                              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                              Cocok
                            </span>
                          ) : (
                            <span className="text-xs font-semibold text-[var(--muted)]">
                              Belum cocok
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-2.5 border-b border-[var(--line)] text-right whitespace-nowrap">
                          {canManage ? (
                            matched ? (
                              <button
                                type="button"
                                onClick={() => onMatchMutation(m.id, undefined)}
                                className="inline-flex items-center gap-1 rounded-lg border border-[var(--line)] px-2.5 py-1 text-xs font-semibold text-[var(--muted)] hover:text-[var(--bad)] hover:border-[var(--bad)] cursor-pointer"
                              >
                                <Unlink className="w-3 h-3" aria-hidden="true" />
                                Lepas
                              </button>
                            ) : (
                              <div className="inline-flex items-center gap-1.5">
                                {suggestion && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onMatchMutation(m.id, suggestion.id)
                                    }
                                    className="inline-flex items-center gap-1 rounded-lg bg-[var(--good-soft)] border border-[var(--good)] px-2.5 py-1 text-xs font-bold text-[var(--good)] cursor-pointer"
                                  >
                                    <Link2 className="w-3 h-3" aria-hidden="true" />
                                    Cocokkan
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setCreatingForId(isCreating ? null : m.id);
                                    setCounterAccount(
                                      m.tipe === 'masuk' ? '4-101' : '5-103'
                                    );
                                  }}
                                  className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1 text-xs font-semibold text-[var(--brand)] hover:border-[var(--brand)] cursor-pointer"
                                >
                                  {isCreating ? 'Batal' : 'Buat Jurnal'}
                                </button>
                              </div>
                            )
                          ) : (
                            <span className="text-xs text-[var(--muted)]">—</span>
                          )}
                        </td>
                      </tr>
                      {isCreating && (
                        <tr>
                          <td
                            colSpan={6}
                            className="p-3 bg-[var(--soft)] border-b border-[var(--line)]"
                          >
                            <div className="flex flex-wrap items-end gap-3">
                              <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)] min-w-[240px]">
                                Pilih Akun Lawan (selain Kas 1-101)
                                <select
                                  value={counterAccount}
                                  onChange={(e) =>
                                    setCounterAccount(e.target.value)
                                  }
                                  className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1.5 text-xs text-[var(--ink)]"
                                >
                                  {accounts.filter((a) => a.k !== '1-101').map(
                                    (a) => (
                                      <option key={a.k} value={a.k}>
                                        {a.k} · {a.n}
                                      </option>
                                    )
                                  )}
                                </select>
                              </label>
                              <button
                                type="button"
                                onClick={() => handleCreateJournal(m)}
                                className="rounded-lg bg-[var(--brand)] px-3 py-1.5 text-xs font-semibold text-[var(--brand-ink)] cursor-pointer"
                              >
                                Simpan Jurnal & Tandai Cocok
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
        )}
      </section>
    </div>
  );
}
