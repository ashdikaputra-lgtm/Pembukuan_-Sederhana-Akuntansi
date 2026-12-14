import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Building2,
  CalendarPlus,
  FileSpreadsheet,
  Landmark,
  LayoutGrid,
  Lock,
  LogOut,
  Moon,
  Receipt,
  Scale,
  Settings,
  ShieldCheck,
  Sun,
  TableProperties,
  TrendingUp,
  UserCheck,
  Wallet,
} from 'lucide-react';
import {
  Account,
  BULAN,
  JournalEntry,
  PeriodFilter,
  PeriodMode,
  StoreState,
  ViewId,
  contohData,
  formatBulanTahun,
  getPeriodeRange,
  loadStore,
  mergeAccounts,
  pad2,
  rp,
  saveStore,
  todayIso,
} from './lib/accounting';
import {
  BankMutation,
  BusinessProfile,
  DEFAULT_BUSINESS_PROFILE,
  DEFAULT_TAX_CONFIG,
  Employee,
  FixedAsset,
  Invoice,
  OperationsState,
  PayrollRun,
  PeriodClosingRecord,
  TaxConfig,
  createSampleOperations,
  emptyOperations,
  getNextYm,
  loadOperations,
  saveOperations,
} from './lib/operations';
import {
  AuditCategory,
  AuditLogEntry,
  ROLE_LABELS,
  TeamMember,
  TeamRole,
  createAuditEntry,
  hasPermission,
  loadActiveUserId,
  loadAuditLogs,
  loadTeam,
  saveActiveUserId,
  saveAuditLogs,
  saveTeam,
  verifyPin,
} from './lib/team';
import {
  ThemeMode,
  applyThemeToDocument,
  loadTheme,
  saveTheme,
} from './lib/theme';
import { DasborView } from './components/DasborView';
import { JurnalView } from './components/JurnalView';
import { FakturView } from './components/FakturView';
import { KasBankView } from './components/KasBankView';
import { AsetGajiView } from './components/AsetGajiView';
import { PajakView } from './components/PajakView';
import { PenutupanView } from './components/PenutupanView';
import { BackupPayload, PengaturanView } from './components/PengaturanView';
import {
  OfflineIndicator,
  PWAInstallButton,
} from './components/PWAInstallButton';
import { SplashScreen } from './components/SplashScreen';
import { TimView } from './components/TimView';
import {
  BukuBesarView,
  LabaRugiView,
  NeracaSaldoView,
  NeracaView,
} from './components/ReportsView';

const LOGO_URL =
  '/assets/aistudio/file_0000000007048211b5d3685796e854c1_349ab39f.png';

interface NavGroup {
  title: string;
  items: {
    id: ViewId;
    label: string;
    Icon: React.ComponentType<{ className?: string }>;
  }[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    title: 'Utama',
    items: [
      { id: 'dasbor', label: 'Dasbor', Icon: LayoutGrid },
      { id: 'jurnal', label: 'Jurnal', Icon: BookOpen },
    ],
  },
  {
    title: 'Transaksi & Kas',
    items: [
      { id: 'faktur', label: 'Faktur & Jatuh Tempo', Icon: Receipt },
      { id: 'kas-bank', label: 'Kas & Bank', Icon: Landmark },
    ],
  },
  {
    title: 'Operasional & Pajak',
    items: [
      { id: 'aset-gaji', label: 'Aset & Gaji', Icon: Building2 },
      { id: 'pajak', label: 'Pajak & e-Faktur', Icon: FileSpreadsheet },
    ],
  },
  {
    title: 'Laporan & Tutup Buku',
    items: [
      { id: 'buku-besar', label: 'Buku besar', Icon: TableProperties },
      { id: 'neraca-saldo', label: 'Neraca saldo', Icon: Scale },
      { id: 'laba-rugi', label: 'Laba rugi', Icon: TrendingUp },
      { id: 'neraca', label: 'Neraca', Icon: Wallet },
      { id: 'penutupan', label: 'Penutupan periode', Icon: Lock },
    ],
  },
  {
    title: 'Tim & Pengaturan',
    items: [
      { id: 'tim', label: 'Tim & Log', Icon: ShieldCheck },
      { id: 'pengaturan', label: 'Profil, Akun & Backup', Icon: Settings },
    ],
  },
];

const ALL_TABS = NAV_GROUPS.flatMap((g) => g.items);

function getInitialView(): ViewId {
  if (typeof window === 'undefined') return 'dasbor';
  const h = window.location.hash.replace('#', '') as ViewId;
  return ALL_TABS.some((t) => t.id === h) ? h : 'dasbor';
}

