import {
  DEFAULT_CBS_IBS_POR_ANO,
  DEFAULT_DAS_POR_ANO,
  DEFAULT_IRPF_MENSAL,
  PAYMENT_METHODS,
} from '../constants/professions';
import type {
  AnnualSummary,
  AppSettings,
  IrpfMensalThreshold,
  LimitStatus,
  PaymentMethod,
  Receipt,
  RegimeOption,
  TaxSimulationResult,
  UserProfile,
} from '../types';

export function getMEILimitForYear(limitesMEI: Record<string, number>, year: number): number {
  const exact = limitesMEI[String(year)];
  if (typeof exact === 'number' && exact > 0) {
    return exact;
  }

  const numericYears = Object.keys(limitesMEI)
    .map((y) => Number(y))
    .filter((y) => Number.isFinite(y) && limitesMEI[String(y)] > 0)
    .sort((a, b) => a - b);

  if (numericYears.length === 0) {
    return 81000;
  }

  // Para anos futuros (ex: 2029+), usa o limite mais recente vigente (a partir de 2028 = 140.000)
  const earlierOrEqual = numericYears.filter((y) => y <= year);
  if (earlierOrEqual.length > 0) {
    const chosen = earlierOrEqual[earlierOrEqual.length - 1];
    return limitesMEI[String(chosen)];
  }

  return limitesMEI[String(numericYears[0])];
}

export function getNanoLimitForYear(limitesMEI: Record<string, number>, year: number): number {
  return getMEILimitForYear(limitesMEI, year) / 2;
}

/**
 * Nano: a lei pede receita "inferior a" 50% do limite do MEI (LC 214/2025, art. 26, IV),
 * então chegar exatamente no valor já é passar. MEI: vale "até" o limite.
 */
export function isOverLimit(total: number, limit: number, isNano: boolean): boolean {
  return isNano ? total >= limit : total > limit;
}

/** Alíquota CBS+IBS (%) do ano: valor do usuário, se houver; senão, a tabela por ano. */
export function getCbsIbsRateForYear(
  settings: Pick<AppSettings, 'cbsIbsRatePercent'>,
  year: number
): number {
  const custom = settings.cbsIbsRatePercent;
  if (typeof custom === 'number' && Number.isFinite(custom) && custom >= 0) {
    return custom;
  }
  const exact = DEFAULT_CBS_IBS_POR_ANO[String(year)];
  if (typeof exact === 'number') return exact;
  const years = Object.keys(DEFAULT_CBS_IBS_POR_ANO)
    .map(Number)
    .sort((a, b) => a - b);
  const earlier = years.filter((y) => y <= year);
  const chosen = earlier.length > 0 ? earlier[earlier.length - 1] : years[0];
  return DEFAULT_CBS_IBS_POR_ANO[String(chosen)];
}

/** Boleto do MEI no ano: se a pessoa nunca digitou outro valor, vale a tabela por ano. */
export function getMeiDasForYear(settings: Pick<AppSettings, 'meiDasMonthly'>, year: number): number {
  if (!Object.values(DEFAULT_DAS_POR_ANO).includes(settings.meiDasMonthly)) {
    return Math.max(0, settings.meiDasMonthly);
  }
  const anos = Object.keys(DEFAULT_DAS_POR_ANO).map(Number).sort((a, b) => a - b);
  const ano = anos.filter((a) => a <= year).pop() ?? anos[0];
  return DEFAULT_DAS_POR_ANO[String(ano)];
}

const APP_PLATFORM_PATTERN =
  /(aplicativo|\bapps?\b|uber|\b99\b|99\s?(pop|food|moto)|ifood|indrive|in\s?drive|loggi|rappi|lalamove|keeta|cabify|lyft)/i;
const TRANSPORT_WORD_PATTERN = /(corrida|entrega|delivery|viagem|transporte|frete|moto\s?t[aá]xi)/i;

