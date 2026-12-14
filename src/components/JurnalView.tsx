import React, { useEffect, useState } from 'react';
import { FileDown, Lock, Plus, Trash2, X } from 'lucide-react';
import {
  AKUN,
  Account,
  JournalEntry,
  JournalLine,
  buildAccountNameMap,
  formatTgl,
  isPeriodClosed,
  num,
  rp,
  todayIso,
} from '../lib/accounting';
import { downloadReportPdf } from '../lib/reportExport';
import { ReceiptCamera } from './ReceiptCamera';

interface DraftState {
  tgl: string;
  ket: string;
  baris: JournalLine[];
  struk?: string;
}

function createFreshDraft(): DraftState {
  return {
    tgl: todayIso(),
    ket: '',
    baris: [
      { a: '', d: 0, k: 0 },
      { a: '', d: 0, k: 0 },
    ],
    struk: undefined,
  };
}

export function JurnalView({
  entries,
  closedMonths,
  accounts = AKUN,
  companyName,
  canCreate,
  canDelete,
  onAddEntry,
  onDeleteEntry,
}: {
  entries: JournalEntry[];
  closedMonths: string[];
  accounts?: Account[];
  companyName?: string;
  canCreate: boolean;
  canDelete: boolean;
  onAddEntry: (entry: JournalEntry) => void;
  onDeleteEntry: (id: string) => void;
}) {
  const accountNameMap = buildAccountNameMap(accounts);
  const [draft, setDraft] = useState<DraftState>(createFreshDraft);
  const [armedDeleteId, setArmedDeleteId] = useState<string | null>(null);
  const [zoomPhoto, setZoomPhoto] = useState<string | null>(null);

  useEffect(() => {
    if (!armedDeleteId) return;
    const timer = window.setTimeout(() => setArmedDeleteId(null), 3500);
    return () => window.clearTimeout(timer);
  }, [armedDeleteId]);

  const td = draft.baris.reduce((s, b) => s + b.d, 0);
  const tk = draft.baris.reduce((s, b) => s + b.k, 0);
  const diff = td - tk;
  const usedLines = draft.baris.filter((b) => b.d > 0 || b.k > 0);
  const isDateClosed = isPeriodClosed(draft.tgl, closedMonths);

  const canSave =
    canCreate &&
    !isDateClosed &&
    draft.ket.trim().length > 0 &&
    Boolean(draft.tgl) &&
    usedLines.length >= 2 &&
    usedLines.every((b) => Boolean(b.a)) &&
    td === tk &&
    td > 0;

  let statusText = 'Isi jumlah debit dan kredit.';
  let statusClass = 'text-[var(--muted)]';
  if (isDateClosed) {
    statusText = `Periode ${draft.tgl.slice(0, 7)} sudah ditutup dan dikunci.`;
    statusClass = 'text-[var(--bad)] font-bold';
  } else if (td > 0 || tk > 0) {
    if (diff === 0) {
      statusText = 'Seimbang';
      statusClass = 'text-[var(--good)] font-bold';
    } else {
      statusText = `Selisih ${rp(Math.abs(diff))}${
        diff > 0 ? ', debit lebih besar' : ', kredit lebih besar'
      }`;
      statusClass = 'text-[var(--bad)] font-bold';
    }
  }

  function updateLineAccount(index: number, accountCode: string) {
    setDraft((prev) => ({
      ...prev,
      baris: prev.baris.map((b, i) =>
        i === index ? { ...b, a: accountCode } : b
      ),
    }));
  }

  function updateLineAmount(index: number, side: 'd' | 'k', rawValue: string) {
    const clean = parseInt(rawValue.replace(/\D/g, ''), 10) || 0;
    setDraft((prev) => ({
      ...prev,
      baris: prev.baris.map((b, i) => {
        if (i !== index) return b;
        if (clean > 0) {
          return { ...b, [side]: clean, [side === 'd' ? 'k' : 'd']: 0 };
        }
        return { ...b, [side]: 0 };
      }),
    }));
  }

  function addLine() {
    setDraft((prev) => ({
      ...prev,
      baris: [...prev.baris, { a: '', d: 0, k: 0 }],
    }));
  }

  function removeLine(index: number) {
    if (draft.baris.length <= 2) return;
    setDraft((prev) => ({
      ...prev,
      baris: prev.baris.filter((_, i) => i !== index),
    }));
  }

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!canSave) return;
    const validLines = draft.baris
      .filter((r) => r.a && (r.d > 0 || r.k > 0))
      .map((r) => ({ a: r.a, d: r.d, k: r.k }));

    const sumD = validLines.reduce((s, r) => s + r.d, 0);
    const sumK = validLines.reduce((s, r) => s + r.k, 0);
    if (sumD <= 0 || sumD !== sumK || validLines.length < 2) return;

    onAddEntry({
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      tgl: draft.tgl,
      ket: draft.ket.trim(),
      baris: validLines,
      struk: draft.struk,
    });
    setDraft(createFreshDraft());
  }

  const sortedList = entries
    .slice()
    .sort((a, b) => a.tgl.localeCompare(b.tgl))
    .reverse();

  function handleDownloadJournalPdf() {
    if (!entries.length) return;
    const chronological = entries
      .slice()
      .sort((a, b) => a.tgl.localeCompare(b.tgl));
    const rows: (string | number)[][] = [
      ['Tanggal', 'Keterangan', 'Akun', 'Debit', 'Kredit'],
    ];
    let grandD = 0;
    let grandK = 0;
    chronological.forEach((entry) => {
      entry.baris.forEach((line, idx) => {
        grandD += line.d || 0;
        grandK += line.k || 0;
        rows.push([
          idx === 0 ? formatTgl(entry.tgl) : '',
          idx === 0 ? entry.ket : '',
          `${line.k ? '    ' : ''}${accountNameMap[line.a] || line.a}`,
          line.d ? Math.round(line.d) : '',
          line.k ? Math.round(line.k) : '',
        ]);
      });
    });
    rows.push(['', 'Total Jurnal', '', Math.round(grandD), Math.round(grandK)]);
    downloadReportPdf({
      fileName: `Jurnal-Umum-${todayIso()}`,
      title: 'Jurnal Umum',
      subtitle: `${chronological.length} transaksi tercatat`,
      companyName,
      rows,
    });
  }

  return (
    <div className="flex flex-col gap-5">
      {canCreate && (
        <section className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4 sm:p-5">
          <div className="mb-3">
            <h2 className="font-head text-lg font-bold text-[var(--ink)] m-0">
              Catat transaksi
            </h2>
          </div>

          <form onSubmit={handleSave}>
            <div className="grid grid-cols-1 sm:grid-cols-[175px_1fr] gap-3">
              <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                Tanggal
                <input
                  type="date"
                  value={draft.tgl}
                  onChange={(e) =>
                    setDraft({ ...draft, tgl: e.target.value })
                  }
                  className="w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--ink)]"
                  required
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                Keterangan
                <input
                  type="text"
                  placeholder="Contoh: Bayar sewa kantor Desember"
                  value={draft.ket}
                  onChange={(e) =>
                    setDraft({ ...draft, ket: e.target.value })
                  }
                  className="w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--ink)]"
                  required
                />
              </label>
            </div>

            <div className="mt-4 flex flex-col gap-2">
              <div className="hidden md:grid md:grid-cols-[2.2fr_1fr_1fr_44px] gap-2 text-[11px] uppercase tracking-wider font-bold text-[var(--muted)] px-1">
                <span>Akun</span>
                <span className="text-right">Debit (Rp)</span>
                <span className="text-right">Kredit (Rp)</span>
                <span />
              </div>

              {draft.baris.map((b, i) => (
                <div
                  key={i}
                  className="grid grid-cols-[1fr_1fr_auto] md:grid-cols-[2.2fr_1fr_1fr_44px] gap-2 pb-2.5 md:pb-0 border-b border-dashed border-[var(--line)] md:border-b-0"
                >
                  <select
                    aria-label={`Akun baris ${i + 1}`}
                    value={b.a}
                    onChange={(e) => updateLineAccount(i, e.target.value)}
                    className="col-span-3 md:col-span-1 w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--ink)]"
                  >
                    <option value="">Pilih akun</option>
                    {accounts.map((a) => (
                      <option key={a.k} value={a.k}>
                        {a.k} · {a.n}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder="Debit"
                    aria-label={`Debit baris ${i + 1}`}
                    value={b.d ? num(b.d) : ''}
                    onChange={(e) => updateLineAmount(i, 'd', e.target.value)}
                    className="w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm text-right font-mono-num text-[var(--ink)]"
                  />
                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder="Kredit"
                    aria-label={`Kredit baris ${i + 1}`}
                    value={b.k ? num(b.k) : ''}
                    onChange={(e) => updateLineAmount(i, 'k', e.target.value)}
                    className="w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm text-right font-mono-num text-[var(--ink)]"
                  />
                  <button
                    type="button"
                    onClick={() => removeLine(i)}
                    disabled={draft.baris.length <= 2}
                    aria-label={`Hapus baris ${i + 1}`}
                    className="w-[44px] h-[38px] inline-flex items-center justify-center rounded-lg border border-[var(--line)] bg-[var(--surface)] text-[var(--muted)] hover:border-[var(--bad)] hover:text-[var(--bad)] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
                  >
                    &times;
                  </button>
                </div>
              ))}
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={addLine}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm font-semibold text-[var(--ink)] hover:border-[var(--brand)] hover:text-[var(--brand)] cursor-pointer transition-colors"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                Tambah baris
              </button>
            </div>

            <div className="mt-3 pt-3 border-t border-[var(--line)]">
              <ReceiptCamera
                value={draft.struk}
                onChange={(val) => setDraft({ ...draft, struk: val })}
                disabled={isDateClosed}
              />
            </div>

            <div className="mt-4 flex flex-wrap items-baseline gap-x-6 gap-y-1.5 text-sm">
              <span>
                Total debit{' '}
                <b className="font-mono-num font-semibold">{num(td)}</b>
              </span>
              <span>
                Total kredit{' '}
                <b className="font-mono-num font-semibold">{num(tk)}</b>
              </span>
              <span className={statusClass}>{statusText}</span>
            </div>

            <div className="mt-4">
              <button
                type="submit"
                disabled={!canSave}
                className="inline-flex items-center justify-center rounded-lg bg-[var(--brand)] px-4 py-2 text-sm font-semibold text-[var(--brand-ink)] hover:bg-[var(--brand-hover)] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer transition-colors"
              >
                Simpan jurnal
              </button>
            </div>
          </form>
        </section>
      )}

      <section>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <h2 className="font-head text-lg font-bold text-[var(--ink)] m-0">
              Riwayat jurnal
            </h2>
            <span className="text-xs text-[var(--muted)]">
              Semua transaksi ditampilkan, tidak mengikuti filter periode.
            </span>
          </div>
          {sortedList.length > 0 && (
            <button
              type="button"
              onClick={handleDownloadJournalPdf}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 text-xs font-semibold text-[var(--ink)] hover:border-[var(--brand)] hover:text-[var(--brand)] cursor-pointer transition-colors"
            >
              <FileDown className="w-3.5 h-3.5" aria-hidden="true" />
              Unduh PDF Jurnal
            </button>
          )}
        </div>

        {!sortedList.length ? (
          <div className="rounded-xl border border-dashed border-[var(--line)] p-6 text-center text-sm text-[var(--muted)]">
            Belum ada jurnal. Catat transaksi pertama di atas.
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {sortedList.map((e) => {
              const isArmed = armedDeleteId === e.id;
              const locked = isPeriodClosed(e.tgl, closedMonths);
              return (
                <article
                  key={e.id}
                  className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4"
                >
                  <div className="flex items-start justify-between gap-3 mb-2">
                    <div>
                      <div className="text-xs text-[var(--muted)] flex items-center gap-2">
                        <span>{formatTgl(e.tgl)}</span>
                        {locked && (
                          <span className="inline-flex items-center gap-1 font-semibold text-[var(--good)]">
                            <Lock className="w-3 h-3" aria-hidden="true" />
                            Periode Ditutup
                          </span>
                        )}
                        {e.createdBy && (
                          <span>· oleh {e.createdBy}</span>
                        )}
                      </div>
                      <div className="font-bold text-[var(--ink)]">
                        {e.ket}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {e.struk && (
                        <button
                          type="button"
                          onClick={() => setZoomPhoto(e.struk!)}
                          className="w-9 h-9 rounded-lg border border-[var(--line)] overflow-hidden shrink-0 cursor-pointer hover:border-[var(--brand)]"
                          title="Lihat foto struk"
                        >
                          <img
                            src={e.struk}
                            alt="Struk"
                            className="w-full h-full object-cover"
                          />
                        </button>
                      )}
                      {canDelete && !locked && (
                        <button
                          type="button"
                          onClick={() => {
                            if (isArmed) {
                              setArmedDeleteId(null);
                              onDeleteEntry(e.id);
                            } else {
                              setArmedDeleteId(e.id);
                            }
                          }}
                          className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                            isArmed
                              ? 'border-[var(--bad)] text-[var(--bad)] bg-[var(--bad-soft)]'
                              : 'border-[var(--line)] text-[var(--ink)] bg-[var(--surface)] hover:border-[var(--bad)] hover:text-[var(--bad)]'
                          }`}
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          {isArmed ? 'Yakin hapus?' : 'Hapus'}
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[400px] border-collapse text-sm">
                      <thead>
                        <tr>
                          <th className="text-left text-[11px] uppercase tracking-wider font-bold text-[var(--muted)] py-2 px-2 border-b border-[var(--line)]">
                            Akun
                          </th>
                          <th className="text-right text-[11px] uppercase tracking-wider font-bold text-[var(--muted)] py-2 px-2 border-b border-[var(--line)]">
                            Debit
                          </th>
                          <th className="text-right text-[11px] uppercase tracking-wider font-bold text-[var(--muted)] py-2 px-2 border-b border-[var(--line)]">
                            Kredit
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {e.baris.map((b, idx) => (
                          <tr key={idx}>
                            <td
                              className={`py-2 px-2 border-b border-[var(--line)] ${
                                b.k ? 'pl-7' : ''
                              }`}
                            >
                              {accountNameMap[b.a] || b.a}
                            </td>
                            <td className="py-2 px-2 border-b border-[var(--line)] text-right font-mono-num whitespace-nowrap">
                              {b.d ? num(b.d) : ''}
                            </td>
                            <td className="py-2 px-2 border-b border-[var(--line)] text-right font-mono-num whitespace-nowrap">
                              {b.k ? num(b.k) : ''}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {zoomPhoto && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
          onClick={() => setZoomPhoto(null)}
          role="dialog"
          aria-modal="true"
          aria-label="Foto struk jurnal"
        >
          <div
            className="relative max-w-xl w-full rounded-2xl bg-[var(--surface)] p-3 border border-[var(--line)]"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setZoomPhoto(null)}
              aria-label="Tutup foto struk"
              className="absolute top-3 right-3 w-8 h-8 rounded-lg bg-black/60 text-white grid place-items-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            <img
              src={zoomPhoto}
              alt="Foto struk transaksi"
              className="w-full max-h-[75vh] object-contain rounded-xl"
            />
          </div>
        </div>
      )}
    </div>
  );
}
