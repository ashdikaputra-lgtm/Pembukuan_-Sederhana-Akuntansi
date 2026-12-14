import { Account, pad2, todayIso } from './accounting';

export interface BusinessProfile {
  tagline: string;
  kontak: string;
  customLogo?: string;
}

export interface PeriodClosingRecord {
  ym: string; // 'YYYY-MM'
  closedAt: string;
  closedBy: string;
  labaBersih: number;
  totalAset: number;
  totalPasiva: number;
}

export type InvoiceType = 'penjualan' | 'pembelian';

export interface Invoice {
  id: string;
  jenis: InvoiceType;
  nomor: string;
  tgl: string;
  jatuhTempo: string;
  pihak: string;
  npwpPihak?: string;
  ket: string;
  akunLawan: string;
  subtotal: number;
  ppnTarif: number;
  ppnNominal: number;
  pphTarif: number;
  pphNominal: number;
  total: number;
  terbayar: number;
  journalId: string;
  struk?: string;
  createdBy?: string;
}

export interface BankMutation {
  id: string;
  tgl: string;
  ket: string;
  tipe: 'masuk' | 'keluar';
  nominal: number;
  matchedJournalId?: string;
}

export interface TaxConfig {
  ppnTarif: number; // default 11 (%)
  pphFinalTarif: number; // default 0.5 (%) PP 55 UMKM
  pph23Tarif: number; // default 2 (%)
  namaPkp: string;
  npwpPerusahaan: string;
  alamatPkp: string;
}

export interface FixedAsset {
  id: string;
  nama: string;
  tglPerolehan: string;
  hargaPerolehan: number;
  nilaiResidu: number;
  umurBulan: number;
  akunAset: string;
  postedMonths: string[]; // ['2026-12', ...]
}

export interface Employee {
  id: string;
  nama: string;
  jabatan: string;
  gajiPokok: number;
  tunjangan: number;
  pph21: number;
  aktif: boolean;
}

export interface PayrollRun {
  id: string;
  ym: string;
  tgl: string;
  totalKotor: number;
  totalPph: number;
  totalBersih: number;
  jumlahKaryawan: number;
  journalId: string;
  createdBy: string;
}

export interface OperationsState {
  closedPeriods: PeriodClosingRecord[];
  openedPeriods: string[];
  activePeriodYm?: string;
  customAccounts: Account[];
  businessProfile: BusinessProfile;
  invoices: Invoice[];
  bankMutations: BankMutation[];
  taxConfig: TaxConfig;
  assets: FixedAsset[];
  employees: Employee[];
  payrollRuns: PayrollRun[];
}

export const OPS_STORAGE_KEY = 'pembukuan-ops-v1';

export const DEFAULT_TAX_CONFIG: TaxConfig = {
  ppnTarif: 11,
  pphFinalTarif: 0.5,
  pph23Tarif: 2,
  namaPkp: 'Usaha Jasa Maju Bersama',
  npwpPerusahaan: '01.234.567.8-901.000',
  alamatPkp: 'Jl. Merdeka No. 12, Jakarta',
};

export const DEFAULT_BUSINESS_PROFILE: BusinessProfile = {
  tagline: 'Catat jurnal, faktur, kas bank, pajak, aset, dan pantau posisi keuangan.',
  kontak: '',
};

