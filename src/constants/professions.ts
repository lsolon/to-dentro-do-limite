import type {
  AppSettings,
  IrpfMensalThreshold,
  PaymentMethod,
  ProfessionId,
  ProfessionMeta,
  PurchaseCategory,
} from '../types';

export const PROFESSIONS: ProfessionMeta[] = [
  {
    id: 'diarista',
    label: 'Diarista',
    emoji: '🧹',
    defaultServices: ['Faxina', 'Passadoria', 'Limpeza pesada', 'Diária'],
  },
  {
    id: 'manicure',
    label: 'Manicure',
    emoji: '💅',
    defaultServices: ['Pé e mão', 'Alongamento em gel', 'Esmaltação', 'Spa dos pés'],
  },
  {
    id: 'cabeleireira',
    label: 'Cabeleireira',
    emoji: '💇‍♀️',
    defaultServices: ['Corte', 'Escova', 'Coloração', 'Hidratação'],
  },
  {
    id: 'professor',
    label: 'Professor(a) particular',
    emoji: '📚',
    defaultServices: ['Aula particular', 'Reforço escolar', 'Aula de idioma', 'Preparatório'],
  },
  {
    id: 'costureira',
    label: 'Costureira',
    emoji: '🧵',
    defaultServices: ['Bainha e ajuste', 'Troca de zíper', 'Peça sob medida', 'Conserto'],
  },
  {
    id: 'personal',
    label: 'Personal trainer',
    emoji: '🏋️',
    defaultServices: ['Treino avulso', 'Pacote mensal', 'Avaliação física', 'Consultoria'],
  },
  {
    id: 'motorista',
    label: 'Motorista',
    emoji: '🚗',
    // Os dois primeiros contam só 25% no limite do Nano (LC 214/2025, art. 26, § 10)
    defaultServices: [
      'Corrida por aplicativo',
      'Entrega por aplicativo',
      'Corrida particular',
      'Frete particular',
    ],
  },
  {
    id: 'outra',
    label: 'Outra profissão',
    emoji: '✨',
    defaultServices: ['Serviço avulso', 'Atendimento', 'Encomenda', 'Consultoria'],
  },
];

export const PROFESSION_MATERIAL_ICONS: Record<ProfessionId, string> = {
  diarista: 'cleaning_services',
  manicure: 'spa',
  cabeleireira: 'content_cut',
  professor: 'menu_book',
  costureira: 'checkroom',
  personal: 'fitness_center',
  motorista: 'directions_car',
  outra: 'work',
};

export function getProfessionMeta(id: ProfessionId): ProfessionMeta {
  return PROFESSIONS.find((p) => p.id === id) ?? PROFESSIONS[PROFESSIONS.length - 1];
}

export const PAYMENT_METHODS: Array<{
  id: PaymentMethod;
  label: string;
  color: string;
}> = [
  {id: 'pix', label: 'Pix', color: '#6D28D9'},
  {id: 'dinheiro', label: 'Dinheiro', color: '#059669'},
  {id: 'cartao', label: 'Cartão', color: '#0284C7'},
  {id: 'transferencia', label: 'Transferência', color: '#D97706'},
];

export const PAYMENT_METHOD_MAP: Record<PaymentMethod, {label: string; color: string}> = {
  pix: {label: 'Pix', color: '#6D28D9'},
  dinheiro: {label: 'Dinheiro', color: '#059669'},
  cartao: {label: 'Cartão', color: '#0284C7'},
  transferencia: {label: 'Transferência', color: '#D97706'},
};

export const PURCHASE_CATEGORIES: Array<{
  id: PurchaseCategory;
  label: string;
  color: string;
}> = [
  {id: 'material', label: 'Material', color: '#6D28D9'},
  {id: 'produtos', label: 'Produtos', color: '#059669'},
  {id: 'transporte', label: 'Transporte', color: '#0284C7'},
  {id: 'equipamento', label: 'Equipamento', color: '#D97706'},
  {id: 'outro', label: 'Outro', color: '#64748B'},
];

export const PURCHASE_CATEGORY_MAP: Record<PurchaseCategory, {label: string; color: string}> = {
  material: {label: 'Material', color: '#6D28D9'},
  produtos: {label: 'Produtos', color: '#059669'},
  transporte: {label: 'Transporte', color: '#0284C7'},
  equipamento: {label: 'Equipamento', color: '#D97706'},
  outro: {label: 'Outro', color: '#64748B'},
};

export const DEFAULT_LIMITES_MEI: Record<string, number> = {
  '2026': 81000,
  '2027': 110000,
  '2028': 140000,
};

export const DEFAULT_IRPF_MENSAL: Record<string, IrpfMensalThreshold> = {
  '2026': {isencaoAte: 5000, reducaoAte: 7350},
};

/**
 * CBS + IBS estimados por ano (%), para quem passa do limite e fica como pessoa física.
 * 2026: ano de teste (0,9% + 0,1%), sem recolhimento para quem cumpre as obrigações.
 * 2027: o Senado fixou a referência da CBS em 10,5% (Resolução do Senado nº 61/2026, de 10/12/2026).
 *   A CBS padrão fica 0,1 p.p. abaixo (10,4%) e o IBS é de 0,1%: no total, 10,5%
 *   (cartilha da CBS da Receita/Fazenda, dez/2026). A estimativa de 11,3% do TCU não vale mais.
 * 2028: o Senado ainda não fixou a referência (ele revê todo ano); o IBS segue em 0,1%.
 *   O app repete o valor de 2027 como estimativa — revisar quando sair a resolução de 2028.
 * 2029–2033: o IBS sobe aos poucos; sem número oficial ainda, o app repete o último ano e avisa.
 */
export const DEFAULT_CBS_IBS_POR_ANO: Record<string, number> = {
  '2026': 1,
  '2027': 10.5,
  '2028': 10.5,
};

/**
 * Boleto mensal do MEI (DAS) de quem presta serviço, por ano.
 * 2027: valor usado no simulador da Receita Federal (R$ 87,15 de INSS + R$ 1 de ICMS + R$ 1 de
 * CBS/IBS + R$ 5 de ISS). Depende do salário mínimo — revisar quando sair o valor oficial.
 */
export const DEFAULT_DAS_POR_ANO: Record<string, number> = {
  '2026': 86.05,
  '2027': 94.15,
};

/** Valores antigos que vinham como padrão e devem ser trocados ao carregar os ajustes salvos. */
export const LEGACY_DEFAULTS = {
  cbsIbsRatePercent: 26.5,
  meiDasMonthly: 75.9,
};

export const DEFAULT_SETTINGS: AppSettings = {
  referenceYear: 2026,
  limitesMEI: {...DEFAULT_LIMITES_MEI},
  irpfMensal: {...DEFAULT_IRPF_MENSAL},
  // DAS de 2026 para prestador de serviço: R$ 81,05 de INSS (5% de R$ 1.621) + R$ 5,00 de ISS
  meiDasMonthly: 86.05,
  monthlyCreditPurchasesDefault: 0,
  notificationsEnabled: false,
  monthlyReminderEnabled: true,
  notifiedThresholds: {},
};
