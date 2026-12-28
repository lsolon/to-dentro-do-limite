import React, {useEffect, useState} from 'react';
import type {Session} from '@supabase/supabase-js';
import {
  BarChart3,
  BookOpen,
  Calculator,
  FileSpreadsheet,
  Home,
  Loader2,
  Lock,
  LogOut,
  Plus,
  QrCode,
  Settings as SettingsIcon,
  Shield,
  WifiOff,
} from 'lucide-react';
import {AdminPlanSegmentedControl, AdminViewAsBanner} from './components/AdminPlanViewSwitcher';
import {AdminView} from './components/AdminView';
import {AppFooter} from './components/AppFooter';
import {ComprasComNotaView} from './components/ComprasComNotaView';
import {DashboardView} from './components/DashboardView';
import {ExtratoChartsView} from './components/ExtratoChartsView';
import {LearnView} from './components/LearnView';
import {MigrationPromptModal} from './components/MigrationPromptModal';
import {Onboarding} from './components/Onboarding';
import {PrintReport} from './components/PrintReport';
import {ProUpgradeModal} from './components/ProUpgradeModal';
import {PWAInstallButton} from './components/PWAInstallButton';
import {ReceiptModal} from './components/ReceiptModal';
import {SettingsView} from './components/SettingsView';
import {SimulatorView} from './components/SimulatorView';
import {getProfessionMeta} from './constants/professions';
import {usePlano} from './contexts/PlanoContext';
import {
  ehOrigemEscolha,
  ehOrigemMotorista,
  guardarOrigem,
  lerOrigem,
  origemDaCategoria,
  origemGuardada,
  profissaoDaOrigem,
} from './utils/origem';
import {EscolhaProfissaoPage} from './pro/EscolhaProfissaoPage';
import {MotoristasLandingPage} from './pro/MotoristasLandingPage';
import {ProLandingPage} from './pro/ProLandingPage';
import {ProLoginView} from './pro/ProLoginView';
import {ProResetPasswordView} from './pro/ProResetPasswordView';
import {ProShell} from './pro/ProShell';
import type {
  AnnualSummary,
  AppData,
  AppSettings,
  AppTab,
  DemoProfileKey,
  PurchaseInvoice,
  Receipt,
  UserProfile,
} from './types';

interface FreeNavItem {
  id: AppTab;
  label: string;
  mobileLabel: string;
  icon: React.ComponentType<{className?: string}>;
  proLocked?: boolean;
  hideOnMobileBar?: boolean;
}

const FREE_NAV_ITEMS: FreeNavItem[] = [
  {id: 'inicio', label: 'Início', mobileLabel: 'Início', icon: Home},
  {
    id: 'relatorios',
    label: 'Relatórios',
    mobileLabel: 'Relatórios',
    icon: BarChart3,
    proLocked: true,
    hideOnMobileBar: true,
  },
  {id: 'extrato', label: 'Extrato', mobileLabel: 'Extrato', icon: FileSpreadsheet},
  {id: 'compras', label: 'Compras com nota', mobileLabel: 'Compras', icon: QrCode},
  {id: 'simulador', label: 'Simular', mobileLabel: 'Simular', icon: Calculator, proLocked: true},
  {id: 'aprenda', label: 'Aprenda', mobileLabel: 'Aprenda', icon: BookOpen},
  {id: 'config', label: 'Ajustes', mobileLabel: 'Ajustes', icon: SettingsIcon},
];

interface AppRouterProps {
  authLoading: boolean;
  dataLoading: boolean;
  session: Session | null;
  passwordRecoveryMode: boolean;
  hashWantsAdmin: boolean;
  adminChecked: boolean;
  isAdmin: boolean;
  data: AppData;
  summary: AnnualSummary;
  yearReceipts: Receipt[];
  yearInvoices: PurchaseInvoice[];
  lastReceipt: Receipt | null;
  recentReceipts: Receipt[];
  activeTab: AppTab;
  isOnline: boolean;
  toast: string;
  pendingSyncCount: number;
  legacyLocalData: AppData | null;
  showMigrationModal: boolean;
  migratingLegacy: boolean;
  migrationError: string;
  showMonthlyReminderBanner: boolean;
  modalOpen: boolean;
  editingReceipt: Receipt | null;
  onNavigate: (tab: AppTab) => void;
  onCompleteOnboarding: (profile: UserProfile) => void;
  onLoadDemo: (key: DemoProfileKey) => void;
  onDismissReminder: () => void;
  onOpenNewReceipt: () => void;
  onEditReceipt: (receipt: Receipt) => void;
  onCloseReceiptModal: () => void;
  onSaveReceipt: (payload: Omit<Receipt, 'id' | 'createdAt'>, existingId?: string) => void;
  onRepeatLastReceipt: () => void;
  onDeleteReceipt: (id: string) => void;
  onAddInvoice: (payload: Omit<PurchaseInvoice, 'id' | 'createdAt'>) => Promise<{ok: boolean; error?: string}>;
  onDeleteInvoice: (id: string) => void;
  onSaveSupplierAlias: (cnpjRaw: string, alias: string) => void;
  onUpdateProfile: (profile: UserProfile) => void;
  onUpdateSettings: (settings: AppSettings) => void;
  onRestoreBackup: (data: AppData) => void;
  onWipeAllData: () => void;
  onSignOutAndClearDevice: () => Promise<void>;
  onDeleteAccount: () => Promise<void>;
  onOpenMigrationPrompt: () => void;
  onConfirmMigration: () => Promise<void>;
  onKeepLocalMigration: () => void;
  onAdminAccessDenied: () => void;
  onPasswordRecoverySuccess: () => void;
  onPasswordRecoveryCancel: () => Promise<void>;
}

