import React, {useState} from 'react';
import {Download, Share, Smartphone} from 'lucide-react';
import {usePWAInstall} from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'compact' | 'card';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({variant = 'compact'}) => {
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className={
          variant === 'card'
            ? 'inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-[#6D28D9] px-5 py-3 text-base font-semibold text-white transition-colors hover:bg-[#5B21B6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6D28D9]'
            : 'inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#DDD6FE] bg-violet-50 px-3.5 py-2 text-sm font-semibold text-[#6D28D9] transition-colors hover:bg-violet-100 whitespace-nowrap shrink-0'
        }
      >
        <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>Instalar aplicativo</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={
            variant === 'card'
              ? 'inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border border-[#DDD6FE] bg-violet-50 px-5 py-3 text-base font-semibold text-[#6D28D9] transition-colors hover:bg-violet-100'
              : 'inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#DDD6FE] bg-violet-50 px-3.5 py-2 text-sm font-semibold text-[#6D28D9] transition-colors hover:bg-violet-100 whitespace-nowrap shrink-0'
          }
        >
          <Smartphone className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Instalar no iPhone</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-title"
          >
            <div className="w-full max-w-sm rounded-3xl border border-[#E9E5F2] bg-white p-6 shadow-xl">
              <h3 id="ios-install-title" className="text-xl font-bold text-slate-900">
                Instalar no iPhone ou iPad
              </h3>
              <ol className="mt-4 space-y-3 text-base text-slate-700">
                <li className="flex items-start gap-2.5">
                  <span className="font-bold text-[#6D28D9]">1.</span>
                  <span>
                    Toque no botão <strong>Compartilhar</strong>{' '}
                    <Share className="inline h-4 w-4 text-[#6D28D9]" aria-hidden="true" /> na barra do Safari.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-bold text-[#6D28D9]">2.</span>
                  <span>
                    Role para baixo e toque em <strong>Adicionar à Tela de Início</strong>.
                  </span>
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-6 min-h-[48px] w-full rounded-2xl bg-[#6D28D9] px-4 py-3 text-base font-semibold text-white transition-colors hover:bg-[#5B21B6]"
              >
                Entendi
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
