import React, {useEffect, useState} from 'react';
import {formatVersionLabel} from '../lib/version';
import {AdminPlanSegmentedControl, AdminViewAsBanner} from '../components/AdminPlanViewSwitcher';
import {AdminView} from '../components/AdminView';
import {ComprasComNotaView} from '../components/ComprasComNotaView';
import {ExtratoChartsView} from '../components/ExtratoChartsView';
import {LearnView} from '../components/LearnView';
import {MigrationPromptModal} from '../components/MigrationPromptModal';
import {PrintReport} from '../components/PrintReport';
import {PWAInstallButton} from '../components/PWAInstallButton';
import {ReceiptModal} from '../components/ReceiptModal';
import {SettingsView} from '../components/SettingsView';
import {SimulatorView} from '../components/SimulatorView';
import {getProfessionMeta} from '../constants/professions';
import type {
  AnnualSummary,
  AppData,
  AppSettings,
  AppTab,
  DemoProfileKey,
  PurchaseInvoice,
  Receipt,
  UserProfile,
} from '../types';
import {ProDashboardView} from './ProDashboardView';
import {ProIcon} from './ProIcon';
import {ProRelatoriosView} from './ProRelatoriosView';

interface ProShellProps {
  data: AppData;
  summary: AnnualSummary;
  yearReceipts: Receipt[];
  yearInvoices: PurchaseInvoice[];
  lastReceipt: Receipt | null;
  activeTab: AppTab;
  isAdmin: boolean;
  isOnline: boolean;
  toast: string;
  userEmail?: string;
  pendingSyncCount: number;
  legacyLocalData: AppData | null;
  showMigrationModal: boolean;
  migratingLegacy: boolean;
  migrationError: string;
  showMonthlyReminderBanner: boolean;
  modalOpen: boolean;
  editingReceipt: Receipt | null;
  onNavigate: (tab: AppTab) => void;
  onDismissReminder: () => void;
  onOpenNewReceipt: () => void;
  onEditReceipt: (receipt: Receipt) => void;
  onCloseReceiptModal: () => void;
  onSaveReceipt: (payload: Omit<Receipt, 'id' | 'createdAt'>, existingId?: string) => void;
  onRepeatLastReceipt: () => void;
  onDeleteReceipt: (id: string) => void;
  onLoadDemo: (key: DemoProfileKey) => void;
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
  onPlanChanged: () => void;
}

const PRO_DESKTOP_NAV: Array<{id: AppTab; label: string; icon: string}> = [
  {id: 'inicio', label: 'Início', icon: 'home'},
  {id: 'relatorios', label: 'Relatórios', icon: 'bar_chart'},
  {id: 'extrato', label: 'Extrato', icon: 'receipt_long'},
  {id: 'compras', label: 'Compras com nota', icon: 'qr_code_scanner'},
  {id: 'simulador', label: 'Simular', icon: 'calculate'},
  {id: 'aprenda', label: 'Aprenda', icon: 'menu_book'},
  {id: 'config', label: 'Ajustes', icon: 'settings'},
];

const PRO_MOBILE_BOTTOM_NAV: Array<{id: AppTab; label: string; icon: string}> = [
  {id: 'inicio', label: 'Início', icon: 'home'},
  {id: 'relatorios', label: 'Relatórios', icon: 'bar_chart'},
  {id: 'extrato', label: 'Extrato', icon: 'receipt_long'},
  {id: 'simulador', label: 'Simular', icon: 'calculate'},
  {id: 'config', label: 'Ajustes', icon: 'settings'},
];

