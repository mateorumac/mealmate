import { useCallback, useEffect, useState } from 'react';

const INSTALLED_STORAGE_KEY = 'mealmate:pwaInstalled';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let deferredInstallPrompt: BeforeInstallPromptEvent | null = null;
const promptSubscribers = new Set<(event: BeforeInstallPromptEvent) => void>();

// Capture the event at module load so it cannot fire before a component's useEffect subscribes.
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredInstallPrompt = event as BeforeInstallPromptEvent;
    promptSubscribers.forEach((subscriber) => subscriber(deferredInstallPrompt!));
  });
}

function isStandalone() {
  if (typeof window === 'undefined') return false;
  const isIosStandalone = (window.navigator as { standalone?: boolean }).standalone === true;
  return window.matchMedia('(display-mode: standalone)').matches || isIosStandalone;
}

function isIos() {
  if (typeof navigator === 'undefined') return false;
  const isIphoneOrIpad = /iphone|ipad|ipod/i.test(navigator.userAgent);
  // iPadOS 13+ identifies as "Macintosh" but, unlike a real Mac, supports touch.
  const isTouchMac = navigator.userAgent.includes('Macintosh') && navigator.maxTouchPoints > 1;
  return isIphoneOrIpad || isTouchMac;
}

/**
 * Tracks whether MealMate can be installed as a home-screen app, and hides the affordance for
 * good once it has been. Chromium browsers expose a native `beforeinstallprompt` flow; iOS
 * Safari never fires it, so callers fall back to `platform === 'ios'` to show manual steps.
 */
export function usePwaInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(
    () => deferredInstallPrompt,
  );
  const [isInstalled, setIsInstalled] = useState(
    () => isStandalone() || localStorage.getItem(INSTALLED_STORAGE_KEY) === '1',
  );

  useEffect(() => {
    if (isInstalled) return;

    const handleBeforeInstallPrompt = (event: BeforeInstallPromptEvent) => {
      setDeferredPrompt(event);
    };
    const handleAppInstalled = () => {
      localStorage.setItem(INSTALLED_STORAGE_KEY, '1');
      deferredInstallPrompt = null;
      setDeferredPrompt(null);
      setIsInstalled(true);
    };

    promptSubscribers.add(handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    return () => {
      promptSubscribers.delete(handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, [isInstalled]);

  const promptInstall = useCallback(async () => {
    if (!deferredPrompt) return 'unavailable' as const;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    deferredInstallPrompt = null;
    setDeferredPrompt(null);
    if (outcome === 'accepted') {
      localStorage.setItem(INSTALLED_STORAGE_KEY, '1');
      setIsInstalled(true);
    }
    return outcome;
  }, [deferredPrompt]);

  return {
    /** Already running as an installed app — the entry point should hide itself entirely. */
    isInstalled,
    /** A native install prompt is ready; calling promptInstall() will show the OS dialog. */
    canPromptNatively: deferredPrompt !== null,
    platform: isIos() ? ('ios' as const) : ('other' as const),
    promptInstall,
  };
}
