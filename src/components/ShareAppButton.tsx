import React, {useState} from 'react';
import {ArrowRight, Check, Copy, MessageCircle, Share2} from 'lucide-react';
import {buildWhatsAppShareUrl, copyShareMessage, shareApp} from '../lib/compartilhar';
import {ProIcon} from '../pro/ProIcon';

interface ShareAppButtonProps {
  /** Visual do plano grátis (padrão) ou do Pro. */
  variant?: 'gratis' | 'pro';
}

/**
 * Botão "Compartilhar o app". No celular abre a janela de compartilhar do aparelho;
 * onde ela não existe (computador), mostra WhatsApp e "Copiar link".
 */
export const ShareAppButton: React.FC<ShareAppButtonProps> = ({variant = 'gratis'}) => {
  const [showOptions, setShowOptions] = useState(false);
  const [copied, setCopied] = useState<'idle' | 'ok' | 'erro'>('idle');
  const isPro = variant === 'pro';

  const handleShare = async () => {
    const result = await shareApp();
    if (result === 'unsupported') {
      setShowOptions((v) => !v);
    }
  };

  const handleCopy = async () => {
    const ok = await copyShareMessage();
    setCopied(ok ? 'ok' : 'erro');
    window.setTimeout(() => setCopied('idle'), 3000);
  };

  const mainClass = isPro
    ? 'pro-transition flex min-h-[56px] w-full items-center justify-between gap-3 rounded-xl border border-[var(--pro-border)] bg-[var(--pro-card)] px-4 py-3 text-left hover:bg-[var(--pro-surface-1)]'
    : 'flex min-h-[56px] w-full items-center justify-between gap-3 rounded-2xl border border-[#E9E5F2] bg-[#FAF9FC] px-4 py-3 text-left transition-colors hover:bg-slate-100';
  const titleClass = isPro ? 'text-sm font-semibold text-[var(--pro-text)]' : 'text-base font-bold text-slate-900';
  const subClass = isPro ? 'text-xs text-[var(--pro-text-muted)]' : 'text-sm text-slate-600';
  const optionClass = isPro
    ? 'pro-transition flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl border border-[var(--pro-border)] bg-[var(--pro-card)] px-3 text-sm font-semibold text-[var(--pro-text)] hover:bg-[var(--pro-surface-1)]'
    : 'flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl border border-[#E9E5F2] bg-white px-3 text-base font-bold text-slate-900 hover:bg-slate-50';

  return (
    <div>
      <button
        type="button"
        onClick={handleShare}
        aria-expanded={showOptions}
        className={mainClass}
      >
        <div className="flex items-center gap-3">
          {isPro ? (
            <ProIcon name="share" className="text-[20px] shrink-0 text-[var(--pro-text-muted)]" />
          ) : (
            <Share2 className="h-5 w-5 shrink-0 text-slate-700" aria-hidden="true" />
          )}
          <div>
            <div className={titleClass}>Compartilhar o app</div>
            <div className={subClass}>Mande para quem também trabalha por conta própria</div>
          </div>
        </div>
        {isPro ? (
          <ProIcon name="arrow_forward" className="text-[18px] shrink-0 text-[var(--pro-text-muted)]" />
        ) : (
          <ArrowRight className="h-5 w-5 shrink-0 text-slate-500" aria-hidden="true" />
        )}
      </button>

      {showOptions && (
        <div className="mt-2 flex flex-col gap-2 sm:flex-row">
          <a
            href={buildWhatsAppShareUrl()}
            target="_blank"
            rel="noopener noreferrer"
            className={optionClass}
          >
            {isPro ? (
              <ProIcon name="chat" className="text-[18px] text-[#25D366]" />
            ) : (
              <MessageCircle className="h-5 w-5 text-[#1DA851]" aria-hidden="true" />
            )}
            Enviar pelo WhatsApp
          </a>
          <button type="button" onClick={handleCopy} className={optionClass}>
            {copied === 'ok' ? (
              isPro ? (
                <ProIcon name="check" className="text-[18px] text-emerald-600" />
              ) : (
                <Check className="h-5 w-5 text-emerald-600" aria-hidden="true" />
              )
            ) : isPro ? (
              <ProIcon name="content_copy" className="text-[18px]" />
            ) : (
              <Copy className="h-5 w-5" aria-hidden="true" />
            )}
            {copied === 'ok' ? 'Link copiado!' : copied === 'erro' ? 'Não deu para copiar' : 'Copiar link'}
          </button>
        </div>
      )}
    </div>
  );
};
