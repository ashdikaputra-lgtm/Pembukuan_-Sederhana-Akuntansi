export type AccountType =
  | 'aset'
  | 'kewajiban'
  | 'modal'
  | 'prive'
  | 'pendapatan'
  | 'beban';

export interface Account {
  k: string;
  n: string;
  t: AccountType;
  contra?: boolean;
}

export interface JournalLine {
  a: string;
  d: number;
  k: number;
}

export interface JournalEntry {
  id: string;
  tgl: string;
  ket: string;
  baris: JournalLine[];
  struk?: string;
  sumber?: string;
  createdBy?: string;
}

export interface StoreState {
  entries: JournalEntry[];
  contoh: boolean;
}

export type PeriodMode = 'bulan' | 'kuartal' | 'tahun';

export interface PeriodFilter {
  mode: PeriodMode;
  y: number;
  m: number;
  q: number;
}

export interface PeriodRange {
  a: string;
  b: string;
  pa: string;
  pb: string;
  label: string;
  plabel: string;
}

export type ViewId =
  | 'dasbor'
  | 'jurnal'
  | 'faktur'
  | 'kas-bank'
  | 'aset-gaji'
  | 'pajak'
  | 'buku-besar'
  | 'neraca-saldo'
  | 'laba-rugi'
  | 'neraca'
  | 'penutupan'
  | 'tim'
  | 'pengaturan';

export const AKUN: Account[] = [
  { k: '1-101', n: 'Kas', t: 'aset' },
  { k: '1-102', n: 'Piutang Usaha', t: 'aset' },
  { k: '1-103', n: 'Perlengkapan', t: 'aset' },
  { k: '1-104', n: 'PPN Masukan', t: 'aset' },
  { k: '1-201', n: 'Peralatan', t: 'aset' },
  { k: '1-202', n: 'Kendaraan dan Mesin', t: 'aset' },
  { k: '1-209', n: 'Akumulasi Penyusutan', t: 'aset', contra: true },
  { k: '2-101', n: 'Utang Usaha', t: 'kewajiban' },
  { k: '2-102', n: 'Utang PPN (Keluaran)', t: 'kewajiban' },
  { k: '2-103', n: 'Utang PPh', t: 'kewajiban' },
  { k: '3-101', n: 'Modal Pemilik', t: 'modal' },
  { k: '3-102', n: 'Prive', t: 'prive' },
  { k: '4-101', n: 'Pendapatan Jasa', t: 'pendapatan' },
  { k: '5-101', n: 'Beban Gaji', t: 'beban' },
  { k: '5-102', n: 'Beban Sewa', t: 'beban' },
  { k: '5-103', n: 'Beban Listrik dan Air', t: 'beban' },
  { k: '5-104', n: 'Beban Penyusutan', t: 'beban' },
  { k: '5-105', n: 'Beban Pajak', t: 'beban' },
];

export const NAMA_AKUN: Record<string, string> = Object.fromEntries(
  AKUN.map((a) => [a.k, a.n])
);

export function mergeAccounts(customAccounts?: Account[]): Account[] {
  if (!customAccounts || !customAccounts.length) return AKUN;
  const seen = new Set(AKUN.map((a) => a.k));
  const extras = customAccounts.filter(
    (a) => a && a.k && a.n && !seen.has(a.k)
  );
  return [...AKUN, ...extras].sort((a, b) => a.k.localeCompare(b.k));
}

export function buildAccountNameMap(accounts: Account[]): Record<string, string> {
  return Object.fromEntries(accounts.map((a) => [a.k, a.n]));
}

export const BLN = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

export const BULAN = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

export const STORAGE_KEY = 'pembukuan-v2';
export const LEGACY_KEY = 'pembukuan-sederhana-v1';

