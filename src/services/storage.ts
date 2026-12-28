import {
  DEFAULT_IRPF_MENSAL,
  DEFAULT_LIMITES_MEI,
  DEFAULT_SETTINGS,
  LEGACY_DEFAULTS,
} from '../constants/professions';
import {supabase} from '../lib/supabase';
import type {
  AppData,
  AppSettings,
  IrpfMensalThreshold,
  PaymentMethod,
  ProfessionId,
  PurchaseCategory,
  PurchaseInvoice,
  Receipt,
  RegimeOption,
  UserProfile,
} from '../types';
import {decodificarChave} from '../utils/nfe';

export const LEGACY_STORAGE_KEY = 'to_dentro_do_limite_v1';
const CACHE_KEY_PREFIX = 'to_dentro_do_limite_cache_';
const QUEUE_KEY_PREFIX = 'to_dentro_do_limite_queue_';
const NOTES_BUCKET = 'tdl-notas';
const SIGNED_URL_TTL_SECONDS = 600; // URLs assinadas de 10 minutos
const MAX_PHOTO_DIMENSION = 1600;
const JPEG_QUALITY = 0.8;

export const DEFAULT_PROFILE: UserProfile = {
  name: '',
  profession: 'diarista',
  customProfession: '',
  isMEI: false,
  onboardingCompleted: false,
};

export function createInitialAppData(): AppData {
  return {
    profile: {...DEFAULT_PROFILE},
    receipts: [],
    invoices: [],
    supplierAliases: {},
    settings: {
      ...DEFAULT_SETTINGS,
      limitesMEI: {...DEFAULT_LIMITES_MEI},
      irpfMensal: {...DEFAULT_IRPF_MENSAL},
      notifiedThresholds: {},
    },
  };
}

export interface StorageAdapter {
  load(): AppData;
  save(data: AppData): void;
  clear(): void;
}

const VALID_PROFESSIONS = new Set<ProfessionId>([
  'diarista',
  'manicure',
  'cabeleireira',
  'professor',
  'costureira',
  'personal',
  'motorista',
  'outra',
]);

const VALID_METHODS = new Set<PaymentMethod>(['pix', 'dinheiro', 'cartao', 'transferencia']);
const VALID_CATEGORIES = new Set<PurchaseCategory>([
  'material',
  'produtos',
  'transporte',
  'equipamento',
  'outro',
]);

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function normalizeRecordUuid(rawId: string): string {
  const trimmed = rawId.trim();
  if (UUID_REGEX.test(trimmed)) {
    return trimmed.toLowerCase();
  }
  // Converte IDs antigos determinísticos (não-UUID) em UUID v4 válido
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  let h3 = 0x85ebca6b;
  let h4 = 0xc2b2ae35;
  for (let i = 0; i < trimmed.length; i++) {
    const c = trimmed.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ (c + i), 0x85ebca6b) >>> 0;
    h3 = Math.imul(h3 ^ (c * 31), 0xc2b2ae35) >>> 0;
    h4 = Math.imul(h4 ^ (c + 17), 0x27d4eb2f) >>> 0;
  }
  const hex =
    h1.toString(16).padStart(8, '0') +
    h2.toString(16).padStart(8, '0') +
    h3.toString(16).padStart(8, '0') +
    h4.toString(16).padStart(8, '0');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

const VALID_REGIMES = new Set<RegimeOption>(['nano', 'mei', 'pf']);