/**
 * Regra dos 25% (LC 214/2025, art. 26, § 10): só vale para transporte de passageiros
 * ou entrega de bens intermediados por plataforma digital. Corrida, viagem ou frete
 * particular contam pelo valor cheio.
 */
export function isAppTransportReceipt(
  receipt: Pick<Receipt, 'service' | 'client'>,
  profile: Pick<UserProfile, 'profession' | 'customProfession'>
): boolean {
  const text = `${receipt.service ?? ''} ${receipt.client ?? ''}`;
  if (!APP_PLATFORM_PATTERN.test(text)) return false;
  if (isTransportDriverOrCourier(profile)) return true;
  return TRANSPORT_WORD_PATTERN.test(text);
}

/** Quanto um recebimento conta para o limite do Nano. */
export function countedAmountForNano(
  receipt: Pick<Receipt, 'service' | 'client' | 'amount'>,
  profile: Pick<UserProfile, 'profession' | 'customProfession'>
): number {
  const amount = Number.isFinite(receipt.amount) && receipt.amount > 0 ? receipt.amount : 0;
  return isAppTransportReceipt(receipt, profile) ? amount * 0.25 : amount;
}

export function getLimitStatus(percentage: number): LimitStatus {
  if (percentage > 90) return 'danger';
  if (percentage >= 70) return 'warning';
  return 'safe';
}

export function parseReceiptMonthIndex(isoDate: string): number {
  const parts = isoDate.split('-');
  if (parts.length < 2) return -1;
  const m = Number(parts[1]) - 1;
  return m >= 0 && m <= 11 ? m : -1;
}

export function parseReceiptYear(isoDate: string): number {
  const parts = isoDate.split('-');
  const y = Number(parts[0]);
  return Number.isFinite(y) ? y : -1;
}

export function filterReceiptsByYear(receipts: Receipt[], year: number): Receipt[] {
  return receipts.filter((r) => parseReceiptYear(r.date) === year);
}

export function calculateRecent3MonthAverage(
  monthlyTotals: number[],
  referenceMonthIndex: number,
  latestReceiptMonthIndex: number
): number {
  const anchorMonth =
    latestReceiptMonthIndex >= 0
      ? monthlyTotals[referenceMonthIndex] > 0
        ? Math.max(referenceMonthIndex, latestReceiptMonthIndex)
        : latestReceiptMonthIndex
      : referenceMonthIndex;

  const clampedAnchor = Math.max(0, Math.min(11, anchorMonth));
  const startMonth = Math.max(0, clampedAnchor - 2);
  const windowValues: number[] = [];

  for (let m = startMonth; m <= clampedAnchor; m++) {
    windowValues.push(monthlyTotals[m]);
  }

  // Se houver meses com valor zero no começo antes do primeiro lançamento, usa os meses ativos da janela
  const nonZeroMonths = windowValues.filter((v) => v > 0);
  if (nonZeroMonths.length === 0) {
    return 0;
  }

  // Se todos os meses na janela tiverem histórico, divide pelo tamanho da janela (até 3);
  // se o usuário acabou de começar no mês atual e os anteriores estão zerados, usa os meses com lançamento na janela
  const firstActiveOverall = monthlyTotals.findIndex((v) => v > 0);
  const effectiveValues =
    firstActiveOverall > startMonth ? windowValues.slice(firstActiveOverall - startMonth) : windowValues;

  const sum = effectiveValues.reduce((acc, v) => acc + v, 0);
  return effectiveValues.length > 0 ? sum / effectiveValues.length : 0;
}