export function createSampleOperations(): OperationsState {
  return {
    closedPeriods: [
      {
        ym: '2026-07',
        closedAt: '2026-08-01T09:00:00.000Z',
        closedBy: 'Pemilik Usaha',
        labaBersih: 5600000,
        totalAset: 55600000,
        totalPasiva: 55600000,
      },
    ],
    openedPeriods: ['2026-08', '2026-09', '2026-10', '2026-11', '2026-12'],
    customAccounts: [],
    businessProfile: { ...DEFAULT_BUSINESS_PROFILE },
    invoices: [
      {
        id: 'inv-sample-1',
        jenis: 'penjualan',
        nomor: 'INV-202612-001',
        tgl: '2026-12-07',
        jatuhTempo: '2026-12-14',
        pihak: 'PT Nusantara Sejahtera',
        npwpPihak: '02.345.678.9-012.000',
        ket: 'Pendapatan jasa, belum dibayar',
        akunLawan: '4-101',
        subtotal: 6500000,
        ppnTarif: 0,
        ppnNominal: 0,
        pphTarif: 0,
        pphNominal: 0,
        total: 6500000,
        terbayar: 0,
        journalId: 'c32',
        createdBy: 'Akuntan',
      },
      {
        id: 'inv-sample-2',
        jenis: 'pembelian',
        nomor: 'BILL-202612-001',
        tgl: '2026-12-03',
        jatuhTempo: '2026-12-10',
        pihak: 'Toko Alat Kantor Jaya',
        ket: 'Beli perlengkapan secara kredit',
        akunLawan: '1-103',
        subtotal: 1500000,
        ppnTarif: 0,
        ppnNominal: 0,
        pphTarif: 0,
        pphNominal: 0,
        total: 1500000,
        terbayar: 1000000,
        journalId: 'c30',
        createdBy: 'Kasir',
      },
    ],
    bankMutations: [
      {
        id: 'bm-1',
        tgl: '2026-12-05',
        ket: 'TRF MASUK JASA KONSULTASI',
        tipe: 'masuk',
        nominal: 12000000,
        matchedJournalId: 'c31',
      },
      {
        id: 'bm-2',
        tgl: '2026-12-08',
        ket: 'BYR SEWA KANTOR DESEMBER',
        tipe: 'keluar',
        nominal: 3000000,
      },
      {
        id: 'bm-3',
        tgl: '2026-12-10',
        ket: 'PAYROLL GAJI KARYAWAN',
        tipe: 'keluar',
        nominal: 4500000,
      },
      {
        id: 'bm-4',
        tgl: '2026-12-11',
        ket: 'BIAYA ADMIN BANK BULANAN',
        tipe: 'keluar',
        nominal: 25000,
      },
    ],
    taxConfig: { ...DEFAULT_TAX_CONFIG },
    assets: [
      {
        id: 'ast-1',
        nama: 'Peralatan Kantor Awal',
        tglPerolehan: '2026-07-02',
        hargaPerolehan: 8000000,
        nilaiResidu: 800000,
        umurBulan: 48,
        akunAset: '1-201',
        postedMonths: [],
      },
    ],
    employees: [
      {
        id: 'emp-1',
        nama: 'Rina Wijaya',
        jabatan: 'Staf Operasional',
        gajiPokok: 3500000,
        tunjangan: 500000,
        pph21: 0,
        aktif: true,
      },
      {
        id: 'emp-2',
        nama: 'Budi Santoso',
        jabatan: 'Admin & Kasir',
        gajiPokok: 3200000,
        tunjangan: 300000,
        pph21: 0,
        aktif: true,
      },
    ],
    payrollRuns: [],
  };
}

export function emptyOperations(): OperationsState {
  return {
    closedPeriods: [],
    openedPeriods: [],
    customAccounts: [],
    businessProfile: { ...DEFAULT_BUSINESS_PROFILE },
    invoices: [],
    bankMutations: [],
    taxConfig: { ...DEFAULT_TAX_CONFIG },
    assets: [],
    employees: [],
    payrollRuns: [],
  };
}

export function getNextYm(ym: string): string {
  const [y, m] = ym.split('-').map(Number);
  if (!y || !m) return ym;
  if (m >= 12) return `${y + 1}-01`;
  return `${y}-${pad2(m + 1)}`;
}

