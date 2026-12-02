import React, {useEffect, useRef, useState} from 'react';
import {Check, Loader2, Mic, MicOff, Sparkles, X} from 'lucide-react';
import {PAYMENT_METHODS} from '../constants/professions';
import {AiServiceError, DAILY_LIMIT_MESSAGE, parseReceiptWithGemini} from '../services/ai';
import type {PaymentMethod, Receipt} from '../types';
import {getTodayISO} from '../utils/format';
import {
  extractSpeechSessionTranscript,
  mergeBaseAndSpeechTranscript,
  type SpeechResultListLike,
} from '../utils/speech';

interface ReceiptModalProps {
  isOpen: boolean;
  editingReceipt: Receipt | null;
  professionServices: string[];
  onClose: () => void;
  onSave: (data: Omit<Receipt, 'id' | 'createdAt'>, existingId?: string) => void;
}

interface SpeechRecognitionInstance {
  lang: string;
  continuous?: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort?: () => void;
  onresult: ((event: {results: SpeechResultListLike}) => void) | null;
  onerror: ((event: {error: string}) => void) | null;
  onend: (() => void) | null;
}

export const ReceiptModal: React.FC<ReceiptModalProps> = ({
  isOpen,
  editingReceipt,
  professionServices,
  onClose,
  onSave,
}) => {
  const [aiText, setAiText] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiFeedback, setAiFeedback] = useState<{type: 'success' | 'error'; text: string} | null>(null);
  const [isListening, setIsListening] = useState(false);

  const [amountStr, setAmountStr] = useState('');
  const [date, setDate] = useState(getTodayISO());
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('pix');
  const [client, setClient] = useState('');
  const [service, setService] = useState('');
  const [formError, setFormError] = useState('');

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const voiceBaseTextRef = useRef('');
  const committedFinalRef = useRef(false);
  const pendingInterimRef = useRef('');
  const amountInputRef = useRef<HTMLInputElement | null>(null);

  const stopActiveRecognition = () => {
    const active = recognitionRef.current;
    if (!active) return;
    active.onresult = null;
    active.onerror = null;
    active.onend = null;
    recognitionRef.current = null;
    try {
      active.stop();
    } catch {
      try {
        active.abort?.();
      } catch {
        // ignore
      }
    }
  };

  useEffect(() => {
    if (!isOpen) {
      stopActiveRecognition();
      return;
    }
    if (editingReceipt) {
      setAmountStr(String(editingReceipt.amount).replace('.', ','));
      setDate(editingReceipt.date);
      setPaymentMethod(editingReceipt.paymentMethod);
      setClient(editingReceipt.client);
      setService(editingReceipt.service);
    } else {
      setAmountStr('');
      setDate(getTodayISO());
      setPaymentMethod('pix');
      setClient('');
      setService(professionServices[0] ?? 'Serviço');
    }
    setAiText('');
    setAiFeedback(null);
    setFormError('');
    setIsListening(false);
    voiceBaseTextRef.current = '';
    committedFinalRef.current = false;
    pendingInterimRef.current = '';
  }, [isOpen, editingReceipt, professionServices]);

  useEffect(() => {
    return () => {
      stopActiveRecognition();
    };
  }, []);

  if (!isOpen) return null;

  const speechSupported =
    typeof window !== 'undefined' &&
    ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window);

  const handleToggleVoice = () => {
    if (isListening && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        stopActiveRecognition();
      }
      setIsListening(false);
      return;
    }

    stopActiveRecognition();

    const SpeechCtor = (
      window as unknown as {
        SpeechRecognition?: new () => SpeechRecognitionInstance;
        webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
      }
    ).SpeechRecognition ||
      (
        window as unknown as {
          webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
        }
      ).webkitSpeechRecognition;

    if (!SpeechCtor) {
      setAiFeedback({
        type: 'error',
        text: 'Seu navegador não suporta ditado por voz. Digite o texto ou preencha abaixo.',
      });
      return;
    }

    const recognition = new SpeechCtor();
    recognition.lang = 'pt-BR';
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    voiceBaseTextRef.current = aiText;
    committedFinalRef.current = false;
    pendingInterimRef.current = '';

    recognition.onresult = (event) => {
      const {finalTranscript, interimTranscript} = extractSpeechSessionTranscript(event.results);
      if (finalTranscript) {
        committedFinalRef.current = true;
        pendingInterimRef.current = '';
        setAiText(mergeBaseAndSpeechTranscript(voiceBaseTextRef.current, finalTranscript));
      } else if (interimTranscript) {
        pendingInterimRef.current = interimTranscript;
      }
    };
    recognition.onerror = () => {
      stopActiveRecognition();
      setIsListening(false);
      setAiFeedback({
        type: 'error',
        text: 'Não consegui captar o áudio. Tente digitar no campo acima ou preencher abaixo.',
      });
    };
    recognition.onend = () => {
      if (!committedFinalRef.current && pendingInterimRef.current) {
        setAiText(mergeBaseAndSpeechTranscript(voiceBaseTextRef.current, pendingInterimRef.current));
      }
      recognition.onresult = null;
      recognition.onerror = null;
      recognition.onend = null;
      if (recognitionRef.current === recognition) {
        recognitionRef.current = null;
      }
      setIsListening(false);
    };

    recognitionRef.current = recognition;
    setAiFeedback(null);
    setIsListening(true);
    try {
      recognition.start();
    } catch {
      stopActiveRecognition();
      setIsListening(false);
      setAiFeedback({
        type: 'error',
        text: 'Não consegui iniciar o microfone. Verifique a permissão ou digite no campo acima.',
      });
    }
  };

  const handleParseWithAI = async () => {
    setAiLoading(true);
    setAiFeedback(null);
    try {
      const draft = await parseReceiptWithGemini(aiText, professionServices);
      if (draft.amount > 0) {
        setAmountStr(String(draft.amount).replace('.', ','));
      }
      setDate(draft.date);
      setPaymentMethod(draft.paymentMethod);
      setClient(draft.client);
      setService(draft.service);
      setFormError('');
      setAiFeedback({
        type: 'success',
        text: 'Preenchi os campos abaixo para você! Confira se está tudo certo e toque em Salvar.',
      });
    } catch (err) {
      if (err instanceof AiServiceError && err.code === 'limite_diario_atingido') {
        setAiFeedback({
          type: 'error',
          text: DAILY_LIMIT_MESSAGE,
        });
      } else {
        setAiFeedback({
          type: 'error',
          text:
            err instanceof Error
              ? err.message
              : 'Não foi possível preencher automaticamente. Preencha os campos abaixo à mão.',
        });
        window.setTimeout(() => amountInputRef.current?.focus(), 50);
      }
    } finally {
      setAiLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = amountStr.replace(/\./g, '').replace(',', '.').trim();
    const amount = Number(normalized);

    if (!Number.isFinite(amount) || amount <= 0) {
      setFormError('Informe um valor válido maior que zero.');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setFormError('Escolha uma data válida.');
      return;
    }
    if (!service.trim()) {
      setFormError('Informe qual serviço você fez.');
      return;
    }

    onSave(
      {
        amount: Math.round(amount * 100) / 100,
        date,
        paymentMethod,
        client: client.trim(),
        service: service.trim(),
      },
      editingReceipt?.id
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="receipt-modal-title"
    >
      <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl sm:p-7">
        <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-slate-200 sm:hidden" aria-hidden="true" />

        <div className="flex items-center justify-between gap-4 border-b border-[#E9E5F2] pb-4">
          <h2 id="receipt-modal-title" className="text-xl font-extrabold text-slate-900 sm:text-2xl">
            {editingReceipt ? 'Editar recebimento' : 'Lançar recebimento'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-6 w-6" aria-hidden="true" />
          </button>
        </div>

        {/* Entrada inteligente com Gemini (texto ou voz) */}
        {!editingReceipt && (
          <div className="mt-5 rounded-2xl border border-violet-200 bg-violet-50/70 p-4">
            <label htmlFor="ai-receipt-input" className="flex items-center gap-2 text-sm font-bold text-[#5B21B6]">
              <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Conte em uma frase ou fale no microfone (opcional)</span>
            </label>
            <textarea
              id="ai-receipt-input"
              rows={2}
              value={aiText}
              onChange={(e) => setAiText(e.target.value)}
              placeholder='Ex.: "recebi 250 da faxina da Dona Maria ontem no pix"'
              className="mt-2 w-full rounded-xl border border-violet-200 bg-white px-3.5 py-2.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-[#6D28D9] focus:outline-none focus:ring-2 focus:ring-violet-200"
            />
            <div className="mt-2.5 flex flex-wrap gap-2">
              {speechSupported && (
                <button
                  type="button"
                  onClick={handleToggleVoice}
                  className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-3.5 py-2 text-sm font-semibold transition-colors ${
                    isListening
                      ? 'border-red-300 bg-red-50 text-red-700'
                      : 'border-violet-200 bg-white text-slate-700 hover:bg-violet-100'
                  }`}
                >
                  {isListening ? (
                    <>
                      <MicOff className="h-4 w-4" aria-hidden="true" />
                      <span>Parar áudio</span>
                    </>
                  ) : (
                    <>
                      <Mic className="h-4 w-4 text-[#6D28D9]" aria-hidden="true" />
                      <span>Falar</span>
                    </>
                  )}
                </button>
              )}

              <button
                type="button"
                disabled={aiLoading || !aiText.trim()}
                onClick={handleParseWithAI}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#6D28D9] px-4 py-2 text-sm font-bold text-white transition-colors hover:bg-[#5B21B6] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {aiLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>Lendo texto...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" aria-hidden="true" />
                    <span>Preencher com IA</span>
                  </>
                )}
              </button>
            </div>

            {aiFeedback && (
              <p
                role="status"
                className={`mt-2.5 text-sm font-semibold ${
                  aiFeedback.type === 'success' ? 'text-emerald-800' : 'text-amber-800'
                }`}
              >
                {aiFeedback.text}
              </p>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="receipt-amount" className="block text-base font-bold text-slate-800">
                Valor recebido (R$)
              </label>
              <input
                ref={amountInputRef}
                id="receipt-amount"
                type="text"
                inputMode="decimal"
                value={amountStr}
                onChange={(e) => {
                  setAmountStr(e.target.value);
                  if (formError) setFormError('');
                }}
                placeholder="Ex.: 250,00"
                className="mt-1.5 min-h-[52px] w-full rounded-2xl border border-slate-300 px-4 text-xl font-bold text-slate-900 font-mono-nums focus:border-[#6D28D9] focus:outline-none focus:ring-2 focus:ring-violet-200"
              />
            </div>

            <div>
              <label htmlFor="receipt-date" className="block text-base font-bold text-slate-800">
                Data
              </label>
              <input
                id="receipt-date"
                type="date"
                value={date}
                onChange={(e) => {
                  setDate(e.target.value);
                  if (formError) setFormError('');
                }}
                className="mt-1.5 min-h-[52px] w-full rounded-2xl border border-slate-300 px-4 text-base font-semibold text-slate-900 focus:border-[#6D28D9] focus:outline-none focus:ring-2 focus:ring-violet-200"
              />
            </div>
          </div>

          <div>
            <span className="block text-base font-bold text-slate-800">Forma de pagamento</span>
            <div className="mt-2 grid grid-cols-2 gap-2.5 sm:grid-cols-4" role="radiogroup" aria-label="Forma de pagamento">
              {PAYMENT_METHODS.map((pm) => {
                const active = paymentMethod === pm.id;
                return (
                  <button
                    key={pm.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setPaymentMethod(pm.id)}
                    className={`min-h-[48px] rounded-2xl border px-3 py-2 text-base font-semibold transition-colors ${
                      active
                        ? 'border-[#6D28D9] bg-[#6D28D9] text-white'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {pm.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label htmlFor="receipt-service" className="block text-base font-bold text-slate-800">
              Serviço realizado
            </label>
            <div className="mt-2 flex flex-wrap gap-2">
              {professionServices.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setService(item)}
                  className={`min-h-[40px] rounded-xl border px-3 py-1.5 text-sm font-semibold transition-colors ${
                    service === item
                      ? 'border-[#6D28D9] bg-violet-100 text-[#5B21B6]'
                      : 'border-[#E9E5F2] bg-[#FAF9FC] text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {item}
                </button>
              ))}
            </div>
            <input
              id="receipt-service"
              type="text"
              value={service}
              onChange={(e) => {
                setService(e.target.value);
                if (formError) setFormError('');
              }}
              placeholder="Ou digite outro serviço..."
              className="mt-2.5 min-h-[48px] w-full rounded-2xl border border-slate-300 px-4 text-base text-slate-900 focus:border-[#6D28D9] focus:outline-none focus:ring-2 focus:ring-violet-200"
            />
          </div>

          <div>
            <label htmlFor="receipt-client" className="block text-base font-bold text-slate-800">
              Cliente <span className="font-normal text-slate-500">(opcional)</span>
            </label>
            <input
              id="receipt-client"
              type="text"
              value={client}
              onChange={(e) => setClient(e.target.value)}
              placeholder="Ex.: Dona Maria, João..."
              className="mt-1.5 min-h-[48px] w-full rounded-2xl border border-slate-300 px-4 text-base text-slate-900 focus:border-[#6D28D9] focus:outline-none focus:ring-2 focus:ring-violet-200"
            />
          </div>

          {formError && (
            <p role="alert" className="text-sm font-bold text-red-600">
              {formError}
            </p>
          )}

          <div className="flex gap-3 border-t border-[#E9E5F2] pt-4">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[52px] rounded-2xl border border-slate-300 bg-white px-5 py-3 text-base font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="inline-flex min-h-[52px] flex-1 items-center justify-center gap-2 rounded-2xl bg-[#6D28D9] px-6 py-3 text-lg font-bold text-white hover:bg-[#5B21B6]"
            >
              <Check className="h-5 w-5" aria-hidden="true" />
              <span>{editingReceipt ? 'Salvar alterações' : 'Confirmar e salvar'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
