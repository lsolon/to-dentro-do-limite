import React from 'react';
import {PWAInstallButton} from '../components/PWAInstallButton';
import {PRECO_PRO_ANUAL} from '../config';
import {DEFAULT_LIMITES_MEI} from '../constants/professions';
import {getMEILimitForYear} from '../utils/calculations';
import {formatBRL, formatPercentBR} from '../utils/format';
import {ProIcon} from './ProIcon';

interface ProLandingPageProps {
  onGoToLogin: (initialTab?: 'login' | 'signup') => void;
}

export const ProLandingPage: React.FC<ProLandingPageProps> = ({onGoToLogin}) => {
  const currentYear = new Date().getFullYear();
  const meiLimit = getMEILimitForYear(DEFAULT_LIMITES_MEI, currentYear);
  const nanoLimit = meiLimit / 2;
  const exampleReceived = Math.round(nanoLimit * 0.6);
  const exampleRemaining = Math.max(0, nanoLimit - exampleReceived);
  const examplePercent = nanoLimit > 0 ? (exampleReceived / nanoLimit) * 100 : 0;

  const proPriceLabel =
    PRECO_PRO_ANUAL !== null ? `${formatBRL(PRECO_PRO_ANUAL)} / ano` : 'Em breve';

  return (
    <div className="pro-theme min-h-screen bg-[var(--pro-bg)] text-[var(--pro-text)]">
      {/* Cabeçalho */}
      <header className="border-b border-[var(--pro-border)] bg-[var(--pro-card)]">
        <div className="mx-auto flex max-w-[1152px] items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <a
            href="#top"
            className="flex items-center gap-2 whitespace-nowrap shrink-0 text-[var(--pro-text)]"
          >
            <ProIcon name="check_circle" className="text-[24px] sm:text-[26px] text-[#5300B7]" filled />
            <span className="font-pro-display text-base sm:text-lg font-bold tracking-tight">
              Tô Dentro do Limite
            </span>
          </a>

          <nav aria-label="Navegação da página inicial" className="hidden md:flex items-center gap-6">
            <a
              href="#como-funciona"
              className="pro-transition text-sm font-medium text-[var(--pro-text-muted)] hover:text-[#5300B7] whitespace-nowrap shrink-0"
            >
              Como funciona
            </a>
            <a
              href="#mei-pf"
              className="pro-transition text-sm font-medium text-[var(--pro-text-muted)] hover:text-[#5300B7] whitespace-nowrap shrink-0"
            >
              MEI e Pessoa Física
            </a>
            <a
              href="#privacidade"
              className="pro-transition text-sm font-medium text-[var(--pro-text-muted)] hover:text-[#5300B7] whitespace-nowrap shrink-0"
            >
              Privacidade
            </a>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton variant="compact" theme="pro" />
            <button
              type="button"
              onClick={() => onGoToLogin('login')}
              className="pro-transition inline-flex min-h-[38px] md:min-h-[42px] items-center justify-center rounded-xl border border-[var(--pro-border)] bg-[var(--pro-card)] px-3.5 md:px-4 py-1.5 md:py-2 text-sm font-semibold text-[var(--pro-text)] hover:bg-[var(--pro-surface-1)] whitespace-nowrap shrink-0"
            >
              Entrar
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="mx-auto max-w-[1152px] space-y-12 px-4 py-8 sm:space-y-16 sm:px-6 sm:py-12">
        {/* Hero */}
        <section className="grid items-stretch gap-6 lg:grid-cols-12">
          <div className="flex flex-col justify-center space-y-5 lg:col-span-7">
            <h1 className="font-pro-display text-3xl font-bold leading-tight tracking-tight text-[var(--pro-text)] text-balance sm:text-[42px] sm:leading-[1.12]">
              Acompanhe seus recebimentos e fique dentro do limite sem sustos.
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-[var(--pro-text-muted)] sm:text-lg">
              Controle o quanto você já recebeu no ano, saiba quanto falta para o limite do
              nanoempreendedor, do MEI ou do Imposto de Renda e evite surpresas.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => onGoToLogin('signup')}
                className="pro-transition inline-flex min-h-[48px] items-center justify-center rounded-xl bg-[#6D28D9] px-6 py-3 text-base font-semibold text-white hover:bg-[#5300B7]"
              >
                Começar grátis
              </button>
              <a
                href="#como-funciona"
                className="pro-transition inline-flex min-h-[48px] items-center justify-center rounded-xl border border-[var(--pro-border)] bg-[var(--pro-card)] px-5 py-3 text-base font-semibold text-[var(--pro-text)] hover:bg-[var(--pro-surface-1)]"
              >
                Ver como funciona
              </a>
            </div>
          </div>

          {/* Cartão de exemplo do termômetro (lendo o teto do ano atual da tabela) */}
          <div className="lg:col-span-5">
            <div className="flex h-full flex-col justify-between rounded-2xl border border-[var(--pro-border)] bg-[var(--pro-card)] p-6">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium text-[var(--pro-text-muted)]">
                    Exemplo · Nano ({currentYear})
                  </span>
                  <span className="shrink-0 whitespace-nowrap rounded-full bg-[#ECFDF5] px-3 py-1 text-xs font-semibold text-[#047857] tabular-nums">
                    Dentro do limite
                  </span>
                </div>

                <div className="mt-4 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                  <p className="font-pro-display text-3xl font-bold text-[var(--pro-text)] tabular-nums whitespace-nowrap">
                    {formatBRL(exampleReceived)}
                  </p>
                  <p className="text-sm font-semibold text-[var(--pro-text-muted)] tabular-nums whitespace-nowrap">
                    {formatPercentBR(examplePercent)} de {formatBRL(nanoLimit)}
                  </p>
                </div>

                {/* Barra com marcas de 70%, 90% e 100% */}
                <div className="mt-4">
                  <div className="relative h-3.5 w-full overflow-hidden rounded-full bg-[var(--pro-surface-2)]">
                    <div
                      className="pro-progress-enter h-full rounded-full bg-[#047857]"
                      style={{width: `${Math.min(100, examplePercent)}%`}}
                    />
                    <span
                      className="absolute top-0 bottom-0 w-px bg-[#B45309]/70"
                      style={{left: '70%'}}
                      aria-hidden="true"
                    />
                    <span
                      className="absolute top-0 bottom-0 w-px bg-[#BA1A1A]/70"
                      style={{left: '90%'}}
                      aria-hidden="true"
                    />
                  </div>
                  <div className="mt-2 flex items-center justify-between text-xs text-[var(--pro-text-muted)] tabular-nums">
                    <span>0%</span>
                    <span>70% atenção</span>
                    <span>90% alerta</span>
                    <span>100%</span>
                  </div>
                </div>
              </div>

              <div className="mt-5 rounded-xl bg-[var(--pro-surface-1)] p-4 text-sm text-[var(--pro-text)] tabular-nums">
                Você já recebeu <strong>{formatBRL(exampleReceived)}</strong> em {currentYear}. Ainda
                cabem <strong>{formatBRL(exampleRemaining)}</strong> até o limite.
              </div>
            </div>
          </div>
        </section>

        {/* Seção: Feito para quem trabalha por conta própria */}
        <section id="como-funciona" className="space-y-6">
          <div className="max-w-2xl">
            <h2 className="font-pro-display text-2xl font-bold tracking-tight text-[var(--pro-text)] sm:text-3xl">
              Feito para quem trabalha por conta própria e precisa de clareza.
            </h2>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            <article className="rounded-2xl border border-[var(--pro-border)] bg-[var(--pro-card)] p-6">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--pro-surface-2)] text-[#5300B7]">
                <ProIcon name="speed" className="text-[24px]" />
              </div>
              <h3 className="font-pro-display mt-4 text-xl font-bold text-[var(--pro-text)]">
                Notificações antes de chegar ao teto
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[var(--pro-text-muted)] sm:text-base">
                Acompanhe quanto entrou por mês, veja seu ritmo dos últimos 3 meses e receba
                notificações no navegador antes de chegar perto do teto do ano.
              </p>
            </article>

            <article id="mei-pf" className="rounded-2xl border border-[var(--pro-border)] bg-[var(--pro-card)] p-6">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--pro-surface-2)] text-[#5300B7]">
                <ProIcon name="account_balance_wallet" className="text-[24px]" />
              </div>
              <h3 className="font-pro-display mt-4 text-xl font-bold text-[var(--pro-text)]">
                Nanoempreendedor, MEI e Pessoa Física
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[var(--pro-text-muted)] sm:text-base">
                Acompanhe o limite do nanoempreendedor (corridas e entregas por aplicativo contam só
                25%), o limite anual do MEI e a faixa mensal do Imposto de Renda.
              </p>
            </article>
          </div>
        </section>

        {/* Banner de privacidade */}
        <section
          id="privacidade"
          className="flex flex-col items-start justify-between gap-5 rounded-2xl border border-[var(--pro-border)] bg-[var(--pro-surface-1)] p-6 sm:flex-row sm:items-center"
        >
          <div className="flex items-start gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--pro-card)] text-[#5300B7] border border-[var(--pro-border)]">
              <ProIcon name="lock" className="text-[20px]" />
            </div>
            <div>
              <h2 className="font-pro-display text-lg font-bold text-[var(--pro-text)] sm:text-xl">
                Seus recebimentos e notas com CPF ficam só na sua conta.
              </h2>
              <p className="mt-1 text-sm text-[var(--pro-text-muted)]">
                Acesso individual protegido por senha ou conta Google, com exportação quando você precisar.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onGoToLogin('login')}
            className="pro-transition inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-xl bg-[#6D28D9] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#5300B7]"
          >
            Acessar minha conta
          </button>
        </section>

        {/* Planos */}
        <section className="space-y-6">
          <div>
            <h2 className="font-pro-display text-2xl font-bold tracking-tight text-[var(--pro-text)] sm:text-3xl">
              Planos
            </h2>
            <p className="mt-1 text-sm text-[var(--pro-text-muted)] sm:text-base">
              Comece gratuitamente e evolua quando precisar de relatórios completos para o contador.
            </p>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            {/* Cartão Grátis */}
            <div className="flex flex-col justify-between rounded-2xl border border-[var(--pro-border)] bg-[var(--pro-card)] p-6">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-pro-display text-xl font-bold text-[var(--pro-text)]">
                    Grátis
                  </h3>
                  <span className="rounded-full bg-[var(--pro-surface-2)] px-3 py-1 text-xs font-semibold text-[var(--pro-text)]">
                    R$ 0,00
                  </span>
                </div>
                <p className="mt-2 text-sm text-[var(--pro-text-muted)]">
                  Para registrar o dia a dia e acompanhar o limite do ano.
                </p>

                <ul className="mt-5 space-y-2.5 text-sm text-[var(--pro-text)]">
                  <li className="flex items-center gap-2">
                    <ProIcon name="check" className="text-[18px] text-[#047857]" />
                    <span>Lançamentos de recebimentos</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <ProIcon name="check" className="text-[18px] text-[#047857]" />
                    <span>Termômetro do limite anual</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <ProIcon name="check" className="text-[18px] text-[#047857]" />
                    <span>Compras com nota (QR code)</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <ProIcon name="check" className="text-[18px] text-[#047857]" />
                    <span>Leitura automática por IA</span>
                  </li>
                </ul>
              </div>

              <button
                type="button"
                onClick={() => onGoToLogin('signup')}
                className="pro-transition mt-6 inline-flex min-h-[46px] w-full items-center justify-center rounded-xl border border-[var(--pro-border)] bg-[var(--pro-card)] px-5 py-2.5 text-sm font-semibold text-[var(--pro-text)] hover:bg-[var(--pro-surface-1)]"
              >
                Começar grátis
              </button>
            </div>

            {/* Cartão Pro */}
            <div className="flex flex-col justify-between rounded-2xl border border-[#6D28D9] bg-[var(--pro-card)] p-6">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-pro-display text-xl font-bold text-[var(--pro-text)]">
                    Pro
                  </h3>
                  <span className="rounded-full bg-[#6D28D9] px-3 py-1 text-xs font-semibold text-white tabular-nums">
                    {proPriceLabel}
                  </span>
                </div>
                <p className="mt-2 text-sm text-[var(--pro-text-muted)]">
                  Tudo do Grátis, mais recursos avançados de fechamento e previsão.
                </p>

                <ul className="mt-5 space-y-2.5 text-sm text-[var(--pro-text)]">
                  <li className="flex items-center gap-2">
                    <ProIcon name="check" className="text-[18px] text-[#6D28D9]" />
                    <span>Tudo do plano Grátis</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <ProIcon name="check" className="text-[18px] text-[#6D28D9]" />
                    <span>Relatórios completos e fechamento por competência</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <ProIcon name="check" className="text-[18px] text-[#6D28D9]" />
                    <span>Exportação para o contador (CSV e PDF)</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <ProIcon name="check" className="text-[18px] text-[#6D28D9]" />
                    <span>Notificações do navegador em 70%, 90% e 100% do limite</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <ProIcon name="check" className="text-[18px] text-[#6D28D9]" />
                    <span>Simulador &quot;E se eu passar?&quot;</span>
                  </li>
                </ul>
              </div>

              <button
                type="button"
                onClick={() => onGoToLogin('signup')}
                className="pro-transition mt-6 inline-flex min-h-[46px] w-full items-center justify-center rounded-xl bg-[#6D28D9] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#5300B7]"
              >
                Acessar minha conta
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* Rodapé */}
      <footer className="border-t border-[var(--pro-border)] bg-[var(--pro-card)] py-6 text-center text-xs text-[var(--pro-text-muted)]">
        <div className="mx-auto max-w-[1152px] space-y-1 px-4 sm:px-6">
          <p>Este app ajuda a organizar seus recebimentos. Não substitui orientação de um contador.</p>
          <p className="font-medium">Feito por App Routine Tech</p>
        </div>
      </footer>
    </div>
  );
};
