import {PAYMENT_METHOD_MAP, PURCHASE_CATEGORY_MAP} from '../constants/professions';
import type {AnnualSummary, PurchaseInvoice, Receipt, UserProfile} from '../types';
import {formatBRL, formatDateBR, MONTH_NAMES_CAP_PT} from '../utils/format';
import {isChaveInterna, rotuloEmitente} from '../utils/nfe';

function escapeCsvCell(value: string): string {
  if (/[;"\n\r]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function buildAnnualCSV(
  receipts: Receipt[],
  summary: AnnualSummary,
  profile: UserProfile,
  invoices: PurchaseInvoice[] = [],
  supplierAliases: Record<string, string> = {}
): string {
  const lines: string[] = [];
  lines.push(`Relatório Anual - Tô Dentro do Limite`);
  lines.push(`Nome;${escapeCsvCell(profile.name || 'Autônomo(a)')}`);
  lines.push(`Ano de referência;${summary.year}`);
  lines.push(`Regime acompanhado;${summary.regimeLabel}`);
  lines.push(`Limite do ano;${summary.activeLimit.toFixed(2).replace('.', ',')}`);
  lines.push(`Total recebido no ano;${summary.totalYear.toFixed(2).replace('.', ',')}`);
  lines.push('');
  lines.push('RESUMO MENSAL');
  lines.push('Mês;Total (R$)');

  summary.monthlyTotals.forEach((total, idx) => {
    lines.push(`${MONTH_NAMES_CAP_PT[idx]};${total.toFixed(2).replace('.', ',')}`);
  });

  lines.push('');
  lines.push('LANÇAMENTOS DO ANO');
  lines.push('Data;Serviço;Cliente;Forma de Pagamento;Valor (R$)');

  const sorted = [...receipts].sort((a, b) => a.date.localeCompare(b.date));
  for (const r of sorted) {
    const methodLabel = PAYMENT_METHOD_MAP[r.paymentMethod]?.label ?? r.paymentMethod;
    lines.push(
      [
        formatDateBR(r.date),
        escapeCsvCell(r.service),
        escapeCsvCell(r.client || '-'),
        escapeCsvCell(methodLabel),
        r.amount.toFixed(2).replace('.', ','),
      ].join(';')
    );
  }

  lines.push('');
  lines.push('COMPRAS COM NOTA');
  lines.push('Data;Emitente (CNPJ);Chave;Valor (R$);Categoria;No meu CPF/CNPJ;Link da nota');

  const sortedInvoices = [...invoices].sort((a, b) => a.date.localeCompare(b.date));
  for (const inv of sortedInvoices) {
    const alias = supplierAliases[inv.decoded.cnpjRaw]?.trim();
    const emitente = rotuloEmitente(inv.chave, inv.decoded.cnpjFormatado, alias);
    const catLabel = PURCHASE_CATEGORY_MAP[inv.category]?.label ?? inv.category;
    lines.push(
      [
        formatDateBR(inv.date),
        escapeCsvCell(emitente),
        isChaveInterna(inv.chave) ? '-' : escapeCsvCell(`'${inv.chave}`),
        inv.amount.toFixed(2).replace('.', ','),
        escapeCsvCell(catLabel),
        inv.inMyCpfCnpj ? 'Sim' : 'Não',
        escapeCsvCell(inv.qrUrl || '-'),
      ].join(';')
    );
  }

  return '\uFEFF' + lines.join('\r\n');
}

export function downloadTextFile(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], {type: mimeType});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function buildWhatsAppSummaryText(summary: AnnualSummary, profile: UserProfile): string {
  const nome = profile.name ? `${profile.name} — ` : '';
  const statusTexto =
    summary.exceededBy > 0
      ? `Passou do limite em ${formatBRL(summary.exceededBy)}.`
      : `Ainda cabem ${formatBRL(summary.remaining)} até o limite.`;

  return [
    `*Resumo ${summary.year} — ${nome}Tô Dentro do Limite*`,
    `Regime: ${summary.regimeLabel}`,
    `Total recebido: ${formatBRL(summary.totalYear)}`,
    `Limite do ano: ${formatBRL(summary.activeLimit)} (${summary.percentage.toFixed(1).replace('.', ',')}%)`,
    statusTexto,
    `Lançamentos registrados: ${summary.receiptCount}`,
    ``,
    `Obs.: Controle pessoal de recebimentos. Confirmar enquadramento com contador.`,
  ].join('\n');
}

export function buildWhatsAppHref(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
