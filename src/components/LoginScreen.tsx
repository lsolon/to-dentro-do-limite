import React, {useEffect, useState} from 'react';
import {AlertCircle, CheckCircle2, ExternalLink, Loader2, Lock, Mail} from 'lucide-react';
import {isSupabaseConfigured, supabase} from '../services/supabase';
import {AppFooter} from './AppFooter';

export const LoginScreen: React.FC = () => {
  const configured = isSupabaseConfigured();

  const [email, setEmail] = useState('');
  const [loadingGoogle, setLoadingGoogle] = useState(false);
  const [loadingEmail, setLoadingEmail] = useState(false);
  const [magicLinkSentTo, setMagicLinkSentTo] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [popupAuthUrl, setPopupAuthUrl] = useState('');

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

  const handleGoogleLogin = async () => {
    setErrorMsg('');
    setPopupAuthUrl('');

    if (!supabase) {
      setErrorMsg(
        'Configure VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY nas variáveis de ambiente para ativar o login.'
      );
      return;
    }

    setLoadingGoogle(true);
    try {
      const inIframe = typeof window !== 'undefined' && window.self !== window.top;
      const redirectTo = window.location.origin;

      if (inIframe) {
        const {data, error} = await supabase.auth.signInWithOAuth({
          provider: 'google',
          options: {
            redirectTo,
            skipBrowserRedirect: true,
          },
        });
        if (error) throw error;
        if (data?.url) {
          setPopupAuthUrl(data.url);
          const popup = window.open(data.url, 'supabase_google_oauth', 'width=520,height=680');
          if (!popup) {
            setErrorMsg(
              'O navegador bloqueou a janela do Google. Use o link abaixo para abrir o login.'
            );
          }
        }
      } else {
        const {error} = await supabase.auth.signInWithOAuth({
          provider: 'google',
          options: {redirectTo},
        });
        if (error) throw error;
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Não foi possível iniciar o login com Google agora.'
      );
    } finally {
      setLoadingGoogle(false);
    }
  };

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
        'Configure VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY nas variáveis de ambiente para ativar o login.'
      );
      return;
    }

    setLoadingEmail(true);
    try {
      const {error} = await supabase.auth.signInWithOtp({
        email: cleanEmail,
        options: {
          emailRedirectTo: window.location.origin,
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
            <img src="/icon.svg" alt="" className="h-12 w-12 rounded-2xl" />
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
              <code>VITE_SUPABASE_ANON_KEY</code> nas variáveis de ambiente para conectar sua conta.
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
            <button
              type="button"
              disabled={loadingGoogle}
              onClick={handleGoogleLogin}
              className="inline-flex min-h-[52px] w-full items-center justify-center gap-3 rounded-2xl border border-slate-300 bg-white px-5 py-3 text-base font-bold text-slate-900 shadow-xs transition-colors hover:bg-slate-50 disabled:opacity-60"
            >
              {loadingGoogle ? (
                <Loader2 className="h-5 w-5 animate-spin text-[#6D28D9]" aria-hidden="true" />
              ) : (
                <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                  />
                </svg>
              )}
              <span>Entrar com Google</span>
            </button>

            {popupAuthUrl && (
              <a
                href={popupAuthUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-violet-200 bg-violet-50 px-4 text-sm font-bold text-[#5B21B6] hover:bg-violet-100"
              >
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
                <span>Abrir login do Google em nova aba</span>
              </a>
            )}

            <div className="relative flex items-center py-1">
              <div className="flex-grow border-t border-[#E9E5F2]" />
              <span className="mx-3 shrink text-xs font-bold uppercase tracking-wide text-slate-400">
                ou por e-mail
              </span>
              <div className="flex-grow border-t border-[#E9E5F2]" />
            </div>

            <form onSubmit={handleMagicLinkSubmit} className="space-y-3">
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
