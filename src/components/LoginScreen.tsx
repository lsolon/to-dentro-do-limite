import React, {useEffect, useState} from 'react';
import {AlertCircle, CheckCircle2, Loader2, Lock, Mail} from 'lucide-react';
import {isSupabaseConfigured, supabase} from '../lib/supabase';
import {AppFooter} from './AppFooter';

export const LoginScreen: React.FC = () => {
  const configured = isSupabaseConfigured();

  const [email, setEmail] = useState('');
  const [loadingEmail, setLoadingEmail] = useState(false);
  const [magicLinkSentTo, setMagicLinkSentTo] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    const handleStorageOrFocus = () => {
      if (supabase) {
        void supabase.auth.getSession();
      }
    };
    window.addEventListener('storage', handleStorageOrFocus);
    window.addEventListener('focus', handleStorageOrFocus);
    return () => {
      window.removeEventListener('storage', handleStorageOrFocus);
      window.removeEventListener('focus', handleStorageOrFocus);
    };
  }, []);

  const handleMagicLinkSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setMagicLinkSentTo('');

    const cleanEmail = email.trim();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setErrorMsg('Digite um endereço de e-mail válido.');
      return;
    }

    if (!supabase) {
      setErrorMsg(
        'Configure VITE_SUPABASE_URL e VITE_SUPABASE_PUBLISHABLE_KEY nas variáveis de ambiente para ativar o login.'
      );
      return;
    }

    setLoadingEmail(true);
    try {
      const {error} = await supabase.auth.signInWithOtp({
        email: cleanEmail,
        options: {
          emailRedirectTo: `${window.location.origin}${import.meta.env.BASE_URL}`,
        },
      });
      if (error) throw error;
      setMagicLinkSentTo(cleanEmail);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Não foi possível enviar o link mágico agora. Tente novamente.'
      );
    } finally {
      setLoadingEmail(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF9FC] px-4 py-8 text-slate-900 sm:py-12">
      <div className="mx-auto max-w-md">
        <div className="rounded-3xl border border-[#E9E5F2] bg-white p-6 shadow-sm sm:p-8">
          <div className="flex items-center gap-3">
            <img src={`${import.meta.env.BASE_URL}icon.svg`} alt="" className="h-12 w-12 rounded-2xl" />
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
                Tô Dentro do Limite
              </h1>
              <p className="text-sm font-semibold text-[#6D28D9]">Conta pessoal e protegida</p>
            </div>
          </div>

          <div className="mt-5 flex items-start gap-2.5 rounded-2xl border border-violet-200 bg-violet-50/70 p-4 text-sm leading-relaxed text-slate-800">
            <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#6D28D9]" aria-hidden="true" />
            <p>
              Seus recebimentos e notas ficam só na sua conta. As notas mostram seu CPF; ninguém além de você tem acesso.
            </p>
          </div>

          {!configured && (
            <div
              role="status"
              className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-900"
            >
              <strong>Configuração pendente:</strong> defina <code>VITE_SUPABASE_URL</code> e{' '}
              <code>VITE_SUPABASE_PUBLISHABLE_KEY</code> nas variáveis de ambiente para conectar sua conta.
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="mt-4 flex items-start gap-2 rounded-2xl border border-red-200 bg-red-50 p-3.5 text-sm font-semibold text-red-800"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="mt-6 space-y-4">
            <form onSubmit={handleMagicLinkSubmit} noValidate className="space-y-3">
              <div>
                <label htmlFor="login-email" className="block text-sm font-bold text-slate-800">
                  E-mail (link mágico sem senha)
                </label>
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="seuemail@exemplo.com"
                  className="mt-1.5 min-h-[48px] w-full rounded-2xl border border-slate-300 px-4 text-base text-slate-900 placeholder:text-slate-400 focus:border-[#6D28D9] focus:outline-none focus:ring-2 focus:ring-violet-200"
                />
              </div>

              <button
                type="submit"
                disabled={loadingEmail}
                className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-[#6D28D9] px-5 py-3 text-base font-bold text-white transition-colors hover:bg-[#5B21B6] disabled:opacity-60"
              >
                {loadingEmail ? (
                  <>
                    <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                    <span>Enviando link...</span>
                  </>
                ) : (
                  <>
                    <Mail className="h-5 w-5" aria-hidden="true" />
                    <span>Enviar link mágico</span>
                  </>
                )}
              </button>
            </form>

            {magicLinkSentTo && (
              <div
                role="status"
                className="flex items-start gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900"
              >
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" aria-hidden="true" />
                <p>
                  Enviamos um link de acesso para <strong>{magicLinkSentTo}</strong>. Abra seu e-mail e toque no link para entrar.
                </p>
              </div>
            )}
          </div>
        </div>

        <AppFooter />
      </div>
    </div>
  );
};
