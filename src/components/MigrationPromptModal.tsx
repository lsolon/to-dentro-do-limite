import React from 'react';
import {Check, CloudUpload, Loader2, X} from 'lucide-react';
import type {AppData} from '../types';

interface MigrationPromptModalProps {
  legacyData: AppData | null;
  migrating: boolean;
  errorMsg: string;
  onConfirmMigrate: () => void;
  onKeepLocal: () => void;
}

export const MigrationPromptModal: React.FC<MigrationPromptModalProps> = ({
  legacyData,
  migrating,
  errorMsg,
  onConfirmMigrate,
  onKeepLocal,
}) => {
  if (!legacyData) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="migration-modal-title"
    >
      <div className="w-full max-w-md rounded-t-3xl bg-white p-6 shadow-2xl sm:rounded-3xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-violet-100 text-[#6D28D9]">
              <CloudUpload className="h-6 w-6" aria-hidden="true" />
            </div>
            <h2 id="migration-modal-title" className="text-lg font-extrabold text-slate-900">
              Encontramos lançamentos salvos neste aparelho. Enviar para sua conta?
            </h2>
          </div>
          <button
            type="button"
            disabled={migrating}
            onClick={onKeepLocal}
            aria-label="Fechar aviso de migração"
            className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <p className="mt-3 text-sm leading-relaxed text-slate-600">
          Há{' '}
          <strong>
            {legacyData.receipts.length}{' '}
            {legacyData.receipts.length === 1 ? 'recebimento' : 'recebimentos'}
          </strong>{' '}
          e{' '}
          <strong>
            {legacyData.invoices.length}{' '}
            {legacyData.invoices.length === 1 ? 'nota fiscal' : 'notas fiscais'}
          </strong>{' '}
          salvos localmente antes do login. Se enviar agora, eles vão para a sua conta e são removidos do armazenamento antigo do aparelho.
        </p>

        {errorMsg && (
          <p
            role="alert"
            className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-semibold text-red-800"
          >
            {errorMsg}
          </p>
        )}

        <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
          <button
            type="button"
            disabled={migrating}
            onClick={onKeepLocal}
            className="min-h-[48px] flex-1 rounded-2xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            Não, manter no aparelho
          </button>
          <button
            type="button"
            disabled={migrating}
            onClick={onConfirmMigrate}
            className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-2xl bg-[#6D28D9] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#5B21B6] disabled:opacity-60"
          >
            {migrating ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Enviando...</span>
              </>
            ) : (
              <>
                <Check className="h-4 w-4" aria-hidden="true" />
                <span>Sim, enviar tudo</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
