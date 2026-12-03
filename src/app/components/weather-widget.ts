import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { WeatherService } from '../services/weather.service';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-weather-widget',
  imports: [MatIconModule],
  host: {
    class: 'relative inline-flex items-center shrink-0',
    '(document:click)': 'onDocumentClick($event)',
    '(document:keydown.escape)': 'closePopover()',
  },
  template: `
    @let data = weatherService.weather();
    @let isLoading = weatherService.loading();
    @let hasError = weatherService.error();

    <button
      type="button"
      (click)="togglePopover()"
      [attr.aria-expanded]="isOpen()"
      aria-label="Current weather conditions in Ga-Sekororo"
      class="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-stone-200 bg-white/80 hover:bg-white hover:border-stone-300 text-stone-800 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stone-900"
    >
      @if (data) {
        <span class="inline-flex items-center justify-center shrink-0" aria-hidden="true">
          @switch (data.icon) {
            @case ('clear-day') {
              <svg class="w-4 h-4 text-amber-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="12" cy="12" r="4" />
                <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
              </svg>
            }
            @case ('clear-night') {
              <svg class="w-4 h-4 text-stone-700" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
              </svg>
            }
            @case ('partly-cloudy-day') {
              <svg class="w-4 h-4 text-amber-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M12 2v2M4.93 4.93l1.41 1.41M20 12h2M19.07 4.93l-1.41 1.41M15.95 11.65a4 4 0 0 0-5.9-3.9" />
                <path class="text-stone-600" d="M13 22H7a5 5 0 1 1 4.9-6H13a3 3 0 0 1 0 6Z" />
              </svg>
            }
            @case ('partly-cloudy-night') {
              <svg class="w-4 h-4 text-stone-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M13 22H7a5 5 0 1 1 4.9-6H13a3 3 0 0 1 0 6Z" />
                <path d="M17.5 11a3.5 3.5 0 0 0-4.5-4.5" />
              </svg>
            }
            @case ('cloudy') {
              <svg class="w-4 h-4 text-stone-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z" />
              </svg>
            }
            @case ('fog') {
              <svg class="w-4 h-4 text-stone-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242M16 17H7M17 21H9" />
              </svg>
            }
            @case ('drizzle') {
              <svg class="w-4 h-4 text-sky-700" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242M8 19v1M8 14v1M16 19v1M16 14v1M12 21v1M12 16v1" />
              </svg>
            }
            @case ('rain') {
              <svg class="w-4 h-4 text-sky-700" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242M16 14v6M8 14v6M12 16v6" />
              </svg>
            }
            @case ('storm') {
              <svg class="w-4 h-4 text-amber-700" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M6 16.326A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 .5 8.973" />
                <path d="m13 12-3 5h4l-3 5" />
              </svg>
            }
            @case ('snow') {
              <svg class="w-4 h-4 text-sky-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242M8 15h.01M8 19h.01M12 17h.01M12 21h.01M16 15h.01M16 19h.01" />
              </svg>
            }
          }
        </span>

        <span class="text-xs font-semibold text-stone-900 tabular-nums">
          {{ data.temperature }}°C
        </span>

        <span class="hidden md:inline text-xs text-stone-500">
          <span aria-hidden="true" class="mr-1.5 text-stone-300">·</span>
          <span>{{ data.condition }}</span>
        </span>

        <mat-icon class="!text-[16px] !w-4 !h-4 text-stone-400 hidden sm:inline-flex items-center justify-center" aria-hidden="true">
          expand_more
        </mat-icon>
      } @else if (isLoading) {
        <span class="inline-block w-3.5 h-3.5 rounded-full border-2 border-stone-300 border-t-stone-700 animate-spin" aria-hidden="true"></span>
        <span class="text-xs font-medium text-stone-500">Weather…</span>
      } @else if (hasError) {
        <mat-icon class="!text-[16px] !w-4 !h-4 text-stone-500" aria-hidden="true">cloud_off</mat-icon>
        <span class="text-xs font-medium text-stone-600 hidden sm:inline">Weather</span>
      } @else {
        <span class="text-xs font-medium text-stone-500">Weather</span>
      }
    </button>

    @if (isOpen()) {
      <div
        role="region"
        aria-label="Ga-Sekororo Weather Details"
        class="absolute right-0 top-full mt-2 w-72 sm:w-80 bg-[#FBF9F5] border border-stone-200 rounded-xl shadow-lg p-4 z-50 text-stone-900"
      >
        <div class="flex items-start justify-between gap-3 pb-3 border-b border-stone-200">
          <div>
            <p class="text-[11px] uppercase tracking-widest font-semibold text-stone-500">
              Ga-Sekororo, Limpopo
            </p>
            <p class="text-xs text-stone-500 mt-0.5 tabular-nums">
              @if (weatherService.lastUpdatedLabel()) {
                Updated {{ weatherService.lastUpdatedLabel() }}
              } @else {
                Live local conditions
              }
            </p>
          </div>

          <button
            type="button"
            (click)="refreshWeather($event)"
            [disabled]="isLoading"
            aria-label="Refresh weather"
            class="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-stone-200 bg-white hover:bg-stone-100 text-stone-700 transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stone-900"
          >
            <mat-icon
              class="!text-[17px] !w-[17px] !h-[17px]"
              [class.animate-spin]="isLoading"
              aria-hidden="true"
            >
              refresh
            </mat-icon>
          </button>
        </div>

        @if (data) {
          <div class="py-3.5 flex items-center justify-between gap-4 border-b border-stone-200">
            <div>
              <div class="text-3xl font-serif font-bold text-stone-900 tabular-nums leading-none">
                {{ data.temperature }}°C
              </div>
              <p class="text-sm font-medium text-stone-700 mt-1.5">
                {{ data.condition }}
              </p>
            </div>

            @if (data.tempMax !== null && data.tempMin !== null) {
              <div class="text-right text-xs text-stone-500 tabular-nums space-y-0.5">
                <p>High <span class="font-semibold text-stone-800">{{ data.tempMax }}°</span></p>
                <p>Low <span class="font-semibold text-stone-800">{{ data.tempMin }}°</span></p>
              </div>
            }
          </div>

          <dl class="grid grid-cols-3 divide-x divide-stone-200 pt-3 text-center">
            <div class="px-2">
              <dt class="text-[11px] text-stone-500">Feels like</dt>
              <dd class="text-xs font-semibold text-stone-900 tabular-nums mt-0.5">
                {{ data.apparentTemperature }}°C
              </dd>
            </div>
            <div class="px-2">
              <dt class="text-[11px] text-stone-500">Humidity</dt>
              <dd class="text-xs font-semibold text-stone-900 tabular-nums mt-0.5">
                {{ data.humidity }}%
              </dd>
            </div>
            <div class="px-2">
              <dt class="text-[11px] text-stone-500">Wind</dt>
              <dd class="text-xs font-semibold text-stone-900 tabular-nums mt-0.5">
                {{ data.windSpeed }} km/h
              </dd>
            </div>
          </dl>

          <p class="text-[11px] text-stone-400 mt-3 pt-2.5 border-t border-stone-200/70 flex items-center justify-between tabular-nums">
            <span>24.22°S, 30.47°E</span>
            <span>Open-Meteo</span>
          </p>
        } @else if (hasError) {
          <div class="py-4 text-center space-y-2">
            <p class="text-xs text-stone-600">Unable to load current weather for Ga-Sekororo.</p>
            <button
              type="button"
              (click)="refreshWeather($event)"
              class="px-3 py-1.5 text-xs font-semibold text-white bg-stone-900 hover:bg-stone-800 rounded-lg transition-colors"
            >
              Try again
            </button>
          </div>
        } @else {
          <div class="py-5 text-center text-xs text-stone-500">
            Fetching current conditions for Ga-Sekororo…
          </div>
        }
      </div>
    }
  `,
})
export class WeatherWidget implements OnInit {
  weatherService = inject(WeatherService);
  private elementRef = inject(ElementRef<HTMLElement>);

  isOpen = signal(false);

  ngOnInit(): void {
    this.weatherService.init();
  }

  togglePopover(): void {
    this.isOpen.update((open) => !open);
  }

  closePopover(): void {
    if (this.isOpen()) {
      this.isOpen.set(false);
    }
  }

  refreshWeather(event: Event): void {
    event.stopPropagation();
    void this.weatherService.fetchWeather();
  }

  onDocumentClick(event: MouseEvent): void {
    if (!this.isOpen()) return;
    const target = event.target as Node | null;
    if (target && !this.elementRef.nativeElement.contains(target)) {
      this.isOpen.set(false);
    }
  }
}