function sanitizeSettings(rawSettings: unknown): AppSettings {
  if (!rawSettings || typeof rawSettings !== 'object') {
    return {
      ...DEFAULT_SETTINGS,
      limitesMEI: {...DEFAULT_LIMITES_MEI},
      irpfMensal: {...DEFAULT_IRPF_MENSAL},
      notifiedThresholds: {},
    };
  }
  const s = rawSettings as Record<string, unknown>;
  const limitesRaw =
    s.limitesMEI && typeof s.limitesMEI === 'object' ? (s.limitesMEI as Record<string, unknown>) : {};
  const limitesMEI: Record<string, number> = {...DEFAULT_LIMITES_MEI};
  for (const [k, v] of Object.entries(limitesRaw)) {
    const num = Number(v);
    if (/^\d{4}$/.test(k) && Number.isFinite(num) && num > 0) {
      limitesMEI[k] = num;
    }
  }

  const irpfRaw =
    s.irpfMensal && typeof s.irpfMensal === 'object' ? (s.irpfMensal as Record<string, unknown>) : {};
  const irpfMensal: Record<string, IrpfMensalThreshold> = {...DEFAULT_IRPF_MENSAL};
  for (const [k, v] of Object.entries(irpfRaw)) {
    if (!/^\d{4}$/.test(k) || !v || typeof v !== 'object') continue;
    const obj = v as Record<string, unknown>;
    const isencaoAte = Number(obj.isencaoAte);
    const reducaoAte = Number(obj.reducaoAte);
    if (
      Number.isFinite(isencaoAte) &&
      isencaoAte > 0 &&
      Number.isFinite(reducaoAte) &&
      reducaoAte >= isencaoAte
    ) {
      irpfMensal[k] = {isencaoAte, reducaoAte};
    }
  }

  const refYear = Number(s.referenceYear);
  const lastYear = Number(s.lastYearSeen);
  const cbsIbs = Number(s.cbsIbsRatePercent);
  const meiDas = Number(s.meiDasMonthly);
  const creditDef = Number(s.monthlyCreditPurchasesDefault);

  const notifiedRaw =
    s.notifiedThresholds && typeof s.notifiedThresholds === 'object'
      ? (s.notifiedThresholds as Record<string, unknown>)
      : {};
  const notifiedThresholds: Record<string, number[]> = {};
  for (const [k, v] of Object.entries(notifiedRaw)) {
    if (Array.isArray(v)) {
      notifiedThresholds[k] = v.map(Number).filter((n) => Number.isFinite(n));
    }
  }

  return {
    referenceYear: Number.isFinite(refYear) && refYear >= 2024 && refYear <= 2050 ? refYear : 2026,
    limitesMEI,
    irpfMensal,
    // 26,5% era o padrão antigo (teto de 2033): quem nunca mudou passa a usar a tabela por ano
    ...(s.cbsIbsRatePercent !== undefined &&
    s.cbsIbsRatePercent !== null &&
    Number.isFinite(cbsIbs) &&
    cbsIbs >= 0 &&
    cbsIbs <= 100 &&
    cbsIbs !== LEGACY_DEFAULTS.cbsIbsRatePercent
      ? {cbsIbsRatePercent: cbsIbs}
      : {}),
    // R$ 75,90 era o DAS de 2025: troca pelo valor atual
    meiDasMonthly:
      Number.isFinite(meiDas) && meiDas > 0 && meiDas !== LEGACY_DEFAULTS.meiDasMonthly
        ? meiDas
        : DEFAULT_SETTINGS.meiDasMonthly,
    monthlyCreditPurchasesDefault:
      Number.isFinite(creditDef) && creditDef >= 0 ? creditDef : 0,
    notificationsEnabled: Boolean(s.notificationsEnabled),
    monthlyReminderEnabled:
      s.monthlyReminderEnabled === undefined ? true : Boolean(s.monthlyReminderEnabled),
    notifiedThresholds,
    lastReminderMonthKey:
      typeof s.lastReminderMonthKey === 'string' ? s.lastReminderMonthKey : undefined,
    ...(typeof s.origem === 'string' && /^[a-z0-9-]{1,30}$/.test(s.origem) ? {origem: s.origem} : {}),
    ...(lastYear >= 2024 && lastYear <= 2050 ? {lastYearSeen: lastYear} : {}),
  };
}

function sanitizeProfile(rawProfile: unknown): UserProfile {
  if (!rawProfile || typeof rawProfile !== 'object') {
    return {...DEFAULT_PROFILE};
  }
  const p = rawProfile as Record<string, unknown>;
  const prof = String(p.profession ?? 'diarista') as ProfessionId;
  const regimes = Array.isArray(p.regimes)
    ? Array.from(
        new Set(
          p.regimes.filter((r): r is RegimeOption => typeof r === 'string' && VALID_REGIMES.has(r as RegimeOption))
        )
      )
    : undefined;
  return {
    name: typeof p.name === 'string' ? p.name : '',
    profession: VALID_PROFESSIONS.has(prof) ? prof : 'diarista',
    customProfession: typeof p.customProfession === 'string' ? p.customProfession : '',
    isMEI: Boolean(p.isMEI),
    ...(regimes && regimes.length > 0 ? {regimes} : {}),
    onboardingCompleted: Boolean(p.onboardingCompleted),
  };
}

function sanitizeSupplierAliases(rawAliases: unknown): Record<string, string> {
  const aliases: Record<string, string> = {};
  if (!rawAliases || typeof rawAliases !== 'object') return aliases;
  for (const [k, v] of Object.entries(rawAliases as Record<string, unknown>)) {
    const cleanCnpj = k.replace(/\D/g, '');
    if (/^\d{14}$/.test(cleanCnpj) && typeof v === 'string' && v.trim()) {
      aliases[cleanCnpj] = v.trim().slice(0, 80);
    }
  }
  return aliases;
}

export function sanitizeAppData(raw: unknown): AppData {
  const base = createInitialAppData();
  if (!raw || typeof raw !== 'object') {
    return base;
  }

  const obj = raw as Record<string, unknown>;
  base.profile = sanitizeProfile(obj.profile);
  base.settings = sanitizeSettings(obj.settings);
  base.supplierAliases = sanitizeSupplierAliases(obj.supplierAliases);

  if (Array.isArray(obj.receipts)) {
    const cleanReceipts: Receipt[] = [];
    for (const item of obj.receipts) {
      if (!item || typeof item !== 'object') continue;
      const r = item as Record<string, unknown>;
      const amount = Number(r.amount);
      const date =
        typeof r.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r.date) ? r.date : '';
      const method = String(r.paymentMethod ?? 'pix') as PaymentMethod;
      if (!date || !Number.isFinite(amount) || amount <= 0) continue;

      const rawId = typeof r.id === 'string' && r.id ? r.id : `rec-${cleanReceipts.length + 1}`;
      cleanReceipts.push({
        id: normalizeRecordUuid(rawId),
        amount: Math.round(amount * 100) / 100,
        date,
        paymentMethod: VALID_METHODS.has(method) ? method : 'pix',
        client: typeof r.client === 'string' ? r.client : '',
        service:
          typeof r.service === 'string' && r.service.trim() ? r.service.trim() : 'Serviço',
        isExample: Boolean(r.isExample),
        createdAt: typeof r.createdAt === 'string' ? r.createdAt : new Date().toISOString(),
      });
    }
    base.receipts = cleanReceipts;
  }

  if (Array.isArray(obj.invoices)) {
    const cleanInvoices: PurchaseInvoice[] = [];
    const seenKeys = new Set<string>();
    for (const item of obj.invoices) {
      if (!item || typeof item !== 'object') continue;
      const inv = item as Record<string, unknown>;
      const chave = typeof inv.chave === 'string' ? inv.chave.replace(/\D/g, '') : '';
      if (!/^\d{44}$/.test(chave) || seenKeys.has(chave)) continue;

      const decoded = decodificarChave(chave);
      if (!decoded) continue;

      const amount = Number(inv.amount);
      const date =
        typeof inv.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(inv.date) ? inv.date : '';
      if (!date || !Number.isFinite(amount) || amount <= 0) continue;

      const cat = String(inv.category ?? 'outro') as PurchaseCategory;
      seenKeys.add(chave);

      const rawId =
        typeof inv.id === 'string' && inv.id ? inv.id : `inv-${cleanInvoices.length + 1}`;
      cleanInvoices.push({
        id: normalizeRecordUuid(rawId),
        chave,
        qrUrl: typeof inv.qrUrl === 'string' ? inv.qrUrl : '',
        decoded,
        amount: Math.round(amount * 100) / 100,
        date,
        category: VALID_CATEGORIES.has(cat) ? cat : 'outro',
        inMyCpfCnpj: Boolean(inv.inMyCpfCnpj),
        photoDataUrl:
          typeof inv.photoDataUrl === 'string' && inv.photoDataUrl.startsWith('data:image/')
            ? inv.photoDataUrl
            : undefined,
        photoPath: typeof inv.photoPath === 'string' && inv.photoPath ? inv.photoPath : undefined,
        isExample: Boolean(inv.isExample),
        createdAt:
          typeof inv.createdAt === 'string' ? inv.createdAt : new Date().toISOString(),
      });
    }
    base.invoices = cleanInvoices;
  }

  return base;
}

