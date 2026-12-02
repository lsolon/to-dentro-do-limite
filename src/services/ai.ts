import {supabase} from '../lib/supabase';
import type {PaymentMethod} from '../types';
import {getTodayISO} from '../utils/format';

export const DAILY_LIMIT_MESSAGE =
  'Você usou a leitura automática muitas vezes hoje. Preencha à mão ou tente amanhã.';

export class AiServiceError extends Error {
  readonly code: 'limite_diario_atingido' | 'manual_fallback';

  constructor(code: 'limite_diario_atingido' | 'manual_fallback', message: string) {
    super(message);
    this.name = 'AiServiceError';
    this.code = code;
  }
}

export interface ParsedReceiptDraft {
  amount: number;
  date: string;
  paymentMethod: PaymentMethod;
  client: string;
  service: string;
}

export interface ParsedInvoicePhotoDraft {
  valor: number;
  data: string;
}

const VALID_METHODS = new Set<PaymentMethod>(['pix', 'dinheiro', 'cartao', 'transferencia']);

export function mapEdgeReceiptResponse(
  rawData: unknown,
  fallbackDate = getTodayISO()
): ParsedReceiptDraft {
  if (!rawData || typeof rawData !== 'object') {
    throw new AiServiceError(
      'manual_fallback',
      'Não foi possível entender o texto agora. Preencha os campos manualmente.'
    );
  }

  const obj = rawData as Record<string, unknown>;
  if (obj.error === 'limite_diario_atingido' || obj.code === 'limite_diario_atingido') {
    throw new AiServiceError('limite_diario_atingido', DAILY_LIMIT_MESSAGE);
  }

  const valorNum = Number(obj.valor ?? obj.amount ?? 0);
  const rawDate = typeof obj.data === 'string' ? obj.data.trim() : typeof obj.date === 'string' ? obj.date.trim() : '';
  const date = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : fallbackDate;

  const formaRaw = String(obj.forma ?? obj.paymentMethod ?? 'pix')
    .trim()
    .toLowerCase() as PaymentMethod;
  const paymentMethod: PaymentMethod = VALID_METHODS.has(formaRaw) ? formaRaw : 'pix';

  const servicoRaw = typeof obj.servico === 'string' ? obj.servico : typeof obj.service === 'string' ? obj.service : '';
  const clienteRaw = typeof obj.cliente === 'string' ? obj.cliente : typeof obj.client === 'string' ? obj.client : '';

  return {
    amount: Number.isFinite(valorNum) && valorNum > 0 ? Math.round(valorNum * 100) / 100 : 0,
    date,
    paymentMethod,
    service: servicoRaw.trim() || 'Serviço',
    client: clienteRaw.trim(),
  };
}

export function mapEdgeInvoiceResponse(rawData: unknown): ParsedInvoicePhotoDraft {
  if (!rawData || typeof rawData !== 'object') {
    throw new AiServiceError(
      'manual_fallback',
      'Não foi possível ler o valor da foto agora. Preencha manualmente.'
    );
  }

  const obj = rawData as Record<string, unknown>;
  if (obj.error === 'limite_diario_atingido' || obj.code === 'limite_diario_atingido') {
    throw new AiServiceError('limite_diario_atingido', DAILY_LIMIT_MESSAGE);
  }

  const valorNum = Number(obj.valor ?? 0);
  const rawDate = typeof obj.data === 'string' ? obj.data.trim() : '';
  const data = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : '';

  return {
    valor: Number.isFinite(valorNum) && valorNum > 0 ? Math.round(valorNum * 100) / 100 : 0,
    data,
  };
}

