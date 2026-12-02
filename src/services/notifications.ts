import type {AnnualSummary, AppSettings} from '../types';
import {formatBRL} from '../utils/format';

export async function requestBrowserNotificationPermission(): Promise<NotificationPermission> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'denied';
  }
  if (Notification.permission === 'granted') {
    return 'granted';
  }
  return Notification.requestPermission();
}

export function checkAndTriggerThresholdNotification(
  summary: AnnualSummary,
  settings: AppSettings,
  onMarkNotified: (yearKey: string, threshold: number) => void
): void {
  if (!settings.notificationsEnabled) return;
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;

  const yearKey = String(summary.year);
  const already = new Set(settings.notifiedThresholds[yearKey] ?? []);
  const thresholds = [100, 90, 70];

  for (const t of thresholds) {
    if (summary.percentage >= t && !already.has(t)) {
      const title =
        t === 100
          ? `Você atingiu 100% do limite de ${summary.year}`
          : t === 90
            ? `Atenção: 90% do limite de ${summary.year}`
            : `Você chegou a 70% do limite de ${summary.year}`;

      const body =
        t === 100
          ? `Você já recebeu ${formatBRL(summary.totalYear)}. Veja o simulador "E se eu passar?" para planejar os próximos passos.`
          : `Total recebido: ${formatBRL(summary.totalYear)}. Ainda cabem ${formatBRL(summary.remaining)} até o limite.`;

      try {
        new Notification(title, {
          body,
          icon: `${import.meta.env.BASE_URL}pwa-192x192.png`,
        });
      } catch {
        // ignore notification errors in restricted contexts
      }
      onMarkNotified(yearKey, t);
      break;
    }
  }
}

export function checkMonthlyReminder(
  settings: AppSettings,
  onMarkReminderShown: (monthKey: string) => void
): boolean {
  if (!settings.monthlyReminderEnabled) return false;
  const now = new Date();
  const monthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  if (settings.lastReminderMonthKey === monthKey) {
    return false;
  }

  if (
    settings.notificationsEnabled &&
    typeof window !== 'undefined' &&
    'Notification' in window &&
    Notification.permission === 'granted'
  ) {
    try {
      new Notification('Lembrete mensal — Tô Dentro do Limite', {
        body: 'Já lançou tudo o que recebeu este mês? Manter o app em dia evita surpresas no limite.',
        icon: `${import.meta.env.BASE_URL}pwa-192x192.png`,
      });
    } catch {
      // ignore
    }
  }

  onMarkReminderShown(monthKey);
  return true;
}
