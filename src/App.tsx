import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import type {Session} from '@supabase/supabase-js';
import {
  BookOpen,
  Calculator,
  FileSpreadsheet,
  Home,
  Loader2,
  Plus,
  QrCode,
  Settings as SettingsIcon,
  WifiOff,
} from 'lucide-react';
import {AppFooter} from './components/AppFooter';
import {ComprasComNotaView} from './components/ComprasComNotaView';
import {DashboardView} from './components/DashboardView';
import {ExtratoChartsView} from './components/ExtratoChartsView';
import {LearnView} from './components/LearnView';
import {LoginScreen} from './components/LoginScreen';
import {MigrationPromptModal} from './components/MigrationPromptModal';
import {Onboarding} from './components/Onboarding';
import {PrintReport} from './components/PrintReport';
import {PWAInstallButton} from './components/PWAInstallButton';
import {ReceiptModal} from './components/ReceiptModal';
import {SettingsView} from './components/SettingsView';
import {SimulatorView} from './components/SimulatorView';
import {getProfessionMeta} from './constants/professions';
import {useOnlineStatus} from './hooks/usePWAInstall';
import {buildDemoProfileAndReceipts} from './services/demoData';
import {checkAndTriggerThresholdNotification, checkMonthlyReminder} from './services/notifications';
import {
  createInitialAppData,
  deleteAccountAndAllData,
  deleteInvoiceRecord,
  deleteReceiptRecord,
  getLegacyLocalData,
  getPendingSyncCount,
  loadUserAppData,
  migrateLegacyLocalDataToCloud,
  replaceUserCloudData,
  saveConfigRecord,
  saveInvoiceRecord,
  saveReceiptRecord,
  saveSupplierAliasForCnpj,
  signOutAndClearDevice,
  storage,
  syncPendingOperations,
} from './services/storage';
import {supabase} from './lib/supabase';
import type {
  AppData,
  AppSettings,
  AppTab,
  DemoProfileKey,
  PurchaseInvoice,
  Receipt,
  UserProfile,
} from './types';
import {calculateAnnualSummary, filterReceiptsByYear, parseReceiptYear} from './utils/calculations';
import {formatBRL, getTodayISO} from './utils/format';

const NAV_ITEMS: Array<{
  id: AppTab;
  label: string;
  mobileLabel: string;
  icon: React.ComponentType<{className?: string}>;
}> = [
  {id: 'inicio', label: 'Início', mobileLabel: 'Início', icon: Home},
  {id: 'extrato', label: 'Extrato', mobileLabel: 'Extrato', icon: FileSpreadsheet},
  {id: 'compras', label: 'Compras com nota', mobileLabel: 'Compras', icon: QrCode},
  {id: 'simulador', label: 'Simular', mobileLabel: 'Simular', icon: Calculator},
  {id: 'aprenda', label: 'Aprenda', mobileLabel: 'Aprenda', icon: BookOpen},
  {id: 'config', label: 'Ajustes', mobileLabel: 'Ajustes', icon: SettingsIcon},
];

