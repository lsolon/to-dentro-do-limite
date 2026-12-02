import {createClient, type SupabaseClient} from '@supabase/supabase-js';
import {SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL} from '../config';

export function isSupabaseConfigured(): boolean {
  return Boolean(SUPABASE_URL.trim() && SUPABASE_PUBLISHABLE_KEY.trim());
}

export const supabase: SupabaseClient | null = isSupabaseConfigured()
  ? createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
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
