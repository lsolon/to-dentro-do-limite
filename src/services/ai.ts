import type {PaymentMethod} from '../types';
import {getTodayISO} from '../utils/format';

export interface ParsedReceiptDraft {
  amount: number;
  date: string;
  paymentMethod: PaymentMethod;
  client: string;
  service: string;
}

export async function parseReceiptWithGemini(
  text: string,
  professionServices: string[]
): Promise<ParsedReceiptDraft> {
  if (!text.trim()) {
    throw new Error('Digite ou fale o que você recebeu antes de pedir ajuda à IA.');
  }

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    throw new Error('Você está sem internet no momento. Preencha os campos manualmente abaixo.');
  }

  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 15000);

  try {
    const response = await fetch('/api/parse-receipt', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({
        text: text.trim(),
        todayISO: getTodayISO(),
        professionServices,
      }),
      signal: controller.signal,
    });

    const payload = (await response.json().catch(() => ({}))) as {
      receipt?: ParsedReceiptDraft;
      error?: string;
    };

    if (!response.ok || !payload.receipt) {
      throw new Error(
        payload.error || 'Não consegui entender o texto agora. Você pode preencher manualmente logo abaixo.'
      );
    }

    return payload.receipt;
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error('A leitura demorou demais. Preencha os campos manualmente logo abaixo.');
    }
    if (err instanceof Error) {
      throw err;
    }
    throw new Error('Não foi possível usar a leitura inteligente agora. Preencha manualmente.');
  } finally {
    window.clearTimeout(timeout);
  }
}

export interface ParsedInvoicePhotoDraft {
  valor: number;
  data: string;
}

export async function compressImageToDataUrl(file: File, maxDimension = 1200): Promise<string> {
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
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = originalDataUrl;
    };
    reader.readAsDataURL(file);
  });
}

export async function parseInvoicePhotoWithGemini(dataUrl: string): Promise<ParsedInvoicePhotoDraft> {
  const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (!match) {
    throw new Error('Selecione uma foto válida do cupom fiscal.');
  }

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    throw new Error('Você está sem internet no momento. Digite o valor manualmente.');
  }

  const mimeType = match[1];
  const imageBase64 = match[2];

  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 20000);

  try {
    const response = await fetch('/api/parse-invoice-photo', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({imageBase64, mimeType}),
      signal: controller.signal,
    });

    const payload = (await response.json().catch(() => ({}))) as {
      invoice?: ParsedInvoicePhotoDraft;
      error?: string;
    };

    if (!response.ok || !payload.invoice) {
      throw new Error(
        payload.error || 'Não consegui ler o valor na foto agora. Digite manualmente logo abaixo.'
      );
    }

    return payload.invoice;
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error('A leitura da foto demorou demais. Digite o valor manualmente.');
    }
    if (err instanceof Error) {
      throw err;
    }
    throw new Error('Não foi possível ler a foto agora. Digite o valor manualmente.');
  } finally {
    window.clearTimeout(timeout);
  }
}
