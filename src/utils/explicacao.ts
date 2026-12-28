import type {AppSettings, ProfessionId, Receipt, UserProfile} from '../types';
import {
  calculateAnnualSummary,
  filterReceiptsByYear,
  getIrpfThresholdsForYear,
  getMeiDasForYear,
  getNanoLimitForYear,
  parseReceiptMonthIndex,
} from './calculations';
import {avaliarElegibilidadeNano} from './elegibilidade';
import {formatBRL, MONTH_NAMES_PT} from './format';

export interface BlocoExplicacao {
  titulo: string;
  linhas: string[];
}

const LEVA_PASSAGEIRO = /corrida|viagem|passageiro/i;
const LEVA_CARGA = /entrega|frete|carga/i;

/**
 * Quanto do recebimento entra na conta do Imposto de Renda. Transporte de passageiros: a Receita
 * considera no mínimo 60% do valor bruto (Lei 7.713/1988, art. 9º). Na dúvida (entrega, frete ou
 * outro serviço), conta o valor inteiro, para nunca mostrar menos imposto do que pode haver.
 */
export function parteNoImpostoDeRenda(
  receipt: Pick<Receipt, 'service' | 'amount'>,
  profession: ProfessionId
): number {
  const passageiro =
    profession === 'motorista' &&
    LEVA_PASSAGEIRO.test(receipt.service) &&
    !LEVA_CARGA.test(receipt.service);
  return passageiro ? receipt.amount * 0.6 : receipt.amount;
}

/** Mês com a maior parte sujeita ao Imposto de Renda. null se não há lançamentos no ano. */
export function maiorMesNoImpostoDeRenda(
  receipts: Receipt[],
  profession: ProfessionId,
  year: number
): {mes: number; recebido: number; conta: number} | null {
  const meses = Array.from({length: 12}, (_, mes) => ({mes, recebido: 0, conta: 0}));
  for (const r of filterReceiptsByYear(receipts, year)) {
    const m = parseReceiptMonthIndex(r.date);
    if (m < 0) continue;
    meses[m].recebido += r.amount;
    meses[m].conta += parteNoImpostoDeRenda(r, profession);
  }
  const maior = meses.reduce((a, b) => (b.conta > a.conta ? b : a));
  return maior.conta > 0 ? maior : null;
}

/**
 * Explica o caso em linguagem simples. Com `receipts`, usa os números da pessoa; sem eles,
 * explica a profissão de forma geral (quando a pessoa olha uma profissão que não é a dela).
 */
export function explicarCaso(
  profile: Pick<UserProfile, 'profession' | 'customProfession' | 'isMEI'>,
  settings: AppSettings,
  receipts?: Receipt[]
): BlocoExplicacao[] {
  const year = settings.referenceYear;
  const {profession, isMEI} = profile;
  const motorista = profession === 'motorista';
  const nano = getNanoLimitForYear(settings.limitesMEI, year);
  const das = formatBRL(getMeiDasForYear(settings, year));
  const {isencaoAte, reducaoAte} = getIrpfThresholdsForYear(settings.irpfMensal, year);
  const elegibilidade = avaliarElegibilidadeNano(profile);
  const resumo = receipts ? calculateAnnualSummary(receipts, settings, profile) : null;

  const limite: string[] = [];
  if (isMEI) {
    limite.push(`Quem é MEI pode receber até ${formatBRL(nano * 2)} em ${year}.`);
  } else {
    limite.push(`Sem MEI, o total de ${year} precisa ficar abaixo de ${formatBRL(nano)}.`);
    if (motorista) {
      limite.push(
        'De cada R$ 100 que você recebe do aplicativo, contam só R$ 25. Corrida ou frete particular conta inteiro.'
      );
    } else {
      limite.push('Conta tudo o que você recebe pelo trabalho, sem descontar material, passagem ou outros gastos.');
    }
  }
  if (resumo && resumo.totalYear > 0) {
    limite.push(
      resumo.countedYear < resumo.totalYear
        ? `Você lançou ${formatBRL(resumo.totalYear)}. Para o limite, contam ${formatBRL(resumo.countedYear)}.`
        : `Você lançou ${formatBRL(resumo.totalYear)}.`
    );
    limite.push(
      resumo.isOverLimit
        ? 'Você passou do limite. Fale com um contador para escolher o melhor caminho.'
        : `Você está dentro do limite. Ainda cabem ${formatBRL(resumo.remaining)}.`
    );
  }

  const novos: string[] = isMEI
    ? [`O MEI paga um boleto fixo por mês (cerca de ${das}). A parte do novo imposto já vem nele.`]
    : [
        'Quem é nano e fica abaixo do limite não paga CBS nem IBS.',
        `Se preferir abrir MEI, o boleto é de cerca de ${das} por mês e já inclui o INSS.`,
      ];

  const ir: string[] = [
    'É uma conta separada: ficar dentro do limite não livra do Imposto de Renda.',
  ];
  if (isMEI) {
    ir.push(
      'O boleto do MEI não inclui o Imposto de Renda da pessoa. Uma parte do que você ganha é isenta e outra pode entrar na sua declaração. Um contador faz essa conta.'
    );
  } else {
    if (motorista) {
      ir.push(
        'Para quem leva passageiros, de cada R$ 100 contam R$ 60. Os outros R$ 40 são considerados gastos, como combustível e manutenção.',
        'Entrega e frete têm outra regra. Aqui o app conta o valor inteiro, por segurança.'
      );
    }
    ir.push(
      `Até ${formatBRL(isencaoAte)} por mês nessa conta, não há imposto a pagar. De lá até ${formatBRL(reducaoAte)}, há desconto. Acima disso, vale a tabela normal.`
    );
    const maior = receipts ? maiorMesNoImpostoDeRenda(receipts, profession, year) : null;
    if (maior) {
      const nome = MONTH_NAMES_PT[maior.mes];
      const conta =
        maior.conta < maior.recebido
          ? `Seu maior mês foi ${nome}: ${formatBRL(maior.recebido)}, dos quais contam ${formatBRL(maior.conta)}.`
          : `Seu maior mês foi ${nome}: ${formatBRL(maior.conta)}.`;
      ir.push(
        maior.conta <= isencaoAte
          ? `${conta} Só com esse trabalho, você não teria imposto a pagar.`
          : `${conta} Passou de ${formatBRL(isencaoAte)}: pode haver imposto a pagar nesse mês, pelo carnê-leão.`
      );
    }
    ir.push('Tem salário, aposentadoria ou aluguel? Some tudo: o resultado pode mudar.');
  }
  ir.push('Mesmo sem imposto a pagar, você pode ter que entregar a declaração anual.');

  const blocos: BlocoExplicacao[] = [];
  if (elegibilidade.linhas.length > 0) {
    blocos.push({titulo: 'Confira primeiro', linhas: elegibilidade.linhas});
  } else if (profession === 'outra' && !isMEI) {
    blocos.push({
      titulo: 'Confira primeiro',
      linhas: ['Para ser nano, sua ocupação precisa ser uma das que o MEI pode exercer.'],
    });
  }
  blocos.push(
    {titulo: `Limite de ${year}`, linhas: limite},
    {titulo: 'Novos impostos (CBS e IBS)', linhas: novos},
    {titulo: 'Imposto de Renda', linhas: ir},
    {
      titulo: 'INSS',
      linhas: isMEI
        ? ['Já está no boleto do MEI. Pague todo mês para manter a proteção.']
        : ['Não é automático. Sem pagar o INSS, você pode ficar sem aposentadoria e auxílio-doença.'],
    }
  );
  return blocos;
}
