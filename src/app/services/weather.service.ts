import { DestroyRef, Injectable, PLATFORM_ID, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';

export type WeatherIconType =
  | 'clear-day'
  | 'clear-night'
  | 'partly-cloudy-day'
  | 'partly-cloudy-night'
  | 'cloudy'
  | 'fog'
  | 'drizzle'
  | 'rain'
  | 'storm'
  | 'snow';

export interface WeatherData {
  location: string;
  temperature: number;
  apparentTemperature: number;
  humidity: number;
  windSpeed: number;
  precipitation: number;
  tempMax: number | null;
  tempMin: number | null;
  weatherCode: number;
  condition: string;
  icon: WeatherIconType;
  isDay: boolean;
  observedAt: string;
}

interface OpenMeteoResponse {
  current?: {
    time?: string;
    temperature_2m?: number;
    relative_humidity_2m?: number;
    apparent_temperature?: number;
    is_day?: number;
    precipitation?: number;
    weather_code?: number;
    wind_speed_10m?: number;
  };
  daily?: {
    temperature_2m_max?: number[];
    temperature_2m_min?: number[];
  };
}

// Ga-Sekororo, Limpopo, South Africa (near Blyde River Canyon foothills)
const GA_SEKORORO_LAT = -24.2211;
const GA_SEKORORO_LON = 30.4667;
const OPEN_METEO_URL =
  `https://api.open-meteo.com/v1/forecast?latitude=${GA_SEKORORO_LAT}&longitude=${GA_SEKORORO_LON}` +
  `&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m` +
  `&daily=temperature_2m_max,temperature_2m_min&timezone=Africa%2FJohannesburg&forecast_days=1`;

const REFRESH_INTERVAL_MS = 10 * 60 * 1000;

@Injectable({
  providedIn: 'root',
})
export class WeatherService {
  private platformId = inject(PLATFORM_ID);
  private destroyRef = inject(DestroyRef);

  weather = signal<WeatherData | null>(null);
  loading = signal<boolean>(false);
  error = signal<string | null>(null);
  lastUpdatedLabel = signal<string>('');

  private refreshTimer: ReturnType<typeof setInterval> | null = null;
  private initialized = false;

  init(): void {
    if (this.initialized || !isPlatformBrowser(this.platformId)) {
      return;
    }
    this.initialized = true;
    void this.fetchWeather();

    this.refreshTimer = setInterval(() => {
      void this.fetchWeather();
    }, REFRESH_INTERVAL_MS);

    this.destroyRef.onDestroy(() => {
      if (this.refreshTimer !== null) {
        clearInterval(this.refreshTimer);
        this.refreshTimer = null;
      }
    });
  }

  async fetchWeather(): Promise<void> {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    this.loading.set(true);
    this.error.set(null);

    try {
      const data = await this.requestWeatherPayload();
      if (!data.current || typeof data.current.temperature_2m !== 'number') {
        throw new Error('Incomplete weather payload');
      }

      const current = data.current;
      const isDay = current.is_day !== 0;
      const code = current.weather_code ?? 0;
      const mapped = this.mapWeatherCode(code, isDay);

      const tempMax = data.daily?.temperature_2m_max?.[0] ?? null;
      const tempMin = data.daily?.temperature_2m_min?.[0] ?? null;

      this.weather.set({
        location: 'Ga-Sekororo',
        temperature: Math.round(current.temperature_2m ?? 0),
        apparentTemperature: Math.round(current.apparent_temperature ?? current.temperature_2m ?? 0),
        humidity: Math.round(current.relative_humidity_2m ?? 0),
        windSpeed: Math.round(current.wind_speed_10m ?? 0),
        precipitation: Number((current.precipitation ?? 0).toFixed(1)),
        tempMax: tempMax !== null ? Math.round(tempMax) : null,
        tempMin: tempMin !== null ? Math.round(tempMin) : null,
        weatherCode: code,
        condition: mapped.label,
        icon: mapped.icon,
        isDay,
        observedAt: current.time ?? '',
      });

      const now = new Date();
      this.lastUpdatedLabel.set(
        now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      );
    } catch {
      this.error.set('Weather unavailable');
    } finally {
      this.loading.set(false);
    }
  }

  private async requestWeatherPayload(): Promise<OpenMeteoResponse> {
    try {
      const response = await fetch(OPEN_METEO_URL, {
        headers: { Accept: 'application/json' },
      });
      if (!response.ok) {
        throw new Error(`Open-Meteo HTTP ${response.status}`);
      }
      return (await response.json()) as OpenMeteoResponse;
    } catch {
      const fallbackResponse = await fetch('/api/weather', {
        headers: { Accept: 'application/json' },
      });
      if (!fallbackResponse.ok) {
        throw new Error(`Weather proxy HTTP ${fallbackResponse.status}`);
      }
      return (await fallbackResponse.json()) as OpenMeteoResponse;
    }
  }

  private mapWeatherCode(code: number, isDay: boolean): { label: string; icon: WeatherIconType } {
    if (code === 0) {
      return { label: isDay ? 'Clear sky' : 'Clear night', icon: isDay ? 'clear-day' : 'clear-night' };
    }
    if (code === 1 || code === 2) {
      return {
        label: code === 1 ? 'Mainly clear' : 'Partly cloudy',
        icon: isDay ? 'partly-cloudy-day' : 'partly-cloudy-night',
      };
    }
    if (code === 3) {
      return { label: 'Overcast', icon: 'cloudy' };
    }
    if (code === 45 || code === 48) {
      return { label: 'Foggy', icon: 'fog' };
    }
    if (code >= 51 && code <= 57) {
      return { label: 'Drizzle', icon: 'drizzle' };
    }
    if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) {
      return { label: code >= 80 ? 'Rain showers' : 'Rain', icon: 'rain' };
    }
    if ((code >= 71 && code <= 77) || code === 85 || code === 86) {
      return { label: 'Snow', icon: 'snow' };
    }
    if (code >= 95 && code <= 99) {
      return { label: 'Thunderstorm', icon: 'storm' };
    }
    return { label: isDay ? 'Fair' : 'Clear', icon: isDay ? 'clear-day' : 'clear-night' };
  }
}
