import React, {useEffect, useMemo, useState} from 'react';
import {
  getProfessionMeta,
  PAYMENT_METHOD_MAP,
  PROFESSION_MATERIAL_ICONS,
} from '../constants/professions';
import {DEMO_OPTIONS} from '../services/demoData';
import type {
  AppSettings,
  AppTab,
  DemoProfileKey,
  Receipt,
  RegimeOption,
  UserProfile,
} from '../types';
import {
  calculateProRegimeSummary,
  formatRegimesLabel,
  getActiveRegimesForProfile,
} from '../utils/calculations';
import {formatBRL, formatDateBR, formatPercentBR, MONTH_NAMES_PT} from '../utils/format';
import {ShareAppButton} from '../components/ShareAppButton';
import {ProIcon} from './ProIcon';

interface ProDashboardViewProps {
  profile: UserProfile;
  settings: AppSettings;
  allReceipts: Receipt[];
  yearReceipts: Receipt[];
  lastReceipt: Receipt | null;
  showMonthlyReminderBanner: boolean;
  onDismissReminder: () => void;
  onOpenNewReceipt: () => void;
  onRepeatLastReceipt: () => void;
  onNavigate: (tab: AppTab) => void;
  onLoadDemo: (key: DemoProfileKey) => void;
}

const REGIME_LABELS: Record<RegimeOption, string> = {
  nano: 'Nanoempreendedor',
  mei: 'MEI',
  pf: 'Pessoa Física (Carnê-Leão)',
};

