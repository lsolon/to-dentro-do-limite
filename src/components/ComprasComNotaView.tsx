import React, {useMemo, useRef, useState} from 'react';
import {
  Camera,
  Check,
  ExternalLink,
  ImagePlus,
  Loader2,
  Pencil,
  QrCode,
  ReceiptText,
  Sparkles,
  Store,
  Trash2,
  X,
} from 'lucide-react';
import {PURCHASE_CATEGORIES, PURCHASE_CATEGORY_MAP} from '../constants/professions';
import {
  AiServiceError,
  compressImageToDataUrl,
  DAILY_LIMIT_MESSAGE,
  parseInvoicePhotoWithGemini,
} from '../services/ai';
import {getFreshInvoiceSignedUrl} from '../services/storage';
import type {PurchaseCategory, PurchaseInvoice} from '../types';
import {parseReceiptMonthIndex} from '../utils/calculations';
import {formatBRL, formatDateBR, getTodayISO, MONTH_NAMES_CAP_PT} from '../utils/format';
import {isChaveInterna} from '../utils/nfe';
import {QrScannerModal, type ScannedQrResult, type ScanMode} from './QrScannerModal';

interface ComprasComNotaViewProps {
  referenceYear: number;
  allInvoices: PurchaseInvoice[];
  yearInvoices: PurchaseInvoice[];
  supplierAliases: Record<string, string>;
  onAddInvoice: (
    invoice: Omit<PurchaseInvoice, 'id' | 'createdAt'>
  ) => Promise<{ok: boolean; error?: string}> | {ok: boolean; error?: string};
  onDeleteInvoice: (id: string) => void;
  onSaveSupplierAlias: (cnpjRaw: string, alias: string) => void;
}