// ============================================================================
// Cache offline por usuário + compatibilidade com interface StorageAdapter
// ============================================================================

let activeCacheUserId: string | null = null;

function getCacheStorageKey(userId: string | null): string {
  return userId ? `${CACHE_KEY_PREFIX}${userId}` : LEGACY_STORAGE_KEY;
}

function getQueueStorageKey(userId: string): string {
  return `${QUEUE_KEY_PREFIX}${userId}`;
}

function stripEphemeralFieldsForCache(data: AppData): AppData {
  return {
    ...data,
    invoices: data.invoices.map((inv) => {
      const {photoSignedUrl: _ignored, ...rest} = inv;
      return rest;
    }),
  };
}

class SupabaseOfflineCacheAdapter implements StorageAdapter {
  setActiveUser(userId: string | null): void {
    activeCacheUserId = userId;
  }

  load(): AppData {
    if (typeof window === 'undefined' || !window.localStorage) {
      return createInitialAppData();
    }
    try {
      const raw = window.localStorage.getItem(getCacheStorageKey(activeCacheUserId));
      if (!raw) return createInitialAppData();
      return sanitizeAppData(JSON.parse(raw));
    } catch {
      return createInitialAppData();
    }
  }

  save(data: AppData): void {
    if (typeof window === 'undefined' || !window.localStorage) return;
    try {
      const clean = stripEphemeralFieldsForCache(data);
      window.localStorage.setItem(
        getCacheStorageKey(activeCacheUserId),
        JSON.stringify(clean)
      );
    } catch (err) {
      console.error('Erro ao salvar cache offline:', err);
    }
  }

  clear(): void {
    if (typeof window === 'undefined' || !window.localStorage) return;
    try {
      window.localStorage.removeItem(getCacheStorageKey(activeCacheUserId));
      if (activeCacheUserId) {
        window.localStorage.removeItem(getQueueStorageKey(activeCacheUserId));
      }
    } catch {
      // ignore
    }
  }
}

export const storage = new SupabaseOfflineCacheAdapter();

export function clearAllAppLocalStorage(userId?: string | null): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.removeItem(LEGACY_STORAGE_KEY);
    if (userId) {
      window.localStorage.removeItem(getCacheStorageKey(userId));
      window.localStorage.removeItem(getQueueStorageKey(userId));
    }
    const keysToDelete: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (
        key &&
        (key.startsWith(CACHE_KEY_PREFIX) ||
          key.startsWith(QUEUE_KEY_PREFIX) ||
          key === LEGACY_STORAGE_KEY)
      ) {
        keysToDelete.push(key);
      }
    }
    for (const k of keysToDelete) {
      window.localStorage.removeItem(k);
    }
  } catch {
    // ignore
  }
}

// ============================================================================
// Migração de dados antigos do localStorage (to_dentro_do_limite_v1)
// ============================================================================

export function getLegacyLocalData(): AppData | null {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return null;
    const parsed = sanitizeAppData(JSON.parse(raw));
    const hasMeaningfulData =
      parsed.receipts.length > 0 ||
      parsed.invoices.length > 0 ||
      (parsed.profile.onboardingCompleted && Boolean(parsed.profile.name.trim()));
    return hasMeaningfulData ? parsed : null;
  } catch {
    return null;
  }
}

export function clearLegacyLocalData(): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.removeItem(LEGACY_STORAGE_KEY);
  } catch {
    // ignore
  }
}

// ============================================================================
// Fila de sincronização offline
// ============================================================================

type PendingOperation =
  | {id: string; type: 'upsert_receipt'; receipt: Receipt}
  | {id: string; type: 'delete_receipt'; receiptId: string}
  | {id: string; type: 'upsert_invoice'; invoice: PurchaseInvoice; alias?: string}
  | {id: string; type: 'delete_invoice'; invoiceId: string; photoPath?: string}
  | {
      id: string;
      type: 'upsert_config';
      config: Pick<AppData, 'profile' | 'settings' | 'supplierAliases'> & {
        lastReceipt?: Receipt | null;
      };
    };

