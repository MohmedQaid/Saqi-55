/**
 * SAQI 55 — Farmer App Setup Tab (Clean, Low-Word-Count, Real GPS & Bucket Timer)
 */

import { calculateBubblerFlowLpm } from '../science/irrigationModel.js';
import { WORKER_LANGUAGES } from '../audio/voiceGuide.js';
import { sfx } from '../audio/soundEffects.js';

const UAE_PRESETS = [
  { name: 'Al Dhafra', lat: 23.65, lon: 53.70 },
  { name: 'Ghayathi', lat: 23.86, lon: 52.81 },
  { name: 'Al Ain', lat: 24.21, lon: 55.74 },
  { name: 'RAK', lat: 25.79, lon: 55.94 }
];

export function renderSetupTab(root, { state, updateState, refreshWeather }) {
  let timerInterval = null;
  let timerStartMs = 0;
  let running = false;

  const flowLpm = calculateBubblerFlowLpm(state.bucketSeconds);

  root.innerHTML = `
    <section class="ed-card">
      <h2 style="margin:0 0 4px; font-size:1.15rem; font-weight:800;">Farm Setup</h2>

      <!-- 1. Location -->
      <div class="field-group">
        <div class="field-label">
          <span>Farm Location</span>
          <span style="font-size:0.8rem; color:var(--emerald);">${state.locationName}</span>
        </div>
        <button type="button" class="btn-secondary" id="gps-locate-btn" style="width:100%;">
          📍 Locate via Phone GPS
        </button>
        <div id="gps-status-msg" class="field-hint" style="display:none;"></div>
        <div class="preset-chips">
          ${UAE_PRESETS.map(
            (p) => `
            <button type="button" class="preset-chip ${
              Math.abs(state.latitude - p.lat) < 0.05 && Math.abs(state.longitude - p.lon) < 0.05
                ? 'active'
                : ''
            }" data-lat="${p.lat}" data-lon="${p.lon}" data-name="${p.name}">
              ${p.name}
            </button>
          `
          ).join('')}
        </div>
      </div>

      <!-- 2. 10L Bucket Speed -->
      <div class="field-group">
        <div class="field-label">
          <span>10-Liter Bucket Fill Time</span>
          <span class="ed-badge water num-tabular" id="flow-badge">${Math.round(flowLpm)} L/min</span>
        </div>
        <div class="stopwatch-box">
          <div class="stopwatch-readout num-tabular" id="stopwatch-display">${Number(state.bucketSeconds).toFixed(1)} s</div>
          <button type="button" class="btn-primary" id="stopwatch-btn" style="min-height:42px; padding:8px 18px;">
            Start Timer
          </button>
        </div>
        <div class="input-row">
          <label for="manual-seconds-input" style="font-size:0.8rem; font-weight:700;">Seconds:</label>
          <input id="manual-seconds-input" type="number" min="5" max="240" step="1" class="ed-input num-tabular" value="${Math.round(state.bucketSeconds)}" style="max-width:100px;" />
        </div>
      </div>

      <!-- 3. Palm Age -->
      <div class="field-group">
        <div class="field-label"><span>Palm Stage</span></div>
        <div class="seg-toggle">
          <button type="button" class="seg-option ${state.palmStage === 'adult' ? 'active' : ''}" data-stage="adult">
            🌴 Adult Palms
          </button>
          <button type="button" class="seg-option ${state.palmStage === 'offshoot' ? 'active' : ''}" data-stage="offshoot">
            🌱 Offshoots
          </button>
        </div>
      </div>

      <!-- 4. Sweet Water -->
      <div class="field-group">
        <div class="field-label"><span>Sweet Water Tank</span></div>
        <div class="seg-toggle">
          <button type="button" class="seg-option ${!state.hasSweetWater ? 'active' : ''}" data-sweet="false">
            No Tank
          </button>
          <button type="button" class="seg-option ${state.hasSweetWater ? 'active' : ''}" data-sweet="true">
            Available
          </button>
        </div>
      </div>

      <!-- 5. Worker Language -->
      <div class="field-group">
        <div class="field-label"><span>Voice Language</span></div>
        <div class="lang-pills" style="margin-bottom:0;">
          ${WORKER_LANGUAGES.map(
            (l) => `
            <button type="button" class="lang-pill ${state.workerLang === l.code ? 'active' : ''}" data-lang="${l.code}">
              ${l.nativeLabel}
            </button>
          `
          ).join('')}
        </div>
      </div>

      <button type="button" class="btn-primary" id="save-setup-btn" style="width:100%; margin-top:12px;">
        Save Setup →
      </button>
    </section>
  `;

  const gpsBtn = root.querySelector('#gps-locate-btn');
  const gpsMsg = root.querySelector('#gps-status-msg');
  gpsBtn?.addEventListener('click', () => {
    sfx.playTap();
    if (!navigator.geolocation) {
      gpsMsg.style.display = 'block';
      gpsMsg.textContent = 'Using Al Dhafra default.';
      return;
    }
    gpsBtn.disabled = true;
    gpsBtn.textContent = 'Locating…';
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(4));
        const lon = Number(pos.coords.longitude.toFixed(4));
        updateState({
          latitude: lat,
          longitude: lon,
          locationName: `GPS (${lat.toFixed(2)}°N)`
        });
        await refreshWeather();
      },
      () => {
        gpsBtn.disabled = false;
        gpsBtn.textContent = '📍 Locate via Phone GPS';
        gpsMsg.style.display = 'block';
        gpsMsg.textContent = 'GPS skipped — using Al Dhafra.';
      },
      { enableHighAccuracy: false, timeout: 6000 }
    );
  });

  root.querySelectorAll('.preset-chip').forEach((chip) => {
    chip.addEventListener('click', async () => {
      sfx.playTap();
      updateState({
        latitude: Number(chip.dataset.lat),
        longitude: Number(chip.dataset.lon),
        locationName: chip.dataset.name
      });
      await refreshWeather();
    });
  });

  const swBtn = root.querySelector('#stopwatch-btn');
  const swDisplay = root.querySelector('#stopwatch-display');
  const manualSecInput = root.querySelector('#manual-seconds-input');
  const flowBadge = root.querySelector('#flow-badge');

  swBtn?.addEventListener('click', () => {
    sfx.playTap();
    if (!running) {
      running = true;
      timerStartMs = performance.now();
      swBtn.textContent = 'Stop (10L Full)';
      swBtn.classList.add('btn-amber');
      sfx.startBucketFill();
      timerInterval = setInterval(() => {
        const elapsed = (performance.now() - timerStartMs) / 1000;
        swDisplay.textContent = `${elapsed.toFixed(1)} s`;
        sfx.updateBucketFillProgress(Math.min(1, elapsed / 40));
      }, 80);
    } else {
      running = false;
      clearInterval(timerInterval);
      sfx.stopBucketFill();
      sfx.playMeterBeep();
      const elapsed = Math.max(4, Number(((performance.now() - timerStartMs) / 1000).toFixed(1)));
      updateState({ bucketSeconds: elapsed });
    }
  });

  manualSecInput?.addEventListener('change', () => {
    const val = Math.min(240, Math.max(4, Number(manualSecInput.value) || 40));
    const q = calculateBubblerFlowLpm(val);
    swDisplay.textContent = `${val.toFixed(1)} s`;
    flowBadge.textContent = `${Math.round(q)} L/min`;
    updateState({ bucketSeconds: val }, { skipRender: true });
  });

  root.querySelectorAll('[data-stage]').forEach((btn) => {
    btn.addEventListener('click', () => {
      sfx.playTap();
      updateState({ palmStage: btn.dataset.stage });
    });
  });

  root.querySelectorAll('[data-sweet]').forEach((btn) => {
    btn.addEventListener('click', () => {
      sfx.playTap();
      updateState({ hasSweetWater: btn.dataset.sweet === 'true' });
    });
  });

  root.querySelectorAll('[data-lang]').forEach((btn) => {
    btn.addEventListener('click', () => {
      sfx.playTap();
      updateState({ workerLang: btn.dataset.lang });
    });
  });

  root.querySelector('#save-setup-btn')?.addEventListener('click', () => {
    sfx.playTap();
    updateState({ activeTab: 'daily' });
  });

  return () => {
    if (timerInterval) clearInterval(timerInterval);
    sfx.stopBucketFill();
  };
}
