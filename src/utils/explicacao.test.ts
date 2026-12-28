import test from 'node:test';
import assert from 'node:assert/strict';
import {DEFAULT_SETTINGS, PROFESSIONS} from '../constants/professions';
import type {Receipt} from '../types';
import {getMeiDasForYear} from './calculations';
import {explicarCaso, maiorMesNoImpostoDeRenda, parteNoImpostoDeRenda} from './explicacao';

const r = (service: string, amount: number, date: string): Receipt => ({
  id: `${service}${date}`, service, amount, date, paymentMethod: 'pix', client: '', createdAt: `${date}T12:00:00Z`,
});
const texto = (b: ReturnType<typeof explicarCaso>) => b.flatMap((x) => [x.titulo, ...x.linhas]).join('\n');
const s2027 = {...DEFAULT_SETTINGS, referenceYear: 2027};

test('Imposto de Renda: só passageiro conta 60%; entrega e outros contam inteiro', () => {
  assert.equal(parteNoImpostoDeRenda({service: 'Corrida por aplicativo', amount: 100}, 'motorista'), 60);
  assert.equal(parteNoImpostoDeRenda({service: 'Entrega por aplicativo', amount: 100}, 'motorista'), 100);
  assert.equal(parteNoImpostoDeRenda({service: 'Frete particular', amount: 100}, 'motorista'), 100);
  assert.equal(parteNoImpostoDeRenda({service: 'Corrida', amount: 100}, 'personal'), 100);
});

test('explicarCaso do motorista usa 25% no limite e 60% no Imposto de Renda', () => {
  const receipts = [r('Corrida por aplicativo', 6000, '2026-08-27'), r('Corrida por aplicativo', 4000, '2026-09-27')];
  const m = maiorMesNoImpostoDeRenda(receipts, 'motorista', 2026)!;
  assert.deepEqual([m.mes, m.recebido, m.conta], [7, 6000, 3600]);
  const t = texto(explicarCaso({profession: 'motorista', customProfession: '', isMEI: false}, DEFAULT_SETTINGS, receipts));
  assert.match(t, /contam R\$\s2\.500,00/);
  assert.match(t, /não teria imposto a pagar/);
});

test('explicarCaso avisa quando um mês passa da faixa sem imposto', () => {
  const t = texto(explicarCaso({profession: 'manicure', customProfession: '', isMEI: false}, DEFAULT_SETTINGS, [r('Pé e mão', 5200, '2026-05-10')]));
  assert.match(t, /carnê-leão/);
  assert.doesNotMatch(t, /não teria imposto/);
});

test('explicarCaso cobre todas as profissões, com e sem MEI, sem números da pessoa', () => {
  for (const p of PROFESSIONS) {
    for (const isMEI of [true, false]) {
      const t = texto(explicarCaso({profession: p.id, customProfession: '', isMEI}, s2027));
      assert.match(t, isMEI ? /110\.000,00/ : /55\.000,00/, p.id);
      assert.doesNotMatch(t, /Você lançou|Seu maior mês|NaN|undefined/);
    }
  }
  const adv = explicarCaso({profession: 'outra', customProfession: 'Advogada', isMEI: false}, s2027);
  assert.equal(adv[0].titulo, 'Confira primeiro');
});

test('DAS do MEI acompanha o ano, mas respeita valor digitado pela pessoa', () => {
  assert.equal(getMeiDasForYear({meiDasMonthly: 86.05}, 2026), 86.05);
  assert.equal(getMeiDasForYear({meiDasMonthly: 86.05}, 2027), 94.15);
  assert.equal(getMeiDasForYear({meiDasMonthly: 94.15}, 2026), 86.05);
  assert.equal(getMeiDasForYear({meiDasMonthly: 90}, 2027), 90);
});
