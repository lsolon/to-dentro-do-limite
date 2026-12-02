import assert from 'node:assert/strict';
import test from 'node:test';
import {formatVersionLabel} from './version';

test('marcador de versão junta versão, commit e data', () => {
  assert.equal(formatVersionLabel('1.1.0', '854d8bc', '02/12/2026'), 'Versão 1.1.0 · 854d8bc · 02/12/2026');
  assert.equal(formatVersionLabel('1.1.0', '', '02/12/2026'), 'Versão 1.1.0 · 02/12/2026');
  assert.equal(formatVersionLabel('', '', ''), 'Versão de teste');
});
