import { calculateBubblerFlowLpm } from '../science/irrigationModel.js';
import { WORKER_LANGUAGES } from '../audio/voiceGuide.js';
import { sfx } from '../audio/soundEffects.js';

export const GEAR_ICON_SVG = `
  <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <circle cx="10" cy="10" r="2.7"></circle>
    <path d="M16.2 12.3a1.3 1.3 0 0 0 .26 1.43l.05.05a1.58 1.58 0 1 1-2.23 2.23l-.05-.05a1.3 1.3 0 0 0-1.43-.26 1.3 1.3 0 0 0-.8 1.2v.14a1.58 1.58 0 1 1-3.16 0V17a1.3 1.3 0 0 0-.85-1.2 1.3 1.3 0 0 0-1.43.26l-.05.05a1.58 1.58 0 1 1-2.23-2.23l.05-.05a1.3 1.3 0 0 0 .26-1.43 1.3 1.3 0 0 0-1.2-.8H3.2a1.58 1.58 0 1 1 0-3.16h.14a1.3 1.3 0 0 0 1.2-.85 1.3 1.3 0 0 0-.26-1.43l-.05-.05a1.58 1.58 0 1 1 2.23-2.23l.05.05a1.3 1.3 0 0 0 1.43.26h.06a1.3 1.3 0 0 0 .79-1.2V3.2a1.58 1.58 0 1 1 3.16 0v.14a1.3 1.3 0 0 0 .8 1.2 1.3 1.3 0 0 0 1.43-.26l.05-.05a1.58 1.58 0 1 1 2.23 2.23l-.05.05a1.3 1.3 0 0 0-.26 1.43v.06a1.3 1.3 0 0 0 1.2.79h.14a1.58 1.58 0 1 1 0 3.16H17a1.3 1.3 0 0 0-1.2.8z"></path>
  </svg>
`;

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

  let draft = {
    latitude: state.latitude,
    longitude: state.longitude,
    locationName: state.locationName,
    bucketSeconds: state.bucketSeconds,
    palmStage: state.palmStage,
    hasSweetWater: state.hasSweetWater,
    workerLang: state.workerLang
  };

  function renderModalInner() {
    const flowLpm = calculateBubblerFlowLpm(draft.bucketSeconds);

    root.innerHTML = `
      <section class="ed-card" style="padding:16px; box-shadow:0 8px 28px rgba(20,40,29,0.24);">
        <div class="setup-card-header">
          <div style="display:flex; align-items:center; gap:8px;">
            <h2 style="margin:0; font-size:1.02rem; font-weight:800;">One-Time Farm Setup</h2>
            <span class="ed-badge mint">Once</span>
          </div>
          <button type="button" class="preset-chip" id="close-setup-top-btn" aria-label="Close Setup">✕</button>
        </div>

        <div class="field-group">
          <div class="field-label">
            <span>Location · <span style="color:var(--emerald);">${draft.locationName}</span></span>
            <button type="button" class="preset-chip" id="gps-locate-btn">📍 Phone GPS</button>
          </div>
          <div id="gps-status-msg" class="field-hint" style="display:none;"></div>
          <div class="preset-chips">
            ${UAE_PRESETS.map(
              (p) => `
              <button type="button" class="preset-chip ${
                Math.abs(draft.latitude - p.lat) < 0.05 && Math.abs(draft.longitude - p.lon) < 0.05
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
            <div class="stopwatch-readout num-tabular" id="stopwatch-display">${Number(draft.bucketSeconds).toFixed(1)}s</div>
            <div style="display:flex; align-items:center; gap:6px;">
              <input
                id="manual-seconds-input"
                type="number"
                min="5"
                max="240"
                step="1"
                class="ed-input num-tabular"
                value="${Math.round(draft.bucketSeconds)}"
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
              <button type="button" class="seg-option ${draft.palmStage === 'adult' ? 'active' : ''}" data-stage="adult">
                Adult
              </button>
              <button type="button" class="seg-option ${draft.palmStage === 'offshoot' ? 'active' : ''}" data-stage="offshoot">
                Offshoot
              </button>
            </div>
          </div>

          <div style="display:flex; flex-direction:column; gap:6px;">
            <div class="field-label"><span>Sweet Tank</span></div>
            <div class="seg-toggle">
              <button type="button" class="seg-option ${!draft.hasSweetWater ? 'active' : ''}" data-sweet="false">
                No
              </button>
              <button type="button" class="seg-option ${draft.hasSweetWater ? 'active' : ''}" data-sweet="true">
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
                class="lang-pill ${draft.workerLang === l.code ? 'active' : ''}"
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
        (pos) => {
          const lat = Number(pos.coords.latitude.toFixed(4));
          const lon = Number(pos.coords.longitude.toFixed(4));
          draft.latitude = lat;
          draft.longitude = lon;
          draft.locationName = `GPS (${lat.toFixed(2)}°N)`;
          renderModalInner();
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
      chip.addEventListener('click', () => {
        sfx.playTap();
        draft.latitude = Number(chip.dataset.lat);
        draft.longitude = Number(chip.dataset.lon);
        draft.locationName = chip.dataset.name;
        renderModalInner();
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
        draft.bucketSeconds = elapsed;
        renderModalInner();
      }
    });

    manualSecInput?.addEventListener('change', () => {
      const val = Math.min(240, Math.max(4, Number(manualSecInput.value) || 40));
      draft.bucketSeconds = val;
      const q = calculateBubblerFlowLpm(val);
      swDisplay.textContent = `${val.toFixed(1)}s`;
      flowBadge.textContent = `${Math.round(q)} L/min`;
    });

    root.querySelectorAll('[data-stage]').forEach((btn) => {
      btn.addEventListener('click', () => {
        sfx.playTap();
        draft.palmStage = btn.dataset.stage;
        renderModalInner();
      });
    });

    root.querySelectorAll('[data-sweet]').forEach((btn) => {
      btn.addEventListener('click', () => {
        sfx.playTap();
        draft.hasSweetWater = btn.dataset.sweet === 'true';
        renderModalInner();
      });
    });

    root.querySelectorAll('[data-lang]').forEach((btn) => {
      btn.addEventListener('click', () => {
        sfx.playTap();
        draft.workerLang = btn.dataset.lang;
        renderModalInner();
      });
    });

    root.querySelector('#close-setup-top-btn')?.addEventListener('click', () => {
      sfx.playTap();
      updateState({ setupOpen: false });
    });

    root.querySelector('#save-setup-btn')?.addEventListener('click', async () => {
      sfx.playMeterBeep();
      const coordsChanged =
        Math.abs(draft.latitude - state.latitude) > 0.001 ||
        Math.abs(draft.longitude - state.longitude) > 0.001;
      updateState({
        ...draft,
        isSetupComplete: true,
        setupOpen: false
      });
      if (coordsChanged || !state.weather) {
        await refreshWeather();
      }
    });
  }

  renderModalInner();

  return () => {
    if (timerInterval) clearInterval(timerInterval);
    sfx.stopBucketFill();
  };
}
