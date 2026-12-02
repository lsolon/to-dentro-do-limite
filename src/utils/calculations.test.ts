import test from 'node:test';
import assert from 'node:assert/strict';
import {DEFAULT_LIMITES_MEI, DEFAULT_SETTINGS} from '../constants/professions';
import type {AppSettings, Receipt} from '../types';
import {
  buildRelatoriosData,
  calculateAnnualSummary,
  calculateProRegimeSummary,
  calculateTaxSimulator,
  formatRegimesLabel,
  getActiveRegimesForProfile,
  getMEILimitForYear,
  getNanoLimitForYear,
} from './calculations';

test('getMEILimitForYear and getNanoLimitForYear respect LC 238/2026 defaults and 50% rule', () => {
  assert.equal(getMEILimitForYear(DEFAULT_LIMITES_MEI, 2026), 81000);
  assert.equal(getNanoLimitForYear(DEFAULT_LIMITES_MEI, 2026), 40500);

  assert.equal(getMEILimitForYear(DEFAULT_LIMITES_MEI, 2027), 110000);
  assert.equal(getNanoLimitForYear(DEFAULT_LIMITES_MEI, 2027), 55000);

  assert.equal(getMEILimitForYear(DEFAULT_LIMITES_MEI, 2028), 140000);
  assert.equal(getNanoLimitForYear(DEFAULT_LIMITES_MEI, 2028), 70000);

  // Anos a partir de 2028 herdam o valor de 2028 caso não haja entrada explícita
  assert.equal(getMEILimitForYear(DEFAULT_LIMITES_MEI, 2030), 140000);
  assert.equal(getNanoLimitForYear(DEFAULT_LIMITES_MEI, 2030), 70000);
});

test('calculateAnnualSummary tracks nano vs MEI limits, status colors, and 3-month projection', () => {
  const settings: AppSettings = {
    ...DEFAULT_SETTINGS,
    referenceYear: 2027,
  };

  // 2027 Nano = R$ 55.000. Vamos lançar R$ 5.500/mês de Jan a Julho = R$ 38.500 (70% -> warning)
  const receipts: Receipt[] = [];
  for (let m = 1; m <= 7; m++) {
    receipts.push({
      id: `r-${m}`,
      amount: 5500,
      date: `2027-${String(m).padStart(2, '0')}-15`,
      paymentMethod: 'pix',
      client: 'Cliente Fixo',
      service: 'Faxina',
      createdAt: '2027-01-01T00:00:00Z',
    });
  }

  const refDate = new Date(2027, 6, 20); // Julho de 2027
  const nanoSummary = calculateAnnualSummary(receipts, settings, {isMEI: false}, refDate);

  assert.equal(nanoSummary.totalYear, 38500);
  assert.equal(nanoSummary.activeLimit, 55000);
  assert.equal(nanoSummary.remaining, 16500);
  assert.equal(Math.round(nanoSummary.percentage), 70);
  assert.equal(nanoSummary.status, 'warning');
  assert.equal(nanoSummary.recent3MonthAverage, 5500);
  // 38500 + 5500*3 = 55000 (outubro), + 5500*4 = 60500 > 55000 em novembro (index 10)
  assert.equal(nanoSummary.projectedExceedMonthIndex, 10);

  // Se já for MEI, acompanha R$ 110.000 (35% -> safe)
  const meiSummary = calculateAnnualSummary(receipts, settings, {isMEI: true}, refDate);
  assert.equal(meiSummary.activeLimit, 110000);
  assert.equal(meiSummary.status, 'safe');
  assert.equal(meiSummary.projectedExceedMonthIndex, null);
});

test('calculateAnnualSummary marks danger above 90% and detects already exceeded month', () => {
  const settings: AppSettings = {
    ...DEFAULT_SETTINGS,
    referenceYear: 2026,
  };
  const receipts: Receipt[] = [
    {
      id: '1',
      amount: 22000,
      date: '2026-01-10',
      paymentMethod: 'pix',
      client: 'A',
      service: 'Serviço',
      createdAt: '2026-01-10T00:00:00Z',
    },
    {
      id: '2',
      amount: 20000,
      date: '2026-02-10',
      paymentMethod: 'dinheiro',
      client: 'B',
      service: 'Serviço',
      createdAt: '2026-02-10T00:00:00Z',
    },
  ];

  const summary = calculateAnnualSummary(receipts, settings, {isMEI: false}, new Date(2026, 2, 1));
  assert.equal(summary.totalYear, 42000);
  assert.equal(summary.activeLimit, 40500);
  assert.equal(summary.exceededBy, 1500);
  assert.equal(summary.status, 'danger');
  assert.equal(summary.alreadyExceededMonthIndex, 1); // Fevereiro (index 1)
});

test('calculateTaxSimulator computes Nano, MEI DAS x 12, and CBS/IBS minus purchase credits', () => {
  const settings: AppSettings = {
    ...DEFAULT_SETTINGS,
    referenceYear: 2027,
    cbsIbsRatePercent: 25,
    meiDasMonthly: 80,
  };

  // Faturamento de R$ 60.000/ano, compras com nota de R$ 1.000/mês (R$ 12.000/ano)
  const sim = calculateTaxSimulator(60000, settings, 1000);
  assert.equal(sim.fitsNano, false); // > 55.000
  assert.equal(sim.fitsMEI, true); // <= 110.000
  assert.equal(sim.meiDasAnnual, 960);
  assert.equal(sim.cbsIbsGrossTaxAnnual, 15000); // 25% de 60.000
  assert.equal(sim.cbsIbsCreditsAnnual, 3000); // 25% de 12.000
  assert.equal(sim.cbsIbsNetTaxAnnual, 12000);
});

