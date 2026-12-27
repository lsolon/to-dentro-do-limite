import React from 'react';
import {CheckCircle2, Crown, X} from 'lucide-react';
import {PRECO_PRO_ANUAL} from '../config';
import {formatBRL} from '../utils/format';

interface ProUpgradeModalProps {
  isOpen: boolean;
  featureLabel?: string;
  onClose: () => void;
  onGoToSubscription: () => void;
}

const PRO_INCLUDES = [
  'Relatórios completos e detalhamento por competência',
  'Exportação para o contador em CSV e PDF',
  'Notificações do navegador ao chegar em 70%, 90% e 100% do limite',
  'Simulador "E se eu passar do limite?"',
];

export const ProUpgradeModal: React.FC<ProUpgradeModalProps> = ({
  isOpen,
  featureLabel,
  onClose,
  onGoToSubscription,
}) => {
  if (!isOpen) return null;

  const priceText =
    PRECO_PRO_ANUAL !== null ? `${formatBRL(PRECO_PRO_ANUAL)}/ano` : 'Em breve';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pro-upgrade-modal-title"
    >
      <div className="w-full max-w-md rounded-t-3xl border border-[#E9E5F2] bg-white p-6 shadow-xl sm:rounded-3xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-100 text-[#6D28D9]">
              <Crown className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="pro-upgrade-modal-title"
                className="text-xl font-extrabold text-slate-900"
              >
                Recurso do plano Pro
              </h2>
              {featureLabel && (
                <p className="text-xs font-semibold text-slate-500">{featureLabel}</p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <p className="mt-4 text-sm text-slate-600">
          O Plano Pro inclui ferramentas extras para organizar seu fechamento e acompanhar vários regimes:
        </p>

        <ul className="mt-4 space-y-2.5">
          {PRO_INCLUDES.map((item) => (
            <li key={item} className="flex items-start gap-2.5 text-sm font-medium text-slate-800">
              <CheckCircle2
                className="mt-0.5 h-4 w-4 shrink-0 text-[#6D28D9]"
                aria-hidden="true"
              />
              <span>{item}</span>
            </li>
          ))}
        </ul>

        <div className="mt-5 flex items-center justify-between rounded-2xl border border-[#E9E5F2] bg-[#FAF9FC] px-4 py-3">
          <span className="text-sm font-semibold text-slate-600">Valor anual</span>
          <span className="text-base font-extrabold text-slate-900 tabular-nums">{priceText}</span>
        </div>

        <div className="mt-5 flex flex-col gap-2.5 sm:flex-row-reverse">
          <button
            type="button"
            onClick={onGoToSubscription}
            className="inline-flex min-h-[48px] flex-1 items-center justify-center rounded-2xl bg-[#6D28D9] px-5 py-2.5 text-base font-bold text-white transition-colors hover:bg-[#5B21B6]"
          >
            Quero o Pro
          </button>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-[48px] items-center justify-center rounded-2xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50"
          >
            Agora não
          </button>
        </div>
      </div>
    </div>
  );
};
