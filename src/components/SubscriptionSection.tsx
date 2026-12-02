import React, {useState} from 'react';
import {Crown, ExternalLink, MessageCircle} from 'lucide-react';
import {PRECO_PRO_ANUAL} from '../config';
import {usePlano} from '../contexts/PlanoContext';
import {iniciarPagamentoPro} from '../lib/pagamento';
import {formatAdminDateBR} from '../utils/admin';
import {formatBRL} from '../utils/format';

interface SubscriptionSectionProps {
  variant?: 'free' | 'pro';
}

export const SubscriptionSection: React.FC<SubscriptionSectionProps> = ({variant = 'free'}) => {
  const {planoVisualizado, valido_ate, dias_restantes, isPro} = usePlano();
  const [checkoutNotice, setCheckoutNotice] = useState('');
  const [loading, setLoading] = useState(false);

  const handleAction = async () => {
    setLoading(true);
    try {
      const res = await iniciarPagamentoPro();
      setCheckoutNotice(res.mensagem);
    } finally {
      setLoading(false);
    }
  };

  const diasTexto =
    dias_restantes === null
      ? ''
      : dias_restantes === 0
        ? 'vence hoje'
        : dias_restantes === 1
          ? 'falta 1 dia'
          : `faltam ${dias_restantes} dias`;

  const proActiveSummary = valido_ate
    ? `Pro ativo até ${formatAdminDateBR(valido_ate)}${diasTexto ? ` (${diasTexto})` : ''}`
    : 'Plano atual: Pro ativo';

  const priceText =
    PRECO_PRO_ANUAL !== null ? `${formatBRL(PRECO_PRO_ANUAL)}/ano` : 'Em breve';

  const cardClass =
    variant === 'pro'
      ? 'rounded-2xl border border-[var(--pro-border)] bg-[var(--pro-card)] p-6'
      : 'rounded-3xl border border-[#E9E5F2] bg-white p-5 shadow-sm sm:p-6';

  return (
    <section id="assinatura-section" className={cardClass}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Crown
            className="h-5 w-5 shrink-0 text-[#6D28D9]"
            aria-hidden="true"
          />
          <h2
            className={
              variant === 'pro'
                ? 'font-pro-display text-lg font-bold text-[var(--pro-text)]'
                : 'text-lg font-extrabold text-slate-900'
            }
          >
            Assinatura
          </h2>
        </div>

        <span
          className={`rounded-full px-3 py-1 text-xs font-bold tabular-nums ${
            isPro
              ? 'bg-[#ECFDF5] text-[#047857]'
              : variant === 'pro'
                ? 'bg-[var(--pro-surface-2)] text-[var(--pro-text-muted)]'
                : 'bg-slate-100 text-slate-700'
          }`}
        >
          {planoVisualizado === 'pro' ? 'Pro' : 'Grátis'}
        </span>
      </div>

      <p
        className={`mt-2 text-sm tabular-nums ${
          variant === 'pro' ? 'text-[var(--pro-text-muted)]' : 'text-slate-600'
        }`}
      >
        {isPro ? proActiveSummary : `Plano atual: Grátis · Valor anual do Pro: ${priceText}`}
      </p>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={loading}
          onClick={() => void handleAction()}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#6D28D9] px-5 py-2.5 text-sm font-semibold text-white transition-colors duration-150 ease-out hover:bg-[#5300B7] disabled:opacity-60"
        >
          <span>{isPro ? 'Renovar' : 'Assinar Pro (anual)'}</span>
        </button>
      </div>

      {checkoutNotice && (
        <div
          role="status"
          className={`mt-4 flex flex-col gap-3 rounded-xl border p-4 text-sm sm:flex-row sm:items-center sm:justify-between ${
            variant === 'pro'
              ? 'border-[var(--pro-border)] bg-[var(--pro-surface-1)] text-[var(--pro-text)]'
              : 'border-violet-200 bg-violet-50/70 text-slate-800'
          }`}
        >
          <div className="flex items-center gap-2.5 font-medium">
            <MessageCircle className="h-4 w-4 shrink-0 text-[#6D28D9]" aria-hidden="true" />
            <span>{checkoutNotice}</span>
          </div>
          <a
            href="https://wa.me/5521972682614"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#047857] px-4 py-2 text-xs font-bold text-white hover:opacity-95"
          >
            <span>Falar no WhatsApp</span>
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>
      )}
    </section>
  );
};
