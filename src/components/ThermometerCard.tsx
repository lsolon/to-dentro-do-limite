import React from 'react';
import {AlertTriangle, CheckCircle2, Flame} from 'lucide-react';
import type {AnnualSummary} from '../types';
import {formatBRL, formatPercentBR, MONTH_NAMES_PT} from '../utils/format';

interface ThermometerCardProps {
  summary: AnnualSummary;
}

export const ThermometerCard: React.FC<ThermometerCardProps> = ({summary}) => {
  const clampedWidth = Math.min(100, Math.max(0, summary.percentage));

  const statusConfig = {
    safe: {
      barClass: 'bg-emerald-500',
      badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
      icon: CheckCircle2,
      label: 'Dentro do limite',
    },
    warning: {
      barClass: 'bg-amber-500',
      badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
      icon: AlertTriangle,
      label: 'Atenção: perto do limite',
    },
    danger: {
      barClass: 'bg-red-600',
      badgeClass: 'bg-red-50 text-red-800 border-red-200',
      icon: Flame,
      label: summary.isOverLimit ? 'Passou do limite' : 'Limite quase cheio',
    },
  }[summary.status];

  const StatusIcon = statusConfig.icon;

  const hasAppRule = summary.appGrossYear > 0;
  const avgLabel = hasAppRule ? 'que conta para o limite' : '';

  const mainSentence = summary.isOverLimit
    ? summary.exceededBy > 0
      ? `Você passou ${formatBRL(summary.exceededBy)} do limite do ${summary.regimeLabel} de ${summary.year}.`
      : `Você chegou ao limite do ${summary.regimeLabel} de ${summary.year}. No nanoempreendedor, chegar no limite já conta como passar.`
    : `Você já recebeu ${formatBRL(summary.totalYear)} em ${summary.year}. Faltam ${formatBRL(summary.remaining)} para chegar ao limite.`;

  const appSentence = hasAppRule
    ? `Do aplicativo você recebeu ${formatBRL(summary.appGrossYear)}, mas só 25% disso conta para o limite. Por isso contam ${formatBRL(summary.countedYear)}.`
    : null;

  let projectionSentence = 'Lance seus recebimentos para ver em qual mês você pode atingir o limite.';
  if (summary.alreadyExceededMonthIndex !== null) {
    projectionSentence = `Você ultrapassou o limite em ${MONTH_NAMES_PT[summary.alreadyExceededMonthIndex]}.`;
  } else if (summary.projectedExceedMonthIndex !== null) {
    projectionSentence = `No ritmo dos últimos 3 meses (${formatBRL(summary.recent3MonthAverage)} por mês ${avgLabel}), você passa do limite em ${MONTH_NAMES_PT[summary.projectedExceedMonthIndex]}.`;
  } else if (summary.recent3MonthAverage > 0) {
    projectionSentence = `No ritmo dos últimos 3 meses (${formatBRL(summary.recent3MonthAverage)} por mês ${avgLabel}), você termina ${summary.year} dentro do limite.`;
  }

  return (
    <section
      aria-label="Termômetro do limite anual"
      className="rounded-3xl border border-[#E9E5F2] bg-white p-6 shadow-sm sm:p-7"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-slate-600">
            Limite {summary.regimeLabel} · {summary.year}
          </p>
          <p className="mt-1 text-3xl font-extrabold tracking-tight text-slate-900 tabular-nums sm:text-4xl">
            {formatBRL(summary.countedYear)}
          </p>
          {hasAppRule && (
            <p className="mt-0.5 text-sm font-semibold text-slate-600">
              conta para o limite · recebido {formatBRL(summary.totalYear)}
            </p>
          )}
        </div>

        <div
          className={`inline-flex items-center gap-2 rounded-2xl border px-3.5 py-2 text-sm font-bold ${statusConfig.badgeClass}`}
        >
          <StatusIcon className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span>{statusConfig.label}</span>
        </div>
      </div>

      {/* Termômetro visual */}
      <div className="mt-6">
        <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-sm font-semibold text-slate-700">
          <span>Uso do limite anual</span>
          <span className="tabular-nums font-bold text-slate-900">
            {formatPercentBR(summary.percentage)} de {formatBRL(summary.activeLimit)}
          </span>
        </div>

        <div
          className="relative h-8 w-full overflow-hidden rounded-full bg-slate-100 ring-1 ring-inset ring-slate-200"
          role="progressbar"
          aria-valuenow={Math.round(summary.percentage)}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={`Você usou ${formatPercentBR(summary.percentage)} do limite de ${summary.year}`}
        >
          {/* Marcadores de 70% e 90% */}
          <div
            className="absolute top-0 bottom-0 z-10 w-0.5 bg-slate-400/50"
            style={{left: '70%'}}
            title="70% do limite"
          />
          <div
            className="absolute top-0 bottom-0 z-10 w-0.5 bg-slate-500/60"
            style={{left: '90%'}}
            title="90% do limite"
          />
          <div
            className={`h-full rounded-full transition-all duration-500 ${statusConfig.barClass}`}
            style={{width: `${clampedWidth}%`}}
          />
        </div>

        <div className="relative mt-1.5 h-4 text-xs text-slate-500">
          <span className="absolute left-0">R$ 0</span>
          <span className="absolute -translate-x-1/2" style={{left: '70%'}}>70%</span>
          <span className="absolute -translate-x-1/2" style={{left: '90%'}}>90%</span>
        </div>
      </div>

      <div className="mt-6 space-y-3 border-t border-[#E9E5F2] pt-5">
        <p className="text-base font-bold leading-snug text-slate-900 sm:text-lg">{mainSentence}</p>
        {appSentence && <p className="text-sm leading-relaxed text-slate-700 sm:text-base">{appSentence}</p>}
        <p className="text-sm leading-relaxed text-slate-700 sm:text-base">{projectionSentence}</p>
      </div>

      <div className="mt-5 flex flex-wrap items-end justify-between gap-x-4 gap-y-1 rounded-2xl border border-violet-100 bg-violet-50 p-4">
        <div>
          <p className="text-sm font-medium text-slate-700">
            Recebido em {MONTH_NAMES_PT[summary.currentMonthIndex]}
            {summary.year !== new Date().getFullYear() ? ` de ${summary.year}` : ''}
          </p>
          <p className="mt-1 text-2xl font-extrabold text-slate-900 tabular-nums">
            {formatBRL(summary.currentMonthTotal)}
          </p>
        </div>
        <p className="text-sm text-slate-600">
          {summary.currentMonthCount === 0
            ? 'Nenhum lançamento neste mês ainda'
            : `${summary.currentMonthCount} ${summary.currentMonthCount === 1 ? 'lançamento' : 'lançamentos'}`}
        </p>
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl bg-[#FAF9FC] p-4">
          <p className="text-sm font-medium text-slate-600">
            {hasAppRule ? 'Quanto ainda pode contar por mês' : 'Quanto ainda cabe por mês'}
          </p>
          <p className="mt-1 text-2xl font-extrabold text-[#6D28D9] tabular-nums">
            {!summary.isOverLimit && summary.remaining > 0
              ? `${formatBRL(summary.monthlyBudgetRemaining)}/mês`
              : 'R$ 0,00/mês'}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            Considerando {summary.remainingMonthsCount}{' '}
            {summary.remainingMonthsCount === 1 ? 'mês' : 'meses'} até o fim do ano
          </p>
        </div>

        <div className="rounded-2xl bg-[#FAF9FC] p-4">
          <p className="text-sm font-medium text-slate-600">Ritmo dos últimos 3 meses</p>
          <p className="mt-1 text-2xl font-extrabold text-slate-900 tabular-nums">
            {formatBRL(summary.recent3MonthAverage)}/mês
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            {summary.receiptCount} {summary.receiptCount === 1 ? 'lançamento' : 'lançamentos'} em {summary.year}
          </p>
        </div>
      </div>
    </section>
  );
};