export function calculateAnnualSummary(
  receipts: Receipt[],
  settings: AppSettings,
  profile: Pick<UserProfile, 'isMEI'> &
    Partial<Pick<UserProfile, 'profession' | 'customProfession'>>,
  referenceDate: Date = new Date()
): AnnualSummary {
  const year = settings.referenceYear;
  const yearReceipts = filterReceiptsByYear(receipts, year);

  const meiLimit = getMEILimitForYear(settings.limitesMEI, year);
  const nanoLimit = meiLimit / 2;
  const activeLimit = profile.isMEI ? meiLimit : nanoLimit;
  const isNano = !profile.isMEI;
  const professionInfo = {
    profession: profile.profession ?? 'outra',
    customProfession: profile.customProfession ?? '',
  };

  const monthlyTotals = Array.from({length: 12}, () => 0);
  const monthlyCountedTotals = Array.from({length: 12}, () => 0);
  let appGrossYear = 0;
  const paymentTotals: Record<PaymentMethod, number> = {
    pix: 0,
    dinheiro: 0,
    cartao: 0,
    transferencia: 0,
  };

  let latestReceiptMonthIndex = -1;
  for (const r of yearReceipts) {
    const amount = Number.isFinite(r.amount) && r.amount > 0 ? r.amount : 0;
    const monthIdx = parseReceiptMonthIndex(r.date);
    if (monthIdx >= 0) {
      monthlyTotals[monthIdx] += amount;
      const isApp = isNano && isAppTransportReceipt(r, professionInfo);
      if (isApp) appGrossYear += amount;
      monthlyCountedTotals[monthIdx] += isApp ? amount * 0.25 : amount;
      if (monthIdx > latestReceiptMonthIndex) {
        latestReceiptMonthIndex = monthIdx;
      }
    }
    if (r.paymentMethod in paymentTotals) {
      paymentTotals[r.paymentMethod] += amount;
    }
  }

  const cumulativeByMonth: number[] = [];
  let running = 0;
  let alreadyExceededMonthIndex: number | null = null;
  for (let m = 0; m < 12; m++) {
    running += monthlyCountedTotals[m];
    cumulativeByMonth.push(running);
    if (alreadyExceededMonthIndex === null && isOverLimit(running, activeLimit, isNano)) {
      alreadyExceededMonthIndex = m;
    }
  }

  const countedYear = running;
  const totalYear = monthlyTotals.reduce((acc, v) => acc + v, 0);
  const overLimit = isOverLimit(countedYear, activeLimit, isNano);
  const remaining = Math.max(0, activeLimit - countedYear);
  const exceededBy = Math.max(0, countedYear - activeLimit);
  const percentage = activeLimit > 0 ? (countedYear / activeLimit) * 100 : 0;
  const status = overLimit ? 'danger' : getLimitStatus(percentage);

  const refYearCurrent = referenceDate.getFullYear();
  const currentMonthIndex =
    year === refYearCurrent ? referenceDate.getMonth() : year < refYearCurrent ? 11 : 0;

  const anchorMonth =
    latestReceiptMonthIndex >= 0
      ? year === refYearCurrent
        ? Math.min(currentMonthIndex, latestReceiptMonthIndex)
        : latestReceiptMonthIndex
      : currentMonthIndex;

  const recent3MonthAverage = calculateRecent3MonthAverage(
    monthlyCountedTotals,
    currentMonthIndex,
    latestReceiptMonthIndex
  );

  let projectedExceedMonthIndex: number | null = alreadyExceededMonthIndex;
  if (projectedExceedMonthIndex === null && recent3MonthAverage > 0) {
    const baseMonth = latestReceiptMonthIndex >= 0 ? Math.max(currentMonthIndex, latestReceiptMonthIndex) : currentMonthIndex;
    let simTotal = countedYear;
    for (let m = baseMonth + 1; m < 12; m++) {
      simTotal += recent3MonthAverage;
      if (isOverLimit(simTotal, activeLimit, isNano)) {
        projectedExceedMonthIndex = m;
        break;
      }
    }
  }

  // Quantos meses faltam até dezembro (incluindo o mês atual se estiver no meio dele, ou meses futuros após último mês fechado)
  const remainingMonthsCount =
    year === refYearCurrent
      ? Math.max(1, 12 - currentMonthIndex)
      : Math.max(1, 12 - Math.max(0, anchorMonth));

  const monthlyBudgetRemaining = remaining / remainingMonthsCount;

  const paymentBreakdown = PAYMENT_METHODS.map((pm) => {
    const total = paymentTotals[pm.id];
    return {
      method: pm.id,
      label: pm.label,
      total,
      percentage: totalYear > 0 ? (total / totalYear) * 100 : 0,
      color: pm.color,
    };
  });

  return {
    year,
    totalYear,
    meiLimit,
    nanoLimit,
    activeLimit,
    regimeLabel: profile.isMEI ? 'MEI' : 'Nanoempreendedor',
    remaining,
    exceededBy,
    isOverLimit: overLimit,
    percentage,
    status,
    countedYear,
    appGrossYear,
    monthlyTotals,
    monthlyCountedTotals,
    cumulativeByMonth,
    paymentBreakdown,
    recent3MonthAverage,
    projectedExceedMonthIndex,
    alreadyExceededMonthIndex,
    monthlyBudgetRemaining,
    remainingMonthsCount,
    receiptCount: yearReceipts.length,
    currentMonthIndex,
    currentMonthTotal: monthlyTotals[currentMonthIndex] ?? 0,
    currentMonthCount: yearReceipts.filter((r) => parseReceiptMonthIndex(r.date) === currentMonthIndex)
      .length,
  };
}

