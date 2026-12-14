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
  { id: 'dhafra', name: 'Al Dhafra', lat: 23.65, lon: 53.70 },
  { id: 'ghayathi', name: 'Ghayathi', lat: 23.86, lon: 52.81 },
  { id: 'alain', name: 'Al Ain', lat: 24.21, lon: 55.74 },
  { id: 'rak', name: 'Ras Al Khaimah', lat: 25.79, lon: 55.94 }
];

function findMatchingPreset(lat, lon) {
  return (
    UAE_PRESETS.find(
      (p) => Math.abs(Number(lat) - p.lat) < 0.05 && Math.abs(Number(lon) - p.lon) < 0.05
    ) || null
  );
}

export function renderSetupTab(root, { state, updateState, refreshWeather }) {
  let timerInterval = null;
  let timerStartMs = 0;
  let running = false;

  let draft = {
    userRole: state.userRole || 'farmer',
    latitude: state.latitude,
    longitude: state.longitude,
    locationName: state.locationName,
    bucketSeconds: state.bucketSeconds || 40,
    hasSweetWater: state.hasSweetWater,
    workerLang: state.workerLang
  };

  function renderModalInner() {
    const flowLpm = calculateBubblerFlowLpm(draft.bucketSeconds);
    const isTester = draft.userRole === 'tester';
    const matchedPreset = findMatchingPreset(draft.latitude, draft.longitude);

    root.innerHTML = `
      <section class="sheet-modal-card">
        <div class="setup-card-header">
          <h2 class="sheet-modal-title">Settings</h2>
          <button type="button" class="sheet-close-btn" id="close-setup-top-btn" aria-label="Close Settings">✕</button>
        </div>

        <div class="field-group">
          <div class="field-inline-row">
            <label class="field-inline-title" for="worker-lang-select">Voice Language</label>
            <select id="worker-lang-select" class="ed-input compact-select" aria-label="Voice Language">
              ${WORKER_LANGUAGES.map(
                (l) => `
                <option value="${l.code}" ${draft.workerLang === l.code ? 'selected' : ''}>
                  ${l.nativeLabel} (${l.code.toUpperCase()})
                </option>
              `
              ).join('')}
            </select>
          </div>
        </div>

        <div class="field-group">
          <div class="field-inline-row">
            <label class="field-inline-title" for="location-preset-select">Location</label>
            <div class="location-select-group">
              <select id="location-preset-select" class="ed-input compact-select" aria-label="Farm Location">
                ${
                  !matchedPreset
                    ? `<option value="custom" selected>${draft.locationName}</option>`
                    : ''
                }
                ${UAE_PRESETS.map(
                  (p) => `
                  <option value="${p.id}" ${matchedPreset?.id === p.id ? 'selected' : ''}>
                    ${p.name}
                  </option>
                `
                ).join('')}
              </select>
              <button type="button" class="gps-mini-btn" id="gps-locate-btn" title="Use Current GPS" aria-label="Use Current GPS">📍</button>
            </div>
          </div>
          <div id="gps-status-msg" class="field-tiny-note" style="display:none;"></div>
        </div>

        <div class="field-group bucket-field-group">
          <div class="field-label">
            <span>10L Bucket Fill Time</span>
            <span class="ed-badge water num-tabular" id="flow-badge">= ${Math.round(flowLpm)} L/min</span>
          </div>

          <div class="bucket-time-card">
            <div class="bucket-entry-row">
              <div class="bucket-seconds-box">
                <input
                  id="manual-seconds-input"
                  type="number"
                  min="5"
                  max="240"
                  step="1"
                  class="ed-input bucket-sec-input num-tabular"
                  value="${Math.round(draft.bucketSeconds)}"
                  aria-label="Seconds to fill 10-liter bucket"
                />
                <span class="bucket-sec-unit">seconds for 10L</span>
              </div>
              <button type="button" class="btn-secondary bucket-stopwatch-inline" id="stopwatch-btn">
                ⏱ Stopwatch
              </button>
            </div>
            <p class="bucket-tester-note">If you are testing, keep it as 40s.</p>
          </div>
        </div>

        <div class="field-group">
          <div class="field-inline-row">
            <span class="field-inline-title">Sweet Tank Available</span>
            <div class="compact-yesno" role="group" aria-label="Sweet Tank Available">
              <button type="button" class="yesno-btn ${draft.hasSweetWater ? 'active' : ''}" data-sweet="true">
                Yes
              </button>
              <button type="button" class="yesno-btn ${!draft.hasSweetWater ? 'active' : ''}" data-sweet="false">
                No
              </button>
            </div>
          </div>
        </div>

        <div class="field-group">
          <div class="field-inline-row">
            <span class="field-inline-title">App Mode</span>
            <div class="compact-yesno" role="group" aria-label="App Mode">
              <button type="button" class="yesno-btn ${isTester ? 'active' : ''}" data-role="tester">
                Testing
              </button>
              <button type="button" class="yesno-btn ${!isTester ? 'active' : ''}" data-role="farmer">
                Real Farm
              </button>
            </div>
          </div>
        </div>

        <button type="button" class="btn-primary" id="save-setup-btn" style="width:100%; min-height:42px; margin-top:8px;">
          Save Settings
        </button>
      </section>
    `;

    const langSelect = root.querySelector('#worker-lang-select');
    langSelect?.addEventListener('change', () => {
      sfx.playTap();
      draft.workerLang = langSelect.value;
    });

    const locSelect = root.querySelector('#location-preset-select');
    locSelect?.addEventListener('change', () => {
      sfx.playTap();
      const preset = UAE_PRESETS.find((p) => p.id === locSelect.value);
      if (preset) {
        draft.latitude = preset.lat;
        draft.longitude = preset.lon;
        draft.locationName = preset.name;
      }
    });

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
      gpsBtn.textContent = '…';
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
          gpsBtn.textContent = '📍';
          gpsMsg.style.display = 'block';
          gpsMsg.textContent = 'GPS unavailable — using Al Dhafra.';
        },
        { enableHighAccuracy: false, timeout: 6000 }
      );
    });

    const swBtn = root.querySelector('#stopwatch-btn');
    const manualSecInput = root.querySelector('#manual-seconds-input');
    const flowBadge = root.querySelector('#flow-badge');

    swBtn?.addEventListener('click', () => {
      sfx.playTap();
      if (!running) {
        running = true;
        timerStartMs = performance.now();
        swBtn.textContent = '⏹ 0.0s';
        swBtn.classList.add('btn-amber');
        sfx.startBucketFill();
        timerInterval = setInterval(() => {
          const elapsed = (performance.now() - timerStartMs) / 1000;
          if (manualSecInput) manualSecInput.value = elapsed.toFixed(1);
          swBtn.textContent = `⏹ ${elapsed.toFixed(1)}s`;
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

    manualSecInput?.addEventListener('input', () => {
      const val = Math.min(240, Math.max(4, Number(manualSecInput.value) || 40));
      draft.bucketSeconds = val;
      const q = calculateBubblerFlowLpm(val);
      if (flowBadge) flowBadge.textContent = `= ${Math.round(q)} L/min`;
    });

    root.querySelectorAll('[data-sweet]').forEach((btn) => {
      btn.addEventListener('click', () => {
        sfx.playTap();
        draft.hasSweetWater = btn.dataset.sweet === 'true';
        renderModalInner();
      });
    });

    root.querySelectorAll('[data-role]').forEach((btn) => {
      btn.addEventListener('click', () => {
        sfx.playTap();
        draft.userRole = btn.dataset.role;
        renderModalInner();
      });
    });

    root.querySelector('#close-setup-top-btn')?.addEventListener('click', () => {
      sfx.playTap();
      updateState({ activeModal: null });
    });

    root.querySelector('#save-setup-btn')?.addEventListener('click', async () => {
      sfx.playMeterBeep();
      const coordsChanged =
        Math.abs(draft.latitude - state.latitude) > 0.001 ||
        Math.abs(draft.longitude - state.longitude) > 0.001;
      const nextPatch = {
        ...draft,
        palmStage: 'adult',
        isSetupComplete: true,
        activeModal: null
      };
      if (draft.userRole === 'tester' && !state.lastSaltConfirmedAt) {
        nextPatch.lastSaltConfirmedAt = new Date().toISOString();
      }
      updateState(nextPatch);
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
