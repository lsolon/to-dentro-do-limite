import React from 'react';
import {Shield} from 'lucide-react';
import {usePlano} from '../contexts/PlanoContext';
import type {PlanTier} from '../types';

interface AdminPlanSegmentedControlProps {
  variant?: 'free' | 'pro';
  desktopOnly?: boolean;
  className?: string;
}

export const AdminPlanSegmentedControl: React.FC<AdminPlanSegmentedControlProps> = ({
  variant = 'free',
  desktopOnly = false,
  className = '',
}) => {
  const {isAdmin, planoVisualizado, setPlanoVisualizado} = usePlano();

  if (!isAdmin) {
    return null;
  }

  const isProVisual = variant === 'pro';
  const displayClass = desktopOnly ? 'hidden md:inline-flex' : 'inline-flex';

  const containerClass = isProVisual
    ? `${displayClass} items-center gap-1 rounded-xl border border-[var(--pro-border)] bg-[var(--pro-surface-1)] px-1.5 py-0.5 text-xs`
    : `${displayClass} items-center gap-1 rounded-xl border border-[#E9E5F2] bg-[#FAF9FC] px-1.5 py-0.5 text-xs`;

  const labelClass = isProVisual
    ? 'inline-flex items-center gap-1 font-semibold text-[var(--pro-text-muted)] whitespace-nowrap'
    : 'inline-flex items-center gap-1 font-bold text-slate-600 whitespace-nowrap';

  const segmentTrackClass = isProVisual
    ? 'inline-flex items-center rounded-lg bg-[var(--pro-card)] p-0.5 border border-[var(--pro-border)]'
    : 'inline-flex items-center rounded-lg bg-white p-0.5 border border-[#E9E5F2]';

  const renderOption = (tier: PlanTier, label: string) => {
    const active = planoVisualizado === tier;
    return (
      <button
        key={tier}
        type="button"
        aria-pressed={active}
        onClick={() => setPlanoVisualizado(tier)}
        className={`min-h-[26px] rounded-md px-2 py-0.5 text-xs font-semibold transition-colors whitespace-nowrap ${
          active
            ? 'bg-[#6D28D9] text-white'
            : isProVisual
              ? 'text-[var(--pro-text-muted)] hover:text-[var(--pro-text)]'
              : 'text-slate-600 hover:text-slate-900'
        }`}
      >
        {label}
      </button>
    );
  };

  return (
    <div
      role="group"
      aria-label="Seletor de visualização de plano"
      className={`${containerClass} ${className}`.trim()}
    >
      <span className={labelClass}>
        <Shield className="h-3.5 w-3.5 shrink-0 text-[#6D28D9]" aria-hidden="true" />
        <span>Ver como:</span>
      </span>
      <div className={segmentTrackClass}>
        {renderOption('pro', 'Pro')}
        {renderOption('gratis', 'Grátis')}
      </div>
    </div>
  );
};

interface AdminViewAsBannerProps {
  variant?: 'free' | 'pro';
}

export const AdminViewAsBanner: React.FC<AdminViewAsBannerProps> = ({variant = 'free'}) => {
  const {isAdmin, planoReal, planoVisualizado, resetPlanoVisualizado} = usePlano();

  if (!isAdmin || planoVisualizado === planoReal) {
    return null;
  }

  const viewedLabel = planoVisualizado === 'pro' ? 'Pro' : 'Grátis';
  const realLabel = planoReal === 'pro' ? 'Pro' : 'Grátis';

  return (
    <div
      role="status"
      className={
        variant === 'pro'
          ? 'border-b border-[#B45309]/30 bg-[#FFFBEB] px-4 py-1.5 text-xs text-[#92400E] dark:border-[#FCD34D]/25 dark:bg-[#78350F]/40 dark:text-[#FEF3C7]'
          : 'border-b border-amber-200 bg-amber-50 px-4 py-1.5 text-xs text-amber-950'
      }
    >
      <div className="mx-auto flex max-w-[1152px] flex-wrap items-center justify-center gap-x-3 gap-y-1 text-center font-medium">
        <span className="inline-flex items-center gap-1.5">
          <Shield className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>
            Modo admin: você está vendo o plano <strong>{viewedLabel}</strong>. Sua assinatura
            real é <strong>{realLabel}</strong>.
          </span>
        </span>
        <button
          type="button"
          onClick={resetPlanoVisualizado}
          className="inline-flex min-h-[28px] items-center rounded-lg border border-current/25 bg-white/80 px-2.5 py-0.5 text-xs font-bold text-amber-950 transition-colors hover:bg-white dark:bg-[#1D1A24] dark:text-[#FEF3C7] dark:hover:bg-[#292533]"
        >
          Voltar ao real
        </button>
      </div>
    </div>
  );
};