async function resolveEdgeInvokeError(
  error: unknown,
  fallbackMessage: string
): Promise<AiServiceError> {
  if (error instanceof AiServiceError) {
    return error;
  }

  if (error && typeof error === 'object') {
    const errObj = error as {
      status?: unknown;
      message?: unknown;
      context?: {status?: number; clone?: () => Response; json?: () => Promise<unknown>; text?: () => Promise<string>};
    };

    if (errObj.status === 429 || errObj.context?.status === 429) {
      return new AiServiceError('limite_diario_atingido', DAILY_LIMIT_MESSAGE);
    }

    const msg = typeof errObj.message === 'string' ? errObj.message : '';
    if (msg.includes('limite_diario_atingido') || msg.includes('429')) {
      return new AiServiceError('limite_diario_atingido', DAILY_LIMIT_MESSAGE);
    }

    if (errObj.context && typeof errObj.context.json === 'function') {
      try {
        const ctxResp =
          typeof errObj.context.clone === 'function' ? errObj.context.clone() : errObj.context;
        const body =
          typeof ctxResp.json === 'function'
            ? ((await ctxResp.json()) as Record<string, unknown> | null)
            : null;
        if (
          body &&
          (body.error === 'limite_diario_atingido' ||
            body.code === 'limite_diario_atingido' ||
            String(body.message ?? '').includes('limite_diario_atingido'))
        ) {
          return new AiServiceError('limite_diario_atingido', DAILY_LIMIT_MESSAGE);
        }
      } catch {
        // Ignora falha ao ler corpo de erro HTTP e segue para preenchimento manual
      }
    }
  }

  return new AiServiceError('manual_fallback', fallbackMessage);
}

export async function parseReceiptWithGemini(
  text: string,
  _professionServices: string[]
): Promise<ParsedReceiptDraft> {
  if (!text.trim()) {
    throw new AiServiceError(
      'manual_fallback',
      'Digite ou fale o que você recebeu antes de pedir ajuda à IA.'
    );
  }

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    throw new AiServiceError(
      'manual_fallback',
      'Você está sem internet no momento. Preencha os campos manualmente abaixo.'
    );
  }

  if (!supabase) {
    throw new AiServiceError(
      'manual_fallback',
      'Leitura automática indisponível no momento. Preencha os campos manualmente abaixo.'
    );
  }

  try {
    const {data, error} = await supabase.functions.invoke('tdl-gemini', {
      body: {
        tarefa: 'recebimento',
        texto: text.trim(),
      },
    });

    if (error) {
      throw await resolveEdgeInvokeError(
        error,
        'Não foi possível preencher automaticamente. Preencha os campos abaixo à mão.'
      );
    }

    return mapEdgeReceiptResponse(data, getTodayISO());
  } catch (err) {
    throw await resolveEdgeInvokeError(
      err,
      'Não foi possível preencher automaticamente. Preencha os campos abaixo à mão.'
    );
  }
}

export async function compressImageToDataUrl(file: File, maxDimension = 1600): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Não foi possível abrir a imagem selecionada.'));
    reader.onload = () => {
      const originalDataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!originalDataUrl) {
        reject(new Error('Imagem vazia ou inválida.'));
        return;
      }

      const img = new Image();
      img.onerror = () => reject(new Error('Formato de imagem não suportado.'));
      img.onload = () => {
        const {width, height} = img;
        const scale = Math.min(1, maxDimension / Math.max(width, height, 1));
        const targetW = Math.max(1, Math.round(width * scale));
        const targetH = Math.max(1, Math.round(height * scale));

        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(originalDataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, targetW, targetH);
        resolve(canvas.toDataURL('image/jpeg', 0.8));
      };
      img.src = originalDataUrl;
    };
    reader.readAsDataURL(file);
  });
}

export async function parseInvoicePhotoWithGemini(dataUrl: string): Promise<ParsedInvoicePhotoDraft> {
  const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (!match) {
    throw new AiServiceError('manual_fallback', 'Selecione uma foto válida do cupom fiscal.');
  }

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    throw new AiServiceError(
      'manual_fallback',
      'Você está sem internet no momento. Digite o valor manualmente.'
    );
  }

  if (!supabase) {
    throw new AiServiceError(
      'manual_fallback',
      'Leitura automática indisponível no momento. Preencha os campos manualmente.'
    );
  }

  const mimeType = match[1];
  const imagemBase64 = match[2];

  try {
    const {data, error} = await supabase.functions.invoke('tdl-gemini', {
      body: {
        tarefa: 'nota',
        imagemBase64,
        mimeType,
      },
    });

    if (error) {
      throw await resolveEdgeInvokeError(
        error,
        'Não foi possível ler o valor da foto agora. Preencha os campos abaixo à mão.'
      );
    }

    return mapEdgeInvoiceResponse(data);
  } catch (err) {
    throw await resolveEdgeInvokeError(
      err,
      'Não foi possível ler o valor da foto agora. Preencha os campos abaixo à mão.'
    );
  }
}
