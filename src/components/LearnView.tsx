import React from 'react';
import {BookOpen, ExternalLink} from 'lucide-react';
import type {AppData} from '../types';
import {DEFAULT_LIMITES_MEI} from '../constants/professions';
import {URL_GUIA_RECEITA_CNPJ_PF, URL_RECEITA_CNPJ_PF} from '../utils/elegibilidade';
import {formatBRL} from '../utils/format';
import {EntendaSeuCaso} from './EntendaSeuCaso';
import {ShareAppButton} from './ShareAppButton';

interface FaqItem {
  question: string;
  answer: string[];
}

const nano2026 = DEFAULT_LIMITES_MEI['2026'] / 2;
const nano2027 = DEFAULT_LIMITES_MEI['2027'] / 2;
const porMes = (valor: number) => formatBRL(Math.floor((valor / 12) * 100) / 100);

// Revisado em dezembro de 2026 (LC 214/2025, LC 238/2026, Ato Conjunto RFB/CGIBS nº 6/2026,
// Decreto 13.140/2026, Lei 15.270/2025, Guia da Receita "CNPJ para Pessoas Físicas" v1.2).
// Ao mudar uma regra, atualize também ATUALIZADO_EM.
const ATUALIZADO_EM = 'dezembro de 2026';

const FAQ_ITEMS: FaqItem[] = [
  {
    question: 'O que é nanoempreendedor?',
    answer: [
      'É quem trabalha por conta própria, sem ser MEI, e recebe pouco no ano.',
      `Em 2026, o total do ano precisa ficar abaixo de ${formatBRL(nano2026)} (mais ou menos ${porMes(nano2026)} por mês).`,
      `Em 2027, o limite sobe para menos de ${formatBRL(nano2027)} (mais ou menos ${porMes(nano2027)} por mês).`,
      'Quem fica abaixo do limite não paga os novos impostos sobre consumo (CBS e IBS).',
    ],
  },
  {
    question: 'Quem pode ser nanoempreendedor?',
    answer: [
      'Segundo a Receita, você precisa cumprir os quatro pontos:',
      '1) Não ser MEI.',
      `2) Receber, no ano, menos da metade do limite do MEI (em 2027, menos de ${formatBRL(nano2027)}).`,
      '3) Não ter nenhum impedimento do MEI.',
      '4) Trabalhar numa ocupação que o MEI pode exercer.',
      'Profissões com conselho (como advogado, médico e engenheiro) em geral ficam de fora. Se for o seu caso, veja o guia "Preciso de CNPJ?" da Receita ou fale com um contador.',
    ],
  },
  {
    question: 'Preciso abrir CNPJ ou dar nota fiscal?',
    answer: [
      'Se você é nanoempreendedor, não. Até 31/12/2028 você não precisa de CNPJ nem de nota fiscal.',
      'Você continua trabalhando só com o seu CPF.',
      'A exceção é se você mesmo escolher entrar no regime regular. Aí passa a ter CNPJ, dar nota e pagar o imposto.',
      'Se você não for nano (por exemplo, passou do limite ou tem profissão com conselho), a partir de 1º/1/2027 pode precisar do CNPJ de pessoa física e de dar nota. Veja o guia "Preciso de CNPJ?" da Receita.',
    ],
  },
  {
    question: 'O que entra na conta do limite?',
    answer: [
      'Tudo o que você recebe pelo seu trabalho: Pix, dinheiro, cartão ou transferência.',
      'Não desconte gastos como material ou passagem.',
      'Salário de carteira assinada não entra nessa conta.',
    ],
  },
  {
    question: 'Sou motorista ou entregador de aplicativo. Como conta?',
    answer: [
      'O que você recebe de aplicativo (Uber, 99, iFood e outros) conta só 25% no limite.',
      'Exemplo: recebeu R$ 1.000 do aplicativo? Para o limite, contam R$ 250.',
      'Corrida, viagem ou frete particular (fora do aplicativo) contam o valor inteiro.',
      'Ao lançar, escolha "Corrida por aplicativo" ou "Entrega por aplicativo". O app faz a conta.',
    ],
  },
  {
    question: 'E se eu passar do limite?',
    answer: [
      'Você deixa de ser nanoempreendedor.',
      'Aí tem dois caminhos: abrir um MEI ou continuar como pessoa física pagando o novo imposto.',
      'O governo ainda não explicou a partir de quando a mudança vale. Antes de passar, fale com um contador.',
      'Veja na aba Simulador quanto você pagaria em cada caminho.',
    ],
  },
  {
    question: 'Se eu continuar sem MEI, viro empresa?',
    answer: [
      'Não. Pode ser que você precise fazer um cadastro de CNPJ no seu nome, mas você continua sendo pessoa física.',
      'Esse cadastro serve só para dar nota e pagar o imposto.',
    ],
  },
  {
    question: 'Vale a pena abrir MEI?',
    answer: [
      'Muitas vezes, sim. O MEI paga um boleto fixo por mês (o DAS).',
      'Em 2026, para quem presta serviço, o DAS é de R$ 86,05 por mês. Em 2027, deve ficar em cerca de R$ 94,15.',
      'Esse boleto já inclui o INSS, que dá direito a aposentadoria e outros benefícios.',
      'Confira se a sua atividade é permitida no MEI e fale com um contador.',
    ],
  },
  {
    question: 'Os limites vão mudar?',
    answer: [
      'Uma lei nova (LC 238/2026) aumenta o limite do MEI para R$ 110 mil em 2027 e R$ 140 mil em 2028. O limite do nanoempreendedor sobe junto.',
      'O aumento ainda depende do orçamento do governo. Se mudar, o app será atualizado.',
    ],
  },
  {
    question: 'Ser nanoempreendedor me livra do Imposto de Renda?',
    answer: [
      'Não. O Imposto de Renda é outra conta.',
      'Quem ganha até R$ 5.000 por mês, somando tudo, não paga. De R$ 5.000 a R$ 7.350, paga com desconto.',
      'Para motorista que leva passageiros, contam 60% do que recebe. Os outros 40% são considerados gastos.',
      'Se você recebe de pessoas e passa disso, pode ter que pagar todo mês pelo carnê-leão. No ano seguinte, veja se precisa entregar a declaração anual. Peça ajuda a um contador.',
    ],
  },
  {
    question: 'Para que guardar as notas das minhas compras?',
    answer: [
      'Ajuda de dois jeitos.',
      'Imposto de Renda: se você recebe de pessoas e paga carnê-leão, os gastos do trabalho com nota ou recibo podem diminuir o imposto do mês (no Livro-Caixa). Transporte, combustível, gastos com carro, máquinas e móveis não entram nessa conta.',
      'Novo imposto: se um dia você passar do limite e pagar CBS e IBS, o imposto das compras do trabalho pode ser descontado.',
      'Guarde notas e recibos por pelo menos 5 anos. Vale a nota que está no seu CPF. A foto ajuda a organizar, mas o que vale é a nota registrada na Secretaria da Fazenda (SEFAZ).',
      'Se você não paga carnê-leão e fica abaixo do limite, guardar não muda nada hoje. Na dúvida, pergunte a um contador.',
    ],
  },
  {
    question: 'O que o app sabe sobre mim?',
    answer: [
      'Seus recebimentos e notas ficam só na sua conta. Ninguém além de você vê esses dados.',
      'Para melhorar o app, registramos apenas seu e-mail, a data de cadastro, quantas vezes você acessa e, se veio de um anúncio, qual foi.',
    ],
  },
];

