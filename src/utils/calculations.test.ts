import test from 'node:test';
import assert from 'node:assert/strict';
import {DEFAULT_LIMITES_MEI, DEFAULT_SETTINGS} from '../constants/professions';
import type {AppSettings, Receipt} from '../types';
import {sanitizeAppData} from '../services/storage';
import {
  buildRelatoriosData,
  calculateAnnualSummary,
  calculateProRegimeSummary,
  calculateTaxSimulator,
  formatRegimesLabel,
  getActiveRegimesForProfile,
  getCbsIbsRateForYear,
  isAppTransportReceipt,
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
  // 38500 + 5500*3 = 55000 em outubro (index 9): no Nano, chegar no limite já é passar
  assert.equal(nanoSummary.projectedExceedMonthIndex, 9);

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

test('calculateProRegimeSummary aplica 25% só ao que veio de aplicativo (LC 214/2025, art. 26, § 10)', () => {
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
      client: 'Uber',
      service: 'Corrida por aplicativo',
      createdAt: '2026-06-10T00:00:00Z',
    },
    {
      id: 'd2',
      amount: 10000,
      date: '2026-06-12',
      paymentMethod: 'dinheiro',
      client: 'Seu Zé',
      service: 'Corrida particular',
      createdAt: '2026-06-12T00:00:00Z',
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
  assert.equal(driverNano.totalGrossYear, 90000);
  assert.equal(driverNano.totalPeriod, 30000); // 25% de 80.000 + 10.000 cheio
  assert.equal(driverNano.activeLimit, 40500);
  assert.equal(driverNano.status, 'warning'); // 74% do limite

  // No MEI não existe a regra dos 25%
  const driverMei = calculateProRegimeSummary(
    receipts,
    settings,
    {isMEI: true, profession: 'motorista', customProfession: ''},
    'mei',
    new Date(2026, 5, 20)
  );
  assert.equal(driverMei.totalPeriod, 90000);
  assert.equal(driverMei.isTransport25Percent, false);
});

test('isAppTransportReceipt: corrida/entrega por aplicativo sim; particular e outras profissões não', () => {
  const motorista = {profession: 'motorista' as const, customProfession: ''};
  const diarista = {profession: 'diarista' as const, customProfession: ''};
  assert.equal(isAppTransportReceipt({service: 'Corrida por aplicativo', client: ''}, motorista), true);
  assert.equal(isAppTransportReceipt({service: 'Corrida', client: '99'}, motorista), true);
  assert.equal(isAppTransportReceipt({service: 'Entrega', client: 'iFood'}, motorista), true);
  assert.equal(isAppTransportReceipt({service: 'Corrida particular', client: 'Dona Ana'}, motorista), false);
  assert.equal(isAppTransportReceipt({service: 'Frete particular', client: ''}, motorista), false);
  // Faxina marcada por aplicativo não é transporte: conta cheio
  assert.equal(isAppTransportReceipt({service: 'Faxina pelo aplicativo', client: ''}, diarista), false);
  // Mas quem faz entrega por app de vez em quando também tem a regra
  assert.equal(isAppTransportReceipt({service: 'Entrega por aplicativo', client: ''}, diarista), true);
});

test('calculateAnnualSummary do grátis também aplica 25% nas corridas por aplicativo', () => {
  const settings: AppSettings = {...DEFAULT_SETTINGS, referenceYear: 2026};
  const receipts: Receipt[] = [
    {
      id: 'a1',
      amount: 60000,
      date: '2026-03-10',
      paymentMethod: 'pix',
      client: 'Uber',
      service: 'Corrida por aplicativo',
      createdAt: '2026-03-10T00:00:00Z',
    },
    {
      id: 'a2',
      amount: 5000,
      date: '2026-03-12',
      paymentMethod: 'dinheiro',
      client: '',
      service: 'Corrida particular',
      createdAt: '2026-03-12T00:00:00Z',
    },
  ];
  const summary = calculateAnnualSummary(
    receipts,
    settings,
    {isMEI: false, profession: 'motorista', customProfession: ''},
    new Date(2026, 3, 1)
  );
  assert.equal(summary.totalYear, 65000); // recebido de verdade
  assert.equal(summary.appGrossYear, 60000);
  assert.equal(summary.countedYear, 20000); // 15.000 + 5.000
  assert.equal(summary.remaining, 20500);
  assert.equal(summary.isOverLimit, false);
});

test('Nano: chegar exatamente no limite já é passar ("inferior a"); MEI vale "até"', () => {
  const settings: AppSettings = {...DEFAULT_SETTINGS, referenceYear: 2026};
  const receipts: Receipt[] = [
    {
      id: 'x1',
      amount: 40500,
      date: '2026-05-10',
      paymentMethod: 'pix',
      client: '',
      service: 'Faxina',
      createdAt: '2026-05-10T00:00:00Z',
    },
  ];
  const nano = calculateAnnualSummary(receipts, settings, {isMEI: false}, new Date(2026, 5, 1));
  assert.equal(nano.isOverLimit, true);
  assert.equal(nano.status, 'danger');
  assert.equal(nano.alreadyExceededMonthIndex, 4);

  assert.equal(calculateTaxSimulator(40500, settings, 0).fitsNano, false);
  assert.equal(calculateTaxSimulator(40499.99, settings, 0).fitsNano, true);
  assert.equal(calculateTaxSimulator(81000, settings, 0).fitsMEI, true);

  // Motorista de app: R$ 120 mil recebidos, mas só R$ 30 mil contam para o Nano;
  // para o MEI e para a CBS/IBS vale o total recebido.
  const driver = calculateTaxSimulator(120000, settings, 0, 30000);
  assert.equal(driver.fitsNano, true);
  assert.equal(driver.fitsMEI, false);
  assert.equal(driver.nanoCountedRevenue, 30000);
});

test('getCbsIbsRateForYear usa a tabela por ano e respeita valor escolhido pelo usuário', () => {
  assert.equal(getCbsIbsRateForYear({}, 2026), 1);
  // 2027: CBS padrão de 10,4% + IBS de 0,1% (referência de 10,5% fixada pelo Senado, Res. 61/2026)
  assert.equal(getCbsIbsRateForYear({}, 2027), 10.5);
  assert.equal(getCbsIbsRateForYear({}, 2028), 10.5); // estimativa: o Senado ainda não fixou 2028
  assert.equal(getCbsIbsRateForYear({}, 2030), 10.5); // repete o último ano conhecido
  assert.equal(getCbsIbsRateForYear({cbsIbsRatePercent: 20}, 2027), 20);
});

test('sanitizeAppData troca os padrões antigos (DAS 75,90 e CBS/IBS 26,5%)', () => {
  const data = sanitizeAppData({
    settings: {...DEFAULT_SETTINGS, meiDasMonthly: 75.9, cbsIbsRatePercent: 26.5},
  });
  assert.equal(data.settings.meiDasMonthly, 86.05);
  assert.equal(data.settings.cbsIbsRatePercent, undefined);

  const custom = sanitizeAppData({
    settings: {...DEFAULT_SETTINGS, meiDasMonthly: 90, cbsIbsRatePercent: 15},
  });
  assert.equal(custom.settings.meiDasMonthly, 90);
  assert.equal(custom.settings.cbsIbsRatePercent, 15);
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

test('total do mês atual aparece no resumo do grátis e do Pro', () => {
  const settings: AppSettings = {...DEFAULT_SETTINGS, referenceYear: 2026};
  const mk = (id: string, amount: number, date: string): Receipt => ({
    id,
    amount,
    date,
    paymentMethod: 'pix',
    client: '',
    service: 'Faxina',
    createdAt: `${date}T00:00:00Z`,
  });
  const receipts = [mk('1', 200, '2026-12-01'), mk('2', 150, '2026-12-02'), mk('3', 900, '2026-11-20')];
  const today = new Date(2026, 11, 2);

  const free = calculateAnnualSummary(receipts, settings, {isMEI: false}, today);
  assert.equal(free.currentMonthIndex, 11);
  assert.equal(free.currentMonthTotal, 350);
  assert.equal(free.currentMonthCount, 2);

  const pro = calculateProRegimeSummary(
    receipts,
    settings,
    {isMEI: false, profession: 'diarista', customProfession: ''},
    'nano',
    today
  );
  assert.equal(pro.currentMonthGross, 350);
  assert.equal(pro.currentMonthCount, 2);
});