export function calculateTaxSimulator(
  annualRevenue: number,
  settings: AppSettings,
  monthlyCreditPurchases: number,
  /** Quanto da receita conta para o Nano (motorista/entregador de aplicativo: 25% do que vem de app). */
  nanoCountedRevenue?: number
): TaxSimulationResult {
  const safeRevenue = Math.max(0, Number.isFinite(annualRevenue) ? annualRevenue : 0);
  const safePurchases = Math.max(
    0,
    Number.isFinite(monthlyCreditPurchases) ? monthlyCreditPurchases : 0
  );

  const meiLimit = getMEILimitForYear(settings.limitesMEI, settings.referenceYear);
  const nanoLimit = meiLimit / 2;
  const nanoRevenue =
    typeof nanoCountedRevenue === 'number' && Number.isFinite(nanoCountedRevenue) && nanoCountedRevenue >= 0
      ? nanoCountedRevenue
      : safeRevenue;
  const fitsNano = !isOverLimit(nanoRevenue, nanoLimit, true);
  const fitsMEI = !isOverLimit(safeRevenue, meiLimit, false);

  const meiDasAnnual = getMeiDasForYear(settings, settings.referenceYear) * 12;
  const meiEffectivePercent = safeRevenue > 0 ? (meiDasAnnual / safeRevenue) * 100 : 0;

  const rate = Math.max(0, getCbsIbsRateForYear(settings, settings.referenceYear)) / 100;
  const cbsIbsGrossTaxAnnual = safeRevenue * rate;
  const cbsIbsCreditsAnnual = safePurchases * 12 * rate;
  const cbsIbsNetTaxAnnual = Math.max(0, cbsIbsGrossTaxAnnual - cbsIbsCreditsAnnual);
  const cbsIbsEffectivePercent = safeRevenue > 0 ? (cbsIbsNetTaxAnnual / safeRevenue) * 100 : 0;

  return {
    annualRevenue: safeRevenue,
    nanoCountedRevenue: nanoRevenue,
    nanoLimit,
    meiLimit,
    fitsNano,
    fitsMEI,
    nanoTaxAnnual: 0,
    meiDasAnnual,
    meiEffectivePercent,
    cbsIbsGrossTaxAnnual,
    cbsIbsCreditsAnnual,
    cbsIbsNetTaxAnnual,
    cbsIbsEffectivePercent,
  };
}

export type PfTaxBand = 'isenta' | 'reducao' | 'normal';

