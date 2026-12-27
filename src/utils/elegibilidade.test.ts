import test from 'node:test';
import assert from 'node:assert/strict';
import {
  REQUISITOS_NANO,
  avaliarElegibilidadeNano,
  pareceProfissaoComConselho,
} from './elegibilidade';

test('pareceProfissaoComConselho reconhece profissões com conselho, com ou sem acento', () => {
  for (const texto of [
    'Advogada',
    'médico',
    'Médica',
    'Engenheiro civil',
    'Psicóloga',
    'Contador',
    'contadora',
    'Arquiteta e urbanista',
    'Nutricionista',
    'Fisioterapeuta',
    'Dentista',
    'Técnico agrícola',
    'Professor de educação física',
    'Médico veterinário',
    'Administrador de empresas',
  ]) {
    assert.equal(pareceProfissaoComConselho(texto), true, texto);
  }
});

test('pareceProfissaoComConselho não confunde ocupações comuns do MEI', () => {
  for (const texto of [
    '',
    '   ',
    'Doceira',
    'Eletricista',
    'Fotógrafo',
    'Pedreiro',
    'Auxiliar de medicamentos',
    'Administrador de condomínio',
    'Cabeleireira',
  ]) {
    assert.equal(pareceProfissaoComConselho(texto), false, texto);
  }
});

test('avaliarElegibilidadeNano avisa quem digitou uma profissão com conselho', () => {
  const r = avaliarElegibilidadeNano({
    profession: 'outra',
    customProfession: 'Advogada',
    isMEI: false,
  });
  assert.equal(r.nivel, 'improvavel');
  assert.ok(r.linhas.length >= 2);
  assert.ok(r.linhas.some((l) => l.includes('1º/1/2027')));
});

test('avaliarElegibilidadeNano pede para confirmar o personal trainer (CREF)', () => {
  const r = avaliarElegibilidadeNano({profession: 'personal', customProfession: '', isMEI: false});
  assert.equal(r.nivel, 'confirmar');
  assert.ok(r.linhas.some((l) => l.includes('CREF')));
});

test('avaliarElegibilidadeNano fica quieto para as ocupações comuns e para quem já é MEI', () => {
  for (const profession of ['diarista', 'manicure', 'cabeleireira', 'professor', 'costureira', 'motorista'] as const) {
    const r = avaliarElegibilidadeNano({profession, customProfession: '', isMEI: false});
    assert.deepEqual(r, {nivel: 'ok', linhas: []}, profession);
  }
  assert.deepEqual(
    avaliarElegibilidadeNano({profession: 'outra', customProfession: 'Doceira', isMEI: false}),
    {nivel: 'ok', linhas: []}
  );
  // Quem já é MEI não passa por essa checagem, mesmo com texto de profissão com conselho
  assert.deepEqual(
    avaliarElegibilidadeNano({profession: 'outra', customProfession: 'Advogada', isMEI: true}),
    {nivel: 'ok', linhas: []}
  );
  assert.deepEqual(
    avaliarElegibilidadeNano({profession: 'personal', customProfession: '', isMEI: true}),
    {nivel: 'ok', linhas: []}
  );
});

test('REQUISITOS_NANO traz os quatro requisitos do guia da Receita', () => {
  assert.equal(REQUISITOS_NANO.length, 4);
});
