import React from 'react';
import {PAYMENT_METHOD_MAP, PURCHASE_CATEGORY_MAP} from '../constants/professions';
import type {AnnualSummary, PurchaseInvoice, Receipt, UserProfile} from '../types';
import {formatBRL, formatDateBR, formatPercentBR, MONTH_NAMES_CAP_PT} from '../utils/format';
import {isChaveInterna, rotuloEmitente} from '../utils/nfe';

interface PrintReportProps {
  profile: UserProfile;
  summary: AnnualSummary;
  yearReceipts: Receipt[];
  yearInvoices?: PurchaseInvoice[];
  supplierAliases?: Record<string, string>;
}

export const PrintReport: React.FC<PrintReportProps> = ({
  profile,
  summary,
  yearReceipts,
  yearInvoices = [],
  supplierAliases = {},
}) => {
  const sorted = [...yearReceipts].sort((a, b) => a.date.localeCompare(b.date));
  const sortedInvoices = [...yearInvoices].sort((a, b) => a.date.localeCompare(b.date));

  return (
    <div className="hidden print:block p-6 text-slate-900">
      <h1 className="text-2xl font-bold">Tô Dentro do Limite — Relatório Anual {summary.year}</h1>
      <p className="mt-1 text-sm text-slate-700">
        Nome: {profile.name || 'Autônomo(a)'} · Regime acompanhado: {summary.regimeLabel}
      </p>

      <div className="mt-4 grid grid-cols-3 gap-4 border-y border-slate-300 py-3 text-sm">
        <div>
          <span className="block text-slate-600">Total recebido no ano</span>
          <strong className="text-base">{formatBRL(summary.totalYear)}</strong>
        </div>
        <div>
          <span className="block text-slate-600">Limite considerado</span>
          <strong className="text-base">{formatBRL(summary.activeLimit)}</strong>
        </div>
        <div>
          <span className="block text-slate-600">Uso do limite</span>
          <strong className="text-base">{formatPercentBR(summary.percentage)}</strong>
        </div>
      </div>
      {summary.appGrossYear > 0 && (
        <p className="mt-2 text-sm text-slate-700">
          Recebido de aplicativo (corridas/entregas): {formatBRL(summary.appGrossYear)}. Para o limite do
          nanoempreendedor conta 25% desse valor (LC 214/2025, art. 26, § 10). Total que conta para o limite:{' '}
          <strong>{formatBRL(summary.countedYear)}</strong>.
        </p>
      )}

      <h2 className="mt-6 text-lg font-bold">Resumo por mês</h2>
      <table className="mt-2 w-full border-collapse text-sm">
        <thead>
          <tr className="border-b border-slate-300 text-left">
            <th className="py-1.5">Mês</th>
            <th className="py-1.5 text-right">Total recebido</th>
          </tr>
        </thead>
        <tbody>
          {summary.monthlyTotals.map((total, idx) => (
            <tr key={MONTH_NAMES_CAP_PT[idx]} className="border-b border-slate-200">
              <td className="py-1">{MONTH_NAMES_CAP_PT[idx]}</td>
              <td className="py-1 text-right font-mono">{formatBRL(total)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2 className="mt-6 text-lg font-bold">Lista de recebimentos ({sorted.length})</h2>
      <table className="mt-2 w-full border-collapse text-xs">
        <thead>
          <tr className="border-b border-slate-300 text-left">
            <th className="py-1.5">Data</th>
            <th className="py-1.5">Serviço</th>
            <th className="py-1.5">Cliente</th>
            <th className="py-1.5">Forma</th>
            <th className="py-1.5 text-right">Valor</th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((r) => (
            <tr key={r.id} className="border-b border-slate-200">
              <td className="py-1">{formatDateBR(r.date)}</td>
              <td className="py-1">{r.service}</td>
              <td className="py-1">{r.client || '-'}</td>
              <td className="py-1">{PAYMENT_METHOD_MAP[r.paymentMethod]?.label ?? r.paymentMethod}</td>
              <td className="py-1 text-right font-mono">{formatBRL(r.amount)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2 className="mt-6 text-lg font-bold">Compras com nota ({sortedInvoices.length})</h2>
      {sortedInvoices.length === 0 ? (
        <p className="mt-2 text-xs text-slate-600">Nenhuma compra com nota registrada neste ano.</p>
      ) : (
        <table className="mt-2 w-full border-collapse text-[11px]">
          <thead>
            <tr className="border-b border-slate-300 text-left">
              <th className="py-1.5">Data</th>
              <th className="py-1.5">Emitente (CNPJ)</th>
              <th className="py-1.5">Chave</th>
              <th className="py-1.5">Categoria</th>
              <th className="py-1.5">CPF/CNPJ</th>
              <th className="py-1.5 text-right">Valor</th>
              <th className="py-1.5">Link da nota</th>
            </tr>
          </thead>
          <tbody>
            {sortedInvoices.map((inv) => {
              const alias = supplierAliases[inv.decoded.cnpjRaw]?.trim();
              return (
                <tr key={inv.id} className="border-b border-slate-200 align-top">
                  <td className="py-1 pr-2 whitespace-nowrap">{formatDateBR(inv.date)}</td>
                  <td className="py-1 pr-2">
                    {rotuloEmitente(inv.chave, inv.decoded.cnpjFormatado, alias)}
                  </td>
                  <td className="py-1 pr-2 font-mono break-all">
                    {isChaveInterna(inv.chave) ? '-' : inv.chave}
                  </td>
                  <td className="py-1 pr-2">{PURCHASE_CATEGORY_MAP[inv.category]?.label ?? inv.category}</td>
                  <td className="py-1 pr-2">{inv.inMyCpfCnpj ? 'Sim' : 'Não'}</td>
                  <td className="py-1 pr-2 text-right font-mono whitespace-nowrap">
                    {formatBRL(inv.amount)}
                  </td>
                  <td className="py-1 break-all">{inv.qrUrl || '-'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}

      <p className="mt-8 border-t border-slate-300 pt-3 text-xs text-slate-600">
        Este app ajuda a organizar seus recebimentos. Não substitui orientação de um contador. — Feito por App Routine Tech
      </p>
    </div>
  );
};