export default function App() {
  const [store, setStore] = useState<StoreState>(() => loadStore());
  const [ops, setOps] = useState<OperationsState>(() =>
    loadOperations(loadStore().contoh)
  );
  const [team, setTeam] = useState<TeamMember[]>(() => loadTeam());
  const [activeUserId, setActiveUserId] = useState<string | null>(() =>
    loadActiveUserId(loadTeam())
  );
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>(() =>
    loadAuditLogs()
  );
  const [theme, setTheme] = useState<ThemeMode>(() => loadTheme());
  const [view, setView] = useState<ViewId>(getInitialView);
  const [logoError, setLogoError] = useState(false);
  const [showSplash, setShowSplash] = useState(true);
  const handleFinishSplash = useCallback(() => setShowSplash(false), []);

  // State login layar / modal ganti akun
  const [selectedLoginId, setSelectedLoginId] = useState<string>(
    () => team.find((m) => m.aktif)?.id || ''
  );
  const [loginPin, setLoginPin] = useState('');
  const [loginError, setLoginError] = useState('');
  const [switchingMember, setSwitchingMember] = useState<TeamMember | null>(
    null
  );

  const t0 = useMemo(() => todayIso(), []);
  const [filter, setFilter] = useState<PeriodFilter>(() => {
    const initialYm = ops.activePeriodYm || t0.slice(0, 7);
    const [yy, mm] = initialYm.split('-').map(Number);
    const y = yy || Number(t0.slice(0, 4));
    const m = mm || Number(t0.slice(5, 7));
    return {
      mode: 'bulan',
      y,
      m,
      q: Math.ceil(m / 3),
    };
  });

  const [armedAction, setArmedAction] = useState<'contoh' | 'kosong' | null>(
    null
  );

  useEffect(() => {
    saveStore(store);
  }, [store]);

  useEffect(() => {
    saveOperations(ops);
  }, [ops]);

  useEffect(() => {
    saveTeam(team);
  }, [team]);

  useEffect(() => {
    saveActiveUserId(activeUserId);
  }, [activeUserId]);

  useEffect(() => {
    saveAuditLogs(auditLogs);
  }, [auditLogs]);

  useEffect(() => {
    saveTheme(theme);
    applyThemeToDocument(theme);
  }, [theme]);

  const toggleTheme = () =>
    setTheme((prev) => (prev === 'gelap' ? 'terang' : 'gelap'));

  useEffect(() => {
    const onHashChange = () => setView(getInitialView());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    if (!armedAction) return;
    const timer = window.setTimeout(() => setArmedAction(null), 3500);
    return () => window.clearTimeout(timer);
  }, [armedAction]);

  const currentUser = useMemo(
    () => team.find((m) => m.id === activeUserId && m.aktif) || null,
    [team, activeUserId]
  );

  const periode = useMemo(() => getPeriodeRange(filter), [filter]);
  const allAccounts = useMemo(
    () => mergeAccounts(ops.customAccounts),
    [ops.customAccounts]
  );
  const closedMonths = useMemo(
    () => ops.closedPeriods.map((c) => c.ym),
    [ops.closedPeriods]
  );

  const activeYm = `${filter.y}-${pad2(filter.m)}`;
  const isActiveMonthClosed =
    filter.mode === 'bulan' && closedMonths.includes(activeYm);
  const nextActiveYm = getNextYm(activeYm);

  const yearOptions = useMemo(() => {
    const ys = [
      ...store.entries.map((e) => Number(e.tgl.slice(0, 4))),
      ...ops.closedPeriods.map((c) => Number(c.ym.slice(0, 4))),
      ...ops.openedPeriods.map((ym) => Number(ym.slice(0, 4))),
    ].filter((n) => Number.isFinite(n) && n > 1900);
    const lo = Math.min(2025, filter.y, ...ys);
    const hi = Math.max(2026, filter.y, ...ys);
    const list: number[] = [];
    for (let y = lo; y <= hi; y++) list.push(y);
    return list;
  }, [store.entries, ops.closedPeriods, ops.openedPeriods, filter.y]);

  function appendLog(
    kategori: AuditCategory,
    aksi: string,
    detail: string,
    actor?: TeamMember
  ) {
    const who = actor || currentUser;
    if (!who) return;
    setAuditLogs((prev) => [
      createAuditEntry(who, kategori, aksi, detail),
      ...prev,
    ]);
  }

  function selectView(id: ViewId) {
    setView(id);
    if (window.location.hash !== `#${id}`) {
      window.location.hash = id;
    }
  }

  async function handleLoginSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoginError('');
    const target =
      switchingMember || team.find((m) => m.id === selectedLoginId && m.aktif);
    if (!target) {
      setLoginError('Pilih akun pengguna yang aktif.');
      return;
    }
    const ok = await verifyPin(loginPin.trim(), target);
    if (!ok) {
      setLoginError('PIN tidak cocok. Coba lagi.');
      return;
    }
    setActiveUserId(target.id);
    setLoginPin('');
    setSwitchingMember(null);
    appendLog(
      'Tim',
      'Masuk',
      `Masuk ke sistem sebagai ${target.nama} (${ROLE_LABELS[target.peran]})`,
      target
    );
  }

  function handleLogout() {
    if (currentUser) {
      appendLog('Tim', 'Keluar', `${currentUser.nama} keluar dari sesi`, currentUser);
    }
    setSelectedLoginId(currentUser?.id || team.find((m) => m.aktif)?.id || '');
    setLoginPin('');
    setLoginError('');
    setActiveUserId(null);
  }

  function handleRequestSwitchUser(member: TeamMember) {
    if (!member.pinHash) {
      setActiveUserId(member.id);
      appendLog(
        'Tim',
        'Ganti Akun',
        `Beralih ke ${member.nama} (${ROLE_LABELS[member.peran]})`,
        member
      );
      return;
    }
    setSwitchingMember(member);
    setLoginPin('');
    setLoginError('');
  }

  // Handler Jurnal
  function handleAddEntry(entry: JournalEntry) {
    const enriched: JournalEntry = {
      ...entry,
      createdBy: currentUser?.nama,
    };
    setStore((prev) => ({
      ...prev,
      entries: [...prev.entries, enriched],
    }));
    const tot = entry.baris.reduce((s, b) => s + b.d, 0);
    appendLog('Jurnal', 'Tambah Jurnal', `${entry.ket} (${rp(tot)})`);
  }

  function handleDeleteEntry(id: string) {
    const target = store.entries.find((e) => e.id === id);
    setStore((prev) => ({
      ...prev,
      entries: prev.entries.filter((e) => e.id !== id),
    }));
    appendLog(
      'Jurnal',
      'Hapus Jurnal',
      target ? `${target.ket} (${target.tgl})` : id
    );
  }

  // Handler Faktur
  function handleCreateInvoice(invoice: Invoice, journal: JournalEntry) {
    const invWithUser = { ...invoice, createdBy: currentUser?.nama };
    const jWithUser = { ...journal, createdBy: currentUser?.nama };
    setOps((prev) => ({
      ...prev,
      invoices: [...prev.invoices, invWithUser],
    }));
    setStore((prev) => ({
      ...prev,
      entries: [...prev.entries, jWithUser],
    }));
    appendLog(
      'Faktur',
      `Buat Faktur ${invoice.jenis === 'penjualan' ? 'Penjualan' : 'Pembelian'}`,
      `${invoice.nomor} · ${invoice.pihak} (${rp(invoice.total)})`
    );
  }

  function handleRecordPayment(
    invoiceId: string,
    amount: number,
    tgl: string,
    journal: JournalEntry
  ) {
    const target = ops.invoices.find((i) => i.id === invoiceId);
    setOps((prev) => ({
      ...prev,
      invoices: prev.invoices.map((i) =>
        i.id === invoiceId
          ? { ...i, terbayar: Math.min(i.total, i.terbayar + amount) }
          : i
      ),
    }));
    setStore((prev) => ({
      ...prev,
      entries: [...prev.entries, { ...journal, createdBy: currentUser?.nama }],
    }));
    appendLog(
      'Faktur',
      'Catat Pembayaran',
      `${target?.nomor || invoiceId} sebesar ${rp(amount)} (${tgl})`
    );
  }

  // Handler Kas & Bank
  function handleImportMutations(items: BankMutation[]) {
    setOps((prev) => ({
      ...prev,
      bankMutations: [...prev.bankMutations, ...items],
    }));
    appendLog(
      'Kas & Bank',
      'Impor Mutasi Rekening',
      `${items.length} baris mutasi diimpor`
    );
  }

  function handleMatchMutation(mutationId: string, journalId?: string) {
    const mut = ops.bankMutations.find((m) => m.id === mutationId);
    setOps((prev) => ({
      ...prev,
      bankMutations: prev.bankMutations.map((m) =>
        m.id === mutationId ? { ...m, matchedJournalId: journalId } : m
      ),
    }));
    appendLog(
      'Kas & Bank',
      journalId ? 'Rekonsiliasi Cocok' : 'Lepas Rekonsiliasi',
      mut ? `${mut.ket} (${rp(mut.nominal)})` : mutationId
    );
  }

  function handleCreateJournalFromMutation(
    mutationId: string,
    journal: JournalEntry
  ) {
    setStore((prev) => ({
      ...prev,
      entries: [...prev.entries, { ...journal, createdBy: currentUser?.nama }],
    }));
    setOps((prev) => ({
      ...prev,
      bankMutations: prev.bankMutations.map((m) =>
        m.id === mutationId ? { ...m, matchedJournalId: journal.id } : m
      ),
    }));
    appendLog(
      'Kas & Bank',
      'Buat Jurnal dari Mutasi',
      journal.ket
    );
  }

  // Handler Pajak
  function handleSaveTaxConfig(cfg: TaxConfig) {
    setOps((prev) => ({ ...prev, taxConfig: cfg }));
    appendLog(
      'Pajak',
      'Ubah Pengaturan Pajak',
      `PPN ${cfg.ppnTarif}%, PPh Final ${cfg.pphFinalTarif}%, PKP: ${cfg.namaPkp}`
    );
  }

  // Handler Aset & Gaji
  function handleAddAsset(asset: FixedAsset, purchaseJournal?: JournalEntry) {
    setOps((prev) => ({ ...prev, assets: [...prev.assets, asset] }));
    if (purchaseJournal) {
      setStore((prev) => ({
        ...prev,
        entries: [
          ...prev.entries,
          { ...purchaseJournal, createdBy: currentUser?.nama },
        ],
      }));
    }
    appendLog(
      'Aset',
      'Tambah Aset Tetap',
      `${asset.nama} (${rp(asset.hargaPerolehan)})`
    );
  }

  function handlePostDepreciation(
    assetId: string,
    ym: string,
    journal: JournalEntry
  ) {
    setOps((prev) => ({
      ...prev,
      assets: prev.assets.map((a) =>
        a.id === assetId
          ? { ...a, postedMonths: [...a.postedMonths, ym] }
          : a
      ),
    }));
    setStore((prev) => ({
      ...prev,
      entries: [...prev.entries, { ...journal, createdBy: currentUser?.nama }],
    }));
    appendLog('Aset', 'Catat Penyusutan', journal.ket);
  }

  function handleAddEmployee(emp: Employee) {
    setOps((prev) => ({ ...prev, employees: [...prev.employees, emp] }));
    appendLog('Gaji', 'Tambah Karyawan', `${emp.nama} (${emp.jabatan})`);
  }

  function handleToggleEmployee(id: string) {
    const emp = ops.employees.find((e) => e.id === id);
    setOps((prev) => ({
      ...prev,
      employees: prev.employees.map((e) =>
        e.id === id ? { ...e, aktif: !e.aktif } : e
      ),
    }));
    if (emp) {
      appendLog(
        'Gaji',
        emp.aktif ? 'Nonaktifkan Karyawan' : 'Aktifkan Karyawan',
        emp.nama
      );
    }
  }

  function handleRunPayroll(run: PayrollRun, journal: JournalEntry) {
    setOps((prev) => ({ ...prev, payrollRuns: [...prev.payrollRuns, run] }));
    setStore((prev) => ({
      ...prev,
      entries: [...prev.entries, { ...journal, createdBy: currentUser?.nama }],
    }));
    appendLog(
      'Gaji',
      'Proses Penggajian',
      `${formatBulanTahun(run.ym)} · ${run.jumlahKaryawan} karyawan (${rp(
        run.totalKotor
      )})`
    );
  }

  // Handler Penutupan Periode & Pembuatan Periode Selanjutnya
  function handleActivateNextPeriod(fromYm: string) {
    const nextYm = getNextYm(fromYm);
    const [nextY, nextM] = nextYm.split('-').map(Number);
    setOps((prev) => ({
      ...prev,
      openedPeriods: prev.openedPeriods.includes(nextYm)
        ? prev.openedPeriods
        : [...prev.openedPeriods, nextYm],
      activePeriodYm: nextYm,
    }));
    setFilter({
      mode: 'bulan',
      y: nextY,
      m: nextM,
      q: Math.ceil(nextM / 3),
    });
    appendLog(
      'Periode',
      'Buat Periode Baru',
      `Periode ${formatBulanTahun(nextYm)} dibuat dan diaktifkan setelah ${formatBulanTahun(fromYm)}`
    );
  }

  function handleClosePeriod(
    record: PeriodClosingRecord,
    createNext = false
  ) {
    const completed: PeriodClosingRecord = {
      ...record,
      closedBy: currentUser?.nama || 'Tim',
    };
    const nextYm = createNext ? getNextYm(record.ym) : undefined;
    setOps((prev) => ({
      ...prev,
      closedPeriods: [
        ...prev.closedPeriods.filter((c) => c.ym !== record.ym),
        completed,
      ],
      openedPeriods:
        nextYm && !prev.openedPeriods.includes(nextYm)
          ? [...prev.openedPeriods, nextYm]
          : prev.openedPeriods,
      activePeriodYm: nextYm || prev.activePeriodYm,
    }));
    appendLog(
      'Periode',
      'Tutup Periode',
      `${formatBulanTahun(record.ym)} dikunci (Laba: ${rp(record.labaBersih)})`
    );
    if (nextYm) {
      const [nextY, nextM] = nextYm.split('-').map(Number);
      setFilter({
        mode: 'bulan',
        y: nextY,
        m: nextM,
        q: Math.ceil(nextM / 3),
      });
      appendLog(
        'Periode',
        'Buat Periode Baru',
        `Periode ${formatBulanTahun(nextYm)} dibuat dan diaktifkan`
      );
    }
  }

  function handleReopenPeriod(ym: string) {
    setOps((prev) => ({
      ...prev,
      closedPeriods: prev.closedPeriods.filter((c) => c.ym !== ym),
    }));
    appendLog('Periode', 'Buka Kembali Periode', formatBulanTahun(ym));
  }

  // Handler Tim
  function handleAddMember(member: TeamMember) {
    setTeam((prev) => [...prev, member]);
    appendLog(
      'Tim',
      'Tambah Anggota Tim',
      `${member.nama} (${ROLE_LABELS[member.peran]})`
    );
  }

  function handleUpdateMemberRole(id: string, role: TeamRole) {
    const target = team.find((m) => m.id === id);
    setTeam((prev) =>
      prev.map((m) => (m.id === id ? { ...m, peran: role } : m))
    );
    if (target) {
      appendLog(
        'Tim',
        'Ubah Peran',
        `${target.nama} -> ${ROLE_LABELS[role]}`
      );
    }
  }

  function handleSetMemberPin(id: string, pinHash?: string, pinSalt?: string) {
    const target = team.find((m) => m.id === id);
    setTeam((prev) =>
      prev.map((m) => (m.id === id ? { ...m, pinHash, pinSalt } : m))
    );
    if (target) {
      appendLog(
        'Tim',
        pinHash ? 'Atur PIN Akun' : 'Hapus PIN Akun',
        target.nama
      );
    }
  }

  function handleToggleMemberActive(id: string) {
    const target = team.find((m) => m.id === id);
    setTeam((prev) =>
      prev.map((m) => (m.id === id ? { ...m, aktif: !m.aktif } : m))
    );
    if (target) {
      appendLog(
        'Tim',
        target.aktif ? 'Nonaktifkan Akun' : 'Aktifkan Akun',
        target.nama
      );
    }
  }

  function handleSaveProfile(
    profile: BusinessProfile,
    taxPatch: Partial<TaxConfig>
  ) {
    setLogoError(false);
    setOps((prev) => ({
      ...prev,
      businessProfile: profile,
      taxConfig: { ...prev.taxConfig, ...taxPatch },
    }));
    appendLog(
      'Pengaturan',
      'Simpan Profil Usaha',
      taxPatch.namaPkp || ops.taxConfig.namaPkp
    );
  }

  function handleAddCustomAccount(account: Account) {
    setOps((prev) => ({
      ...prev,
      customAccounts: [...(prev.customAccounts || []), account],
    }));
    appendLog(
      'Pengaturan',
      'Tambah Akun Kustom',
      `${account.k} ${account.n} (${account.t})`
    );
  }

  function handleDeleteCustomAccount(code: string) {
    const target = (ops.customAccounts || []).find((a) => a.k === code);
    setOps((prev) => ({
      ...prev,
      customAccounts: (prev.customAccounts || []).filter((a) => a.k !== code),
    }));
    appendLog(
      'Pengaturan',
      'Hapus Akun Kustom',
      target ? `${target.k} ${target.n}` : code
    );
  }

  function handleRestoreBackup(payload: BackupPayload) {
    const nextStore: StoreState = {
      entries: Array.isArray(payload.store?.entries) ? payload.store.entries : [],
      contoh: Boolean(payload.store?.contoh),
    };
    const rawOps = payload.ops;
    const nextOps: OperationsState = {
      closedPeriods: Array.isArray(rawOps?.closedPeriods)
        ? rawOps.closedPeriods
        : [],
      openedPeriods: Array.isArray(rawOps?.openedPeriods)
        ? rawOps.openedPeriods
        : [],
      activePeriodYm: rawOps?.activePeriodYm,
      customAccounts: Array.isArray(rawOps?.customAccounts)
        ? rawOps.customAccounts
        : [],
      businessProfile: {
        ...DEFAULT_BUSINESS_PROFILE,
        ...(rawOps?.businessProfile || {}),
      },
      invoices: Array.isArray(rawOps?.invoices) ? rawOps.invoices : [],
      bankMutations: Array.isArray(rawOps?.bankMutations)
        ? rawOps.bankMutations
        : [],
      taxConfig: { ...DEFAULT_TAX_CONFIG, ...(rawOps?.taxConfig || {}) },
      assets: Array.isArray(rawOps?.assets) ? rawOps.assets : [],
      employees: Array.isArray(rawOps?.employees) ? rawOps.employees : [],
      payrollRuns: Array.isArray(rawOps?.payrollRuns) ? rawOps.payrollRuns : [],
    };
    const nextTeam: TeamMember[] =
      Array.isArray(payload.team) && payload.team.length > 0
        ? payload.team
        : team;
    const nextLogs: AuditLogEntry[] = Array.isArray(payload.auditLogs)
      ? payload.auditLogs
      : [];

    setLogoError(false);
    setStore(nextStore);
    setOps(nextOps);
    setTeam(nextTeam);

    const restoredCurrent =
      nextTeam.find((m) => m.id === activeUserId && m.aktif) ||
      nextTeam.find((m) => m.aktif) ||
      nextTeam[0];
    if (restoredCurrent) {
      setActiveUserId(restoredCurrent.id);
    }

    if (nextOps.activePeriodYm) {
      const [yy, mm] = nextOps.activePeriodYm.split('-').map(Number);
      if (yy && mm) {
        setFilter({
          mode: 'bulan',
          y: yy,
          m: mm,
          q: Math.ceil(mm / 3),
        });
      }
    }

    const logActor = restoredCurrent || currentUser;
    if (logActor) {
      setAuditLogs([
        createAuditEntry(
          logActor,
          'Pengaturan',
          'Restore Data Backup',
          `Memulihkan ${nextStore.entries.length} jurnal, ${nextOps.invoices.length} faktur, dan ${nextOps.customAccounts.length} akun kustom`
        ),
        ...nextLogs,
      ]);
    } else {
      setAuditLogs(nextLogs);
    }
  }

  function handleLoadSample() {
    if (store.entries.length && !store.contoh) {
      if (armedAction !== 'contoh') {
        setArmedAction('contoh');
        return;
      }
    }
    setArmedAction(null);
    setLogoError(false);
    setStore({ entries: contohData(), contoh: true });
    setOps(createSampleOperations());
    appendLog('Tim', 'Muat Data Contoh', 'Memuat ulang data usaha jasa contoh');
  }

  function handleClearData() {
    if (armedAction !== 'kosong') {
      setArmedAction('kosong');
      return;
    }
    setArmedAction(null);
    setLogoError(false);
    setStore({ entries: [], contoh: false });
    setOps(emptyOperations());
    appendLog('Tim', 'Kosongkan Data', 'Seluruh transaksi dan faktur dikosongkan');
  }

  const isDark = theme === 'gelap';
  const activeLogoSrc = ops.businessProfile.customLogo || LOGO_URL;
  const displayCompanyName = ops.taxConfig.namaPkp || 'Pembukuan Sederhana';
  const displayTagline =
    ops.businessProfile.tagline ||
    'Catat jurnal, faktur, kas bank, pajak, aset, dan pantau posisi keuangan.';

  // Layar Login jika belum ada sesi aktif
  if (!currentUser) {
    const selectedTarget = team.find(
      (m) => m.id === selectedLoginId && m.aktif
    );
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-[var(--bg)]">
        {showSplash && (
          <SplashScreen
            logoSrc={activeLogoSrc}
            companyName={displayCompanyName}
            tagline={displayTagline}
            durationMs={2500}
            onFinish={handleFinishSplash}
          />
        )}
        <div className="w-full max-w-md rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-6 shadow-sm">
          <div className="flex items-start justify-between gap-3 mb-5">
            <div className="flex items-center gap-3 min-w-0">
            <div className="w-12 h-12 rounded-xl bg-white p-1 border-2 border-[var(--accent)] shrink-0 overflow-hidden">
              {!logoError ? (
                <img
                  src={ops.businessProfile.customLogo || LOGO_URL}
                  alt={`Logo ${ops.taxConfig.namaPkp || 'Pembukuan Sederhana'}`}
                  referrerPolicy="no-referrer"
                  onError={() => setLogoError(true)}
                  className="w-full h-full object-contain rounded-lg"
                />
              ) : (
                <div className="w-full h-full rounded-lg bg-[var(--brand)]" />
              )}
            </div>
            <div>
              <h1 className="font-head text-lg font-extrabold text-[var(--ink)] m-0">
                Masuk ke {ops.taxConfig.namaPkp || 'Pembukuan'}
              </h1>
              <p className="text-xs text-[var(--muted)] m-0">
                Pilih anggota tim dan masukkan PIN (jika aktif).
              </p>
            </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <PWAInstallButton variant="surface" />
              <button
                type="button"
                onClick={toggleTheme}
                aria-label={isDark ? 'Ganti ke mode terang' : 'Ganti ke mode gelap'}
                title={isDark ? 'Ganti ke mode terang' : 'Ganti ke mode gelap'}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[var(--line)] bg-[var(--soft)] text-xs font-semibold text-[var(--ink)] hover:border-[var(--brand)] shrink-0 cursor-pointer transition-colors"
              >
                {isDark ? (
                  <Sun className="w-3.5 h-3.5 text-[var(--brand)]" aria-hidden="true" />
                ) : (
                  <Moon className="w-3.5 h-3.5 text-[var(--brand)]" aria-hidden="true" />
                )}
                <span>{isDark ? 'Terang' : 'Gelap'}</span>
              </button>
            </div>
          </div>

          <form onSubmit={handleLoginSubmit} className="flex flex-col gap-3">
            <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
              Akun Pengguna
              <select
                value={selectedLoginId}
                onChange={(e) => {
                  setSelectedLoginId(e.target.value);
                  setLoginError('');
                }}
                className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--ink)]"
              >
                {team
                  .filter((m) => m.aktif)
                  .map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.nama} ({ROLE_LABELS[m.peran]})
                    </option>
                  ))}
              </select>
            </label>

            {selectedTarget?.pinHash && (
              <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
                PIN Keamanan
                <input
                  type="password"
                  inputMode="numeric"
                  placeholder="Masukkan PIN akun"
                  value={loginPin}
                  onChange={(e) => setLoginPin(e.target.value)}
                  className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--ink)]"
                  autoFocus
                />
              </label>
            )}

            {loginError && (
              <p className="text-xs font-semibold text-[var(--bad)] m-0">
                {loginError}
              </p>
            )}

            <button
              type="submit"
              className="mt-1 inline-flex items-center justify-center gap-2 rounded-lg bg-[var(--brand)] px-4 py-2.5 text-sm font-semibold text-[var(--brand-ink)] hover:bg-[var(--brand-hover)] cursor-pointer"
            >
              <UserCheck className="w-4 h-4" aria-hidden="true" />
              Masuk Sekarang
            </button>
          </form>
        </div>
        <OfflineIndicator />
      </div>
    );
  }

  const canCreateJournal = hasPermission(currentUser.peran, 'create_journal');
  const canDeleteJournal = hasPermission(currentUser.peran, 'delete_journal');
  const canManageInvoice = hasPermission(currentUser.peran, 'manage_invoice');
  const canManageBank = hasPermission(currentUser.peran, 'manage_bank');
  const canManageAssetPayroll = hasPermission(
    currentUser.peran,
    'manage_asset_payroll'
  );
  const canManageTax = hasPermission(currentUser.peran, 'manage_tax');
  const canClosePeriod = hasPermission(currentUser.peran, 'close_period');
  const canReopenPeriod = hasPermission(currentUser.peran, 'reopen_period');
  const canManageTeam = hasPermission(currentUser.peran, 'manage_team');
  const canManageSettings = hasPermission(
    currentUser.peran,
    'manage_settings'
  );
  const canResetData = hasPermission(currentUser.peran, 'reset_data');

  return (
    <div className="max-w-[1280px] mx-auto px-4 pt-4 pb-12">
      {showSplash && (
        <SplashScreen
          logoSrc={activeLogoSrc}
          companyName={displayCompanyName}
          tagline={displayTagline}
          durationMs={2500}
          onFinish={handleFinishSplash}
        />
      )}
      <header
        className="rounded-2xl p-4 sm:p-5 text-[var(--hero-ink)] flex flex-wrap items-center justify-between gap-4 border border-white/15"
        style={{
          background:
            'linear-gradient(135deg, var(--hero1) 0%, var(--hero2) 100%)',
        }}
      >
        <div className="flex items-center gap-3.5 min-w-0 flex-1">
          <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl bg-white p-1 shrink-0 overflow-hidden shadow-sm border-2 border-[var(--accent)] flex items-center justify-center">
            {!logoError ? (
              <img
                src={activeLogoSrc}
                alt={`Logo ${displayCompanyName}`}
                referrerPolicy="no-referrer"
                onError={() => setLogoError(true)}
                className="w-full h-full object-contain rounded-lg"
              />
            ) : (
              <svg
                className="w-full h-full"
                viewBox="0 0 48 48"
                aria-hidden="true"
              >
                <rect width="48" height="48" rx="10" fill="#FFC425" />
                <path
                  d="M10 16c5-2 9-2 14 1v19c-5-3-9-3-14-1z"
                  fill="#092C7A"
                />
                <path
                  d="M38 16c-5-2-9-2-14 1v19c5-3 9-3 14-1z"
                  fill="#0D5BF0"
                />
              </svg>
            )}
          </div>

          <div className="min-w-0">
            <h1 className="font-head text-xl sm:text-2xl font-extrabold tracking-tight text-white m-0 leading-tight truncate">
              {displayCompanyName}
            </h1>
            <p className="text-xs sm:text-sm text-blue-100/90 m-0 mt-0.5">
              {displayTagline}
            </p>
            <div className="mt-1.5 text-xs font-semibold text-[var(--accent)]">
              Periode aktif: {periode.label}
              {ops.businessProfile.kontak ? ` · ${ops.businessProfile.kontak}` : ''}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-black/25 border border-white/20 text-xs">
            <span className="font-bold text-white">{currentUser.nama}</span>
            <span aria-hidden="true" className="text-white/50">
              ·
            </span>
            <span className="text-[var(--accent)] font-semibold">
              {ROLE_LABELS[currentUser.peran]}
            </span>
            <button
              type="button"
              onClick={handleLogout}
              title="Keluar atau ganti akun"
              className="ml-1 inline-flex items-center gap-1 text-white/80 hover:text-white cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Keluar</span>
            </button>
          </div>

          <PWAInstallButton variant="hero" />

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? 'Ganti ke mode terang' : 'Ganti ke mode gelap'}
            title={isDark ? 'Ganti ke mode terang' : 'Ganti ke mode gelap'}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-black/25 border border-white/20 text-xs font-semibold text-white hover:bg-white/15 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            {isDark ? (
              <Sun className="w-4 h-4 text-[var(--accent)]" aria-hidden="true" />
            ) : (
              <Moon className="w-4 h-4 text-[var(--accent)]" aria-hidden="true" />
            )}
            <span>{isDark ? 'Mode Terang' : 'Mode Gelap'}</span>
          </button>
        </div>
      </header>

      {store.contoh && (
        <div className="mt-3.5 rounded-xl bg-[var(--soft)] border border-[var(--line)] px-4 py-2.5 text-sm text-[var(--ink)]">
          Ini data contoh untuk usaha jasa fiktif.{' '}
          {canResetData
            ? 'Pilih Kosongkan data di bawah untuk mulai dari nol.'
            : 'Pemilik dapat mengosongkan data contoh untuk mulai dari nol.'}
        </div>
      )}

      <div className="mt-3.5 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-4 py-3 flex flex-wrap items-end gap-3.5">
        <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)] min-w-[120px]">
          Periode
          <select
            aria-label="Filter tipe periode"
            value={filter.mode}
            onChange={(e) =>
              setFilter((prev) => ({
                ...prev,
                mode: e.target.value as PeriodMode,
              }))
            }
            className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--ink)]"
          >
            <option value="bulan">Bulan</option>
            <option value="kuartal">Kuartal</option>
            <option value="tahun">Tahun</option>
          </select>
        </label>

        <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)] min-w-[100px]">
          Tahun
          <select
            aria-label="Filter tahun"
            value={filter.y}
            onChange={(e) =>
              setFilter((prev) => ({ ...prev, y: Number(e.target.value) }))
            }
            className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--ink)]"
          >
            {yearOptions.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </label>

        {filter.mode === 'bulan' && (
          <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)] min-w-[130px]">
            Bulan
            <select
              aria-label="Filter bulan"
              value={filter.m}
              onChange={(e) =>
                setFilter((prev) => ({ ...prev, m: Number(e.target.value) }))
              }
              className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--ink)]"
            >
              {BULAN.map((b, i) => (
                <option key={b} value={i + 1}>
                  {b}
                </option>
              ))}
            </select>
          </label>
        )}

        {filter.mode === 'kuartal' && (
          <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)] min-w-[130px]">
            Kuartal
            <select
              aria-label="Filter kuartal"
              value={filter.q}
              onChange={(e) =>
                setFilter((prev) => ({ ...prev, q: Number(e.target.value) }))
              }
              className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--ink)]"
            >
              {[1, 2, 3, 4].map((q) => (
                <option key={q} value={q}>
                  Kuartal {q}
                </option>
              ))}
            </select>
          </label>
        )}

        <div className="sm:ml-auto flex flex-wrap items-center gap-2.5 self-center">
          <span className="text-xs text-[var(--muted)]">
            Dibandingkan dengan {periode.plabel}.
          </span>
          {filter.mode === 'bulan' && isActiveMonthClosed && (
            <button
              type="button"
              onClick={() => handleActivateNextPeriod(activeYm)}
              className="inline-flex items-center gap-1 rounded-lg bg-[var(--brand)] px-2.5 py-1.5 text-xs font-semibold text-[var(--brand-ink)] hover:bg-[var(--brand-hover)] cursor-pointer transition-colors"
            >
              <CalendarPlus className="w-3.5 h-3.5" aria-hidden="true" />
              Buat {formatBulanTahun(nextActiveYm)}
            </button>
          )}
          {filter.mode === 'bulan' && !isActiveMonthClosed && canClosePeriod && (
            <button
              type="button"
              onClick={() => selectView('penutupan')}
              className="inline-flex items-center gap-1 rounded-lg border border-[var(--line)] bg-[var(--soft)] px-2.5 py-1.5 text-xs font-semibold text-[var(--brand)] hover:border-[var(--brand)] cursor-pointer transition-colors"
            >
              <Lock className="w-3 h-3" aria-hidden="true" />
              Simpan Akhir Bulan
            </button>
          )}
        </div>
      </div>

      {/* Navigasi Mobile */}
      <div className="mt-3.5 lg:hidden overflow-x-auto border-b border-[var(--line)]">
        <nav className="flex gap-1 min-w-max" aria-label="Menu laporan seluler">
          {ALL_TABS.map(({ id, label, Icon }) => {
            const active = view === id;
            return (
              <a
                key={id}
                href={`#${id}`}
                onClick={(e) => {
                  e.preventDefault();
                  selectView(id);
                }}
                aria-current={active ? 'page' : undefined}
                className={`inline-flex items-center gap-1.5 px-3 py-2.5 text-xs font-semibold whitespace-nowrap shrink-0 border-b-[3px] -mb-px transition-colors no-underline ${
                  active
                    ? 'text-[var(--brand)] border-[var(--accent)]'
                    : 'text-[var(--muted)] border-transparent hover:text-[var(--ink)]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{label}</span>
              </a>
            );
          })}
        </nav>
      </div>

      <div className="mt-4 flex flex-col lg:flex-row gap-5 items-start">
        {/* Sidebar Navigasi Desktop */}
        <aside className="hidden lg:flex flex-col gap-4 w-[236px] shrink-0 rounded-xl border border-[var(--line)] bg-[var(--surface)] p-3">
          <nav className="flex flex-col gap-4" aria-label="Menu utama pembukuan">
            {NAV_GROUPS.map((grp) => (
              <div key={grp.title}>
                <div className="px-2.5 pb-1.5 text-[11px] font-bold tracking-wide text-[var(--muted)]">
                  {grp.title}
                </div>
                <div className="flex flex-col gap-0.5">
                  {grp.items.map(({ id, label, Icon }) => {
                    const active = view === id;
                    return (
                      <a
                        key={id}
                        href={`#${id}`}
                        onClick={(e) => {
                          e.preventDefault();
                          selectView(id);
                        }}
                        aria-current={active ? 'page' : undefined}
                        className={`flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-sm font-semibold whitespace-nowrap transition-colors no-underline ${
                          active
                            ? 'bg-[var(--soft)] text-[var(--brand)]'
                            : 'text-[var(--muted)] hover:text-[var(--ink)] hover:bg-[var(--soft)]/50'
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span className="truncate">{label}</span>
                      </a>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>
        </aside>

        <main className="flex-1 min-w-0 w-full">
          {view === 'dasbor' && (
            <DasborView
              entries={store.entries}
              invoices={ops.invoices}
              periode={periode}
              companyName={ops.taxConfig.namaPkp}
              accounts={allAccounts}
              onGoJurnal={() => selectView('jurnal')}
              onGoFaktur={() => selectView('faktur')}
            />
          )}
          {view === 'jurnal' && (
            <JurnalView
              entries={store.entries}
              closedMonths={closedMonths}
              companyName={ops.taxConfig.namaPkp}
              accounts={allAccounts}
              canCreate={canCreateJournal}
              canDelete={canDeleteJournal}
              onAddEntry={handleAddEntry}
              onDeleteEntry={handleDeleteEntry}
            />
          )}
          {view === 'faktur' && (
            <FakturView
              invoices={ops.invoices}
              closedMonths={closedMonths}
              taxConfig={ops.taxConfig}
              accounts={allAccounts}
              canManage={canManageInvoice}
              onCreateInvoice={handleCreateInvoice}
              onRecordPayment={handleRecordPayment}
            />
          )}
          {view === 'kas-bank' && (
            <KasBankView
              entries={store.entries}
              mutations={ops.bankMutations}
              periode={periode}
              closedMonths={closedMonths}
              companyName={ops.taxConfig.namaPkp}
              accounts={allAccounts}
              canManage={canManageBank}
              onImportMutations={handleImportMutations}
              onMatchMutation={handleMatchMutation}
              onCreateJournalFromMutation={handleCreateJournalFromMutation}
            />
          )}
          {view === 'aset-gaji' && (
            <AsetGajiView
              assets={ops.assets}
              employees={ops.employees}
              payrollRuns={ops.payrollRuns}
              periode={periode}
              closedMonths={closedMonths}
              companyName={ops.taxConfig.namaPkp}
              canManage={canManageAssetPayroll}
              currentUserName={currentUser.nama}
              onAddAsset={handleAddAsset}
              onPostDepreciation={handlePostDepreciation}
              onAddEmployee={handleAddEmployee}
              onToggleEmployee={handleToggleEmployee}
              onRunPayroll={handleRunPayroll}
            />
          )}
          {view === 'pajak' && (
            <PajakView
              entries={store.entries}
              invoices={ops.invoices}
              periode={periode}
              taxConfig={ops.taxConfig}
              accounts={allAccounts}
              canManage={canManageTax}
              onSaveTaxConfig={handleSaveTaxConfig}
            />
          )}
          {view === 'buku-besar' && (
            <BukuBesarView
              entries={store.entries}
              periode={periode}
              companyName={ops.taxConfig.namaPkp}
              accounts={allAccounts}
            />
          )}
          {view === 'neraca-saldo' && (
            <NeracaSaldoView
              entries={store.entries}
              periode={periode}
              companyName={ops.taxConfig.namaPkp}
              accounts={allAccounts}
            />
          )}
          {view === 'laba-rugi' && (
            <LabaRugiView
              entries={store.entries}
              periode={periode}
              companyName={ops.taxConfig.namaPkp}
              accounts={allAccounts}
            />
          )}
          {view === 'neraca' && (
            <NeracaView
              entries={store.entries}
              periode={periode}
              companyName={ops.taxConfig.namaPkp}
              accounts={allAccounts}
            />
          )}
          {view === 'penutupan' && (
            <PenutupanView
              entries={store.entries}
              closedPeriods={ops.closedPeriods}
              openedPeriods={ops.openedPeriods}
              activeYm={activeYm}
              selectedYear={filter.y}
              companyName={ops.taxConfig.namaPkp}
              accounts={allAccounts}
              canClose={canClosePeriod}
              canReopen={canReopenPeriod}
              onClosePeriod={handleClosePeriod}
              onActivateNextPeriod={handleActivateNextPeriod}
              onReopenPeriod={handleReopenPeriod}
              onGoJurnal={() => selectView('jurnal')}
            />
          )}
          {view === 'tim' && (
            <TimView
              members={team}
              currentUser={currentUser}
              auditLogs={auditLogs}
              companyName={ops.taxConfig.namaPkp}
              canManageTeam={canManageTeam}
              onAddMember={handleAddMember}
              onUpdateMemberRole={handleUpdateMemberRole}
              onSetMemberPin={handleSetMemberPin}
              onToggleMemberActive={handleToggleMemberActive}
              onSwitchUser={handleRequestSwitchUser}
            />
          )}
          {view === 'pengaturan' && (
            <PengaturanView
              store={store}
              ops={ops}
              team={team}
              auditLogs={auditLogs}
              allAccounts={allAccounts}
              canManageSettings={canManageSettings}
              canRestore={canResetData}
              onSaveProfile={handleSaveProfile}
              onAddCustomAccount={handleAddCustomAccount}
              onDeleteCustomAccount={handleDeleteCustomAccount}
              onRestoreBackup={handleRestoreBackup}
            />
          )}
        </main>
      </div>

      {/* Modal PIN saat beralih ke akun yang dilindungi PIN */}
      {switchingMember && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          onClick={() => setSwitchingMember(null)}
          role="dialog"
          aria-modal="true"
          aria-label="Masukkan PIN akun"
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-head text-base font-bold text-[var(--ink)] m-0 mb-1">
              Masuk sebagai {switchingMember.nama}
            </h3>
            <p className="text-xs text-[var(--muted)] m-0 mb-3">
              Peran: {ROLE_LABELS[switchingMember.peran]}
            </p>
            <form onSubmit={handleLoginSubmit} className="flex flex-col gap-3">
              <input
                type="password"
                inputMode="numeric"
                placeholder="Masukkan PIN akun"
                value={loginPin}
                onChange={(e) => setLoginPin(e.target.value)}
                className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--ink)]"
                autoFocus
              />
              {loginError && (
                <p className="text-xs font-semibold text-[var(--bad)] m-0">
                  {loginError}
                </p>
              )}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSwitchingMember(null)}
                  className="rounded-lg border border-[var(--line)] px-3 py-1.5 text-xs font-semibold text-[var(--muted)] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[var(--brand)] px-3.5 py-1.5 text-xs font-semibold text-[var(--brand-ink)] cursor-pointer"
                >
                  Masuk
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <footer className="mt-8 pt-4 border-t border-[var(--line)] flex flex-wrap items-center gap-3 text-xs text-[var(--muted)]">
        <span className="flex-1 min-w-[220px]">
          Data tersimpan di browser ini saja. Tidak dikirim ke mana pun.
        </span>
        {canResetData && (
          <>
            <button
              type="button"
              onClick={handleLoadSample}
              className={`rounded-lg border px-3 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                armedAction === 'contoh'
                  ? 'border-[var(--bad)] text-[var(--bad)] bg-[var(--bad-soft)]'
                  : 'border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--brand)] hover:text-[var(--brand)]'
              }`}
            >
              {armedAction === 'contoh' ? 'Timpa data saya?' : 'Muat data contoh'}
            </button>
            <button
              type="button"
              onClick={handleClearData}
              className={`rounded-lg border px-3 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                armedAction === 'kosong'
                  ? 'border-[var(--bad)] text-[var(--bad)] bg-[var(--bad-soft)]'
                  : 'border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--bad)] hover:text-[var(--bad)]'
              }`}
            >
              {armedAction === 'kosong' ? 'Yakin kosongkan?' : 'Kosongkan data'}
            </button>
          </>
        )}
      </footer>
      <OfflineIndicator />
    </div>
  );
}
