import assert from 'node:assert/strict';
import test from 'node:test';
import {APP_PUBLIC_URL, buildShareMessage, buildWhatsAppShareUrl, shareApp} from './compartilhar';

test('mensagem de compartilhar leva o link do app', () => {
  const msg = buildShareMessage();
  assert.ok(msg.endsWith(APP_PUBLIC_URL));
  assert.ok(msg.includes('Tô Dentro do Limite'));
});

test('link do WhatsApp codifica a mensagem inteira', () => {
  const url = buildWhatsAppShareUrl();
  assert.ok(url.startsWith('https://wa.me/?text='));
  assert.equal(decodeURIComponent(url.slice('https://wa.me/?text='.length)), buildShareMessage());
});

test('shareApp: sem suporte devolve unsupported; cancelado não é erro', async () => {
  assert.equal(await shareApp({}), 'unsupported');

  let received: unknown = null;
  assert.equal(
    await shareApp({
      share: async (data) => {
        received = data;
      },
    }),
    'shared'
  );
  assert.deepEqual(received, {
    title: 'Tô Dentro do Limite',
    text: (received as {text: string}).text,
    url: APP_PUBLIC_URL,
  });

  const abort = Object.assign(new Error('cancelado'), {name: 'AbortError'});
  assert.equal(
    await shareApp({
      share: async () => {
        throw abort;
      },
    }),
    'cancelled'
  );

  assert.equal(await shareApp({share: async () => undefined, canShare: () => false}), 'unsupported');
});
