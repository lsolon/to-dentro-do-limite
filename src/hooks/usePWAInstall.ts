import {useEffect, useRef, useState} from 'react';
import {isPreviewHost as checkIsPreviewHost} from '../utils/pwa';

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{outcome: 'accepted' | 'dismissed'; platform: string}>;
}

export type PWAInstallResult = 'accepted' | 'dismissed' | 'unavailable' | 'error';

let capturedDeferredPrompt: BeforeInstallPromptEvent | null = null;

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e: Event) => {
    e.preventDefault();
    capturedDeferredPrompt = e as BeforeInstallPromptEvent;
  });
  window.addEventListener('appinstalled', () => {
    capturedDeferredPrompt = null;
  });
}

export function detectIsIOS(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent.toLowerCase();
  const isAppleMobile = /iphone|ipad|ipod/.test(ua);
  const isIPadOS =
    window.navigator.platform === 'MacIntel' && (window.navigator.maxTouchPoints ?? 0) > 1;
  return isAppleMobile || isIPadOS;
}

export function detectIsStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as unknown as {standalone?: boolean}).standalone === true
  );
}

export function detectIsInIframe(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export function detectIsPreviewHost(): boolean {
  if (typeof window === 'undefined') return false;
  return checkIsPreviewHost(window.location.hostname);
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(
    () => capturedDeferredPrompt
  );
  const [isInstalled, setIsInstalled] = useState<boolean>(() => detectIsStandalone());
  const [isIOS, setIsIOS] = useState<boolean>(() => detectIsIOS());
  const [isInIframe, setIsInIframe] = useState<boolean>(() => detectIsInIframe());
  const [isPreviewHost, setIsPreviewHost] = useState<boolean>(() => detectIsPreviewHost());
  const appInstalledRef = useRef<boolean>(detectIsStandalone());

  useEffect(() => {
    const standalone = detectIsStandalone();
    appInstalledRef.current = standalone;
    setIsInstalled(standalone);
    setIsIOS(detectIsIOS());
    setIsInIframe(detectIsInIframe());
    setIsPreviewHost(detectIsPreviewHost());
    if (capturedDeferredPrompt) {
      setDeferredPrompt(capturedDeferredPrompt);
    }

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      capturedDeferredPrompt = e as BeforeInstallPromptEvent;
      setDeferredPrompt(capturedDeferredPrompt);
    };

    const onInstalled = () => {
      capturedDeferredPrompt = null;
      appInstalledRef.current = true;
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const install = async (): Promise<PWAInstallResult> => {
    const promptEvent = deferredPrompt ?? capturedDeferredPrompt;
    if (!promptEvent) return 'unavailable';
    capturedDeferredPrompt = null;
    setDeferredPrompt(null);
    try {
      await promptEvent.prompt();
      const {outcome} = await promptEvent.userChoice;
      return outcome === 'accepted' ? 'accepted' : 'dismissed';
    } catch {
      return 'error';
    }
  };

  return {
    isInstallable: !!(deferredPrompt ?? capturedDeferredPrompt),
    isInstalled,
    isIOS,
    isInIframe,
    isPreviewHost,
    hasCompletedInstall: () => appInstalledRef.current,
    install,
  };
}

export function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return isOnline;
}
