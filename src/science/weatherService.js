/**
 * SAQI 55 — Open-Meteo Live & Historical Weather Service
 * Zero API keys required. Includes localStorage caching and bundled Al Dhafra offline fallback.
 */

import { MODEL_CONSTANTS } from './irrigationModel.js';

const LIVE_CACHE_KEY = 'saqi55_live_weather_cache_v1';
const HIST_CACHE_KEY = 'saqi55_hist_2025_cache_v1';

let bundledDatasetMemory = null;

/**
 * Load bundled 365-day Al Dhafra dataset (/data/al-dhafra-2025-et0.json).
 */
export async function loadBundledAlDhafraWeather() {
  if (bundledDatasetMemory) {
    return bundledDatasetMemory;
  }
  try {
    const res = await fetch('/data/al-dhafra-2025-et0.json');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    bundledDatasetMemory = json;
    return json;
  } catch {
    // Deterministic emergency inline generator if fetch ever fails
    const days = [];
    const start = new Date('2025-01-01T00:00:00Z');
    for (let i = 0; i < 365; i++) {
      const d = new Date(start.getTime() + i * 86400000);
      const phase = ((i - 12) / 365) * 2 * Math.PI;
      const seasonal = (1 - Math.cos(phase)) / 2;
      const wave1 = 0.34 * Math.sin(i * 0.43 + 0.7);
      const wave2 = 0.22 * Math.cos(i * 0.91 + 1.4);
      const et0 = Number(Math.max(2.8, 3.44 + seasonal * 8.12 + wave1 + wave2).toFixed(2));
      const tempMax = Number((24.0 + seasonal * 23.0 + wave1 * 2.4 + wave2 * 1.5).toFixed(1));
      days.push({
        date: d.toISOString().slice(0, 10),
        monthIndex: d.getUTCMonth(),
        et0,
        tempMax
      });
    }
    bundledDatasetMemory = {
      location: 'Al Dhafra Region, Abu Dhabi (Offline Fallback)',
      latitude: 23.65,
      longitude: 53.70,
      days
    };
    return bundledDatasetMemory;
  }
}

/**
 * Fetch today's live ET0 & weather from Open-Meteo Forecast API for /app.
 * Falls back gracefully to cached or seasonal Al Dhafra data when offline.
 */
export async function fetchLiveDailyWeather({
  latitude = MODEL_CONSTANTS.AL_DHAFRA_COORDS.latitude,
  longitude = MODEL_CONSTANTS.AL_DHAFRA_COORDS.longitude
} = {}) {
  const lat = Number(Number(latitude).toFixed(4));
  const lon = Number(Number(longitude).toFixed(4));

  const url =
    `https://api.open-meteo.com/v1/forecast` +
    `?latitude=${lat}&longitude=${lon}` +
    `&daily=et0_fao_evapotranspiration,temperature_2m_max,wind_speed_10m_max` +
    `&current=temperature_2m,relative_humidity_2m,wind_speed_10m` +
    `&timezone=Asia%2FDubai`;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5500);
    const response = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);

    if (!response.ok) {
      throw new Error(`Open-Meteo forecast HTTP ${response.status}`);
    }

    const data = await response.json();
    const et0Today = Number(data?.daily?.et0_fao_evapotranspiration?.[0]);
    const tempMaxToday = Number(data?.daily?.temperature_2m_max?.[0]);
    const windMaxToday = Number(data?.daily?.wind_speed_10m_max?.[0] ?? data?.current?.wind_speed_10m ?? 14);
    const humidityNow = Number(data?.current?.relative_humidity_2m ?? 28);
    const dateToday = data?.daily?.time?.[0] || new Date().toISOString().slice(0, 10);

    if (!Number.isFinite(et0Today) || et0Today <= 0) {
      throw new Error('Missing ET0 value in Open-Meteo payload');
    }

    // Build 7-day forecast preview if present
    const upcoming = (data?.daily?.time || []).slice(0, 7).map((d, i) => ({
      date: d,
      et0: Number(data.daily.et0_fao_evapotranspiration?.[i] ?? et0Today),
      tempMax: Number(data.daily.temperature_2m_max?.[i] ?? tempMaxToday)
    }));

    const payload = {
      source: 'live_open_meteo',
      sourceLabel: 'Live Open-Meteo FAO ET₀',
      fetchedAt: new Date().toISOString(),
      date: dateToday,
      latitude: lat,
      longitude: lon,
      et0MmDay: Number(et0Today.toFixed(2)),
      tempMaxC: Number.isFinite(tempMaxToday) ? Number(tempMaxToday.toFixed(1)) : 36.0,
      windKmh: Number.isFinite(windMaxToday) ? Number(windMaxToday.toFixed(1)) : 14.0,
      humidityPercent: Number.isFinite(humidityNow) ? Math.round(humidityNow) : 28,
      upcoming
    };

    try {
      localStorage.setItem(LIVE_CACHE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }

    return payload;
  } catch {
    // 1. Check recent localStorage cache matching coordinates
    try {
      const raw = localStorage.getItem(LIVE_CACHE_KEY);
      if (raw) {
        const cached = JSON.parse(raw);
        if (
          Math.abs(cached.latitude - lat) < 0.25 &&
          Math.abs(cached.longitude - lon) < 0.25
        ) {
          return {
            ...cached,
            source: 'cached_open_meteo',
            sourceLabel: 'Cached Open-Meteo ET₀ (Offline Safe)'
          };
        }
      }
    } catch {
      // Fall through to bundled seasonal model
    }

    // 2. Fall back to bundled Al Dhafra seasonal day-of-year record
    const bundled = await loadBundledAlDhafraWeather();
    const now = new Date();
    const startOfYear = new Date(Date.UTC(now.getUTCFullYear(), 0, 1));
    const dayOfYear = Math.min(
      364,
      Math.max(0, Math.floor((now.getTime() - startOfYear.getTime()) / 86400000))
    );
    const record = bundled.days[dayOfYear] || bundled.days[0];

    return {
      source: 'offline_al_dhafra',
      sourceLabel: 'Al Dhafra Seasonal ET₀ (Offline Mode)',
      fetchedAt: now.toISOString(),
      date: now.toISOString().slice(0, 10),
      latitude: lat,
      longitude: lon,
      et0MmDay: record.et0,
      tempMaxC: record.tempMax,
      windKmh: 15.0,
      humidityPercent: 26,
      upcoming: bundled.days.slice(dayOfYear, dayOfYear + 7)
    };
  }
}

