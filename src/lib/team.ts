export type TeamRole = 'pemilik' | 'akuntan' | 'kasir';

export interface TeamMember {
  id: string;
  nama: string;
  peran: TeamRole;
  pinHash?: string; // SHA-256 hex digest with per-user salt (opsional)
  pinSalt?: string;
  aktif: boolean;
}

export type AuditCategory =
  | 'Jurnal'
  | 'Faktur'
  | 'Kas & Bank'
  | 'Aset'
  | 'Gaji'
  | 'Pajak'
  | 'Periode'
  | 'Tim'
  | 'Pengaturan';

export interface AuditLogEntry {
  id: string;
  waktu: string;
  userId: string;
  userName: string;
  userRole: TeamRole;
  kategori: AuditCategory;
  aksi: string;
  detail: string;
}

export type PermissionKey =
  | 'create_journal'
  | 'delete_journal'
  | 'manage_invoice'
  | 'manage_bank'
  | 'manage_asset_payroll'
  | 'manage_tax'
  | 'manage_settings'
  | 'close_period'
  | 'reopen_period'
  | 'manage_team'
  | 'reset_data';

const ROLE_PERMISSIONS: Record<TeamRole, PermissionKey[]> = {
  pemilik: [
    'create_journal',
    'delete_journal',
    'manage_invoice',
    'manage_bank',
    'manage_asset_payroll',
    'manage_tax',
    'manage_settings',
    'close_period',
    'reopen_period',
    'manage_team',
    'reset_data',
  ],
  akuntan: [
    'create_journal',
    'delete_journal',
    'manage_invoice',
    'manage_bank',
    'manage_asset_payroll',
    'manage_tax',
    'manage_settings',
    'close_period',
  ],
  kasir: ['create_journal', 'manage_invoice'],
};

export function hasPermission(role: TeamRole, perm: PermissionKey): boolean {
  return ROLE_PERMISSIONS[role]?.includes(perm) ?? false;
}

export const ROLE_LABELS: Record<TeamRole, string> = {
  pemilik: 'Pemilik',
  akuntan: 'Akuntan',
  kasir: 'Kasir',
};

export const TEAM_STORAGE_KEY = 'pembukuan-tim-v1';
export const AUDIT_STORAGE_KEY = 'pembukuan-audit-v1';
export const SESSION_STORAGE_KEY = 'pembukuan-session-v1';

export const DEFAULT_TEAM: TeamMember[] = [
  { id: 'usr-pemilik', nama: 'Pemilik Usaha', peran: 'pemilik', aktif: true },
  { id: 'usr-akuntan', nama: 'Staf Akuntan', peran: 'akuntan', aktif: true },
  { id: 'usr-kasir', nama: 'Kasir Harian', peran: 'kasir', aktif: true },
];

export function loadTeam(): TeamMember[] {
  try {
    const raw = localStorage.getItem(TEAM_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // Abaikan error
  }
  return DEFAULT_TEAM;
}

export function saveTeam(members: TeamMember[]): void {
  try {
    localStorage.setItem(TEAM_STORAGE_KEY, JSON.stringify(members));
  } catch {
    // Abaikan error
  }
}

export function loadActiveUserId(members: TeamMember[]): string | null {
  try {
    const saved = localStorage.getItem(SESSION_STORAGE_KEY);
    if (saved === '__logged_out__') return null;
    if (saved && members.some((m) => m.id === saved && m.aktif)) return saved;
  } catch {
    // Abaikan error
  }
  // Jika belum ada PIN pada profil default pertama, langsung masuk agar siap pakai
  const firstOpen = members.find((m) => m.aktif && !m.pinHash);
  return firstOpen ? firstOpen.id : null;
}

export function saveActiveUserId(userId: string | null): void {
  try {
    localStorage.setItem(
      SESSION_STORAGE_KEY,
      userId === null ? '__logged_out__' : userId
    );
  } catch {
    // Abaikan error
  }
}

export function loadAuditLogs(): AuditLogEntry[] {
  try {
    const raw = localStorage.getItem(AUDIT_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // Abaikan error
  }
  return [];
}

export function saveAuditLogs(logs: AuditLogEntry[]): void {
  try {
    localStorage.setItem(AUDIT_STORAGE_KEY, JSON.stringify(logs.slice(0, 500)));
  } catch {
    // Abaikan error
  }
}

export function createAuditEntry(
  user: TeamMember,
  kategori: AuditCategory,
  aksi: string,
  detail: string
): AuditLogEntry {
  return {
    id: `log-${Date.now().toString(36)}-${Math.random()
      .toString(36)
      .slice(2, 6)}`,
    waktu: new Date().toISOString(),
    userId: user.id,
    userName: user.nama,
    userRole: user.peran,
    kategori,
    aksi,
    detail,
  };
}

export async function hashPin(pin: string, salt?: string): Promise<{ hash: string; salt: string }> {
  const usedSalt =
    salt ||
    Array.from(crypto.getRandomValues(new Uint8Array(8)))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  const data = new TextEncoder().encode(`${usedSalt}:${pin}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  const hash = Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return { hash, salt: usedSalt };
}

export async function verifyPin(
  pin: string,
  member: TeamMember
): Promise<boolean> {
  if (!member.pinHash) return true;
  const { hash } = await hashPin(pin, member.pinSalt || '');
  return hash === member.pinHash;
}