export function loadOperations(isSampleDefault: boolean): OperationsState {
  try {
    const raw = localStorage.getItem(OPS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        closedPeriods: Array.isArray(parsed.closedPeriods)
          ? parsed.closedPeriods
          : [],
        openedPeriods: Array.isArray(parsed.openedPeriods)
          ? parsed.openedPeriods
          : [],
        activePeriodYm:
          typeof parsed.activePeriodYm === 'string' &&
          /^\d{4}-\d{2}$/.test(parsed.activePeriodYm)
            ? parsed.activePeriodYm
            : undefined,
        customAccounts: Array.isArray(parsed.customAccounts)
          ? parsed.customAccounts
          : [],
        businessProfile: {
          ...DEFAULT_BUSINESS_PROFILE,
          ...(parsed.businessProfile || {}),
        },
        invoices: Array.isArray(parsed.invoices) ? parsed.invoices : [],
        bankMutations: Array.isArray(parsed.bankMutations)
          ? parsed.bankMutations
          : [],
        taxConfig: {
          ...DEFAULT_TAX_CONFIG,
          ...(parsed.taxConfig || {}),
        },
        assets: Array.isArray(parsed.assets) ? parsed.assets : [],
        employees: Array.isArray(parsed.employees) ? parsed.employees : [],
        payrollRuns: Array.isArray(parsed.payrollRuns)
          ? parsed.payrollRuns
          : [],
      };
    }
  } catch {
    // Abaikan error parsing
  }
  return isSampleDefault ? createSampleOperations() : emptyOperations();
}