export default function App() {
  const [authLoading, setAuthLoading] = useState(Boolean(supabase));
  const [session, setSession] = useState<Session | null>(null);
  const [dataLoading, setDataLoading] = useState(false);
  const [data, setData] = useState<AppData>(createInitialAppData);
  const [activeTab, setActiveTab] = useState<AppTab>('inicio');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingReceipt, setEditingReceipt] = useState<Receipt | null>(null);
  const [toast, setToast] = useState<string>('');
  const [showMonthlyReminderBanner, setShowMonthlyReminderBanner] = useState(false);

  const [pendingSyncCount, setPendingSyncCount] = useState(0);
  const [legacyLocalData, setLegacyLocalData] = useState<AppData | null>(null);
  const [showMigrationModal, setShowMigrationModal] = useState(false);
  const [migratingLegacy, setMigratingLegacy] = useState(false);
  const [migrationError, setMigrationError] = useState('');

  const isOnline = useOnlineStatus();
  const dataRef = useRef(data);
  dataRef.current = data;
  const promptedMigrationUserRef = useRef<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? '' : prev));
    }, 3500);
  }, []);

  // Autenticação via Supabase Auth
  useEffect(() => {
    if (!supabase) {
      setAuthLoading(false);
      return;
    }

    let mounted = true;
    supabase.auth
      .getSession()
      .then(({data: res}) => {
        if (!mounted) return;
        setSession(res.session ?? null);
        setAuthLoading(false);
      })
      .catch(() => {
        if (!mounted) return;
        setAuthLoading(false);
      });

    const {data: listener} = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession ?? null);
      setAuthLoading(false);
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  // Carrega dados da conta (Supabase ou cache offline) ao autenticar
  useEffect(() => {
    const userId = session?.user?.id;
    if (!userId) {
      storage.setActiveUser(null);
      setData(createInitialAppData());
      setPendingSyncCount(0);
      setShowMigrationModal(false);
      return;
    }

    let cancelled = false;
    setDataLoading(true);
    storage.setActiveUser(userId);

    const legacy = getLegacyLocalData();
    setLegacyLocalData(legacy);

    loadUserAppData(userId)
      .then(({data: loadedData, fromCache}) => {
        if (cancelled) return;
        setData(loadedData);
        setPendingSyncCount(getPendingSyncCount(userId));
        setDataLoading(false);

        if (fromCache && !navigator.onLine) {
          showToast('Modo offline: mostrando dados salvos neste aparelho.');
        }

        if (legacy && promptedMigrationUserRef.current !== userId) {
          promptedMigrationUserRef.current = userId;
          setShowMigrationModal(true);
        }
      })
      .catch(() => {
        if (cancelled) return;
        setData(storage.load());
        setDataLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [session?.user?.id, showToast]);

  // Mantém o localStorage atualizado apenas como cache offline da conta ativa
  useEffect(() => {
    if (!session?.user?.id || dataLoading) return;
    storage.setActiveUser(session.user.id);
    storage.save(data);
  }, [data, session?.user?.id, dataLoading]);

  // Sincroniza alterações feitas offline quando a internet voltar
  useEffect(() => {
    const userId = session?.user?.id;
    if (!userId || !isOnline || dataLoading) return;

    const pending = getPendingSyncCount(userId);
    if (pending === 0) return;

    syncPendingOperations(userId)
      .then(async ({syncedCount, remainingCount}) => {
        setPendingSyncCount(remainingCount);
        if (syncedCount > 0) {
          const refreshed = await loadUserAppData(userId);
          setData(refreshed.data);
          showToast('Alterações offline enviadas para sua conta!');
        }
      })
      .catch(() => {
        // Mantém na fila para a próxima tentativa
      });
  }, [isOnline, session?.user?.id, dataLoading, showToast]);

  const summary = useMemo(
    () => calculateAnnualSummary(data.receipts, data.settings, data.profile),
    [data.receipts, data.settings, data.profile]
  );

  const yearReceipts = useMemo(
    () => filterReceiptsByYear(data.receipts, data.settings.referenceYear),
    [data.receipts, data.settings.referenceYear]
  );

  const yearInvoices = useMemo(
    () =>
      data.invoices.filter(
        (inv) => parseReceiptYear(inv.date) === data.settings.referenceYear
      ),
    [data.invoices, data.settings.referenceYear]
  );

  const sortedRecentReceipts = useMemo(() => {
    return [...yearReceipts]
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
      .slice(0, 4);
  }, [yearReceipts]);

  const lastReceipt = useMemo(() => {
    if (data.receipts.length === 0) return null;
    return [...data.receipts].sort(
      (a, b) => b.createdAt.localeCompare(a.createdAt) || b.date.localeCompare(a.date)
    )[0];
  }, [data.receipts]);

  // Verifica notificações de 70%, 90%, 100% e lembrete mensal
  useEffect(() => {
    const userId = session?.user?.id;
    if (!userId || dataLoading || !data.profile.onboardingCompleted) return;
    checkAndTriggerThresholdNotification(summary, data.settings, (yearKey, threshold) => {
      const current = dataRef.current.settings.notifiedThresholds[yearKey] ?? [];
      if (current.includes(threshold)) return;
      const nextSettings: AppSettings = {
        ...dataRef.current.settings,
        notifiedThresholds: {
          ...dataRef.current.settings.notifiedThresholds,
          [yearKey]: [...current, threshold],
        },
      };
      setData((prev) => ({...prev, settings: nextSettings}));
      void saveConfigRecord(userId, {
        profile: dataRef.current.profile,
        settings: nextSettings,
        supplierAliases: dataRef.current.supplierAliases,
      });
    });
  }, [summary, data.profile.onboardingCompleted, data.settings, session?.user?.id, dataLoading]);

  useEffect(() => {
    const userId = session?.user?.id;
    if (!userId || dataLoading || !data.profile.onboardingCompleted) return;
    const shouldShow = checkMonthlyReminder(data.settings, (monthKey) => {
      const nextSettings: AppSettings = {
        ...dataRef.current.settings,
        lastReminderMonthKey: monthKey,
      };
      setData((prev) => ({...prev, settings: nextSettings}));
      void saveConfigRecord(userId, {
        profile: dataRef.current.profile,
        settings: nextSettings,
        supplierAliases: dataRef.current.supplierAliases,
      });
    });
    if (shouldShow) {
      setShowMonthlyReminderBanner(true);
    }
  }, [data.profile.onboardingCompleted, data.settings, session?.user?.id, dataLoading]);

  const handleNavigate = (tab: AppTab) => {
    setActiveTab(tab);
    window.scrollTo({top: 0, behavior: 'instant' as ScrollBehavior});
  };

  const handleCompleteOnboarding = (profile: UserProfile) => {
    const userId = session?.user?.id;
    setData((prev) => ({
      ...prev,
      profile,
    }));
    if (userId) {
      void saveConfigRecord(userId, {
        profile,
        settings: dataRef.current.settings,
        supplierAliases: dataRef.current.supplierAliases,
      }).then(() => setPendingSyncCount(getPendingSyncCount(userId)));
    }
    handleNavigate('inicio');
  };

  const handleLoadDemo = async (key: DemoProfileKey) => {
    const userId = session?.user?.id;
    const demo = buildDemoProfileAndReceipts(key, data.settings.referenceYear);
    const nextData: AppData = {
      ...dataRef.current,
      profile: demo.profile,
      receipts: demo.receipts,
      invoices: demo.invoices,
      supplierAliases: {
        ...dataRef.current.supplierAliases,
        ...demo.supplierAliases,
      },
    };
    setData(nextData);
    handleNavigate('inicio');

    if (userId) {
      try {
        const saved = await replaceUserCloudData(userId, nextData);
        setData(saved);
        setPendingSyncCount(getPendingSyncCount(userId));
        showToast(`Exemplo "${demo.profile.name}" carregado na sua conta!`);
      } catch {
        showToast(`Exemplo "${demo.profile.name}" carregado localmente!`);
      }
    } else {
      showToast(`Exemplo "${demo.profile.name}" carregado com sucesso!`);
    }
  };

  const handleSaveReceipt = (
    payload: Omit<Receipt, 'id' | 'createdAt'>,
    existingId?: string
  ) => {
    const userId = session?.user?.id;
    let targetReceipt: Receipt;

    if (existingId) {
      const existing = data.receipts.find((r) => r.id === existingId);
      targetReceipt = {
        id: existingId,
        createdAt: existing?.createdAt ?? new Date().toISOString(),
        ...payload,
      };
      setData((prev) => ({
        ...prev,
        receipts: prev.receipts.map((r) => (r.id === existingId ? targetReceipt : r)),
      }));
      showToast('Lançamento atualizado!');
    } else {
      targetReceipt = {
        ...payload,
        id:
          typeof crypto !== 'undefined' && crypto.randomUUID
            ? crypto.randomUUID()
            : `rec-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        createdAt: new Date().toISOString(),
      };
      setData((prev) => ({
        ...prev,
        receipts: [targetReceipt, ...prev.receipts],
      }));
      showToast(`Recebimento de ${formatBRL(payload.amount)} salvo!`);
    }

    if (userId) {
      void Promise.all([
        saveReceiptRecord(userId, targetReceipt),
        saveConfigRecord(userId, {
          profile: dataRef.current.profile,
          settings: dataRef.current.settings,
          supplierAliases: dataRef.current.supplierAliases,
          lastReceipt: targetReceipt,
        }),
      ]).then(() => setPendingSyncCount(getPendingSyncCount(userId)));
    }

    setModalOpen(false);
    setEditingReceipt(null);
  };

  const handleRepeatLastReceipt = () => {
    if (!lastReceipt) return;
    const userId = session?.user?.id;
    const repeated: Receipt = {
      id:
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `rec-${Date.now()}`,
      amount: lastReceipt.amount,
      date: getTodayISO(),
      paymentMethod: lastReceipt.paymentMethod,
      client: lastReceipt.client,
      service: lastReceipt.service,
      createdAt: new Date().toISOString(),
    };
    setData((prev) => ({
      ...prev,
      receipts: [repeated, ...prev.receipts],
    }));
    if (userId) {
      void Promise.all([
        saveReceiptRecord(userId, repeated),
        saveConfigRecord(userId, {
          profile: dataRef.current.profile,
          settings: dataRef.current.settings,
          supplierAliases: dataRef.current.supplierAliases,
          lastReceipt: repeated,
        }),
      ]).then(() => setPendingSyncCount(getPendingSyncCount(userId)));
    }
    showToast(`Repetido: ${repeated.service} (${formatBRL(repeated.amount)})`);
  };

  const handleDeleteReceipt = (id: string) => {
    const userId = session?.user?.id;
    setData((prev) => ({
      ...prev,
      receipts: prev.receipts.filter((r) => r.id !== id),
    }));
    if (userId) {
      void deleteReceiptRecord(userId, id).then(() =>
        setPendingSyncCount(getPendingSyncCount(userId))
      );
    }
    showToast('Lançamento excluído.');
  };

  const handleAddInvoice = async (
    payload: Omit<PurchaseInvoice, 'id' | 'createdAt'>
  ): Promise<{ok: boolean; error?: string}> => {
    const existing = data.invoices.find((inv) => inv.chave === payload.chave);
    if (existing) {
      const [, mm, dd] = existing.date.split('-');
      const ddmm = dd && mm ? `${dd}/${mm}` : existing.date;
      return {ok: false, error: `Essa nota já foi registrada em ${ddmm}`};
    }

    const created: PurchaseInvoice = {
      ...payload,
      id:
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `inv-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      createdAt: new Date().toISOString(),
    };

    const userId = session?.user?.id;
    if (userId) {
      try {
        const alias = dataRef.current.supplierAliases[created.decoded.cnpjRaw];
        const res = await saveInvoiceRecord(userId, created, alias);
        setPendingSyncCount(getPendingSyncCount(userId));
        if (res.duplicateError) {
          return {ok: false, error: res.duplicateError};
        }
        setData((prev) => ({
          ...prev,
          invoices: [res.invoice, ...prev.invoices],
        }));
        showToast(
          res.synced
            ? `Nota de ${formatBRL(payload.amount)} salva!`
            : `Nota salva offline (${formatBRL(payload.amount)}). Será sincronizada depois.`
        );
        return {ok: true};
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Erro ao salvar a nota na sua conta.',
        };
      }
    }

    setData((prev) => ({
      ...prev,
      invoices: [created, ...prev.invoices],
    }));
    showToast(`Nota de ${formatBRL(payload.amount)} salva!`);
    return {ok: true};
  };

  const handleDeleteInvoice = (id: string) => {
    const target = data.invoices.find((inv) => inv.id === id);
    const userId = session?.user?.id;
    setData((prev) => ({
      ...prev,
      invoices: prev.invoices.filter((inv) => inv.id !== id),
    }));
    if (userId && target) {
      void deleteInvoiceRecord(userId, target).then(() =>
        setPendingSyncCount(getPendingSyncCount(userId))
      );
    }
    showToast('Nota excluída.');
  };

  const handleSaveSupplierAlias = (cnpjRaw: string, alias: string) => {
    const userId = session?.user?.id;
    const nextAliases = {...dataRef.current.supplierAliases};
    if (alias) {
      nextAliases[cnpjRaw] = alias;
    } else {
      delete nextAliases[cnpjRaw];
    }
    setData((prev) => ({
      ...prev,
      supplierAliases: nextAliases,
    }));
    if (userId) {
      void Promise.all([
        saveConfigRecord(userId, {
          profile: dataRef.current.profile,
          settings: dataRef.current.settings,
          supplierAliases: nextAliases,
          lastReceipt,
        }),
        saveSupplierAliasForCnpj(cnpjRaw, alias),
      ]).then(() => setPendingSyncCount(getPendingSyncCount(userId)));
    }
    showToast(alias ? `Apelido "${alias}" salvo!` : 'Apelido removido.');
  };

  const handleUpdateProfile = (profile: UserProfile) => {
    const userId = session?.user?.id;
    setData((prev) => ({...prev, profile}));
    if (userId) {
      void saveConfigRecord(userId, {
        profile,
        settings: dataRef.current.settings,
        supplierAliases: dataRef.current.supplierAliases,
      }).then(() => setPendingSyncCount(getPendingSyncCount(userId)));
    }
  };

  const handleUpdateSettings = (settings: AppSettings) => {
    const userId = session?.user?.id;
    setData((prev) => ({...prev, settings}));
    if (userId) {
      void saveConfigRecord(userId, {
        profile: dataRef.current.profile,
        settings,
        supplierAliases: dataRef.current.supplierAliases,
      }).then(() => setPendingSyncCount(getPendingSyncCount(userId)));
    }
  };

  const handleRestoreBackup = async (restored: AppData) => {
    const userId = session?.user?.id;
    setData(restored);
    setActiveTab('inicio');
    if (userId) {
      try {
        const saved = await replaceUserCloudData(userId, restored);
        setData(saved);
        setPendingSyncCount(getPendingSyncCount(userId));
        showToast('Dados restaurados e salvos na sua conta!');
        return;
      } catch {
        showToast('Dados restaurados localmente.');
        return;
      }
    }
    showToast('Dados restaurados do backup!');
  };

  const handleWipeAllData = async () => {
    const userId = session?.user?.id;
    const emptyData = createInitialAppData();
    storage.clear();
    setData(emptyData);
    setActiveTab('inicio');
    if (userId) {
      try {
        await replaceUserCloudData(userId, emptyData);
        setPendingSyncCount(0);
      } catch {
        // ignore offline errors
      }
    }
  };

  const handleConfirmMigration = async () => {
    const userId = session?.user?.id;
    if (!userId) return;
    setMigratingLegacy(true);
    setMigrationError('');
    try {
      const merged = await migrateLegacyLocalDataToCloud(userId);
      setData(merged);
      setLegacyLocalData(null);
      setShowMigrationModal(false);
      setPendingSyncCount(getPendingSyncCount(userId));
      showToast('Dados antigos enviados para sua conta!');
    } catch (err) {
      setMigrationError(
        err instanceof Error
          ? err.message
          : 'Não foi possível enviar agora. Verifique sua conexão e tente novamente.'
      );
    } finally {
      setMigratingLegacy(false);
    }
  };

  const handleSignOutAndClearDevice = async () => {
    const userId = session?.user?.id;
    if (userId) {
      await signOutAndClearDevice(userId);
    }
    setSession(null);
    setData(createInitialAppData());
    setActiveTab('inicio');
    promptedMigrationUserRef.current = null;
  };

  const handleDeleteAccount = async () => {
    const userId = session?.user?.id;
    if (!userId) return;
    await deleteAccountAndAllData(userId);
    setSession(null);
    setData(createInitialAppData());
    setLegacyLocalData(null);
    setActiveTab('inicio');
    promptedMigrationUserRef.current = null;
  };

  if (authLoading || dataLoading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#FAF9FC] px-4 text-slate-800">
        <Loader2 className="h-9 w-9 animate-spin text-[#6D28D9]" aria-hidden="true" />
        <p className="mt-3 text-base font-bold">
          {authLoading ? 'Verificando sua conta...' : 'Carregando seus dados...'}
        </p>
      </div>
    );
  }

  if (!session) {
    return <LoginScreen />;
  }

  if (!data.profile.onboardingCompleted) {
    return (
      <>
        <Onboarding
          initialProfile={data.profile}
          referenceYear={data.settings.referenceYear}
          onComplete={handleCompleteOnboarding}
          onLoadDemo={handleLoadDemo}
        />
        <MigrationPromptModal
          legacyData={showMigrationModal ? legacyLocalData : null}
          migrating={migratingLegacy}
          errorMsg={migrationError}
          onConfirmMigrate={handleConfirmMigration}
          onKeepLocal={() => setShowMigrationModal(false)}
        />
      </>
    );
  }

  const profMeta = getProfessionMeta(data.profile.profession);

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#FAF9FC] text-slate-900">
      {/* Versão imprimível (visível somente no print / PDF) */}
      <PrintReport
        profile={data.profile}
        summary={summary}
        yearReceipts={yearReceipts}
        yearInvoices={yearInvoices}
        supplierAliases={data.supplierAliases}
      />

      <div className="no-print pb-24 md:pb-10">
        {/* Top Bar (3 zonas no desktop; compacto e não fixo no mobile) */}
        <header className="border-b border-[#E9E5F2] bg-white">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-4 py-3 sm:px-6">
            {/* Zona 1: Brand wordmark */}
            <button
              type="button"
              onClick={() => handleNavigate('inicio')}
              className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0"
            >
              <img src={`${import.meta.env.BASE_URL}icon.svg`} alt="" className="h-8 w-8 rounded-lg" />
              <span className="text-lg font-extrabold tracking-tight text-slate-900">
                Tô Dentro do Limite
              </span>
            </button>

            {/* Zona 2: Nav links (desktop) */}
            <nav aria-label="Navegação principal" className="hidden md:flex items-center gap-6">
              {NAV_ITEMS.map((item) => {
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavigate(item.id)}
                    aria-current={active ? 'page' : undefined}
                    className={`min-h-[40px] px-1 text-sm font-bold whitespace-nowrap shrink-0 transition-colors ${
                      active
                        ? 'border-b-2 border-[#6D28D9] text-[#6D28D9]'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </nav>

            {/* Zona 3: 1 ação primária (desktop) / instalar no mobile se disponível */}
            <div className="flex items-center gap-2 shrink-0">
              <div className="md:hidden">
                <PWAInstallButton variant="compact" />
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingReceipt(null);
                  setModalOpen(true);
                }}
                className="hidden md:inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#6D28D9] px-4 py-2 text-sm font-bold text-white transition-colors hover:bg-[#5B21B6] whitespace-nowrap shrink-0"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Lançar</span>
              </button>
            </div>
          </div>
        </header>

        {/* Indicador offline */}
        {!isOnline && (
          <div
            role="status"
            className="border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-center text-sm font-semibold text-amber-900"
          >
            <WifiOff className="mr-1.5 inline h-4 w-4" aria-hidden="true" />
            Você está sem internet. Seus dados continuam salvos aqui, mas a leitura com IA precisa de conexão.
          </div>
        )}

        {/* Toast de confirmação */}
        {toast && (
          <div
            role="status"
            aria-live="polite"
            className="mx-auto mt-4 max-w-6xl px-4 sm:px-6"
          >
            <div className="rounded-2xl bg-slate-900 px-4 py-3 text-sm font-bold text-white shadow-md">
              {toast}
            </div>
          </div>
        )}

        <main className="mx-auto max-w-6xl px-4 pt-6 sm:px-6">
          {activeTab === 'inicio' && (
            <DashboardView
              profile={data.profile}
              summary={summary}
              lastReceipt={lastReceipt}
              recentReceipts={sortedRecentReceipts}
              showMonthlyReminderBanner={showMonthlyReminderBanner}
              onDismissReminder={() => setShowMonthlyReminderBanner(false)}
              onOpenNewReceipt={() => {
                setEditingReceipt(null);
                setModalOpen(true);
              }}
              onRepeatLastReceipt={handleRepeatLastReceipt}
              onNavigate={handleNavigate}
              onLoadDemo={handleLoadDemo}
            />
          )}

          {activeTab === 'extrato' && (
            <ExtratoChartsView
              profile={data.profile}
              summary={summary}
              yearReceipts={yearReceipts}
              yearInvoices={yearInvoices}
              supplierAliases={data.supplierAliases}
              onEditReceipt={(r) => {
                setEditingReceipt(r);
                setModalOpen(true);
              }}
              onDeleteReceipt={handleDeleteReceipt}
            />
          )}

          {activeTab === 'compras' && (
            <ComprasComNotaView
              referenceYear={data.settings.referenceYear}
              allInvoices={data.invoices}
              yearInvoices={yearInvoices}
              supplierAliases={data.supplierAliases}
              onAddInvoice={handleAddInvoice}
              onDeleteInvoice={handleDeleteInvoice}
              onSaveSupplierAlias={handleSaveSupplierAlias}
            />
          )}

          {activeTab === 'simulador' && (
            <SimulatorView
              summary={summary}
              settings={data.settings}
              yearInvoices={yearInvoices}
            />
          )}

          {activeTab === 'aprenda' && <LearnView />}

          {activeTab === 'config' && (
            <SettingsView
              data={data}
              userEmail={session.user.email}
              pendingSyncCount={pendingSyncCount}
              hasLegacyLocalData={Boolean(legacyLocalData)}
              onUpdateProfile={handleUpdateProfile}
              onUpdateSettings={handleUpdateSettings}
              onRestoreBackup={handleRestoreBackup}
              onWipeAllData={handleWipeAllData}
              onSignOutAndClearDevice={handleSignOutAndClearDevice}
              onDeleteAccount={handleDeleteAccount}
              onOpenMigrationPrompt={() => {
                setMigrationError('');
                setShowMigrationModal(true);
              }}
            />
          )}

          <AppFooter />
        </main>

        {/* Botão flutuante + (mobile e acessível também em telas menores) */}
        <button
          type="button"
          onClick={() => {
            setEditingReceipt(null);
            setModalOpen(true);
          }}
          aria-label="Lançar recebimento"
          className="fixed right-4 bottom-[72px] z-40 flex h-14 w-14 items-center justify-center rounded-full bg-[#6D28D9] text-white shadow-lg shadow-violet-900/25 transition-transform hover:bg-[#5B21B6] active:scale-95 md:hidden"
        >
          <Plus className="h-7 w-7" aria-hidden="true" />
        </button>

        {/* Barra de navegação inferior no mobile (h-14 = 56px, dentro do teto de 15%) */}
        <nav
          aria-label="Navegação inferior"
          className="fixed right-0 bottom-0 left-0 z-40 grid h-14 grid-cols-6 border-t border-[#E9E5F2] bg-white/95 backdrop-blur-md md:hidden"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                aria-label={item.label}
                aria-current={active ? 'page' : undefined}
                className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold transition-colors ${
                  active ? 'text-[#6D28D9]' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
                <span className="whitespace-nowrap">{item.mobileLabel}</span>
              </button>
            );
          })}
        </nav>

        <ReceiptModal
          isOpen={modalOpen}
          editingReceipt={editingReceipt}
          professionServices={profMeta.defaultServices}
          onClose={() => {
            setModalOpen(false);
            setEditingReceipt(null);
          }}
          onSave={handleSaveReceipt}
        />

        <MigrationPromptModal
          legacyData={showMigrationModal ? legacyLocalData : null}
          migrating={migratingLegacy}
          errorMsg={migrationError}
          onConfirmMigrate={handleConfirmMigration}
          onKeepLocal={() => setShowMigrationModal(false)}
        />
      </div>
    </div>
  );
}
