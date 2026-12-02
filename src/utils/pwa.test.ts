import test from 'node:test';
import assert from 'node:assert/strict';
import {getPWAFallbackMode, isPreviewHost} from './pwa.ts';

test('isPreviewHost identifies AI Studio authenticated preview domains', () => {
  assert.equal(
    isPreviewHost('ais-dev-vnq5nyqj6dak7b3zpvwiwm-150904146582.us-east5.run.app'),
    true
  );
  assert.equal(
    isPreviewHost('ais-pre-abc123-999.us-central1.run.app'),
    true
  );
  assert.equal(isPreviewHost('localhost'), false);
  assert.equal(isPreviewHost('app.todentrodolimite.com.br'), false);
  assert.equal(isPreviewHost('meu-app-12345.us-east1.run.app'), false);
});

test('getPWAFallbackMode prioritizes iframe, then iOS, then preview, then standard', () => {
  assert.equal(
    getPWAFallbackMode({isInIframe: true, isIOS: true, isPreviewHost: true}),
    'iframe'
  );
  assert.equal(
    getPWAFallbackMode({isInIframe: false, isIOS: true, isPreviewHost: true}),
    'ios'
  );
  assert.equal(
    getPWAFallbackMode({isInIframe: false, isIOS: false, isPreviewHost: true}),
    'preview'
  );
  assert.equal(
    getPWAFallbackMode({isInIframe: false, isIOS: false, isPreviewHost: false}),
    'standard'
  );
});
