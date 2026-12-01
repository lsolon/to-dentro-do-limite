import React from 'react';
import type {AnnualSummary} from '../types';
import {formatBRL, formatBRLWhole, formatPercentBR, MONTH_SHORT_PT} from '../utils/format';

interface ChartsSectionProps {
  summary: AnnualSummary;
}

export const ChartsSection: React.FC<ChartsSectionProps> = ({summary}) => {
  const maxMonthly = Math.max(1000, ...summary.monthlyTotals);
  const maxCumulative = Math.max(summary.activeLimit * 1.1, ...summary.cumulativeByMonth, 1000);

  // Pizza / Rosca por forma de pagamento
  const activePayments = summary.paymentBreakdown.filter((p) => p.total > 0);
  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  let accumulatedOffset = 0;

  // Linha do acumulado
  const lineWidth = 560;
  const lineHeight = 200;
  const padX = 44;
  const padY = 20;
  const plotW = lineWidth - padX * 2;
  const plotH = lineHeight - padY * 2;

  const limitY = padY + plotH - (summary.activeLimit / maxCumulative) * plotH;
  const points = summary.cumulativeByMonth.map((val, idx) => {
    const x = padX + (idx / 11) * plotW;
    const y = padY + plotH - (val / maxCumulative) * plotH;
    return {x, y, val};
  });
  const polylinePoints = points.map((p) => `${p.x},${p.y}`).join(' ');

  return (
    <div className="grid gap-5 lg:grid-cols-12">
      {/* Gráfico 1: Barras por mês */}
      <section className="rounded-3xl border border-[#E9E5F2] bg-white p-5 shadow-sm lg:col-span-6">
        <h3 className="text-lg font-extrabold text-slate-900">Recebido por mês ({summary.year})</h3>
        <p className="mt-0.5 text-sm text-slate-600">Quanto entrou em cada mês do ano</p>

        <div className="mt-5 flex h-52 items-end gap-1.5 sm:gap-2" role="img" aria-label="Gráfico de barras com o total recebido por mês">
          {summary.monthlyTotals.map((val, idx) => {
            const heightPct = maxMonthly > 0 ? Math.max(val > 0 ? 6 : 2, (val / maxMonthly) * 100) : 2;
            return (
              <div key={MONTH_SHORT_PT[idx]} className="flex flex-1 flex-col items-center gap-1.5 h-full justify-end">
                <span className="text-[10px] font-semibold text-slate-600 tabular-nums hidden sm:block">
                  {val > 0 ? formatBRLWhole(val).replace('R$\u00a0', '') : ''}
                </span>
                <div
                  className={`w-full rounded-t-lg transition-all ${
                    val > 0 ? 'bg-[#6D28D9]' : 'bg-slate-100'
                  }`}
                  style={{height: `${heightPct}%`}}
                  title={`${MONTH_SHORT_PT[idx]}: ${formatBRL(val)}`}
                />
                <span className="text-xs font-semibold text-slate-600">{MONTH_SHORT_PT[idx]}</span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Gráfico 2: Linha do acumulado contra o limite */}
      <section className="rounded-3xl border border-[#E9E5F2] bg-white p-5 shadow-sm lg:col-span-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-lg font-extrabold text-slate-900">Acumulado x Limite</h3>
            <p className="mt-0.5 text-sm text-slate-600">
              Soma do ano comparada ao teto de {formatBRL(summary.activeLimit)}
            </p>
          </div>
          <span className="text-xs font-bold text-red-700">--- Limite {summary.regimeLabel}</span>
        </div>

        <div className="mt-4 w-full overflow-x-auto">
          <svg
            viewBox={`0 0 ${lineWidth} ${lineHeight}`}
            className="h-52 w-full min-w-[320px]"
            role="img"
            aria-label="Gráfico de linha mostrando o acumulado no ano contra o limite"
          >
            {/* Linha de base */}
            <line
              x1={padX}
              y1={padY + plotH}
              x2={lineWidth - padX}
              y2={padY + plotH}
              stroke="#E2E8F0"
              strokeWidth="1.5"
            />
            {/* Linha do limite */}
            <line
              x1={padX}
              y1={limitY}
              x2={lineWidth - padX}
              y2={limitY}
              stroke="#DC2626"
              strokeWidth="2"
              strokeDasharray="6 5"
            />
            <text x={padX} y={Math.max(12, limitY - 6)} fontSize="11" fontWeight="700" fill="#DC2626">
              Limite: {formatBRLWhole(summary.activeLimit)}
            </text>

            {/* Curva acumulada */}
            <polyline
              fill="none"
              stroke="#6D28D9"
              strokeWidth="3.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={polylinePoints}
            />

            {points.map((p, idx) => (
              <g key={MONTH_SHORT_PT[idx]}>
                <circle
                  cx={p.x}
                  cy={p.y}
                  r="4"
                  fill={p.val > summary.activeLimit ? '#DC2626' : '#6D28D9'}
                  stroke="#FFFFFF"
                  strokeWidth="1.5"
                />
                <text
                  x={p.x}
                  y={lineHeight - 4}
                  textAnchor="middle"
                  fontSize="11"
                  fill="#475569"
                  fontWeight="600"
                >
                  {MONTH_SHORT_PT[idx]}
                </text>
              </g>
            ))}
          </svg>
        </div>
      </section>

      {/* Gráfico 3: Pizza / Rosca por forma de pagamento */}
      <section className="rounded-3xl border border-[#E9E5F2] bg-white p-5 shadow-sm lg:col-span-12">
        <h3 className="text-lg font-extrabold text-slate-900">Por forma de pagamento</h3>
        <p className="mt-0.5 text-sm text-slate-600">Como seus clientes pagaram em {summary.year}</p>

        {activePayments.length === 0 ? (
          <p className="mt-4 text-sm text-slate-500">Sem lançamentos neste ano ainda.</p>
        ) : (
          <div className="mt-4 flex flex-col items-center gap-6 sm:flex-row sm:items-center">
            <svg viewBox="0 0 160 160" className="h-40 w-40 shrink-0" role="img" aria-label="Gráfico de rosca por forma de pagamento">
              <circle cx="80" cy="80" r={radius} fill="none" stroke="#F1F5F9" strokeWidth="26" />
              {activePayments.map((slice) => {
                const dashLength = (slice.percentage / 100) * circumference;
                const dashOffset = -accumulatedOffset;
                accumulatedOffset += dashLength;
                return (
                  <circle
                    key={slice.method}
                    cx="80"
                    cy="80"
                    r={radius}
                    fill="none"
                    stroke={slice.color}
                    strokeWidth="26"
                    strokeDasharray={`${dashLength} ${circumference}`}
                    strokeDashoffset={dashOffset}
                    transform="rotate(-90 80 80)"
                  />
                );
              })}
            </svg>

            <div className="grid w-full flex-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {summary.paymentBreakdown.map((item) => (
                <div key={item.method} className="rounded-2xl bg-[#FAF9FC] p-3.5">
                  <div className="flex items-center gap-2">
                    <span
                      className="h-3 w-3 shrink-0 rounded-full"
                      style={{backgroundColor: item.color}}
                      aria-hidden="true"
                    />
                    <span className="text-sm font-bold text-slate-800">{item.label}</span>
                  </div>
                  <p className="mt-1.5 text-lg font-extrabold text-slate-900 font-mono-nums">
                    {formatBRL(item.total)}
                  </p>
                  <p className="text-xs font-semibold text-slate-500">{formatPercentBR(item.percentage)}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
