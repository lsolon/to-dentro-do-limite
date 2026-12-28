import test from 'node:test';
import assert from 'node:assert/strict';
import {DEFAULT_SETTINGS} from '../constants/professions';
import {sanitizeAppData} from '../services/storage';
import {virarAno} from './ano';

const base = {...DEFAULT_SETTINGS, referenceYear: 2026};

test('virarAno não mexe em nada enquanto ainda é 2026', () => {
  assert.equal(virarAno(base, 2026), null);
  assert.equal(virarAno({...base, referenceYear: 2025}, 2026), null);
});

test('virarAno passa para 2027 uma vez só e respeita quem volta para 2026', () => {
  const virado = virarAno(base, 2027)!;
  assert.equal(virado.referenceYear, 2027);
  assert.equal(virarAno(virado, 2027), null);

  const voltou = {...virado, referenceYear: 2026};
  assert.equal(virarAno(voltou, 2027), null);
  assert.equal(virarAno(voltou, 2028)!.referenceYear, 2028);
});

test('virarAno não puxa para trás quem já olha um ano futuro nem confia em relógio errado', () => {
  assert.equal(virarAno({...base, referenceYear: 2028}, 2027)!.referenceYear, 2028);
  assert.equal(virarAno(base, 2099), null);
});

test('o último ano visto sobrevive à leitura do banco e do cache', () => {
  const virado = virarAno(base, 2027)!;
  assert.equal(sanitizeAppData({settings: virado}).settings.lastYearSeen, 2027);
  assert.equal(sanitizeAppData({settings: base}).settings.lastYearSeen, undefined);
});
