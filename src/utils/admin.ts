import type {AdminDailyAccessRow, AdminUserRow} from '../types';

export type AdminUserFilter = 'todos' | 'ativos_7d' | 'inativos_30d';

export type AdminSortField =
  | 'email'
  | 'cadastrado_em'
  | 'ultimo_acesso'
  | 'total_acessos'
  | 'dias_ativos'
  | 'acessos_30d'
  | 'usos_ia_30d'
  | 'plano'
  | 'pro_ate';

export type SortDirection = 'asc' | 'desc';

export interface AdminSummaryMetrics {
  totalUsers: number;
  newLast7Days: number;
  activeLast7Days: number;
  accessesLast30Days: number;
  activeProUsers: number;
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export function computeAdminSummary(
  users: AdminUserRow[],
  nowMs = Date.now()
): AdminSummaryMetrics {
  const sevenDaysAgoMs = nowMs - 7 * MS_PER_DAY;
  let newLast7Days = 0;
  let activeLast7Days = 0;
  let accessesLast30Days = 0;
  let activeProUsers = 0;

  for (const u of users) {
    const signupMs = Date.parse(u.cadastrado_em);
    if (Number.isFinite(signupMs) && signupMs >= sevenDaysAgoMs) {
      newLast7Days++;
    }

    if (u.ultimo_acesso) {
      const lastAccessMs = Date.parse(u.ultimo_acesso);
      if (Number.isFinite(lastAccessMs) && lastAccessMs >= sevenDaysAgoMs) {
        activeLast7Days++;
      }
    }

    const a30 = Number(u.acessos_30d);
    if (Number.isFinite(a30) && a30 > 0) {
      accessesLast30Days += a30;
    }

    if (u.plano === 'pro') {
      activeProUsers++;
    }
  }

  return {
    totalUsers: users.length,
    newLast7Days,
    activeLast7Days,
    accessesLast30Days,
    activeProUsers,
  };
}

export function formatAdminDateBR(isoOrDate: string | null | undefined): string {
  if (!isoOrDate) return 'Nunca';
  const trimmed = isoOrDate.trim();
  const dateOnlyMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (dateOnlyMatch && !trimmed.includes('T')) {
    return `${dateOnlyMatch[3]}/${dateOnlyMatch[2]}/${dateOnlyMatch[1]}`;
  }
  const ms = Date.parse(trimmed);
  if (!Number.isFinite(ms)) return trimmed;
  const d = new Date(ms);
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

export function formatAdminDateTimeBR(iso: string | null | undefined): string {
  if (!iso) return 'Sem registro de acesso';
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return iso;
  const d = new Date(ms);
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${dd}/${mm}/${yyyy} às ${hh}:${min}`;
}

export function formatRelativeAccessPT(
  iso: string | null | undefined,
  nowMs = Date.now()
): string {
  if (!iso) return 'nunca';
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return 'nunca';

  const diffMs = Math.max(0, nowMs - ms);
  const diffMinutes = Math.floor(diffMs / 60000);
  if (diffMinutes < 1) return 'agora';
  if (diffMinutes < 60) {
    return diffMinutes === 1 ? 'há 1 min' : `há ${diffMinutes} min`;
  }

  const diffHours = Math.floor(diffMs / (60 * 60 * 1000));
  if (diffHours < 24) {
    return diffHours === 1 ? 'há 1 hora' : `há ${diffHours} horas`;
  }

  const diffDays = Math.floor(diffMs / MS_PER_DAY);
  if (diffDays === 1) return 'há 1 dia';
  if (diffDays < 30) return `há ${diffDays} dias`;

  const diffMonths = Math.floor(diffDays / 30);
  if (diffMonths === 1) return 'há 1 mês';
  if (diffMonths < 12) return `há ${diffMonths} meses`;

  const diffYears = Math.floor(diffDays / 365);
  return diffYears === 1 ? 'há 1 ano' : `há ${diffYears} anos`;
}

export function filterAndSortAdminUsers(
  users: AdminUserRow[],
  options: {
    searchQuery: string;
    filter: AdminUserFilter;
    sortField: AdminSortField;
    sortDirection: SortDirection;
    nowMs?: number;
  }
): AdminUserRow[] {
  const nowMs = options.nowMs ?? Date.now();
  const sevenDaysAgoMs = nowMs - 7 * MS_PER_DAY;
  const thirtyDaysAgoMs = nowMs - 30 * MS_PER_DAY;
  const query = options.searchQuery.trim().toLowerCase();

  const filtered = users.filter((u) => {
    if (query && !(u.email || '').toLowerCase().includes(query)) {
      return false;
    }

    if (options.filter === 'ativos_7d') {
      if (!u.ultimo_acesso) return false;
      const ms = Date.parse(u.ultimo_acesso);
      return Number.isFinite(ms) && ms >= sevenDaysAgoMs;
    }

    if (options.filter === 'inativos_30d') {
      if (!u.ultimo_acesso) return true;
      const ms = Date.parse(u.ultimo_acesso);
      return !Number.isFinite(ms) || ms < thirtyDaysAgoMs;
    }

    return true;
  });

  const dir = options.sortDirection === 'asc' ? 1 : -1;

  return [...filtered].sort((a, b) => {
    const field = options.sortField;
    if (field === 'email') {
      return a.email.localeCompare(b.email, 'pt-BR') * dir;
    }
    if (field === 'plano') {
      const aVal = a.plano === 'pro' ? 1 : 0;
      const bVal = b.plano === 'pro' ? 1 : 0;
      if (aVal === bVal) return a.email.localeCompare(b.email, 'pt-BR');
      return (aVal - bVal) * dir;
    }
    if (field === 'cadastrado_em' || field === 'ultimo_acesso' || field === 'pro_ate') {
      const aMs = a[field] ? Date.parse(a[field]!) : -1;
      const bMs = b[field] ? Date.parse(b[field]!) : -1;
      const safeA = Number.isFinite(aMs) ? aMs : -1;
      const safeB = Number.isFinite(bMs) ? bMs : -1;
      if (safeA === safeB) {
        return a.email.localeCompare(b.email, 'pt-BR');
      }
      return (safeA - safeB) * dir;
    }

    const aNum = Number(a[field] ?? 0);
    const bNum = Number(b[field] ?? 0);
    if (aNum === bNum) {
      return a.email.localeCompare(b.email, 'pt-BR');
    }
    return (aNum - bNum) * dir;
  });
}

function escapeAdminCsvCell(raw: string): string {
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[;"\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function buildAdminUsersCSV(
  users: AdminUserRow[],
  nowMs = Date.now()
): string {
  const lines: string[] = [
    'E-mail;Status e-mail;Plano;Pro até;Cadastro;Último acesso;Data último acesso;Acessos;Dias ativos;Acessos 30d;IA 30d',
  ];

  for (const u of users) {
    lines.push(
      [
        escapeAdminCsvCell(u.email || ''),
        u.email_confirmado ? 'Confirmado' : 'Não confirmado',
        u.plano === 'pro' ? 'Pro' : 'Grátis',
        u.pro_ate ? formatAdminDateBR(u.pro_ate) : '-',
        formatAdminDateBR(u.cadastrado_em),
        escapeAdminCsvCell(formatRelativeAccessPT(u.ultimo_acesso, nowMs)),
        escapeAdminCsvCell(formatAdminDateTimeBR(u.ultimo_acesso)),
        String(Number(u.total_acessos ?? 0)),
        String(Number(u.dias_ativos ?? 0)),
        String(Number(u.acessos_30d ?? 0)),
        String(Number(u.usos_ia_30d ?? 0)),
      ].join(';')
    );
  }

  return '\uFEFF' + lines.join('\r\n');
}

export function normalizeDailySeries(
  rows: AdminDailyAccessRow[]
): AdminDailyAccessRow[] {
  return [...rows]
    .map((row) => ({
      dia: String(row.dia ?? '').slice(0, 10),
      usuarios_ativos: Math.max(0, Number(row.usuarios_ativos ?? 0) || 0),
      acessos: Math.max(0, Number(row.acessos ?? 0) || 0),
      novos_usuarios: Math.max(0, Number(row.novos_usuarios ?? 0) || 0),
    }))
    .filter((r) => Boolean(r.dia))
    .sort((a, b) => a.dia.localeCompare(b.dia));
}
