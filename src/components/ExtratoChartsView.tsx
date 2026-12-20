import React, {useMemo, useState} from 'react';
import {Check, Copy, Download, Lock, Pencil, Printer, Share2, Trash2} from 'lucide-react';
import {PAYMENT_METHOD_MAP, PAYMENT_METHODS} from '../constants/professions';
import {
  buildAnnualCSV,
  buildWhatsAppHref,
  buildWhatsAppSummaryText,
  downloadTextFile,
} from '../services/export';
import type {AnnualSummary, PaymentMethod, PurchaseInvoice, Receipt, UserProfile} from '../types';
import {formatBRL, formatDateBR, MONTH_NAMES_CAP_PT} from '../utils/format';
import {parseReceiptMonthIndex} from '../utils/calculations';
import {ChartsSection} from './ChartsSection';

interface ExtratoChartsViewProps {
  profile: UserProfile;
  summary: AnnualSummary;
  yearReceipts: Receipt[];
  yearInvoices?: PurchaseInvoice[];
  supplierAliases?: Record<string, string>;
  isPro?: boolean;
  onRequestProUpgrade?: (featureLabel: string) => void;
  onEditReceipt: (receipt: Receipt) => void;
  onDeleteReceipt: (id: string) => void;
}

export const ExtratoChartsView: React.FC<ExtratoChartsViewProps> = ({
  profile,
  summary,
  yearReceipts,
  yearInvoices = [],
  supplierAliases = {},
  isPro = true,
  onRequestProUpgrade,
  onEditReceipt,
  onDeleteReceipt,
}) => {
  const [selectedMonth, setSelectedMonth] = useState<string>('all');
  const [selectedMethod, setSelectedMethod] = useState<string>('all');
  const [clientQuery, setClientQuery] = useState('');
  const [serviceQuery, setServiceQuery] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [copiedWhatsApp, setCopiedWhatsApp] = useState(false);

  const filtered = useMemo(() => {
    return yearReceipts
      .filter((r) => {
        if (selectedMonth !== 'all') {
          const mIdx = parseReceiptMonthIndex(r.date);
          if (String(mIdx) !== selectedMonth) return false;
        }
        if (selectedMethod !== 'all' && r.paymentMethod !== (selectedMethod as PaymentMethod)) {
          return false;
        }
        if (
          clientQuery.trim() &&
          !r.client.toLowerCase().includes(clientQuery.trim().toLowerCase())
        ) {
          return false;
        }
        if (
          serviceQuery.trim() &&
          !r.service.toLowerCase().includes(serviceQuery.trim().toLowerCase())
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [yearReceipts, selectedMonth, selectedMethod, clientQuery, serviceQuery]);

  const groupedByMonth = useMemo(() => {
    const map = new Map<number, {monthIndex: number; total: number; items: Receipt[]}>();
    for (const r of filtered) {
      const mIdx = parseReceiptMonthIndex(r.date);
      if (mIdx < 0) continue;
      const existing = map.get(mIdx) ?? {monthIndex: mIdx, total: 0, items: []};
      existing.total += r.amount;
      existing.items.push(r);
      map.set(mIdx, existing);
    }
    return Array.from(map.values()).sort((a, b) => b.monthIndex - a.monthIndex);
  }, [filtered]);

  const filteredTotal = useMemo(
    () => filtered.reduce((acc, item) => acc + item.amount, 0),
    [filtered]
  );

  const handleExportCSV = () => {
    const csv = buildAnnualCSV(yearReceipts, summary, profile, yearInvoices, supplierAliases);
    downloadTextFile(
      csv,
      `to-dentro-do-limite-${summary.year}.csv`,
      'text/csv;charset=utf-8;'
    );
  };

  const handlePrintPDF = () => {
    window.print();
  };

  const whatsAppText = useMemo(
    () => buildWhatsAppSummaryText(summary, profile),
    [summary, profile]
  );

  const handleCopyWhatsApp = async () => {
    try {
      await navigator.clipboard.writeText(whatsAppText);
      setCopiedWhatsApp(true);
      window.setTimeout(() => setCopiedWhatsApp(false), 3000);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            Extrato e Gráficos ({summary.year})
          </h1>
          <p className="mt-1 text-base text-slate-600">
            Confira seus recebimentos mês a mês, filtre ou leve o resumo para o seu contador.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              if (!isPro && onRequestProUpgrade) {
                onRequestProUpgrade('Exportação em CSV');
                return;
              }
              handleExportCSV();
            }}
            className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl border bg-white px-3.5 py-2 text-sm font-bold text-slate-800 ${
              !isPro && onRequestProUpgrade
                ? 'border-[#DDD6FE] hover:bg-violet-50/50'
                : 'border-slate-300 hover:bg-slate-50'
            }`}
          >
            <Download className="h-4 w-4 text-[#6D28D9]" aria-hidden="true" />
            <span>CSV</span>
            {!isPro && onRequestProUpgrade && (
              <span className="inline-flex items-center gap-1 rounded-full bg-violet-100 px-2 py-0.5 text-[11px] font-bold text-[#6D28D9]">
                <Lock className="h-3 w-3" aria-hidden="true" />
                <span>Pro</span>
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              if (!isPro && onRequestProUpgrade) {
                onRequestProUpgrade('Exportação em PDF para contador');
                return;
              }
              handlePrintPDF();
            }}
            className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl border bg-white px-3.5 py-2 text-sm font-bold text-slate-800 ${
              !isPro && onRequestProUpgrade
                ? 'border-[#DDD6FE] hover:bg-violet-50/50'
                : 'border-slate-300 hover:bg-slate-50'
            }`}
          >
            <Printer className="h-4 w-4 text-[#6D28D9]" aria-hidden="true" />
            <span>Imprimir / PDF</span>
            {!isPro && onRequestProUpgrade && (
              <span className="inline-flex items-center gap-1 rounded-full bg-violet-100 px-2 py-0.5 text-[11px] font-bold text-[#6D28D9]">
                <Lock className="h-3 w-3" aria-hidden="true" />
                <span>Pro</span>
              </span>
            )}
          </button>

          <a
            href={buildWhatsAppHref(whatsAppText)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-emerald-600 px-3.5 py-2 text-sm font-bold text-white hover:bg-emerald-700"
          >
            <Share2 className="h-4 w-4" aria-hidden="true" />
            <span>WhatsApp</span>
          </a>

          <button
            type="button"
            onClick={handleCopyWhatsApp}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            {copiedWhatsApp ? (
              <>
                <Check className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                <span>Copiado</span>
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" aria-hidden="true" />
                <span>Copiar resumo</span>
              </>
            )}
          </button>
        </div>
      </div>

      {!isPro && onRequestProUpgrade && (
        <button
          type="button"
          onClick={() => onRequestProUpgrade('Exportação em CSV e PDF para o contador')}
          className="flex w-full flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#DDD6FE] bg-white px-4 py-3.5 text-left hover:bg-violet-50/50"
        >
          <div className="flex items-center gap-3">
            <Lock className="h-5 w-5 shrink-0 text-[#6D28D9]" aria-hidden="true" />
            <div>
              <p className="text-sm font-bold text-slate-900">
                Exportar em CSV e Imprimir / PDF
              </p>
              <p className="text-xs text-slate-600">
                Recurso do plano Pro para enviar o resumo pronto ao seu contador.
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-violet-100 px-3 py-1 text-xs font-bold text-[#6D28D9]">
            <Lock className="h-3 w-3" aria-hidden="true" />
            <span>Pro</span>
          </span>
        </button>
      )}

      {/* Gráficos */}
      <ChartsSection summary={summary} />

      {/* Filtros do Extrato */}
      <section className="rounded-3xl border border-[#E9E5F2] bg-white p-5 shadow-sm">
        <h2 className="text-lg font-extrabold text-slate-900">Filtrar lançamentos</h2>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="filter-month" className="block text-sm font-semibold text-slate-700">
              Mês
            </label>
            <select
              id="filter-month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900"
            >
              <option value="all">Todos os meses</option>
              {MONTH_NAMES_CAP_PT.map((name, idx) => (
                <option key={name} value={String(idx)}>
                  {name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="filter-method" className="block text-sm font-semibold text-slate-700">
              Forma de pagamento
            </label>
            <select
              id="filter-method"
              value={selectedMethod}
              onChange={(e) => setSelectedMethod(e.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900"
            >
              <option value="all">Todas as formas</option>
              {PAYMENT_METHODS.map((pm) => (
                <option key={pm.id} value={pm.id}>
                  {pm.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="filter-client" className="block text-sm font-semibold text-slate-700">
              Cliente
            </label>
            <input
              id="filter-client"
              type="text"
              value={clientQuery}
              onChange={(e) => setClientQuery(e.target.value)}
              placeholder="Buscar cliente..."
              className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-base text-slate-900"
            />
          </div>

          <div>
            <label htmlFor="filter-service" className="block text-sm font-semibold text-slate-700">
              Serviço
            </label>
            <input
              id="filter-service"
              type="text"
              value={serviceQuery}
              onChange={(e) => setServiceQuery(e.target.value)}
              placeholder="Buscar serviço..."
              className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-base text-slate-900"
            />
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#E9E5F2] pt-3 text-sm">
          <span className="text-slate-600">
            Mostrando <strong>{filtered.length}</strong>{' '}
            {filtered.length === 1 ? 'lançamento' : 'lançamentos'}
          </span>
          <span className="font-bold text-slate-900 font-mono-nums">
            Total filtrado: {formatBRL(filteredTotal)}
          </span>
        </div>
      </section>

      {/* Lista por mês */}
      {groupedByMonth.length === 0 ? (
        <div className="rounded-3xl border border-[#E9E5F2] bg-white p-8 text-center">
          <p className="text-lg font-bold text-slate-800">Nenhum recebimento encontrado</p>
          <p className="mt-1 text-base text-slate-600">
            Tente limpar os filtros ou lance um novo recebimento no botão +.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {groupedByMonth.map((group) => (
            <section
              key={group.monthIndex}
              className="rounded-3xl border border-[#E9E5F2] bg-white p-5 shadow-sm"
            >
              <div className="flex items-center justify-between gap-3 border-b border-[#E9E5F2] pb-3">
                <h3 className="text-lg font-extrabold text-slate-900">
                  {MONTH_NAMES_CAP_PT[group.monthIndex]} de {summary.year}
                </h3>
                <span className="text-lg font-extrabold text-[#6D28D9] font-mono-nums">
                  {formatBRL(group.total)}
                </span>
              </div>

              <ul className="divide-y divide-[#E9E5F2]">
                {group.items.map((item) => (
                  <li
                    key={item.id}
                    className="flex flex-col gap-3 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <p className="text-base font-bold text-slate-900">{item.service}</p>
                      <p className="mt-0.5 text-sm text-slate-600">
                        {formatDateBR(item.date)}
                        {item.client ? ` · ${item.client}` : ''} ·{' '}
                        {PAYMENT_METHOD_MAP[item.paymentMethod]?.label ?? item.paymentMethod}
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-3 sm:justify-end">
                      <span className="text-lg font-extrabold text-slate-900 font-mono-nums">
                        {formatBRL(item.amount)}
                      </span>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onEditReceipt(item)}
                          aria-label={`Editar ${item.service} de ${formatDateBR(item.date)}`}
                          className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-100"
                        >
                          <Pencil className="h-4 w-4" aria-hidden="true" />
                        </button>

                        {confirmDeleteId === item.id ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteReceipt(item.id);
                                setConfirmDeleteId(null);
                              }}
                              className="min-h-[44px] rounded-xl bg-red-600 px-3 text-sm font-bold text-white hover:bg-red-700"
                            >
                              Excluir
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="min-h-[44px] rounded-xl border border-slate-200 px-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-100"
                            >
                              Não
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(item.id)}
                            aria-label={`Excluir ${item.service} de ${formatDateBR(item.date)}`}
                            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-200 text-red-600 hover:bg-red-50"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
};
