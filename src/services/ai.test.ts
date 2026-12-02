import assert from 'node:assert/strict';
import test from 'node:test';
import {
  AiServiceError,
  DAILY_LIMIT_MESSAGE,
  mapEdgeInvoiceResponse,
  mapEdgeReceiptResponse,
} from './ai';

test('mapEdgeReceiptResponse converte resposta da Edge Function tdl-gemini para rascunho de recebimento', () => {
  const draft = mapEdgeReceiptResponse(
    {
      valor: 250,
      data: '2026-11-30',
      forma: 'pix',
      servico: 'Faxina',
      cliente: 'Dona Maria',
    },
    '2026-12-01'
  );

  assert.deepEqual(draft, {
    amount: 250,
    date: '2026-11-30',
    paymentMethod: 'pix',
    service: 'Faxina',
    client: 'Dona Maria',
  });
});

test('mapEdgeInvoiceResponse converte resposta da Edge Function tdl-gemini para valor e data da nota', () => {
  const draft = mapEdgeInvoiceResponse({
    valor: 148.9,
    data: '2026-10-15',
  });

  assert.deepEqual(draft, {
    valor: 148.9,
    data: '2026-10-15',
  });
});

test('mapEdgeReceiptResponse e mapEdgeInvoiceResponse tratam limite_diario_atingido com a mensagem correta', () => {
  assert.throws(
    () => mapEdgeReceiptResponse({error: 'limite_diario_atingido'}),
    (err: unknown) =>
      err instanceof AiServiceError &&
      err.code === 'limite_diario_atingido' &&
      err.message === DAILY_LIMIT_MESSAGE
  );

  assert.throws(
    () => mapEdgeInvoiceResponse({error: 'limite_diario_atingido'}),
    (err: unknown) =>
      err instanceof AiServiceError &&
      err.code === 'limite_diario_atingido' &&
      err.message === DAILY_LIMIT_MESSAGE
  );
});