export function saveOperations(state: OperationsState): void {
  try {
    localStorage.setItem(OPS_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Abaikan kuota storage penuh
  }
}

export function getInvoiceDueInfo(inv: Invoice, refDateIso = todayIso()) {
  const sisa = Math.max(0, inv.total - inv.terbayar);
  if (sisa <= 0) {
    return {
      sisa: 0,
      status: 'lunas' as const,
      label: 'Lunas',
      daysDiff: 0,
    };
  }
  const refMs = Date.parse(refDateIso + 'T00:00:00');
  const dueMs = Date.parse(inv.jatuhTempo + 'T00:00:00');
  const daysDiff = Math.round((dueMs - refMs) / 86400000);

  if (daysDiff < 0) {
    return {
      sisa,
      status: 'terlambat' as const,
      label: `Terlambat ${Math.abs(daysDiff)} hari`,
      daysDiff,
    };
  }
  if (daysDiff === 0) {
    return {
      sisa,
      status: 'segera' as const,
      label: 'Jatuh tempo hari ini',
      daysDiff,
    };
  }
  if (daysDiff <= 7) {
    return {
      sisa,
      status: 'segera' as const,
      label: `${daysDiff} hari lagi`,
      daysDiff,
    };
  }
  return {
    sisa,
    status: 'normal' as const,
    label: `${daysDiff} hari lagi`,
    daysDiff,
  };
}

function normalizeDateToken(raw: string): string | null {
  const s = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const slash = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (slash) {
    return `${slash[3]}-${pad2(Number(slash[2]))}-${pad2(Number(slash[1]))}`;
  }
  return null;
}

function parseMoneyToken(raw: string): number {
  const cleaned = raw
    .replace(/Rp/gi, '')
    .replace(/\s+/g, '')
    .replace(/[^0-9,.-]/g, '');
  if (!cleaned) return 0;
  // Jika memakai titik sebagai pemisah ribuan (contoh: 1.500.000) dan koma desimal (1.500.000,00)
  if (cleaned.includes('.') && cleaned.includes(',')) {
    const noThousands = cleaned.replace(/\./g, '').replace(',', '.');
    return Math.round(Math.abs(parseFloat(noThousands) || 0));
  }
  if (/^\d{1,3}(\.\d{3})+$/.test(cleaned)) {
    return Math.round(Math.abs(parseFloat(cleaned.replace(/\./g, '')) || 0));
  }
  if (/^\d{1,3}(,\d{3})+$/.test(cleaned)) {
    return Math.round(Math.abs(parseFloat(cleaned.replace(/,/g, '')) || 0));
  }
  return Math.round(Math.abs(parseFloat(cleaned.replace(',', '.')) || 0));
}

export function parseBankStatementText(rawText: string): BankMutation[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const results: BankMutation[] = [];

  lines.forEach((line, idx) => {
    const sep = line.includes('\t')
      ? '\t'
      : line.includes(';')
      ? ';'
      : ',';
    const cols = line.split(sep).map((c) => c.trim().replace(/^"|"$/g, ''));
    if (cols.length < 3) return;

    const tgl = normalizeDateToken(cols[0]);
    if (!tgl) return; // lewati baris header

    const ket = cols[1] || 'Mutasi rekening';
    let tipe: 'masuk' | 'keluar' = 'masuk';
    let nominal = 0;

    if (cols.length >= 4) {
      // Format: Tanggal, Keterangan, Masuk/Kredit, Keluar/Debit (atau sebaliknya bila ditandai)
      const valA = parseMoneyToken(cols[2]);
      const valB = parseMoneyToken(cols[3]);
      if (valA > 0 && valB === 0) {
        tipe = 'masuk';
        nominal = valA;
      } else if (valB > 0 && valA === 0) {
        tipe = 'keluar';
        nominal = valB;
      } else if (cols[3].toLowerCase().includes('db') || cols[3].toLowerCase().includes('keluar')) {
        tipe = 'keluar';
        nominal = valA;
      } else {
        nominal = valA || valB;
      }
    } else {
      // Format 3 kolom: Tanggal, Keterangan, Nominal (+/-)
      const rawAmt = cols[2];
      tipe = rawAmt.includes('-') || rawAmt.toLowerCase().includes('db') ? 'keluar' : 'masuk';
      nominal = parseMoneyToken(rawAmt);
    }

    if (nominal > 0) {
      results.push({
        id: `bm-${Date.now().toString(36)}-${idx}-${Math.random()
          .toString(36)
          .slice(2, 5)}`,
        tgl,
        ket,
        tipe,
        nominal,
      });
    }
  });

  return results;
}

export function buildEFakturRows(
  invoices: Invoice[],
  taxConfig: TaxConfig,
  periodeStart: string,
  periodeEnd: string
): (string | number)[][] {
  const sales = invoices.filter(
    (inv) =>
      inv.jenis === 'penjualan' &&
      inv.tgl >= periodeStart &&
      inv.tgl <= periodeEnd
  );

  const rows: (string | number)[][] = [
    [
      'FK',
      'KD_JENIS_TRANSAKSI',
      'FG_PENGGANTI',
      'NOMOR_FAKTUR',
      'MASA_PAJAK',
      'TAHUN_PAJAK',
      'TANGGAL_FAKTUR',
      'NPWP_PEMBELI',
      'NAMA_PEMBELI',
      'ALAMAT_PEMBELI',
      'JUMLAH_DPP',
      'JUMLAH_PPN',
      'JUMLAH_PPNBM',
      'REFERENSI',
    ],
    [
      'LT',
      'NPWP_PKP',
      taxConfig.npwpPerusahaan,
      taxConfig.namaPkp,
      taxConfig.alamatPkp,
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
    ],
  ];

  sales.forEach((inv) => {
    const [y, m, d] = inv.tgl.split('-');
    const tglSlash = `${d}/${m}/${y}`;
    rows.push([
      'FK',
      '01',
      '0',
      inv.nomor,
      Number(m),
      Number(y),
      tglSlash,
      inv.npwpPihak || '00.000.000.0-000.000',
      inv.pihak,
      '-',
      Math.round(inv.subtotal),
      Math.round(inv.ppnNominal),
      0,
      inv.ket,
    ]);
    rows.push([
      'OF',
      'JASA',
      inv.ket,
      Math.round(inv.subtotal),
      1,
      Math.round(inv.subtotal),
      0,
      Math.round(inv.subtotal),
      Math.round(inv.ppnNominal),
      0,
      0,
      '',
      '',
      '',
    ]);
  });

  return rows;
}