const SAMPEL: [string, string, string, string, number][] = [
  ['2026-07-01', 'Setoran modal awal pemilik', '1-101', '3-101', 50000000],
  ['2026-07-02', 'Beli peralatan kantor tunai', '1-201', '1-101', 8000000],
  ['2026-07-05', 'Pendapatan jasa diterima tunai', '1-101', '4-101', 9000000],
  ['2026-07-10', 'Bayar sewa kantor', '5-102', '1-101', 3000000],
  ['2026-07-15', 'Bayar listrik dan air', '5-103', '1-101', 900000],
  ['2026-07-25', 'Bayar gaji karyawan', '5-101', '1-101', 4500000],
  ['2026-07-28', 'Pendapatan jasa, belum dibayar', '1-102', '4-101', 5000000],
  ['2026-08-03', 'Terima pelunasan piutang', '1-101', '1-102', 5000000],
  ['2026-08-08', 'Pendapatan jasa diterima tunai', '1-101', '4-101', 11000000],
  ['2026-08-12', 'Beli perlengkapan secara kredit', '1-103', '2-101', 1500000],
  ['2026-08-20', 'Bayar gaji karyawan', '5-101', '1-101', 4500000],
  ['2026-08-22', 'Bayar sewa kantor', '5-102', '1-101', 3000000],
  ['2026-08-29', 'Bayar listrik dan air', '5-103', '1-101', 1100000],
  ['2026-09-02', 'Pendapatan jasa diterima tunai', '1-101', '4-101', 13500000],
  ['2026-09-10', 'Pendapatan jasa, belum dibayar', '1-102', '4-101', 7000000],
  ['2026-09-14', 'Bayar utang perlengkapan', '2-101', '1-101', 1500000],
  ['2026-09-20', 'Bayar gaji karyawan', '5-101', '1-101', 4500000],
  ['2026-09-25', 'Bayar sewa kantor', '5-102', '1-101', 3000000],
  ['2026-09-30', 'Pemilik mengambil kas pribadi', '3-102', '1-101', 2000000],
  ['2026-10-04', 'Terima pelunasan piutang', '1-101', '1-102', 7000000],
  ['2026-10-09', 'Pendapatan jasa diterima tunai', '1-101', '4-101', 10000000],
  ['2026-10-18', 'Bayar gaji karyawan', '5-101', '1-101', 4500000],
  ['2026-10-22', 'Bayar sewa kantor', '5-102', '1-101', 3000000],
  ['2026-10-28', 'Bayar listrik dan air', '5-103', '1-101', 950000],
  ['2026-11-03', 'Pendapatan jasa diterima tunai', '1-101', '4-101', 14000000],
  ['2026-11-11', 'Pendapatan jasa, belum dibayar', '1-102', '4-101', 8500000],
  ['2026-11-19', 'Bayar gaji karyawan', '5-101', '1-101', 4500000],
  ['2026-11-24', 'Bayar sewa kantor', '5-102', '1-101', 3000000],
  ['2026-11-27', 'Bayar utang perlengkapan', '2-101', '1-101', 1000000],
  ['2026-11-29', 'Bayar listrik dan air', '5-103', '1-101', 1000000],
  ['2026-12-03', 'Beli perlengkapan secara kredit', '1-103', '2-101', 1500000],
  ['2026-12-05', 'Pendapatan jasa diterima tunai', '1-101', '4-101', 12000000],
  ['2026-12-07', 'Pendapatan jasa, belum dibayar', '1-102', '4-101', 6500000],
  ['2026-12-08', 'Bayar sewa kantor', '5-102', '1-101', 3000000],
  ['2026-12-10', 'Bayar gaji karyawan', '5-101', '1-101', 4500000],
  ['2026-12-12', 'Bayar sebagian utang usaha', '2-101', '1-101', 1000000],
];

export function contohData(): JournalEntry[] {
  return SAMPEL.map((r, i) => ({
    id: 'c' + i,
    tgl: r[0],
    ket: r[1],
    baris: [
      { a: r[2], d: r[4], k: 0 },
      { a: r[3], d: 0, k: r[4] },
    ],
  }));
}

export function loadStore(): StoreState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.entries)) {
        return { entries: parsed.entries, contoh: Boolean(parsed.contoh) };
      }
    }
  } catch {
    // Abaikan error parsing
  }
  try {
    const legacy = localStorage.getItem(LEGACY_KEY);
    if (legacy) {
      const parsed = JSON.parse(legacy);
      if (parsed && Array.isArray(parsed.entries)) {
        return { entries: parsed.entries, contoh: false };
      }
    }
  } catch {
    // Abaikan error parsing
  }
  return { entries: contohData(), contoh: true };
}

export function saveStore(state: StoreState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Abaikan kuota penuh
  }
}

export const num = (n: number): string => Math.round(n).toLocaleString('id-ID');

export const rp = (n: number): string =>
  (n < 0 ? '-' : '') + 'Rp ' + num(Math.abs(n));

export const kr = (n: number): string => {
  const a = Math.abs(n);
  const s = n < 0 ? '-' : '';
  if (a >= 1e9) return s + (a / 1e9).toFixed(1).replace('.', ',') + ' M';
  if (a >= 1e6) return s + (a / 1e6).toFixed(1).replace('.', ',') + ' jt';
  if (a >= 1e3) return s + Math.round(a / 1e3) + ' rb';
  return s + Math.round(a);
};

export const pad2 = (n: number): string => String(n).padStart(2, '0');
export const iso = (y: number, m: number, d: number): string =>
  `${y}-${pad2(m)}-${pad2(d)}`;
export const lastDay = (y: number, m: number): number =>
  new Date(y, m, 0).getDate();

export const formatTgl = (s: string): string => {
  const p = s.split('-');
  if (p.length !== 3) return s;
  return `${Number(p[2])} ${BLN[Number(p[1]) - 1] || p[1]} ${p[0]}`;
};

export const formatBulanTahun = (ym: string): string => {
  const [y, m] = ym.split('-');
  const idx = Number(m) - 1;
  return `${BULAN[idx] || m} ${y}`;
};

export const todayIso = (): string =>
  new Date(Date.now() - new Date().getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);

export const isDebitNormal = (t: AccountType, contra?: boolean): boolean => {
  const base = t === 'aset' || t === 'prive' || t === 'beban';
  return contra ? !base : base;
};

export type LedgerMap = Record<string, { d: number; k: number }>;

