import React, {useMemo, useState} from 'react';
import {buildAnnualCSV, downloadTextFile} from '../services/export';
import type {
  AnnualSummary,
  AppSettings,
  PurchaseInvoice,
  Receipt,
  UserProfile,
} from '../types';
import {
  buildRelatoriosData,
  getActiveRegimesForProfile,
  type RelatorioRegimeFilter,
} from '../utils/calculations';
import {formatBRL, formatPercentBR, MONTH_NAMES_CAP_PT} from '../utils/format';
import {ProIcon} from './ProIcon';

interface ProRelatoriosViewProps {
  profile: UserProfile;
  settings: AppSettings;
  summary: AnnualSummary;
  yearReceipts: Receipt[];
  yearInvoices: PurchaseInvoice[];
  supplierAliases: Record<string, string>;
}

const SHORT_MONTHS = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

export const ProRelatoriosView: React.FC<ProRelatoriosViewProps> = ({
  profile,
  settings,
  summary,
  yearReceipts,
  yearInvoices,
  supplierAliases,
}) => {
  const activeRegimes = useMemo(() => getActiveRegimesForProfile(profile), [profile]);
  const [regimeFilter, setRegimeFilter] = useState<RelatorioRegimeFilter>('todos');
  const [startMonth, setStartMonth] = useState<number>(0);
  const [endMonth, setEndMonth] = useState<number>(11);

  const relatorio = useMemo(
    () =>
      buildRelatoriosData(
        yearReceipts,
        settings,
        profile,
        regimeFilter,
        startMonth,
        endMonth
      ),
    [yearReceipts, settings, profile, regimeFilter, startMonth, endMonth]
  );

  // Série completa de 12 meses para o gráfico de evolução
  const fullYearRelatorio = useMemo(
    () => buildRelatoriosData(yearReceipts, settings, profile, regimeFilter, 0, 11),
    [yearReceipts, settings, profile, regimeFilter]
  );

  const maxBarValue = useMemo(() => {
    const highestMonth = fullYearRelatorio.rows.reduce(
      (max, r) => (r.total > max ? r.total : max),
      0
    );
    return Math.max(highestMonth, fullYearRelatorio.safeMonthlyAverage * 1.15, 1);
  }, [fullYearRelatorio]);

  const safeLinePercent = Math.min(
    100,
    Math.max(0, (fullYearRelatorio.safeMonthlyAverage / maxBarValue) * 100)
  );

  const handleExportCSV = () => {
    const filteredReceipts = yearReceipts.filter((r) => {
      const m = Number(r.date.split('-')[1]) - 1;
      return m >= Math.min(startMonth, endMonth) && m <= Math.max(startMonth, endMonth);
    });
    const csv = buildAnnualCSV(filteredReceipts, summary, profile, yearInvoices, supplierAliases);
    downloadTextFile(
      csv,
      `relatorio-to-dentro-do-limite-${relatorio.year}.csv`,
      'text/csv;charset=utf-8;'
    );
  };

  const handlePrintPDF = () => {
    window.print();
  };

  const regimeFilterOptions: Array<{id: RelatorioRegimeFilter; label: string}> = useMemo(() => {
    const opts: Array<{id: RelatorioRegimeFilter; label: string}> = [
      {id: 'todos', label: 'Todos os regimes'},
    ];
    if (activeRegimes.includes('mei') || profile.isMEI) {
      opts.push({id: 'mei', label: 'Somente MEI'});
    }
    if (activeRegimes.includes('nano') || !profile.isMEI) {
      opts.push({id: 'nano', label: 'Somente Nanoempreendedor'});
    }
    opts.push({id: 'pf', label: 'Pessoa Física (Carnê-Leão)'});
    return opts;
  }, [activeRegimes, profile.isMEI]);

  return (
    <div className="space-y-6">
      {/* Cabeçalho */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-pro-display text-2xl font-bold tracking-tight text-[var(--pro-text)] sm:text-3xl">
            Relatórios de {relatorio.year}
          </h1>
          <p className="mt-1 text-sm text-[var(--pro-text-muted)] sm:text-base">
            Fechamento e acompanhamento fiscal
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={handleExportCSV}
            className="pro-transition inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--pro-border)] bg-[var(--pro-card)] px-4 py-2 text-sm font-semibold text-[var(--pro-text)] hover:bg-[var(--pro-surface-1)]"
          >
            <ProIcon name="download" className="text-[18px] text-[var(--pro-primary)]" />
            <span>Exportar CSV</span>
          </button>

          <button
            type="button"
            onClick={handlePrintPDF}
            className="pro-transition inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#6D28D9] px-4 py-2 text-sm font-semibold text-white hover:bg-[#5300B7]"
          >
            <ProIcon name="picture_as_pdf" className="text-[18px]" />
            <span>Gerar PDF para contador</span>
          </button>
        </div>
      </div>

      {/* Filtros */}
      <section className="rounded-2xl border border-[var(--pro-border)] bg-[var(--pro-card)] p-5">
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label
              htmlFor="rel-regime"
              className="block text-xs font-semibold uppercase tracking-wide text-[var(--pro-text-muted)]"
            >
              Regime
            </label>
            <select
              id="rel-regime"
              value={regimeFilter}
              onChange={(e) => setRegimeFilter(e.target.value as RelatorioRegimeFilter)}
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[var(--pro-border)] bg-[var(--pro-card)] px-3 text-sm font-medium text-[var(--pro-text)]"
            >
              {regimeFilterOptions.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="rel-start-month"
              className="block text-xs font-semibold uppercase tracking-wide text-[var(--pro-text-muted)]"
            >
              De (mês)
            </label>
            <select
              id="rel-start-month"
              value={startMonth}
              onChange={(e) => {
                const next = Number(e.target.value);
                setStartMonth(next);
                if (next > endMonth) setEndMonth(next);
              }}
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[var(--pro-border)] bg-[var(--pro-card)] px-3 text-sm font-medium text-[var(--pro-text)]"
            >
              {MONTH_NAMES_CAP_PT.map((name, idx) => (
                <option key={name} value={idx}>
                  {name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="rel-end-month"
              className="block text-xs font-semibold uppercase tracking-wide text-[var(--pro-text-muted)]"
            >
              Até (mês)
            </label>
            <select
              id="rel-end-month"
              value={endMonth}
              onChange={(e) => {
                const next = Number(e.target.value);
                setEndMonth(next);
                if (next < startMonth) setStartMonth(next);
              }}
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[var(--pro-border)] bg-[var(--pro-card)] px-3 text-sm font-medium text-[var(--pro-text)]"
            >
              {MONTH_NAMES_CAP_PT.map((name, idx) => (
                <option key={name} value={idx}>
                  {name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {/* 3 cartões de resumo */}
      <div className="grid gap-4 md:grid-cols-3">
        <article className="rounded-2xl border border-[var(--pro-border)] bg-[var(--pro-card)] p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-[var(--pro-text-muted)]">
            Acumulado no período
          </p>
          <p className="font-pro-display mt-1.5 text-2xl font-bold text-[var(--pro-text)] tabular-nums">
            {formatBRL(relatorio.totalAccumulated)}
          </p>
          <p className="mt-1 text-xs text-[var(--pro-text-muted)] tabular-nums">
            {formatPercentBR(relatorio.limitPercentage)} do limite de{' '}
            {formatBRL(relatorio.activeLimit)}
          </p>
        </article>

        <article className="rounded-2xl border border-[var(--pro-border)] bg-[var(--pro-card)] p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-[var(--pro-text-muted)]">
            Média mensal (últimos 6 meses)
          </p>
          <p className="font-pro-display mt-1.5 text-2xl font-bold text-[var(--pro-text)] tabular-nums">
            {formatBRL(relatorio.last6MonthAverage)}
          </p>
          <p className="mt-1 text-xs text-[var(--pro-text-muted)] tabular-nums">
            Média segura: {formatBRL(relatorio.safeMonthlyAverage)}/mês
          </p>
        </article>

        <article className="rounded-2xl border border-[var(--pro-border)] bg-[var(--pro-card)] p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-[var(--pro-text-muted)]">
            Lançamentos no período
          </p>
          <p className="font-pro-display mt-1.5 text-2xl font-bold text-[var(--pro-text)] tabular-nums">
            {relatorio.receiptCount}
          </p>
          <p className="mt-1 text-xs text-[var(--pro-text-muted)] tabular-nums">
            {relatorio.totalPFYear > 0
              ? `Total PF no período: ${formatBRL(relatorio.totalPFYear)}`
              : `Competências: ${SHORT_MONTHS[startMonth]} a ${SHORT_MONTHS[endMonth]}`}
          </p>
        </article>
      </div>

      {/* Gráfico de barras em CSS puro */}
      <section className="rounded-2xl border border-[var(--pro-border)] bg-[var(--pro-card)] p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-pro-display text-lg font-bold text-[var(--pro-text)]">
              Evolução mensal ({relatorio.year})
            </h2>
            <p className="mt-0.5 text-xs text-[var(--pro-text-muted)] tabular-nums">
              Linha tracejada: média segura ({formatBRL(fullYearRelatorio.safeMonthlyAverage)}/mês)
            </p>
          </div>

          <span
            className={`rounded-full px-3 py-1 text-xs font-semibold ${
              relatorio.paceIsSafe
                ? 'bg-[#ECFDF5] text-[#047857] dark:bg-[#064E3B]/40 dark:text-[#6EE7B7]'
                : 'bg-[#FFFBEB] text-[#B45309] dark:bg-[#78350F]/40 dark:text-[#FCD34D]'
            }`}
          >
            {relatorio.paceStatusLabel}
          </span>
        </div>

        <div className="relative mt-6 h-52 pt-6">
          {/* Linha de referência "média segura" */}
          <div
            className="pointer-events-none absolute right-0 left-0 z-10 border-t border-dashed border-[#6A509D]"
            style={{bottom: `${safeLinePercent}%`}}
          >
            <span className="absolute -top-5 right-0 rounded-md bg-[var(--pro-surface-2)] px-2 py-0.5 text-[10px] font-semibold text-[var(--pro-primary)] tabular-nums">
              média segura: {formatBRL(fullYearRelatorio.safeMonthlyAverage)}
            </span>
          </div>

          {/* 12 colunas em CSS puro */}
          <div className="relative flex h-full items-end gap-1.5 sm:gap-3">
            {fullYearRelatorio.rows.map((row) => {
              const inRange = row.monthIndex >= startMonth && row.monthIndex <= endMonth;
              const heightPct = Math.max(
                row.total > 0 ? 4 : 0,
                Math.min(100, (row.total / maxBarValue) * 100)
              );
              const aboveSafe = row.total > fullYearRelatorio.safeMonthlyAverage;

              return (
                <div
                  key={row.monthIndex}
                  className="group relative flex h-full flex-1 flex-col items-center justify-end"
                  title={`${row.competenciaLabel}: ${formatBRL(row.total)}`}
                >
                  <div className="flex h-full w-full items-end justify-center">
                    <div
                      className={`pro-transition w-full max-w-[34px] rounded-t-lg ${
                        !inRange
                          ? 'bg-[var(--pro-surface-2)] opacity-45'
                          : aboveSafe
                            ? 'bg-[#6A509D]'
                            : 'bg-[#6D28D9]'
                      }`}
                      style={{height: `${heightPct}%`}}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="mt-2 flex items-center gap-1.5 sm:gap-3">
          {fullYearRelatorio.rows.map((row) => {
            const inRange = row.monthIndex >= startMonth && row.monthIndex <= endMonth;
            return (
              <div
                key={`lbl-${row.monthIndex}`}
                className={`flex-1 text-center text-[11px] font-medium tabular-nums ${
                  inRange ? 'text-[var(--pro-text)]' : 'text-[var(--pro-text-muted)] opacity-50'
                }`}
              >
                {row.shortLabel}
              </div>
            );
          })}
        </div>
      </section>

      {/* Detalhamento por competência (4 colunas no desktop; cartões no mobile) */}
      <section className="rounded-2xl border border-[var(--pro-border)] bg-[var(--pro-card)] p-6">
        <h2 className="font-pro-display text-lg font-bold text-[var(--pro-text)]">
          Detalhamento por competência
        </h2>

        {/* Tabela 4 colunas no desktop */}
        <div className="mt-4 hidden overflow-x-auto md:block">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--pro-border)] text-xs font-semibold uppercase tracking-wide text-[var(--pro-text-muted)]">
                <th scope="col" className="py-3 pr-4">
                  Competência
                </th>
                <th scope="col" className="py-3 pr-4">
                  Regime
                </th>
                <th scope="col" className="py-3 pr-4">
                  Status
                </th>
                <th scope="col" className="py-3 text-right">
                  Total
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--pro-border)]">
              {relatorio.rows.map((row) => (
                <tr key={row.monthIndex} className="hover:bg-[var(--pro-surface-1)]">
                  <td className="py-3.5 pr-4 font-semibold text-[var(--pro-text)]">
                    {row.competenciaLabel}
                    <span className="ml-2 text-xs font-normal text-[var(--pro-text-muted)] tabular-nums">
                      ({row.receiptCount} {row.receiptCount === 1 ? 'lançamento' : 'lançamentos'})
                    </span>
                  </td>
                  <td className="py-3.5 pr-4 text-[var(--pro-text-muted)]">{row.regimeLabel}</td>
                  <td className="py-3.5 pr-4">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        row.statusLabel === 'Acima da média'
                          ? 'bg-[#FFFBEB] text-[#B45309] dark:bg-[#78350F]/40 dark:text-[#FCD34D]'
                          : 'bg-[#ECFDF5] text-[#047857] dark:bg-[#064E3B]/40 dark:text-[#6EE7B7]'
                      }`}
                    >
                      {row.statusLabel}
                    </span>
                  </td>
                  <td className="py-3.5 text-right font-bold text-[var(--pro-text)] tabular-nums">
                    {formatBRL(row.total)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Cartões no mobile */}
        <ul className="mt-4 space-y-3 md:hidden">
          {relatorio.rows.map((row) => (
            <li
              key={`mob-${row.monthIndex}`}
              className="rounded-xl border border-[var(--pro-border)] bg-[var(--pro-surface-1)] p-4"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-[var(--pro-text)]">{row.competenciaLabel}</p>
                  <p className="mt-0.5 text-xs text-[var(--pro-text-muted)]">
                    {row.regimeLabel} · {row.receiptCount}{' '}
                    {row.receiptCount === 1 ? 'lançamento' : 'lançamentos'}
                  </p>
                </div>
                <span className="text-sm font-bold text-[var(--pro-text)] tabular-nums">
                  {formatBRL(row.total)}
                </span>
              </div>

              <div className="mt-2.5">
                <span
                  className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    row.statusLabel === 'Acima da média'
                      ? 'bg-[#FFFBEB] text-[#B45309]'
                      : 'bg-[#ECFDF5] text-[#047857]'
                  }`}
                >
                  {row.statusLabel}
                </span>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
};
