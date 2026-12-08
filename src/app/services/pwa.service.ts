import { Injectable, PLATFORM_ID, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

@Injectable({
  providedIn: 'root',
})
export class PwaService {
  private platformId = inject(PLATFORM_ID);
  private deferredPrompt = signal<BeforeInstallPromptEvent | null>(null);

  isInstalled = signal<boolean>(false);
  isIOS = signal<boolean>(false);
  isOnline = signal<boolean>(true);
  isInstallable = () => Boolean(this.deferredPrompt());

  constructor() {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    const nav = window.navigator as Navigator & { standalone?: boolean };
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches || nav.standalone === true;
    this.isInstalled.set(isStandalone);
    this.isIOS.set(/iphone|ipad|ipod/i.test(nav.userAgent));
    this.isOnline.set(nav.onLine);

    if ('serviceWorker' in nav) {
      nav.serviceWorker.register('/sw.js').catch(() => undefined);
    }

    window.addEventListener('beforeinstallprompt', (event: Event) => {
      event.preventDefault();
      this.deferredPrompt.set(event as BeforeInstallPromptEvent);
    });

    window.addEventListener('appinstalled', () => {
      this.isInstalled.set(true);
      this.deferredPrompt.set(null);
    });

    window.addEventListener('online', () => this.isOnline.set(true));
    window.addEventListener('offline', () => this.isOnline.set(false));
  }

  async installApp(): Promise<boolean> {
    const promptEvent = this.deferredPrompt();
    if (!promptEvent) {
      return false;
    }
    await promptEvent.prompt();
    const { outcome } = await promptEvent.userChoice;
    if (outcome === 'accepted') {
      this.isInstalled.set(true);
      this.deferredPrompt.set(null);
      return true;
    }
    return false;
  }
}