function readQueue(userId: string): PendingOperation[] {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(getQueueStorageKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as PendingOperation[]) : [];
  } catch {
    return [];
  }
}

function writeQueue(userId: string, queue: PendingOperation[]): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    if (queue.length === 0) {
      window.localStorage.removeItem(getQueueStorageKey(userId));
    } else {
      window.localStorage.setItem(getQueueStorageKey(userId), JSON.stringify(queue));
    }
  } catch (err) {
    console.error('Erro ao salvar fila offline:', err);
  }
}

function enqueueOperation(userId: string, op: PendingOperation): void {
  const queue = readQueue(userId);
  const filtered =
    op.type === 'upsert_config' ? queue.filter((item) => item.type !== 'upsert_config') : queue;
  filtered.push(op);
  writeQueue(userId, filtered);
}

export function getPendingSyncCount(userId: string): number {
  return readQueue(userId).length;
}

// ============================================================================
// Helpers de imagem (max 1600px, JPEG 0.8) e Storage privado (bucket tdl-notas)
// ============================================================================

async function normalizePhotoToJpegDataUrl(dataUrl: string): Promise<string> {
  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    return dataUrl;
  }
  return new Promise((resolve) => {
    const img = new Image();
    img.onerror = () => resolve(dataUrl);
    img.onload = () => {
      const {width, height} = img;
      const maxSide = Math.max(width, height, 1);
      const scale = Math.min(1, MAX_PHOTO_DIMENSION / maxSide);
      const targetW = Math.max(1, Math.round(width * scale));
      const targetH = Math.max(1, Math.round(height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(dataUrl);
        return;
      }
      ctx.drawImage(img, 0, 0, targetW, targetH);
      resolve(canvas.toDataURL('image/jpeg', JPEG_QUALITY));
    };
    img.src = dataUrl;
  });
}

function dataUrlToBlob(dataUrl: string): {blob: Blob; contentType: string} {
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) {
    throw new Error('Formato de imagem inválido.');
  }
  const contentType = match[1] || 'image/jpeg';
  const binary = atob(match[2]);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return {blob: new Blob([bytes], {type: contentType}), contentType};
}

export async function uploadInvoicePhotoToStorage(
  userId: string,
  chave: string,
  photoDataUrl: string
): Promise<string> {
  if (!supabase) throw new Error('Supabase não configurado.');
  const jpegDataUrl = await normalizePhotoToJpegDataUrl(photoDataUrl);
  const path = `${userId}/${chave}.jpg`;
  const {blob} = dataUrlToBlob(jpegDataUrl);
  const {error} = await supabase.storage.from(NOTES_BUCKET).upload(path, blob, {
    contentType: 'image/jpeg',
    upsert: true,
  });
  if (error) {
    throw error;
  }
  return path;
}

export async function getFreshInvoiceSignedUrl(photoPath: string): Promise<string | null> {
  if (!supabase || !photoPath) return null;
  const {data, error} = await supabase.storage
    .from(NOTES_BUCKET)
    .createSignedUrl(photoPath, SIGNED_URL_TTL_SECONDS);
  if (error || !data?.signedUrl) {
    return null;
  }
  return data.signedUrl;
}

async function attachSignedUrlsToInvoices(invoices: PurchaseInvoice[]): Promise<PurchaseInvoice[]> {
  if (!supabase) return invoices;
  const paths = invoices
    .map((inv) => inv.photoPath)
    .filter((p): p is string => Boolean(p));
  if (paths.length === 0) return invoices;

  const uniquePaths = Array.from(new Set(paths));
  const {data, error} = await supabase.storage
    .from(NOTES_BUCKET)
    .createSignedUrls(uniquePaths, SIGNED_URL_TTL_SECONDS);

  if (error || !data) return invoices;

  const urlMap = new Map<string, string>();
  for (const item of data) {
    if (item.path && item.signedUrl) {
      urlMap.set(item.path, item.signedUrl);
    }
  }

  return invoices.map((inv) =>
    inv.photoPath && urlMap.has(inv.photoPath)
      ? {...inv, photoSignedUrl: urlMap.get(inv.photoPath)}
      : inv
  );
}

// ============================================================================
// Mapeamento para tdl_recebimentos, tdl_notas e tdl_config
// (NUNCA enviar user_id nos inserts; o banco preenche com auth.uid())
// ============================================================================

export function receiptToRow(r: Receipt) {
  return {
    id: normalizeRecordUuid(r.id),
    valor: r.amount,
    data: r.date,
    forma: r.paymentMethod,
    servico: r.service,
    cliente: r.client,
    exemplo: Boolean(r.isExample),
  };
}

export function rowToReceipt(row: Record<string, unknown>): Receipt | null {
  const amount = Number(row.valor ?? row.amount);
  const dateRaw = typeof row.data === 'string' ? row.data : typeof row.date === 'string' ? row.date : '';
  const date = dateRaw.slice(0, 10);
  const method = String(row.forma ?? row.payment_method ?? 'pix') as PaymentMethod;
  if (!date || !Number.isFinite(amount) || amount <= 0) return null;

  const serviceRaw =
    typeof row.servico === 'string'
      ? row.servico
      : typeof row.service === 'string'
        ? row.service
        : '';

  return {
    id: String(row.id ?? ''),
    amount: Math.round(amount * 100) / 100,
    date,
    paymentMethod: VALID_METHODS.has(method) ? method : 'pix',
    client:
      typeof row.cliente === 'string'
        ? row.cliente
        : typeof row.client === 'string'
          ? row.client
          : '',
    service: serviceRaw.trim() || 'Serviço',
    isExample: Boolean(row.exemplo),
    createdAt:
      typeof row.created_at === 'string' && row.created_at
        ? row.created_at
        : `${date}T12:00:00.000Z`,
  };
}

