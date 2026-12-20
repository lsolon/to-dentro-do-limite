import React, {useRef, useState} from 'react';
import {
  AlertTriangle,
  Bell,
  CloudUpload,
  Download,
  Loader2,
  Lock,
  LogOut,
  Moon,
  Plus,
  RotateCcw,
  Shield,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  DEFAULT_IRPF_MENSAL,
  DEFAULT_LIMITES_MEI,
  DEFAULT_SETTINGS,
  PROFESSIONS,
} from '../constants/professions';
import {requestBrowserNotificationPermission} from '../services/notifications';
import {exportBackupJSON, parseBackupJSON} from '../services/storage';
import type {AppData, AppSettings, ProfessionId, RegimeOption, UserProfile} from '../types';
import {getCbsIbsRateForYear, getActiveRegimesForProfile} from '../utils/calculations';
import {formatBRL} from '../utils/format';
import {usePlano} from '../contexts/PlanoContext';
import {AdminPlanSegmentedControl} from './AdminPlanViewSwitcher';
import {PWAInstallButton} from './PWAInstallButton';
import {SubscriptionSection} from './SubscriptionSection';

interface SettingsViewProps {
  data: AppData;
  userEmail?: string;
  pendingSyncCount?: number;
  hasLegacyLocalData?: boolean;
  variant?: 'free' | 'pro';
  isPro?: boolean;
  onRequestProUpgrade?: (featureLabel: string) => void;
  darkMode?: boolean;
  onToggleDarkMode?: () => void;
  onUpdateProfile: (profile: UserProfile) => void;
  onUpdateSettings: (settings: AppSettings) => void;
  onRestoreBackup: (data: AppData) => void;
  onWipeAllData: () => void;
  onSignOutAndClearDevice: () => Promise<void>;
  onDeleteAccount: () => Promise<void>;
  onOpenMigrationPrompt?: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  data,
  userEmail,
  pendingSyncCount = 0,
  hasLegacyLocalData = false,
  variant = 'free',
  isPro = true,
  onRequestProUpgrade,
  darkMode = false,
  onToggleDarkMode,
  onUpdateProfile,
  onUpdateSettings,
  onRestoreBackup,
  onWipeAllData,
  onSignOutAndClearDevice,
  onDeleteAccount,
  onOpenMigrationPrompt,
}) => {
  const {profile, settings} = data;
  const [newYearStr, setNewYearStr] = useState('2029');
  const [newLimitStr, setNewLimitStr] = useState('140000');
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [confirmWipe, setConfirmWipe] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [deleteAccountStep, setDeleteAccountStep] = useState<0 | 1 | 2>(0);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [accountError, setAccountError] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const {isAdmin, planoReal, planoVisualizado, resetPlanoVisualizado} = usePlano();
  const sortedYears = Object.keys(settings.limitesMEI).sort();
  const irpfTable =
    settings.irpfMensal && Object.keys(settings.irpfMensal).length > 0
      ? settings.irpfMensal
      : DEFAULT_IRPF_MENSAL;
  const sortedIrpfYears = Object.keys(irpfTable).sort();
  const activeRegimes = getActiveRegimesForProfile(profile);

  const handleToggleRegime = (reg: RegimeOption) => {
    const exists = activeRegimes.includes(reg);
    let nextRegimes: RegimeOption[];
    if (exists) {
      if (activeRegimes.length <= 1) {
        setStatusMessage('Mantenha pelo menos um regime selecionado.');
        return;
      }
      nextRegimes = activeRegimes.filter((r) => r !== reg);
    } else {
      const order: RegimeOption[] = ['nano', 'mei', 'pf'];
      nextRegimes = order.filter((r) => r === reg || activeRegimes.includes(r));
    }

    const nextIsMEI =
      nextRegimes.includes('mei') && !nextRegimes.includes('nano')
        ? true
        : nextRegimes.includes('nano') && !nextRegimes.includes('mei')
          ? false
          : profile.isMEI;

    onUpdateProfile({
      ...profile,
      isMEI: nextIsMEI,
      regimes: nextRegimes,
    });
  };

  const handleIrpfChange = (
    yearKey: string,
    field: 'isencaoAte' | 'reducaoAte',
    valueStr: string
  ) => {
    const num = Number(valueStr);
    if (!Number.isFinite(num) || num < 0) return;
    const current = irpfTable[yearKey] ?? {isencaoAte: 5000, reducaoAte: 7350};
    const nextRow = {
      ...current,
      [field]: num,
    };
    if (nextRow.reducaoAte < nextRow.isencaoAte) {
      nextRow.reducaoAte = nextRow.isencaoAte;
    }
    onUpdateSettings({
      ...settings,
      irpfMensal: {
        ...irpfTable,
        [yearKey]: nextRow,
      },
    });
  };

  const handleLimitChange = (yearKey: string, valueStr: string) => {
    const num = Number(valueStr);
    if (!Number.isFinite(num) || num < 0) return;
    onUpdateSettings({
      ...settings,
      limitesMEI: {
        ...settings.limitesMEI,
        [yearKey]: num,
      },
    });
  };

  const handleAddYearLimit = (e: React.FormEvent) => {
    e.preventDefault();
    const y = newYearStr.trim();
    const limit = Number(newLimitStr);
    if (!/^\d{4}$/.test(y) || !Number.isFinite(limit) || limit <= 0) {
      setStatusMessage('Informe um ano com 4 dígitos e um valor de limite válido.');
      return;
    }
    onUpdateSettings({
      ...settings,
      limitesMEI: {
        ...settings.limitesMEI,
        [y]: limit,
      },
    });
    setStatusMessage(`Limite de ${y} salvo!`);
  };

  const handleToggleNotifications = async () => {
    if (!settings.notificationsEnabled) {
      const perm = await requestBrowserNotificationPermission();
      if (perm === 'granted') {
        onUpdateSettings({...settings, notificationsEnabled: true});
        setStatusMessage('Alertas no navegador ativados!');
      } else {
        setStatusMessage(
          'Seu navegador não liberou notificações. Você continuará vendo os avisos aqui dentro do app.'
        );
      }
    } else {
      onUpdateSettings({...settings, notificationsEnabled: false});
      setStatusMessage('Alertas no navegador desativados.');
    }
  };

  const handleExportJSON = () => {
    const content = exportBackupJSON(data);
    const blob = new Blob([content], {type: 'application/json;charset=utf-8'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `backup-to-dentro-do-limite-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setStatusMessage('Backup JSON baixado!');
  };

  const handleImportJSON = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const restored = parseBackupJSON(text);
      onRestoreBackup(restored);
      setStatusMessage('Backup restaurado com sucesso!');
    } catch {
      setStatusMessage('Não foi possível ler este arquivo de backup. Verifique se é um JSON válido.');
    } finally {
      e.target.value = '';
    }
  };

  const handleResetDefaults = () => {
    onUpdateSettings({
      ...settings,
      limitesMEI: {...DEFAULT_LIMITES_MEI},
      irpfMensal: {...DEFAULT_IRPF_MENSAL},
      cbsIbsRatePercent: undefined,
      meiDasMonthly: DEFAULT_SETTINGS.meiDasMonthly,
    });
    setStatusMessage('Valores padrão restaurados.');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
          Configurações
        </h1>
        <p className="mt-1 text-base text-slate-600">
          Ajuste seu perfil, ano de referência, tabela de limites e valores de imposto.
        </p>
      </div>

      {statusMessage && (
        <div
          role="status"
          className="rounded-2xl border border-violet-200 bg-violet-50 px-4 py-3 text-sm font-bold text-[#5B21B6]"
        >
          {statusMessage}
        </div>
      )}

      {/* Assinatura */}
      <SubscriptionSection variant={variant} />

      {/* Administrador (no mobile, dentro de Ajustes) */}
      {isAdmin && (
        <section
          aria-labelledby="admin-view-as-heading"
          className={
            variant === 'pro'
              ? 'md:hidden rounded-2xl border border-[var(--pro-border)] bg-[var(--pro-card)] p-5'
              : 'md:hidden rounded-3xl border border-[#E9E5F2] bg-white p-5 shadow-sm'
          }
        >
          <div className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-[#6D28D9]" aria-hidden="true" />
            <h2
              id="admin-view-as-heading"
              className={
                variant === 'pro'
                  ? 'font-pro-display text-lg font-bold text-[var(--pro-text)]'
                  : 'text-lg font-extrabold text-slate-900'
              }
            >
              Administrador
            </h2>
          </div>

          <p
            className={`mt-1 text-sm ${
              variant === 'pro' ? 'text-[var(--pro-text-muted)]' : 'text-slate-600'
            }`}
          >
            Alterne a visualização entre o plano Pro e o plano Grátis sem alterar sua assinatura no
            banco.
          </p>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <AdminPlanSegmentedControl variant={variant} />
            {planoVisualizado !== planoReal && (
              <button
                type="button"
                onClick={resetPlanoVisualizado}
                className={
                  variant === 'pro'
                    ? 'min-h-[38px] rounded-xl border border-[var(--pro-border)] bg-[var(--pro-surface-1)] px-3 text-xs font-semibold text-[var(--pro-text)]'
                    : 'min-h-[38px] rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold text-slate-700'
                }
              >
                Voltar ao real
              </button>
            )}
          </div>
        </section>
      )}

      {/* Aparência (claro/escuro no Pro) */}
      {variant === 'pro' && onToggleDarkMode && (
        <section className="rounded-2xl border border-[var(--pro-border)] bg-[var(--pro-card)] p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              {darkMode ? (
                <Moon className="mt-0.5 h-5 w-5 text-[#6D28D9]" aria-hidden="true" />
              ) : (
                <Sun className="mt-0.5 h-5 w-5 text-[#6D28D9]" aria-hidden="true" />
              )}
              <div>
                <h2 className="font-pro-display text-lg font-bold text-[var(--pro-text)]">
                  Aparência
                </h2>
                <p className="text-sm text-[var(--pro-text-muted)]">
                  Escolha entre o tema claro ou escuro no aplicativo.
                </p>
              </div>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={darkMode}
              onClick={onToggleDarkMode}
              className="pro-transition min-h-[42px] rounded-xl border border-[var(--pro-border)] bg-[var(--pro-surface-1)] px-4 text-sm font-semibold text-[var(--pro-text)] hover:bg-[var(--pro-surface-2)]"
            >
              {darkMode ? 'Tema escuro ativo' : 'Tema claro ativo'}
            </button>
          </div>
        </section>
      )}

      {/* Perfil */}
      <section className="rounded-3xl border border-[#E9E5F2] bg-white p-5 shadow-sm sm:p-6">
        <h2 className="text-lg font-extrabold text-slate-900">Seu perfil</h2>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="cfg-name" className="block text-sm font-bold text-slate-700">
              Nome
            </label>
            <input
              id="cfg-name"
              type="text"
              value={profile.name}
              onChange={(e) => onUpdateProfile({...profile, name: e.target.value})}
              className="mt-1.5 min-h-[48px] w-full rounded-xl border border-slate-300 px-3.5 text-base text-slate-900"
            />
          </div>

          <div>
            <label htmlFor="cfg-prof" className="block text-sm font-bold text-slate-700">
              Profissão
            </label>
            <select
              id="cfg-prof"
              value={profile.profession}
              onChange={(e) =>
                onUpdateProfile({...profile, profession: e.target.value as ProfessionId})
              }
              className="mt-1.5 min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-900"
            >
              {PROFESSIONS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.emoji} {p.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[#FAF9FC] p-4">
          <div>
            <p className="text-base font-bold text-slate-900">Já sou MEI</p>
            <p className="text-sm text-slate-600">
              Quando ativado, o termômetro acompanha o limite do MEI em vez do limite do nanoempreendedor.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={profile.isMEI}
            onClick={() => onUpdateProfile({...profile, isMEI: !profile.isMEI})}
            className={`min-h-[44px] min-w-[84px] rounded-xl px-4 text-sm font-bold transition-colors ${
              profile.isMEI
                ? 'bg-[#6D28D9] text-white'
                : 'border border-slate-300 bg-white text-slate-700'
            }`}
          >
            {profile.isMEI ? 'Sim, MEI' : 'Não, Nano'}
          </button>
        </div>

        <div className="mt-4 rounded-2xl bg-[#FAF9FC] p-4">
          <p className="text-base font-bold text-slate-900">Regimes acompanhados no Início</p>
          <p className="text-sm text-slate-600">
            Marque os regimes que você quer acompanhar nas abas do painel Pro.
          </p>
          <div className="mt-3 flex flex-wrap gap-2.5">
            {(
              [
                {id: 'nano', label: 'Nanoempreendedor'},
                {id: 'mei', label: 'MEI'},
                {id: 'pf', label: 'Pessoa Física (Carnê-Leão)'},
              ] as Array<{id: RegimeOption; label: string}>
            ).map((opt) => {
              const checked = activeRegimes.includes(opt.id);
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="checkbox"
                  aria-checked={checked}
                  onClick={() => handleToggleRegime(opt.id)}
                  className={`min-h-[42px] rounded-xl border px-3.5 py-2 text-sm font-bold transition-colors ${
                    checked
                      ? 'border-[#6D28D9] bg-[#6D28D9] text-white'
                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Tabela de limites por ano e parâmetros editáveis */}
      <section className="rounded-3xl border border-[#E9E5F2] bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">Limites por ano (LC 238/2026)</h2>
            <p className="text-sm text-slate-600">
              O limite do nanoempreendedor é sempre a metade do limite do MEI. Os valores de 2027 e 2028
              estão na lei, mas ainda dependem do orçamento do governo.
            </p>
          </div>

          <button
            type="button"
            onClick={handleResetDefaults}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-1.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>Restaurar padrão</span>
          </button>
        </div>

        <div className="mt-4">
          <label htmlFor="cfg-ref-year" className="block text-sm font-bold text-slate-700">
            Ano de referência exibido no painel
          </label>
          <select
            id="cfg-ref-year"
            value={settings.referenceYear}
            onChange={(e) =>
              onUpdateSettings({...settings, referenceYear: Number(e.target.value)})
            }
            className="mt-1.5 min-h-[48px] w-full max-w-xs rounded-xl border border-slate-300 bg-white px-3.5 text-base font-bold text-slate-900"
          >
            {sortedYears.map((y) => (
              <option key={y} value={Number(y)}>
                {y}
              </option>
            ))}
          </select>
        </div>

        <div className="mt-5 space-y-3">
          {sortedYears.map((yearKey) => {
            const meiVal = settings.limitesMEI[yearKey] ?? 0;
            const nanoVal = meiVal / 2;
            return (
              <div
                key={yearKey}
                className="flex flex-col gap-3 rounded-2xl bg-[#FAF9FC] p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <span className="text-base font-extrabold text-slate-900">Ano {yearKey}</span>
                  <p className="text-sm text-slate-600">
                    Limite Nano (50%): <strong className="text-[#6D28D9]">{formatBRL(nanoVal)}</strong>
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <label htmlFor={`limit-${yearKey}`} className="text-sm font-semibold text-slate-700">
                    MEI (R$):
                  </label>
                  <input
                    id={`limit-${yearKey}`}
                    type="number"
                    min={1000}
                    step={1000}
                    value={meiVal}
                    onChange={(e) => handleLimitChange(yearKey, e.target.value)}
                    className="min-h-[44px] w-40 rounded-xl border border-slate-300 bg-white px-3 text-base font-bold text-slate-900 font-mono-nums"
                  />
                </div>
              </div>
            );
          })}
        </div>

        <form onSubmit={handleAddYearLimit} className="mt-4 flex flex-wrap items-end gap-3 border-t border-[#E9E5F2] pt-4">
          <div>
            <label htmlFor="add-year" className="block text-xs font-bold text-slate-600">
              Novo ano
            </label>
            <input
              id="add-year"
              type="text"
              maxLength={4}
              value={newYearStr}
              onChange={(e) => setNewYearStr(e.target.value)}
              className="mt-1 min-h-[44px] w-24 rounded-xl border border-slate-300 px-3 text-base font-bold text-slate-900"
            />
          </div>
          <div>
            <label htmlFor="add-limit" className="block text-xs font-bold text-slate-600">
              Limite MEI (R$)
            </label>
            <input
              id="add-limit"
              type="number"
              min={1000}
              step={1000}
              value={newLimitStr}
              onChange={(e) => setNewLimitStr(e.target.value)}
              className="mt-1 min-h-[44px] w-40 rounded-xl border border-slate-300 px-3 text-base font-bold text-slate-900"
            />
          </div>
          <button
            type="submit"
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-sm font-bold text-white hover:bg-slate-800"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Adicionar ano</span>
          </button>
        </form>

        {/* Faixas mensais editáveis do Carnê-Leão (IRPF mensal) */}
        <div className="mt-6 border-t border-[#E9E5F2] pt-5">
          <h3 className="text-base font-extrabold text-slate-900">
            Faixa mensal do Carnê-Leão (Pessoa Física)
          </h3>
          <p className="mt-0.5 text-sm text-slate-600">
            Valores de referência mensal para isenção e redução gradual do IRPF.
          </p>

          <div className="mt-3 space-y-3">
            {sortedIrpfYears.map((yearKey) => {
              const row = irpfTable[yearKey] ?? {isencaoAte: 5000, reducaoAte: 7350};
              return (
                <div
                  key={`irpf-${yearKey}`}
                  className="grid gap-3 rounded-2xl bg-[#FAF9FC] p-4 sm:grid-cols-3 sm:items-center"
                >
                  <div className="text-base font-extrabold text-slate-900">Ano {yearKey}</div>
                  <div>
                    <label
                      htmlFor={`irpf-isento-${yearKey}`}
                      className="block text-xs font-bold text-slate-600"
                    >
                      Isento até (R$/mês)
                    </label>
                    <input
                      id={`irpf-isento-${yearKey}`}
                      type="number"
                      min={0}
                      step={50}
                      value={row.isencaoAte}
                      onChange={(e) => handleIrpfChange(yearKey, 'isencaoAte', e.target.value)}
                      className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-300 bg-white px-3 text-base font-bold text-slate-900 font-mono-nums"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor={`irpf-reducao-${yearKey}`}
                      className="block text-xs font-bold text-slate-600"
                    >
                      Redução até (R$/mês)
                    </label>
                    <input
                      id={`irpf-reducao-${yearKey}`}
                      type="number"
                      min={0}
                      step={50}
                      value={row.reducaoAte}
                      onChange={(e) => handleIrpfChange(yearKey, 'reducaoAte', e.target.value)}
                      className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-300 bg-white px-3 text-base font-bold text-slate-900 font-mono-nums"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Parâmetros de imposto editáveis */}
      <section className="rounded-3xl border border-[#E9E5F2] bg-white p-5 shadow-sm sm:p-6">
        <h2 className="text-lg font-extrabold text-slate-900">Parâmetros de imposto do simulador</h2>
        <p className="mt-1 text-sm text-slate-600">
          Já vêm preenchidos com os valores do governo. Só mude se um contador indicar outro valor.
        </p>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="cfg-cbs-ibs" className="block text-sm font-bold text-slate-800">
              Novo imposto (CBS e IBS) em {settings.referenceYear} (%)
            </label>
            <input
              id="cfg-cbs-ibs"
              type="number"
              min={0}
              max={100}
              step={0.5}
              value={getCbsIbsRateForYear(settings, settings.referenceYear)}
              onChange={(e) => {
                const v = Number(e.target.value);
                if (Number.isFinite(v) && v >= 0 && v <= 100) {
                  onUpdateSettings({...settings, cbsIbsRatePercent: v});
                }
              }}
              className="mt-1.5 min-h-[48px] w-full rounded-xl border border-slate-300 px-3.5 text-lg font-bold text-slate-900 font-mono-nums"
            />
            <p className="mt-1 text-xs text-slate-500">
              {settings.cbsIbsRatePercent === undefined
                ? 'Valor do governo para o ano escolhido.'
                : 'Valor escolhido por você. Toque em "Restaurar padrão" (em Limites por ano) para voltar ao do governo.'}
            </p>
          </div>

          <div>
            <label htmlFor="cfg-das" className="block text-sm font-bold text-slate-800">
              Boleto mensal do MEI (DAS), em R$
            </label>
            <input
              id="cfg-das"
              type="number"
              min={0}
              step={0.01}
              value={settings.meiDasMonthly}
              onChange={(e) => {
                const v = Number(e.target.value);
                if (Number.isFinite(v) && v >= 0) {
                  onUpdateSettings({...settings, meiDasMonthly: v});
                }
              }}
              className="mt-1.5 min-h-[48px] w-full rounded-xl border border-slate-300 px-3.5 text-lg font-bold text-slate-900 font-mono-nums"
            />
            <p className="mt-1 text-xs text-slate-500">
              Em 2026: R$ 86,05 para quem presta serviço (R$ 81,05 de INSS + R$ 5,00 de ISS).
            </p>
          </div>
        </div>
      </section>

      {/* Alertas & PWA */}
      <section className="rounded-3xl border border-[#E9E5F2] bg-white p-5 shadow-sm sm:p-6">
        <h2 className="text-lg font-extrabold text-slate-900">Alertas e aplicativo no celular</h2>

        <div className="mt-4 space-y-3">
          {!isPro && onRequestProUpgrade ? (
            <button
              type="button"
              onClick={() =>
                onRequestProUpgrade('Notificações do navegador (avisos de 70%, 90% e 100%)')
              }
              className="flex w-full flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#DDD6FE] bg-white p-4 text-left hover:bg-violet-50/50"
            >
              <div className="flex items-start gap-3">
                <Bell className="mt-0.5 h-5 w-5 shrink-0 text-[#6D28D9]" aria-hidden="true" />
                <div>
                  <p className="text-base font-bold text-slate-900">Notificações do navegador</p>
                  <p className="text-sm text-slate-600">
                    Avisa ao atingir 70%, 90% e 100% do limite e lembra uma vez por mês.
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-violet-100 px-3 py-1 text-xs font-bold text-[#6D28D9]">
                <Lock className="h-3 w-3" aria-hidden="true" />
                <span>Pro</span>
              </span>
            </button>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#FAF9FC] p-4">
              <div className="flex items-start gap-3">
                <Bell className="mt-0.5 h-5 w-5 text-[#6D28D9]" aria-hidden="true" />
                <div>
                  <p className="text-base font-bold text-slate-900">Notificações do navegador</p>
                  <p className="text-sm text-slate-600">
                    Avisa ao atingir 70%, 90% e 100% do limite e lembra uma vez por mês.
                  </p>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={settings.notificationsEnabled}
                onClick={handleToggleNotifications}
                className={`min-h-[44px] min-w-[96px] rounded-xl px-4 text-sm font-bold ${
                  settings.notificationsEnabled
                    ? 'bg-[#6D28D9] text-white'
                    : 'border border-slate-300 bg-white text-slate-700'
                }`}
              >
                {settings.notificationsEnabled ? 'Ativado' : 'Ativar'}
              </button>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#FAF9FC] p-4">
            <div>
              <p className="text-base font-bold text-slate-900">Lembrete mensal dentro do app</p>
              <p className="text-sm text-slate-600">
                Mostra um aviso amigável no início de cada mês para lançar seus ganhos.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.monthlyReminderEnabled}
              onClick={() =>
                onUpdateSettings({
                  ...settings,
                  monthlyReminderEnabled: !settings.monthlyReminderEnabled,
                })
              }
              className={`min-h-[44px] min-w-[96px] rounded-xl px-4 text-sm font-bold ${
                settings.monthlyReminderEnabled
                  ? 'bg-[#6D28D9] text-white'
                  : 'border border-slate-300 bg-white text-slate-700'
              }`}
            >
              {settings.monthlyReminderEnabled ? 'Ativado' : 'Desativado'}
            </button>
          </div>

          <PWAInstallButton variant="card" theme={variant} />
        </div>
      </section>

      {/* Backup, Restauração e Apagar tudo */}
      <section className="rounded-3xl border border-[#E9E5F2] bg-white p-5 shadow-sm sm:p-6">
        <h2 className="text-lg font-extrabold text-slate-900">Seus dados e backup</h2>
        <p className="mt-1 text-sm text-slate-600">
          Seus lançamentos ficam guardados na sua conta, protegidos pelo seu login. Faça um backup em JSON sempre que quiser.
        </p>

        <div className="mt-4 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={handleExportJSON}
            className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl border border-slate-300 bg-white px-4 py-2.5 text-base font-bold text-slate-800 hover:bg-slate-50"
          >
            <Download className="h-5 w-5 text-[#6D28D9]" aria-hidden="true" />
            <span>Baixar backup (JSON)</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl border border-slate-300 bg-white px-4 py-2.5 text-base font-bold text-slate-800 hover:bg-slate-50"
          >
            <Upload className="h-5 w-5 text-[#6D28D9]" aria-hidden="true" />
            <span>Restaurar backup</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImportJSON}
            className="sr-only"
            aria-label="Selecionar arquivo JSON de backup"
          />
        </div>

        <div className="mt-6 border-t border-[#E9E5F2] pt-5">
          {!confirmWipe ? (
            <button
              type="button"
              onClick={() => setConfirmWipe(true)}
              className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl border border-red-200 bg-red-50 px-4 py-2.5 text-base font-bold text-red-700 hover:bg-red-100"
            >
              <Trash2 className="h-5 w-5" aria-hidden="true" />
              <span>Apagar todos os dados</span>
            </button>
          ) : (
            <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-red-200 bg-red-50 p-4">
              <p className="text-sm font-bold text-red-900">
                Tem certeza? Isso apaga todos os lançamentos e volta ao início.
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setConfirmWipe(false);
                    onWipeAllData();
                  }}
                  className="min-h-[44px] rounded-xl bg-red-600 px-4 text-sm font-bold text-white hover:bg-red-700"
                >
                  Sim, apagar tudo
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmWipe(false)}
                  className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-4 text-sm font-bold text-slate-700"
                >
                  Cancelar
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Conta Supabase e privacidade */}
      <section className="rounded-3xl border border-[#E9E5F2] bg-white p-5 shadow-sm sm:p-6">
        <div className="flex items-center gap-2">
          <Shield className="h-5 w-5 text-[#6D28D9]" aria-hidden="true" />
          <h2 className="text-lg font-extrabold text-slate-900">Sua conta e privacidade</h2>
        </div>

        <p className="mt-1 text-sm text-slate-600">
          Conectado como <strong>{userEmail || 'sua conta'}</strong>. Seus recebimentos, notas e fotos ficam protegidos e visíveis só para você.
        </p>

        {pendingSyncCount > 0 && (
          <p className="mt-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm font-semibold text-amber-900">
            Há {pendingSyncCount}{' '}
            {pendingSyncCount === 1 ? 'alteração aguardando' : 'alterações aguardando'} conexão para sincronizar com sua conta.
          </p>
        )}

        {hasLegacyLocalData && onOpenMigrationPrompt && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-violet-200 bg-violet-50/70 p-4">
            <p className="text-sm font-semibold text-slate-800">
              Ainda existem lançamentos antigos salvos apenas neste aparelho.
            </p>
            <button
              type="button"
              onClick={onOpenMigrationPrompt}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#6D28D9] px-4 py-2 text-sm font-bold text-white hover:bg-[#5B21B6]"
            >
              <CloudUpload className="h-4 w-4" aria-hidden="true" />
              <span>Enviar para minha conta</span>
            </button>
          </div>
        )}

        {accountError && (
          <p
            role="alert"
            className="mt-3 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-bold text-red-800"
          >
            {accountError}
          </p>
        )}

        <div className="mt-5 flex flex-col gap-3">
          <button
            type="button"
            disabled={signingOut}
            onClick={async () => {
              setAccountError('');
              setSigningOut(true);
              try {
                await onSignOutAndClearDevice();
              } catch (err) {
                setAccountError(
                  err instanceof Error ? err.message : 'Não foi possível sair agora.'
                );
                setSigningOut(false);
              }
            }}
            className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border border-slate-300 bg-white px-4 py-2.5 text-base font-bold text-slate-800 hover:bg-slate-50 disabled:opacity-60 sm:w-auto sm:self-start"
          >
            {signingOut ? (
              <Loader2 className="h-5 w-5 animate-spin text-[#6D28D9]" aria-hidden="true" />
            ) : (
              <LogOut className="h-5 w-5 text-[#6D28D9]" aria-hidden="true" />
            )}
            <span>Sair e apagar dados deste aparelho</span>
          </button>

          <div className="mt-2 border-t border-[#E9E5F2] pt-4">
            {deleteAccountStep === 0 && (
              <button
                type="button"
                onClick={() => {
                  setAccountError('');
                  setDeleteAccountStep(1);
                }}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl border border-red-200 bg-red-50 px-4 py-2.5 text-base font-bold text-red-700 hover:bg-red-100"
              >
                <Trash2 className="h-5 w-5" aria-hidden="true" />
                <span>Apagar todos os meus dados</span>
              </button>
            )}

            {deleteAccountStep === 1 && (
              <div className="rounded-2xl border border-red-200 bg-red-50 p-4 space-y-3">
                <div className="flex items-start gap-2.5 text-red-900">
                  <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-700" aria-hidden="true" />
                  <div>
                    <p className="text-sm font-extrabold">
                      Confirmação (etapa 1 de 2)
                    </p>
                    <p className="mt-1 text-sm">
                      Isso apaga seus recebimentos, notas e fotos. Não dá para desfazer.
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setDeleteAccountStep(2)}
                    className="min-h-[44px] rounded-xl bg-red-600 px-4 text-sm font-bold text-white hover:bg-red-700"
                  >
                    Continuar para confirmação final
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteAccountStep(0)}
                    className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-4 text-sm font-bold text-slate-700"
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            )}

            {deleteAccountStep === 2 && (
              <div className="rounded-2xl border-2 border-red-400 bg-red-50 p-4 space-y-3">
                <p className="text-sm font-extrabold text-red-900">
                  Confirmação final (etapa 2 de 2): Isso apaga seus recebimentos, notas e fotos. Não dá para desfazer. Deseja apagar tudo agora?
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={deletingAccount}
                    onClick={async () => {
                      setAccountError('');
                      setDeletingAccount(true);
                      try {
                        await onDeleteAccount();
                      } catch (err) {
                        setAccountError(
                          err instanceof Error
                            ? err.message
                            : 'Não foi possível apagar todos os seus dados agora. Tente novamente conectado à internet.'
                        );
                        setDeletingAccount(false);
                      }
                    }}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-red-700 px-4 text-sm font-bold text-white hover:bg-red-800 disabled:opacity-60"
                  >
                    {deletingAccount && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                    <span>Sim, apagar definitivamente</span>
                  </button>
                  <button
                    type="button"
                    disabled={deletingAccount}
                    onClick={() => setDeleteAccountStep(0)}
                    className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-4 text-sm font-bold text-slate-700"
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};
