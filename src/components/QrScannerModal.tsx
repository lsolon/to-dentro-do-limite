import React, {useEffect, useId, useRef, useState} from 'react';
import {Html5Qrcode} from 'html5-qrcode';
import {Camera, Check, ImagePlus, Keyboard, Loader2, QrCode, X} from 'lucide-react';
import {compressImageToDataUrl} from '../services/ai';
import type {InvoiceDecodedInfo, PurchaseInvoice} from '../types';
import {
  decodificarChave,
  extrairChave,
  extrairValorContingenciaQR,
  gerarChaveInterna,
  validarChave,
} from '../utils/nfe';

export interface ScannedQrResult {
  qrUrl: string;
  chave: string;
  decoded: InvoiceDecodedInfo;
  contingencyAmount: number | null;
  /** Foto usada na leitura; já vai anexada à nota. */
  photoDataUrl?: string;
}

interface QrScannerModalProps {
  isOpen: boolean;
  /** Aba em que o leitor abre. */
  initialMode?: ScanMode;
  existingInvoices: PurchaseInvoice[];
  onClose: () => void;
  onDetected: (result: ScannedQrResult) => void;
}

export type ScanMode = 'camera' | 'gallery' | 'manual';

export const QrScannerModal: React.FC<QrScannerModalProps> = ({
  isOpen,
  initialMode = 'camera',
  existingInvoices,
  onClose,
  onDetected,
}) => {
  const uid = useId().replace(/:/g, '');
  const cameraContainerId = `qr-camera-region-${uid}`;
  const fileRegionId = `qr-file-region-${uid}`;

  const [mode, setMode] = useState<ScanMode>(initialMode);
  const [cameraStarting, setCameraStarting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [manualText, setManualText] = useState('');
  const [processingFile, setProcessingFile] = useState(false);
  // O que dá para guardar mesmo sem a chave da nota: o link lido ou a foto escolhida
  const [semChave, setSemChave] = useState<{link: string; foto?: string} | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const handledRef = useRef(false);

  const guardarSemChave = () => {
    if (!semChave) return;
    const chave = gerarChaveInterna();
    const decoded = decodificarChave(chave);
    if (!decoded) return;
    handledRef.current = true;
    onDetected({
      qrUrl: semChave.link,
      chave,
      decoded,
      contingencyAmount: null,
      photoDataUrl: semChave.foto,
    });
  };

  const processQrText = (rawText: string, foto?: string) => {
    const trimmed = rawText.trim();
    // O banco aceita links de até 1000 caracteres
    const link = /^https?:\/\//i.test(trimmed) && trimmed.length <= 1000 ? trimmed : '';
    setSemChave(null);
    const chave = extrairChave(trimmed);
    if (!chave) {
      if (link && existingInvoices.some((inv) => inv.qrUrl === link)) {
        setErrorMsg('Esse link já foi guardado.');
        return false;
      }
      setErrorMsg(
        link
          ? 'Li um link, mas ele não tem a chave da nota. Se for mesmo da sua nota, você pode guardar assim.'
          : 'Esse código não é de nota fiscal. Procure o QR code no fim do cupom.'
      );
      if (link || foto) setSemChave({link, foto});
      return false;
    }

    if (!validarChave(chave)) {
      setErrorMsg(
        'A chave lida falhou na validação do dígito verificador. Confira se o QR code está nítido e completo.'
      );
      return false;
    }

    const existing = existingInvoices.find((inv) => inv.chave === chave);
    if (existing) {
      const [, mm, dd] = existing.date.split('-');
      const ddmm = dd && mm ? `${dd}/${mm}` : existing.date;
      setErrorMsg(`Essa nota já foi registrada em ${ddmm}`);
      return false;
    }

    const decoded = decodificarChave(chave);
    if (!decoded) {
      setErrorMsg('Não foi possível decodificar os dados dessa chave.');
      return false;
    }

    const contingencyAmount = extrairValorContingenciaQR(trimmed);

    onDetected({
      qrUrl: link,
      chave,
      decoded,
      contingencyAmount,
      photoDataUrl: foto,
    });
    return true;
  };

  const stopCamera = async () => {
    const instance = scannerRef.current;
    scannerRef.current = null;
    if (!instance) return;
    try {
      if (instance.isScanning) {
        await instance.stop();
      }
    } catch {
      // ignore stop errors when modal closes quickly
    }
    try {
      instance.clear();
    } catch {
      // ignore clear errors
    }
  };

  useEffect(() => {
    if (!isOpen) {
      void stopCamera();
      return;
    }

    handledRef.current = false;
    setErrorMsg('');
    setManualText('');
    setSemChave(null);
    setMode(initialMode);

    return () => {
      void stopCamera();
    };
  }, [isOpen, initialMode]);

  useEffect(() => {
    if (!isOpen || mode !== 'camera') {
      void stopCamera();
      return;
    }

    let cancelled = false;
    handledRef.current = false;

    const startCamera = async () => {
      setCameraStarting(true);
      setErrorMsg('');
      await stopCamera();

      // Aguarda o container existir no DOM
      await new Promise((r) => window.setTimeout(r, 60));
      if (cancelled) return;

      const el = document.getElementById(cameraContainerId);
      if (!el) {
        setCameraStarting(false);
        return;
      }

      try {
        const scanner = new Html5Qrcode(cameraContainerId, {verbose: false});
        scannerRef.current = scanner;
        await scanner.start(
          {facingMode: 'environment'},
          {fps: 10, qrbox: {width: 240, height: 240}},
          (decodedText) => {
            if (handledRef.current || cancelled) return;
            const ok = processQrText(decodedText);
            if (ok) {
              handledRef.current = true;
              void stopCamera();
            }
          },
          () => {
            // Frame sem QR detectado; segue tentando
          }
        );
      } catch {
        if (!cancelled) {
          setErrorMsg(
            'Não foi possível abrir a câmera agora. Você pode escolher uma foto da galeria ou colar o link/chave abaixo.'
          );
        }
      } finally {
        if (!cancelled) {
          setCameraStarting(false);
        }
      }
    };

    void startCamera();

    return () => {
      cancelled = true;
      void stopCamera();
    };
  }, [isOpen, mode, cameraContainerId]);

  if (!isOpen) return null;

  const handleGalleryFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setProcessingFile(true);
    setErrorMsg('');
    setSemChave(null);

    let foto: string;
    try {
      foto = await compressImageToDataUrl(file);
    } catch {
      setErrorMsg('Não foi possível abrir essa foto. Tente outra.');
      setProcessingFile(false);
      return;
    }

    const fileScanner = new Html5Qrcode(fileRegionId, {verbose: false});
    try {
      const decodedText = await fileScanner.scanFile(file, false);
      processQrText(decodedText, foto);
    } catch {
      setErrorMsg('Não achei o QR code nessa foto. Você pode guardar só a foto ou tentar outra mais de perto.');
      setSemChave({link: '', foto});
    } finally {
      try {
        fileScanner.clear();
      } catch {
        // ignore
      }
      setProcessingFile(false);
    }
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    processQrText(manualText);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="qr-scanner-title"
    >
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl sm:p-6">
        <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-slate-200 sm:hidden" aria-hidden="true" />

        <div className="flex items-center justify-between gap-3 border-b border-[#E9E5F2] pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-100 text-[#6D28D9]">
              <QrCode className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 id="qr-scanner-title" className="text-xl font-extrabold text-slate-900">
                Guardar nota de compra
              </h2>
              <p className="text-xs text-slate-600">Leia o QR code do cupom ou envie uma foto</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar leitor de QR code"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-6 w-6" aria-hidden="true" />
          </button>
        </div>

        {/* Modos de leitura */}
        <div className="mt-4 grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => {
              setErrorMsg('');
              setSemChave(null);
              setMode('camera');
            }}
            className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-2.5 text-sm font-bold transition-colors ${
              mode === 'camera'
                ? 'border-[#6D28D9] bg-[#6D28D9] text-white'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Camera className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Câmera</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setErrorMsg('');
              setSemChave(null);
              setMode('gallery');
            }}
            className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-2.5 text-sm font-bold transition-colors ${
              mode === 'gallery'
                ? 'border-[#6D28D9] bg-[#6D28D9] text-white'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <ImagePlus className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Foto</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setErrorMsg('');
              setSemChave(null);
              setMode('manual');
            }}
            className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-2.5 text-sm font-bold transition-colors ${
              mode === 'manual'
                ? 'border-[#6D28D9] bg-[#6D28D9] text-white'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Keyboard className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Colar</span>
          </button>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="mt-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-bold text-red-800"
          >
            {errorMsg}
          </div>
        )}

        {semChave && (
          <button
            type="button"
            onClick={guardarSemChave}
            className="mt-3 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-5 py-2.5 text-base font-bold text-white hover:bg-emerald-700"
          >
            <Check className="h-5 w-5" aria-hidden="true" />
            <span>
              {semChave.link ? (semChave.foto ? 'Guardar o link e a foto' : 'Guardar este link') : 'Guardar só a foto'}
            </span>
          </button>
        )}

        <div className="mt-4">
          {mode === 'camera' && (
            <div className="space-y-3">
              <div className="relative overflow-hidden rounded-2xl border border-[#E9E5F2] bg-slate-950 min-h-[260px] flex items-center justify-center">
                <div id={cameraContainerId} className="w-full" />
                {cameraStarting && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-slate-950/75 text-white">
                    <Loader2 className="h-7 w-7 animate-spin" aria-hidden="true" />
                    <span className="text-sm font-semibold">Abrindo câmera...</span>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#FAF9FC] p-3 text-sm text-slate-700">
                <span>Prefere usar uma foto da galeria?</span>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm font-bold text-slate-800 hover:bg-slate-50"
                >
                  <ImagePlus className="h-4 w-4 text-[#6D28D9]" aria-hidden="true" />
                  <span>Escolher foto</span>
                </button>
              </div>
            </div>
          )}

          {mode === 'gallery' && (
            <div className="rounded-2xl border-2 border-dashed border-violet-200 bg-violet-50/50 p-6 text-center">
              <ImagePlus className="mx-auto h-10 w-10 text-[#6D28D9]" aria-hidden="true" />
              <p className="mt-3 text-base font-bold text-slate-900">
                Tire ou escolha a foto da nota
              </p>
              <p className="mt-1 text-sm text-slate-600">
                Se o QR code aparecer, o app guarda o link e a foto. Se não, guarda só a foto.
              </p>
              <button
                type="button"
                disabled={processingFile}
                onClick={() => fileInputRef.current?.click()}
                className="mt-4 inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-[#6D28D9] px-5 py-2.5 text-base font-bold text-white hover:bg-[#5B21B6] disabled:opacity-60"
              >
                {processingFile ? (
                  <>
                    <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                    <span>Lendo a foto...</span>
                  </>
                ) : (
                  <>
                    <ImagePlus className="h-5 w-5" aria-hidden="true" />
                    <span>Tirar ou escolher foto</span>
                  </>
                )}
              </button>
            </div>
          )}

          {mode === 'manual' && (
            <form onSubmit={handleManualSubmit} className="space-y-3">
              <label htmlFor="qr-manual-input" className="block text-sm font-bold text-slate-800">
                Cole o link da SEFAZ ou os 44 dígitos da chave de acesso
              </label>
              <textarea
                id="qr-manual-input"
                rows={3}
                value={manualText}
                onChange={(e) => {
                  setManualText(e.target.value);
                  if (errorMsg) setErrorMsg('');
                }}
                placeholder="Ex.: https://www.nfce.fazenda.sp.gov.br/...?p=3526... ou 44 dígitos"
                className="w-full rounded-2xl border border-slate-300 px-3.5 py-3 text-sm font-mono text-slate-900 focus:border-[#6D28D9] focus:outline-none focus:ring-2 focus:ring-violet-200"
              />
              <button
                type="submit"
                disabled={!manualText.trim()}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-[#6D28D9] px-5 py-2.5 text-base font-bold text-white hover:bg-[#5B21B6] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <QrCode className="h-5 w-5" aria-hidden="true" />
                <span>Validar nota</span>
              </button>
            </form>
          )}
        </div>

        {/* Input oculto compartilhado para leitura de QR a partir de foto da galeria */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleGalleryFile}
          className="sr-only"
          aria-label="Tirar ou escolher foto da nota"
        />
        <div id={fileRegionId} className="hidden" aria-hidden="true" />
      </div>
    </div>
  );
};