export function invoiceToRow(
  inv: PurchaseInvoice,
  photoPath?: string,
  supplierAlias?: string
) {
  return {
    id: normalizeRecordUuid(inv.id),
    chave: inv.chave,
    url_qr: inv.qrUrl,
    uf: inv.decoded.uf,
    aamm: inv.decoded.aamm,
    cnpj_emitente: inv.decoded.cnpjRaw,
    modelo: inv.decoded.modelo,
    serie: inv.decoded.serie,
    numero: inv.decoded.numero,
    valor: inv.amount,
    data: inv.date,
    categoria: inv.category,
    no_meu_nome: inv.inMyCpfCnpj,
    apelido_emitente: supplierAlias?.trim() || null,
    foto_path: photoPath ?? inv.photoPath ?? null,
    exemplo: Boolean(inv.isExample),
  };
}

export function rowToInvoice(
  row: Record<string, unknown>
): {invoice: PurchaseInvoice; alias?: string} | null {
  const chave = typeof row.chave === 'string' ? row.chave.replace(/\D/g, '') : '';
  const decoded = decodificarChave(chave);
  const amount = Number(row.valor ?? row.amount);
  const dateRaw = typeof row.data === 'string' ? row.data : typeof row.date === 'string' ? row.date : '';
  const date = dateRaw.slice(0, 10);
  const category = String(row.categoria ?? row.category ?? 'outro') as PurchaseCategory;

  if (!decoded || !date || !Number.isFinite(amount) || amount <= 0) return null;

  const photoPathRaw =
    typeof row.foto_path === 'string'
      ? row.foto_path
      : typeof row.photo_path === 'string'
        ? row.photo_path
        : '';

  const aliasRaw = typeof row.apelido_emitente === 'string' ? row.apelido_emitente.trim() : '';

  return {
    invoice: {
      id: String(row.id ?? ''),
      chave,
      qrUrl:
        typeof row.url_qr === 'string'
          ? row.url_qr
          : typeof row.qr_url === 'string'
            ? row.qr_url
            : '',
      decoded,
      amount: Math.round(amount * 100) / 100,
      date,
      category: VALID_CATEGORIES.has(category) ? category : 'outro',
      inMyCpfCnpj:
        row.no_meu_nome !== undefined ? Boolean(row.no_meu_nome) : Boolean(row.in_my_cpf_cnpj),
      photoPath: photoPathRaw || undefined,
      isExample: Boolean(row.exemplo),
      createdAt:
        typeof row.created_at === 'string' && row.created_at
          ? row.created_at
          : `${date}T12:00:00.000Z`,
    },
    alias: aliasRaw || undefined,
  };
}

function buildConfigDados(
  config: Pick<AppData, 'profile' | 'settings' | 'supplierAliases'> & {
    lastReceipt?: Receipt | null;
  }
) {
  return {
    profile: config.profile,
    settings: config.settings,
    supplierAliases: config.supplierAliases,
    lastReceipt: config.lastReceipt ?? null,
  };
}

function isOfflineOrNetworkError(err: unknown): boolean {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return true;
  if (err && typeof err === 'object') {
    const msg = String((err as {message?: unknown}).message ?? '').toLowerCase();
    return (
      msg.includes('failed to fetch') ||
      msg.includes('network') ||
      msg.includes('fetch') ||
      msg.includes('timeout')
    );
  }
  return false;
}

// ============================================================================
// Operações principais com Supabase + cache offline
// ============================================================================

export async function syncPendingOperations(
  userId: string
): Promise<{syncedCount: number; remainingCount: number}> {
  if (!supabase || (typeof navigator !== 'undefined' && !navigator.onLine)) {
    return {syncedCount: 0, remainingCount: getPendingSyncCount(userId)};
  }

  const queue = readQueue(userId);
  if (queue.length === 0) {
    return {syncedCount: 0, remainingCount: 0};
  }

  let syncedCount = 0;
  const remaining: PendingOperation[] = [];

  for (let i = 0; i < queue.length; i++) {
    const op = queue[i];
    try {
      if (op.type === 'upsert_receipt') {
        const {error} = await supabase
          .from('tdl_recebimentos')
          .upsert(receiptToRow(op.receipt), {onConflict: 'id'});
        if (error) throw error;
      } else if (op.type === 'delete_receipt') {
        const {error} = await supabase
          .from('tdl_recebimentos')
          .delete()
          .eq('id', normalizeRecordUuid(op.receiptId));
        if (error) throw error;
      } else if (op.type === 'upsert_invoice') {
        let photoPath = op.invoice.photoPath;
        if (op.invoice.photoDataUrl && !photoPath) {
          photoPath = await uploadInvoicePhotoToStorage(
            userId,
            op.invoice.chave,
            op.invoice.photoDataUrl
          );
        }
        const {error} = await supabase
          .from('tdl_notas')
          .upsert(invoiceToRow(op.invoice, photoPath, op.alias), {
            onConflict: 'user_id,chave',
            ignoreDuplicates: true,
          });
        if (error) throw error;
      } else if (op.type === 'delete_invoice') {
        const {error} = await supabase
          .from('tdl_notas')
          .delete()
          .eq('id', normalizeRecordUuid(op.invoiceId));
        if (error) throw error;
        if (op.photoPath) {
          await supabase.storage.from(NOTES_BUCKET).remove([op.photoPath]);
        }
      } else if (op.type === 'upsert_config') {
        const {error} = await supabase
          .from('tdl_config')
          .upsert({dados: buildConfigDados(op.config)}, {onConflict: 'user_id'});
        if (error) throw error;
      }
      syncedCount++;
    } catch (err) {
      remaining.push(op);
      if (isOfflineOrNetworkError(err)) {
        for (let j = i + 1; j < queue.length; j++) {
          remaining.push(queue[j]);
        }
        break;
      }
    }
  }

  writeQueue(userId, remaining);
  return {syncedCount, remainingCount: remaining.length};
}