export const AppRouter: React.FC<AppRouterProps> = (props) => {
  const {planoVisualizado, isPro, loading: planoLoading, refreshPlano} = usePlano();
  const [unauthScreen, setUnauthScreen] = useState<'landing' | 'login'>(() =>
    typeof window !== 'undefined' && window.location.hash === '#admin' ? 'login' : 'landing'
  );
  const [loginInitialTab, setLoginInitialTab] = useState<'login' | 'signup'>('login');
  const [upgradeModalOpen, setUpgradeModalOpen] = useState(false);
  const [upgradeFeatureLabel, setUpgradeFeatureLabel] = useState<string | undefined>(undefined);
  const [signingOut, setSigningOut] = useState(false);
  const [origemDaEntrada, setOrigemDaEntrada] = useState(() =>
    typeof window !== 'undefined' ? lerOrigem(window.location.search) : null
  );

  // O botão Voltar do navegador leva de volta à página de escolha (ou à anterior).
  useEffect(() => {
    const aoVoltar = () => {
      guardarOrigem();
      setOrigemDaEntrada(lerOrigem(window.location.search));
    };
    window.addEventListener('popstate', aoVoltar);
    return () => window.removeEventListener('popstate', aoVoltar);
  }, []);

  /** Quem escolheu a profissão passa a valer com a origem da categoria (beleza-instagram…). */
  const escolherCategoria = (categoria: string) => {
    const origem = origemDaCategoria(categoria, origemDaEntrada);
    window.history.pushState(null, '', `${window.location.pathname}?origem=${origem}`);
    guardarOrigem();
    setOrigemDaEntrada(origem);
    window.scrollTo(0, 0);
  };

  const handleHeaderSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await props.onSignOutAndClearDevice();
    } catch {
      setSigningOut(false);
    }
  };

  useEffect(() => {
    if (
      props.session &&
      planoVisualizado === 'gratis' &&
      (props.activeTab === 'relatorios' || props.activeTab === 'simulador')
    ) {
      props.onNavigate('inicio');
    }
  }, [props.session, planoVisualizado, props.activeTab, props.onNavigate]);

  const openUpgradeModal = (featureLabel?: string) => {
    setUpgradeFeatureLabel(featureLabel);
    setUpgradeModalOpen(true);
  };

  const handleGoToSubscription = () => {
    setUpgradeModalOpen(false);
    props.onNavigate('config');
    window.setTimeout(() => {
      document.getElementById('assinatura-section')?.scrollIntoView({behavior: 'smooth'});
    }, 80);
  };

  if (
    props.authLoading ||
    props.dataLoading ||
    (props.session && (planoLoading || !props.adminChecked))
  ) {
    return (
      <div className="pro-theme flex min-h-screen flex-col items-center justify-center bg-[var(--pro-bg)] px-4 text-[var(--pro-text)]">
        <Loader2 className="h-9 w-9 animate-spin text-[#6D28D9]" aria-hidden="true" />
        <p className="mt-3 text-base font-semibold">
          {props.authLoading ? 'Verificando sua conta...' : 'Carregando seus dados...'}
        </p>
      </div>
    );
  }

  // Landing & Login usam o visual novo para todos
  if (!props.session) {
    if (unauthScreen === 'login') {
      return (
        <ProLoginView
          initialTab={loginInitialTab}
          onBackToLanding={() => setUnauthScreen('landing')}
        />
      );
    }
    const irParaLogin = (tab: 'login' | 'signup' = 'login') => {
      setLoginInitialTab(tab);
      setUnauthScreen('login');
      window.scrollTo(0, 0);
    };
    if (ehOrigemEscolha(origemDaEntrada)) {
      return <EscolhaProfissaoPage onEscolher={escolherCategoria} onGoToLogin={irParaLogin} />;
    }
    const Landing = ehOrigemMotorista(origemDaEntrada) ? MotoristasLandingPage : ProLandingPage;
    return <Landing onGoToLogin={irParaLogin} />;
  }

  if (props.passwordRecoveryMode) {
    return (
      <ProResetPasswordView
        userEmail={props.session.user?.email}
        onSuccess={props.onPasswordRecoverySuccess}
        onCancelToLogin={props.onPasswordRecoveryCancel}
      />
    );
  }

  if (!props.data.profile.onboardingCompleted && !(props.isAdmin && props.activeTab === 'admin')) {
    const profissaoDoAnuncio = profissaoDaOrigem(origemGuardada());
    return (
      <>
        <Onboarding
          initialProfile={
            profissaoDoAnuncio
              ? {...props.data.profile, profession: profissaoDoAnuncio}
              : props.data.profile
          }
          referenceYear={props.data.settings.referenceYear}
          onComplete={props.onCompleteOnboarding}
          onLoadDemo={props.onLoadDemo}
        />
        <MigrationPromptModal
          legacyData={props.showMigrationModal ? props.legacyLocalData : null}
          migrating={props.migratingLegacy}
          errorMsg={props.migrationError}
          onConfirmMigrate={props.onConfirmMigration}
          onKeepLocal={props.onKeepLocalMigration}
        />
      </>
    );
  }

  // Usuário Pro -> usa o visual novo inteiro
  if (isPro) {
    return (
      <ProShell
        data={props.data}
        summary={props.summary}
        yearReceipts={props.yearReceipts}
        yearInvoices={props.yearInvoices}
        lastReceipt={props.lastReceipt}
        activeTab={props.activeTab}
        isAdmin={props.isAdmin}
        isOnline={props.isOnline}
        toast={props.toast}
        userEmail={props.session.user.email}
        pendingSyncCount={props.pendingSyncCount}
        legacyLocalData={props.legacyLocalData}
        showMigrationModal={props.showMigrationModal}
        migratingLegacy={props.migratingLegacy}
        migrationError={props.migrationError}
        showMonthlyReminderBanner={props.showMonthlyReminderBanner}
        modalOpen={props.modalOpen}
        editingReceipt={props.editingReceipt}
        onNavigate={props.onNavigate}
        onDismissReminder={props.onDismissReminder}
        onOpenNewReceipt={props.onOpenNewReceipt}
        onEditReceipt={props.onEditReceipt}
        onCloseReceiptModal={props.onCloseReceiptModal}
        onSaveReceipt={props.onSaveReceipt}
        onRepeatLastReceipt={props.onRepeatLastReceipt}
        onDeleteReceipt={props.onDeleteReceipt}
        onLoadDemo={props.onLoadDemo}
        onAddInvoice={props.onAddInvoice}
        onDeleteInvoice={props.onDeleteInvoice}
        onSaveSupplierAlias={props.onSaveSupplierAlias}
        onUpdateProfile={props.onUpdateProfile}
        onUpdateSettings={props.onUpdateSettings}
        onRestoreBackup={props.onRestoreBackup}
        onWipeAllData={props.onWipeAllData}
        onSignOutAndClearDevice={props.onSignOutAndClearDevice}
        onDeleteAccount={props.onDeleteAccount}
        onOpenMigrationPrompt={props.onOpenMigrationPrompt}
        onConfirmMigration={props.onConfirmMigration}
        onKeepLocalMigration={props.onKeepLocalMigration}
        onAdminAccessDenied={props.onAdminAccessDenied}
        onPlanChanged={() => void refreshPlano()}
      />
    );
  }

  // Usuário Grátis -> mantém o visual atual intacto, com cadeado nos recursos Pro
  const profMeta = getProfessionMeta(props.data.profile.profession);
  const freeDesktopNav: FreeNavItem[] = props.isAdmin
    ? [
        ...FREE_NAV_ITEMS,
        {id: 'admin', label: 'Admin', mobileLabel: 'Admin', icon: Shield},
      ]
    : FREE_NAV_ITEMS;
  const freeMobileNav = freeDesktopNav.filter((item) => !item.hideOnMobileBar);

  const handleFreeNavClick = (item: FreeNavItem) => {
    if (item.proLocked) {
      openUpgradeModal(
        item.id === 'relatorios'
          ? 'Relatórios completos para o contador'
          : 'Simulador "E se eu passar do limite?"'
      );
      return;
    }
    props.onNavigate(item.id);
  };

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#FAF9FC] text-slate-900">
      <PrintReport
        profile={props.data.profile}
        summary={props.summary}
        yearReceipts={props.yearReceipts}
        yearInvoices={props.yearInvoices}
        supplierAliases={props.data.supplierAliases}
      />

      <div className="no-print pb-24 md:pb-10">
        <AdminViewAsBanner variant="free" />

        <header className="border-b border-[#E9E5F2] bg-white">
          <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-x-3 gap-y-2 px-3 py-2.5 sm:px-4 md:px-6">
            <button
              type="button"
              onClick={() => props.onNavigate('inicio')}
              className="flex items-center gap-2 text-left whitespace-nowrap shrink-0"
            >
              <img src={`${import.meta.env.BASE_URL}icon.svg`} alt="" className="h-7 w-7 sm:h-8 sm:w-8 rounded-lg" />
              <span className="text-sm sm:text-lg font-extrabold tracking-tight text-slate-900">
                Tô Dentro do Limite
              </span>
            </button>

            <nav aria-label="Navegação principal" className="hidden md:flex items-center gap-2.5 lg:gap-3">
              {freeDesktopNav.map((item) => {
                const active = props.activeTab === item.id;
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleFreeNavClick(item)}
                    aria-current={active ? 'page' : undefined}
                    className={`inline-flex min-h-[40px] items-center gap-1 px-0.5 text-sm font-bold whitespace-nowrap shrink-0 transition-colors ${
                      active
                        ? 'border-b-2 border-[#6D28D9] text-[#6D28D9]'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {item.id === 'admin' && <Icon className="h-4 w-4" aria-hidden="true" />}
                    <span>{item.label}</span>
                    {item.proLocked && (
                      <Lock className="h-3.5 w-3.5 text-[#6D28D9]" aria-hidden="true" />
                    )}
                  </button>
                );
              })}
            </nav>

            <div className="flex items-center gap-1.5 shrink-0">
              <AdminPlanSegmentedControl variant="free" desktopOnly />
              <PWAInstallButton variant="compact" theme="free" />
              <button
                type="button"
                onClick={props.onOpenNewReceipt}
                className="hidden md:inline-flex min-h-[38px] items-center gap-1 rounded-xl bg-[#6D28D9] px-3 py-1.5 text-sm font-bold text-white transition-colors hover:bg-[#5B21B6] whitespace-nowrap shrink-0"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Lançar</span>
              </button>
              <button
                type="button"
                disabled={signingOut}
                onClick={() => void handleHeaderSignOut()}
                aria-label="Desconectar da conta"
                title="Desconectar"
                className="inline-flex min-h-[34px] md:min-h-[38px] items-center gap-1 rounded-xl border border-[#E9E5F2] bg-white px-2 md:px-2.5 py-1.5 text-xs md:text-sm font-bold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                <LogOut className="h-3.5 w-3.5 md:h-4 md:w-4" aria-hidden="true" />
                <span>{signingOut ? 'Saindo...' : 'Sair'}</span>
              </button>
            </div>
          </div>
        </header>

        {!props.isOnline && (
          <div
            role="status"
            className="border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-center text-sm font-semibold text-amber-900"
          >
            <WifiOff className="mr-1.5 inline h-4 w-4" aria-hidden="true" />
            Você está sem internet. Seus dados continuam salvos aqui, mas a leitura com IA precisa
            de conexão.
          </div>
        )}

        {props.toast && (
          <div
            role="status"
            aria-live="polite"
            className="mx-auto mt-4 max-w-6xl px-4 sm:px-6"
          >
            <div className="rounded-2xl bg-slate-900 px-4 py-3 text-sm font-bold text-white shadow-md">
              {props.toast}
            </div>
          </div>
        )}

        <main className="mx-auto max-w-6xl px-4 pt-6 sm:px-6">
          {(props.activeTab === 'inicio' ||
            props.activeTab === 'relatorios' ||
            props.activeTab === 'simulador') && (
            <DashboardView
              profile={props.data.profile}
              summary={props.summary}
              lastReceipt={props.lastReceipt}
              recentReceipts={props.recentReceipts}
              showMonthlyReminderBanner={props.showMonthlyReminderBanner}
              isPro={false}
              onRequestProUpgrade={openUpgradeModal}
              onDismissReminder={props.onDismissReminder}
              onOpenNewReceipt={props.onOpenNewReceipt}
              onRepeatLastReceipt={props.onRepeatLastReceipt}
              onNavigate={props.onNavigate}
              onLoadDemo={props.onLoadDemo}
            />
          )}

          {props.activeTab === 'extrato' && (
            <ExtratoChartsView
              profile={props.data.profile}
              summary={props.summary}
              yearReceipts={props.yearReceipts}
              yearInvoices={props.yearInvoices}
              supplierAliases={props.data.supplierAliases}
              isPro={false}
              onRequestProUpgrade={openUpgradeModal}
              onEditReceipt={props.onEditReceipt}
              onDeleteReceipt={props.onDeleteReceipt}
            />
          )}

          {props.activeTab === 'compras' && (
            <ComprasComNotaView
              referenceYear={props.data.settings.referenceYear}
              allInvoices={props.data.invoices}
              yearInvoices={props.yearInvoices}
              supplierAliases={props.data.supplierAliases}
              onAddInvoice={props.onAddInvoice}
              onDeleteInvoice={props.onDeleteInvoice}
              onSaveSupplierAlias={props.onSaveSupplierAlias}
            />
          )}

          {props.activeTab === 'simulador' && (
            <SimulatorView
              summary={props.summary}
              settings={props.data.settings}
              yearInvoices={props.yearInvoices}
            />
          )}

          {props.activeTab === 'aprenda' && <LearnView data={props.data} />}

          {props.activeTab === 'admin' && props.isAdmin && (
            <AdminView
              onAccessDenied={props.onAdminAccessDenied}
              onPlanChanged={() => void refreshPlano()}
            />
          )}

          {props.activeTab === 'config' && (
            <SettingsView
              data={props.data}
              userEmail={props.session.user.email}
              pendingSyncCount={props.pendingSyncCount}
              hasLegacyLocalData={Boolean(props.legacyLocalData)}
              variant="free"
              onUpdateProfile={props.onUpdateProfile}
              onUpdateSettings={props.onUpdateSettings}
              onRestoreBackup={props.onRestoreBackup}
              onWipeAllData={props.onWipeAllData}
              onSignOutAndClearDevice={props.onSignOutAndClearDevice}
              onDeleteAccount={props.onDeleteAccount}
              onOpenMigrationPrompt={props.onOpenMigrationPrompt}
            />
          )}

          <AppFooter />
        </main>

        {props.activeTab !== 'admin' && (
          <button
            type="button"
            onClick={props.onOpenNewReceipt}
            aria-label="Lançar recebimento"
            className="fixed right-4 bottom-[72px] z-40 flex h-14 w-14 items-center justify-center rounded-full bg-[#6D28D9] text-white shadow-lg shadow-violet-900/25 transition-transform hover:bg-[#5B21B6] active:scale-95 md:hidden"
          >
            <Plus className="h-7 w-7" aria-hidden="true" />
          </button>
        )}

        <nav
          aria-label="Navegação inferior"
          className={`fixed right-0 bottom-0 left-0 z-40 grid h-14 ${
            props.isAdmin ? 'grid-cols-7' : 'grid-cols-6'
          } border-t border-[#E9E5F2] bg-white/95 backdrop-blur-md md:hidden`}
        >
          {freeMobileNav.map((item) => {
            const Icon = item.icon;
            const active = props.activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleFreeNavClick(item)}
                aria-label={item.label}
                aria-current={active ? 'page' : undefined}
                className={`relative flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold transition-colors ${
                  active ? 'text-[#6D28D9]' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
                <span className="whitespace-nowrap">{item.mobileLabel}</span>
                {item.proLocked && (
                  <Lock
                    className="absolute top-1.5 right-2.5 h-2.5 w-2.5 text-[#6D28D9]"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </nav>

        <ReceiptModal
          isOpen={props.modalOpen}
          editingReceipt={props.editingReceipt}
          professionServices={profMeta.defaultServices}
          onClose={props.onCloseReceiptModal}
          onSave={props.onSaveReceipt}
        />

        <MigrationPromptModal
          legacyData={props.showMigrationModal ? props.legacyLocalData : null}
          migrating={props.migratingLegacy}
          errorMsg={props.migrationError}
          onConfirmMigrate={props.onConfirmMigration}
          onKeepLocal={props.onKeepLocalMigration}
        />

        <ProUpgradeModal
          isOpen={upgradeModalOpen}
          featureLabel={upgradeFeatureLabel}
          onClose={() => setUpgradeModalOpen(false)}
          onGoToSubscription={handleGoToSubscription}
        />
      </div>
    </div>
  );
};
