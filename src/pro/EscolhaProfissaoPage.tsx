import React from 'react';
import {CATEGORIAS_ESCOLHA} from '../constants/categorias';

/** Página do link da bio (?origem=escolha-...): a pessoa escolhe o trabalho e segue para a página dele. */
export const EscolhaProfissaoPage: React.FC<{
  onEscolher: (categoria: string) => void;
  onGoToLogin: (initialTab?: 'login' | 'signup') => void;
}> = ({onEscolher, onGoToLogin}) => (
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
          Qual é o seu <span className="text-[#FDE047]">trabalho</span>?
        </h1>
        <p className="mt-3 text-lg text-violet-100">
          Escolha o seu. O app é grátis e mostra quanto ainda cabe no limite do ano.
        </p>
      </div>
    </header>

    <main className="mx-auto max-w-lg px-5 py-7">
      <ul className="space-y-3">
        {CATEGORIAS_ESCOLHA.map((categoria) => (
          <li key={categoria.id}>
            <button
              type="button"
              onClick={() => onEscolher(categoria.id)}
              className="flex min-h-[72px] w-full items-center gap-4 rounded-2xl border border-[#E9E5F2] bg-white px-4 py-3 text-left transition-colors hover:border-[#6D28D9] hover:bg-violet-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6D28D9] active:bg-violet-100"
            >
              <span className="text-3xl" aria-hidden="true">
                {categoria.emoji}
              </span>
              <span className="block">
                <span className="block text-lg leading-snug font-extrabold">{categoria.rotulo}</span>
                <span className="block text-base text-slate-600">{categoria.exemplos}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>

      <p className="pt-6 pb-4 text-sm text-slate-600">
        Para quem trabalha por conta própria e não é MEI. Confirme seu enquadramento com um contador. Seus
        valores ficam só na sua conta. Feito por App Routine Tech. Não é um aplicativo do governo.
      </p>
    </main>
  </div>
);
