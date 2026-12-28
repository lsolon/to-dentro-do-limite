import React, {useState} from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  LogIn,
  UserPlus,
} from 'lucide-react';
import {isSupabaseConfigured, supabase} from '../lib/supabase';
import {
  isRunningInIframe,
  mapSupabaseAuthError,
  markAdminHashBeforeRedirect,
  validatePasswordStrength,
} from '../utils/auth';
import {AppFooter} from './AppFooter';

type AuthTab = 'login' | 'signup';

const GoogleIcon: React.FC = () => (
  <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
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
);

export const LoginScreen: React.FC = () => {
  const configured = isSupabaseConfigured();

  const [tab, setTab] = useState<AuthTab>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [loadingGoogle, setLoadingGoogle] = useState(false);
  const [loadingSubmit, setLoadingSubmit] = useState(false);
  const [loadingReset, setLoadingReset] = useState(false);
  const [loadingResend, setLoadingResend] = useState(false);

  const [errorMsg, setErrorMsg] = useState('');
  const [needsConfirmationEmail, setNeedsConfirmationEmail] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [iframeLoginNotice, setIframeLoginNotice] = useState('');

  const strength = validatePasswordStrength(password);

  const switchTab = (nextTab: AuthTab) => {
    setTab(nextTab);
    setErrorMsg('');
    setSuccessMsg('');
    setNeedsConfirmationEmail('');
    setIframeLoginNotice('');
  };

  const getRedirectUrl = () => `${window.location.origin}${window.location.pathname}`;

  const handleGoogleSignIn = async () => {
    setErrorMsg('');
    setSuccessMsg('');
    setNeedsConfirmationEmail('');
    setIframeLoginNotice('');

    if (!supabase) {
      return;
    }

    const inIframe = isRunningInIframe();
    if (!inIframe) {
      markAdminHashBeforeRedirect();
    }

    setLoadingGoogle(true);
    try {
      const {data, error} = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: getRedirectUrl(),
          ...(inIframe ? {skipBrowserRedirect: true} : {}),
        },
      });

      if (error) {
        setErrorMsg(mapSupabaseAuthError(error).message);
        return;
      }

      if (inIframe && data?.url) {
        window.open(data.url, '_blank');
        setIframeLoginNotice('O login abre numa nova aba. Depois de entrar, use o app por lá.');
      }
    } catch (err) {
      setErrorMsg(mapSupabaseAuthError(err).message);
    } finally {
      setLoadingGoogle(false);
    }
  };

  const handleEmailAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    setNeedsConfirmationEmail('');
    setIframeLoginNotice('');

    const cleanEmail = email.trim();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setErrorMsg('Digite um endereço de e-mail válido.');
      return;
    }

    if (!supabase) {
      return;
    }

    if (tab === 'login') {
      if (!password) {
        setErrorMsg('Digite sua senha para entrar.');
        return;
      }

      setLoadingSubmit(true);
      try {
        const {error} = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });
        if (error) {
          const mapped = mapSupabaseAuthError(error);
          setErrorMsg(mapped.message);
          if (mapped.needsEmailConfirmation) {
            setNeedsConfirmationEmail(cleanEmail);
          }
        }
      } catch (err) {
        const mapped = mapSupabaseAuthError(err);
        setErrorMsg(mapped.message);
        if (mapped.needsEmailConfirmation) {
          setNeedsConfirmationEmail(cleanEmail);
        }
      } finally {
        setLoadingSubmit(false);
      }
      return;
    }

    // Criar conta
    if (!strength.valid) {
      setErrorMsg('Use pelo menos 8 caracteres, misturando letras e números.');
      return;
    }

    if (password !== confirmPassword) {
      setErrorMsg('As senhas não coincidem.');
      return;
    }

    setLoadingSubmit(true);
    try {
      const {data, error} = await supabase.auth.signUp({
        email: cleanEmail,
        password,
        options: {
          emailRedirectTo: getRedirectUrl(),
        },
      });

      if (error) {
        setErrorMsg(mapSupabaseAuthError(error).message);
        return;
      }

      // O Supabase pode retornar identities vazio quando o e-mail já existe com confirmação pendente
      if (
        data.user &&
        Array.isArray(data.user.identities) &&
        data.user.identities.length === 0
      ) {
        setErrorMsg('Este e-mail já tem conta. Use Entrar ou Entrar com Google.');
        return;
      }

      if (!data.session) {
        setSuccessMsg(
          `Enviamos um e-mail de confirmação para ${cleanEmail}. Abra o link para ativar sua conta.`
        );
      }
    } catch (err) {
      setErrorMsg(mapSupabaseAuthError(err).message);
    } finally {
      setLoadingSubmit(false);
    }
  };

  const handleForgotPassword = async () => {
    setErrorMsg('');
    setSuccessMsg('');
    setNeedsConfirmationEmail('');
    setIframeLoginNotice('');

    const cleanEmail = email.trim();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setErrorMsg('Digite seu e-mail acima para receber o link de redefinição de senha.');
      return;
    }

    if (!supabase) {
      return;
    }

    setLoadingReset(true);
    try {
      const {error} = await supabase.auth.resetPasswordForEmail(cleanEmail, {
        redirectTo: getRedirectUrl(),
      });
      if (error) {
        setErrorMsg(mapSupabaseAuthError(error).message);
        return;
      }
      setSuccessMsg(
        `Enviamos um link para criar uma nova senha para ${cleanEmail}. Abra seu e-mail e toque no link.`
      );
    } catch (err) {
      setErrorMsg(mapSupabaseAuthError(err).message);
    } finally {
      setLoadingReset(false);
    }
  };

  const handleResendConfirmation = async () => {
    if (!supabase || !needsConfirmationEmail) return;
    setErrorMsg('');
    setSuccessMsg('');
    setLoadingResend(true);

    try {
      const {error} = await supabase.auth.resend({
        type: 'signup',
        email: needsConfirmationEmail,
        options: {
          emailRedirectTo: getRedirectUrl(),
        },
      });
      if (error) {
        setErrorMsg(mapSupabaseAuthError(error).message);
        return;
      }
      setSuccessMsg(
        `Enviamos um novo e-mail de confirmação para ${needsConfirmationEmail}. Abra o link para ativar sua conta.`
      );
      setNeedsConfirmationEmail('');
    } catch (err) {
      setErrorMsg(mapSupabaseAuthError(err).message);
    } finally {
      setLoadingResend(false);
    }
  };

  const busy = !configured || loadingGoogle || loadingSubmit || loadingReset || loadingResend;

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
              Seus recebimentos e notas ficam só na sua conta. As notas mostram seu CPF; ninguém além de você vê esses dados. Para melhorar o app, registramos apenas seu e-mail, a data de cadastro, quantas vezes você acessa e, se veio de um anúncio, qual foi.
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

          {/* Botão principal: Entrar com Google */}
          <div className="mt-6">
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={busy}
              className="inline-flex min-h-[52px] w-full items-center justify-center gap-3 rounded-2xl border border-slate-300 bg-white px-5 py-3 text-base font-bold text-slate-800 shadow-xs transition-colors hover:bg-slate-50 disabled:opacity-60"
            >
              {loadingGoogle ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin text-[#6D28D9]" aria-hidden="true" />
                  <span>Conectando ao Google...</span>
                </>
              ) : (
                <>
                  <GoogleIcon />
                  <span>Entrar com Google</span>
                </>
              )}
            </button>

            {iframeLoginNotice && (
              <div
                role="status"
                className="mt-3 flex items-start gap-2.5 rounded-2xl border border-violet-200 bg-violet-50 p-3.5 text-sm font-semibold text-[#5B21B6]"
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{iframeLoginNotice}</span>
              </div>
            )}
          </div>

          {/* Divisor */}
          <div className="my-5 flex items-center gap-3" aria-hidden="true">
            <div className="h-px flex-1 bg-[#E9E5F2]" />
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">ou</span>
            <div className="h-px flex-1 bg-[#E9E5F2]" />
          </div>

          {/* Abas Entrar / Criar conta */}
          <div
            role="tablist"
            aria-label="Modo de acesso por e-mail e senha"
            className="grid grid-cols-2 gap-1.5 rounded-2xl bg-[#FAF9FC] p-1 border border-[#E9E5F2]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'login'}
              onClick={() => switchTab('login')}
              className={`min-h-[44px] rounded-xl px-3 text-sm font-bold transition-colors ${
                tab === 'login'
                  ? 'bg-white text-[#6D28D9] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Entrar
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'signup'}
              onClick={() => switchTab('signup')}
              className={`min-h-[44px] rounded-xl px-3 text-sm font-bold transition-colors ${
                tab === 'signup'
                  ? 'bg-white text-[#6D28D9] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Criar conta
            </button>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="mt-4 space-y-2.5 rounded-2xl border border-red-200 bg-red-50 p-3.5 text-sm font-semibold text-red-800"
            >
              <div className="flex items-start gap-2">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{errorMsg}</span>
              </div>
              {needsConfirmationEmail && (
                <button
                  type="button"
                  onClick={handleResendConfirmation}
                  disabled={loadingResend}
                  className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-xl border border-red-300 bg-white px-3.5 py-1.5 text-xs font-bold text-red-800 hover:bg-red-100 disabled:opacity-60"
                >
                  {loadingResend && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
                  <span>Reenviar e-mail</span>
                </button>
              )}
            </div>
          )}

          {successMsg && (
            <div
              role="status"
              className="mt-4 flex items-start gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-semibold text-emerald-900"
            >
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" aria-hidden="true" />
              <p>{successMsg}</p>
            </div>
          )}

          <form onSubmit={handleEmailAuthSubmit} noValidate className="mt-4 space-y-3.5">
            <div>
              <label htmlFor="auth-email" className="block text-sm font-bold text-slate-800">
                E-mail
              </label>
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="seuemail@exemplo.com"
                className="mt-1.5 min-h-[48px] w-full rounded-2xl border border-slate-300 px-4 text-base text-slate-900 placeholder:text-slate-400 focus:border-[#6D28D9] focus:outline-none focus:ring-2 focus:ring-violet-200"
              />
            </div>

            <div>
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="auth-password" className="block text-sm font-bold text-slate-800">
                  Senha
                </label>
                {tab === 'login' && (
                  <button
                    type="button"
                    onClick={handleForgotPassword}
                    disabled={busy}
                    className="text-xs font-bold text-[#6D28D9] hover:underline disabled:opacity-60"
                  >
                    {loadingReset ? 'Enviando...' : 'Esqueci minha senha'}
                  </button>
                )}
              </div>
              <div className="relative mt-1.5">
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={tab === 'login' ? 'current-password' : 'new-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={tab === 'login' ? 'Sua senha' : 'Mínimo 8 caracteres'}
                  className="min-h-[48px] w-full rounded-2xl border border-slate-300 px-4 pr-12 text-base text-slate-900 placeholder:text-slate-400 focus:border-[#6D28D9] focus:outline-none focus:ring-2 focus:ring-violet-200"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-xl p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
                >
                  {showPassword ? (
                    <EyeOff className="h-5 w-5" aria-hidden="true" />
                  ) : (
                    <Eye className="h-5 w-5" aria-hidden="true" />
                  )}
                </button>
              </div>

              {tab === 'signup' && (
                <div className="mt-2 space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="text-slate-600">
                      Use pelo menos 8 caracteres, misturando letras e números.
                    </span>
                    {password.length > 0 && (
                      <span
                        className={
                          strength.label === 'Forte'
                            ? 'text-emerald-700'
                            : strength.label === 'Média'
                              ? 'text-amber-700'
                              : 'text-red-700'
                        }
                      >
                        Força: {strength.label}
                      </span>
                    )}
                  </div>
                </div>
              )}
            </div>

            {tab === 'signup' && (
              <div>
                <label
                  htmlFor="auth-confirm-password"
                  className="block text-sm font-bold text-slate-800"
                >
                  Confirmar senha
                </label>
                <input
                  id="auth-confirm-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repita a senha"
                  className="mt-1.5 min-h-[48px] w-full rounded-2xl border border-slate-300 px-4 text-base text-slate-900 placeholder:text-slate-400 focus:border-[#6D28D9] focus:outline-none focus:ring-2 focus:ring-violet-200"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-[#6D28D9] px-5 py-3 text-base font-bold text-white transition-colors hover:bg-[#5B21B6] disabled:opacity-60"
            >
              {loadingSubmit ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                  <span>{tab === 'login' ? 'Entrando...' : 'Criando conta...'}</span>
                </>
              ) : tab === 'login' ? (
                <>
                  <LogIn className="h-5 w-5" aria-hidden="true" />
                  <span>Entrar</span>
                </>
              ) : (
                <>
                  <UserPlus className="h-5 w-5" aria-hidden="true" />
                  <span>Criar conta</span>
                </>
              )}
            </button>
          </form>
        </div>

        <AppFooter />
      </div>
    </div>
  );
};
