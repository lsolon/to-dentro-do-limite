import React from 'react';
import {BookOpen} from 'lucide-react';

interface FaqItem {
  question: string;
  answer: string;
}

const FAQ_ITEMS: FaqItem[] = [
  {
    question: 'O que é nanoempreendedor?',
    answer:
      'É a pessoa física que trabalha por conta própria (como diarista, manicure, costureira ou professor particular), não é MEI e recebe no ano menos que a metade do limite do MEI. Quem fica nessa faixa não paga IBS nem CBS.',
  },
  {
    question: 'Até quando fico sem precisar de CNPJ e nota fiscal?',
    answer:
      'Pelas regras da Reforma Tributária, o nanoempreendedor fica dispensado de inscrição no CNPJ e de emitir nota fiscal até 31/12/2028, desde que mantenha o total anual abaixo do limite.',
  },
  {
    question: 'CNPJ técnico vira empresa?',
    answer:
      'Não! Se você passar do limite e continuar trabalhando como pessoa física, precisará de um "CNPJ técnico". Ele serve apenas como número de identificação fiscal para emitir nota e pagar CBS/IBS, sem transformar você em uma empresa tradicional.',
  },
  {
    question: 'Vale a pena abrir MEI se eu passar do limite?',
    answer:
      'Em muitos casos sim, porque o MEI paga uma guia mensal fixa (DAS) que costuma ser bem menor do que a alíquota padrão da CBS/IBS e ainda inclui contribuição para o INSS. Mas cada profissão tem regras próprias — vale confirmar com um contador.',
  },
  {
    question: 'O que conta como receita no meu limite?',
    answer:
      'Conta tudo o que você recebeu pelos seus serviços no ano (Pix, dinheiro, cartão ou transferência), sem descontar gastos do dia a dia como transporte ou material. Salário com carteira assinada (CLT) não entra nessa conta de autônomo.',
  },
  {
    question: 'O que são os créditos de compras na CBS/IBS?',
    answer:
      'Se você passar do limite e virar contribuinte da CBS/IBS como pessoa física, o imposto embutido nos materiais e equipamentos que comprar com nota fiscal para trabalhar pode abater uma parte do imposto que você teria que pagar.',
  },
  {
    question: 'Foto da nota vale?',
    answer:
      'A foto ajuda a organizar, mas o que vale é a nota eletrônica registrada na SEFAZ. Por isso o app guarda a chave e o link de consulta. Só notas no seu CPF/CNPJ contam para crédito, e só para quem passou do limite.',
  },
  {
    question: 'O que o app sabe sobre mim?',
    answer:
      'Seus recebimentos e notas ficam só na sua conta. As notas mostram seu CPF; ninguém além de você vê esses dados. Para melhorar o app, registramos apenas seu e-mail, a data de cadastro e quantas vezes você acessa.',
  },
];

export const LearnView: React.FC = () => {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
          Aprenda sem complicação
        </h1>
        <p className="mt-1 text-base text-slate-600">
          Respostas diretas sobre o nanoempreendedor, MEI e Reforma Tributária, sem termos difíceis.
        </p>
      </div>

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
            <p className="mt-2 text-base leading-relaxed text-slate-700">{item.answer}</p>
          </article>
        ))}
      </div>
    </div>
  );
};