export const saldoAkun = (a: Account, m: LedgerMap): number => {
  const row = m[a.k] || { d: 0, k: 0 };
  // Untuk laporan Neraca, akun kontra-aset (mis. Akumulasi Penyusutan) bernilai negatif agar mengurangi Total Aset
  const baseDebit = a.t === 'aset' || a.t === 'prive' || a.t === 'beban';
  return baseDebit ? row.d - row.k : row.k - row.d;
};

export function getPeriodeRange(F: PeriodFilter): PeriodRange {
  const { y, m, q, mode } = F;
  if (mode === 'bulan') {
    const a = iso(y, m, 1);
    const b = iso(y, m, lastDay(y, m));
    const py = m === 1 ? y - 1 : y;
    const pm = m === 1 ? 12 : m - 1;
    const pa = iso(py, pm, 1);
    const pb = iso(py, pm, lastDay(py, pm));
    return {
      a,
      b,
      pa,
      pb,
      label: `${BULAN[m - 1]} ${y}`,
      plabel: 'bulan sebelumnya',
    };
  }
  if (mode === 'kuartal') {
    const s = (q - 1) * 3 + 1;
    const e = s + 2;
    const a = iso(y, s, 1);
    const b = iso(y, e, lastDay(y, e));
    const pq = q === 1 ? 4 : q - 1;
    const py = q === 1 ? y - 1 : y;
    const ps = (pq - 1) * 3 + 1;
    const pe = ps + 2;
    const pa = iso(py, ps, 1);
    const pb = iso(py, pe, lastDay(py, pe));
    return {
      a,
      b,
      pa,
      pb,
      label: `Kuartal ${q} ${y}`,
      plabel: 'kuartal sebelumnya',
    };
  }
  return {
    a: iso(y, 1, 1),
    b: iso(y, 12, 31),
    pa: iso(y - 1, 1, 1),
    pb: iso(y - 1, 12, 31),
    label: `Tahun ${y}`,
    plabel: 'tahun sebelumnya',
  };
}

export function hitungSaldo(
  entries: JournalEntry[],
  fn: (tgl: string) => boolean,
  accounts: Account[] = AKUN
): LedgerMap {
  const m: LedgerMap = {};
  accounts.forEach((x) => {
    m[x.k] = { d: 0, k: 0 };
  });
  entries.forEach((e) => {
    if (!fn(e.tgl)) return;
    e.baris.forEach((r) => {
      if (!m[r.a]) {
        m[r.a] = { d: 0, k: 0 };
      }
      m[r.a].d += r.d || 0;
      m[r.a].k += r.k || 0;
    });
  });
  return m;
}

export const rentang = (
  entries: JournalEntry[],
  a: string,
  b: string,
  accounts: Account[] = AKUN
) => hitungSaldo(entries, (t) => t >= a && t <= b, accounts);

export const kumulatif = (
  entries: JournalEntry[],
  b: string,
  accounts: Account[] = AKUN
) => hitungSaldo(entries, (t) => t <= b, accounts);

export const sebelum = (
  entries: JournalEntry[],
  a: string,
  accounts: Account[] = AKUN
) => hitungSaldo(entries, (t) => t < a, accounts);

export function sumTipe(
  t: AccountType,
  m: LedgerMap,
  accounts: Account[] = AKUN
): number {
  return accounts
    .filter((x) => x.t === t)
    .reduce((s, x) => s + saldoAkun(x, m), 0);
}

export function hitungLaporan(m: LedgerMap, accounts: Account[] = AKUN) {
  const aset = sumTipe('aset', m, accounts);
  const kew = sumTipe('kewajiban', m, accounts);
  const modal = sumTipe('modal', m, accounts);
  const pend = sumTipe('pendapatan', m, accounts);
  const beban = sumTipe('beban', m, accounts);
  const prive = sumTipe('prive', m, accounts);
  const laba = pend - beban;
  return {
    m,
    aset,
    kew,
    modal,
    pend,
    beban,
    prive,
    laba,
    ekuitas: modal + laba - prive,
  };
}

export function hitungArus(m: LedgerMap, accounts: Account[] = AKUN) {
  const pend = sumTipe('pendapatan', m, accounts);
  const beban = sumTipe('beban', m, accounts);
  const kas = m['1-101'] || { d: 0, k: 0 };
  return {
    pend,
    beban,
    laba: pend - beban,
    masuk: kas.d,
    keluar: kas.k,
    net: kas.d - kas.k,
  };
}

export function copyTsvToClipboard(rows: (string | number)[][]): Promise<void> {
  const tsv = rows
    .map((r) =>
      r.map((c) => String(c).replace(/[\t\r\n]/g, ' ')).join('\t')
    )
    .join('\n');
  if (!navigator.clipboard || typeof navigator.clipboard.writeText !== 'function') {
    return Promise.reject(new Error('Clipboard API tidak tersedia'));
  }
  return navigator.clipboard.writeText(tsv);
}

export function isPeriodClosed(tgl: string, closedMonths: string[]): boolean {
  if (!tgl || tgl.length < 7) return false;
  return closedMonths.includes(tgl.slice(0, 7));
}
