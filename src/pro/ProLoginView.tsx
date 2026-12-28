import React, {useEffect, useState} from 'react';
import {isSupabaseConfigured, supabase} from '../lib/supabase';
import {
  isRunningInIframe,
  mapSupabaseAuthError,
  markAdminHashBeforeRedirect,
  validatePasswordStrength,
} from '../utils/auth';
import {ehNavegadorDeRedeSocial} from '../utils/origem';
import {ProIcon} from './ProIcon';

type AuthTab = 'login' | 'signup';

interface ProLoginViewProps {
  initialTab?: AuthTab;
  onBackToLanding?: () => void;
}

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

export const ProLoginView: React.FC<ProLoginViewProps> = ({
  initialTab = 'login',
  onBackToLanding,
}) => {
  const configured = isSupabaseConfigured();

  const [tab, setTab] = useState<AuthTab>(initialTab);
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

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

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

    if (!supabase) return;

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

    if (!supabase) return;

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

    if (!supabase) return;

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
    <div className="pro-theme min-h-screen bg-[var(--pro-bg)] px-4 py-8 text-[var(--pro-text)] sm:py-12">
      <div className="mx-auto max-w-md space-y-6">
        {onBackToLanding && (
          <div>
            <button
              type="button"
              onClick={onBackToLanding}
              className="pro-transition inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-2 text-sm font-semibold text-[var(--pro-text-muted)] hover:text-[#5300B7]"
            >
              <ProIcon name="arrow_back" className="text-[18px]" />
              <span>Voltar para a página inicial</span>
            </button>
          </div>
        )}

        <div className="rounded-2xl border border-[var(--pro-border)] bg-[var(--pro-card)] p-6 sm:p-8">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--pro-surface-2)] text-[#5300B7]">
              <ProIcon name="check_circle" className="text-[28px]" filled />
            </div>
            <div>
              <h1 className="font-pro-display text-2xl font-bold tracking-tight text-[var(--pro-text)]">
                Tô Dentro do Limite
              </h1>
              <p className="text-sm font-medium text-[#6A509D]">Conta pessoal e protegida</p>
            </div>
          </div>

          <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-[var(--pro-border)] bg-[var(--pro-surface-1)] p-4 text-sm leading-relaxed text-[var(--pro-text)]">
            <ProIcon name="lock" className="mt-0.5 text-[18px] shrink-0 text-[#5300B7]" />
            <p>
              Seus recebimentos e notas ficam só na sua conta. As notas mostram seu CPF; ninguém
              além de você vê esses dados. Para melhorar o app, registramos apenas seu e-mail, a data de cadastro, quantas vezes você acessa e, se veio de um anúncio, qual foi.
            </p>
          </div>

          {!configured && (
            <div
              role="status"
              className="mt-4 rounded-xl border border-[#B45309]/40 bg-[#FFFBEB] p-3.5 text-sm text-[#B45309]"
            >
              <strong>Configuração pendente:</strong> defina <code>VITE_SUPABASE_URL</code> e{' '}
              <code>VITE_SUPABASE_PUBLISHABLE_KEY</code> nas variáveis de ambiente para conectar sua
              conta.
            </div>
          )}

          {/* Botão principal: Entrar com Google */}
          {ehNavegadorDeRedeSocial(navigator.userAgent) && (
            <p role="status" className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-900">
              Você está no navegador do Instagram ou do Facebook, e o Google não deixa entrar por aqui. Use{' '}
              <strong>e-mail e senha</strong>, ou abra esta página no Chrome ou no Safari pelo menu do canto.
            </p>
          )}
          <div className="mt-6">
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={busy}
              className="pro-transition inline-flex min-h-[48px] w-full items-center justify-center gap-3 rounded-xl border border-[var(--pro-border)] bg-white px-5 py-3 text-base font-semibold text-[#1D1A24] hover:bg-[var(--pro-surface-1)] disabled:opacity-60"
            >
              {loadingGoogle ? (
                <>
                  <ProIcon name="progress_activity" className="animate-spin text-[20px] text-[#5300B7]" />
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
                className="mt-3 flex items-start gap-2.5 rounded-xl border border-[var(--pro-border)] bg-[var(--pro-surface-1)] p-3.5 text-sm font-medium text-[#5300B7]"
              >
                <ProIcon name="check_circle" className="mt-0.5 text-[18px] shrink-0" />
                <span>{iframeLoginNotice}</span>
              </div>
            )}
          </div>

          {/* Divisor */}
          <div className="my-5 flex items-center gap-3" aria-hidden="true">
            <div className="h-px flex-1 bg-[var(--pro-border)]" />
            <span className="text-xs font-semibold uppercase tracking-wider text-[var(--pro-text-muted)]">
              ou
            </span>
            <div className="h-px flex-1 bg-[var(--pro-border)]" />
          </div>

          {/* Abas Entrar / Criar conta */}
          <div
            role="tablist"
            aria-label="Modo de acesso por e-mail e senha"
            className="grid grid-cols-2 gap-1.5 rounded-xl border border-[var(--pro-border)] bg-[var(--pro-surface-1)] p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'login'}
              onClick={() => switchTab('login')}
              className={`pro-transition min-h-[42px] rounded-xl px-3 text-sm font-semibold ${
                tab === 'login'
                  ? 'bg-[var(--pro-card)] text-[#5300B7] border border-[var(--pro-border)]'
                  : 'text-[var(--pro-text-muted)] hover:text-[var(--pro-text)]'
              }`}
            >
              Entrar
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'signup'}
              onClick={() => switchTab('signup')}
              className={`pro-transition min-h-[42px] rounded-xl px-3 text-sm font-semibold ${
                tab === 'signup'
                  ? 'bg-[var(--pro-card)] text-[#5300B7] border border-[var(--pro-border)]'
                  : 'text-[var(--pro-text-muted)] hover:text-[var(--pro-text)]'
              }`}
            >
              Criar conta
            </button>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="mt-4 space-y-2.5 rounded-xl border border-[#BA1A1A]/30 bg-[#FFDAD6] p-3.5 text-sm font-semibold text-[#BA1A1A]"
            >
              <div className="flex items-start gap-2">
                <ProIcon name="error" className="mt-0.5 text-[18px] shrink-0" />
                <span>{errorMsg}</span>
              </div>
              {needsConfirmationEmail && (
                <button
                  type="button"
                  onClick={handleResendConfirmation}
                  disabled={loadingResend}
                  className="inline-flex min-h-[38px] items-center justify-center gap-2 rounded-xl border border-[#BA1A1A]/40 bg-white px-3.5 py-1.5 text-xs font-semibold text-[#BA1A1A] hover:bg-white/80 disabled:opacity-60"
                >
                  <span>{loadingResend ? 'Reenviando...' : 'Reenviar e-mail'}</span>
                </button>
              )}
            </div>
          )}

          {successMsg && (
            <div
              role="status"
              className="mt-4 flex items-start gap-2.5 rounded-xl border border-[#047857]/30 bg-[#ECFDF5] p-4 text-sm font-semibold text-[#047857]"
            >
              <ProIcon name="check_circle" className="mt-0.5 text-[18px] shrink-0" />
              <p>{successMsg}</p>
            </div>
          )}

          <form onSubmit={handleEmailAuthSubmit} noValidate className="mt-4 space-y-4">
            <div>
              <label
                htmlFor="pro-auth-email"
                className="block text-sm font-semibold text-[var(--pro-text)]"
              >
                E-mail
              </label>
              <input
                id="pro-auth-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="seuemail@exemplo.com"
                className="pro-transition mt-1.5 min-h-[46px] w-full rounded-xl border border-[var(--pro-border)] bg-[var(--pro-card)] px-3.5 text-base text-[var(--pro-text)] placeholder:text-[var(--pro-outline)] focus:border-[#5300B7] focus:outline-none"
              />
            </div>

            <div>
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="pro-auth-password"
                  className="block text-sm font-semibold text-[var(--pro-text)]"
                >
                  Senha
                </label>
                {tab === 'login' && (
                  <button
                    type="button"
                    onClick={handleForgotPassword}
                    disabled={busy}
                    className="text-xs font-semibold text-[#5300B7] hover:underline disabled:opacity-60"
                  >
                    {loadingReset ? 'Enviando...' : 'Esqueci minha senha'}
                  </button>
                )}
              </div>
              <div className="relative mt-1.5">
                <input
                  id="pro-auth-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={tab === 'login' ? 'current-password' : 'new-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={tab === 'login' ? 'Sua senha' : 'Mínimo 8 caracteres'}
                  className="pro-transition min-h-[46px] w-full rounded-xl border border-[var(--pro-border)] bg-[var(--pro-card)] px-3.5 pr-11 text-base text-[var(--pro-text)] placeholder:text-[var(--pro-outline)] focus:border-[#5300B7] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-xl p-1.5 text-[var(--pro-text-muted)] hover:bg-[var(--pro-surface-1)]"
                >
                  <ProIcon name={showPassword ? 'visibility_off' : 'visibility'} className="text-[20px]" />
                </button>
              </div>

              {tab === 'signup' && (
                <div className="mt-2 flex items-center justify-between gap-2 text-xs font-medium">
                  <span className="text-[var(--pro-text-muted)]">
                    Use pelo menos 8 caracteres, misturando letras e números.
                  </span>
                  {password.length > 0 && (
                    <span
                      className={
                        strength.label === 'Forte'
                          ? 'text-[#047857]'
                          : strength.label === 'Média'
                            ? 'text-[#B45309]'
                            : 'text-[#BA1A1A]'
                      }
                    >
                      Força: {strength.label}
                    </span>
                  )}
                </div>
              )}
            </div>

            {tab === 'signup' && (
              <div>
                <label
                  htmlFor="pro-auth-confirm-password"
                  className="block text-sm font-semibold text-[var(--pro-text)]"
                >
                  Confirmar senha
                </label>
                <input
                  id="pro-auth-confirm-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repita a senha"
                  className="pro-transition mt-1.5 min-h-[46px] w-full rounded-xl border border-[var(--pro-border)] bg-[var(--pro-card)] px-3.5 text-base text-[var(--pro-text)] placeholder:text-[var(--pro-outline)] focus:border-[#5300B7] focus:outline-none"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="pro-transition inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#6D28D9] px-5 py-3 text-base font-semibold text-white hover:bg-[#5300B7] disabled:opacity-60"
            >
              <span>
                {loadingSubmit
                  ? tab === 'login'
                    ? 'Entrando...'
                    : 'Criando conta...'
                  : tab === 'login'
                    ? 'Entrar'
                    : 'Criar conta'}
              </span>
            </button>
          </form>
        </div>

        <footer className="pb-4 text-center text-xs text-[var(--pro-text-muted)]">
          <p>Este app ajuda a organizar seus recebimentos. Não substitui orientação de um contador.</p>
          <p className="mt-1 font-medium">Feito por App Routine Tech</p>
        </footer>
      </div>
    </div>
  );
};
