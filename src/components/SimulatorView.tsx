import React, {useMemo, useState} from 'react';
import {AlertCircle, CheckCircle2, Info} from 'lucide-react';
import type {AnnualSummary, AppSettings, PurchaseInvoice} from '../types';
import {calculateTaxSimulator, getCbsIbsRateForYear, getMeiDasForYear} from '../utils/calculations';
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
  // Parte do que a pessoa recebe que conta para o Nano (1 = tudo; motorista de app: menos)
  const nanoShare = summary.totalYear > 0 ? summary.countedYear / summary.totalYear : 1;
  const hasAppRule = summary.appGrossYear > 0 && nanoShare < 1;

  const projectedAnnual = Math.max(
    Math.round(summary.totalYear),
    summary.recent3MonthAverage > 0
      ? Math.round((summary.recent3MonthAverage * 12) / (nanoShare > 0 ? nanoShare : 1))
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
    () =>
      calculateTaxSimulator(
        parsedRevenue,
        settings,
        parsedAnnualPurchases / 12,
        hasAppRule ? parsedRevenue * nanoShare : undefined
      ),
    [parsedRevenue, settings, parsedAnnualPurchases, hasAppRule, nanoShare]
  );

  const year = settings.referenceYear;
  const cbsIbsRate = getCbsIbsRateForYear(settings, year);
  const rateNote =
    year <= 2026
      ? `Em ${year} é só um teste: quem cumpre as obrigações não paga de verdade.`
      : year <= 2028
        ? `Em ${year} o imposto federal (CBS) já é cobrado inteiro. O estadual e municipal (IBS) ainda é bem pequeno.`
        : `De 2029 a 2033 esse imposto vai subindo aos poucos. O valor real deve ficar maior que este.`;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
          E se eu passar do limite?
        </h1>
        <p className="mt-1 text-base text-slate-600">
          Veja quanto você pagaria em cada caminho. Os valores são uma{' '}
          <strong>estimativa: confirme com um contador</strong>.
        </p>
      </div>

      {/* Entradas do simulador */}
      <section className="rounded-3xl border border-[#E9E5F2] bg-white p-5 shadow-sm sm:p-6">
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="sim-revenue" className="block text-base font-bold text-slate-800">
              Quanto você acha que vai receber no ano todo ({year})?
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
              {hasAppRule
                ? `Coloque tudo o que você recebe, inclusive do aplicativo. Para o nanoempreendedor o app já conta só 25% do aplicativo. Até agora você recebeu ${formatBRL(summary.totalYear)}.`
                : `Até agora você recebeu ${formatBRL(summary.totalYear)}.`}
            </p>
          </div>

          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="sim-credits" className="block text-base font-bold text-slate-800">
                Compras do trabalho no ano, com nota no seu CPF (R$)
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
                  } no seu CPF (${formatBRL(annualCpfPurchasesTotal)}). Você pode mudar.`
                : 'Só conta no caminho 3: o imposto das compras com nota no seu CPF é descontado.'}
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
              <h2 className="text-xl font-extrabold text-slate-900">1. Ficar como nanoempreendedor</h2>
              {sim.fitsNano ? (
                <span className="inline-flex items-center gap-1 text-sm font-bold text-emerald-700">
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  Cabe no limite
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-sm font-bold text-red-700">
                  <AlertCircle className="h-4 w-4" aria-hidden="true" />
                  Não cabe
                </span>
              )}
            </div>

            <p className="mt-2 text-sm text-slate-600">
              Precisa ficar abaixo de{' '}
              <strong className="text-slate-900">{formatBRL(sim.nanoLimit)}</strong> em {year}
              {hasAppRule && (
                <>
                  . Para o limite contam <strong className="text-slate-900">{formatBRL(sim.nanoCountedRevenue)}</strong>{' '}
                  (25% do aplicativo + particular inteiro)
                </>
              )}
            </p>

            <div className="mt-5 rounded-2xl bg-white p-4 ring-1 ring-slate-200/70">
              <p className="text-sm font-medium text-slate-600">Novo imposto (CBS e IBS) no ano</p>
              <p className="mt-1 text-2xl font-extrabold text-emerald-700 font-mono-nums">
                {sim.fitsNano ? 'R$ 0,00' : 'Não dá'}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {sim.fitsNano ? 'Você não paga esse imposto.' : 'Com esse valor, você passa do limite.'}
              </p>
            </div>

            <ul className="mt-5 space-y-2.5 text-sm text-slate-700">
              <li>• Continua só com o seu CPF, sem abrir empresa.</li>
              <li>• Não paga o novo imposto (CBS e IBS).</li>
              <li>• Até 31/12/2028, não precisa de CNPJ nem de nota fiscal.</li>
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
                  Não cabe no MEI
                </span>
              )}
            </div>

            <p className="mt-2 text-sm text-slate-600">
              Pode receber até{' '}
              <strong className="text-slate-900">{formatBRL(sim.meiLimit)}</strong> em {year}
            </p>

            <div className="mt-5 rounded-2xl bg-white p-4 ring-1 ring-slate-200/70">
              <p className="text-sm font-medium text-slate-600">
                Boleto do MEI (DAS): {formatBRL(getMeiDasForYear(settings, year))} por mês
              </p>
              <p className="mt-1 text-2xl font-extrabold text-slate-900 font-mono-nums">
                {formatBRL(sim.meiDasAnnual)}/ano
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Total de 12 meses. Dá {formatPercentBR(sim.meiEffectivePercent)} do que você recebe.
              </p>
            </div>

            <ul className="mt-5 space-y-2.5 text-sm text-slate-700">
              <li>• Paga um boleto fixo por mês, que já inclui o INSS (aposentadoria e outros benefícios).</li>
              <li>• Tem CNPJ de MEI e precisa dar nota fiscal quando vender para empresas.</li>
              <li>• Confira se a sua atividade é permitida no MEI.</li>
            </ul>
          </div>
        </article>

        {/* Opção 3: PF Contribuinte CBS/IBS */}
        <article className="flex flex-col justify-between rounded-3xl border border-[#E9E5F2] bg-white p-6 shadow-sm">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xl font-extrabold text-slate-900">3. Continuar sem MEI, pagando o novo imposto</h2>
              <span className="text-sm font-bold text-amber-700">Sem limite</span>
            </div>

            <p className="mt-2 text-sm text-slate-600">
              Imposto estimado em {year}:{' '}
              <strong className="text-slate-900">{formatPercentBR(cbsIbsRate)}</strong> do que você recebe.{' '}
              {rateNote}
            </p>

            <div className="mt-5 rounded-2xl bg-[#FAF9FC] p-4 ring-1 ring-slate-200/70">
              <p className="text-sm font-medium text-slate-600">Imposto no ano (estimativa)</p>
              <p className="mt-1 text-2xl font-extrabold text-slate-900 tabular-nums">
                {formatBRL(sim.cbsIbsNetTaxAnnual)}/ano
              </p>
              <p className="mt-1 text-xs text-slate-600">
                {formatBRL(sim.cbsIbsGrossTaxAnnual)} menos {formatBRL(sim.cbsIbsCreditsAnnual)} descontados das compras
              </p>
            </div>

            <ul className="mt-5 space-y-2.5 text-sm text-slate-700">
              <li>• Pode ser que precise fazer um cadastro de CNPJ no seu nome. Você não vira empresa.</li>
              <li>• Dá nota fiscal e paga o novo imposto sobre o que recebe.</li>
              <li>• O imposto das compras do trabalho com nota no seu CPF é descontado.</li>
            </ul>
          </div>
        </article>
      </div>

      <div className="flex items-start gap-3 rounded-2xl border border-violet-200 bg-violet-50 p-4 text-sm text-slate-800">
        <Info className="mt-0.5 h-5 w-5 shrink-0 text-[#6D28D9]" aria-hidden="true" />
        <p>
          <strong>Importante:</strong> esta conta é só uma estimativa. O Imposto de Renda é separado e pode ser
          cobrado em qualquer caminho. Antes de decidir, converse com um contador.
        </p>
      </div>
    </div>
  );
};
