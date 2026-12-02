export const SUPABASE_URL =
  (import.meta.env?.VITE_SUPABASE_URL ?? '').trim() || 'https://qekloczalxyolscxkgvb.supabase.co';

export const SUPABASE_PUBLISHABLE_KEY =
  (import.meta.env?.VITE_SUPABASE_PUBLISHABLE_KEY ?? '').trim() ||
  (import.meta.env?.VITE_SUPABASE_ANON_KEY ?? '').trim() ||
  'sb_publishable_BeEIrn81cZWuAoSwm2QQGw_q-e6JwG8';

export const PRECO_PRO_ANUAL: number | null = null;
