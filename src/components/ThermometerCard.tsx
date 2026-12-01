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
      label: summary.exceededBy > 0 ? 'Passou do limite' : 'Limite quase cheio',
    },
  }[summary.status];

  const StatusIcon = statusConfig.icon;

  const mainSentence =
    summary.exceededBy > 0
      ? `Você já recebeu ${formatBRL(summary.totalYear)} em ${summary.year}. Passou ${formatBRL(summary.exceededBy)} do limite do ${summary.regimeLabel}.`
      : `Você já recebeu ${formatBRL(summary.totalYear)} em ${summary.year}. Ainda cabem ${formatBRL(summary.remaining)} até o limite.`;

  let projectionSentence = 'Lance seus recebimentos para ver em qual mês você pode atingir o limite.';
  if (summary.alreadyExceededMonthIndex !== null) {
    projectionSentence = `Você ultrapassou o limite em ${MONTH_NAMES_PT[summary.alreadyExceededMonthIndex]}.`;
  } else if (summary.projectedExceedMonthIndex !== null) {
    projectionSentence = `No ritmo atual (média dos últimos 3 meses de ${formatBRL(summary.recent3MonthAverage)}/mês), você passa do limite em ${MONTH_NAMES_PT[summary.projectedExceedMonthIndex]}.`;
  } else if (summary.recent3MonthAverage > 0) {
    projectionSentence = `No ritmo atual (média de ${formatBRL(summary.recent3MonthAverage)}/mês), você termina ${summary.year} dentro do limite.`;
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
            {formatBRL(summary.totalYear)}
          </p>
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

        <div className="mt-1.5 flex items-center justify-between gap-2 text-xs text-slate-500">
          <span>R$ 0</span>
          <span>70% atenção</span>
          <span>90% alerta</span>
          <span className="text-right">100%</span>
        </div>
      </div>

      <div className="mt-6 space-y-3 border-t border-[#E9E5F2] pt-5">
        <p className="text-base font-bold leading-snug text-slate-900 sm:text-lg">{mainSentence}</p>
        <p className="text-sm leading-relaxed text-slate-700 sm:text-base">{projectionSentence}</p>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl bg-[#FAF9FC] p-4">
          <p className="text-sm font-medium text-slate-600">Média que ainda cabe até dezembro</p>
          <p className="mt-1 text-2xl font-extrabold text-[#6D28D9] tabular-nums">
            {summary.remaining > 0 ? `${formatBRL(summary.monthlyBudgetRemaining)}/mês` : 'R$ 0,00/mês'}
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
