import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  calculateBubblerFlowLpm,
  normalizeSalinityReading,
  calculateOsmoticKs,
  calculateBoundedLeachingMultiplier,
  calculateDailyIrrigation,
  getWeeklyWellSalinityDsm,
  simulate365Days
} from '../src/science/irrigationModel.js';
import { WORKER_LANGUAGES, formatVoiceCommandText } from '../src/audio/voiceGuide.js';
import { getDubaiDateIso, isWeatherStale } from '../src/science/weatherService.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const datasetPath = path.resolve(__dirname, '../data/al-dhafra-2025-et0.json');
const alDhafraDataset = JSON.parse(fs.readFileSync(datasetPath, 'utf8'));

test('10-Liter bucket calibration computes exact bubbler flow rate in L/min', () => {
  assert.equal(calculateBubblerFlowLpm(40), 15.0);
  assert.equal(calculateBubblerFlowLpm(30), 20.0);
  assert.equal(calculateBubblerFlowLpm(60), 10.0);
  assert.equal(calculateBubblerFlowLpm(-5), 15.0);
});

test('Salinity unit normalization handles mS/cm, µS/cm, ppm, and sanity clamping (0.5–35.0 dS/m)', () => {
  const ms = normalizeSalinityReading(15.0, 'mS/cm');
  assert.equal(ms.ecwDsm, 15.0);
  assert.equal(ms.wasClamped, false);

  const us = normalizeSalinityReading(15000, 'uS/cm');
  assert.equal(us.ecwDsm, 15.0);

  const ppm = normalizeSalinityReading(9600, 'ppm');
  assert.equal(ppm.ecwDsm, 15.0);

  const hint = normalizeSalinityReading(9600, 'mS/cm');
  assert.equal(hint.autoUnitHint, 'uS/cm');
  assert.equal(hint.ecwDsm, 35.0);
  assert.equal(hint.wasClamped, true);

  const low = normalizeSalinityReading(0.1, 'dS/m');
  assert.equal(low.ecwDsm, 0.5);
  assert.equal(low.wasClamped, true);
});

test('Osmotic uptake factor Ks and bounded salt-flushing multiplier M_leach prevent blowups', () => {
  assert.equal(calculateOsmoticKs(2.5), 1.0);
  assert.equal(calculateOsmoticKs(4.0), 1.0);
  assert.equal(Number(calculateOsmoticKs(15.0).toFixed(3)), 0.604);
  assert.equal(calculateOsmoticKs(35.0), 0.38);

  assert.equal(Number(calculateBoundedLeachingMultiplier(15.0).toFixed(3)), 1.495);
  assert.equal(calculateBoundedLeachingMultiplier(30.0), 1.50);
});

test('Daily irrigation matches UAE field research (~137 L/palm/day at Al Dhafra mean ET0 & 15 dS/m)', () => {
  const res = calculateDailyIrrigation({
    et0MmDay: 7.5,
    ecwDsm: 15.0,
    palmStage: 'adult',
    flowLpm: 15.0,
    palmsPerZone: 100,
    hasSweetWater: false
  });

  assert.equal(res.targetLitersPerPalm, 137);
  assert.equal(res.valveMinutes, 9);
  assert.equal(res.safetyMode, 'safe_survival');
});

test('Sweet-water dilution mixing ratio activates when ECw exceeds threshold and tank is available', () => {
  const mix = calculateDailyIrrigation({
    et0MmDay: 7.5,
    ecwDsm: 20.0,
    palmStage: 'adult',
    flowLpm: 15.0,
    hasSweetWater: true,
    ecSweetDsm: 0.5
  });

  assert.equal(mix.safetyMode, 'mixing_active');
  assert.equal(mix.sweetWaterMixPercent, 26);

  const offshootAlert = calculateDailyIrrigation({
    et0MmDay: 6.4,
    ecwDsm: 8.0,
    palmStage: 'offshoot',
    hasSweetWater: false
  });
  assert.equal(offshootAlert.canopyAreaM2, 6.0);
  assert.equal(offshootAlert.safetyMode, 'safe_survival');
});

test('365-day Al Dhafra 52-week salinity simulation validates ~50% savings & Law No. 5 compliance', () => {
  assert.equal(alDhafraDataset.days.length, 365);

  const day1Ecw = getWeeklyWellSalinityDsm(1, 15.0);
  const summerEcw = getWeeklyWellSalinityDsm(210, 15.0);
  assert.ok(summerEcw > day1Ecw, 'Summer drawdown salinity exceeds winter baseline');

  const sim = simulate365Days({
    dailyWeather: alDhafraDataset.days,
    ecwDsm: 15.0,
    seasonalSalinity: true,
    palmStage: 'adult',
    flowLpm: 15.0,
    palmsPerZone: 100
  });

  assert.equal(sim.weeklySaltChecksCount, 52);
  assert.equal(sim.ecwDsm, 15.0);
  assert.ok(sim.minEcwDsm < 14.3 && sim.maxEcwDsm > 16.0);
  assert.ok(sim.meanSaqiLitersPerPalm >= 132 && sim.meanSaqiLitersPerPalm <= 140);
  assert.equal(sim.totalTradM3, 10037.5);
  assert.ok(sim.totalSaqiM3 >= 4800 && sim.totalSaqiM3 <= 5100);
  assert.ok(sim.percentSaved >= 49.5 && sim.percentSaved <= 52.0);
  assert.equal(sim.tradQuotaBreachDay, 219);
  assert.equal(sim.saqiQuotaCompliant, true);
});

test('5-language worker voice guide builds stitched segments for EN, AR, UR, HI, and BN', () => {
  assert.equal(WORKER_LANGUAGES.length, 5);
  for (const code of ['en', 'ar', 'ur', 'hi', 'bn']) {
    const formatted = formatVoiceCommandText(code, 11);
    assert.equal(formatted.number, '11');
    assert.ok(formatted.prefix.length > 3);
    assert.ok(formatted.suffix.length > 2);
    assert.ok(formatted.fullText.includes('11'));
  }
});

test('Stored weather is refetched each new Dubai day, after offline fallbacks, and when the farm moves', () => {
  const noonDubai = new Date('2026-07-10T08:00:00Z');
  assert.equal(getDubaiDateIso(noonDubai), '2026-07-10');
  assert.equal(getDubaiDateIso(new Date('2026-07-10T20:30:00Z')), '2026-07-11');

  const live = {
    source: 'live_open_meteo',
    date: '2026-07-10',
    latitude: 23.65,
    longitude: 53.7,
    et0MmDay: 9.4
  };
  const here = { now: noonDubai, latitude: 23.65, longitude: 53.7 };

  assert.equal(isWeatherStale(live, here), false);
  assert.equal(isWeatherStale(null, here), true);
  assert.equal(isWeatherStale(live, { ...here, now: new Date('2026-07-11T08:00:00Z') }), true);
  assert.equal(isWeatherStale({ ...live, source: 'cached_open_meteo' }, here), true);
  assert.equal(isWeatherStale({ ...live, source: 'offline_al_dhafra' }, here), true);
  assert.equal(isWeatherStale(live, { ...here, latitude: 24.21, longitude: 55.74 }), true);
});