const FONTES: Array<{label: string; url: string}> = [
  {label: 'Nanoempreendedor — Ministério do Empreendedorismo', url: 'https://www.gov.br/memp/pt-br/prospera-mei/nanomei'},
  {label: 'Teto do MEI — Ministério do Empreendedorismo', url: 'https://www.gov.br/memp/pt-br/prospera-mei/teto-do-mei'},
  {label: 'Preciso de CNPJ? — Receita Federal', url: URL_RECEITA_CNPJ_PF},
  {label: 'CNPJ para pessoas físicas: perguntas e respostas — Receita Federal', url: URL_GUIA_RECEITA_CNPJ_PF},
  {label: 'Lei Complementar 214/2025 (art. 26)', url: 'https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp214.htm'},
  {label: 'Lei Complementar 238/2026 (novo limite do MEI)', url: 'https://planalto.gov.br/ccivil_03/leis/lcp/lcp238.htm'},
];

export const LearnView: React.FC<{
  data: Pick<AppData, 'profile' | 'settings' | 'receipts'>;
}> = ({data}) => {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
          Aprenda sem complicação
        </h1>
        <p className="mt-1 text-base text-slate-600">
          Respostas curtas sobre nanoempreendedor, MEI e os novos impostos.
        </p>
      </div>

      <EntendaSeuCaso data={data} />

      <div className="grid gap-4 md:grid-cols-2">
        {FAQ_ITEMS.map((item, idx) => (
          <article
            key={item.question}
            className="rounded-3xl border border-[#E9E5F2] bg-white p-6 shadow-sm"
          >
            <div className="flex items-center gap-2 text-xs font-bold text-[#6D28D9]">
              <BookOpen className="h-4 w-4" aria-hidden="true" />
              <span>Dúvida {idx + 1}</span>
            </div>
            <h2 className="mt-2 text-lg font-extrabold text-slate-900">{item.question}</h2>
            <div className="mt-2 space-y-2 text-base leading-relaxed text-slate-700">
              {item.answer.map((line) => (
                <p key={line}>{line}</p>
              ))}
            </div>
          </article>
        ))}
      </div>

      <section className="rounded-3xl border border-[#E9E5F2] bg-white p-6 shadow-sm">
        <h2 className="text-lg font-extrabold text-slate-900">Conhece alguém que trabalha por conta própria?</h2>
        <p className="mt-1 text-base text-slate-600">
          Diarista, manicure, motorista, professor particular... Mande o app para essa pessoa também.
        </p>
        <div className="mt-4">
          <ShareAppButton />
        </div>
      </section>

      <section className="rounded-3xl border border-[#E9E5F2] bg-[#FAF9FC] p-6">
        <h2 className="text-base font-extrabold text-slate-900">De onde vêm essas informações</h2>
        <p className="mt-1 text-sm text-slate-600">
          Conferido em {ATUALIZADO_EM} nos sites do governo. As regras ainda podem mudar. Confirme o seu caso
          com um contador.
        </p>
        <ul className="mt-3 space-y-2">
          {FONTES.map((f) => (
            <li key={f.url}>
              <a
                href={f.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-[#6D28D9] underline hover:text-[#5B21B6]"
              >
                <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{f.label}</span>
              </a>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
};
