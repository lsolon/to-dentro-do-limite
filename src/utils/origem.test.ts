import test from 'node:test';
import assert from 'node:assert/strict';
import {sanitizeAppData} from '../services/storage';
import {ehNavegadorDeRedeSocial, ehOrigemMotorista, lerOrigem} from './origem';

test('lerOrigem aceita só códigos simples', () => {
  assert.equal(lerOrigem('?origem=Motoristas-Video1&fbclid=abc'), 'motoristas-video1');
  assert.equal(lerOrigem('?origem=<script>'), null);
  assert.equal(lerOrigem(`?origem=${'a'.repeat(31)}`), null);
  assert.equal(lerOrigem(''), null);
  assert.equal(ehOrigemMotorista('motoristas-video1'), true);
  assert.equal(ehOrigemMotorista(null), false);
});

test('a origem sobrevive à leitura das configurações salvas', () => {
  assert.equal(sanitizeAppData({settings: {origem: 'motoristas-video1'}}).settings.origem, 'motoristas-video1');
  assert.equal(sanitizeAppData({settings: {origem: '<b>'}}).settings.origem, undefined);
});

test('reconhece o navegador do Instagram e do Facebook', () => {
  assert.equal(ehNavegadorDeRedeSocial('Mozilla/5.0 (Linux; Android 14) Instagram 300.0'), true);
  assert.equal(ehNavegadorDeRedeSocial('Mozilla/5.0 (iPhone) [FBAN/FBIOS;FBAV/400]'), true);
  assert.equal(ehNavegadorDeRedeSocial('Mozilla/5.0 (Linux; Android 14) Chrome/130 Mobile Safari/537.36'), false);
});