/**
 * Fetch 365-day historical Al Dhafra weather for /sim (2025-01-01 .. 2025-12-31).
 * Returns bundled dataset immediately if offline, or live Open-Meteo Archive data when online.
 */
export async function fetchHistorical365Weather({
  latitude = MODEL_CONSTANTS.AL_DHAFRA_COORDS.latitude,
  longitude = MODEL_CONSTANTS.AL_DHAFRA_COORDS.longitude,
  preferFastOfflineFirst = false
} = {}) {
  const bundled = await loadBundledAlDhafraWeather();
  if (preferFastOfflineFirst) {
    return {
      source: 'bundled_al_dhafra_2025',
      sourceLabel: 'Al Dhafra 2025 Open-Meteo ET₀ Dataset (365 Days)',
      days: bundled.days
    };
  }

  try {
    const cachedRaw = localStorage.getItem(HIST_CACHE_KEY);
    if (cachedRaw) {
      const parsed = JSON.parse(cachedRaw);
      if (Array.isArray(parsed?.days) && parsed.days.length === 365) {
        return {
          source: 'cached_open_meteo_archive',
          sourceLabel: 'Open-Meteo 2025 Al Dhafra Archive (365 Days)',
          days: parsed.days
        };
      }
    }
  } catch {
    // Ignore storage read error
  }

  const archiveUrl =
    `https://archive-api.open-meteo.com/v1/archive` +
    `?latitude=${latitude}&longitude=${longitude}` +
    `&start_date=2025-01-01&end_date=2025-12-31` +
    `&daily=et0_fao_evapotranspiration,temperature_2m_max` +
    `&timezone=Asia%2FDubai`;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    const res = await fetch(archiveUrl, { signal: controller.signal });
    clearTimeout(timer);

    if (!res.ok) throw new Error(`Archive HTTP ${res.status}`);
    const data = await res.json();
    const times = data?.daily?.time;
    const et0Arr = data?.daily?.et0_fao_evapotranspiration;
    const tempArr = data?.daily?.temperature_2m_max;

    if (!Array.isArray(times) || times.length < 365) {
      throw new Error('Incomplete archive series');
    }

    const days = times.slice(0, 365).map((iso, i) => ({
      date: iso,
      monthIndex: Number(iso.slice(5, 7)) - 1,
      et0: Number((Number(et0Arr[i]) || bundled.days[i].et0).toFixed(2)),
      tempMax: Number((Number(tempArr[i]) || bundled.days[i].tempMax).toFixed(1))
    }));

    try {
      localStorage.setItem(HIST_CACHE_KEY, JSON.stringify({ days }));
    } catch {
      // Ignore storage errors
    }

    return {
      source: 'live_open_meteo_archive',
      sourceLabel: 'Live Open-Meteo 2025 Al Dhafra Archive (365 Days)',
      days
    };
  } catch {
    return {
      source: 'bundled_al_dhafra_2025',
      sourceLabel: 'Al Dhafra 2025 Open-Meteo ET₀ Dataset (Offline Ready)',
      days: bundled.days
    };
  }
}
