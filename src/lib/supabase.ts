import {createClient, type SupabaseClient} from '@supabase/supabase-js';

const supabaseUrl = (import.meta.env?.VITE_SUPABASE_URL ?? '').trim();
const supabasePublishableKey = (import.meta.env?.VITE_SUPABASE_PUBLISHABLE_KEY ?? '').trim();

export function isSupabaseConfigured(): boolean {
  return Boolean(supabaseUrl && supabasePublishableKey);
}

export const supabase: SupabaseClient | null = isSupabaseConfigured()
  ? createClient(supabaseUrl, supabasePublishableKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        // Chave própria: o domínio approutinetech.com.br e o projeto Supabase são
        // compartilhados com outros apps; sem isso o login de um vazaria para o outro.
        storageKey: 'tdl-auth',
      },
    })
  : null;
