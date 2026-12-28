import assert from 'node:assert/strict';
import test from 'node:test';
import {
  clearLegacyLocalData,
  createInitialAppData,
  exportBackupJSON,
  getLegacyLocalData,
  invoiceToRow,
  LEGACY_STORAGE_KEY,
  normalizeRecordUuid,
  parseBackupJSON,
  receiptToRow,
  rowToInvoice,
  rowToReceipt,
  sanitizeAppData,
  storage,
} from './storage';
import {decodificarChave, gerarChaveInterna} from '../utils/nfe';

const VALID_CHAVE_1 = '35260412345678000195650010000001231123456780';
const VALID_CHAVE_2 = '33260598765432000110550020000004561876543219';

function installMockWindowStorage() {
  const store = new Map<string, string>();
  const mockStorage = {
    get length() {
      return store.size;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
    removeItem(key: string) {
      store.delete(key);
    },
    clear() {
      store.clear();
    },
  };
  (globalThis as unknown as {window: {localStorage: typeof mockStorage}}).window = {
    localStorage: mockStorage,
  };
  return store;
}

test('sanitizeAppData mantém lançamentos válidos, deduplica notas pela chave e preserva photoPath', () => {
  const sanitized = sanitizeAppData({
    profile: {
      name: 'Maria',
      profession: 'diarista',
      isMEI: false,
      onboardingCompleted: true,
    },
    receipts: [
      {
        id: 'r1',
        amount: 250.556,
        date: '2026-04-10',
        paymentMethod: 'pix',
        client: 'Dona Ana',
        service: 'Faxina',
      },
      {
        id: 'r-invalid',
        amount: -10,
        date: '2026-04-10',
        paymentMethod: 'pix',
      },
    ],
    invoices: [
      {
        id: 'i1',
        chave: VALID_CHAVE_1,
        qrUrl: 'https://sefaz.sp.gov.br/qr?p=' + VALID_CHAVE_1,
        amount: 120.4,
        date: '2026-04-12',
        category: 'material',
        inMyCpfCnpj: true,
        photoPath: `user-1/${VALID_CHAVE_1}.jpg`,
        photoSignedUrl: 'https://signed.example/secret-url',
      },
      {
        id: 'i1-dup',
        chave: VALID_CHAVE_1,
        amount: 999,
        date: '2026-04-13',
        category: 'outro',
        inMyCpfCnpj: true,
      },
      {
        id: 'i2-invalid',
        chave: '1234',
        amount: 50,
        date: '2026-04-14',
      },
    ],
    supplierAliases: {
      '12.345.678/0001-95': 'Mercado Central',
      invalido: 'Ignorar',
    },
  });

  assert.equal(sanitized.profile.name, 'Maria');
  assert.equal(sanitized.receipts.length, 1);
  assert.equal(sanitized.receipts[0].amount, 250.56);
  assert.match(sanitized.receipts[0].id, /^[0-9a-f-]{36}$/i);
  assert.equal(sanitized.invoices.length, 1);
  assert.equal(sanitized.invoices[0].chave, VALID_CHAVE_1);
  assert.equal(sanitized.invoices[0].photoPath, `user-1/${VALID_CHAVE_1}.jpg`);
  assert.equal(sanitized.invoices[0].photoSignedUrl, undefined);
  assert.deepEqual(sanitized.supplierAliases, {'12345678000195': 'Mercado Central'});
});

test('exportBackupJSON remove photoSignedUrl efêmera e parseBackupJSON restaura os dados', () => {
  const base = createInitialAppData();
  base.profile = {
    name: 'João',
    profession: 'motorista',
    customProfession: '',
    isMEI: false,
    onboardingCompleted: true,
  };
  base.invoices = [
    {
      id: 'inv-1',
      chave: VALID_CHAVE_2,
      qrUrl: 'https://sefaz.rj.gov.br/consulta',
      decoded: {
        cUF: '33',
        uf: 'RJ',
        aamm: '2605',
        cnpjRaw: '98765432000110',
        cnpjFormatado: '98.765.432/0001-10',
        modelo: '55',
        modeloLabel: 'NF-e',
        serie: '002',
        numero: '000000456',
      },
      amount: 310,
      date: '2026-05-03',
      category: 'transporte',
      inMyCpfCnpj: true,
      photoPath: `user-abc/${VALID_CHAVE_2}.jpg`,
      photoSignedUrl: 'https://signed.example/temp-token',
      createdAt: '2026-05-03T12:00:00.000Z',
    },
  ];

  const json = exportBackupJSON(base);
  assert.equal(json.includes('temp-token'), false);

  const restored = parseBackupJSON(json);
  assert.equal(restored.profile.name, 'João');
  assert.equal(restored.invoices.length, 1);
  assert.equal(restored.invoices[0].photoPath, `user-abc/${VALID_CHAVE_2}.jpg`);
  assert.equal(restored.invoices[0].photoSignedUrl, undefined);
});

test('receiptToRow e invoiceToRow nunca enviam user_id e mapeiam colunas tdl_* corretamente', () => {
  const recRow = receiptToRow({
    id: 'legacy-1',
    amount: 250,
    date: '2026-04-10',
    paymentMethod: 'pix',
    client: 'Dona Maria',
    service: 'Faxina',
    isExample: false,
    createdAt: '2026-04-10T10:00:00.000Z',
  });

  assert.equal('user_id' in recRow, false);
  assert.equal(recRow.id, normalizeRecordUuid('legacy-1'));
  assert.equal(recRow.valor, 250);
  assert.equal(recRow.forma, 'pix');
  assert.equal(recRow.servico, 'Faxina');
  assert.equal(recRow.cliente, 'Dona Maria');
  assert.equal(recRow.exemplo, false);

  const roundTripRec = rowToReceipt(recRow as unknown as Record<string, unknown>);
  assert.ok(roundTripRec);
  assert.equal(roundTripRec.amount, 250);
  assert.equal(roundTripRec.service, 'Faxina');

  const decoded = decodificarChave(VALID_CHAVE_1)!;
  const invRow = invoiceToRow(
    {
      id: 'legacy-inv-1',
      chave: VALID_CHAVE_1,
      qrUrl: `https://sefaz.sp.gov.br/qr?p=${VALID_CHAVE_1}`,
      decoded,
      amount: 148.9,
      date: '2026-04-12',
      category: 'material',
      inMyCpfCnpj: true,
      photoPath: `uid-1/${VALID_CHAVE_1}.jpg`,
      isExample: true,
      createdAt: '2026-04-12T10:00:00.000Z',
    },
    undefined,
    'Atacadão da Limpeza'
  );

  assert.equal('user_id' in invRow, false);
  assert.equal(invRow.uf, 'SP');
  assert.equal(invRow.aamm, '2604');
  assert.equal(invRow.cnpj_emitente, '12345678000195');
  assert.equal(invRow.modelo, '65');
  assert.equal(invRow.valor, 148.9);
  assert.equal(invRow.no_meu_nome, true);
  assert.equal(invRow.apelido_emitente, 'Atacadão da Limpeza');
  assert.equal(invRow.foto_path, `uid-1/${VALID_CHAVE_1}.jpg`);
  assert.equal(invRow.exemplo, true);

  const roundTripInv = rowToInvoice(invRow as unknown as Record<string, unknown>);
  assert.ok(roundTripInv);
  assert.equal(roundTripInv.invoice.amount, 148.9);
  assert.equal(roundTripInv.invoice.inMyCpfCnpj, true);
  assert.equal(roundTripInv.alias, 'Atacadão da Limpeza');
});

test('getLegacyLocalData detecta dados antigos, isola cache por usuário e limpa após migração', () => {
  const store = installMockWindowStorage();

  assert.equal(getLegacyLocalData(), null);

  const legacyPayload = createInitialAppData();
  legacyPayload.profile = {
    name: 'Carla',
    profession: 'manicure',
    customProfession: '',
    isMEI: false,
    onboardingCompleted: true,
  };
  legacyPayload.receipts = [
    {
      id: 'old-1',
      amount: 95,
      date: '2026-03-20',
      paymentMethod: 'pix',
      client: 'Lúcia',
      service: 'Pé e mão',
      createdAt: '2026-03-20T10:00:00.000Z',
    },
  ];
  store.set(LEGACY_STORAGE_KEY, JSON.stringify(legacyPayload));

  const detected = getLegacyLocalData();
  assert.ok(detected);
  assert.equal(detected.receipts.length, 1);

  storage.setActiveUser('user-uuid-123');
  const userCache = createInitialAppData();
  userCache.profile.name = 'Carla Nuvem';
  storage.save(userCache);

  assert.ok(store.has('to_dentro_do_limite_cache_user-uuid-123'));
  assert.ok(store.has(LEGACY_STORAGE_KEY));

  clearLegacyLocalData();
  assert.equal(getLegacyLocalData(), null);
  assert.ok(store.has('to_dentro_do_limite_cache_user-uuid-123'));

  storage.clear();
  assert.equal(store.has('to_dentro_do_limite_cache_user-uuid-123'), false);
  storage.setActiveUser(null);
});

test('nota só com foto sobrevive à ida e volta ao banco e ao cache', () => {
  const chave = gerarChaveInterna();
  const nota = {
    id: '5b1f0a52-1111-4222-8333-444455556666',
    chave,
    qrUrl: '',
    decoded: decodificarChave(chave)!,
    amount: 35.5,
    date: '2027-01-10',
    category: 'material' as const,
    inMyCpfCnpj: false,
    photoPath: `uid-1/${chave}.jpg`,
    createdAt: '2027-01-10T12:00:00.000Z',
  };
  const row = invoiceToRow(nota);
  assert.equal(row.uf.length, 2);
  const volta = rowToInvoice(row)!.invoice;
  assert.equal(volta.chave, chave);
  assert.equal(volta.photoPath, nota.photoPath);
  assert.equal(sanitizeAppData({invoices: [nota]}).invoices.length, 1);
});
