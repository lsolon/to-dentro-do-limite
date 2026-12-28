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

export type PlanTier = 'gratis' | 'pro';

export interface PlanoInfo {
  plano: PlanTier;
  valido_ate: string | null;
  dias_restantes: number | null;
}

export type RegimeOption = 'nano' | 'mei' | 'pf';

export interface IrpfMensalThreshold {
  isencaoAte: number;
  reducaoAte: number;
}

export interface UserProfile {
  name: string;
  profession: ProfessionId;
  customProfession: string;
  isMEI: boolean;
  regimes?: RegimeOption[];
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
  irpfMensal?: Record<string, IrpfMensalThreshold>;
  /** Alíquota CBS+IBS escolhida pelo usuário. Sem valor, vale a tabela por ano (DEFAULT_CBS_IBS_POR_ANO). */
  cbsIbsRatePercent?: number;
  meiDasMonthly: number;
  monthlyCreditPurchasesDefault: number;
  notificationsEnabled: boolean;
  monthlyReminderEnabled: boolean;
  notifiedThresholds: Record<string, number[]>;
  lastReminderMonthKey?: string;
  /** Último ano em que o app foi aberto; usado para a virada automática do ano. */
  lastYearSeen?: number;
  /** Link de anúncio por onde a pessoa chegou (utils/origem.ts). */
  origem?: string;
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
  /** Nano exige receita "inferior a" 50% do MEI: chegar exatamente no limite já é passar. */
  isOverLimit: boolean;
  percentage: number;
  status: LimitStatus;
  /** Quanto conta para o limite (corridas/entregas por aplicativo contam 25% no Nano). */
  countedYear: number;
  /** Total recebido de corridas/entregas por aplicativo (valor cheio). */
  appGrossYear: number;
  /** Recebido por mês (valor cheio). */
  monthlyTotals: number[];
  /** Por mês, o que conta para o limite. */
  monthlyCountedTotals: number[];
  /** Soma acumulada do que conta para o limite. */
  cumulativeByMonth: number[];
  paymentBreakdown: PaymentBreakdownItem[];
  recent3MonthAverage: number;
  projectedExceedMonthIndex: number | null;
  alreadyExceededMonthIndex: number | null;
  monthlyBudgetRemaining: number;
  remainingMonthsCount: number;
  receiptCount: number;
  /** Mês mostrado como "este mês" (mês atual; dezembro para ano passado; janeiro para ano futuro). */
  currentMonthIndex: number;
  /** Recebido no mês atual (valor cheio). */
  currentMonthTotal: number;
  /** Quantidade de lançamentos no mês atual. */
  currentMonthCount: number;
}

export interface TaxSimulationResult {
  annualRevenue: number;
  /** Receita que conta para o limite do Nano. */
  nanoCountedRevenue: number;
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

export type AppTab =
  | 'inicio'
  | 'relatorios'
  | 'extrato'
  | 'compras'
  | 'simulador'
  | 'aprenda'
  | 'config'
  | 'admin';

export type DemoProfileKey = 'diarista' | 'manicure' | 'professor';

export interface AdminUserRow {
  user_id: string;
  email: string;
  cadastrado_em: string;
  email_confirmado: boolean;
  primeiro_acesso: string | null;
  ultimo_acesso: string | null;
  total_acessos: number;
  dias_ativos: number;
  acessos_30d: number;
  usos_ia_30d: number;
  plano?: PlanTier;
  pro_ate?: string | null;
}

export interface AdminDailyAccessRow {
  dia: string;
  usuarios_ativos: number;
  acessos: number;
  novos_usuarios: number;
}


