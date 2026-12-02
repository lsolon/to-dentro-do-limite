import React, {useState} from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Calculator,
  CalendarCheck,
  Crown,
  Lock,
  Plus,
  Repeat,
  Sparkles,
  X,
} from 'lucide-react';
import {getProfessionMeta, PAYMENT_METHOD_MAP} from '../constants/professions';
import {DEMO_OPTIONS} from '../services/demoData';
import type {AnnualSummary, AppTab, DemoProfileKey, Receipt, UserProfile} from '../types';
import {formatBRL, formatDateBR, formatPercentBR} from '../utils/format';
import {ShareAppButton} from './ShareAppButton';
import {ThermometerCard} from './ThermometerCard';

interface DashboardViewProps {
  profile: UserProfile;
  summary: AnnualSummary;
  lastReceipt: Receipt | null;
  recentReceipts: Receipt[];
  showMonthlyReminderBanner: boolean;
  isPro?: boolean;
  onRequestProUpgrade?: (featureLabel: string) => void;
  onDismissReminder: () => void;
  onOpenNewReceipt: () => void;
  onRepeatLastReceipt: () => void;
  onNavigate: (tab: AppTab) => void;
  onLoadDemo: (key: DemoProfileKey) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  profile,
  summary,
  lastReceipt,
  recentReceipts,
  showMonthlyReminderBanner,
  isPro = true,
  onRequestProUpgrade,
  onDismissReminder,
  onOpenNewReceipt,
  onRepeatLastReceipt,
  onNavigate,
  onLoadDemo,
}) => {
  const [proBannerDismissed, setProBannerDismissed] = useState(false);

  const profMeta = getProfessionMeta(profile.profession);
  const professionLabel =
    profile.profession === 'outra' && profile.customProfession
      ? profile.customProfession
      : profMeta.label;

  return (
    <div className="space-y-6">
      {/* Saudação amigável */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-semibold text-slate-600">
            <span aria-hidden="true">{profMeta.emoji}</span> {professionLabel} · {summary.regimeLabel}
          </p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            Olá, {profile.name || 'autônomo(a)'}!
          </h1>
        </div>

        <button
          type="button"
          onClick={onOpenNewReceipt}
          className="hidden min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-[#6D28D9] px-5 py-3 text-base font-bold text-white shadow-sm transition-colors hover:bg-[#5B21B6] md:inline-flex"
        >
          <Plus className="h-5 w-5" aria-hidden="true" />
          <span>Lançar recebimento</span>
        </button>
      </div>

      {/* Banner discreto do Pro (somente no Grátis, dispensável) */}
      {!isPro && !proBannerDismissed && onRequestProUpgrade && (
        <div
          role="region"
          aria-label="Conheça o plano Pro"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#DDD6FE] bg-violet-50/70 px-4 py-3"
        >
          <button
            type="button"
            onClick={() => onRequestProUpgrade('Plano Pro completo')}
            className="flex flex-1 items-center gap-2.5 text-left text-sm font-semibold text-slate-800 hover:text-[#5B21B6]"
          >
            <Crown className="h-4 w-4 shrink-0 text-[#6D28D9]" aria-hidden="true" />
            <span>Conheça o Pro: relatórios para o contador e alertas do limite</span>
          </button>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onRequestProUpgrade('Plano Pro completo')}
              className="min-h-[36px] rounded-xl bg-white px-3 py-1 text-xs font-bold text-[#6D28D9] ring-1 ring-violet-200 hover:bg-violet-50"
            >
              Ver Pro
            </button>
            <button
              type="button"
              onClick={() => setProBannerDismissed(true)}
              aria-label="Dispensar aviso do Plano Pro"
              className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-xl text-slate-500 hover:bg-violet-100 hover:text-slate-800"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* Lembrete mensal suave */}
      {showMonthlyReminderBanner && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-violet-200 bg-violet-50 px-4 py-3.5"
        >
          <div className="flex items-center gap-3">
            <CalendarCheck className="h-5 w-5 shrink-0 text-[#6D28D9]" aria-hidden="true" />
            <p className="text-sm font-medium text-slate-800">
              Lembrete do mês: já lançou tudo o que recebeu este mês?
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenNewReceipt}
              className="min-h-[40px] rounded-xl bg-[#6D28D9] px-3.5 py-1.5 text-sm font-bold text-white hover:bg-[#5B21B6]"
            >
              Lançar agora
            </button>
            <button
              type="button"
              onClick={onDismissReminder}
              className="min-h-[40px] rounded-xl px-3 py-1.5 text-sm font-semibold text-slate-600 hover:bg-violet-100"
            >
              Já lancei
            </button>
          </div>
        </div>
      )}

      {/* Alerta de faixa de limite (70%, 90%, 100%) */}
      {summary.percentage >= 70 &&
        (isPro || !onRequestProUpgrade ? (
          <div
            role="alert"
            className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3.5 ${
              summary.percentage >= 100
                ? 'border-red-200 bg-red-50 text-red-900'
                : summary.percentage >= 90
                  ? 'border-red-200 bg-red-50 text-red-900'
                  : 'border-amber-200 bg-amber-50 text-amber-900'
            }`}
          >
            <div className="flex items-center gap-3">
              <AlertTriangle className="h-5 w-5 shrink-0" aria-hidden="true" />
              <p className="text-sm font-semibold sm:text-base">
                {summary.percentage >= 100
                  ? `Atenção: você chegou a ${formatPercentBR(summary.percentage)} do limite de ${summary.year}. Veja o que muda no simulador.`
                  : summary.percentage >= 90
                    ? `Alerta de 90%: você já usou ${formatPercentBR(summary.percentage)} do limite de ${summary.year}.`
                    : `Aviso de 70%: você já usou ${formatPercentBR(summary.percentage)} do limite de ${summary.year}.`}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('simulador')}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-white px-3.5 py-1.5 text-sm font-bold text-slate-900 shadow-xs ring-1 ring-slate-200 hover:bg-slate-50"
            >
              <span>Simular: E se eu passar?</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => onRequestProUpgrade('Alertas de 70%, 90% e 100% do limite')}
            className="flex w-full flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#DDD6FE] bg-white px-4 py-3.5 text-left hover:bg-violet-50/50"
          >
            <div className="flex items-center gap-3">
              <Lock className="h-5 w-5 shrink-0 text-[#6D28D9]" aria-hidden="true" />
              <div>
                <p className="text-sm font-bold text-slate-900">
                  Alertas automáticos de 70%, 90% e 100% do limite
                </p>
                <p className="text-xs text-slate-600">
                  Recurso do plano Pro para avisar antes de ultrapassar o teto anual.
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-violet-100 px-3 py-1 text-xs font-bold text-[#6D28D9]">
              <Lock className="h-3 w-3" aria-hidden="true" />
              <span>Pro</span>
            </span>
          </button>
        ))}

      {/* Grid principal: Termômetro + Ações rápidas */}
      <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
        <div className="min-w-0 lg:col-span-7">
          <ThermometerCard summary={summary} />
        </div>

        <div className="min-w-0 space-y-5 lg:col-span-5">
          {/* Repetir último lançamento & Atalhos */}
          <section className="rounded-3xl border border-[#E9E5F2] bg-white p-5 shadow-sm sm:p-6">
            <h2 className="text-lg font-extrabold text-slate-900">Ações rápidas</h2>

            <div className="mt-4 space-y-3">
              {lastReceipt ? (
                <button
                  type="button"
                  onClick={onRepeatLastReceipt}
                  className="flex min-h-[60px] w-full items-center justify-between gap-3 rounded-2xl border border-[#DDD6FE] bg-violet-50/70 px-4 py-3 text-left transition-colors hover:bg-violet-100"
                >
                  <div className="flex items-center gap-3">
                    <Repeat className="h-5 w-5 shrink-0 text-[#6D28D9]" aria-hidden="true" />
                    <div>
                      <div className="text-base font-bold text-slate-900">Repetir último lançamento</div>
                      <div className="text-sm text-slate-600">
                        {lastReceipt.service}
                        {lastReceipt.client ? ` · ${lastReceipt.client}` : ''} ·{' '}
                        <span className="font-semibold text-slate-800">{formatBRL(lastReceipt.amount)}</span>
                      </div>
                    </div>
                  </div>
                  <span className="shrink-0 text-sm font-bold text-[#6D28D9]">Lançar</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onOpenNewReceipt}
                  className="flex min-h-[60px] w-full items-center justify-between gap-3 rounded-2xl bg-[#6D28D9] px-4 py-3 text-left text-white transition-colors hover:bg-[#5B21B6]"
                >
                  <div className="flex items-center gap-3">
                    <Plus className="h-5 w-5 shrink-0" aria-hidden="true" />
                    <div>
                      <div className="text-base font-bold">Lançar primeiro recebimento</div>
                      <div className="text-sm text-violet-100">Digite, fale ou preencha rapidinho</div>
                    </div>
                  </div>
                  <ArrowRight className="h-5 w-5 shrink-0" aria-hidden="true" />
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  if (!isPro && onRequestProUpgrade) {
                    onRequestProUpgrade('Simulador "E se eu passar do limite?"');
                    return;
                  }
                  onNavigate('simulador');
                }}
                className="flex min-h-[56px] w-full items-center justify-between gap-3 rounded-2xl border border-[#E9E5F2] bg-[#FAF9FC] px-4 py-3 text-left transition-colors hover:bg-slate-100"
              >
                <div className="flex items-center gap-3">
                  <Calculator className="h-5 w-5 shrink-0 text-slate-700" aria-hidden="true" />
                  <div>
                    <div className="text-base font-bold text-slate-900">E se eu passar do limite?</div>
                    <div className="text-sm text-slate-600">Veja o que muda em cada caminho</div>
                  </div>
                </div>
                {!isPro && onRequestProUpgrade ? (
                  <Lock className="h-4 w-4 shrink-0 text-[#6D28D9]" aria-hidden="true" />
                ) : (
                  <ArrowRight className="h-5 w-5 shrink-0 text-slate-500" aria-hidden="true" />
                )}
              </button>

              <ShareAppButton />
            </div>
          </section>

          {/* Últimos recebimentos (lista simples, sem tabela pesada) */}
          <section className="rounded-3xl border border-[#E9E5F2] bg-white p-5 shadow-sm sm:p-6">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-extrabold text-slate-900">Últimos recebimentos</h2>
              <button
                type="button"
                onClick={() => onNavigate('extrato')}
                className="min-h-[40px] rounded-xl px-2.5 text-sm font-bold text-[#6D28D9] hover:bg-violet-50"
              >
                Ver tudo
              </button>
            </div>

            {recentReceipts.length === 0 ? (
              <p className="mt-4 text-base text-slate-600">
                Você ainda não lançou nenhum recebimento em {summary.year}. Toque no botão roxo{' '}
                <strong>+</strong> para começar.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-[#E9E5F2]">
                {recentReceipts.map((item) => (
                  <li key={item.id} className="flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="truncate text-base font-bold text-slate-900">{item.service}</p>
                      <p className="truncate text-sm text-slate-600">
                        {formatDateBR(item.date)}
                        {item.client ? ` · ${item.client}` : ''} ·{' '}
                        {PAYMENT_METHOD_MAP[item.paymentMethod]?.label ?? item.paymentMethod}
                      </p>
                    </div>
                    <span className="shrink-0 text-base font-extrabold text-slate-900 font-mono-nums">
                      {formatBRL(item.amount)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Carregar exemplo (3 perfis de demonstração) */}
          <section className="rounded-3xl border border-[#E9E5F2] bg-white p-5 shadow-sm sm:p-6">
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-[#6D28D9]" aria-hidden="true" />
              <h2 className="text-base font-extrabold text-slate-900">Carregar exemplo</h2>
            </div>
            <p className="mt-1 text-sm text-slate-600">
              Teste o aplicativo com dados prontos de um destes perfis:
            </p>
            <div className="mt-3 grid gap-2 sm:grid-cols-3 lg:grid-cols-1">
              {DEMO_OPTIONS.map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => onLoadDemo(opt.key)}
                  className="flex min-h-[48px] w-full flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E9E5F2] bg-[#FAF9FC] px-3.5 py-2.5 text-left transition-colors hover:border-[#6D28D9] hover:bg-violet-50"
                >
                  <span className="flex items-center gap-2 text-sm font-bold text-slate-900">
                    <span aria-hidden="true">{opt.emoji}</span>
                    <span>{opt.title}</span>
                  </span>
                  <span className="text-xs font-semibold text-slate-600">{opt.subtitle}</span>
                </button>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