export interface ProRegimeSummary {
  regime: RegimeOption;
  year: number;
  currentMonthIndex: number;
  isTransport25Percent: boolean;
  periodLabel: string;
  totalGrossYear: number;
  totalPeriod: number;
  activeLimit: number;
  remaining: number;
  exceededBy: number;
  percentage: number;
  status: LimitStatus;
  monthlyTotals: number[];
  monthlyGrossTotals: number[];
  recent3MonthAverage: number;
  monthlyBudgetRemaining: number;
  projectedExceedMonthIndex: number | null;
  alreadyExceededMonthIndex: number | null;
  pfThresholds: IrpfMensalThreshold;
  pfBand: PfTaxBand;
  pfBandLabel: 'Faixa isenta' | 'Faixa de redução' | 'Acima da faixa';
  receiptCount: number;
  /** Recebido no mês atual (valor cheio) e quantos lançamentos. */
  currentMonthGross: number;
  currentMonthCount: number;
}

export type RelatorioRegimeFilter = 'todos' | 'mei' | 'nano' | 'pf';

export interface RelatorioCompetenciaRow {
  monthIndex: number;
  competenciaLabel: string;
  shortLabel: string;
  regimeLabel: string;
  receiptCount: number;
  statusLabel: 'Dentro do limite' | 'Acima da média';
  total: number;
  isOpenMonth: boolean;
}

export interface RelatoriosData {
  year: number;
  totalAccumulated: number;
  activeLimit: number;
  limitPercentage: number;
  totalPFYear: number;
  last6MonthAverage: number;
  receiptCount: number;
  safeMonthlyAverage: number;
  paceStatusLabel: 'Ritmo seguro' | 'Acima do ritmo';
  paceIsSafe: boolean;
  rows: RelatorioCompetenciaRow[];
}

const SHORT_MONTHS_PT = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
const FULL_MONTHS_PT = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

export function isTransportDriverOrCourier(
  profile: Pick<UserProfile, 'profession' | 'customProfession'>
): boolean {
  if (profile.profession === 'motorista') return true;
  if (profile.profession === 'outra' && profile.customProfession) {
    return /(motorista|entregador|entregadora|motoboy|uber|99|ifood)/i.test(profile.customProfession);
  }
  return false;
}

export function getActiveRegimesForProfile(
  profile: Pick<UserProfile, 'isMEI' | 'regimes'>
): RegimeOption[] {
  const order: RegimeOption[] = ['nano', 'mei', 'pf'];
  if (Array.isArray(profile.regimes) && profile.regimes.length > 0) {
    const valid = order.filter((r) => profile.regimes!.includes(r));
    if (valid.length > 0) return valid;
  }
  return profile.isMEI ? ['mei'] : ['nano'];
}

export function formatRegimesLabel(regimes: RegimeOption[]): string {
  const names: Record<RegimeOption, string> = {
    nano: 'Nanoempreendedor',
    mei: 'MEI',
    pf: 'Pessoa Física',
  };
  const labels = regimes.map((r) => names[r]);
  if (labels.length === 0) return 'Nanoempreendedor';
  if (labels.length === 1) return labels[0];
  if (labels.length === 2) return `${labels[0]} e ${labels[1]}`;
  return `${labels.slice(0, -1).join(', ')} e ${labels[labels.length - 1]}`;
}

export function getIrpfThresholdsForYear(
  irpfMensal: Record<string, IrpfMensalThreshold> | undefined,
  year: number
): IrpfMensalThreshold {
  const table = irpfMensal && Object.keys(irpfMensal).length > 0 ? irpfMensal : DEFAULT_IRPF_MENSAL;
  const exact = table[String(year)];
  if (exact && exact.isencaoAte > 0 && exact.reducaoAte >= exact.isencaoAte) {
    return exact;
  }
  const years = Object.keys(table)
    .map(Number)
    .filter((y) => Number.isFinite(y))
    .sort((a, b) => a - b);
  const earlier = years.filter((y) => y <= year);
  if (earlier.length > 0) {
    return table[String(earlier[earlier.length - 1])];
  }
  return table[String(years[0])] ?? {isencaoAte: 5000, reducaoAte: 7350};
}

