import assert from 'node:assert/strict';
import test from 'node:test';
import {
  normalizePlanoResponse,
  parseStoredPlanTier,
  resolvePlanoVisualizado,
} from './PlanoContext';
import {iniciarPagamentoPro} from '../lib/pagamento';

test('normalizePlanoResponse trata respostas válidas, nulas e inválidas com fallback seguro para gratis', () => {
  assert.deepEqual(normalizePlanoResponse(null), {
    plano: 'gratis',
    valido_ate: null,
    dias_restantes: null,
  });

  assert.deepEqual(
    normalizePlanoResponse({
      plano: 'pro',
      valido_ate: '2027-12-31',
      dias_restantes: 365,
    }),
    {
      plano: 'pro',
      valido_ate: '2027-12-31',
      dias_restantes: 365,
    }
  );

  assert.deepEqual(
    normalizePlanoResponse([{plano: 'PRO', valido_ate: '2027-06-01', dias_restantes: 12.4}]),
    {
      plano: 'pro',
      valido_ate: '2027-06-01',
      dias_restantes: 12,
    }
  );

  assert.deepEqual(
    normalizePlanoResponse({plano: 'vip_desconhecido', valido_ate: '2027-01-01', dias_restantes: 10}),
    {
      plano: 'gratis',
      valido_ate: null,
      dias_restantes: null,
    }
  );
});

test('resolvePlanoVisualizado ignora sessionStorage para não-admin e respeita escolha válida para admin', () => {
  assert.equal(resolvePlanoVisualizado('gratis', false, 'pro'), 'gratis');
  assert.equal(resolvePlanoVisualizado('pro', false, 'gratis'), 'pro');

  assert.equal(resolvePlanoVisualizado('pro', true, null), 'pro');
  assert.equal(resolvePlanoVisualizado('gratis', true, null), 'gratis');
  assert.equal(resolvePlanoVisualizado('pro', true, 'gratis'), 'gratis');
  assert.equal(resolvePlanoVisualizado('gratis', true, 'pro'), 'pro');
  assert.equal(resolvePlanoVisualizado('pro', true, 'invalido'), 'pro');

  assert.equal(parseStoredPlanTier('pro'), 'pro');
  assert.equal(parseStoredPlanTier('GRATIS'), 'gratis');
  assert.equal(parseStoredPlanTier('outro'), null);
  assert.equal(parseStoredPlanTier(null), null);
});

test('iniciarPagamentoPro retorna mensagem isolada de pagamento em breve', async () => {
  const result = await iniciarPagamentoPro();
  assert.equal(result.status, 'em_breve');
  assert.equal(
    result.mensagem,
    'O pagamento online chega em breve. Fale com a gente pelo WhatsApp'
  );
});
