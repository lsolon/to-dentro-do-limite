import React, {useEffect, useRef, useState} from 'react';
import {Download, ExternalLink, Share, Smartphone, X} from 'lucide-react';
import {usePWAInstall} from '../hooks/usePWAInstall';
import {getPWAFallbackMode} from '../utils/pwa';

interface PWAInstallButtonProps {
  variant?: 'compact' | 'card';
  theme?: 'free' | 'pro';
  className?: string;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'compact',
  theme = 'free',
  className = '',
}) => {
  const {
    isInstallable,
    isInstalled,
    isIOS,
    isInIframe,
    isPreviewHost,
    hasCompletedInstall,
    install,
  } = usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);
  const [installAttemptIncomplete, setInstallAttemptIncomplete] = useState(false);
  const fallbackTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (fallbackTimerRef.current !== null) {
        window.clearTimeout(fallbackTimerRef.current);
      }
    };
  }, []);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    setInstallAttemptIncomplete(false);
    if (isInstallable) {
      const result = await install();
      if (result === 'accepted') {
        if (fallbackTimerRef.current !== null) {
          window.clearTimeout(fallbackTimerRef.current);
        }
        fallbackTimerRef.current = window.setTimeout(() => {
          if (!hasCompletedInstall()) {
            setInstallAttemptIncomplete(true);
            setShowGuideModal(true);
          }
        }, 2500);
        return;
      }
      if (result === 'error' || result === 'unavailable') {
        setInstallAttemptIncomplete(true);
      }
      setShowGuideModal(true);
      return;
    }
    setShowGuideModal(true);
  };

  const fallbackMode = getPWAFallbackMode({isInIframe, isIOS, isPreviewHost});
  const isProTheme = theme === 'pro';

  const compactClass = isProTheme
    ? 'inline-flex min-h-[34px] md:min-h-[38px] items-center gap-1.5 rounded-xl border border-[var(--pro-border)] bg-[var(--pro-surface-1)] px-2.5 py-1.5 text-xs md:text-sm font-semibold text-[var(--pro-primary)] transition-colors hover:bg-[var(--pro-surface-2)] whitespace-nowrap shrink-0'
    : 'inline-flex min-h-[34px] md:min-h-[38px] items-center gap-1.5 rounded-xl border border-[#DDD6FE] bg-violet-50 px-2.5 py-1.5 text-xs md:text-sm font-bold text-[#6D28D9] transition-colors hover:bg-violet-100 whitespace-nowrap shrink-0';

  const cardButtonClass = isProTheme
    ? 'inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#6D28D9] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#5300B7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6D28D9]'
    : 'inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-[#6D28D9] px-5 py-3 text-base font-semibold text-white transition-colors hover:bg-[#5B21B6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6D28D9]';

  const currentUrl = typeof window !== 'undefined' ? window.location.href : '/';

  return (
    <>
      {variant === 'card' ? (
        <div
          className={
            isProTheme
              ? `rounded-2xl border border-[var(--pro-border)] bg-[var(--pro-surface-1)] p-4 ${className}`.trim()
              : `rounded-2xl bg-[#FAF9FC] p-4 ${className}`.trim()
          }
        >
          <div className="mb-3 flex items-start gap-3">
            <Smartphone className="mt-0.5 h-5 w-5 shrink-0 text-[#6D28D9]" aria-hidden="true" />
            <div>
              <p
                className={
                  isProTheme
                    ? 'text-sm font-semibold text-[var(--pro-text)]'
                    : 'text-base font-bold text-slate-900'
                }
              >
                Aplicativo no celular ou computador (PWA)
              </p>
              <p
                className={
                  isProTheme
                    ? 'text-xs text-[var(--pro-text-muted)]'
                    : 'text-sm text-slate-600'
                }
              >
                Instale o atalho na sua tela inicial para abrir rápido e usar mesmo sem internet.
              </p>
            </div>
          </div>
          <button type="button" onClick={() => void handleClick()} className={cardButtonClass}>
            <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Baixar aplicativo (PWA)</span>
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => void handleClick()}
          aria-label="Baixar aplicativo PWA"
          title="Instalar aplicativo (PWA)"
          className={`${compactClass} ${className}`.trim()}
        >
          <Download className="h-3.5 w-3.5 md:h-4 md:w-4 shrink-0" aria-hidden="true" />
          <span className="lg:hidden">App</span>
          <span className="hidden lg:inline">Baixar App</span>
        </button>
      )}

      {showGuideModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-guide-title"
          onClick={() => setShowGuideModal(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[#CCC3D7] bg-white p-6 text-slate-900 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-100 text-[#6D28D9]">
                  <Smartphone className="h-5 w-5" aria-hidden="true" />
                </div>
                <h3 id="pwa-install-guide-title" className="text-lg font-bold text-slate-900">
                  Instalar aplicativo (PWA)
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                aria-label="Fechar instruções"
                className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            {fallbackMode === 'iframe' ? (
              <div className="mt-4 space-y-4">
                <p className="text-sm leading-relaxed text-slate-700">
                  Os navegadores não permitem instalar aplicativos (PWA) dentro de uma janela de
                  pré-visualização. Abra o app em uma aba própria para aparecer a opção de
                  instalação.
                </p>
                <a
                  href={currentUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#6D28D9] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#5300B7]"
                >
                  <span>Abrir em nova aba para instalar</span>
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                </a>
              </div>
            ) : fallbackMode === 'ios' ? (
              <ol className="mt-4 space-y-3 text-sm leading-relaxed text-slate-700">
                <li className="flex items-start gap-2.5">
                  <span className="font-bold text-[#6D28D9]">1.</span>
                  <span>
                    Toque no botão <strong>Compartilhar</strong>{' '}
                    <Share className="inline h-4 w-4 text-[#6D28D9]" aria-hidden="true" /> na barra
                    do Safari.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-bold text-[#6D28D9]">2.</span>
                  <span>
                    Role para baixo e toque em <strong>Adicionar à Tela de Início</strong>.
                  </span>
                </li>
              </ol>
            ) : fallbackMode === 'preview' ? (
              <div className="mt-4 space-y-3 text-sm leading-relaxed text-slate-700">
                <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-amber-950">
                  {installAttemptIncomplete
                    ? 'O Android exibiu “Não é possível instalar o app” porque este endereço de pré-visualização exige login Google.'
                    : 'Este endereço de pré-visualização exige login Google, por isso o Android pode exibir “Não é possível instalar o app” ao tentar instalar como aplicativo nativo.'}
                </p>
                <ol className="space-y-2.5">
                  <li className="flex items-start gap-2.5">
                    <span className="font-bold text-[#6D28D9]">1.</span>
                    <span>
                      Para usar na tela inicial agora no celular, toque no menu <strong>(⋮)</strong>{' '}
                      do Chrome, escolha <strong>Adicionar à tela inicial</strong> e depois{' '}
                      <strong>Criar atalho</strong>.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="font-bold text-[#6D28D9]">2.</span>
                    <span>
                      Quando o aplicativo estiver publicado em um endereço público (sem bloqueio de
                      pré-visualização), a instalação direta como app (PWA) funcionará normalmente.
                    </span>
                  </li>
                </ol>
              </div>
            ) : (
              <ol className="mt-4 space-y-3 text-sm leading-relaxed text-slate-700">
                {installAttemptIncomplete && (
                  <li className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-amber-950">
                    A instalação direta não pôde ser concluída pelo navegador. Use uma das opções
                    abaixo:
                  </li>
                )}
                <li className="flex items-start gap-2.5">
                  <span className="font-bold text-[#6D28D9]">1.</span>
                  <span>
                    No computador (Chrome ou Edge), clique no ícone de{' '}
                    <strong>Instalar aplicativo</strong> na barra de endereço do navegador.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-bold text-[#6D28D9]">2.</span>
                  <span>
                    No celular (Android), abra o menu <strong>(⋮)</strong> do navegador e toque em{' '}
                    <strong>Instalar aplicativo</strong> ou <strong>Adicionar à tela inicial</strong>.
                  </span>
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuideModal(false)}
              className="mt-5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-slate-50 px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-100"
            >
              Entendi
            </button>
          </div>
        </div>
      )}
    </>
  );
};