export async function loadUserAppData(
  userId: string
): Promise<{data: AppData; fromCache: boolean}> {
  storage.setActiveUser(userId);

  if (!supabase || (typeof navigator !== 'undefined' && !navigator.onLine)) {
    return {data: storage.load(), fromCache: true};
  }

  try {
    await syncPendingOperations(userId);

    const [recRes, notasRes, cfgRes] = await Promise.all([
      supabase.from('tdl_recebimentos').select('*').order('data', {ascending: false}),
      supabase.from('tdl_notas').select('*').order('data', {ascending: false}),
      supabase.from('tdl_config').select('dados').maybeSingle(),
    ]);

    if (recRes.error) throw recRes.error;
    if (notasRes.error) throw notasRes.error;
    if (cfgRes.error) throw cfgRes.error;

    const receipts = (recRes.data ?? [])
      .map((r) => rowToReceipt(r as Record<string, unknown>))
      .filter((r): r is Receipt => r !== null);

    const parsedNotes = (notasRes.data ?? [])
      .map((n) => rowToInvoice(n as Record<string, unknown>))
      .filter((n): n is {invoice: PurchaseInvoice; alias?: string} => n !== null);

    const rawInvoices = parsedNotes.map((item) => item.invoice);
    const invoices = await attachSignedUrlsToInvoices(rawInvoices);

    const cfgRow = cfgRes.data as {dados?: Record<string, unknown>} | null;
    const dadosObj =
      cfgRow?.dados && typeof cfgRow.dados === 'object' ? cfgRow.dados : null;

    const base = createInitialAppData();
    const noteAliases: Record<string, string> = {};
    for (const item of parsedNotes) {
      if (item.alias && /^\d{14}$/.test(item.invoice.decoded.cnpjRaw)) {
        noteAliases[item.invoice.decoded.cnpjRaw] = item.alias;
      }
    }

    const configAliases = dadosObj
      ? sanitizeSupplierAliases(dadosObj.supplierAliases)
      : {};

    const data: AppData = {
      profile: dadosObj ? sanitizeProfile(dadosObj.profile) : base.profile,
      settings: dadosObj ? sanitizeSettings(dadosObj.settings) : base.settings,
      supplierAliases: {...noteAliases, ...configAliases},
      receipts,
      invoices,
    };

    storage.save(data);
    return {data, fromCache: false};
  } catch (err) {
    console.warn('Falha ao carregar do Supabase, usando cache offline:', err);
    return {data: storage.load(), fromCache: true};
  }
}

export async function saveReceiptRecord(
  userId: string,
  receipt: Receipt
): Promise<{synced: boolean}> {
  if (!supabase || (typeof navigator !== 'undefined' && !navigator.onLine)) {
    enqueueOperation(userId, {id: `op-${Date.now()}`, type: 'upsert_receipt', receipt});
    return {synced: false};
  }

  try {
    const {error} = await supabase
      .from('tdl_recebimentos')
      .upsert(receiptToRow(receipt), {onConflict: 'id'});
    if (error) throw error;
    return {synced: true};
  } catch {
    enqueueOperation(userId, {id: `op-${Date.now()}`, type: 'upsert_receipt', receipt});
    return {synced: false};
  }
}

export async function deleteReceiptRecord(
  userId: string,
  receiptId: string
): Promise<{synced: boolean}> {
  if (!supabase || (typeof navigator !== 'undefined' && !navigator.onLine)) {
    enqueueOperation(userId, {id: `op-${Date.now()}`, type: 'delete_receipt', receiptId});
    return {synced: false};
  }

  try {
    const {error} = await supabase
      .from('tdl_recebimentos')
      .delete()
      .eq('id', normalizeRecordUuid(receiptId));
    if (error) throw error;
    return {synced: true};
  } catch {
    enqueueOperation(userId, {id: `op-${Date.now()}`, type: 'delete_receipt', receiptId});
    return {synced: false};
  }
}

