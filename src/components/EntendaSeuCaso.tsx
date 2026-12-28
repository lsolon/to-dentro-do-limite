import React, {useState} from 'react';
import {PROFESSIONS} from '../constants/professions';
import type {AppData, ProfessionId} from '../types';
import {explicarCaso} from '../utils/explicacao';

type Dados = Pick<AppData, 'profile' | 'settings' | 'receipts'>;

export const EntendaSeuCaso: React.FC<{data: Dados}> = ({data}) => {
  const {profile, settings, receipts} = data;
  const [profissao, setProfissao] = useState<ProfessionId>(profile.profession);
  const minha = profissao === profile.profession;
  const blocos = minha
    ? explicarCaso(profile, settings, receipts)
    : explicarCaso({profession: profissao, customProfession: '', isMEI: false}, settings);

  return (
    <section
      aria-labelledby="entenda-titulo"
      className="rounded-3xl border-2 border-[#DDD6FE] bg-white p-6 shadow-sm"
    >
      <h2 id="entenda-titulo" className="text-xl font-extrabold text-slate-900">
        {minha ? 'Entenda o seu caso' : 'Entenda outra profissão'}
      </h2>
      <label htmlFor="entenda-profissao" className="mt-3 block text-sm font-bold text-slate-700">
        Profissão
      </label>
      <select
        id="entenda-profissao"
        value={profissao}
        onChange={(e) => setProfissao(e.target.value as ProfessionId)}
        className="mt-1.5 min-h-[48px] w-full max-w-sm rounded-xl border border-slate-300 bg-white px-3.5 text-base font-bold text-slate-900"
      >
        {PROFESSIONS.map((p) => (
          <option key={p.id} value={p.id}>
            {p.emoji}{' '}
            {p.id === 'outra' && p.id === profile.profession && profile.customProfession
              ? profile.customProfession
              : p.label}
            {p.id === profile.profession ? ' (você)' : ''}
          </option>
        ))}
      </select>

      <div className="mt-5 grid gap-4 md:grid-cols-2" aria-live="polite">
        {blocos.map((b) => (
          <div key={b.titulo} className="rounded-2xl bg-[#FAF9FC] p-4">
            <h3 className="text-base font-extrabold text-[#5B21B6]">{b.titulo}</h3>
            <div className="mt-2 space-y-2 text-base leading-relaxed text-slate-700">
              {b.linhas.map((l) => (
                <p key={l}>{l}</p>
              ))}
            </div>
          </div>
        ))}
      </div>
      <p className="mt-4 text-sm text-slate-600">
        É uma estimativa com base no que você lançou. Confirme seu enquadramento com um contador.
      </p>
    </section>
  );
};