export const ProShell: React.FC<ProShellProps> = ({
  data,
  summary,
  yearReceipts,
  yearInvoices,
  lastReceipt,
  activeTab,
  isAdmin,
  isOnline,
  toast,
  userEmail,
  pendingSyncCount,
  legacyLocalData,
  showMigrationModal,
  migratingLegacy,
  migrationError,
  showMonthlyReminderBanner,
  modalOpen,
  editingReceipt,
  onNavigate,
  onDismissReminder,
  onOpenNewReceipt,
  onEditReceipt,
  onCloseReceiptModal,
  onSaveReceipt,
  onRepeatLastReceipt,
  onDeleteReceipt,
  onLoadDemo,
  onAddInvoice,
  onDeleteInvoice,
  onSaveSupplierAlias,
  onUpdateProfile,
  onUpdateSettings,
  onRestoreBackup,
  onWipeAllData,
  onSignOutAndClearDevice,
  onDeleteAccount,
  onOpenMigrationPrompt,
  onConfirmMigration,
  onKeepLocalMigration,
  onAdminAccessDenied,
  onPlanChanged,
}) => {
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('tdl_pro_theme') === 'dark';
    } catch {
      return false;
    }
  });
  const [signingOut, setSigningOut] = useState(false);

  const handleHeaderSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await onSignOutAndClearDevice();
    } catch {
      setSigningOut(false);
    }
  };

  useEffect(() => {
    try {
      window.localStorage.setItem('tdl_pro_theme', darkMode ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
  }, [darkMode]);

  const profMeta = getProfessionMeta(data.profile.profession);
  const desktopItems = isAdmin
    ? [...PRO_DESKTOP_NAV, {id: 'admin' as AppTab, label: 'Admin', icon: 'shield'}]
    : PRO_DESKTOP_NAV;

  return (
    <div
      className={`pro-theme min-h-screen overflow-x-hidden bg-[var(--pro-bg)] text-[var(--pro-text)] ${
        darkMode ? 'pro-dark' : ''
      }`}
    >
      {/* Versão imprimível / PDF para o contador */}
      <PrintReport
        profile={data.profile}
        summary={summary}
        yearReceipts={yearReceipts}
        yearInvoices={yearInvoices}
        supplierAliases={data.supplierAliases}
      />

      <div className="no-print pb-24 md:pb-10">
        <AdminViewAsBanner variant="pro" />

        {/* Cabeçalho */}
        <header className="border-b border-[var(--pro-border)] bg-[var(--pro-card)]">
          <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-x-3 gap-y-2 px-3 py-2.5 sm:px-4 md:px-6">
            {/* Logo + badge Pro */}
            <button
              type="button"
              onClick={() => onNavigate('inicio')}
              className="flex items-center gap-1.5 sm:gap-2 text-left whitespace-nowrap shrink-0"
            >
              <ProIcon name="check_circle" className="text-[22px] sm:text-[24px] text-[var(--pro-primary)]" filled />
              <span className="font-pro-display text-sm font-bold tracking-tight text-[var(--pro-text)] sm:text-lg">
                Tô Dentro do Limite
              </span>
              <span className="rounded-full bg-[var(--pro-surface-2)] px-2 py-0.5 text-[11px] font-semibold text-[var(--pro-primary)] sm:px-2.5 sm:text-xs">
                Pro
              </span>
            </button>

            {/* Navegação desktop */}
            <nav aria-label="Navegação principal" className="hidden md:flex items-center gap-2 lg:gap-2.5">
              {desktopItems.map((item) => {
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onNavigate(item.id)}
                    aria-current={active ? 'page' : undefined}
                    className={`pro-transition inline-flex min-h-[40px] items-center gap-1 px-0.5 text-sm font-medium whitespace-nowrap shrink-0 ${
                      active
                        ? 'border-b-2 border-[var(--pro-primary)] font-semibold text-[var(--pro-primary)]'
                        : 'text-[var(--pro-text-muted)] hover:text-[var(--pro-text)]'
                    }`}
                  >
                    {item.id === 'admin' && <ProIcon name={item.icon} className="text-[16px]" />}
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>

            {/* Ações à direita */}
            <div className="flex items-center gap-1.5 shrink-0">
              <AdminPlanSegmentedControl variant="pro" desktopOnly />

              <PWAInstallButton variant="compact" theme="pro" />

              <button
                type="button"
                onClick={() => setDarkMode((prev) => !prev)}
                aria-label={darkMode ? 'Ativar tema claro' : 'Ativar tema escuro'}
                title={darkMode ? 'Tema claro' : 'Tema escuro'}
                className="pro-transition flex min-h-[34px] min-w-[34px] md:min-h-[38px] md:min-w-[38px] items-center justify-center rounded-xl border border-[var(--pro-border)] bg-[var(--pro-surface-1)] text-[var(--pro-text)] hover:bg-[var(--pro-surface-2)]"
              >
                <ProIcon name={darkMode ? 'light_mode' : 'dark_mode'} className="text-[18px] md:text-[19px]" />
              </button>

              <button
                type="button"
                onClick={onOpenNewReceipt}
                className="pro-transition hidden md:inline-flex min-h-[38px] items-center gap-1 rounded-xl bg-[#6D28D9] px-3 py-1.5 text-sm font-semibold text-white hover:bg-[#5300B7] whitespace-nowrap shrink-0"
              >
                <ProIcon name="add" className="text-[18px]" />
                <span>Lançar</span>
              </button>

              <button
                type="button"
                disabled={signingOut}
                onClick={() => void handleHeaderSignOut()}
                aria-label="Desconectar da conta"
                title="Desconectar"
                className="pro-transition inline-flex min-h-[34px] md:min-h-[38px] items-center gap-1 rounded-xl border border-[var(--pro-border)] bg-[var(--pro-card)] px-2 md:px-2.5 py-1.5 text-xs md:text-sm font-semibold text-[var(--pro-text)] hover:bg-[var(--pro-surface-2)] disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                <ProIcon name="logout" className="text-[16px] md:text-[18px]" />
                <span>{signingOut ? 'Saindo...' : 'Sair'}</span>
              </button>
            </div>
          </div>

          {/* Atalhos móveis para telas secundárias fora da barra fixa de 5 itens */}
          <div className="border-t border-[var(--pro-border)] bg-[var(--pro-surface-1)] md:hidden">
            <div className="mx-auto flex max-w-[1152px] items-center gap-2 overflow-x-auto px-4 py-2">
              <button
                type="button"
                onClick={() => onNavigate('compras')}
                className={`pro-transition inline-flex min-h-[34px] items-center gap-1.5 rounded-full border px-3 text-xs font-semibold whitespace-nowrap shrink-0 ${
                  activeTab === 'compras'
                    ? 'border-[#6D28D9] bg-[#6D28D9] text-white'
                    : 'border-[var(--pro-border)] bg-[var(--pro-card)] text-[var(--pro-text)]'
                }`}
              >
                <ProIcon name="qr_code_scanner" className="text-[15px]" />
                <span>Compras com nota</span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('aprenda')}
                className={`pro-transition inline-flex min-h-[34px] items-center gap-1.5 rounded-full border px-3 text-xs font-semibold whitespace-nowrap shrink-0 ${
                  activeTab === 'aprenda'
                    ? 'border-[#6D28D9] bg-[#6D28D9] text-white'
                    : 'border-[var(--pro-border)] bg-[var(--pro-card)] text-[var(--pro-text)]'
                }`}
              >
                <ProIcon name="menu_book" className="text-[15px]" />
                <span>Aprenda</span>
              </button>

              {isAdmin && (
                <button
                  type="button"
                  onClick={() => onNavigate('admin')}
                  className={`pro-transition inline-flex min-h-[34px] items-center gap-1.5 rounded-full border px-3 text-xs font-semibold whitespace-nowrap shrink-0 ${
                    activeTab === 'admin'
                      ? 'border-[#6D28D9] bg-[#6D28D9] text-white'
                      : 'border-[var(--pro-border)] bg-[var(--pro-card)] text-[var(--pro-text)]'
                  }`}
                >
                  <ProIcon name="shield" className="text-[15px]" />
                  <span>Admin</span>
                </button>
              )}
            </div>
          </div>
        </header>

        {/* Indicador offline */}
        {!isOnline && (
          <div
            role="status"
            className="border-b border-[#B45309]/30 bg-[#FFFBEB] px-4 py-2.5 text-center text-sm font-medium text-[#B45309]"
          >
            Você está sem internet. Seus dados continuam salvos aqui, mas a leitura com IA precisa
            de conexão.
          </div>
        )}

        {/* Toast de confirmação */}
        {toast && (
          <div
            role="status"
            aria-live="polite"
            className="mx-auto mt-4 max-w-[1152px] px-4 md:px-6"
          >
            <div className="rounded-xl border border-[var(--pro-border)] bg-[var(--pro-text)] px-4 py-3 text-sm font-semibold text-[var(--pro-card)]">
              {toast}
            </div>
          </div>
        )}

        {/* Conteúdo principal */}
        <main className="mx-auto max-w-[1152px] px-4 pt-6 md:px-6">
          {activeTab === 'inicio' && (
            <ProDashboardView
              profile={data.profile}
              settings={data.settings}
              allReceipts={data.receipts}
              yearReceipts={yearReceipts}
              lastReceipt={lastReceipt}
              showMonthlyReminderBanner={showMonthlyReminderBanner}
              onDismissReminder={onDismissReminder}
              onOpenNewReceipt={onOpenNewReceipt}
              onRepeatLastReceipt={onRepeatLastReceipt}
              onNavigate={onNavigate}
              onLoadDemo={onLoadDemo}
            />
          )}

          {activeTab === 'relatorios' && (
            <ProRelatoriosView
              profile={data.profile}
              settings={data.settings}
              summary={summary}
              yearReceipts={yearReceipts}
              yearInvoices={yearInvoices}
              supplierAliases={data.supplierAliases}
            />
          )}

          {activeTab === 'extrato' && (
            <ExtratoChartsView
              profile={data.profile}
              summary={summary}
              yearReceipts={yearReceipts}
              yearInvoices={yearInvoices}
              supplierAliases={data.supplierAliases}
              isPro={true}
              onEditReceipt={onEditReceipt}
              onDeleteReceipt={onDeleteReceipt}
            />
          )}

          {activeTab === 'compras' && (
            <ComprasComNotaView
              referenceYear={data.settings.referenceYear}
              allInvoices={data.invoices}
              yearInvoices={yearInvoices}
              supplierAliases={data.supplierAliases}
              onAddInvoice={onAddInvoice}
              onDeleteInvoice={onDeleteInvoice}
              onSaveSupplierAlias={onSaveSupplierAlias}
            />
          )}

          {activeTab === 'simulador' && (
            <SimulatorView
              summary={summary}
              settings={data.settings}
              yearInvoices={yearInvoices}
            />
          )}

          {activeTab === 'aprenda' && <LearnView data={data} />}

          {activeTab === 'admin' && isAdmin && (
            <AdminView onAccessDenied={onAdminAccessDenied} onPlanChanged={onPlanChanged} />
          )}

          {activeTab === 'config' && (
            <SettingsView
              data={data}
              userEmail={userEmail}
              pendingSyncCount={pendingSyncCount}
              hasLegacyLocalData={Boolean(legacyLocalData)}
              variant="pro"
              darkMode={darkMode}
              onToggleDarkMode={() => setDarkMode((prev) => !prev)}
              onUpdateProfile={onUpdateProfile}
              onUpdateSettings={onUpdateSettings}
              onRestoreBackup={onRestoreBackup}
              onWipeAllData={onWipeAllData}
              onSignOutAndClearDevice={onSignOutAndClearDevice}
              onDeleteAccount={onDeleteAccount}
              onOpenMigrationPrompt={onOpenMigrationPrompt}
            />
          )}

          <footer className="mt-10 border-t border-[var(--pro-border)] pt-6 pb-4 text-center text-xs text-[var(--pro-text-muted)]">
            <p>
              Este app ajuda a organizar seus recebimentos. Não substitui orientação de um contador.
            </p>
            <p className="mt-1 font-medium">Feito por App Routine Tech</p>
            <p className="mt-1 text-[11px] opacity-70 tabular-nums">{formatVersionLabel()}</p>
          </footer>
        </main>

        {/* Botão flutuante + no mobile */}
        {activeTab !== 'admin' && (
          <button
            type="button"
            onClick={onOpenNewReceipt}
            aria-label="Lançar recebimento"
            className="pro-transition fixed right-4 bottom-[72px] z-40 flex h-14 w-14 items-center justify-center rounded-full bg-[#6D28D9] text-white shadow-md hover:bg-[#5300B7] active:scale-95 md:hidden"
          >
            <ProIcon name="add" className="text-[28px]" />
          </button>
        )}

        {/* Barra inferior fixa no mobile (5 itens) */}
        <nav
          aria-label="Navegação inferior"
          className="fixed right-0 bottom-0 left-0 z-40 grid h-14 grid-cols-5 border-t border-[var(--pro-border)] bg-[var(--pro-card)] md:hidden"
        >
          {PRO_MOBILE_BOTTOM_NAV.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                aria-label={item.label}
                aria-current={active ? 'page' : undefined}
                className={`pro-transition flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold ${
                  active ? 'text-[var(--pro-primary)]' : 'text-[var(--pro-text-muted)]'
                }`}
              >
                <ProIcon name={item.icon} className="text-[20px]" filled={active} />
                <span className="whitespace-nowrap">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <ReceiptModal
          isOpen={modalOpen}
          editingReceipt={editingReceipt}
          professionServices={profMeta.defaultServices}
          onClose={onCloseReceiptModal}
          onSave={onSaveReceipt}
        />

        <MigrationPromptModal
          legacyData={showMigrationModal ? legacyLocalData : null}
          migrating={migratingLegacy}
          errorMsg={migrationError}
          onConfirmMigrate={onConfirmMigration}
          onKeepLocal={onKeepLocalMigration}
        />
      </div>
    </div>
  );
};
