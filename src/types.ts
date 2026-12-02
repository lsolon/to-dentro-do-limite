export type PaymentMethod = 'pix' | 'dinheiro' | 'cartao' | 'transferencia';

export type ProfessionId =
  | 'diarista'
  | 'manicure'
  | 'cabeleireira'
  | 'professor'
  | 'costureira'
  | 'personal'
  | 'motorista'
  | 'outra';

export interface ProfessionMeta {
  id: ProfessionId;
  label: string;
  emoji: string;
  defaultServices: string[];
}

export interface UserProfile {
  name: string;
  profession: ProfessionId;
  customProfession: string;
  isMEI: boolean;
  onboardingCompleted: boolean;
}

export interface Receipt {
  id: string;
  amount: number;
  date: string; // YYYY-MM-DD
  paymentMethod: PaymentMethod;
  client: string;
  service: string;
  isExample?: boolean;
  createdAt: string;
}

export interface AppSettings {
  referenceYear: number;
  limitesMEI: Record<string, number>;
  cbsIbsRatePercent: number;
  meiDasMonthly: number;
  monthlyCreditPurchasesDefault: number;
  notificationsEnabled: boolean;
  monthlyReminderEnabled: boolean;
  notifiedThresholds: Record<string, number[]>;
  lastReminderMonthKey?: string;
}

export type PurchaseCategory = 'material' | 'produtos' | 'transporte' | 'equipamento' | 'outro';

export interface InvoiceDecodedInfo {
  cUF: string;
  uf: string;
  aamm: string; // AAMM
  cnpjRaw: string; // 14 digits
  cnpjFormatado: string;
  modelo: string; // '65' | '55' | etc.
  modeloLabel: string; // 'NFC-e' | 'NF-e' | ...
  serie: string;
  numero: string;
}

export interface PurchaseInvoice {
  id: string;
  chave: string; // 44 digits
  qrUrl: string;
  decoded: InvoiceDecodedInfo;
  amount: number;
  date: string; // YYYY-MM-DD
  category: PurchaseCategory;
  inMyCpfCnpj: boolean;
  photoDataUrl?: string;
  photoPath?: string;
  photoSignedUrl?: string;
  isExample?: boolean;
  createdAt: string;
}

export interface AppData {
  profile: UserProfile;
  receipts: Receipt[];
  invoices: PurchaseInvoice[];
  supplierAliases: Record<string, string>;
  settings: AppSettings;
}

export type LimitStatus = 'safe' | 'warning' | 'danger';

export interface PaymentBreakdownItem {
  method: PaymentMethod;
  label: string;
  total: number;
  percentage: number;
  color: string;
}

export interface AnnualSummary {
  year: number;
  totalYear: number;
  meiLimit: number;
  nanoLimit: number;
  activeLimit: number;
  regimeLabel: 'MEI' | 'Nanoempreendedor';
  remaining: number;
  exceededBy: number;
  percentage: number;
  status: LimitStatus;
  monthlyTotals: number[];
  cumulativeByMonth: number[];
  paymentBreakdown: PaymentBreakdownItem[];
  recent3MonthAverage: number;
  projectedExceedMonthIndex: number | null;
  alreadyExceededMonthIndex: number | null;
  monthlyBudgetRemaining: number;
  remainingMonthsCount: number;
  receiptCount: number;
}

export interface TaxSimulationResult {
  annualRevenue: number;
  nanoLimit: number;
  meiLimit: number;
  fitsNano: boolean;
  fitsMEI: boolean;
  nanoTaxAnnual: number;
  meiDasAnnual: number;
  meiEffectivePercent: number;
  cbsIbsGrossTaxAnnual: number;
  cbsIbsCreditsAnnual: number;
  cbsIbsNetTaxAnnual: number;
  cbsIbsEffectivePercent: number;
}

export type AppTab = 'inicio' | 'extrato' | 'compras' | 'simulador' | 'aprenda' | 'config';

export type DemoProfileKey = 'diarista' | 'manicure' | 'professor';
