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
    <section class="ed-card" style="padding:16px;">
      <div class="setup-card-header">
        <div style="display:flex; align-items:center; gap:8px;">
          <h2 style="margin:0; font-size:1.02rem; font-weight:800;">One-Time Farm Setup</h2>
          <span class="ed-badge mint">Once</span>
        </div>
        <button type="button" class="preset-chip" id="close-setup-top-btn">Done</button>
      </div>

      <div class="field-group">
        <div class="field-label">
          <span>Location</span>
          <button type="button" class="preset-chip" id="gps-locate-btn">📍 Phone GPS</button>
        </div>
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

      <div class="field-group">
        <div class="field-label">
          <span>10L Bucket Speed</span>
          <span class="ed-badge water num-tabular" id="flow-badge">${Math.round(flowLpm)} L/min</span>
        </div>
        <div class="stopwatch-box">
          <div class="stopwatch-readout num-tabular" id="stopwatch-display">${Number(state.bucketSeconds).toFixed(1)}s</div>
          <div style="display:flex; align-items:center; gap:6px;">
            <input
              id="manual-seconds-input"
              type="number"
              min="5"
              max="240"
              step="1"
              class="ed-input num-tabular"
              value="${Math.round(state.bucketSeconds)}"
              aria-label="Bucket seconds"
              style="width:74px; text-align:center; padding:4px 6px;"
            />
            <button type="button" class="btn-primary" id="stopwatch-btn" style="min-height:38px; padding:6px 13px; font-size:0.8rem;">
              Timer
            </button>
          </div>
        </div>
      </div>

      <div class="field-two-col">
        <div style="display:flex; flex-direction:column; gap:6px;">
          <div class="field-label"><span>Palm Stage</span></div>
          <div class="seg-toggle">
            <button type="button" class="seg-option ${state.palmStage === 'adult' ? 'active' : ''}" data-stage="adult">
              Adult
            </button>
            <button type="button" class="seg-option ${state.palmStage === 'offshoot' ? 'active' : ''}" data-stage="offshoot">
              Offshoot
            </button>
          </div>
        </div>

        <div style="display:flex; flex-direction:column; gap:6px;">
          <div class="field-label"><span>Sweet Tank</span></div>
          <div class="seg-toggle">
            <button type="button" class="seg-option ${!state.hasSweetWater ? 'active' : ''}" data-sweet="false">
              No
            </button>
            <button type="button" class="seg-option ${state.hasSweetWater ? 'active' : ''}" data-sweet="true">
              Yes
            </button>
          </div>
        </div>
      </div>

      <div class="field-group">
        <div class="field-label"><span>Default Voice</span></div>
        <div class="lang-pills" style="margin-bottom:0;">
          ${WORKER_LANGUAGES.map(
            (l) => `
            <button
              type="button"
              class="lang-pill ${state.workerLang === l.code ? 'active' : ''}"
              data-lang="${l.code}"
              title="${l.label}"
            >
              ${l.code.toUpperCase()}
            </button>
          `
          ).join('')}
        </div>
      </div>

      <button type="button" class="btn-primary" id="save-setup-btn" style="width:100%; min-height:42px; margin-top:10px;">
        Save Setup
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
        gpsBtn.textContent = '📍 Phone GPS';
        gpsMsg.style.display = 'block';
        gpsMsg.textContent = 'GPS skipped — using Al Dhafra.';
      },
      { enableHighAccuracy: false, timeout: 6000 }
    );
  });

  root.querySelectorAll('[data-lat]').forEach((chip) => {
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
      swBtn.textContent = 'Stop';
      swBtn.classList.add('btn-amber');
      sfx.startBucketFill();
      timerInterval = setInterval(() => {
        const elapsed = (performance.now() - timerStartMs) / 1000;
        swDisplay.textContent = `${elapsed.toFixed(1)}s`;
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
    swDisplay.textContent = `${val.toFixed(1)}s`;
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

  const closeSetup = () => {
    sfx.playTap();
    updateState({ setupOpen: false });
  };

  root.querySelector('#close-setup-top-btn')?.addEventListener('click', closeSetup);
  root.querySelector('#save-setup-btn')?.addEventListener('click', closeSetup);

  return () => {
    if (timerInterval) clearInterval(timerInterval);
    sfx.stopBucketFill();
  };
}
