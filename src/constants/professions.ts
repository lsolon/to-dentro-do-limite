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
    defaultServices: ['Corrida particular', 'Viagem', 'Frete urbano', 'Diária motorista'],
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

export const DEFAULT_SETTINGS: AppSettings = {
  referenceYear: 2026,
  limitesMEI: {...DEFAULT_LIMITES_MEI},
  irpfMensal: {...DEFAULT_IRPF_MENSAL},
  cbsIbsRatePercent: 26.5,
  meiDasMonthly: 75.9,
  monthlyCreditPurchasesDefault: 0,
  notificationsEnabled: false,
  monthlyReminderEnabled: true,
  notifiedThresholds: {},
};
