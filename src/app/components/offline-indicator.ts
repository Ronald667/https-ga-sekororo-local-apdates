import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { PwaService } from '../services/pwa.service';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-offline-indicator',
  template: `
    @if (!pwaService.isOnline()) {
      <div class="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg bg-amber-700 px-3.5 py-2 text-xs font-semibold text-white shadow-lg">
        <span class="h-2 w-2 rounded-full bg-white animate-pulse"></span>
        <span>Offline Mode — Cached stories available</span>
      </div>
    }
  `,
})
export class OfflineIndicator {
  pwaService = inject(PwaService);
}