export async function saveInvoiceRecord(
  userId: string,
  invoice: PurchaseInvoice,
  supplierAlias?: string
): Promise<{synced: boolean; invoice: PurchaseInvoice; duplicateError?: string}> {
  if (!supabase || (typeof navigator !== 'undefined' && !navigator.onLine)) {
    enqueueOperation(userId, {
      id: `op-${Date.now()}`,
      type: 'upsert_invoice',
      invoice,
      alias: supplierAlias,
    });
    return {synced: false, invoice};
  }

  try {
    let photoPath = invoice.photoPath;
    let photoSignedUrl = invoice.photoSignedUrl;

    if (invoice.photoDataUrl) {
      photoPath = await uploadInvoicePhotoToStorage(userId, invoice.chave, invoice.photoDataUrl);
      photoSignedUrl = (await getFreshInvoiceSignedUrl(photoPath)) ?? undefined;
    }

    const {error} = await supabase
      .from('tdl_notas')
      .insert(invoiceToRow(invoice, photoPath, supplierAlias));

    if (error) {
      if (error.code === '23505') {
        return {
          synced: false,
          invoice,
          duplicateError: 'Essa nota já foi registrada',
        };
      }
      throw error;
    }

    const savedInvoice: PurchaseInvoice = {
      ...invoice,
      photoPath,
      photoSignedUrl,
      photoDataUrl: undefined,
    };

    return {synced: true, invoice: savedInvoice};
  } catch (err) {
    if (isOfflineOrNetworkError(err)) {
      enqueueOperation(userId, {
        id: `op-${Date.now()}`,
        type: 'upsert_invoice',
        invoice,
        alias: supplierAlias,
      });
      return {synced: false, invoice};
    }
    throw err;
  }
}

export async function deleteInvoiceRecord(
  userId: string,
  invoice: PurchaseInvoice
): Promise<{synced: boolean}> {
  const photoPath = invoice.photoPath;

  if (!supabase || (typeof navigator !== 'undefined' && !navigator.onLine)) {
    enqueueOperation(userId, {
      id: `op-${Date.now()}`,
      type: 'delete_invoice',
      invoiceId: invoice.id,
      photoPath,
    });
    return {synced: false};
  }

  try {
    const {error} = await supabase
      .from('tdl_notas')
      .delete()
      .eq('id', normalizeRecordUuid(invoice.id));
    if (error) throw error;

    if (photoPath) {
      await supabase.storage.from(NOTES_BUCKET).remove([photoPath]);
    }
    return {synced: true};
  } catch {
    enqueueOperation(userId, {
      id: `op-${Date.now()}`,
      type: 'delete_invoice',
      invoiceId: invoice.id,
      photoPath,
    });
    return {synced: false};
  }
}

export async function saveConfigRecord(
  userId: string,
  config: Pick<AppData, 'profile' | 'settings' | 'supplierAliases'> & {
    lastReceipt?: Receipt | null;
  }
): Promise<{synced: boolean}> {
  if (!supabase || (typeof navigator !== 'undefined' && !navigator.onLine)) {
    enqueueOperation(userId, {id: `op-${Date.now()}`, type: 'upsert_config', config});
    return {synced: false};
  }

  try {
    const {error} = await supabase
      .from('tdl_config')
      .upsert({dados: buildConfigDados(config)}, {onConflict: 'user_id'});
    if (error) throw error;
    return {synced: true};
  } catch {
    enqueueOperation(userId, {id: `op-${Date.now()}`, type: 'upsert_config', config});
    return {synced: false};
  }
}

export async function saveSupplierAliasForCnpj(
  cnpjRaw: string,
  alias: string
): Promise<void> {
  if (!supabase || (typeof navigator !== 'undefined' && !navigator.onLine)) return;
  try {
    await supabase
      .from('tdl_notas')
      .update({apelido_emitente: alias.trim() || null})
      .eq('cnpj_emitente', cnpjRaw);
  } catch {
    // O apelido também é persistido em tdl_config.dados.supplierAliases
  }
}

export async function replaceUserCloudData(userId: string, nextData: AppData): Promise<AppData> {
  if (!supabase) {
    throw new Error('Supabase não configurado.');
  }

  writeQueue(userId, []);

  // Remove fotos antigas da pasta {user_id}/ no bucket tdl-notas
  const {data: existingFiles} = await supabase.storage
    .from(NOTES_BUCKET)
    .list(userId, {limit: 1000});
  if (existingFiles && existingFiles.length > 0) {
    const paths = existingFiles.map((f) => `${userId}/${f.name}`);
    await supabase.storage.from(NOTES_BUCKET).remove(paths);
  }

  const [delRec, delNotas] = await Promise.all([
    supabase.from('tdl_recebimentos').delete().neq('id', '00000000-0000-0000-0000-000000000000'),
    supabase.from('tdl_notas').delete().neq('id', '00000000-0000-0000-0000-000000000000'),
  ]);
  if (delRec.error) throw delRec.error;
  if (delNotas.error) throw delNotas.error;

  if (nextData.receipts.length > 0) {
    const rows = nextData.receipts.map((r) => receiptToRow(r));
    const {error} = await supabase.from('tdl_recebimentos').insert(rows);
    if (error) throw error;
  }

  const uploadedInvoices: PurchaseInvoice[] = [];
  if (nextData.invoices.length > 0) {
    for (const inv of nextData.invoices) {
      let photoPath = inv.photoPath;
      if (inv.photoDataUrl) {
        photoPath = await uploadInvoicePhotoToStorage(userId, inv.chave, inv.photoDataUrl);
      }
      uploadedInvoices.push({...inv, photoPath, photoDataUrl: undefined});
    }
    const notaRows = uploadedInvoices.map((inv) =>
      invoiceToRow(inv, inv.photoPath, nextData.supplierAliases[inv.decoded.cnpjRaw])
    );
    const {error} = await supabase.from('tdl_notas').insert(notaRows);
    if (error) throw error;
  }

  const lastReceipt =
    nextData.receipts.length > 0
      ? [...nextData.receipts].sort(
          (a, b) => b.createdAt.localeCompare(a.createdAt) || b.date.localeCompare(a.date)
        )[0]
      : null;

  const {error: cfgError} = await supabase.from('tdl_config').upsert(
    {
      dados: buildConfigDados({
        profile: nextData.profile,
        settings: nextData.settings,
        supplierAliases: nextData.supplierAliases,
        lastReceipt,
      }),
    },
    {onConflict: 'user_id'}
  );
  if (cfgError) throw cfgError;

  const finalInvoices = await attachSignedUrlsToInvoices(uploadedInvoices);
  const finalData: AppData = {
    ...nextData,
    invoices: finalInvoices,
  };
  storage.save(finalData);
  return finalData;
}