export function calculateProRegimeSummary(
  receipts: Receipt[],
  settings: AppSettings,
  profile: Pick<UserProfile, 'isMEI' | 'profession' | 'customProfession'>,
  regime: RegimeOption,
  referenceDate: Date = new Date()
): ProRegimeSummary {
  const year = settings.referenceYear;
  const yearReceipts = filterReceiptsByYear(receipts, year);
  const pfThresholds = getIrpfThresholdsForYear(settings.irpfMensal, year);
  let isTransport25Percent = false;

  const monthlyGrossTotals = Array.from({length: 12}, () => 0);
  const monthlyTotals = Array.from({length: 12}, () => 0);

  let latestReceiptMonthIndex = -1;
  for (const r of yearReceipts) {
    const amount = Number.isFinite(r.amount) && r.amount > 0 ? r.amount : 0;
    const monthIdx = parseReceiptMonthIndex(r.date);
    if (monthIdx >= 0) {
      monthlyGrossTotals[monthIdx] += amount;
      const isApp = regime === 'nano' && isAppTransportReceipt(r, profile);
      if (isApp) isTransport25Percent = true;
      monthlyTotals[monthIdx] += isApp ? amount * 0.25 : amount;
      if (monthIdx > latestReceiptMonthIndex) {
        latestReceiptMonthIndex = monthIdx;
      }
    }
  }

  const totalGrossYear = monthlyGrossTotals.reduce((acc, v) => acc + v, 0);
  const refYearCurrent = referenceDate.getFullYear();
  const currentMonthIndex =
    year === refYearCurrent ? referenceDate.getMonth() : year < refYearCurrent ? 11 : 0;
  const currentMonthGross = monthlyGrossTotals[currentMonthIndex] ?? 0;
  const currentMonthCount = yearReceipts.filter(
    (r) => parseReceiptMonthIndex(r.date) === currentMonthIndex
  ).length;

  if (regime === 'pf') {
    const monthAmount = monthlyGrossTotals[currentMonthIndex] ?? 0;
    const activeLimit = pfThresholds.isencaoAte;
    const percentage = activeLimit > 0 ? (monthAmount / activeLimit) * 100 : 0;
    const remaining = Math.max(0, activeLimit - monthAmount);
    const exceededBy = Math.max(0, monthAmount - activeLimit);

    let pfBand: PfTaxBand = 'isenta';
    let pfBandLabel: ProRegimeSummary['pfBandLabel'] = 'Faixa isenta';
    let status: LimitStatus = 'safe';

    if (monthAmount > pfThresholds.reducaoAte) {
      pfBand = 'normal';
      pfBandLabel = 'Acima da faixa';
      status = 'danger';
    } else if (monthAmount > pfThresholds.isencaoAte) {
      pfBand = 'reducao';
      pfBandLabel = 'Faixa de redução';
      status = 'warning';
    } else if (percentage >= 70) {
      status = 'warning';
    }

    const recent3MonthAverage = calculateRecent3MonthAverage(
      monthlyGrossTotals,
      currentMonthIndex,
      latestReceiptMonthIndex
    );

    return {
      regime,
      year,
      currentMonthIndex,
      isTransport25Percent: false,
      periodLabel: `${FULL_MONTHS_PT[currentMonthIndex]} de ${year}`,
      totalGrossYear,
      totalPeriod: monthAmount,
      activeLimit,
      remaining,
      exceededBy,
      percentage,
      status,
      monthlyTotals: monthlyGrossTotals,
      monthlyGrossTotals,
      recent3MonthAverage,
      monthlyBudgetRemaining: remaining,
      projectedExceedMonthIndex: null,
      alreadyExceededMonthIndex: monthAmount > activeLimit ? currentMonthIndex : null,
      pfThresholds,
      pfBand,
      pfBandLabel,
      receiptCount: currentMonthCount,
      currentMonthGross,
      currentMonthCount,
    };
  }

  const meiLimit = getMEILimitForYear(settings.limitesMEI, year);
  const activeLimit = regime === 'mei' ? meiLimit : meiLimit / 2;
  const isNanoRegime = regime === 'nano';

  let running = 0;
  let alreadyExceededMonthIndex: number | null = null;
  for (let m = 0; m < 12; m++) {
    running += monthlyTotals[m];
    if (alreadyExceededMonthIndex === null && isOverLimit(running, activeLimit, isNanoRegime)) {
      alreadyExceededMonthIndex = m;
    }
  }

  const totalPeriod = running;
  const remaining = Math.max(0, activeLimit - totalPeriod);
  const exceededBy = Math.max(0, totalPeriod - activeLimit);
  const percentage = activeLimit > 0 ? (totalPeriod / activeLimit) * 100 : 0;
  const status = isOverLimit(totalPeriod, activeLimit, isNanoRegime)
    ? 'danger'
    : getLimitStatus(percentage);

  const recent3MonthAverage = calculateRecent3MonthAverage(
    monthlyTotals,
    currentMonthIndex,
    latestReceiptMonthIndex
  );

  let projectedExceedMonthIndex: number | null = alreadyExceededMonthIndex;
  if (projectedExceedMonthIndex === null && recent3MonthAverage > 0) {
    const baseMonth =
      latestReceiptMonthIndex >= 0
        ? Math.max(currentMonthIndex, latestReceiptMonthIndex)
        : currentMonthIndex;
    let simTotal = totalPeriod;
    for (let m = baseMonth + 1; m < 12; m++) {
      simTotal += recent3MonthAverage;
      if (isOverLimit(simTotal, activeLimit, isNanoRegime)) {
        projectedExceedMonthIndex = m;
        break;
      }
    }
  }

  const anchorMonth =
    latestReceiptMonthIndex >= 0
      ? year === refYearCurrent
        ? Math.min(currentMonthIndex, latestReceiptMonthIndex)
        : latestReceiptMonthIndex
      : currentMonthIndex;
  const remainingMonthsCount =
    year === refYearCurrent
      ? Math.max(1, 12 - currentMonthIndex)
      : Math.max(1, 12 - Math.max(0, anchorMonth));
  const monthlyBudgetRemaining = remaining / remainingMonthsCount;

  return {
    regime,
    year,
    currentMonthIndex,
    isTransport25Percent,
    periodLabel: String(year),
    totalGrossYear,
    totalPeriod,
    activeLimit,
    remaining,
    exceededBy,
    percentage,
    status,
    monthlyTotals,
    monthlyGrossTotals,
    recent3MonthAverage,
    monthlyBudgetRemaining,
    projectedExceedMonthIndex,
    alreadyExceededMonthIndex,
    pfThresholds,
    pfBand: 'isenta',
    pfBandLabel: 'Faixa isenta',
    receiptCount: yearReceipts.length,
    currentMonthGross,
    currentMonthCount,
  };
}

