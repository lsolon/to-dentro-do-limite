import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import type {Session} from '@supabase/supabase-js';
import {AppRouter} from './AppRouter';
import {PlanoProvider} from './contexts/PlanoContext';
import {useOnlineStatus} from './hooks/usePWAInstall';
import {checkIsAdmin, registerUserAccess} from './services/admin';
import {buildDemoProfileAndReceipts} from './services/demoData';
import {origemGuardada} from './utils/origem';
import {virarAno} from './utils/ano';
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
import {cleanAuthParamsFromBrowserUrl} from './utils/auth';
import {calculateAnnualSummary, filterReceiptsByYear, parseReceiptYear} from './utils/calculations';
import {formatBRL, getTodayISO} from './utils/format';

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

  const [anoAtual, setAnoAtual] = useState(() => Number(getTodayISO().slice(0, 4)));
  const [avisoAnoNovo, setAvisoAnoNovo] = useState<number | null>(null);
  const [pendingSyncCount, setPendingSyncCount] = useState(0);
  const [legacyLocalData, setLegacyLocalData] = useState<AppData | null>(null);
  const [showMigrationModal, setShowMigrationModal] = useState(false);
  const [migratingLegacy, setMigratingLegacy] = useState(false);
  const [migrationError, setMigrationError] = useState('');

  const [isAdmin, setIsAdmin] = useState(false);
  const [adminChecked, setAdminChecked] = useState(false);
  const [hashWantsAdmin, setHashWantsAdmin] = useState(
    () => typeof window !== 'undefined' && window.location.hash === '#admin'
  );
  const [passwordRecoveryMode, setPasswordRecoveryMode] = useState(false);

  const isOnline = useOnlineStatus();
  const dataRef = useRef(data);
  dataRef.current = data;
  const promptedMigrationUserRef = useRef<string | null>(null);
  const registeredAccessUserRef = useRef<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? '' : prev));
    }, 3500);
  }, []);

  // Autenticação via Supabase Auth (onAuthStateChange como fonte única)
  useEffect(() => {
    if (!supabase) {
      setAuthLoading(false);
      return;
    }

    let mounted = true;
    const {data: listener} = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession ?? null);
      setAuthLoading(false);

      if (event === 'PASSWORD_RECOVERY') {
        setPasswordRecoveryMode(true);
      } else if (event === 'SIGNED_OUT') {
        setPasswordRecoveryMode(false);
      }

      if (nextSession) {
        cleanAuthParamsFromBrowserUrl();
        if (window.location.hash === '#admin') {
          setHashWantsAdmin(true);
        }
      }
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  // Escuta mudanças na rota #admin
  useEffect(() => {
    const handleHashChange = () => {
      if (window.location.hash === '#admin') {
        setHashWantsAdmin(true);
      } else if (activeTab === 'admin') {
        setActiveTab('inicio');
      }
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, [activeTab]);

  // Registra acesso e verifica papel admin ao autenticar
  useEffect(() => {
    const userId = session?.user?.id;
    if (!userId) {
      setIsAdmin(false);
      setAdminChecked(false);
      registeredAccessUserRef.current = null;
      return;
    }

    let cancelled = false;
    setAdminChecked(false);

    if (registeredAccessUserRef.current !== userId) {
      registeredAccessUserRef.current = userId;
      void registerUserAccess();
    }

    checkIsAdmin()
      .then((adminFlag) => {
        if (cancelled) return;
        setIsAdmin(adminFlag);
        setAdminChecked(true);
      })
      .catch(() => {
        if (cancelled) return;
        setIsAdmin(false);
        setAdminChecked(true);
      });

    return () => {
      cancelled = true;
    };
  }, [session?.user?.id]);

  // Protege a rota #admin contra usuários comuns
  useEffect(() => {
    if (!session?.user?.id || !adminChecked) return;
    if (hashWantsAdmin || activeTab === 'admin') {
      if (!isAdmin) {
        setHashWantsAdmin(false);
        if (window.location.hash === '#admin') {
          window.history.replaceState(
            null,
            '',
            `${window.location.pathname}${window.location.search}`
          );
        }
        setActiveTab('inicio');
        showToast('Acesso restrito');
      } else if (hashWantsAdmin) {
        setHashWantsAdmin(false);
        setActiveTab('admin');
      }
    }
  }, [session?.user?.id, adminChecked, isAdmin, hashWantsAdmin, activeTab, showToast]);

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

  // Percebe a troca de ano mesmo com o app aberto ou em segundo plano
  useEffect(() => {
    const conferirAno = () => setAnoAtual(Number(getTodayISO().slice(0, 4)));
    window.addEventListener('focus', conferirAno);
    document.addEventListener('visibilitychange', conferirAno);
    return () => {
      window.removeEventListener('focus', conferirAno);
      document.removeEventListener('visibilitychange', conferirAno);
    };
  }, []);

  // Virada automática do ano. Fica antes dos avisos abaixo e atualiza dataRef na hora,
  // para que eles não gravem por cima as configurações do ano anterior.
  useEffect(() => {
    const userId = session?.user?.id;
    if (!userId || dataLoading) return;
    const nextSettings = virarAno(dataRef.current.settings, anoAtual);
    if (!nextSettings) return;
    const mudouAno = nextSettings.referenceYear !== dataRef.current.settings.referenceYear;
    dataRef.current = {...dataRef.current, settings: nextSettings};
    setData((prev) => ({...prev, settings: nextSettings}));
    // Sem cadastro concluído não grava: pode ser só uma falha ao carregar a conta
    if (!dataRef.current.profile.onboardingCompleted) return;
    if (mudouAno) setAvisoAnoNovo(nextSettings.referenceYear);
    void saveConfigRecord(userId, {
      profile: dataRef.current.profile,
      settings: nextSettings,
      supplierAliases: dataRef.current.supplierAliases,
    }).then(() => setPendingSyncCount(getPendingSyncCount(userId)));
  }, [anoAtual, data.settings, session?.user?.id, dataLoading]);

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
    if (tab === 'admin' && !isAdmin) {
      showToast('Acesso restrito');
      setActiveTab('inicio');
      return;
    }
    setActiveTab(tab);
    if (tab === 'admin') {
      if (window.location.hash !== '#admin') {
        window.history.replaceState(null, '', '#admin');
      }
    } else if (window.location.hash === '#admin') {
      window.history.replaceState(
        null,
        '',
        `${window.location.pathname}${window.location.search}`
      );
    }
    window.scrollTo({top: 0, behavior: 'instant' as ScrollBehavior});
  };

  const handleCompleteOnboarding = (profile: UserProfile) => {
    const userId = session?.user?.id;
    const origem = dataRef.current.settings.origem ?? origemGuardada();
    const settings: AppSettings = {...dataRef.current.settings, ...(origem ? {origem} : {})};
    setData((prev) => ({
      ...prev,
      profile,
      settings,
    }));
    if (userId) {
      void saveConfigRecord(userId, {
        profile,
        settings,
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
    setIsAdmin(false);
    setAdminChecked(false);
    setHashWantsAdmin(false);
    if (window.location.hash === '#admin') {
      window.history.replaceState(
        null,
        '',
        `${window.location.pathname}${window.location.search}`
      );
    }
    setActiveTab('inicio');
    promptedMigrationUserRef.current = null;
    registeredAccessUserRef.current = null;
  };

  const handleDeleteAccount = async () => {
    const userId = session?.user?.id;
    if (!userId) return;
    await deleteAccountAndAllData(userId);
    setSession(null);
    setData(createInitialAppData());
    setLegacyLocalData(null);
    setIsAdmin(false);
    setAdminChecked(false);
    setHashWantsAdmin(false);
    if (window.location.hash === '#admin') {
      window.history.replaceState(
        null,
        '',
        `${window.location.pathname}${window.location.search}`
      );
    }
    setActiveTab('inicio');
    promptedMigrationUserRef.current = null;
    registeredAccessUserRef.current = null;
  };

  const handleAdminAccessDenied = useCallback(() => {
    setIsAdmin(false);
    setHashWantsAdmin(false);
    if (window.location.hash === '#admin') {
      window.history.replaceState(
        null,
        '',
        `${window.location.pathname}${window.location.search}`
      );
    }
    setActiveTab('inicio');
    showToast('Acesso restrito');
  }, [showToast]);

  return (
    <PlanoProvider
      userId={session?.user?.id ?? null}
      isAdmin={isAdmin}
      adminChecked={adminChecked}
    >
      <AppRouter
        authLoading={authLoading}
        dataLoading={dataLoading}
        session={session}
        passwordRecoveryMode={passwordRecoveryMode}
        hashWantsAdmin={hashWantsAdmin}
        adminChecked={adminChecked}
        isAdmin={isAdmin}
        data={data}
        summary={summary}
        yearReceipts={yearReceipts}
        yearInvoices={yearInvoices}
        lastReceipt={lastReceipt}
        recentReceipts={sortedRecentReceipts}
        activeTab={activeTab}
        isOnline={isOnline}
        toast={toast}
        pendingSyncCount={pendingSyncCount}
        legacyLocalData={legacyLocalData}
        showMigrationModal={showMigrationModal}
        migratingLegacy={migratingLegacy}
        migrationError={migrationError}
        showMonthlyReminderBanner={showMonthlyReminderBanner}
        modalOpen={modalOpen}
        editingReceipt={editingReceipt}
        onNavigate={handleNavigate}
        onCompleteOnboarding={handleCompleteOnboarding}
        onLoadDemo={handleLoadDemo}
        onDismissReminder={() => setShowMonthlyReminderBanner(false)}
        onOpenNewReceipt={() => {
          setEditingReceipt(null);
          setModalOpen(true);
        }}
        onEditReceipt={(r) => {
          setEditingReceipt(r);
          setModalOpen(true);
        }}
        onCloseReceiptModal={() => {
          setModalOpen(false);
          setEditingReceipt(null);
        }}
        onSaveReceipt={handleSaveReceipt}
        onRepeatLastReceipt={handleRepeatLastReceipt}
        onDeleteReceipt={handleDeleteReceipt}
        onAddInvoice={handleAddInvoice}
        onDeleteInvoice={handleDeleteInvoice}
        onSaveSupplierAlias={handleSaveSupplierAlias}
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
        onConfirmMigration={handleConfirmMigration}
        onKeepLocalMigration={() => setShowMigrationModal(false)}
        onAdminAccessDenied={handleAdminAccessDenied}
        onPasswordRecoverySuccess={() => {
          setPasswordRecoveryMode(false);
          showToast('Nova senha salva com sucesso!');
        }}
        onPasswordRecoveryCancel={async () => {
          setPasswordRecoveryMode(false);
          await handleSignOutAndClearDevice();
        }}
      />
      {session && avisoAnoNovo !== null && (
        <div
          role="status"
          className="fixed inset-x-4 bottom-24 z-50 mx-auto max-w-md rounded-2xl border border-violet-200 bg-white p-4 shadow-xl"
        >
          <p className="text-base font-bold text-slate-900">
            Virou o ano! Agora você acompanha {avisoAnoNovo}.
          </p>
          <p className="mt-1 text-sm text-slate-600">
            A conta do limite começou de novo. O que você lançou em {avisoAnoNovo - 1} continua
            guardado: para ver, troque o ano em Ajustes.
          </p>
          <button
            type="button"
            onClick={() => setAvisoAnoNovo(null)}
            className="mt-3 min-h-[48px] w-full rounded-xl bg-[#6D28D9] px-4 text-base font-bold text-white hover:bg-[#5B21B6]"
          >
            Entendi
          </button>
        </div>
      )}
    </PlanoProvider>
  );
}