export async function migrateLegacyLocalDataToCloud(userId: string): Promise<AppData> {
  if (!supabase) {
    throw new Error('Supabase não configurado.');
  }

  const legacy = getLegacyLocalData();
  if (!legacy) {
    const loaded = await loadUserAppData(userId);
    return loaded.data;
  }

  const current = (await loadUserAppData(userId)).data;

  if (legacy.receipts.length > 0) {
    const rows = legacy.receipts.map((r) => receiptToRow(r));
    const {error} = await supabase
      .from('tdl_recebimentos')
      .upsert(rows, {onConflict: 'id'});
    if (error) throw error;
  }

  if (legacy.invoices.length > 0) {
    const existingKeys = new Set(current.invoices.map((i) => i.chave));
    const newInvoices = legacy.invoices.filter((inv) => !existingKeys.has(inv.chave));

    if (newInvoices.length > 0) {
      const notaRows = [];
      for (const inv of newInvoices) {
        let photoPath = inv.photoPath;
        if (inv.photoDataUrl) {
          photoPath = await uploadInvoicePhotoToStorage(userId, inv.chave, inv.photoDataUrl);
        }
        notaRows.push(
          invoiceToRow(
            inv,
            photoPath,
            current.supplierAliases[inv.decoded.cnpjRaw] ??
              legacy.supplierAliases[inv.decoded.cnpjRaw]
          )
        );
      }

      const {error} = await supabase.from('tdl_notas').upsert(notaRows, {
        onConflict: 'user_id,chave',
        ignoreDuplicates: true,
      });
      if (error) throw error;
    }
  }

  const mergedProfile: UserProfile = current.profile.onboardingCompleted
    ? current.profile
    : legacy.profile;

  const mergedAliases: Record<string, string> = {
    ...legacy.supplierAliases,
    ...current.supplierAliases,
  };

  const mergedSettings: AppSettings = {
    ...legacy.settings,
    ...current.settings,
    limitesMEI: {
      ...legacy.settings.limitesMEI,
      ...current.settings.limitesMEI,
    },
    notifiedThresholds: {
      ...legacy.settings.notifiedThresholds,
      ...current.settings.notifiedThresholds,
    },
  };

  const combinedReceipts = [...current.receipts, ...legacy.receipts];
  const lastReceipt =
    combinedReceipts.length > 0
      ? [...combinedReceipts].sort(
          (a, b) => b.createdAt.localeCompare(a.createdAt) || b.date.localeCompare(a.date)
        )[0]
      : null;

  const {error: cfgError} = await supabase.from('tdl_config').upsert(
    {
      dados: buildConfigDados({
        profile: mergedProfile,
        settings: mergedSettings,
        supplierAliases: mergedAliases,
        lastReceipt,
      }),
    },
    {onConflict: 'user_id'}
  );
  if (cfgError) throw cfgError;

  clearLegacyLocalData();

  const refreshed = await loadUserAppData(userId);
  return refreshed.data;
}

export async function signOutAndClearDevice(userId: string): Promise<void> {
  storage.setActiveUser(userId);
  clearAllAppLocalStorage(userId);
  if (supabase) {
    await supabase.auth.signOut();
  }
  storage.setActiveUser(null);
}

export async function deleteAccountAndAllData(userId: string): Promise<void> {
  if (!supabase) {
    throw new Error('Supabase não configurado.');
  }

  // 1. Listar e remover todos os arquivos da pasta {user_id}/ no bucket tdl-notas
  const {data: files, error: listErr} = await supabase.storage
    .from(NOTES_BUCKET)
    .list(userId, {limit: 1000});
  if (listErr) throw listErr;

  if (files && files.length > 0) {
    const paths = files.map((f) => `${userId}/${f.name}`);
    const {error: remErr} = await supabase.storage.from(NOTES_BUCKET).remove(paths);
    if (remErr) throw remErr;
  }

  // 2. Chamar a RPC tdl_apagar_meus_dados()
  const {error: rpcErr} = await supabase.rpc('tdl_apagar_meus_dados');
  if (rpcErr) throw rpcErr;

  // 3. Limpar todo o localStorage do app
  storage.setActiveUser(userId);
  clearAllAppLocalStorage(userId);

  // 4. Encerrar sessão (signOut)
  await supabase.auth.signOut();
  storage.setActiveUser(null);
}

// ============================================================================
// Backup e restauração JSON (preservado para SettingsView)
// ============================================================================

export function exportBackupJSON(data: AppData): string {
  const clean = stripEphemeralFieldsForCache(data);
  return JSON.stringify(
    {
      app: 'Tô Dentro do Limite',
      exportedAt: new Date().toISOString(),
      version: 1,
      data: clean,
    },
    null,
    2
  );
}

export function parseBackupJSON(jsonText: string): AppData {
  const parsed = JSON.parse(jsonText) as Record<string, unknown>;
  const payload = parsed && typeof parsed === 'object' && 'data' in parsed ? parsed.data : parsed;
  if (!payload || typeof payload !== 'object') {
    throw new Error('Arquivo de backup inválido.');
  }
  return sanitizeAppData(payload);
}
