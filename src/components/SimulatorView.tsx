import React, {useMemo, useState} from 'react';
import {AlertCircle, CheckCircle2, Info} from 'lucide-react';
import type {AnnualSummary, AppSettings, PurchaseInvoice} from '../types';
import {calculateTaxSimulator} from '../utils/calculations';
import {formatBRL, formatPercentBR} from '../utils/format';

interface SimulatorViewProps {
  summary: AnnualSummary;
  settings: AppSettings;
  yearInvoices?: PurchaseInvoice[];
}

export const SimulatorView: React.FC<SimulatorViewProps> = ({
  summary,
  settings,
  yearInvoices = [],
}) => {
  const projectedAnnual = Math.max(
    Math.round(summary.totalYear),
    summary.recent3MonthAverage > 0
      ? Math.round(summary.recent3MonthAverage * 12)
      : Math.round(summary.nanoLimit + 10000)
  );

  const cpfInvoices = useMemo(
    () => yearInvoices.filter((inv) => inv.inMyCpfCnpj),
    [yearInvoices]
  );

  const annualCpfPurchasesTotal = useMemo(
    () =>
      Math.round(
        cpfInvoices.reduce((acc, inv) => acc + (Number.isFinite(inv.amount) ? inv.amount : 0), 0) * 100
      ) / 100,
    [cpfInvoices]
  );

  const [revenueInput, setRevenueInput] = useState<string>(String(projectedAnnual));
  const [hasEditedRevenue, setHasEditedRevenue] = useState(false);
  const [annualPurchasesInput, setAnnualPurchasesInput] = useState<string>(
    String(annualCpfPurchasesTotal)
  );
  const [hasEditedPurchases, setHasEditedPurchases] = useState(false);

  React.useEffect(() => {
    if (!hasEditedRevenue) {
      setRevenueInput(String(projectedAnnual));
    }
  }, [projectedAnnual, hasEditedRevenue]);

  React.useEffect(() => {
    if (!hasEditedPurchases) {
      setAnnualPurchasesInput(String(annualCpfPurchasesTotal));
    }
  }, [annualCpfPurchasesTotal, hasEditedPurchases]);

  const parseDecimalInput = (raw: string): number => {
    const trimmed = raw.trim();
    if (!trimmed) return 0;
    if (trimmed.includes(',')) {
      return Number(trimmed.replace(/\./g, '').replace(',', '.')) || 0;
    }
    return Number(trimmed) || 0;
  };

  const parsedRevenue = parseDecimalInput(revenueInput);
  const parsedAnnualPurchases = parseDecimalInput(annualPurchasesInput);

  const sim = useMemo(
    () => calculateTaxSimulator(parsedRevenue, settings, parsedAnnualPurchases / 12),
    [parsedRevenue, settings, parsedAnnualPurchases]
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
          E se eu passar do limite?
        </h1>
        <p className="mt-1 text-base text-slate-600">
          Simule quanto você pagaria em cada caminho. Os valores de imposto são{' '}
          <strong>estimativa – confirme com seu contador</strong>.
        </p>
      </div>

      {/* Entradas do simulador */}
      <section className="rounded-3xl border border-[#E9E5F2] bg-white p-5 shadow-sm sm:p-6">
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="sim-revenue" className="block text-base font-bold text-slate-800">
              Quanto você acha que vai receber no ano todo ({settings.referenceYear})?
            </label>
            <input
              id="sim-revenue"
              type="number"
              min={0}
              step={500}
              value={revenueInput}
              onChange={(e) => {
                setHasEditedRevenue(true);
                setRevenueInput(e.target.value);
              }}
              className="mt-2 min-h-[52px] w-full rounded-2xl border border-slate-300 px-4 text-xl font-bold text-slate-900 font-mono-nums focus:border-[#6D28D9] focus:outline-none focus:ring-2 focus:ring-violet-200"
            />
            <p className="mt-1.5 text-sm text-slate-500">
              Seu total atual lançado é {formatBRL(summary.totalYear)}.
            </p>
          </div>

          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="sim-credits" className="block text-base font-bold text-slate-800">
                Compras no ano com nota no seu CPF/CNPJ (R$/ano)
              </label>
              {hasEditedPurchases && annualCpfPurchasesTotal > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setHasEditedPurchases(false);
                    setAnnualPurchasesInput(String(annualCpfPurchasesTotal));
                  }}
                  className="text-xs font-bold text-[#6D28D9] underline hover:text-[#5B21B6]"
                >
                  Usar soma das notas ({formatBRL(annualCpfPurchasesTotal)})
                </button>
              )}
            </div>
            <input
              id="sim-credits"
              type="number"
              min={0}
              step={50}
              value={annualPurchasesInput}
              onChange={(e) => {
                setHasEditedPurchases(true);
                setAnnualPurchasesInput(e.target.value);
              }}
              className="mt-2 min-h-[52px] w-full rounded-2xl border border-slate-300 px-4 text-xl font-bold text-slate-900 font-mono-nums focus:border-[#6D28D9] focus:outline-none focus:ring-2 focus:ring-violet-200"
            />
            <p className="mt-1.5 text-sm text-slate-500">
              {cpfInvoices.length > 0
                ? `Preenchido com ${cpfInvoices.length} ${
                    cpfInvoices.length === 1 ? 'nota' : 'notas'
                  } no seu CPF/CNPJ (${formatBRL(annualCpfPurchasesTotal)}). Você pode editar.`
                : 'Na CBS/IBS, o imposto pago em materiais/insumos com nota no seu CPF/CNPJ vira crédito.'}
            </p>
          </div>
        </div>
      </section>

      {/* Comparativo lado a lado */}
      <div className="grid gap-5 lg:grid-cols-3">
        {/* Opção 1: Nanoempreendedor */}
        <article
          className={`flex flex-col justify-between rounded-3xl border p-6 shadow-sm ${
            sim.fitsNano ? 'border-emerald-300 bg-emerald-50/40' : 'border-[#E9E5F2] bg-white opacity-85'
          }`}
        >
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xl font-extrabold text-slate-900">1. Nanoempreendedor</h2>
              {sim.fitsNano ? (
                <span className="inline-flex items-center gap-1 text-sm font-bold text-emerald-700">
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  Cabe no limite
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-sm font-bold text-red-700">
                  <AlertCircle className="h-4 w-4" aria-hidden="true" />
                  Passou
                </span>
              )}
            </div>

            <p className="mt-2 text-sm text-slate-600">
              Limite em {settings.referenceYear}:{' '}
              <strong className="text-slate-900">{formatBRL(sim.nanoLimit)}/ano</strong>
            </p>

            <div className="mt-5 rounded-2xl bg-white p-4 ring-1 ring-slate-200/70">
              <p className="text-sm font-medium text-slate-600">CBS e IBS estimados no ano</p>
              <p className="mt-1 text-2xl font-extrabold text-emerald-700 font-mono-nums">
                {sim.fitsNano ? 'R$ 0,00' : 'Não se aplica'}
              </p>
              <p className="mt-1 text-xs text-slate-500">Estimativa – confirme com seu contador</p>
            </div>

            <ul className="mt-5 space-y-2.5 text-sm text-slate-700">
              <li>• Continua como pessoa física, sem precisar abrir empresa.</li>
              <li>• Fica fora da cobrança de IBS e CBS.</li>
              <li>• Até 31/12/2028, fica dispensado de CNPJ e de emitir nota fiscal.</li>
            </ul>
          </div>
        </article>

        {/* Opção 2: Abrir MEI */}
        <article
          className={`flex flex-col justify-between rounded-3xl border p-6 shadow-sm ${
            !sim.fitsNano && sim.fitsMEI
              ? 'border-[#6D28D9] bg-violet-50/40 ring-1 ring-[#6D28D9]'
              : 'border-[#E9E5F2] bg-white'
          }`}
        >
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xl font-extrabold text-slate-900">2. Abrir MEI</h2>
              {sim.fitsMEI ? (
                <span className="inline-flex items-center gap-1 text-sm font-bold text-[#6D28D9]">
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  Cabe no limite
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-sm font-bold text-red-700">
                  <AlertCircle className="h-4 w-4" aria-hidden="true" />
                  Passou do MEI
                </span>
              )}
            </div>

            <p className="mt-2 text-sm text-slate-600">
              Limite MEI em {settings.referenceYear}:{' '}
              <strong className="text-slate-900">{formatBRL(sim.meiLimit)}/ano</strong>
            </p>

            <div className="mt-5 rounded-2xl bg-white p-4 ring-1 ring-slate-200/70">
              <p className="text-sm font-medium text-slate-600">
                DAS mensal ({formatBRL(settings.meiDasMonthly)}) × 12 meses
              </p>
              <p className="mt-1 text-2xl font-extrabold text-slate-900 font-mono-nums">
                {formatBRL(sim.meiDasAnnual)}/ano
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Equivale a {formatPercentBR(sim.meiEffectivePercent)} do faturamento · Estimativa – confirme com seu contador
              </p>
            </div>

            <ul className="mt-5 space-y-2.5 text-sm text-slate-700">
              <li>• Guia fixa mensal (DAS), com INSS incluído.</li>
              <li>• Tem CNPJ de MEI e pode emitir nota fiscal quando o cliente pedir.</li>
              <li>• Atenção: verifique se a sua atividade é permitida no MEI.</li>
            </ul>
          </div>
        </article>

        {/* Opção 3: PF Contribuinte CBS/IBS */}
        <article className="flex flex-col justify-between rounded-3xl border border-[#E9E5F2] bg-white p-6 shadow-sm">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xl font-extrabold text-slate-900">3. Pessoa Física na CBS/IBS</h2>
              <span className="text-sm font-bold text-amber-700">Sem teto fixo</span>
            </div>

            <p className="mt-2 text-sm text-slate-600">
              Alíquota estimada usada:{' '}
              <strong className="text-slate-900">{formatPercentBR(settings.cbsIbsRatePercent)}</strong>
            </p>

            <div className="mt-5 rounded-2xl bg-[#FAF9FC] p-4 ring-1 ring-slate-200/70">
              <p className="text-sm font-medium text-slate-600">Imposto líquido estimado no ano</p>
              <p className="mt-1 text-2xl font-extrabold text-slate-900 tabular-nums">
                {formatBRL(sim.cbsIbsNetTaxAnnual)}/ano
              </p>
              <p className="mt-1 text-xs text-slate-600">
                Bruto {formatBRL(sim.cbsIbsGrossTaxAnnual)} − Créditos {formatBRL(sim.cbsIbsCreditsAnnual)}
              </p>
              <p className="mt-1 text-xs text-slate-500">Estimativa – confirme com seu contador</p>
            </div>

            <ul className="mt-5 space-y-2.5 text-sm text-slate-700">
              <li>
                • Precisa se inscrever no <strong>CNPJ técnico</strong> (cadastro fiscal, não transforma você em empresa).
              </li>
              <li>• Passa a emitir nota fiscal e recolher CBS/IBS sobre o que recebe.</li>
              <li>• Compras de trabalho com nota fiscal geram crédito para abater do imposto.</li>
            </ul>
          </div>
        </article>
      </div>

      <div className="flex items-start gap-3 rounded-2xl border border-violet-200 bg-violet-50 p-4 text-sm text-slate-800">
        <Info className="mt-0.5 h-5 w-5 shrink-0 text-[#6D28D9]" aria-hidden="true" />
        <p>
          <strong>Importante:</strong> esta tela é uma simulação educativa com valores estimados (alíquotas da CBS/IBS e
          valor do DAS podem ser editados em <strong>Ajustes</strong>). Além de CBS/IBS ou DAS, pode haver Imposto de Renda
          de Pessoa Física conforme a sua renda tributável. Converse com um contador antes de decidir.
        </p>
      </div>
    </div>
  );
};
