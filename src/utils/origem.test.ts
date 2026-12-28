import test from 'node:test';
import assert from 'node:assert/strict';
import {sanitizeAppData} from '../services/storage';
import {CATEGORIAS_ESCOLHA} from '../constants/categorias';
import {
  canalDaOrigem,
  categoriaDaOrigem,
  ehNavegadorDeRedeSocial,
  ehOrigemEscolha,
  ehOrigemMotorista,
  lerOrigem,
  origemDaCategoria,
  profissaoDaOrigem,
} from './origem';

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

test('reconhece o link da página de escolha', () => {
  assert.equal(ehOrigemEscolha('escolha-instagram'), true);
  assert.equal(ehOrigemEscolha('escolha'), true);
  assert.equal(ehOrigemEscolha('escolhas'), false);
  assert.equal(ehOrigemEscolha('beleza-facebook'), false);
  assert.equal(ehOrigemEscolha(null), false);
});

test('separa categoria e canal da origem', () => {
  assert.equal(categoriaDaOrigem('beleza-facebook'), 'beleza');
  assert.equal(canalDaOrigem('beleza-facebook'), 'facebook');
  assert.equal(canalDaOrigem('escolha-instagram-stories'), 'instagram-stories');
  assert.equal(canalDaOrigem('escolha'), null);
  assert.equal(categoriaDaOrigem(null), null);
  assert.equal(canalDaOrigem(null), null);
});

test('quem escolhe a profissão fica com a origem da categoria e mantém o canal', () => {
  assert.equal(origemDaCategoria('beleza', 'escolha-instagram'), 'beleza-instagram');
  assert.equal(origemDaCategoria('motoristas', 'escolha-instagram'), 'motoristas-instagram');
  assert.equal(origemDaCategoria('obras', 'escolha'), 'obras-bio');
  assert.equal(origemDaCategoria('obras', null), 'obras-bio');
  // canal comprido demais para o limite de 30 caracteres: cai no "bio"
  assert.equal(origemDaCategoria('motoristas', 'escolha-instagram-stories-semana'), 'motoristas-bio');
});

test('toda categoria da página de escolha gera uma origem válida e leva ao destino certo', () => {
  for (const categoria of CATEGORIAS_ESCOLHA) {
    const origem = origemDaCategoria(categoria.id, 'escolha-instagram');
    assert.equal(lerOrigem(`?origem=${origem}`), origem);
    assert.equal(categoriaDaOrigem(origem), categoria.id);
    assert.equal(ehOrigemEscolha(origem), false);
    assert.equal(ehOrigemMotorista(origem), categoria.id === 'motoristas');
  }
});

test('o onboarding já marca a profissão quando a categoria não deixa dúvida', () => {
  assert.equal(profissaoDaOrigem('motoristas-reels'), 'motorista');
  assert.equal(profissaoDaOrigem('motoristas-instagram'), 'motorista');
  assert.equal(profissaoDaOrigem('aulas-facebook'), 'professor');
  assert.equal(profissaoDaOrigem('beleza-facebook'), null);
  assert.equal(profissaoDaOrigem('obras-facebook'), null);
  assert.equal(profissaoDaOrigem('escolha-instagram'), null);
  assert.equal(profissaoDaOrigem(null), null);
});