export const ProDashboardView: React.FC<ProDashboardViewProps> = ({
  profile,
  settings,
  allReceipts,
  yearReceipts,
  lastReceipt,
  showMonthlyReminderBanner,
  onDismissReminder,
  onOpenNewReceipt,
  onRepeatLastReceipt,
  onNavigate,
  onLoadDemo,
}) => {
  const activeRegimes = useMemo(() => getActiveRegimesForProfile(profile), [profile]);
  const [selectedRegime, setSelectedRegime] = useState<RegimeOption>(activeRegimes[0]);

  useEffect(() => {
    if (!activeRegimes.includes(selectedRegime)) {
      setSelectedRegime(activeRegimes[0]);
    }
  }, [activeRegimes, selectedRegime]);

  const profMeta = getProfessionMeta(profile.profession);
  const profIcon = PROFESSION_MATERIAL_ICONS[profile.profession] ?? 'work';
  const professionLabel =
    profile.profession === 'outra' && profile.customProfession
      ? profile.customProfession
      : profMeta.label;

  const regimeSummary = useMemo(
    () => calculateProRegimeSummary(allReceipts, settings, profile, selectedRegime),
    [allReceipts, settings, profile, selectedRegime]
  );

  const recent5Receipts = useMemo(
    () =>
      [...yearReceipts]
        .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
        .slice(0, 5),
    [yearReceipts]
  );

  const stateColors =
    regimeSummary.status === 'danger'
      ? {
          bar: 'bg-[#BA1A1A]',
          badgeBg: 'bg-[#FFDAD6] dark:bg-[#93000A]/40',
          badgeText: 'text-[#BA1A1A] dark:text-[#FFB4AB]',
          badgeLabel:
            regimeSummary.regime === 'pf'
              ? regimeSummary.pfBandLabel
              : regimeSummary.percentage >= 100
                ? 'Limite ultrapassado'
                : 'Alerta (90%+)',
        }
      : regimeSummary.status === 'warning'
        ? {
            bar: 'bg-[#B45309]',
            badgeBg: 'bg-[#FFFBEB] dark:bg-[#78350F]/40',
            badgeText: 'text-[#B45309] dark:text-[#FCD34D]',
            badgeLabel:
              regimeSummary.regime === 'pf' ? regimeSummary.pfBandLabel : 'Atenção (70%+)',
          }
        : {
            bar: 'bg-[#047857]',
            badgeBg: 'bg-[#ECFDF5] dark:bg-[#064E3B]/40',
            badgeText: 'text-[#047857] dark:text-[#6EE7B7]',
            badgeLabel:
              regimeSummary.regime === 'pf' ? regimeSummary.pfBandLabel : 'Dentro do limite',
          };

  const progressVisualMax =
    regimeSummary.regime === 'pf'
      ? Math.max(regimeSummary.pfThresholds.reducaoAte, regimeSummary.totalPeriod, 1)
      : Math.max(regimeSummary.activeLimit, 1);

  const progressWidthPercent =
    regimeSummary.regime === 'pf'
      ? Math.min(100, (regimeSummary.totalPeriod / progressVisualMax) * 100)
      : Math.min(100, regimeSummary.percentage);

  const pfExemptMarkerLeft =
    (regimeSummary.pfThresholds.isencaoAte / Math.max(1, progressVisualMax)) * 100;

  return (
    <div className="space-y-6">
      {/* Cabeçalho da tela Início */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--pro-text-muted)]">
            <ProIcon name={profIcon} className="text-[18px] text-[var(--pro-primary)]" />
            <span>
              {professionLabel} · {formatRegimesLabel(activeRegimes)}
            </span>
          </p>
          <h1 className="font-pro-display mt-1 text-2xl font-bold tracking-tight text-[var(--pro-text)] sm:text-3xl">
            Olá, {profile.name || 'autônomo(a)'}!
          </h1>
        </div>

        <button
          type="button"
          onClick={onOpenNewReceipt}
          className="pro-transition hidden min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#6D28D9] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#5300B7] md:inline-flex"
        >
          <ProIcon name="add" className="text-[20px]" />
          <span>Lançar recebimento</span>
        </button>
      </div>

      {/* Lembrete mensal */}
      {showMonthlyReminderBanner && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--pro-border)] bg-[var(--pro-surface-1)] px-5 py-3.5"
        >
          <div className="flex items-center gap-3">
            <ProIcon name="event_available" className="text-[22px] text-[var(--pro-primary)]" />
            <p className="text-sm font-medium text-[var(--pro-text)]">
              Lembrete do mês: já lançou tudo o que recebeu este mês?
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenNewReceipt}
              className="pro-transition min-h-[38px] rounded-xl bg-[#6D28D9] px-3.5 py-1.5 text-sm font-semibold text-white hover:bg-[#5300B7]"
            >
              Lançar agora
            </button>
            <button
              type="button"
              onClick={onDismissReminder}
              className="pro-transition min-h-[38px] rounded-xl px-3 py-1.5 text-sm font-medium text-[var(--pro-text-muted)] hover:bg-[var(--pro-surface-2)]"
            >
              Já lancei
            </button>
          </div>
        </div>
      )}

      {/* Alertas de 70%, 90% e 100% */}
      {regimeSummary.regime !== 'pf' && regimeSummary.percentage >= 70 && (
        <div
          role="alert"
          className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-5 py-3.5 ${
            regimeSummary.percentage >= 90
              ? 'border-[#BA1A1A]/30 bg-[#FFDAD6] text-[#BA1A1A] dark:bg-[#93000A]/30 dark:text-[#FFB4AB]'
              : 'border-[#B45309]/30 bg-[#FFFBEB] text-[#B45309] dark:bg-[#78350F]/30 dark:text-[#FCD34D]'
          }`}
        >
          <div className="flex items-center gap-3">
            <ProIcon name="warning" className="text-[22px] shrink-0" />
            <p className="text-sm font-semibold tabular-nums">
              {regimeSummary.percentage >= 100
                ? `Atenção: você chegou a ${formatPercentBR(regimeSummary.percentage)} do limite de ${regimeSummary.year}. Veja o que muda no simulador.`
                : regimeSummary.percentage >= 90
                  ? `Alerta de 90%: você já usou ${formatPercentBR(regimeSummary.percentage)} do limite de ${regimeSummary.year}.`
                  : `Aviso de 70%: você já usou ${formatPercentBR(regimeSummary.percentage)} do limite de ${regimeSummary.year}.`}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('simulador')}
            className="pro-transition inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-current/25 bg-[var(--pro-card)] px-3.5 py-1.5 text-sm font-semibold text-[var(--pro-text)] hover:opacity-90"
          >
            <span>Simular: E se eu passar?</span>
            <ProIcon name="arrow_forward" className="text-[18px]" />
          </button>
        </div>
      )}

      {/* Seletor de regimes configurados */}
      {activeRegimes.length > 1 && (
        <div
          role="tablist"
          aria-label="Regime fiscal acompanhado"
          className="inline-flex flex-wrap gap-1.5 rounded-2xl border border-[var(--pro-border)] bg-[var(--pro-surface-1)] p-1.5"
        >
          {activeRegimes.map((reg) => {
            const active = selectedRegime === reg;
            return (
              <button
                key={reg}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedRegime(reg)}
                className={`pro-transition min-h-[40px] rounded-xl px-4 py-1.5 text-sm font-semibold ${
                  active
                    ? 'bg-[#6D28D9] text-white'
                    : 'text-[var(--pro-text-muted)] hover:bg-[var(--pro-surface-2)] hover:text-[var(--pro-text)]'
                }`}
              >
                {REGIME_LABELS[reg]}
              </button>
            );
          })}
        </div>
      )}

      {/* Grid 8 colunas + 4 colunas */}
      <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
        {/* 8 colunas: Termômetro */}
        <section className="rounded-2xl border border-[var(--pro-border)] bg-[var(--pro-card)] p-6 lg:col-span-8">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-[var(--pro-text-muted)]">
                {REGIME_LABELS[regimeSummary.regime]} · {regimeSummary.periodLabel}
              </p>
              <div className="mt-2 flex flex-wrap items-baseline gap-3">
                <p className="font-pro-display text-3xl font-bold text-[var(--pro-text)] tabular-nums sm:text-4xl">
                  {formatBRL(regimeSummary.totalPeriod)}
                </p>
                <span className="text-sm font-semibold text-[var(--pro-text-muted)] tabular-nums">
                  {regimeSummary.regime === 'pf'
                    ? `isento até ${formatBRL(regimeSummary.pfThresholds.isencaoAte)}/mês`
                    : `${formatPercentBR(regimeSummary.percentage)} de ${formatBRL(regimeSummary.activeLimit)}`}
                </span>
              </div>
            </div>

            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-semibold tabular-nums ${stateColors.badgeBg} ${stateColors.badgeText}`}
            >
              <span>{stateColors.badgeLabel}</span>
            </span>
          </div>

          {/* Barra de progresso com marcas */}
          <div className="mt-6">
            <div className="relative h-4 w-full overflow-hidden rounded-full bg-[var(--pro-surface-2)]">
              <div
                key={`${regimeSummary.regime}-${regimeSummary.year}-${regimeSummary.totalPeriod}`}
                className={`pro-progress-enter h-full rounded-full ${stateColors.bar}`}
                style={{width: `${Math.max(0, progressWidthPercent)}%`}}
              />
              {regimeSummary.regime === 'pf' ? (
                <span
                  className="absolute top-0 bottom-0 w-0.5 bg-[#B45309]/70"
                  style={{left: `${Math.min(98, pfExemptMarkerLeft)}%`}}
                  aria-hidden="true"
                />
              ) : (
                <>
                  <span
                    className="absolute top-0 bottom-0 w-px bg-[#B45309]/70"
                    style={{left: '70%'}}
                    aria-hidden="true"
                  />
                  <span
                    className="absolute top-0 bottom-0 w-px bg-[#BA1A1A]/70"
                    style={{left: '90%'}}
                    aria-hidden="true"
                  />
                </>
              )}
            </div>

            {regimeSummary.regime === 'pf' ? (
              <div className="mt-2 flex items-center justify-between text-xs text-[var(--pro-text-muted)] tabular-nums">
                <span>R$ 0,00</span>
                <span>Isento até {formatBRL(regimeSummary.pfThresholds.isencaoAte)}</span>
                <span>Redução até {formatBRL(regimeSummary.pfThresholds.reducaoAte)}</span>
              </div>
            ) : (
              <div className="relative mt-2 h-4 text-xs text-[var(--pro-text-muted)] tabular-nums">
                <span className="absolute left-0">0%</span>
                <span className="absolute -translate-x-1/2" style={{left: '70%'}}>70%</span>
                <span className="absolute -translate-x-1/2" style={{left: '90%'}}>90%</span>
              </div>
            )}
          </div>

          {/* Mensagem principal de folga ou excesso */}
          <div className="mt-5 rounded-xl bg-[var(--pro-surface-1)] p-4 text-sm leading-relaxed text-[var(--pro-text)] tabular-nums">
            {regimeSummary.regime === 'pf' ? (
              <p>
                {regimeSummary.pfBand === 'isenta'
                  ? `Neste mês você recebeu ${formatBRL(regimeSummary.totalPeriod)} e ainda faltam ${formatBRL(regimeSummary.remaining)} para o teto da faixa isenta mensal.`
                  : regimeSummary.pfBand === 'reducao'
                    ? `Neste mês você recebeu ${formatBRL(regimeSummary.totalPeriod)}, dentro da faixa de redução gradual do IR mensal (até ${formatBRL(regimeSummary.pfThresholds.reducaoAte)}).`
                    : `Neste mês você recebeu ${formatBRL(regimeSummary.totalPeriod)}, acima da faixa de redução (${formatBRL(regimeSummary.pfThresholds.reducaoAte)}).`}
              </p>
            ) : regimeSummary.regime === 'nano' &&
              regimeSummary.totalPeriod > 0 &&
              regimeSummary.remaining === 0 &&
              regimeSummary.exceededBy === 0 ? (
              <p>
                Você chegou ao limite de {regimeSummary.year}. No nanoempreendedor, chegar no limite já conta como
                passar.
              </p>
            ) : regimeSummary.exceededBy > 0 ? (
              <p>
                Você passou do limite de {regimeSummary.year} em{' '}
                <strong className="text-[#BA1A1A] dark:text-[#FFB4AB]">
                  {formatBRL(regimeSummary.exceededBy)}
                </strong>
                {regimeSummary.alreadyExceededMonthIndex !== null
                  ? ` (ultrapassou em ${MONTH_NAMES_PT[regimeSummary.alreadyExceededMonthIndex]}).`
                  : '.'}
              </p>
            ) : (
              <p>
                Faltam <strong>{formatBRL(regimeSummary.remaining)}</strong> para chegar ao limite de{' '}
                {regimeSummary.year} — cerca de{' '}
                <strong>{formatBRL(regimeSummary.monthlyBudgetRemaining)}/mês</strong> até dezembro.
              </p>
            )}
          </div>

          {/* Regra especial de 25% para motorista/entregador no Nano */}
          {regimeSummary.isTransport25Percent && (
            <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-[var(--pro-border)] bg-[var(--pro-surface-2)] p-3.5 text-xs leading-relaxed text-[var(--pro-text)] tabular-nums">
              <ProIcon name="directions_car" className="mt-0.5 text-[18px] shrink-0 text-[var(--pro-primary)]" />
              <p>
                <strong>Corridas e entregas por aplicativo contam só 25%.</strong> Corrida ou frete particular
                conta inteiro. Recebido no ano: <strong>{formatBRL(regimeSummary.totalGrossYear)}</strong> · Conta
                para o limite: <strong>{formatBRL(regimeSummary.totalPeriod)}</strong>.
              </p>
            </div>
          )}

          {/* Nota obrigatória do Carnê-Leão */}
          {regimeSummary.regime === 'pf' && (
            <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-[var(--pro-border)] bg-[var(--pro-surface-2)] p-3.5 text-xs leading-relaxed text-[var(--pro-text-muted)]">
              <ProIcon name="info" className="mt-0.5 text-[18px] shrink-0 text-[var(--pro-primary)]" />
              <p>
                Estimativa. O Imposto de Renda soma tudo o que você ganha no mês, inclusive salário de carteira
                assinada. Os gastos do trabalho anotados no livro-caixa podem ser descontados. O carnê-leão vale para o
                que você recebe de pessoas; empresas costumam descontar o imposto na hora de pagar. O cálculo oficial é
                feito no Carnê-Leão Web.
              </p>
            </div>
          )}

          {/* Recebido no mês atual */}
          <div className="mt-5 flex flex-wrap items-end justify-between gap-x-4 gap-y-1 rounded-xl border border-[var(--pro-border)] bg-[var(--pro-surface-1)] p-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-[var(--pro-text-muted)]">
                Recebido em {MONTH_NAMES_PT[regimeSummary.currentMonthIndex]}
                {regimeSummary.year !== new Date().getFullYear() ? ` de ${regimeSummary.year}` : ''}
              </p>
              <p className="font-pro-display mt-1 text-2xl font-bold text-[var(--pro-text)] tabular-nums">
                {formatBRL(regimeSummary.currentMonthGross)}
              </p>
            </div>
            <p className="text-xs text-[var(--pro-text-muted)]">
              {regimeSummary.currentMonthCount === 0
                ? 'Nenhum lançamento neste mês ainda'
                : `${regimeSummary.currentMonthCount} ${regimeSummary.currentMonthCount === 1 ? 'lançamento' : 'lançamentos'}`}
            </p>
          </div>

          {/* 2 subcards de acompanhamento */}
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {regimeSummary.regime === 'pf' ? (
              <>
                <div className="rounded-xl border border-[var(--pro-border)] bg-[var(--pro-surface-1)] p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[var(--pro-text-muted)]">
                    Faixas mensais ({regimeSummary.year})
                  </p>
                  <p className="font-pro-display mt-1 text-xl font-bold text-[var(--pro-text)] tabular-nums">
                    Até {formatBRL(regimeSummary.pfThresholds.isencaoAte)}
                  </p>
                  <p className="mt-1 text-xs text-[var(--pro-text-muted)] tabular-nums">
                    Redução gradual até {formatBRL(regimeSummary.pfThresholds.reducaoAte)}
                  </p>
                </div>

                <div className="rounded-xl border border-[var(--pro-border)] bg-[var(--pro-surface-1)] p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[var(--pro-text-muted)]">
                    Acumulado no ano
                  </p>
                  <p className="font-pro-display mt-1 text-xl font-bold text-[var(--pro-text)] tabular-nums">
                    {formatBRL(regimeSummary.totalGrossYear)}
                  </p>
                  <p className="mt-1 text-xs text-[var(--pro-text-muted)] tabular-nums">
                    Média dos últimos 3 meses: {formatBRL(regimeSummary.recent3MonthAverage)}/mês
                  </p>
                </div>
              </>
            ) : (
              <>
                <div className="rounded-xl border border-[var(--pro-border)] bg-[var(--pro-surface-1)] p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[var(--pro-text-muted)]">
                    Ritmo dos últimos 3 meses
                  </p>
                  <p className="font-pro-display mt-1 text-xl font-bold text-[var(--pro-text)] tabular-nums">
                    {formatBRL(regimeSummary.recent3MonthAverage)}/mês
                  </p>
                  <p className="mt-1 text-xs text-[var(--pro-text-muted)]">
                    {regimeSummary.projectedExceedMonthIndex !== null &&
                    regimeSummary.alreadyExceededMonthIndex === null
                      ? `Nesse ritmo, passa do limite em ${MONTH_NAMES_PT[regimeSummary.projectedExceedMonthIndex]}.`
                      : regimeSummary.recent3MonthAverage > 0
                        ? 'Ritmo dentro do teto até o fim do ano.'
                        : 'Lance seus recebimentos para calcular o ritmo.'}
                  </p>
                </div>

                <div className="rounded-xl border border-[var(--pro-border)] bg-[var(--pro-surface-1)] p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[var(--pro-text-muted)]">
                    {regimeSummary.exceededBy > 0 ? 'Acima do teto' : 'Folga no orçamento'}
                  </p>
                  <p className="font-pro-display mt-1 text-xl font-bold text-[var(--pro-text)] tabular-nums">
                    {regimeSummary.exceededBy > 0
                      ? formatBRL(regimeSummary.exceededBy)
                      : formatBRL(regimeSummary.remaining)}
                  </p>
                  <p className="mt-1 text-xs text-[var(--pro-text-muted)] tabular-nums">
                    {regimeSummary.exceededBy > 0
                      ? 'Veja as alternativas no simulador'
                      : `${formatBRL(regimeSummary.monthlyBudgetRemaining)}/mês até dezembro`}
                  </p>
                </div>
              </>
            )}
          </div>
        </section>

        {/* 4 colunas: Ações rápidas + Últimos recebimentos */}
        <div className="space-y-6 lg:col-span-4">
          <section className="rounded-2xl border border-[var(--pro-border)] bg-[var(--pro-card)] p-6">
            <h2 className="font-pro-display text-lg font-bold text-[var(--pro-text)]">
              Ações rápidas
            </h2>

            <div className="mt-4 space-y-3">
              {lastReceipt ? (
                <button
                  type="button"
                  onClick={onRepeatLastReceipt}
                  className="pro-transition flex min-h-[58px] w-full items-center justify-between gap-3 rounded-xl border border-[var(--pro-border)] bg-[var(--pro-surface-1)] px-4 py-3 text-left hover:bg-[var(--pro-surface-2)]"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <ProIcon name="replay" className="text-[20px] shrink-0 text-[var(--pro-primary)]" />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[var(--pro-text)]">
                        Repetir último
                      </div>
                      <div className="truncate text-xs text-[var(--pro-text-muted)] tabular-nums">
                        {lastReceipt.service} · {formatBRL(lastReceipt.amount)}
                      </div>
                    </div>
                  </div>
                  <span className="shrink-0 text-xs font-semibold text-[var(--pro-primary)]">
                    Lançar
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onOpenNewReceipt}
                  className="pro-transition flex min-h-[58px] w-full items-center justify-between gap-3 rounded-xl bg-[#6D28D9] px-4 py-3 text-left text-white hover:bg-[#5300B7]"
                >
                  <div className="flex items-center gap-3">
                    <ProIcon name="add" className="text-[20px] shrink-0" />
                    <div>
                      <div className="text-sm font-semibold">Lançar primeiro recebimento</div>
                      <div className="text-xs text-white/80">Digite ou fale com a IA</div>
                    </div>
                  </div>
                  <ProIcon name="arrow_forward" className="text-[18px] shrink-0" />
                </button>
              )}

              <button
                type="button"
                onClick={() => onNavigate('simulador')}
                className="pro-transition flex min-h-[56px] w-full items-center justify-between gap-3 rounded-xl border border-[var(--pro-border)] bg-[var(--pro-card)] px-4 py-3 text-left hover:bg-[var(--pro-surface-1)]"
              >
                <div className="flex items-center gap-3">
                  <ProIcon name="calculate" className="text-[20px] shrink-0 text-[var(--pro-text-muted)]" />
                  <div>
                    <div className="text-sm font-semibold text-[var(--pro-text)]">
                      E se eu passar do limite?
                    </div>
                    <div className="text-xs text-[var(--pro-text-muted)]">
                      Veja o que muda em cada caminho
                    </div>
                  </div>
                </div>
                <ProIcon name="arrow_forward" className="text-[18px] shrink-0 text-[var(--pro-text-muted)]" />
              </button>

              <ShareAppButton variant="pro" />
            </div>
          </section>

          <section className="rounded-2xl border border-[var(--pro-border)] bg-[var(--pro-card)] p-6">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-pro-display text-lg font-bold text-[var(--pro-text)]">
                Últimos recebimentos
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('extrato')}
                className="pro-transition min-h-[36px] rounded-xl px-2.5 text-xs font-semibold text-[var(--pro-primary)] hover:bg-[var(--pro-surface-1)]"
              >
                Ver tudo
              </button>
            </div>

            {recent5Receipts.length === 0 ? (
              <p className="mt-4 text-sm text-[var(--pro-text-muted)]">
                Você ainda não lançou nenhum recebimento em {regimeSummary.year}.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-[var(--pro-border)]">
                {recent5Receipts.map((item) => (
                  <li key={item.id} className="flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[var(--pro-text)]">
                        {item.service}
                      </p>
                      <p className="truncate text-xs text-[var(--pro-text-muted)] tabular-nums">
                        {formatDateBR(item.date)}
                        {item.client ? ` · ${item.client}` : ''} ·{' '}
                        {PAYMENT_METHOD_MAP[item.paymentMethod]?.label ?? item.paymentMethod}
                      </p>
                    </div>
                    <span className="shrink-0 text-sm font-bold text-[var(--pro-text)] tabular-nums">
                      {formatBRL(item.amount)}
                    </span>
                  </li>
                ))}
              </ul>
            )}

            {yearReceipts.length === 0 && (
              <div className="mt-5 border-t border-[var(--pro-border)] pt-4">
                <p className="text-xs font-semibold text-[var(--pro-text-muted)]">
                  Ou teste com um perfil de exemplo:
                </p>
                <div className="mt-2 space-y-2">
                  {DEMO_OPTIONS.map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => onLoadDemo(opt.key)}
                      className="pro-transition flex min-h-[42px] w-full items-center justify-between gap-2 rounded-xl border border-[var(--pro-border)] bg-[var(--pro-surface-1)] px-3 py-2 text-left text-xs font-semibold text-[var(--pro-text)] hover:bg-[var(--pro-surface-2)]"
                    >
                      <span>{opt.title}</span>
                      <span className="text-[var(--pro-text-muted)]">{opt.subtitle}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
