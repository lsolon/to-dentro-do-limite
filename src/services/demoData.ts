import type {
  DemoProfileKey,
  PaymentMethod,
  PurchaseCategory,
  PurchaseInvoice,
  Receipt,
  UserProfile,
} from '../types';
import {decodificarChave, gerarChaveValida} from '../utils/nfe';

export interface DemoOption {
  key: DemoProfileKey;
  title: string;
  emoji: string;
  subtitle: string;
  monthlyEstimate: string;
}

export const DEMO_OPTIONS: DemoOption[] = [
  {
    key: 'diarista',
    title: 'Diarista',
    emoji: '🧹',
    subtitle: '14 faxinas/mês a R$ 250',
    monthlyEstimate: 'R$ 3.500/mês',
  },
  {
    key: 'manicure',
    title: 'Manicure',
    emoji: '💅',
    subtitle: 'R$ 400/dia, 20 dias/mês',
    monthlyEstimate: 'R$ 8.000/mês',
  },
  {
    key: 'professor',
    title: 'Professor particular',
    emoji: '📚',
    subtitle: 'R$ 80/aula, 2 aulas/dia, 6 dias/sem',
    monthlyEstimate: 'R$ 4.160/mês',
  },
];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function demoUuid(kind: 1 | 2, key: DemoProfileKey, index: number): string {
  const keyCode = key === 'diarista' ? '1' : key === 'manicure' ? '2' : '3';
  const seqHex = index.toString(16).padStart(12, '0');
  return `00000000-0000-4000-80${kind}${keyCode}-${seqHex}`;
}

