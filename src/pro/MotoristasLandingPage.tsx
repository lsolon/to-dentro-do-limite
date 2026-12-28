import React from 'react';
import {DEFAULT_LIMITES_MEI} from '../constants/professions';
import {getNanoLimitForYear} from '../utils/calculations';
import {formatBRL} from '../utils/format';

/** Página de entrada dos anúncios para motoristas (?origem=motoristas-...). */
export const MotoristasLandingPage: React.FC<{
  onGoToLogin: (initialTab?: 'login' | 'signup') => void;
}> = ({onGoToLogin}) => {
  const ano = new Date().getFullYear();
  const limite = getNanoLimitForYear(DEFAULT_LIMITES_MEI, ano);
  const botao = (
    <button
      type="button"
      onClick={() => onGoToLogin('signup')}
      className="min-h-[56px] w-full rounded-2xl bg-[#FDE047] px-6 text-lg font-extrabold text-[#33007a] hover:bg-[#FACC15]"
    >
      Criar conta grátis
    </button>
  );

  return (
    <div className="min-h-screen bg-[#FAF9FC] text-slate-900">
      <header className="bg-[#5300B7] text-white">
        <div className="mx-auto max-w-lg px-5 pt-5 pb-8">
          <div className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-2 text-base font-extrabold">
              <img src={`${import.meta.env.BASE_URL}icon.svg`} alt="" className="h-9 w-9 rounded-xl" />
              Tô Dentro do Limite
            </span>
            <button
              type="button"
              onClick={() => onGoToLogin('login')}
              className="min-h-[48px] px-2 text-base font-bold underline"
            >
              Entrar
            </button>
          </div>
          <h1 className="mt-7 text-3xl leading-tight font-extrabold">
            Roda de aplicativo? De cada R$ 100, só <span className="text-[#FDE047]">R$ 25 contam</span>{' '}
            para o limite.
          </h1>
          <p className="mt-3 text-lg text-violet-100">
            O app faz essa conta e mostra quanto ainda cabe no ano.
          </p>
          <div className="mt-6">{botao}</div>
          <p className="mt-3 text-center text-sm text-violet-100">Grátis. Só precisa de e-mail e senha.</p>
        </div>
      </header>

      <main className="mx-auto max-w-lg space-y-5 px-5 py-7">
        <section className="rounded-3xl border border-[#E9E5F2] bg-white p-5">
          <h2 className="text-xl font-extrabold">Exemplo</h2>
          <dl className="mt-3 space-y-3 text-base">
            {[
              ['Recebeu no ano', formatBRL(48000)],
              ['Conta para o limite', formatBRL(12000)],
              [`Limite de ${ano}`, `menos de ${formatBRL(limite)}`],
            ].map(([nome, valor]) => (
              <div key={nome} className="flex justify-between gap-3">
                <dt className="text-slate-600">{nome}</dt>
                <dd className="text-right font-extrabold">{valor}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 rounded-xl bg-emerald-50 px-4 py-3 text-base font-bold text-emerald-800">
            Dentro do limite
          </p>
        </section>

        <section className="rounded-3xl border border-[#E9E5F2] bg-white p-5">
          <h2 className="text-xl font-extrabold">Como funciona</h2>
          <ol className="mt-3 space-y-3 text-base text-slate-700">
            <li><strong>1.</strong> Crie sua conta.</li>
            <li><strong>2.</strong> Lance o que recebeu. Pode ser o total do mês.</li>
            <li><strong>3.</strong> Veja quanto falta para o limite. O app avisa quando chegar perto.</li>
          </ol>
        </section>

        <section className="rounded-3xl border border-[#E9E5F2] bg-white p-5">
          <h2 className="text-xl font-extrabold">Que limite é esse?</h2>
          <p className="mt-2 text-base text-slate-700">
            É o do nanoempreendedor: quem trabalha por conta própria, sem MEI, e recebe pouco no ano. Abaixo do
            limite, não paga os novos impostos sobre consumo (CBS e IBS). O Imposto de Renda é outra conta.
          </p>
        </section>

        <div className="rounded-3xl bg-[#5300B7] p-5">{botao}</div>

        <p className="pb-4 text-sm text-slate-600">
          A regra dos 25% vale para corridas e entregas por aplicativo (Lei Complementar 214/2025, art. 26).
          Corrida particular conta inteira. Confirme seu enquadramento com um contador. Seus valores ficam só na
          sua conta. Feito por App Routine Tech. Não é um aplicativo do governo.
        </p>
      </main>
    </div>
  );
};