export const ComprasComNotaView: React.FC<ComprasComNotaViewProps> = ({
  referenceYear,
  allInvoices,
  yearInvoices,
  supplierAliases,
  onAddInvoice,
  onDeleteInvoice,
  onSaveSupplierAlias,
}) => {
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scannerMode, setScannerMode] = useState<ScanMode>('camera');
  const openScanner = (mode: ScanMode) => {
    setScannerMode(mode);
    setScannerOpen(true);
  };
  const [draftQr, setDraftQr] = useState<ScannedQrResult | null>(null);

  const [amountStr, setAmountStr] = useState('');
  const [date, setDate] = useState(getTodayISO());
  const [category, setCategory] = useState<PurchaseCategory>('material');
  const [inMyCpfCnpj, setInMyCpfCnpj] = useState(true);
  const [photoDataUrl, setPhotoDataUrl] = useState<string | undefined>(undefined);
  const [fromContingencyQR, setFromContingencyQR] = useState(false);

  const [aiReading, setAiReading] = useState(false);
  const [aiFeedback, setAiFeedback] = useState<{type: 'success' | 'error'; text: string} | null>(
    null
  );
  const [formError, setFormError] = useState('');

  const [selectedMonth, setSelectedMonth] = useState<string>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [cpfFilter, setCpfFilter] = useState<'all' | 'cpf' | 'sem'>('all');

  const [editingAliasCnpj, setEditingAliasCnpj] = useState<string | null>(null);
  const [aliasInput, setAliasInput] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [expandedPhotoId, setExpandedPhotoId] = useState<string | null>(null);
  const [freshSignedUrls, setFreshSignedUrls] = useState<Record<string, string>>({});
  const [savingInvoice, setSavingInvoice] = useState(false);

  const photoAttachInputRef = useRef<HTMLInputElement | null>(null);
  const photoAiInputRef = useRef<HTMLInputElement | null>(null);
  const amountInputRef = useRef<HTMLInputElement | null>(null);

  const handleQrDetected = (result: ScannedQrResult) => {
    setScannerOpen(false);
    setDraftQr(result);
    setFromContingencyQR(result.contingencyAmount !== null);
    setAmountStr(
      result.contingencyAmount !== null ? String(result.contingencyAmount).replace('.', ',') : ''
    );
    setDate(getTodayISO());
    setCategory('material');
    // Sem a chave não dá para saber se a nota está no CPF: a pessoa é quem confirma
    setInMyCpfCnpj(!isChaveInterna(result.chave));
    setPhotoDataUrl(result.photoDataUrl);
    setAiFeedback(null);
    setFormError('');
  };

  const runAiPhotoRead = async (dataUrl: string) => {
    setAiReading(true);
    setAiFeedback(null);
    try {
      const parsed = await parseInvoicePhotoWithGemini(dataUrl);
      if (parsed.valor > 0) {
        setAmountStr(String(parsed.valor).replace('.', ','));
      }
      if (parsed.data) {
        setDate(parsed.data);
      }
      setFormError('');
      setAiFeedback({
        type: 'success',
        text:
          parsed.valor > 0
            ? 'Valor identificado na foto! Confira o valor e a data abaixo antes de confirmar e salvar.'
            : 'Li a foto, mas não consegui distinguir o valor total com certeza. Digite o valor manualmente abaixo.',
      });
    } catch (err) {
      if (err instanceof AiServiceError && err.code === 'limite_diario_atingido') {
        setAiFeedback({
          type: 'error',
          text: DAILY_LIMIT_MESSAGE,
        });
      } else {
        setAiFeedback({
          type: 'error',
          text:
            err instanceof Error
              ? err.message
              : 'Não foi possível ler o valor da foto agora. Preencha os campos abaixo à mão.',
        });
        window.setTimeout(() => amountInputRef.current?.focus(), 50);
      }
    } finally {
      setAiReading(false);
    }
  };

  const handleAttachPhoto = async (e: React.ChangeEvent<HTMLInputElement>, triggerAi: boolean) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const compressed = await compressImageToDataUrl(file);
      setPhotoDataUrl(compressed);
      if (triggerAi) {
        await runAiPhotoRead(compressed);
      }
    } catch (err) {
      setAiFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Não foi possível carregar a foto.',
      });
    }
  };

  const handleClickReadPhotoValue = () => {
    if (photoDataUrl) {
      void runAiPhotoRead(photoDataUrl);
    } else {
      photoAiInputRef.current?.click();
    }
  };

  const handleSaveDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftQr || savingInvoice) return;

    const normalized = amountStr.replace(/\./g, '').replace(',', '.').trim();
    const amount = Number(normalized);
    if (!Number.isFinite(amount) || amount <= 0) {
      setFormError('Informe o valor total da nota maior que zero.');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setFormError('Informe uma data válida.');
      return;
    }

    if (isChaveInterna(draftQr.chave) && !draftQr.qrUrl && !photoDataUrl) {
      setFormError('Anexe a foto da nota para guardar.');
      return;
    }

    setSavingInvoice(true);
    try {
      const res = await onAddInvoice({
        chave: draftQr.chave,
        qrUrl: draftQr.qrUrl,
        decoded: draftQr.decoded,
        amount: Math.round(amount * 100) / 100,
        date,
        category,
        inMyCpfCnpj,
        photoDataUrl,
      });

      if (!res.ok) {
        setFormError(res.error || 'Não foi possível salvar esta nota.');
        return;
      }

      setDraftQr(null);
      setAmountStr('');
      setPhotoDataUrl(undefined);
      setAiFeedback(null);
      setFormError('');
    } finally {
      setSavingInvoice(false);
    }
  };

  const handleTogglePhoto = async (inv: PurchaseInvoice) => {
    if (expandedPhotoId === inv.id) {
      setExpandedPhotoId(null);
      return;
    }
    setExpandedPhotoId(inv.id);
    if (inv.photoPath) {
      const signed = await getFreshInvoiceSignedUrl(inv.photoPath);
      if (signed) {
        setFreshSignedUrls((prev) => ({...prev, [inv.id]: signed}));
      }
    }
  };

  const yearTotal = useMemo(
    () => yearInvoices.reduce((acc, inv) => acc + inv.amount, 0),
    [yearInvoices]
  );

  const yearCpfTotal = useMemo(
    () => yearInvoices.filter((inv) => inv.inMyCpfCnpj).reduce((acc, inv) => acc + inv.amount, 0),
    [yearInvoices]
  );

  const yearCpfCount = useMemo(
    () => yearInvoices.filter((inv) => inv.inMyCpfCnpj).length,
    [yearInvoices]
  );

  const categoryTotals = useMemo(() => {
    const totals = new Map<PurchaseCategory, {total: number; count: number}>();
    for (const cat of PURCHASE_CATEGORIES) {
      totals.set(cat.id, {total: 0, count: 0});
    }
    for (const inv of yearInvoices) {
      const curr = totals.get(inv.category) ?? {total: 0, count: 0};
      curr.total += inv.amount;
      curr.count += 1;
      totals.set(inv.category, curr);
    }
    return PURCHASE_CATEGORIES.map((cat) => ({
      ...cat,
      ...(totals.get(cat.id) ?? {total: 0, count: 0}),
    })).filter((c) => c.count > 0);
  }, [yearInvoices]);

  const supplierGroups = useMemo(() => {
    const map = new Map<
      string,
      {cnpjRaw: string; cnpjFormatado: string; uf: string; total: number; count: number}
    >();
    for (const inv of yearInvoices) {
      if (isChaveInterna(inv.chave)) continue; // nota só com foto ou link não tem CNPJ
      const existing = map.get(inv.decoded.cnpjRaw) ?? {
        cnpjRaw: inv.decoded.cnpjRaw,
        cnpjFormatado: inv.decoded.cnpjFormatado,
        uf: inv.decoded.uf,
        total: 0,
        count: 0,
      };
      existing.total += inv.amount;
      existing.count += 1;
      map.set(inv.decoded.cnpjRaw, existing);
    }
    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }, [yearInvoices]);

  const filteredInvoices = useMemo(() => {
    return yearInvoices
      .filter((inv) => {
        if (selectedMonth !== 'all') {
          const mIdx = parseReceiptMonthIndex(inv.date);
          if (String(mIdx) !== selectedMonth) return false;
        }
        if (selectedCategory !== 'all' && inv.category !== selectedCategory) {
          return false;
        }
        if (cpfFilter === 'cpf' && !inv.inMyCpfCnpj) return false;
        if (cpfFilter === 'sem' && inv.inMyCpfCnpj) return false;
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  }, [yearInvoices, selectedMonth, selectedCategory, cpfFilter]);

  const groupedByMonth = useMemo(() => {
    const map = new Map<number, {monthIndex: number; total: number; items: PurchaseInvoice[]}>();
    for (const inv of filteredInvoices) {
      const mIdx = parseReceiptMonthIndex(inv.date);
      if (mIdx < 0) continue;
      const existing = map.get(mIdx) ?? {monthIndex: mIdx, total: 0, items: []};
      existing.total += inv.amount;
      existing.items.push(inv);
      map.set(mIdx, existing);
    }
    return Array.from(map.values()).sort((a, b) => b.monthIndex - a.monthIndex);
  }, [filteredInvoices]);

  return (
    <div className="space-y-6">
      {/* Cabeçalho + CTA principal */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            Compras com nota ({referenceYear})
          </h1>
          <p className="mt-1 text-base text-slate-600">
            Guarde suas notas pelo QR code, por foto ou pelos dois.
          </p>
        </div>

        <div className="flex shrink-0 flex-col gap-2">
          <button
            type="button"
            onClick={() => openScanner('camera')}
            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-[#6D28D9] px-5 py-3 text-base font-bold text-white shadow-sm transition-colors hover:bg-[#5B21B6] whitespace-nowrap"
          >
            <QrCode className="h-5 w-5" aria-hidden="true" />
            <span>Ler QR code da nota</span>
          </button>
          <button
            type="button"
            onClick={() => openScanner('gallery')}
            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border border-violet-300 bg-white px-5 py-3 text-base font-bold text-[#5B21B6] transition-colors hover:bg-violet-50 whitespace-nowrap"
          >
            <Camera className="h-5 w-5" aria-hidden="true" />
            <span>Guardar foto da nota</span>
          </button>
        </div>
      </div>

      {/* Formulário de confirmação após leitura do QR */}
      {draftQr && (
        <section
          aria-labelledby="new-invoice-form-title"
          className="rounded-3xl border-2 border-[#6D28D9] bg-white p-5 shadow-md sm:p-6"
        >
          <div className="flex items-start justify-between gap-3 border-b border-[#E9E5F2] pb-4">
            <div>
              <h2 id="new-invoice-form-title" className="text-xl font-extrabold text-slate-900">
                Confirmar compra com nota
              </h2>
              <p className="mt-0.5 text-sm text-slate-600">
                {isChaveInterna(draftQr.chave)
                  ? draftQr.qrUrl
                    ? 'Nota guardada pelo link'
                    : 'Nota guardada só com a foto'
                  : `${draftQr.decoded.modeloLabel} · ${draftQr.decoded.uf} · Nº ${draftQr.decoded.numero} (Série ${draftQr.decoded.serie})`}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setDraftQr(null);
                setFormError('');
                setAiFeedback(null);
              }}
              aria-label="Cancelar registro da nota"
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          {isChaveInterna(draftQr.chave) ? (
            <div className="mt-4 rounded-2xl bg-[#FAF9FC] p-4 text-sm text-slate-700 space-y-1">
              {draftQr.qrUrl && (
                <p className="break-all">
                  <strong>Link:</strong> {draftQr.qrUrl}
                </p>
              )}
              <p>Sem a chave, o app não identifica a loja. Confira o valor e a data na nota.</p>
            </div>
          ) : (
          <div className="mt-4 rounded-2xl bg-[#FAF9FC] p-4 text-sm text-slate-700 space-y-1">
            <p>
              <strong>Emitente:</strong>{' '}
              {supplierAliases[draftQr.decoded.cnpjRaw]
                ? `${supplierAliases[draftQr.decoded.cnpjRaw]} (${draftQr.decoded.cnpjFormatado})`
                : draftQr.decoded.cnpjFormatado}
            </p>
            <p className="break-all font-mono text-xs text-slate-600">
              <strong className="font-sans text-sm text-slate-700">Chave:</strong> {draftQr.chave}
            </p>
          </div>
          )}

          {fromContingencyQR && (
            <p className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-sm font-semibold text-emerald-800">
              Valor preenchido automaticamente pelo QR de contingência offline. Confira antes de salvar.
            </p>
          )}

          <form onSubmit={handleSaveDraft} className="mt-4 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="min-w-0">
                <label htmlFor="inv-amount" className="block text-base font-bold text-slate-800">
                  Valor total da nota (R$)
                </label>
                <div className="mt-1.5 flex flex-wrap gap-2">
                  <input
                    ref={amountInputRef}
                    id="inv-amount"
                    type="text"
                    inputMode="decimal"
                    value={amountStr}
                    onChange={(e) => {
                      setAmountStr(e.target.value);
                      if (formError) setFormError('');
                    }}
                    placeholder="Ex.: 148,90"
                    className="min-h-[48px] flex-1 min-w-[140px] rounded-2xl border border-slate-300 px-4 text-lg font-bold text-slate-900 font-mono-nums focus:border-[#6D28D9] focus:outline-none focus:ring-2 focus:ring-violet-200"
                  />
                  <button
                    type="button"
                    disabled={aiReading}
                    onClick={handleClickReadPhotoValue}
                    className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-2xl border border-violet-300 bg-violet-50 px-3.5 py-2 text-sm font-bold text-[#5B21B6] hover:bg-violet-100 disabled:opacity-60"
                  >
                    {aiReading ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        <span>Lendo foto...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-4 w-4" aria-hidden="true" />
                        <span>Ler valor da foto</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="min-w-0">
                <label htmlFor="inv-date" className="block text-base font-bold text-slate-800">
                  Data da compra
                </label>
                <input
                  id="inv-date"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="mt-1.5 min-h-[48px] w-full rounded-2xl border border-slate-300 px-4 text-base font-semibold text-slate-900 focus:border-[#6D28D9] focus:outline-none focus:ring-2 focus:ring-violet-200"
                />
              </div>
            </div>

            {aiFeedback && (
              <p
                role="status"
                className={`rounded-xl px-3.5 py-2 text-sm font-semibold ${
                  aiFeedback.type === 'success'
                    ? 'border border-emerald-200 bg-emerald-50 text-emerald-800'
                    : 'border border-amber-200 bg-amber-50 text-amber-800'
                }`}
              >
                {aiFeedback.text}
              </p>
            )}

            <div>
              <span className="block text-base font-bold text-slate-800">Categoria</span>
              <div className="mt-2 flex flex-wrap gap-2">
                {PURCHASE_CATEGORIES.map((cat) => {
                  const active = category === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setCategory(cat.id)}
                      className={`min-h-[44px] rounded-2xl border px-4 py-2 text-sm font-bold transition-colors ${
                        active
                          ? 'border-[#6D28D9] bg-[#6D28D9] text-white'
                          : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {cat.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded-2xl bg-[#FAF9FC] p-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-base font-bold text-slate-900">Nota no meu CPF/CNPJ?</p>
                  <p className="text-sm text-slate-600">
                    Só notas com o seu CPF ou CNPJ entram no cálculo de crédito do simulador.
                  </p>
                </div>
                <div className="flex gap-2 shrink-0" role="radiogroup" aria-label="Nota no meu CPF ou CNPJ">
                  <button
                    type="button"
                    role="radio"
                    aria-checked={inMyCpfCnpj}
                    onClick={() => setInMyCpfCnpj(true)}
                    className={`min-h-[44px] min-w-[76px] rounded-xl border px-4 text-sm font-bold ${
                      inMyCpfCnpj
                        ? 'border-emerald-600 bg-emerald-600 text-white'
                        : 'border-slate-300 bg-white text-slate-700'
                    }`}
                  >
                    Sim
                  </button>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={!inMyCpfCnpj}
                    onClick={() => setInMyCpfCnpj(false)}
                    className={`min-h-[44px] min-w-[76px] rounded-xl border px-4 text-sm font-bold ${
                      !inMyCpfCnpj
                        ? 'border-slate-800 bg-slate-800 text-white'
                        : 'border-slate-300 bg-white text-slate-700'
                    }`}
                  >
                    Não
                  </button>
                </div>
              </div>
            </div>

            {/* Foto opcional do cupom */}
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => photoAttachInputRef.current?.click()}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50"
              >
                <Camera className="h-4 w-4 text-[#6D28D9]" aria-hidden="true" />
                <span>{photoDataUrl ? 'Trocar foto do cupom' : 'Anexar foto (opcional)'}</span>
              </button>

              {photoDataUrl && (
                <div className="flex items-center gap-2">
                  <img
                    src={photoDataUrl}
                    alt="Prévia da foto da nota"
                    className="h-12 w-12 rounded-xl border border-slate-200 object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => setPhotoDataUrl(undefined)}
                    className="min-h-[40px] rounded-xl px-2.5 text-xs font-bold text-red-600 hover:bg-red-50"
                  >
                    Remover foto
                  </button>
                </div>
              )}

              <input
                ref={photoAttachInputRef}
                type="file"
                accept="image/*"
                onChange={(e) => void handleAttachPhoto(e, false)}
                className="sr-only"
                aria-label="Anexar foto opcional da nota"
              />
              <input
                ref={photoAiInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={(e) => void handleAttachPhoto(e, true)}
                className="sr-only"
                aria-label="Selecionar foto do cupom para ler o valor com IA"
              />
            </div>

            {formError && (
              <p role="alert" className="text-sm font-bold text-red-600">
                {formError}
              </p>
            )}

            <div className="flex flex-wrap gap-3 border-t border-[#E9E5F2] pt-4">
              <button
                type="button"
                onClick={() => setDraftQr(null)}
                className="min-h-[48px] rounded-2xl border border-slate-300 bg-white px-5 py-2.5 text-base font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-2xl bg-[#6D28D9] px-6 py-2.5 text-base font-bold text-white hover:bg-[#5B21B6]"
              >
                <Check className="h-5 w-5" aria-hidden="true" />
                <span>Confirmar e salvar</span>
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Resumo do ano */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="min-w-0 rounded-3xl border border-[#E9E5F2] bg-white p-4 shadow-sm sm:p-5">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Total em notas</p>
          <p className="mt-1 text-xl font-extrabold text-slate-900 font-mono-nums sm:text-2xl">
            {formatBRL(yearTotal)}
          </p>
          <p className="mt-0.5 text-xs text-slate-600">
            {yearInvoices.length} {yearInvoices.length === 1 ? 'nota registrada' : 'notas registradas'}
          </p>
        </div>

        <div className="min-w-0 rounded-3xl border border-[#E9E5F2] bg-white p-4 shadow-sm sm:p-5">
          <p className="text-xs font-bold uppercase tracking-wide text-emerald-700">
            No meu CPF/CNPJ
          </p>
          <p className="mt-1 text-xl font-extrabold text-emerald-700 font-mono-nums sm:text-2xl">
            {formatBRL(yearCpfTotal)}
          </p>
          <p className="mt-0.5 text-xs text-slate-600">
            {yearCpfCount} {yearCpfCount === 1 ? 'nota elegível' : 'notas elegíveis'} p/ crédito
          </p>
        </div>

        <div className="min-w-0 rounded-3xl border border-[#E9E5F2] bg-white p-4 shadow-sm sm:p-5">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
            Estabelecimentos
          </p>
          <p className="mt-1 text-xl font-extrabold text-slate-900 font-mono-nums sm:text-2xl">
            {supplierGroups.length}
          </p>
          <p className="mt-0.5 text-xs text-slate-600">CNPJs diferentes</p>
        </div>

        <div className="min-w-0 rounded-3xl border border-[#E9E5F2] bg-white p-4 shadow-sm sm:p-5">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Categorias</p>
          <p className="mt-1 text-xl font-extrabold text-slate-900 font-mono-nums sm:text-2xl">
            {categoryTotals.length}
          </p>
          <p className="mt-0.5 text-xs text-slate-600">Com compras lançadas</p>
        </div>
      </section>

      {yearInvoices.length === 0 ? (
        <section className="rounded-3xl border border-[#E9E5F2] bg-white p-8 text-center shadow-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-violet-100 text-[#6D28D9]">
            <ReceiptText className="h-7 w-7" aria-hidden="true" />
          </div>
          <h2 className="mt-4 text-xl font-extrabold text-slate-900">
            Nenhuma compra com nota em {referenceYear}
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-base text-slate-600">
            Guarde as notas de material, produtos e equipamentos lendo o QR code ou tirando uma foto.
          </p>
          <button
            type="button"
            onClick={() => openScanner('camera')}
            className="mt-5 inline-flex min-h-[48px] items-center gap-2 rounded-2xl bg-[#6D28D9] px-5 py-2.5 text-base font-bold text-white hover:bg-[#5B21B6]"
          >
            <QrCode className="h-5 w-5" aria-hidden="true" />
            <span>Ler primeiro QR code</span>
          </button>
        </section>
      ) : (
        <>
          {/* Totais por categoria e por estabelecimento (CNPJ) */}
          <div className="grid gap-5 lg:grid-cols-2">
            <section className="min-w-0 rounded-3xl border border-[#E9E5F2] bg-white p-5 shadow-sm">
              <h2 className="text-lg font-extrabold text-slate-900">Total por categoria</h2>
              <div className="mt-4 space-y-3">
                {categoryTotals.map((cat) => {
                  const pct = yearTotal > 0 ? Math.round((cat.total / yearTotal) * 100) : 0;
                  return (
                    <div key={cat.id}>
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-bold text-slate-800">
                          {cat.label}{' '}
                          <span className="font-normal text-slate-500">({cat.count})</span>
                        </span>
                        <span className="font-extrabold text-slate-900 font-mono-nums">
                          {formatBRL(cat.total)}
                        </span>
                      </div>
                      <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full"
                          style={{width: `${Math.max(4, pct)}%`, backgroundColor: cat.color}}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="min-w-0 rounded-3xl border border-[#E9E5F2] bg-white p-5 shadow-sm">
              <div className="flex items-center gap-2">
                <Store className="h-5 w-5 text-[#6D28D9]" aria-hidden="true" />
                <h2 className="text-lg font-extrabold text-slate-900">
                  Total por estabelecimento (CNPJ)
                </h2>
              </div>
              <p className="mt-0.5 text-xs text-slate-500">
                Dê um apelido para lembrar o nome da loja sempre que aparecer esse CNPJ.
              </p>

              <ul className="mt-4 divide-y divide-[#E9E5F2]">
                {supplierGroups.map((sup) => {
                  const alias = supplierAliases[sup.cnpjRaw] ?? '';
                  const isEditing = editingAliasCnpj === sup.cnpjRaw;

                  return (
                    <li key={sup.cnpjRaw} className="py-3 first:pt-0 last:pb-0">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-slate-900">
                            {alias || sup.cnpjFormatado}
                          </p>
                          <p className="text-xs text-slate-500">
                            {alias ? `${sup.cnpjFormatado} · ` : ''}
                            {sup.uf} · {sup.count} {sup.count === 1 ? 'nota' : 'notas'}
                          </p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-sm font-extrabold text-slate-900 font-mono-nums">
                            {formatBRL(sup.total)}
                          </span>
                          {!isEditing && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingAliasCnpj(sup.cnpjRaw);
                                setAliasInput(alias);
                              }}
                              aria-label={`Dar apelido para CNPJ ${sup.cnpjFormatado}`}
                              className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-slate-200 px-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                            >
                              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>{alias ? 'Editar' : 'Apelido'}</span>
                            </button>
                          )}
                        </div>
                      </div>

                      {isEditing && (
                        <div className="mt-2.5 flex flex-wrap gap-2">
                          <input
                            type="text"
                            value={aliasInput}
                            onChange={(e) => setAliasInput(e.target.value)}
                            placeholder="Ex.: Atacadão da Limpeza"
                            aria-label={`Apelido para ${sup.cnpjFormatado}`}
                            className="min-h-[40px] flex-1 min-w-[160px] rounded-xl border border-slate-300 px-3 text-sm text-slate-900"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              onSaveSupplierAlias(sup.cnpjRaw, aliasInput.trim());
                              setEditingAliasCnpj(null);
                            }}
                            className="min-h-[40px] rounded-xl bg-[#6D28D9] px-3.5 text-xs font-bold text-white hover:bg-[#5B21B6]"
                          >
                            Salvar
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingAliasCnpj(null)}
                            className="min-h-[40px] rounded-xl border border-slate-300 px-3 text-xs font-semibold text-slate-600"
                          >
                            Cancelar
                          </button>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          </div>

          {/* Filtros */}
          <section className="rounded-3xl border border-[#E9E5F2] bg-white p-5 shadow-sm">
            <h2 className="text-lg font-extrabold text-slate-900">Filtrar notas</h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              <div>
                <label htmlFor="inv-filter-month" className="block text-sm font-semibold text-slate-700">
                  Mês
                </label>
                <select
                  id="inv-filter-month"
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900"
                >
                  <option value="all">Todos os meses</option>
                  {MONTH_NAMES_CAP_PT.map((name, idx) => (
                    <option key={name} value={String(idx)}>
                      {name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="inv-filter-cat" className="block text-sm font-semibold text-slate-700">
                  Categoria
                </label>
                <select
                  id="inv-filter-cat"
                  value={selectedCategory}
                  onChange={(e) => setSelectedCategory(e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900"
                >
                  <option value="all">Todas as categorias</option>
                  {PURCHASE_CATEGORIES.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="inv-filter-cpf" className="block text-sm font-semibold text-slate-700">
                  CPF/CNPJ na nota
                </label>
                <select
                  id="inv-filter-cpf"
                  value={cpfFilter}
                  onChange={(e) => setCpfFilter(e.target.value as 'all' | 'cpf' | 'sem')}
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900"
                >
                  <option value="all">Todas</option>
                  <option value="cpf">Só no meu CPF/CNPJ</option>
                  <option value="sem">Sem meu CPF/CNPJ</option>
                </select>
              </div>
            </div>
          </section>

          {/* Lista por mês */}
          {groupedByMonth.length === 0 ? (
            <div className="rounded-3xl border border-[#E9E5F2] bg-white p-8 text-center">
              <p className="text-lg font-bold text-slate-800">Nenhuma nota encontrada neste filtro</p>
              <p className="mt-1 text-sm text-slate-600">Limpe os filtros acima para ver todas as notas.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {groupedByMonth.map((group) => (
                <section
                  key={group.monthIndex}
                  className="rounded-3xl border border-[#E9E5F2] bg-white p-5 shadow-sm"
                >
                  <div className="flex items-center justify-between gap-3 border-b border-[#E9E5F2] pb-3">
                    <h3 className="text-lg font-extrabold text-slate-900">
                      {MONTH_NAMES_CAP_PT[group.monthIndex]} de {referenceYear}
                    </h3>
                    <span className="text-lg font-extrabold text-[#6D28D9] font-mono-nums">
                      {formatBRL(group.total)}
                    </span>
                  </div>

                  <ul className="divide-y divide-[#E9E5F2]">
                    {group.items.map((inv) => {
                      const semChave = isChaveInterna(inv.chave);
                      const alias = supplierAliases[inv.decoded.cnpjRaw];
                      const catMeta = PURCHASE_CATEGORY_MAP[inv.category];
                      const hasUrl = /^https?:\/\//i.test(inv.qrUrl);

                      return (
                        <li key={inv.id} className="py-4 first:pt-3 last:pb-1">
                          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <p className="text-base font-bold text-slate-900">
                                  {semChave
                                    ? inv.qrUrl
                                      ? 'Nota por link'
                                      : 'Nota por foto'
                                    : alias || inv.decoded.cnpjFormatado}
                                </p>
                                <span className="text-xs font-bold text-slate-600">
                                  · {catMeta.label}
                                </span>
                                <span
                                  className={`text-xs font-bold ${
                                    inv.inMyCpfCnpj ? 'text-emerald-700' : 'text-slate-500'
                                  }`}
                                >
                                  · {inv.inMyCpfCnpj ? 'No meu CPF/CNPJ' : 'Sem meu CPF/CNPJ'}
                                </span>
                              </div>

                              <p className="mt-0.5 text-sm text-slate-600">
                                {formatDateBR(inv.date)}
                                {semChave
                                  ? ''
                                  : ` · ${inv.decoded.modeloLabel} ${inv.decoded.uf} Nº ${inv.decoded.numero}`}
                                {alias && !semChave ? ` · CNPJ ${inv.decoded.cnpjFormatado}` : ''}
                              </p>
                              {!semChave && (
                                <p className="mt-0.5 break-all font-mono text-[11px] text-slate-500">
                                  Chave: {inv.chave}
                                </p>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-2.5 sm:justify-end">
                              <span className="text-lg font-extrabold text-slate-900 font-mono-nums">
                                {formatBRL(inv.amount)}
                              </span>

                              <div className="flex flex-wrap items-center gap-1.5">
                                {(inv.photoPath || inv.photoSignedUrl || inv.photoDataUrl) && (
                                  <button
                                    type="button"
                                    onClick={() => void handleTogglePhoto(inv)}
                                    className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-slate-200 px-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                                  >
                                    <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                                    <span>{expandedPhotoId === inv.id ? 'Ocultar foto' : 'Ver foto'}</span>
                                  </button>
                                )}

                                {hasUrl && (
                                  <a
                                    href={inv.qrUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-violet-200 bg-violet-50 px-3 text-xs font-bold text-[#5B21B6] hover:bg-violet-100"
                                  >
                                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                                    <span>{semChave ? 'Abrir link' : 'Abrir na SEFAZ'}</span>
                                  </a>
                                )}

                                {confirmDeleteId === inv.id ? (
                                  <div className="flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        onDeleteInvoice(inv.id);
                                        setConfirmDeleteId(null);
                                      }}
                                      className="min-h-[40px] rounded-xl bg-red-600 px-3 text-xs font-bold text-white hover:bg-red-700"
                                    >
                                      Excluir
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteId(null)}
                                      className="min-h-[40px] rounded-xl border border-slate-200 px-2.5 text-xs font-semibold text-slate-600"
                                    >
                                      Não
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(inv.id)}
                                    aria-label={`Excluir nota ${semChave ? '' : inv.decoded.numero} de ${formatDateBR(inv.date)}`}
                                    className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-slate-200 text-red-600 hover:bg-red-50"
                                  >
                                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>

                          {expandedPhotoId === inv.id &&
                            (freshSignedUrls[inv.id] || inv.photoSignedUrl || inv.photoDataUrl) && (
                              <div className="mt-3 rounded-2xl border border-[#E9E5F2] bg-[#FAF9FC] p-3">
                                <img
                                  src={
                                    freshSignedUrls[inv.id] || inv.photoSignedUrl || inv.photoDataUrl
                                  }
                                  alt={semChave ? 'Foto da nota' : `Foto da nota ${inv.decoded.numero}`}
                                  className="max-h-64 rounded-xl object-contain"
                                />
                              </div>
                            )}
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ))}
            </div>
          )}
        </>
      )}

      <QrScannerModal
        isOpen={scannerOpen}
        initialMode={scannerMode}
        existingInvoices={allInvoices}
        onClose={() => setScannerOpen(false)}
        onDetected={handleQrDetected}
      />
    </div>
  );
};