function buildDemoInvoices(
  key: DemoProfileKey,
  year: number,
  maxMonthIndex: number
): {invoices: PurchaseInvoice[]; supplierAliases: Record<string, string>} {
  const yy = String(year).slice(-2);

  const specs: Array<{
    cnpj: string;
    alias: string;
    ufCode: '35' | '33';
    modelo: '65' | '55';
    serie: string;
    numero: string;
    monthOffset: number;
    day: number;
    amount: number;
    category: PurchaseCategory;
    inMyCpfCnpj: boolean;
  }> =
    key === 'manicure'
      ? [
          {
            cnpj: '11222333000181',
            alias: 'Casa da Manicure Express',
            ufCode: '35',
            modelo: '65',
            serie: '001',
            numero: '000045210',
            monthOffset: 0,
            day: 5,
            amount: 342.8,
            category: 'produtos',
            inMyCpfCnpj: true,
          },
          {
            cnpj: '22333444000192',
            alias: 'Distribuidora Beleza Sul',
            ufCode: '35',
            modelo: '55',
            serie: '002',
            numero: '000018904',
            monthOffset: 1,
            day: 14,
            amount: 890.0,
            category: 'equipamento',
            inMyCpfCnpj: true,
          },
          {
            cnpj: '11222333000181',
            alias: 'Casa da Manicure Express',
            ufCode: '35',
            modelo: '65',
            serie: '001',
            numero: '000048771',
            monthOffset: 2,
            day: 19,
            amount: 215.5,
            category: 'material',
            inMyCpfCnpj: true,
          },
          {
            cnpj: '33444555000103',
            alias: 'Auto Posto Centro',
            ufCode: '35',
            modelo: '65',
            serie: '003',
            numero: '000112008',
            monthOffset: 3,
            day: 9,
            amount: 148.0,
            category: 'transporte',
            inMyCpfCnpj: true,
          },
          {
            cnpj: '44555666000114',
            alias: 'Papelaria & Embalagens',
            ufCode: '35',
            modelo: '65',
            serie: '001',
            numero: '000007312',
            monthOffset: 4,
            day: 22,
            amount: 76.4,
            category: 'outro',
            inMyCpfCnpj: false,
          },
        ]
      : key === 'professor'
        ? [
            {
              cnpj: '55666777000125',
              alias: 'Livraria Saber Paulista',
              ufCode: '35',
              modelo: '65',
              serie: '001',
              numero: '000031402',
              monthOffset: 0,
              day: 8,
              amount: 264.9,
              category: 'material',
              inMyCpfCnpj: true,
            },
            {
              cnpj: '66777888000136',
              alias: 'TechInfo Periféricos',
              ufCode: '35',
              modelo: '55',
              serie: '001',
              numero: '000009841',
              monthOffset: 1,
              day: 18,
              amount: 649.0,
              category: 'equipamento',
              inMyCpfCnpj: true,
            },
            {
              cnpj: '77888999000147',
              alias: 'Papelaria Estudante',
              ufCode: '35',
              modelo: '65',
              serie: '002',
              numero: '000054120',
              monthOffset: 2,
              day: 11,
              amount: 118.4,
              category: 'produtos',
              inMyCpfCnpj: true,
            },
            {
              cnpj: '33444555000103',
              alias: 'Posto Avenida',
              ufCode: '35',
              modelo: '65',
              serie: '004',
              numero: '000201955',
              monthOffset: 3,
              day: 24,
              amount: 185.0,
              category: 'transporte',
              inMyCpfCnpj: true,
            },
            {
              cnpj: '88999000000158',
              alias: 'Café & Cópias',
              ufCode: '35',
              modelo: '65',
              serie: '001',
              numero: '000003910',
              monthOffset: 4,
              day: 16,
              amount: 54.0,
              category: 'outro',
              inMyCpfCnpj: false,
            },
          ]
        : [
            {
              cnpj: '12345678000195',
              alias: 'Atacadão da Limpeza',
              ufCode: '35',
              modelo: '65',
              serie: '001',
              numero: '000072341',
              monthOffset: 0,
              day: 6,
              amount: 198.5,
              category: 'produtos',
              inMyCpfCnpj: true,
            },
            {
              cnpj: '23456789000106',
              alias: 'Supermercado Bairro Novo',
              ufCode: '35',
              modelo: '65',
              serie: '002',
              numero: '000154820',
              monthOffset: 1,
              day: 13,
              amount: 164.2,
              category: 'material',
              inMyCpfCnpj: true,
            },
            {
              cnpj: '12345678000195',
              alias: 'Atacadão da Limpeza',
              ufCode: '35',
              modelo: '65',
              serie: '001',
              numero: '000075912',
              monthOffset: 2,
              day: 20,
              amount: 245.0,
              category: 'produtos',
              inMyCpfCnpj: true,
            },
            {
              cnpj: '34567890000117',
              alias: 'Loja Equipamentos & Cia',
              ufCode: '33',
              modelo: '55',
              serie: '001',
              numero: '000004819',
              monthOffset: 3,
              day: 10,
              amount: 420.0,
              category: 'equipamento',
              inMyCpfCnpj: true,
            },
            {
              cnpj: '45678901000128',
              alias: 'Posto Rodovia',
              ufCode: '35',
              modelo: '65',
              serie: '003',
              numero: '000089411',
              monthOffset: 4,
              day: 25,
              amount: 95.0,
              category: 'transporte',
              inMyCpfCnpj: false,
            },
          ];

  const supplierAliases: Record<string, string> = {};
  const invoices: PurchaseInvoice[] = specs.map((spec, idx) => {
    const monthNum = Math.max(1, Math.min(12, maxMonthIndex + 1 - spec.monthOffset));
    const aamm = `${yy}${pad2(monthNum)}`;
    const chave = gerarChaveValida({
      cUF: spec.ufCode,
      aamm,
      cnpj: spec.cnpj,
      modelo: spec.modelo,
      serie: spec.serie,
      numero: spec.numero,
      cNF: String(10000000 + idx * 13579),
    });
    const decoded = decodificarChave(chave)!;
    supplierAliases[decoded.cnpjRaw] = spec.alias;

    const qrUrl =
      spec.ufCode === '33'
        ? `https://nfce.fazenda.rj.gov.br/consulta?p=${chave}|2|1|1|DEMO${idx + 1}`
        : `https://www.nfce.fazenda.sp.gov.br/NFCeConsultaPublica/Paginas/ConsultaQRCode.aspx?p=${chave}|2|1|1|DEMO${idx + 1}`;

    const date = `${year}-${pad2(monthNum)}-${pad2(spec.day)}`;
    return {
      id: demoUuid(2, key, idx + 1),
      chave,
      qrUrl,
      decoded,
      amount: spec.amount,
      date,
      category: spec.category,
      inMyCpfCnpj: spec.inMyCpfCnpj,
      isExample: true,
      createdAt: `${date}T15:30:00Z`,
    };
  });

  return {invoices, supplierAliases};
}