test('calculateAnnualSummary does not dilute 3-month pace when current month has 0 receipts yet', () => {
  const settings: AppSettings = {
    ...DEFAULT_SETTINGS,
    referenceYear: 2026,
  };
  const receipts: Receipt[] = [9, 10, 11].map((month) => ({
    id: `m-${month}`,
    amount: 4160,
    date: `2026-${String(month).padStart(2, '0')}-15`,
    paymentMethod: 'pix',
    client: 'Aluno',
    service: 'Aula',
    createdAt: '2026-01-01T00:00:00Z',
  }));

  // 1º de dezembro: dezembro ainda tem R$ 0, ritmo deve continuar R$ 4.160/mês
  const summary = calculateAnnualSummary(receipts, settings, {isMEI: false}, new Date(2026, 11, 1));
  assert.equal(summary.recent3MonthAverage, 4160);
});

test('calculateProRegimeSummary aplica regra de 25% do bruto para motorista/entregador no Nano (LC 214/2025)', () => {
  const settings: AppSettings = {
    ...DEFAULT_SETTINGS,
    referenceYear: 2026,
  };
  const receipts: Receipt[] = [
    {
      id: 'd1',
      amount: 80000,
      date: '2026-06-10',
      paymentMethod: 'pix',
      client: 'App',
      service: 'Corridas',
      createdAt: '2026-06-10T00:00:00Z',
    },
  ];

  const driverNano = calculateProRegimeSummary(
    receipts,
    settings,
    {isMEI: false, profession: 'motorista', customProfession: ''},
    'nano',
    new Date(2026, 5, 20)
  );
  assert.equal(driverNano.isTransport25Percent, true);
  assert.equal(driverNano.totalGrossYear, 80000);
  assert.equal(driverNano.totalPeriod, 20000); // 25% de 80.000
  assert.equal(driverNano.activeLimit, 40500);
  assert.equal(driverNano.status, 'safe');

  const regularNano = calculateProRegimeSummary(
    receipts,
    settings,
    {isMEI: false, profession: 'diarista', customProfession: ''},
    'nano',
    new Date(2026, 5, 20)
  );
  assert.equal(regularNano.isTransport25Percent, false);
  assert.equal(regularNano.totalPeriod, 80000);
  assert.equal(regularNano.status, 'danger');
});

test('calculateProRegimeSummary classifica Pessoa Física (Carnê-Leão) em isenta, redução e normal', () => {
  const settings: AppSettings = {
    ...DEFAULT_SETTINGS,
    referenceYear: 2026,
  };
  const refDate = new Date(2026, 11, 2); // Dezembro 2026

  const makeMonthReceipt = (amount: number): Receipt[] => [
    {
      id: 'pf1',
      amount,
      date: '2026-12-01',
      paymentMethod: 'pix',
      client: 'Cliente',
      service: 'Serviço',
      createdAt: '2026-12-01T00:00:00Z',
    },
  ];

  const isenta = calculateProRegimeSummary(
    makeMonthReceipt(4500),
    settings,
    {isMEI: false, profession: 'diarista', customProfession: ''},
    'pf',
    refDate
  );
  assert.equal(isenta.pfBand, 'isenta');
  assert.equal(isenta.pfBandLabel, 'Faixa isenta');
  assert.equal(isenta.remaining, 500);

  const reducao = calculateProRegimeSummary(
    makeMonthReceipt(6200),
    settings,
    {isMEI: false, profession: 'diarista', customProfession: ''},
    'pf',
    refDate
  );
  assert.equal(reducao.pfBand, 'reducao');
  assert.equal(reducao.pfBandLabel, 'Faixa de redução');

  const acima = calculateProRegimeSummary(
    makeMonthReceipt(8000),
    settings,
    {isMEI: false, profession: 'diarista', customProfession: ''},
    'pf',
    refDate
  );
  assert.equal(acima.pfBand, 'normal');
  assert.equal(acima.pfBandLabel, 'Acima da faixa');
  assert.equal(acima.status, 'danger');
});

test('getActiveRegimesForProfile, formatRegimesLabel e buildRelatoriosData funcionam corretamente', () => {
  assert.deepEqual(getActiveRegimesForProfile({isMEI: false}), ['nano']);
  assert.deepEqual(getActiveRegimesForProfile({isMEI: true}), ['mei']);
  assert.equal(formatRegimesLabel(['mei', 'pf']), 'MEI e Pessoa Física');

  const settings: AppSettings = {
    ...DEFAULT_SETTINGS,
    referenceYear: 2026,
  };
  const receipts: Receipt[] = [
    {
      id: 'r1',
      amount: 5000,
      date: '2026-11-10',
      paymentMethod: 'pix',
      client: 'A',
      service: 'Aula',
      createdAt: '2026-11-10T00:00:00Z',
    },
    {
      id: 'r2',
      amount: 3000,
      date: '2026-12-01',
      paymentMethod: 'pix',
      client: 'B',
      service: 'Aula',
      createdAt: '2026-12-01T00:00:00Z',
    },
  ];

  const rel = buildRelatoriosData(
    receipts,
    settings,
    {isMEI: true, profession: 'professor', customProfession: '', regimes: ['mei', 'pf']},
    'mei',
    0,
    11,
    new Date(2026, 11, 2)
  );
  assert.equal(rel.totalAccumulated, 8000);
  assert.equal(rel.activeLimit, 81000);
  assert.equal(rel.safeMonthlyAverage, 81000 / 12);
  assert.equal(rel.paceIsSafe, true);
  assert.equal(rel.paceStatusLabel, 'Ritmo seguro');
  assert.equal(rel.rows[11].competenciaLabel, 'Dezembro (em aberto)');
  assert.equal(rel.rows[11].isOpenMonth, true);
});
