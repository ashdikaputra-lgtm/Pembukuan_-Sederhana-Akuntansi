import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileDown,
  Plus,
  Receipt,
} from 'lucide-react';
import {
  AKUN,
  Account,
  JournalEntry,
  formatTgl,
  isPeriodClosed,
  num,
  rp,
  todayIso,
} from '../lib/accounting';
import {
  Invoice,
  InvoiceType,
  TaxConfig,
  getInvoiceDueInfo,
} from '../lib/operations';
import { downloadInvoicePdf, downloadReportPdf } from '../lib/reportExport';
import { ReceiptCamera } from './ReceiptCamera';

export function FakturView({
  invoices,
  closedMonths,
  taxConfig,
  accounts = AKUN,
  canManage,
  onCreateInvoice,
  onRecordPayment,
}: {
  invoices: Invoice[];
  closedMonths: string[];
  taxConfig: TaxConfig;
  accounts?: Account[];
  canManage: boolean;
  onCreateInvoice: (
    invoice: Invoice,
    journal: JournalEntry
  ) => void;
  onRecordPayment: (
    invoiceId: string,
    amount: number,
    tgl: string,
    journal: JournalEntry
  ) => void;
}) {
  const [jenis, setJenis] = useState<InvoiceType>('penjualan');
  const [nomor, setNomor] = useState(() => `INV-${todayIso().slice(0, 7).replace('-', '')}-${String(invoices.length + 1).padStart(3, '0')}`);
  const [tgl, setTgl] = useState(todayIso());
  const [jatuhTempo, setJatuhTempo] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 14);
    return d.toISOString().slice(0, 10);
  });
  const [pihak, setPihak] = useState('');
  const [npwpPihak, setNpwpPihak] = useState('');
  const [ket, setKet] = useState('');
  const [akunLawan, setAkunLawan] = useState('4-101');
  const [subtotalStr, setSubtotalStr] = useState('');
  const [pakaiPpn, setPakaiPpn] = useState(false);
  const [pakaiPph, setPakaiPph] = useState(false);
  const [bayarTunai, setBayarTunai] = useState(false);
  const [struk, setStruk] = useState<string | undefined>(undefined);
  const [filterJenis, setFilterJenis] = useState<'semua' | InvoiceType | 'jatuh-tempo'>('semua');

  const [payingInvoiceId, setPayingInvoiceId] = useState<string | null>(null);
  const [payAmountStr, setPayAmountStr] = useState('');
  const [payDate, setPayDate] = useState(todayIso());
  const [formError, setFormError] = useState('');

  const subtotal = parseInt(subtotalStr.replace(/\D/g, ''), 10) || 0;
  const ppnNominal = pakaiPpn ? Math.round((subtotal * taxConfig.ppnTarif) / 100) : 0;
  const pphNominal = pakaiPph
    ? Math.round((subtotal * taxConfig.pph23Tarif) / 100)
    : 0;
  const total =
    jenis === 'penjualan'
      ? subtotal + ppnNominal - pphNominal
      : subtotal + ppnNominal - pphNominal;

  const isFormPeriodClosed = isPeriodClosed(tgl, closedMonths);

  // Hitung ringkasan piutang & utang
  const today = todayIso();
  const piutangTerbuka = invoices
    .filter((i) => i.jenis === 'penjualan')
    .reduce((s, i) => s + Math.max(0, i.total - i.terbayar), 0);
  const utangTerbuka = invoices
    .filter((i) => i.jenis === 'pembelian')
    .reduce((s, i) => s + Math.max(0, i.total - i.terbayar), 0);
  const overdueList = invoices.filter(
    (i) => getInvoiceDueInfo(i, today).status === 'terlambat'
  );
  const dueSoonList = invoices.filter(
    (i) => getInvoiceDueInfo(i, today).status === 'segera'
  );

  function switchJenis(next: InvoiceType) {
    setJenis(next);
    const prefix = next === 'penjualan' ? 'INV' : 'BILL';
    const ym = tgl.slice(0, 7).replace('-', '');
    setNomor(`${prefix}-${ym}-${String(invoices.length + 1).padStart(3, '0')}`);
    setAkunLawan(next === 'penjualan' ? '4-101' : '1-103');
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError('');
    if (!canManage) {
      setFormError('Peran Anda tidak memiliki izin membuat faktur.');
      return;
    }
    if (isFormPeriodClosed) {
      setFormError(
        `Periode ${tgl.slice(0, 7)} sudah ditutup. Gunakan tanggal pada bulan yang masih terbuka.`
      );
      return;
    }
    if (!pihak.trim() || !ket.trim() || subtotal <= 0) {
      setFormError('Lengkapi pihak, keterangan, dan nominal subtotal.');
      return;
    }

    const journalId =
      'invj-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
    const invId =
      'inv-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);

    const baris: { a: string; d: number; k: number }[] = [];
    if (jenis === 'penjualan') {
      // Debit: Kas (jika tunai) atau Piutang Usaha (jika kredit) sejumlah total tagihan
      const akunTagihan = bayarTunai ? '1-101' : '1-102';
      baris.push({ a: akunTagihan, d: total, k: 0 });
      if (pphNominal > 0) {
        // PPh dipotong pelanggan dicatat sebagai Beban/Uang Muka Pajak agar jurnal seimbang
        baris.push({ a: '5-105', d: pphNominal, k: 0 });
      }
      baris.push({ a: akunLawan, d: 0, k: subtotal });
      if (ppnNominal > 0) {
        baris.push({ a: '2-102', d: 0, k: ppnNominal });
      }
    } else {
      // Pembelian: Debit Akun Beban/Aset + PPN Masukan, Kredit Kas/Utang Usaha + Utang PPh
      baris.push({ a: akunLawan, d: subtotal, k: 0 });
      if (ppnNominal > 0) {
        baris.push({ a: '1-104', d: ppnNominal, k: 0 });
      }
      const akunBayar = bayarTunai ? '1-101' : '2-101';
      baris.push({ a: akunBayar, d: 0, k: total });
      if (pphNominal > 0) {
        baris.push({ a: '2-103', d: 0, k: pphNominal });
      }
    }

    // Pastikan debit === kredit
    const sd = baris.reduce((s, r) => s + r.d, 0);
    const sk = baris.reduce((s, r) => s + r.k, 0);
    if (sd !== sk || sd <= 0) {
      setFormError('Gagal memvalidasi keseimbangan jurnal faktur.');
      return;
    }

    const journal: JournalEntry = {
      id: journalId,
      tgl,
      ket: `${jenis === 'penjualan' ? 'Faktur Penjualan' : 'Faktur Pembelian'} ${nomor} · ${pihak.trim()} — ${ket.trim()}`,
      baris,
      struk,
      sumber: 'faktur',
    };

    const invoice: Invoice = {
      id: invId,
      jenis,
      nomor: nomor.trim() || invId,
      tgl,
      jatuhTempo,
      pihak: pihak.trim(),
      npwpPihak: npwpPihak.trim() || undefined,
      ket: ket.trim(),
      akunLawan,
      subtotal,
      ppnTarif: pakaiPpn ? taxConfig.ppnTarif : 0,
      ppnNominal,
      pphTarif: pakaiPph ? taxConfig.pph23Tarif : 0,
      pphNominal,
      total,
      terbayar: bayarTunai ? total : 0,
      journalId,
      struk,
    };

    onCreateInvoice(invoice, journal);

    setPihak('');
    setNpwpPihak('');
    setKet('');
    setSubtotalStr('');
    setStruk(undefined);
    const prefix = jenis === 'penjualan' ? 'INV' : 'BILL';
    setNomor(
      `${prefix}-${tgl.slice(0, 7).replace('-', '')}-${String(
        invoices.length + 2
      ).padStart(3, '0')}`
    );
  }

  function handleConfirmPayment(inv: Invoice) {
    setFormError('');
    const amt = parseInt(payAmountStr.replace(/\D/g, ''), 10) || 0;
    const sisa = Math.max(0, inv.total - inv.terbayar);
    if (amt <= 0 || amt > sisa) {
      setFormError(`Nominal pembayaran harus antara Rp 1 hingga ${rp(sisa)}.`);
      return;
    }
    if (isPeriodClosed(payDate, closedMonths)) {
      setFormError(
        `Tanggal ${payDate} berada di periode yang sudah ditutup.`
      );
      return;
    }

    const journal: JournalEntry = {
      id: 'pay-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
      tgl: payDate,
      ket: `${
        inv.jenis === 'penjualan' ? 'Pelunasan Piutang' : 'Pembayaran Utang'
      } ${inv.nomor} (${inv.pihak})`,
      baris:
        inv.jenis === 'penjualan'
          ? [
              { a: '1-101', d: amt, k: 0 },
              { a: '1-102', d: 0, k: amt },
            ]
          : [
              { a: '2-101', d: amt, k: 0 },
              { a: '1-101', d: 0, k: amt },
            ],
      sumber: 'pelunasan',
    };

    onRecordPayment(inv.id, amt, payDate, journal);
    setPayingInvoiceId(null);
    setPayAmountStr('');
  }

  const visibleInvoices = invoices
    .filter((inv) => {
      if (filterJenis === 'semua') return true;
      if (filterJenis === 'jatuh-tempo') {
        const st = getInvoiceDueInfo(inv, today).status;
        return st === 'terlambat' || st === 'segera';
      }
      return inv.jenis === filterJenis;
    })
    .slice()
    .sort((a, b) => a.jatuhTempo.localeCompare(b.jatuhTempo));

  function handleDownloadInvoicesPdf() {
    if (!visibleInvoices.length) return;
    const filterTitleMap: Record<typeof filterJenis, string> = {
      semua: 'Daftar Faktur, Piutang & Utang',
      penjualan: 'Daftar Faktur Penjualan & Piutang',
      pembelian: 'Daftar Faktur Pembelian & Utang',
      'jatuh-tempo': 'Daftar Faktur Jatuh Tempo & Terlambat',
    };
    const rows: (string | number)[][] = [
      ['Nomor', 'Jenis', 'Tanggal', 'Jatuh Tempo', 'Pihak', 'Total', 'Sisa', 'Status'],
    ];
    let sumTotal = 0;
    let sumSisa = 0;
    visibleInvoices.forEach((inv) => {
      const info = getInvoiceDueInfo(inv, today);
      sumTotal += inv.total;
      sumSisa += info.sisa;
      rows.push([
        inv.nomor,
        inv.jenis === 'penjualan' ? 'Penjualan' : 'Pembelian',
        formatTgl(inv.tgl),
        formatTgl(inv.jatuhTempo),
        inv.pihak,
        Math.round(inv.total),
        Math.round(info.sisa),
        info.label,
      ]);
    });
    rows.push([
      '',
      '',
      '',
      '',
      'Total',
      Math.round(sumTotal),
      Math.round(sumSisa),
      '',
    ]);
    downloadReportPdf({
      fileName: `Faktur-${filterJenis}-${today}`,
      title: filterTitleMap[filterJenis],
      subtitle: `Per tanggal ${formatTgl(today)} (${visibleInvoices.length} faktur)`,
      companyName: taxConfig.namaPkp,
      rows,
    });
  }

  function handleDownloadSingleInvoicePdf(inv: Invoice) {
    const info = getInvoiceDueInfo(inv, today);
    downloadInvoicePdf({
      companyName: taxConfig.namaPkp,
      companyNpwp: taxConfig.npwpPerusahaan,
      companyAddress: taxConfig.alamatPkp,
      invoiceNumber: inv.nomor,
      invoiceType: inv.jenis,
      dateLabel: formatTgl(inv.tgl),
      dueDateLabel: formatTgl(inv.jatuhTempo),
      partyName: inv.pihak,
      partyNpwp: inv.npwpPihak,
      description: inv.ket,
      subtotal: inv.subtotal,
      ppnTarif: inv.ppnTarif,
      ppnNominal: inv.ppnNominal,
      pphTarif: inv.pphTarif,
      pphNominal: inv.pphNominal,
      total: inv.total,
      paid: inv.terbayar,
      remaining: info.sisa,
      statusLabel: info.label,
    });
  }

  const lawanOptions =
    jenis === 'penjualan'
      ? accounts.filter((a) => a.t === 'pendapatan')
      : accounts.filter(
          (a) =>
            a.t === 'beban' ||
            (a.t === 'aset' && !a.contra && a.k !== '1-101' && a.k !== '1-102' && a.k !== '1-104')
        );

  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4">
          <div className="text-xs font-semibold text-[var(--muted)]">
            Piutang Usaha Terbuka
          </div>
          <div className="font-head text-xl font-extrabold tabular-nums text-[var(--ink)] mt-1">
            {rp(piutangTerbuka)}
          </div>
          <div className="text-xs text-[var(--muted)] mt-1">
            Tagihan penjualan belum lunas
          </div>
        </div>

        <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4">
          <div className="text-xs font-semibold text-[var(--muted)]">
            Utang Usaha Terbuka
          </div>
          <div className="font-head text-xl font-extrabold tabular-nums text-[var(--ink)] mt-1">
            {rp(utangTerbuka)}
          </div>
          <div className="text-xs text-[var(--muted)] mt-1">
            Tagihan pembelian belum dibayar
          </div>
        </div>

        <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--bad)]">
            <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Lewat Jatuh Tempo</span>
          </div>
          <div className="font-head text-xl font-extrabold tabular-nums text-[var(--bad)] mt-1">
            {overdueList.length} faktur
          </div>
          <div className="text-xs text-[var(--muted)] mt-1">
            Perlu tindak lanjut segera
          </div>
        </div>

        <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--brand)]">
            <Clock className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Jatuh Tempo &le; 7 Hari</span>
          </div>
          <div className="font-head text-xl font-extrabold tabular-nums text-[var(--ink)] mt-1">
            {dueSoonList.length} faktur
          </div>
          <div className="text-xs text-[var(--muted)] mt-1">
            Pengingat jatuh tempo terdekat
          </div>
        </div>
      </div>

      {(overdueList.length > 0 || dueSoonList.length > 0) && (
        <section className="rounded-xl border border-[var(--line)] bg-[var(--soft)] p-4">
          <h3 className="font-head text-sm font-bold text-[var(--ink)] m-0 mb-2">
            Pengingat Jatuh Tempo
          </h3>
          <ul className="list-none p-0 m-0 flex flex-col gap-1.5 text-xs">
            {[...overdueList, ...dueSoonList].slice(0, 5).map((inv) => {
              const info = getInvoiceDueInfo(inv, today);
              return (
                <li
                  key={inv.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-1 border-b border-[var(--line)] last:border-b-0"
                >
                  <span className="text-[var(--ink)]">
                    <strong>{inv.nomor}</strong> · {inv.pihak} (
                    {inv.jenis === 'penjualan' ? 'Piutang' : 'Utang'})
                  </span>
                  <span className="flex items-center gap-3 tabular-nums">
                    <span className="font-mono-num font-semibold">
                      Sisa {rp(info.sisa)}
                    </span>
                    <span
                      className={`font-bold ${
                        info.status === 'terlambat'
                          ? 'text-[var(--bad)]'
                          : 'text-[var(--brand)]'
                      }`}
                    >
                      {info.label}
                    </span>
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {canManage && (
        <section className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <h2 className="font-head text-lg font-bold text-[var(--ink)] m-0 flex items-center gap-2">
              <Receipt className="w-5 h-5 text-[var(--brand)]" aria-hidden="true" />
              Buat Faktur Baru
            </h2>

            <div className="inline-flex p-1 rounded-lg bg-[var(--soft)] border border-[var(--line)]">
              <button
                type="button"
                onClick={() => switchJenis('penjualan')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer transition-colors ${
                  jenis === 'penjualan'
                    ? 'bg-[var(--brand)] text-[var(--brand-ink)]'
                    : 'text-[var(--muted)] hover:text-[var(--ink)]'
                }`}
              >
                Faktur Penjualan (Piutang)
              </button>
              <button
                type="button"
                onClick={() => switchJenis('pembelian')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer transition-colors ${
                  jenis === 'pembelian'
                    ? 'bg-[var(--brand)] text-[var(--brand-ink)]'
                    : 'text-[var(--muted)] hover:text-[var(--ink)]'
                }`}
              >
                Faktur Pembelian (Utang)
              </button>
            </div>
          </div>

          {isFormPeriodClosed && (
            <div className="mb-3 rounded-lg bg-[var(--bad-soft)] border border-[var(--bad)] px-3 py-2 text-xs font-semibold text-[var(--bad)]">
              Periode {tgl.slice(0, 7)} sudah ditutup. Transaksi baru tidak dapat dicatat pada bulan tersebut.
            </div>
          )}

          {formError && (
            <div className="mb-3 rounded-lg bg-[var(--bad-soft)] border border-[var(--bad)] px-3 py-2 text-xs font-semibold text-[var(--bad)]">
              {formError}
            </div>
          )}

          <form onSubmit={handleSubmit} className="flex flex-col gap-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                Nomor Faktur
                <input
                  type="text"
                  value={nomor}
                  onChange={(e) => setNomor(e.target.value)}
                  className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--ink)] font-mono-num"
                  required
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                Tanggal Faktur
                <input
                  type="date"
                  value={tgl}
                  onChange={(e) => setTgl(e.target.value)}
                  className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--ink)]"
                  required
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                Tanggal Jatuh Tempo
                <input
                  type="date"
                  value={jatuhTempo}
                  onChange={(e) => setJatuhTempo(e.target.value)}
                  className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--ink)]"
                  required
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                {jenis === 'penjualan' ? 'Nama Pelanggan' : 'Nama Pemasok'}
                <input
                  type="text"
                  placeholder={
                    jenis === 'penjualan'
                      ? 'Contoh: PT Maju Jaya'
                      : 'Contoh: CV Sumber Makmur'
                  }
                  value={pihak}
                  onChange={(e) => setPihak(e.target.value)}
                  className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--ink)]"
                  required
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                NPWP Lawan (Opsional, untuk e-Faktur)
                <input
                  type="text"
                  placeholder="00.000.000.0-000.000"
                  value={npwpPihak}
                  onChange={(e) => setNpwpPihak(e.target.value)}
                  className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--ink)] font-mono-num"
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                Akun {jenis === 'penjualan' ? 'Pendapatan' : 'Beban / Aset'}
                <select
                  value={akunLawan}
                  onChange={(e) => setAkunLawan(e.target.value)}
                  className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--ink)]"
                >
                  {lawanOptions.map((a) => (
                    <option key={a.k} value={a.k}>
                      {a.k} · {a.n}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-[1fr_220px] gap-3">
              <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                Keterangan Barang / Jasa
                <input
                  type="text"
                  placeholder="Contoh: Jasa konsultasi pembukuan bulan Desember"
                  value={ket}
                  onChange={(e) => setKet(e.target.value)}
                  className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--ink)]"
                  required
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                Subtotal DPP (Rp)
                <input
                  type="text"
                  inputMode="numeric"
                  placeholder="0"
                  value={subtotal ? num(subtotal) : ''}
                  onChange={(e) => setSubtotalStr(e.target.value)}
                  className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm text-right font-mono-num text-[var(--ink)]"
                  required
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--ink)] pt-1">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={pakaiPpn}
                  onChange={(e) => setPakaiPpn(e.target.checked)}
                />
                <span>Hitung PPN ({taxConfig.ppnTarif}%)</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={pakaiPph}
                  onChange={(e) => setPakaiPph(e.target.checked)}
                />
                <span>Potong PPh 23 ({taxConfig.pph23Tarif}%)</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={bayarTunai}
                  onChange={(e) => setBayarTunai(e.target.checked)}
                />
                <span>Langsung lunas tunai (Kas)</span>
              </label>
            </div>

            <div className="pt-1">
              <ReceiptCamera
                value={struk}
                onChange={setStruk}
                disabled={isFormPeriodClosed}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--line)]">
              <div className="text-xs text-[var(--muted)] flex flex-wrap gap-x-4 gap-y-1 tabular-nums">
                <span>DPP: {rp(subtotal)}</span>
                {pakaiPpn && <span>PPN: {rp(ppnNominal)}</span>}
                {pakaiPph && <span>Potongan PPh: -{rp(pphNominal)}</span>}
                <strong className="text-sm text-[var(--ink)]">
                  Total Tagihan: {rp(total)}
                </strong>
              </div>
              <button
                type="submit"
                disabled={isFormPeriodClosed || subtotal <= 0}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--brand)] px-4 py-2 text-sm font-semibold text-[var(--brand-ink)] hover:bg-[var(--brand-hover)] disabled:opacity-45 cursor-pointer transition-colors"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                Simpan Faktur & Posting Jurnal
              </button>
            </div>
          </form>
        </section>
      )}

      <section className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <h2 className="font-head text-lg font-bold text-[var(--ink)] m-0">
            Daftar Faktur, Piutang & Utang
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            {visibleInvoices.length > 0 && (
              <button
                type="button"
                onClick={handleDownloadInvoicesPdf}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 text-xs font-semibold text-[var(--ink)] hover:border-[var(--brand)] hover:text-[var(--brand)] cursor-pointer transition-colors"
              >
                <FileDown className="w-3.5 h-3.5" aria-hidden="true" />
                Unduh PDF
              </button>
            )}
            <div className="inline-flex flex-wrap gap-1 p-1 rounded-lg bg-[var(--soft)] border border-[var(--line)]">
              {[
                { id: 'semua', label: 'Semua' },
                { id: 'penjualan', label: 'Penjualan (Piutang)' },
                { id: 'pembelian', label: 'Pembelian (Utang)' },
                { id: 'jatuh-tempo', label: 'Jatuh Tempo' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() =>
                    setFilterJenis(
                      tab.id as 'semua' | InvoiceType | 'jatuh-tempo'
                    )
                  }
                  className={`px-2.5 py-1 text-xs font-semibold rounded-md cursor-pointer transition-colors ${
                    filterJenis === tab.id
                      ? 'bg-[var(--surface)] text-[var(--brand)] shadow-xs'
                      : 'text-[var(--muted)] hover:text-[var(--ink)]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {!visibleInvoices.length ? (
          <div className="rounded-lg border border-dashed border-[var(--line)] p-6 text-center text-sm text-[var(--muted)]">
            Belum ada faktur pada filter ini.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] border-collapse text-sm">
              <thead>
                <tr>
                  <th className="text-left text-[11px] uppercase tracking-wider font-bold text-[var(--muted)] py-2 px-2.5 border-b border-[var(--line)]">
                    Faktur
                  </th>
                  <th className="text-left text-[11px] uppercase tracking-wider font-bold text-[var(--muted)] py-2 px-2.5 border-b border-[var(--line)]">
                    Pihak
                  </th>
                  <th className="text-left text-[11px] uppercase tracking-wider font-bold text-[var(--muted)] py-2 px-2.5 border-b border-[var(--line)]">
                    Jatuh Tempo
                  </th>
                  <th className="text-right text-[11px] uppercase tracking-wider font-bold text-[var(--muted)] py-2 px-2.5 border-b border-[var(--line)]">
                    Total
                  </th>
                  <th className="text-right text-[11px] uppercase tracking-wider font-bold text-[var(--muted)] py-2 px-2.5 border-b border-[var(--line)]">
                    Sisa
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
                {visibleInvoices.map((inv) => {
                  const info = getInvoiceDueInfo(inv, today);
                  const isPaying = payingInvoiceId === inv.id;
                  return (
                    <React.Fragment key={inv.id}>
                      <tr>
                        <td className="py-2.5 px-2.5 border-b border-[var(--line)]">
                          <div className="font-mono-num font-semibold text-[var(--ink)]">
                            {inv.nomor}
                          </div>
                          <div className="text-xs text-[var(--muted)]">
                            {inv.jenis === 'penjualan'
                              ? 'Penjualan'
                              : 'Pembelian'}{' '}
                            · {formatTgl(inv.tgl)}
                          </div>
                        </td>
                        <td className="py-2.5 px-2.5 border-b border-[var(--line)]">
                          <div className="font-semibold text-[var(--ink)]">
                            {inv.pihak}
                          </div>
                          <div className="text-xs text-[var(--muted)]">
                            {inv.ket}
                          </div>
                        </td>
                        <td className="py-2.5 px-2.5 border-b border-[var(--line)] whitespace-nowrap">
                          {formatTgl(inv.jatuhTempo)}
                        </td>
                        <td className="py-2.5 px-2.5 border-b border-[var(--line)] text-right font-mono-num whitespace-nowrap">
                          {rp(inv.total)}
                        </td>
                        <td className="py-2.5 px-2.5 border-b border-[var(--line)] text-right font-mono-num whitespace-nowrap font-semibold">
                          {rp(info.sisa)}
                        </td>
                        <td className="py-2.5 px-2.5 border-b border-[var(--line)] whitespace-nowrap">
                          {info.status === 'lunas' ? (
                            <span className="inline-flex items-center gap-1 text-xs font-bold text-[var(--good)]">
                              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                              Lunas
                            </span>
                          ) : info.status === 'terlambat' ? (
                            <span className="inline-flex items-center gap-1 text-xs font-bold text-[var(--bad)]">
                              <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                              {info.label}
                            </span>
                          ) : (
                            <span className="text-xs font-semibold text-[var(--brand)]">
                              {info.label}
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-2.5 border-b border-[var(--line)] text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleDownloadSingleInvoicePdf(inv)}
                              title={`Unduh PDF ${inv.nomor}`}
                              className="inline-flex items-center gap-1 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2 py-1 text-xs font-semibold text-[var(--ink)] hover:border-[var(--brand)] hover:text-[var(--brand)] cursor-pointer"
                            >
                              <FileDown className="w-3 h-3" aria-hidden="true" />
                              PDF
                            </button>
                            {info.sisa > 0 && canManage && (
                              <button
                                type="button"
                                onClick={() => {
                                  setPayingInvoiceId(isPaying ? null : inv.id);
                                  setPayAmountStr(num(info.sisa));
                                  setPayDate(todayIso());
                                }}
                                className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1 text-xs font-semibold text-[var(--brand)] hover:border-[var(--brand)] cursor-pointer"
                              >
                                {isPaying ? 'Tutup' : 'Catat Bayar'}
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                      {isPaying && (
                        <tr>
                          <td
                            colSpan={7}
                            className="p-3 bg-[var(--soft)] border-b border-[var(--line)]"
                          >
                            <div className="flex flex-wrap items-end gap-3">
                              <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                                Tanggal Bayar
                                <input
                                  type="date"
                                  value={payDate}
                                  onChange={(e) => setPayDate(e.target.value)}
                                  className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1.5 text-xs text-[var(--ink)]"
                                />
                              </label>
                              <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                                Nominal Bayar (Rp)
                                <input
                                  type="text"
                                  inputMode="numeric"
                                  value={payAmountStr}
                                  onChange={(e) =>
                                    setPayAmountStr(
                                      e.target.value.replace(/[^\d.]/g, '')
                                    )
                                  }
                                  className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1.5 text-xs text-right font-mono-num text-[var(--ink)]"
                                />
                              </label>
                              <button
                                type="button"
                                onClick={() => handleConfirmPayment(inv)}
                                className="rounded-lg bg-[var(--brand)] px-3 py-1.5 text-xs font-semibold text-[var(--brand-ink)] cursor-pointer"
                              >
                                Simpan Pembayaran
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