export function buildDemoProfileAndReceipts(
  key: DemoProfileKey,
  year: number
): {
  profile: UserProfile;
  receipts: Receipt[];
  invoices: PurchaseInvoice[];
  supplierAliases: Record<string, string>;
} {
  const now = new Date();
  const maxMonthIndex = year === now.getFullYear() ? Math.min(10, Math.max(8, now.getMonth())) : 9;
  const receipts: Receipt[] = [];
  let seq = 1;
  const {invoices, supplierAliases} = buildDemoInvoices(key, year, maxMonthIndex);

  if (key === 'diarista') {
    const clients = ['Dona Maria', 'Família Souza', 'Ana Paula', 'Seu Carlos', 'Mariana Silva', 'Cláudia'];
    const services = ['Faxina', 'Faxina', 'Passadoria', 'Faxina', 'Limpeza pesada'];
    const methods: PaymentMethod[] = ['pix', 'pix', 'dinheiro', 'pix', 'transferencia'];

    for (let m = 0; m <= maxMonthIndex; m++) {
      // 14 faxinas por mês a R$ 250
      for (let i = 0; i < 14; i++) {
        const day = Math.min(28, 2 + i * 2);
        receipts.push({
          id: demoUuid(1, key, seq++),
          amount: 250,
          date: `${year}-${pad2(m + 1)}-${pad2(day)}`,
          paymentMethod: methods[(m + i) % methods.length],
          client: clients[(m + i) % clients.length],
          service: services[(m + i) % services.length],
          isExample: true,
          createdAt: `${year}-${pad2(m + 1)}-${pad2(day)}T18:00:00Z`,
        });
      }
    }

    return {
      profile: {
        name: 'Jussara',
        profession: 'diarista',
        customProfession: '',
        isMEI: false,
        onboardingCompleted: true,
      },
      receipts,
      invoices,
      supplierAliases,
    };
  }

  if (key === 'manicure') {
    const clients = ['Atendimento do dia', 'Camila & amigas', 'Salão da Praça', 'Clientes agendadas'];
    const services = ['Pé e mão', 'Alongamento em gel', 'Esmaltação', 'Spa dos pés'];
    const methods: PaymentMethod[] = ['pix', 'cartao', 'dinheiro', 'pix'];

    for (let m = 0; m <= maxMonthIndex; m++) {
      // R$ 400 por dia, 20 dias por mês
      for (let i = 0; i < 20; i++) {
        const day = Math.min(28, 1 + Math.floor((i * 27) / 19));
        receipts.push({
          id: demoUuid(1, key, seq++),
          amount: 400,
          date: `${year}-${pad2(m + 1)}-${pad2(day)}`,
          paymentMethod: methods[(m + i) % methods.length],
          client: clients[(m + i) % clients.length],
          service: services[(m + i) % services.length],
          isExample: true,
          createdAt: `${year}-${pad2(m + 1)}-${pad2(day)}T19:00:00Z`,
        });
      }
    }

    return {
      profile: {
        name: 'Bianca',
        profession: 'manicure',
        customProfession: '',
        isMEI: false,
        onboardingCompleted: true,
      },
      receipts,
      invoices,
      supplierAliases,
    };
  }

  // Professor particular: R$ 80 a aula, 2 aulas por dia, 6 dias por semana (~26 dias/mês = R$ 160/dia)
  const clients = ['Lucas (9º ano)', 'Sofia (Inglês)', 'Pedro (ENEM)', 'Mateus (Matemática)', 'Julia (Redação)'];
  const services = ['Aula particular', 'Reforço escolar', 'Aula de idioma', 'Preparatório'];
  const methods: PaymentMethod[] = ['pix', 'pix', 'transferencia', 'dinheiro'];

  for (let m = 0; m <= maxMonthIndex; m++) {
    // 26 dias úteis (6 dias/semana), 2 aulas de R$ 80 por dia = R$ 160/dia (R$ 4.160/mês)
    for (let d = 0; d < 26; d++) {
      const day = Math.min(28, 1 + Math.floor((d * 27) / 25));
      receipts.push({
        id: demoUuid(1, key, seq++),
        amount: 160,
        date: `${year}-${pad2(m + 1)}-${pad2(day)}`,
        paymentMethod: methods[(m + d) % methods.length],
        client: clients[(m + d) % clients.length],
        service: services[(m + d) % services.length],
        isExample: true,
        createdAt: `${year}-${pad2(m + 1)}-${pad2(day)}T20:00:00Z`,
      });
    }
  }

  return {
    profile: {
      name: 'Rafael',
      profession: 'professor',
      customProfession: '',
      isMEI: false,
      onboardingCompleted: true,
    },
    receipts,
    invoices,
    supplierAliases,
  };
}
