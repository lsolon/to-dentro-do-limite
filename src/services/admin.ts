import {supabase} from '../lib/supabase';
import type {AdminDailyAccessRow, AdminUserRow} from '../types';

export class AdminAccessDeniedError extends Error {
  readonly code = '42501';

  constructor(message = 'Acesso restrito') {
    super(message);
    this.name = 'AdminAccessDeniedError';
  }
}

export function isAccessDeniedRpcError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const errObj = error as {code?: unknown; message?: unknown; details?: unknown};
  const code = String(errObj.code ?? '').trim();
  const msg = `${String(errObj.message ?? '')} ${String(errObj.details ?? '')}`.toLowerCase();
  return (
    code === '42501' ||
    msg.includes('acesso negado') ||
    msg.includes('permission denied') ||
    msg.includes('42501')
  );
}

export async function registerUserAccess(): Promise<void> {
  if (!supabase) return;
  try {
    await supabase.rpc('tdl_registrar_acesso');
  } catch {
    // Falha ao registrar acesso deve ser ignorada em silêncio
  }
}

export async function checkIsAdmin(): Promise<boolean> {
  if (!supabase) return false;
  try {
    const {data, error} = await supabase.rpc('tdl_eu_sou_admin');
    if (error) return false;
    return data === true;
  } catch {
    return false;
  }
}

export async function fetchAdminUsers(): Promise<AdminUserRow[]> {
  if (!supabase) {
    throw new Error('Supabase não configurado.');
  }
  const {data, error} = await supabase.rpc('tdl_admin_usuarios');
  if (error) {
    if (isAccessDeniedRpcError(error)) {
      throw new AdminAccessDeniedError();
    }
    throw new Error(error.message || 'Não foi possível carregar os usuários.');
  }
  if (!Array.isArray(data)) return [];

  return data.map((row: Record<string, unknown>) => ({
    user_id: String(row.user_id ?? ''),
    email: String(row.email ?? ''),
    cadastrado_em: String(row.cadastrado_em ?? ''),
    email_confirmado: Boolean(row.email_confirmado),
    primeiro_acesso: typeof row.primeiro_acesso === 'string' ? row.primeiro_acesso : null,
    ultimo_acesso: typeof row.ultimo_acesso === 'string' ? row.ultimo_acesso : null,
    total_acessos: Number(row.total_acessos ?? 0) || 0,
    dias_ativos: Number(row.dias_ativos ?? 0) || 0,
    acessos_30d: Number(row.acessos_30d ?? 0) || 0,
    usos_ia_30d: Number(row.usos_ia_30d ?? 0) || 0,
    plano: String(row.plano ?? '').trim().toLowerCase() === 'pro' ? 'pro' : 'gratis',
    pro_ate: typeof row.pro_ate === 'string' && row.pro_ate.trim() ? row.pro_ate : null,
  }));
}

export async function fetchAdminDailyAccess(dias = 30): Promise<AdminDailyAccessRow[]> {
  if (!supabase) {
    throw new Error('Supabase não configurado.');
  }
  const {data, error} = await supabase.rpc('tdl_admin_acessos_por_dia', {dias});
  if (error) {
    if (isAccessDeniedRpcError(error)) {
      throw new AdminAccessDeniedError();
    }
    throw new Error(error.message || 'Não foi possível carregar os acessos por dia.');
  }
  if (!Array.isArray(data)) return [];

  return data.map((row: Record<string, unknown>) => ({
    dia: String(row.dia ?? ''),
    usuarios_ativos: Number(row.usuarios_ativos ?? 0) || 0,
    acessos: Number(row.acessos ?? 0) || 0,
    novos_usuarios: Number(row.novos_usuarios ?? 0) || 0,
  }));
}

export async function grantAdminPro(
  email: string,
  meses = 12,
  obs?: string
): Promise<void> {
  if (!supabase) {
    throw new Error('Supabase não configurado.');
  }
  const safeMeses = Math.max(1, Math.min(120, Math.round(meses) || 12));
  const {error} = await supabase.rpc('tdl_admin_liberar_pro', {
    p_email: email,
    p_meses: safeMeses,
    p_obs: obs?.trim() ? obs.trim() : null,
  });
  if (error) {
    if (isAccessDeniedRpcError(error)) {
      throw new AdminAccessDeniedError();
    }
    throw new Error(error.message || 'Não foi possível liberar o plano Pro.');
  }
}

export async function cancelAdminPro(email: string): Promise<void> {
  if (!supabase) {
    throw new Error('Supabase não configurado.');
  }
  const {error} = await supabase.rpc('tdl_admin_cancelar_pro', {
    p_email: email,
  });
  if (error) {
    if (isAccessDeniedRpcError(error)) {
      throw new AdminAccessDeniedError();
    }
    throw new Error(error.message || 'Não foi possível cancelar o plano Pro.');
  }
}

export interface AdminOrigemRow {
  origem: string;
  cadastros: number;
  com_lancamento: number;
}

/** Cadastros por link de anúncio. Vazio se a função ainda não foi criada no banco. */
export async function fetchAdminOrigens(): Promise<AdminOrigemRow[]> {
  if (!supabase) return [];
  const {data, error} = await supabase.rpc('tdl_admin_origens');
  if (error || !Array.isArray(data)) return [];
  return data.map((row: Record<string, unknown>) => ({
    origem: String(row.origem ?? ''),
    cadastros: Number(row.cadastros ?? 0) || 0,
    com_lancamento: Number(row.com_lancamento ?? 0) || 0,
  }));
}
