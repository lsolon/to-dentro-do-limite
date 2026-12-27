import React, {useState} from 'react';
import {AlertTriangle, ArrowLeft, ArrowRight, Check, Sparkles} from 'lucide-react';
import {PROFESSIONS} from '../constants/professions';
import {DEMO_OPTIONS} from '../services/demoData';
import type {DemoProfileKey, ProfessionId, UserProfile} from '../types';
import {
  REQUISITOS_NANO,
  URL_RECEITA_CNPJ_PF,
  avaliarElegibilidadeNano,
} from '../utils/elegibilidade';
import {AppFooter} from './AppFooter';

interface OnboardingProps {
  initialProfile: UserProfile;
  referenceYear: number;
  onComplete: (profile: UserProfile) => void;
  onLoadDemo: (key: DemoProfileKey) => void;
}

export const Onboarding: React.FC<OnboardingProps> = ({
  initialProfile,
  referenceYear,
  onComplete,
  onLoadDemo,
}) => {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [name, setName] = useState(initialProfile.name);
  const [profession, setProfession] = useState<ProfessionId>(initialProfile.profession);
  const [customProfession, setCustomProfession] = useState(initialProfile.customProfession);
  const [isMEI, setIsMEI] = useState(initialProfile.isMEI);
  const [errorMsg, setErrorMsg] = useState('');
  const elegibilidade = avaliarElegibilidadeNano({profession, customProfession, isMEI});

  const handleNextFromStep1 = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setErrorMsg('Digite seu nome ou apelido para começar.');
      return;
    }
    setErrorMsg('');
    setStep(2);
  };

  const handleNextFromStep2 = () => {
    if (profession === 'outra' && !customProfession.trim()) {
      setErrorMsg('Conte qual é a sua profissão no campo abaixo.');
      return;
    }
    setErrorMsg('');
    setStep(3);
  };

  const handleFinish = () => {
    onComplete({
      name: name.trim(),
      profession,
      customProfession: profession === 'outra' ? customProfession.trim() : '',
      isMEI,
      onboardingCompleted: true,
    });
  };

  return (
    <div className="min-h-screen bg-[#FAF9FC] px-4 py-6 sm:px-6 lg:py-10">
      <div className="mx-auto max-w-4xl">
        <div className="mb-8 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img src={`${import.meta.env.BASE_URL}icon.svg`} alt="" className="h-10 w-10 rounded-xl" />
            <span className="text-xl font-extrabold tracking-tight text-slate-900">
              Tô Dentro do Limite
            </span>
          </div>
          <span className="text-sm font-semibold text-[#6D28D9]">Passo {step} de 3</span>
        </div>

        <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
          <section className="rounded-3xl border border-[#E9E5F2] bg-white p-6 shadow-sm sm:p-8 lg:col-span-7">
            <div className="mb-6 h-2 w-full overflow-hidden rounded-full bg-violet-100" aria-hidden="true">
              <div
                className="h-full rounded-full bg-[#6D28D9] transition-all duration-300"
                style={{width: `${(step / 3) * 100}%`}}
              />
            </div>

            {step === 1 && (
              <form onSubmit={handleNextFromStep1} className="space-y-5">
                <div>
                  <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
                    Olá! Como você prefere ser chamado(a)?
                  </h1>
                  <p className="mt-2 text-base text-slate-600">
                    Vamos acompanhar seus recebimentos de {referenceYear} de um jeito bem simples, sem complicação.
                  </p>
                </div>

                <div>
                  <label htmlFor="onboarding-name" className="block text-base font-semibold text-slate-800">
                    Seu nome
                  </label>
                  <input
                    id="onboarding-name"
                    type="text"
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      if (errorMsg) setErrorMsg('');
                    }}
                    placeholder="Ex.: Maria, João, Dona Ana..."
                    className="mt-2 min-h-[52px] w-full rounded-2xl border border-slate-300 bg-white px-4 text-lg text-slate-900 placeholder:text-slate-400 focus:border-[#6D28D9] focus:outline-none focus:ring-2 focus:ring-violet-200"
                  />
                  {errorMsg && (
                    <p role="alert" className="mt-2 text-sm font-semibold text-red-600">
                      {errorMsg}
                    </p>
                  )}
                </div>

                <button
                  type="submit"
                  className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-[#6D28D9] px-6 py-3.5 text-lg font-bold text-white transition-colors hover:bg-[#5B21B6]"
                >
                  <span>Continuar</span>
                  <ArrowRight className="h-5 w-5" aria-hidden="true" />
                </button>
              </form>
            )}

            {step === 2 && (
              <div className="space-y-5">
                <div>
                  <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
                    Qual é o seu trabalho principal?
                  </h1>
                  <p className="mt-2 text-base text-slate-600">
                    Assim já deixamos os atalhos de serviços prontos para você lançar rapidinho.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label="Escolha sua profissão">
                  {PROFESSIONS.map((prof) => {
                    const selected = profession === prof.id;
                    return (
                      <button
                        key={prof.id}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => {
                          setProfession(prof.id);
                          setErrorMsg('');
                        }}
                        className={`flex min-h-[64px] items-center gap-3 rounded-2xl border p-3.5 text-left transition-colors ${
                          selected
                            ? 'border-[#6D28D9] bg-violet-50 text-slate-900 ring-2 ring-violet-200'
                            : 'border-[#E9E5F2] bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <span className="text-2xl" aria-hidden="true">
                          {prof.emoji}
                        </span>
                        <span className="text-base font-semibold leading-tight">{prof.label}</span>
                      </button>
                    );
                  })}
                </div>

                {profession === 'outra' && (
                  <div>
                    <label htmlFor="custom-profession" className="block text-base font-semibold text-slate-800">
                      Escreva sua profissão
                    </label>
                    <input
                      id="custom-profession"
                      type="text"
                      value={customProfession}
                      onChange={(e) => {
                        setCustomProfession(e.target.value);
                        if (errorMsg) setErrorMsg('');
                      }}
                      placeholder="Ex.: Eletricista, doceira, fotógrafo..."
                      className="mt-2 min-h-[48px] w-full rounded-2xl border border-slate-300 px-4 text-base text-slate-900 focus:border-[#6D28D9] focus:outline-none focus:ring-2 focus:ring-violet-200"
                    />
                  </div>
                )}

                {errorMsg && (
                  <p role="alert" className="text-sm font-semibold text-red-600">
                    {errorMsg}
                  </p>
                )}

                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-2xl border border-slate-300 bg-white px-5 py-3 text-base font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <ArrowLeft className="h-5 w-5" aria-hidden="true" />
                    <span>Voltar</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleNextFromStep2}
                    className="inline-flex min-h-[52px] flex-1 items-center justify-center gap-2 rounded-2xl bg-[#6D28D9] px-6 py-3 text-lg font-bold text-white hover:bg-[#5B21B6]"
                  >
                    <span>Continuar</span>
                    <ArrowRight className="h-5 w-5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-5">
                <div>
                  <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
                    Você já tem CNPJ como MEI?
                  </h1>
                  <p className="mt-2 text-base text-slate-600">
                    Quem trabalha por conta própria sem MEI pode se enquadrar como{' '}
                    <strong>Nanoempreendedor</strong>, com limite igual à metade do MEI.
                  </p>
                </div>

                <div className="space-y-3" role="radiogroup" aria-label="Você já é MEI?">
                  <button
                    type="button"
                    role="radio"
                    aria-checked={!isMEI}
                    onClick={() => setIsMEI(false)}
                    className={`flex min-h-[76px] w-full items-start gap-3.5 rounded-2xl border p-4 text-left transition-colors ${
                      !isMEI
                        ? 'border-[#6D28D9] bg-violet-50 ring-2 ring-violet-200'
                        : 'border-[#E9E5F2] bg-white hover:bg-slate-50'
                    }`}
                  >
                    <span className="mt-0.5 text-2xl" aria-hidden="true">
                      🙋‍♀️
                    </span>
                    <div>
                      <div className="text-lg font-bold text-slate-900">
                        Não sou MEI (trabalho como pessoa física)
                      </div>
                      <div className="mt-1 text-sm text-slate-600">
                        Acompanhar o limite do Nanoempreendedor (50% do limite do MEI).
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    role="radio"
                    aria-checked={isMEI}
                    onClick={() => setIsMEI(true)}
                    className={`flex min-h-[76px] w-full items-start gap-3.5 rounded-2xl border p-4 text-left transition-colors ${
                      isMEI
                        ? 'border-[#6D28D9] bg-violet-50 ring-2 ring-violet-200'
                        : 'border-[#E9E5F2] bg-white hover:bg-slate-50'
                    }`}
                  >
                    <span className="mt-0.5 text-2xl" aria-hidden="true">
                      📄
                    </span>
                    <div>
                      <div className="text-lg font-bold text-slate-900">Já sou MEI</div>
                      <div className="mt-1 text-sm text-slate-600">
                        Acompanhar o limite anual completo do MEI.
                      </div>
                    </div>
                  </button>
                </div>

                {!isMEI && (
                  <div className="space-y-3">
                    {elegibilidade.nivel !== 'ok' && (
                      <div
                        role="alert"
                        className={`rounded-2xl border p-4 ${
                          elegibilidade.nivel === 'improvavel'
                            ? 'border-red-200 bg-red-50 text-red-900'
                            : 'border-amber-200 bg-amber-50 text-amber-900'
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
                          <div className="space-y-1.5 text-sm">
                            <p className="text-base font-bold">Confira antes de contar com o nano</p>
                            {elegibilidade.linhas.map((linha) => (
                              <p key={linha}>{linha}</p>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}

                    <div className="rounded-2xl border border-[#E9E5F2] bg-[#FAF9FC] p-4">
                      <p className="text-base font-bold text-slate-900">Para ser nano, você precisa:</p>
                      <ul className="mt-2 space-y-1 text-sm text-slate-700">
                        {REQUISITOS_NANO.map((requisito) => (
                          <li key={requisito} className="flex gap-2">
                            <span aria-hidden="true">•</span>
                            <span>{requisito}</span>
                          </li>
                        ))}
                      </ul>
                      <p className="mt-3 text-sm text-slate-600">
                        O app só acompanha o valor que você recebe. Para ter certeza do seu caso, use o guia
                        “Preciso de CNPJ?” da Receita ou fale com um contador.
                      </p>
                      <a
                        href={URL_RECEITA_CNPJ_PF}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-2 inline-flex min-h-[48px] items-center text-sm font-bold text-[#6D28D9] underline"
                      >
                        Abrir o guia da Receita
                      </a>
                    </div>
                  </div>
                )}

                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-2xl border border-slate-300 bg-white px-5 py-3 text-base font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <ArrowLeft className="h-5 w-5" aria-hidden="true" />
                    <span>Voltar</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleFinish}
                    className="inline-flex min-h-[52px] flex-1 items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-6 py-3 text-lg font-bold text-white hover:bg-emerald-700"
                  >
                    <Check className="h-5 w-5" aria-hidden="true" />
                    <span>Começar a usar</span>
                  </button>
                </div>
              </div>
            )}
          </section>

          <aside className="rounded-3xl border border-[#E9E5F2] bg-white p-6 shadow-sm lg:col-span-5">
            <div className="flex items-center gap-2 text-base font-bold text-slate-900">
              <Sparkles className="h-5 w-5 text-[#6D28D9]" aria-hidden="true" />
              <h2>Quer testar antes? Carregar exemplo</h2>
            </div>
            <p className="mt-1.5 text-sm text-slate-600">
              Escolha um perfil pronto com lançamentos do ano para ver o termômetro, gráficos e simulador funcionando na hora.
            </p>
            <div className="mt-4 space-y-3">
              {DEMO_OPTIONS.map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => onLoadDemo(opt.key)}
                  className="flex min-h-[68px] w-full items-center justify-between gap-3 rounded-2xl border border-[#E9E5F2] bg-[#FAF9FC] px-4 py-3 text-left transition-colors hover:border-[#6D28D9] hover:bg-violet-50"
                >
                  <div className="flex items-center gap-3">
                    <span className="text-2xl" aria-hidden="true">
                      {opt.emoji}
                    </span>
                    <div>
                      <div className="text-base font-bold text-slate-900">{opt.title}</div>
                      <div className="text-sm text-slate-600">{opt.subtitle}</div>
                    </div>
                  </div>
                  <span className="shrink-0 text-sm font-bold text-[#6D28D9]">{opt.monthlyEstimate}</span>
                </button>
              ))}
            </div>
          </aside>
        </div>

        <AppFooter />
      </div>
    </div>
  );
};
