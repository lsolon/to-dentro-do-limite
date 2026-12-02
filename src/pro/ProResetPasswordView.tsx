import React, {useState} from 'react';
import {supabase} from '../lib/supabase';
import {mapSupabaseAuthError, validatePasswordStrength} from '../utils/auth';
import {ProIcon} from './ProIcon';

interface ProResetPasswordViewProps {
  userEmail?: string;
  onSuccess: () => void;
  onCancelToLogin: () => Promise<void>;
}

export const ProResetPasswordView: React.FC<ProResetPasswordViewProps> = ({
  userEmail,
  onSuccess,
  onCancelToLogin,
}) => {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const strength = validatePasswordStrength(password);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!strength.valid) {
      setErrorMsg('Use pelo menos 8 caracteres, misturando letras e números.');
      return;
    }

    if (password !== confirmPassword) {
      setErrorMsg('As senhas não coincidem.');
      return;
    }

    if (!supabase) {
      setErrorMsg('Não foi possível entrar agora. Tente de novo.');
      return;
    }

    setLoading(true);
    try {
      const {error} = await supabase.auth.updateUser({password});
      if (error) {
        setErrorMsg(mapSupabaseAuthError(error).message);
        return;
      }
      onSuccess();
    } catch (err) {
      setErrorMsg(mapSupabaseAuthError(err).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="pro-theme min-h-screen bg-[var(--pro-bg)] px-4 py-8 text-[var(--pro-text)] sm:py-12">
      <div className="mx-auto max-w-md space-y-6">
        <div className="rounded-2xl border border-[var(--pro-border)] bg-[var(--pro-card)] p-6 sm:p-8">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--pro-surface-2)] text-[#5300B7]">
              <ProIcon name="key" className="text-[24px]" />
            </div>
            <div>
              <h1 className="font-pro-display text-2xl font-bold tracking-tight text-[var(--pro-text)]">
                Criar nova senha
              </h1>
              <p className="text-sm font-medium text-[#6A509D]">
                {userEmail ? userEmail : 'Tô Dentro do Limite'}
              </p>
            </div>
          </div>

          <p className="mt-4 text-sm leading-relaxed text-[var(--pro-text-muted)]">
            Defina uma nova senha para acessar sua conta sem precisar de link por e-mail.
          </p>

          {errorMsg && (
            <div
              role="alert"
              className="mt-4 flex items-start gap-2 rounded-xl border border-[#BA1A1A]/30 bg-[#FFDAD6] p-3.5 text-sm font-semibold text-[#BA1A1A]"
            >
              <ProIcon name="error" className="mt-0.5 text-[18px] shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="pro-reset-password"
                className="block text-sm font-semibold text-[var(--pro-text)]"
              >
                Nova senha
              </label>
              <div className="relative mt-1.5">
                <input
                  id="pro-reset-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Mínimo 8 caracteres"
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
              <p
                className={`mt-2 text-xs font-medium ${
                  strength.valid ? 'text-[#047857]' : 'text-[var(--pro-text-muted)]'
                }`}
              >
                Use pelo menos 8 caracteres, misturando letras e números.
              </p>
            </div>

            <div>
              <label
                htmlFor="pro-reset-password-confirm"
                className="block text-sm font-semibold text-[var(--pro-text)]"
              >
                Confirmar nova senha
              </label>
              <input
                id="pro-reset-password-confirm"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Repita a nova senha"
                className="pro-transition mt-1.5 min-h-[46px] w-full rounded-xl border border-[var(--pro-border)] bg-[var(--pro-card)] px-3.5 text-base text-[var(--pro-text)] placeholder:text-[var(--pro-outline)] focus:border-[#5300B7] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="pro-transition inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#6D28D9] px-5 py-3 text-base font-semibold text-white hover:bg-[#5300B7] disabled:opacity-60"
            >
              <span>{loading ? 'Salvando nova senha...' : 'Salvar nova senha'}</span>
            </button>

            <button
              type="button"
              disabled={loading}
              onClick={() => void onCancelToLogin()}
              className="pro-transition inline-flex min-h-[44px] w-full items-center justify-center rounded-xl border border-[var(--pro-border)] px-4 py-2 text-sm font-semibold text-[var(--pro-text-muted)] hover:bg-[var(--pro-surface-1)]"
            >
              Voltar para a tela de entrada
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
