import {DEFAULT_LIMITES_MEI, DEFAULT_SETTINGS} from '../constants/professions';
import type {
  AppData,
  AppSettings,
  PaymentMethod,
  ProfessionId,
  PurchaseCategory,
  PurchaseInvoice,
  Receipt,
  UserProfile,
} from '../types';
import {decodificarChave} from '../utils/nfe';
import {supabase} from './supabase';

export const LEGACY_STORAGE_KEY = 'to_dentro_do_limite_v1';
const CACHE_KEY_PREFIX = 'to_dentro_do_limite_cache_';
const QUEUE_KEY_PREFIX = 'to_dentro_do_limite_queue_';
const SIGNED_URL_TTL_SECONDS = 300; // URLs assinadas de curta duração (5 minutos)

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

function sanitizeSettings(rawSettings: unknown): AppSettings {
  if (!rawSettings || typeof rawSettings !== 'object') {
    return {
      ...DEFAULT_SETTINGS,
      limitesMEI: {...DEFAULT_LIMITES_MEI},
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

  const refYear = Number(s.referenceYear);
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
    cbsIbsRatePercent:
      Number.isFinite(cbsIbs) && cbsIbs >= 0 && cbsIbs <= 100
        ? cbsIbs
        : DEFAULT_SETTINGS.cbsIbsRatePercent,
    meiDasMonthly: Number.isFinite(meiDas) && meiDas >= 0 ? meiDas : DEFAULT_SETTINGS.meiDasMonthly,
    monthlyCreditPurchasesDefault:
      Number.isFinite(creditDef) && creditDef >= 0 ? creditDef : 0,
    notificationsEnabled: Boolean(s.notificationsEnabled),
    monthlyReminderEnabled:
      s.monthlyReminderEnabled === undefined ? true : Boolean(s.monthlyReminderEnabled),
    notifiedThresholds,
    lastReminderMonthKey:
      typeof s.lastReminderMonthKey === 'string' ? s.lastReminderMonthKey : undefined,
  };
}

function sanitizeProfile(rawProfile: unknown): UserProfile {
  if (!rawProfile || typeof rawProfile !== 'object') {
    return {...DEFAULT_PROFILE};
  }
  const p = rawProfile as Record<string, unknown>;
  const prof = String(p.profession ?? 'diarista') as ProfessionId;
  return {
    name: typeof p.name === 'string' ? p.name : '',
    profession: VALID_PROFESSIONS.has(prof) ? prof : 'diarista',
    customProfession: typeof p.customProfession === 'string' ? p.customProfession : '',
    isMEI: Boolean(p.isMEI),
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

      cleanReceipts.push({
        id: typeof r.id === 'string' && r.id ? r.id : `rec-${cleanReceipts.length + 1}`,
        amount: Math.round(amount * 100) / 100,
        date,
        paymentMethod: VALID_METHODS.has(method) ? method : 'pix',
        client: typeof r.client === 'string' ? r.client : '',
        service:
          typeof r.service === 'string' && r.service.trim() ? r.service.trim() : 'Serviço',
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

      cleanInvoices.push({
        id: typeof inv.id === 'string' && inv.id ? inv.id : `inv-${cleanInvoices.length + 1}`,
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
  | {id: string; type: 'upsert_invoice'; invoice: PurchaseInvoice}
  | {id: string; type: 'delete_invoice'; invoiceId: string; photoPath?: string}
  | {
      id: string;
      type: 'upsert_config';
      config: Pick<AppData, 'profile' | 'settings' | 'supplierAliases'>;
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
  // Deduplica operações de config para manter apenas a mais recente
  const filtered =
    op.type === 'upsert_config' ? queue.filter((item) => item.type !== 'upsert_config') : queue;
  filtered.push(op);
  writeQueue(userId, filtered);
}

export function getPendingSyncCount(userId: string): number {
  return readQueue(userId).length;
}

// ============================================================================
// Helpers de conversão e Storage privado (bucket "notas")
// ============================================================================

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
  const path = `${userId}/${chave}.jpg`;
  const {blob, contentType} = dataUrlToBlob(photoDataUrl);
  const {error} = await supabase.storage.from('notas').upload(path, blob, {
    contentType,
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
    .from('notas')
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
    .from('notas')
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

function receiptToRow(userId: string, r: Receipt) {
  return {
    user_id: userId,
    id: r.id,
    amount: r.amount,
    date: r.date,
    payment_method: r.paymentMethod,
    client: r.client,
    service: r.service,
    created_at: r.createdAt,
  };
}

function rowToReceipt(row: Record<string, unknown>): Receipt | null {
  const amount = Number(row.amount);
  const date = typeof row.date === 'string' ? row.date.slice(0, 10) : '';
  const method = String(row.payment_method ?? 'pix') as PaymentMethod;
  if (!date || !Number.isFinite(amount) || amount <= 0) return null;

  return {
    id: String(row.id ?? ''),
    amount: Math.round(amount * 100) / 100,
    date,
    paymentMethod: VALID_METHODS.has(method) ? method : 'pix',
    client: typeof row.client === 'string' ? row.client : '',
    service: typeof row.service === 'string' && row.service.trim() ? row.service : 'Serviço',
    createdAt: typeof row.created_at === 'string' ? row.created_at : new Date().toISOString(),
  };
}

function invoiceToRow(userId: string, inv: PurchaseInvoice, photoPath?: string) {
  return {
    user_id: userId,
    id: inv.id,
    chave: inv.chave,
    qr_url: inv.qrUrl,
    decoded: inv.decoded,
    amount: inv.amount,
    date: inv.date,
    category: inv.category,
    in_my_cpf_cnpj: inv.inMyCpfCnpj,
    photo_path: photoPath ?? inv.photoPath ?? null,
    created_at: inv.createdAt,
  };
}

function rowToInvoice(row: Record<string, unknown>): PurchaseInvoice | null {
  const chave = typeof row.chave === 'string' ? row.chave.replace(/\D/g, '') : '';
  const decoded = decodificarChave(chave);
  const amount = Number(row.amount);
  const date = typeof row.date === 'string' ? row.date.slice(0, 10) : '';
  const category = String(row.category ?? 'outro') as PurchaseCategory;

  if (!decoded || !date || !Number.isFinite(amount) || amount <= 0) return null;

  return {
    id: String(row.id ?? ''),
    chave,
    qrUrl: typeof row.qr_url === 'string' ? row.qr_url : '',
    decoded,
    amount: Math.round(amount * 100) / 100,
    date,
    category: VALID_CATEGORIES.has(category) ? category : 'outro',
    inMyCpfCnpj: Boolean(row.in_my_cpf_cnpj),
    photoPath: typeof row.photo_path === 'string' && row.photo_path ? row.photo_path : undefined,
    createdAt: typeof row.created_at === 'string' ? row.created_at : new Date().toISOString(),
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
          .from('recebimentos')
          .upsert(receiptToRow(userId, op.receipt), {onConflict: 'user_id,id'});
        if (error) throw error;
      } else if (op.type === 'delete_receipt') {
        const {error} = await supabase
          .from('recebimentos')
          .delete()
          .eq('user_id', userId)
          .eq('id', op.receiptId);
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
          .from('notas')
          .upsert(invoiceToRow(userId, op.invoice, photoPath), {
            onConflict: 'user_id,chave',
            ignoreDuplicates: true,
          });
        if (error) throw error;
      } else if (op.type === 'delete_invoice') {
        const {error} = await supabase
          .from('notas')
          .delete()
          .eq('user_id', userId)
          .eq('id', op.invoiceId);
        if (error) throw error;
        if (op.photoPath) {
          await supabase.storage.from('notas').remove([op.photoPath]);
        }
      } else if (op.type === 'upsert_config') {
        const {error} = await supabase.from('config').upsert(
          {
            user_id: userId,
            profile: op.config.profile,
            settings: op.config.settings,
            supplier_aliases: op.config.supplierAliases,
            updated_at: new Date().toISOString(),
          },
          {onConflict: 'user_id'}
        );
        if (error) throw error;
      }
      syncedCount++;
    } catch (err) {
      remaining.push(op);
      if (isOfflineOrNetworkError(err)) {
        // Interrompe mantendo a ordem para próxima reconexão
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
      supabase
        .from('recebimentos')
        .select('*')
        .eq('user_id', userId)
        .order('date', {ascending: false}),
      supabase
        .from('notas')
        .select('*')
        .eq('user_id', userId)
        .order('date', {ascending: false}),
      supabase.from('config').select('*').eq('user_id', userId).maybeSingle(),
    ]);

    if (recRes.error) throw recRes.error;
    if (notasRes.error) throw notasRes.error;
    if (cfgRes.error) throw cfgRes.error;

    const receipts = (recRes.data ?? [])
      .map((r) => rowToReceipt(r as Record<string, unknown>))
      .filter((r): r is Receipt => r !== null);

    const rawInvoices = (notasRes.data ?? [])
      .map((n) => rowToInvoice(n as Record<string, unknown>))
      .filter((n): n is PurchaseInvoice => n !== null);

    const invoices = await attachSignedUrlsToInvoices(rawInvoices);

    const cfgRow = cfgRes.data as Record<string, unknown> | null;
    const base = createInitialAppData();
    const data: AppData = {
      profile: cfgRow ? sanitizeProfile(cfgRow.profile) : base.profile,
      settings: cfgRow ? sanitizeSettings(cfgRow.settings) : base.settings,
      supplierAliases: cfgRow ? sanitizeSupplierAliases(cfgRow.supplier_aliases) : {},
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
      .from('recebimentos')
      .upsert(receiptToRow(userId, receipt), {onConflict: 'user_id,id'});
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
      .from('recebimentos')
      .delete()
      .eq('user_id', userId)
      .eq('id', receiptId);
    if (error) throw error;
    return {synced: true};
  } catch {
    enqueueOperation(userId, {id: `op-${Date.now()}`, type: 'delete_receipt', receiptId});
    return {synced: false};
  }
}

export async function saveInvoiceRecord(
  userId: string,
  invoice: PurchaseInvoice
): Promise<{synced: boolean; invoice: PurchaseInvoice; duplicateError?: string}> {
  if (!supabase || (typeof navigator !== 'undefined' && !navigator.onLine)) {
    enqueueOperation(userId, {id: `op-${Date.now()}`, type: 'upsert_invoice', invoice});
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
      .from('notas')
      .insert(invoiceToRow(userId, invoice, photoPath));

    if (error) {
      if (error.code === '23505') {
        return {
          synced: false,
          invoice,
          duplicateError: 'Essa nota já foi registrada na sua conta.',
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
      enqueueOperation(userId, {id: `op-${Date.now()}`, type: 'upsert_invoice', invoice});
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
      .from('notas')
      .delete()
      .eq('user_id', userId)
      .eq('id', invoice.id);
    if (error) throw error;

    if (photoPath) {
      await supabase.storage.from('notas').remove([photoPath]);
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
  config: Pick<AppData, 'profile' | 'settings' | 'supplierAliases'>
): Promise<{synced: boolean}> {
  if (!supabase || (typeof navigator !== 'undefined' && !navigator.onLine)) {
    enqueueOperation(userId, {id: `op-${Date.now()}`, type: 'upsert_config', config});
    return {synced: false};
  }

  try {
    const {error} = await supabase.from('config').upsert(
      {
        user_id: userId,
        profile: config.profile,
        settings: config.settings,
        supplier_aliases: config.supplierAliases,
        updated_at: new Date().toISOString(),
      },
      {onConflict: 'user_id'}
    );
    if (error) throw error;
    return {synced: true};
  } catch {
    enqueueOperation(userId, {id: `op-${Date.now()}`, type: 'upsert_config', config});
    return {synced: false};
  }
}

export async function replaceUserCloudData(userId: string, nextData: AppData): Promise<AppData> {
  if (!supabase) {
    throw new Error('Supabase não configurado.');
  }

  // Limpa fila offline anterior antes de substituir
  writeQueue(userId, []);

  // Remove fotos antigas da pasta do usuário se existirem
  const {data: existingFiles} = await supabase.storage.from('notas').list(userId);
  if (existingFiles && existingFiles.length > 0) {
    const paths = existingFiles.map((f) => `${userId}/${f.name}`);
    await supabase.storage.from('notas').remove(paths);
  }

  const [delRec, delNotas] = await Promise.all([
    supabase.from('recebimentos').delete().eq('user_id', userId),
    supabase.from('notas').delete().eq('user_id', userId),
  ]);
  if (delRec.error) throw delRec.error;
  if (delNotas.error) throw delNotas.error;

  if (nextData.receipts.length > 0) {
    const rows = nextData.receipts.map((r) => receiptToRow(userId, r));
    const {error} = await supabase.from('recebimentos').insert(rows);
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
    const notaRows = uploadedInvoices.map((inv) => invoiceToRow(userId, inv, inv.photoPath));
    const {error} = await supabase.from('notas').insert(notaRows);
    if (error) throw error;
  }

  const {error: cfgError} = await supabase.from('config').upsert(
    {
      user_id: userId,
      profile: nextData.profile,
      settings: nextData.settings,
      supplier_aliases: nextData.supplierAliases,
      updated_at: new Date().toISOString(),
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

  // Envia recebimentos antigos sem sobrescrever IDs diferentes
  if (legacy.receipts.length > 0) {
    const rows = legacy.receipts.map((r) => receiptToRow(userId, r));
    const {error} = await supabase
      .from('recebimentos')
      .upsert(rows, {onConflict: 'user_id,id'});
    if (error) throw error;
  }

  // Envia notas antigas (e fotos, se houver), respeitando unicidade (user_id, chave)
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
        notaRows.push(invoiceToRow(userId, inv, photoPath));
      }

      const {error} = await supabase.from('notas').upsert(notaRows, {
        onConflict: 'user_id,chave',
        ignoreDuplicates: true,
      });
      if (error) throw error;
    }
  }

  // Mescla config (preserva perfil/config da nuvem se já preenchido; caso contrário usa local)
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

  const {error: cfgError} = await supabase.from('config').upsert(
    {
      user_id: userId,
      profile: mergedProfile,
      settings: mergedSettings,
      supplier_aliases: mergedAliases,
      updated_at: new Date().toISOString(),
    },
    {onConflict: 'user_id'}
  );
  if (cfgError) throw cfgError;

  // Só apaga o localStorage antigo depois que tudo foi salvo na nuvem
  clearLegacyLocalData();

  const refreshed = await loadUserAppData(userId);
  return refreshed.data;
}

export async function signOutAndClearDevice(userId: string): Promise<void> {
  storage.setActiveUser(userId);
  storage.clear();
  clearLegacyLocalData();
  if (supabase) {
    await supabase.auth.signOut();
  }
  storage.setActiveUser(null);
}

export async function deleteAccountAndAllData(userId: string): Promise<void> {
  if (!supabase) {
    throw new Error('Supabase não configurado.');
  }

  // 1. Apaga todas as fotos do usuário no bucket privado "notas"
  const {data: files, error: listErr} = await supabase.storage.from('notas').list(userId);
  if (listErr) throw listErr;
  if (files && files.length > 0) {
    const paths = files.map((f) => `${userId}/${f.name}`);
    const {error: remErr} = await supabase.storage.from('notas').remove(paths);
    if (remErr) throw remErr;
  }

  // 2. Apaga todas as linhas das três tabelas
  const [delRec, delNotas, delCfg] = await Promise.all([
    supabase.from('recebimentos').delete().eq('user_id', userId),
    supabase.from('notas').delete().eq('user_id', userId),
    supabase.from('config').delete().eq('user_id', userId),
  ]);
  if (delRec.error) throw delRec.error;
  if (delNotas.error) throw delNotas.error;
  if (delCfg.error) throw delCfg.error;

  // 3. Remove usuário do Auth via RPC SECURITY DEFINER (se disponível no projeto)
  try {
    await supabase.rpc('delete_my_account');
  } catch {
    // Mesmo sem a função RPC, tabelas e fotos já foram removidas; segue para signOut
  }

  // 4. Limpa cache local e encerra sessão
  storage.setActiveUser(userId);
  storage.clear();
  clearLegacyLocalData();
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
