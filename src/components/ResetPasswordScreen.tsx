import React, {useState} from 'react';
import {AlertCircle, CheckCircle2, Eye, EyeOff, KeyRound, Loader2} from 'lucide-react';
import {supabase} from '../lib/supabase';
import {mapSupabaseAuthError, validatePasswordStrength} from '../utils/auth';
import {AppFooter} from './AppFooter';

interface ResetPasswordScreenProps {
  userEmail?: string;
  onSuccess: () => void;
  onCancelToLogin: () => Promise<void>;
}

export const ResetPasswordScreen: React.FC<ResetPasswordScreenProps> = ({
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
    <div className="min-h-screen bg-[#FAF9FC] px-4 py-8 text-slate-900 sm:py-12">
      <div className="mx-auto max-w-md">
        <div className="rounded-3xl border border-[#E9E5F2] bg-white p-6 shadow-sm sm:p-8">
          <div className="flex items-center gap-3">
            <img src={`${import.meta.env.BASE_URL}icon.svg`} alt="" className="h-12 w-12 rounded-2xl" />
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
                Criar nova senha
              </h1>
              <p className="text-sm font-semibold text-[#6D28D9]">
                {userEmail ? userEmail : 'Tô Dentro do Limite'}
              </p>
            </div>
          </div>

          <p className="mt-4 text-sm leading-relaxed text-slate-600">
            Defina uma nova senha para acessar sua conta sem precisar de link por e-mail.
          </p>

          {errorMsg && (
            <div
              role="alert"
              className="mt-4 flex items-start gap-2 rounded-2xl border border-red-200 bg-red-50 p-3.5 text-sm font-semibold text-red-800"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
            <div>
              <label htmlFor="reset-password" className="block text-sm font-bold text-slate-800">
                Nova senha
              </label>
              <div className="relative mt-1.5">
                <input
                  id="reset-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Mínimo 8 caracteres"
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
              <div className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                <CheckCircle2
                  className={`h-3.5 w-3.5 shrink-0 ${
                    strength.valid ? 'text-emerald-600' : 'text-slate-400'
                  }`}
                  aria-hidden="true"
                />
                <span>Use pelo menos 8 caracteres, misturando letras e números.</span>
              </div>
            </div>

            <div>
              <label
                htmlFor="reset-password-confirm"
                className="block text-sm font-bold text-slate-800"
              >
                Confirmar nova senha
              </label>
              <input
                id="reset-password-confirm"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Repita a nova senha"
                className="mt-1.5 min-h-[48px] w-full rounded-2xl border border-slate-300 px-4 text-base text-slate-900 placeholder:text-slate-400 focus:border-[#6D28D9] focus:outline-none focus:ring-2 focus:ring-violet-200"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-[#6D28D9] px-5 py-3 text-base font-bold text-white transition-colors hover:bg-[#5B21B6] disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                  <span>Salvando nova senha...</span>
                </>
              ) : (
                <>
                  <KeyRound className="h-5 w-5" aria-hidden="true" />
                  <span>Salvar nova senha</span>
                </>
              )}
            </button>

            <button
              type="button"
              disabled={loading}
              onClick={() => void onCancelToLogin()}
              className="inline-flex min-h-[44px] w-full items-center justify-center rounded-2xl border border-slate-200 px-4 py-2 text-sm font-bold text-slate-600 hover:bg-slate-50"
            >
              Voltar para a tela de entrada
            </button>
          </form>
        </div>

        <AppFooter />
      </div>
    </div>
  );
};