export function buildRelatoriosData(
  receipts: Receipt[],
  settings: AppSettings,
  profile: Pick<UserProfile, 'isMEI' | 'profession' | 'customProfession' | 'regimes'>,
  filterRegime: RelatorioRegimeFilter,
  startMonthIdx: number,
  endMonthIdx: number,
  referenceDate: Date = new Date()
): RelatoriosData {
  const year = settings.referenceYear;
  const yearReceipts = filterReceiptsByYear(receipts, year);
  const activeRegimes = getActiveRegimesForProfile(profile);
  const meiLimit = getMEILimitForYear(settings.limitesMEI, year);
  const nanoLimit = meiLimit / 2;
  const pfThresholds = getIrpfThresholdsForYear(settings.irpfMensal, year);

  const primaryLimit =
    filterRegime === 'nano'
      ? nanoLimit
      : filterRegime === 'mei'
        ? meiLimit
        : filterRegime === 'pf'
          ? pfThresholds.isencaoAte * 12
          : activeRegimes.includes('mei')
            ? meiLimit
            : activeRegimes.includes('nano')
              ? nanoLimit
              : pfThresholds.isencaoAte * 12;

  const applies25Rule =
    filterRegime === 'nano' ||
    (filterRegime === 'todos' && !activeRegimes.includes('mei') && activeRegimes.includes('nano'));

  const monthlyTotals = Array.from({length: 12}, () => 0);
  const monthlyCounts = Array.from({length: 12}, () => 0);

  for (const r of yearReceipts) {
    const mIdx = parseReceiptMonthIndex(r.date);
    if (mIdx < 0) continue;
    const amount = Number.isFinite(r.amount) && r.amount > 0 ? r.amount : 0;
    monthlyTotals[mIdx] += applies25Rule ? countedAmountForNano(r, profile) : amount;
    monthlyCounts[mIdx] += 1;
  }

  const safeStart = Math.max(0, Math.min(11, startMonthIdx));
  const safeEnd = Math.max(safeStart, Math.min(11, endMonthIdx));

  const safeMonthlyAverage = primaryLimit / 12;
  const refYearCurrent = referenceDate.getFullYear();
  const currentMonthIdx = year === refYearCurrent ? referenceDate.getMonth() : -1;

  const regimeLabelText =
    filterRegime === 'pf'
      ? 'Pessoa Física (Carnê-Leão)'
      : filterRegime === 'mei'
        ? 'MEI'
        : filterRegime === 'nano'
          ? 'Nanoempreendedor'
          : formatRegimesLabel(activeRegimes);

  const rows: RelatorioCompetenciaRow[] = [];
  let totalAccumulated = 0;
  let totalReceiptsFiltered = 0;

  for (let m = safeStart; m <= safeEnd; m++) {
    const val = monthlyTotals[m];
    const count = monthlyCounts[m];
    totalAccumulated += val;
    totalReceiptsFiltered += count;

    const isOpenMonth = m === currentMonthIdx;
    const statusLabel: RelatorioCompetenciaRow['statusLabel'] =
      filterRegime === 'pf'
        ? val > pfThresholds.isencaoAte
          ? 'Acima da média'
          : 'Dentro do limite'
        : val > safeMonthlyAverage
          ? 'Acima da média'
          : 'Dentro do limite';

    rows.push({
      monthIndex: m,
      competenciaLabel: isOpenMonth ? `${FULL_MONTHS_PT[m]} (em aberto)` : FULL_MONTHS_PT[m],
      shortLabel: SHORT_MONTHS_PT[m],
      regimeLabel: regimeLabelText,
      receiptCount: count,
      statusLabel,
      total: val,
      isOpenMonth,
    });
  }

  const totalPFYear = activeRegimes.includes('pf') || filterRegime === 'pf'
    ? monthlyTotals.slice(safeStart, safeEnd + 1).reduce((acc, v) => acc + v, 0)
    : 0;

  // Média mensal dos últimos 6 meses dentro do ano (ancorada no mês atual ou último mês ativo)
  const lastActive = monthlyTotals.reduce((last, v, idx) => (v > 0 ? idx : last), -1);
  const anchor =
    currentMonthIdx >= 0
      ? Math.max(currentMonthIdx, lastActive)
      : lastActive >= 0
        ? lastActive
        : safeEnd;
  const start6 = Math.max(0, anchor - 5);
  const slice6 = monthlyTotals.slice(start6, anchor + 1);
  const last6MonthAverage =
    slice6.length > 0 ? slice6.reduce((acc, v) => acc + v, 0) / slice6.length : 0;

  const limitPercentage = primaryLimit > 0 ? (totalAccumulated / primaryLimit) * 100 : 0;
  const activeMonthsCount = Math.max(1, rows.filter((r) => r.total > 0).length);
  const averageAcrossPeriod = totalAccumulated / activeMonthsCount;
  const paceIsSafe = averageAcrossPeriod <= safeMonthlyAverage;

  return {
    year,
    totalAccumulated,
    activeLimit: primaryLimit,
    limitPercentage,
    totalPFYear,
    last6MonthAverage,
    receiptCount: totalReceiptsFiltered,
    safeMonthlyAverage,
    paceStatusLabel: paceIsSafe ? 'Ritmo seguro' : 'Acima do ritmo',
    paceIsSafe,
    rows,
  };
}

