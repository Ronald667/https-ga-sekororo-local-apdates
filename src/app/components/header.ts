import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { StoryService } from '../services/story.service';
import { WeatherWidget } from './weather-widget';
import { PwaInstallButton } from './pwa-install-button';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-header',
  imports: [WeatherWidget, PwaInstallButton],
  template: `
    <header class="sticky top-0 z-40 bg-[#FBF9F5]/95 backdrop-blur-md border-b border-stone-200 px-6 py-4">
      <div class="max-w-7xl mx-auto flex items-center justify-between gap-4">
        
        <!-- Zone 1: Wordmark -->
        <a href="#" class="flex items-center gap-2.5 group shrink-0">
          <div class="w-10 h-10 rounded-lg overflow-hidden border border-stone-200 bg-[#FBF9F5] flex items-center justify-center shadow-sm shrink-0">
            <img
              src="/src/assets/images/ga_sekororo_logo_1796198876170.jpg"
              alt="Ga Sekororo Local Stories emblem"
              class="w-full h-full object-cover"
              referrerpolicy="no-referrer"
            />
          </div>
          <div>
            <span class="text-lg font-bold font-serif tracking-tight text-stone-900 block leading-tight whitespace-nowrap">
              Ga Sekororo
            </span>
            <span class="text-[10px] uppercase tracking-widest text-stone-500 font-medium block whitespace-nowrap">
              Local Stories & Media
            </span>
          </div>
        </a>

        <!-- Zone 2: Navigation links -->
        <nav class="hidden xl:flex items-center gap-5 text-sm font-medium text-stone-600">
          <a href="#news" class="hover:text-stone-950 transition-colors whitespace-nowrap">News</a>
          <a href="#gallery" class="hover:text-stone-950 transition-colors whitespace-nowrap">Gallery</a>
          <a href="#events" class="hover:text-stone-950 transition-colors whitespace-nowrap">Events</a>
          <a href="#podcasts" class="hover:text-stone-950 transition-colors whitespace-nowrap">Podcasts</a>
          <a href="#sports" class="hover:text-stone-950 transition-colors whitespace-nowrap">Sports</a>
        </nav>

        <!-- Zone 3: Live Weather & Actions -->
        <div class="flex items-center gap-2 sm:gap-2.5 shrink-0">
          <app-weather-widget />

          <app-pwa-install-button />

          <span class="hidden md:block h-5 w-px bg-stone-200 mx-0.5" aria-hidden="true"></span>

          <button 
            type="button"
            (click)="storyService.isAiReporterOpen.set(true)"
            class="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-stone-800 bg-stone-200/70 hover:bg-stone-300/80 rounded-lg transition-colors whitespace-nowrap shadow-sm">
            <span class="material-icons text-sm text-stone-700">smart_toy</span>
            <span class="hidden sm:inline">AI Reporter</span>
          </button>

          <button 
            type="button"
            (click)="storyService.isAiStoryModalOpen.set(true)"
            class="hidden sm:flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-stone-900 hover:bg-stone-800 rounded-lg transition-colors whitespace-nowrap shadow-sm">
            <span class="material-icons text-sm">auto_awesome</span>
            <span>Write AI</span>
          </button>

          <button 
            type="button"
            (click)="storyService.isSubmitModalOpen.set(true)"
            class="flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-stone-700 border border-stone-300 hover:bg-stone-100 rounded-lg transition-colors whitespace-nowrap">
            <span class="material-icons text-sm">edit_note</span>
            <span class="hidden sm:inline">Submit Content</span>
          </button>

          <button 
            type="button"
            (click)="storyService.isAdminOpen.set(true)"
            class="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-amber-900 bg-amber-100 hover:bg-amber-200 rounded-lg transition-colors whitespace-nowrap shadow-sm"
            title="Admin & Moderation"
          >
            <span class="material-icons text-sm">admin_panel_settings</span>
            <span class="hidden md:inline">Admin</span>
          </button>
        </div>

      </div>
    </header>
  `
})
export class Header {
  storyService = inject(StoryService);
}
