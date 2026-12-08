import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { PwaService } from '../services/pwa.service';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-pwa-install-button',
  template: `
    @if (!pwaService.isInstalled()) {
      @if (pwaService.isInstallable()) {
        <button
          type="button"
          (click)="pwaService.installApp()"
          class="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-amber-700 hover:bg-amber-600 rounded-lg transition-colors whitespace-nowrap shadow-sm"
          title="Install Ga Sekororo Local Stories app"
        >
          <span class="material-icons text-sm">download</span>
          <span class="hidden sm:inline">Install App</span>
        </button>
      } @else if (pwaService.isIOS()) {
        <button
          type="button"
          (click)="showIOSGuide.set(true)"
          class="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-amber-900 bg-amber-100 hover:bg-amber-200 rounded-lg transition-colors whitespace-nowrap"
          title="Install on iPhone or iPad"
        >
          <span class="material-icons text-sm">ios_share</span>
          <span class="hidden sm:inline">Install App</span>
        </button>

        @if (showIOSGuide()) {
          <div
            class="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/70 backdrop-blur-sm p-4"
            tabindex="0"
            (click)="showIOSGuide.set(false)"
            (keydown.escape)="showIOSGuide.set(false)"
          >
            <div
              class="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl border border-stone-200 space-y-4"
              tabindex="-1"
              (click)="$event.stopPropagation()"
              (keydown)="$event.stopPropagation()"
            >
              <div class="flex items-center justify-between">
                <h3 class="text-base font-serif font-bold text-stone-900">Install on iPhone / iPad</h3>
                <button
                  type="button"
                  (click)="showIOSGuide.set(false)"
                  class="text-stone-400 hover:text-stone-900"
                  aria-label="Close install instructions"
                >
                  <span class="material-icons text-lg">close</span>
                </button>
              </div>
              <p class="text-xs text-stone-600 leading-relaxed font-sans">
                1. Tap the <strong>Share</strong> icon in your Safari toolbar.<br />
                2. Scroll down and tap <strong>Add to Home Screen</strong>.<br />
                3. Tap <strong>Add</strong> to install Ga Sekororo as an app.
              </p>
              <button
                type="button"
                (click)="showIOSGuide.set(false)"
                class="w-full rounded-lg bg-stone-900 hover:bg-stone-800 py-2 text-xs font-semibold text-white transition-colors"
              >
                Got it
              </button>
            </div>
          </div>
        }
      }
    }
  `,
})
export class PwaInstallButton {
  pwaService = inject(PwaService);
  showIOSGuide = signal(false);
}
