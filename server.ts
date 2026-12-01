import express from 'express';
import http from 'http';
import path from 'path';
import {fileURLToPath} from 'url';
import dotenv from 'dotenv';
import {GoogleGenAI, ThinkingLevel, Type} from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({limit: '6mb'}));

const PORT = Number(process.env.PORT) || 3000;

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

app.post('/api/parse-receipt', async (req, res) => {
  const {text, todayISO, professionServices} = req.body ?? {};
  if (typeof text !== 'string' || !text.trim()) {
    res.status(400).json({error: 'Informe o texto do recebimento para analisar.'});
    return;
  }

  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      error: 'Serviço de leitura inteligente indisponível no momento. Preencha os campos manualmente.',
    });
    return;
  }

  const referenceDate =
    typeof todayISO === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(todayISO)
      ? todayISO
      : new Date().toISOString().slice(0, 10);

  const suggestedServices = Array.isArray(professionServices)
    ? professionServices.filter((s): s is string => typeof s === 'string').join(', ')
    : '';

  const systemInstruction = [
    'Você extrai dados de recebimentos informados por autônomos brasileiros em português coloquial.',
    `Data de referência (hoje): ${referenceDate}.`,
    'Se o texto disser "hoje", use a data de referência. Se disser "ontem", subtraia 1 dia. Se disser "anteontem", subtraia 2 dias. Se não mencionar data, use a data de referência.',
    'Formas de pagamento válidas: "pix", "dinheiro", "cartao", "transferencia". Se não estiver claro, use "pix" se citar transferência instantânea ou deixe "dinheiro" apenas se citar dinheiro/espécie; se não citar nada, use "pix".',
    'Valor (amount) deve ser número positivo em reais (ex: 250 ou 120.5). Se não houver valor claro, retorne 0.',
    'Cliente (client) deve ser o nome da pessoa/família se citado (ex: "Dona Maria"), ou string vazia "" se não citado.',
    `Serviço (service) deve ser um nome curto e claro do serviço prestado.${suggestedServices ? ` Exemplos comuns da profissão: ${suggestedServices}.` : ''}`,
    'Responda estritamente no JSON especificado.',
  ].join(' ');

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Texto informado pelo usuário: "${text.trim()}"`,
      config: {
        systemInstruction,
        thinkingConfig: {thinkingLevel: ThinkingLevel.LOW},
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            amount: {
              type: Type.NUMBER,
              description: 'Valor recebido em reais (número positivo).',
            },
            date: {
              type: Type.STRING,
              description: 'Data do recebimento no formato YYYY-MM-DD.',
            },
            paymentMethod: {
              type: Type.STRING,
              description: 'Forma de pagamento: pix, dinheiro, cartao ou transferencia.',
            },
            client: {
              type: Type.STRING,
              description: 'Nome do cliente ou string vazia se não informado.',
            },
            service: {
              type: Type.STRING,
              description: 'Nome curto do serviço realizado.',
            },
          },
          required: ['amount', 'date', 'paymentMethod', 'client', 'service'],
        },
      },
    });

    const raw = (response.text ?? '').trim();
    if (!raw) {
      res.status(502).json({error: 'A IA não retornou dados estruturados. Preencha manualmente.'});
      return;
    }

    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const validMethods = new Set(['pix', 'dinheiro', 'cartao', 'transferencia']);
    const methodRaw = String(parsed.paymentMethod ?? 'pix').toLowerCase();
    const paymentMethod = validMethods.has(methodRaw) ? methodRaw : 'pix';
    const amountNum = Number(parsed.amount);
    const dateStr =
      typeof parsed.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(parsed.date)
        ? parsed.date
        : referenceDate;

    res.json({
      receipt: {
        amount: Number.isFinite(amountNum) && amountNum > 0 ? Math.round(amountNum * 100) / 100 : 0,
        date: dateStr,
        paymentMethod,
        client: typeof parsed.client === 'string' ? parsed.client.trim() : '',
        service: typeof parsed.service === 'string' && parsed.service.trim() ? parsed.service.trim() : 'Serviço',
      },
    });
  } catch (error) {
    console.error('Gemini parse-receipt error:', error);
    res.status(502).json({
      error: 'Não foi possível interpretar o texto agora. Você pode preencher os campos manualmente.',
    });
  }
});

app.post('/api/parse-invoice-photo', async (req, res) => {
  const {imageBase64, mimeType} = req.body ?? {};
  if (typeof imageBase64 !== 'string' || !imageBase64.trim()) {
    res.status(400).json({error: 'Envie a foto do cupom fiscal para leitura.'});
    return;
  }

  const cleanMime =
    typeof mimeType === 'string' && /^image\/(jpeg|jpg|png|webp)$/i.test(mimeType)
      ? mimeType
      : 'image/jpeg';

  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      error: 'Serviço de leitura por foto indisponível no momento. Digite o valor manualmente.',
    });
    return;
  }

  const systemInstruction = [
    'Você extrai o valor total pago e a data de emissão de cupons fiscais e notas fiscais brasileiras (NFC-e, NF-e, SAT, cupom fiscal).',
    'Procure por "VALOR TOTAL", "TOTAL R$", "VALOR A PAGAR" ou valor final do pagamento.',
    'valor deve ser um número positivo em reais (ex: 145.90). Se não conseguir identificar, retorne 0.',
    'data deve estar no formato YYYY-MM-DD (ex: 2026-10-15). Se não encontrar a data na foto, retorne string vazia "".',
    'Responda estritamente no JSON especificado.',
  ].join(' ');

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: [
        {
          inlineData: {
            mimeType: cleanMime,
            data: imageBase64.trim(),
          },
        },
        {
          text: 'Extraia o valor total (valor) e a data (data no formato YYYY-MM-DD) desta nota/cupom fiscal.',
        },
      ],
      config: {
        systemInstruction,
        thinkingConfig: {thinkingLevel: ThinkingLevel.LOW},
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            valor: {
              type: Type.NUMBER,
              description: 'Valor total da nota/cupom fiscal em reais.',
            },
            data: {
              type: Type.STRING,
              description: 'Data de emissão no formato YYYY-MM-DD ou string vazia se não legível.',
            },
          },
          required: ['valor', 'data'],
        },
      },
    });

    const raw = (response.text ?? '').trim();
    if (!raw) {
      res.status(502).json({error: 'Não foi possível ler o valor da foto. Digite manualmente.'});
      return;
    }

    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const valorNum = Number(parsed.valor);
    const dataStr =
      typeof parsed.data === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(parsed.data.trim())
        ? parsed.data.trim()
        : '';

    res.json({
      invoice: {
        valor: Number.isFinite(valorNum) && valorNum > 0 ? Math.round(valorNum * 100) / 100 : 0,
        data: dataStr,
      },
    });
  } catch (error) {
    console.error('Gemini parse-invoice-photo error:', error);
    res.status(502).json({
      error: 'Não foi possível ler a foto agora. Você pode digitar o valor manualmente.',
    });
  }
});

const NOOP_VITE_CLIENT = `
const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style && style.parentNode) {
    style.parentNode.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
    data: {},
  };
}
export function injectQuery(url, queryToInject) {
  if (!url || (url[0] !== '.' && url[0] !== '/')) return url;
  const pathname = url.replace(/[?#].*$/, '');
  const {search, hash} = new URL(url, 'http://vite.dev');
  return \`\${pathname}?\${queryToInject}\${search ? '&' + search.slice(1) : ''}\${hash || ''}\`;
}
export class ErrorOverlay extends HTMLElement {}
`;

async function startServer() {
  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });
    app.get('/@vite/client', (_req, res) => {
      res.type('application/javascript').send(NOOP_VITE_CLIENT);
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Tô Dentro do Limite rodando na porta ${PORT}`);
  });
}

startServer();
