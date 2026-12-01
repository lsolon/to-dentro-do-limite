import {PAYMENT_METHODS} from '../constants/professions';
import type {
  AnnualSummary,
  AppSettings,
  LimitStatus,
  PaymentMethod,
  Receipt,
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
  profile: Pick<UserProfile, 'isMEI'>,
  referenceDate: Date = new Date()
): AnnualSummary {
  const year = settings.referenceYear;
  const yearReceipts = filterReceiptsByYear(receipts, year);

  const meiLimit = getMEILimitForYear(settings.limitesMEI, year);
  const nanoLimit = meiLimit / 2;
  const activeLimit = profile.isMEI ? meiLimit : nanoLimit;

  const monthlyTotals = Array.from({length: 12}, () => 0);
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
    running += monthlyTotals[m];
    cumulativeByMonth.push(running);
    if (alreadyExceededMonthIndex === null && running > activeLimit) {
      alreadyExceededMonthIndex = m;
    }
  }

  const totalYear = running;
  const remaining = Math.max(0, activeLimit - totalYear);
  const exceededBy = Math.max(0, totalYear - activeLimit);
  const percentage = activeLimit > 0 ? (totalYear / activeLimit) * 100 : 0;
  const status = getLimitStatus(percentage);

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
    monthlyTotals,
    currentMonthIndex,
    latestReceiptMonthIndex
  );

  let projectedExceedMonthIndex: number | null = alreadyExceededMonthIndex;
  if (projectedExceedMonthIndex === null && recent3MonthAverage > 0) {
    const baseMonth = latestReceiptMonthIndex >= 0 ? Math.max(currentMonthIndex, latestReceiptMonthIndex) : currentMonthIndex;
    let simTotal = totalYear;
    for (let m = baseMonth + 1; m < 12; m++) {
      simTotal += recent3MonthAverage;
      if (simTotal > activeLimit) {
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
    percentage,
    status,
    monthlyTotals,
    cumulativeByMonth,
    paymentBreakdown,
    recent3MonthAverage,
    projectedExceedMonthIndex,
    alreadyExceededMonthIndex,
    monthlyBudgetRemaining,
    remainingMonthsCount,
    receiptCount: yearReceipts.length,
  };
}

export function calculateTaxSimulator(
  annualRevenue: number,
  settings: AppSettings,
  monthlyCreditPurchases: number
): TaxSimulationResult {
  const safeRevenue = Math.max(0, Number.isFinite(annualRevenue) ? annualRevenue : 0);
  const safePurchases = Math.max(
    0,
    Number.isFinite(monthlyCreditPurchases) ? monthlyCreditPurchases : 0
  );

  const meiLimit = getMEILimitForYear(settings.limitesMEI, settings.referenceYear);
  const nanoLimit = meiLimit / 2;
  const fitsNano = safeRevenue <= nanoLimit;
  const fitsMEI = safeRevenue <= meiLimit;

  const meiDasAnnual = Math.max(0, settings.meiDasMonthly) * 12;
  const meiEffectivePercent = safeRevenue > 0 ? (meiDasAnnual / safeRevenue) * 100 : 0;

  const rate = Math.max(0, settings.cbsIbsRatePercent) / 100;
  const cbsIbsGrossTaxAnnual = safeRevenue * rate;
  const cbsIbsCreditsAnnual = safePurchases * 12 * rate;
  const cbsIbsNetTaxAnnual = Math.max(0, cbsIbsGrossTaxAnnual - cbsIbsCreditsAnnual);
  const cbsIbsEffectivePercent = safeRevenue > 0 ? (cbsIbsNetTaxAnnual / safeRevenue) * 100 : 0;

  return {
    annualRevenue: safeRevenue,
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
