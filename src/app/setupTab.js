import { calculateBubblerFlowLpm } from '../science/irrigationModel.js';
import { WORKER_LANGUAGES } from '../audio/voiceGuide.js';
import { sfx } from '../audio/soundEffects.js';

export const GEAR_ICON_SVG = `<svg class="icon-line" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="4" y1="21" x2="4" y2="14"></line><line x1="4" y1="10" x2="4" y2="3"></line><line x1="12" y1="21" x2="12" y2="12"></line><line x1="12" y1="8" x2="12" y2="3"></line><line x1="20" y1="21" x2="20" y2="16"></line><line x1="20" y1="12" x2="20" y2="3"></line><line x1="1" y1="14" x2="7" y2="14"></line><line x1="9" y1="8" x2="15" y2="8"></line><line x1="17" y1="16" x2="23" y2="16"></line></svg>`;

export const LOCATE_ICON_SVG = `<svg class="icon-line" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="7"></circle><circle cx="12" cy="12" r="2"></circle><line x1="12" y1="2" x2="12" y2="5"></line><line x1="12" y1="19" x2="12" y2="22"></line><line x1="2" y1="12" x2="5" y2="12"></line><line x1="19" y1="12" x2="22" y2="12"></line></svg>`;

export const TIMER_ICON_SVG = `<svg class="icon-line" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="10" y1="2" x2="14" y2="2"></line><line x1="12" y1="14" x2="15" y2="11"></line><circle cx="12" cy="14" r="8"></circle></svg>`;

export const STOP_ICON_SVG = `<svg class="icon-line" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2"></rect></svg>`;

export const VOLUME_ICON_SVG = `<svg class="icon-line" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path><path d="M19.07 4.93a10 10 0 0 1 0 14.14"></path></svg>`;

export const CAMERA_ICON_SVG = `<svg class="icon-line" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"></path><circle cx="12" cy="13" r="3"></circle></svg>`;

export const CLOSE_ICON_SVG = `<svg class="icon-line" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>`;

export const SUN_ICON_SVG = `<svg class="icon-line" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"></circle><path d="M12 2v2"></path><path d="M12 20v2"></path><path d="m4.93 4.93 1.41 1.41"></path><path d="m17.66 17.66 1.41 1.41"></path><path d="M2 12h2"></path><path d="M20 12h2"></path><path d="m6.34 17.66-1.41 1.41"></path><path d="m19.07 4.93-1.41 1.41"></path></svg>`;

export const MOON_ICON_SVG = `<svg class="icon-line" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"></path></svg>`;

export const PLAY_ICON_SVG = `<svg class="icon-line" viewBox="0 0 24 24" fill="currentColor" stroke="none" aria-hidden="true"><polygon points="8 5 19 12 8 19 8 5"></polygon></svg>`;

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
          <button type="button" class="sheet-close-btn" id="close-setup-top-btn" aria-label="Close settings">${CLOSE_ICON_SVG}</button>
        </div>

        <div class="field-group">
          <div class="field-inline-row">
            <label class="field-inline-title" for="worker-lang-select">Voice language</label>
            <select id="worker-lang-select" class="ed-input compact-select" aria-label="Voice language">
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
              <select id="location-preset-select" class="ed-input compact-select" aria-label="Farm location">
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
              <button type="button" class="gps-mini-btn" id="gps-locate-btn" title="Use current GPS" aria-label="Use current GPS">${LOCATE_ICON_SVG}</button>
            </div>
          </div>
          <div id="gps-status-msg" class="field-tiny-note" style="display:none;"></div>
        </div>

        <div class="field-group bucket-field-group">
          <div class="field-label">
            <span>10L bucket fill time</span>
            <span class="ed-badge water num-tabular" id="flow-badge">${Math.round(flowLpm)} L/min</span>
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
                <span class="bucket-sec-unit">sec for 10L</span>
              </div>
              <button type="button" class="btn-secondary bucket-stopwatch-inline" id="stopwatch-btn">
                ${TIMER_ICON_SVG}
                <span>Stopwatch</span>
              </button>
            </div>
            <p class="bucket-tester-note">If you are testing, keep it as 40s</p>
          </div>
        </div>

        <div class="field-group">
          <div class="field-inline-row">
            <span class="field-inline-title">Sweet tank available</span>
            <div class="compact-yesno" role="group" aria-label="Sweet tank available">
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
            <span class="field-inline-title">App mode</span>
            <div class="compact-yesno" role="group" aria-label="App mode">
              <button type="button" class="yesno-btn ${isTester ? 'active' : ''}" data-role="tester">
                Testing
              </button>
              <button type="button" class="yesno-btn ${!isTester ? 'active' : ''}" data-role="farmer">
                Real farm
              </button>
            </div>
          </div>
        </div>

        <button type="button" class="btn-primary" id="save-setup-btn" style="width:100%; min-height:44px; margin-top:8px;">
          Save settings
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
        gpsMsg.textContent = 'Using Al Dhafra default';
        return;
      }
      gpsBtn.disabled = true;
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
          gpsBtn.innerHTML = LOCATE_ICON_SVG;
          gpsMsg.style.display = 'block';
          gpsMsg.textContent = 'GPS unavailable — using Al Dhafra';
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
        swBtn.innerHTML = `${STOP_ICON_SVG}<span class="num-tabular">0.0s</span>`;
        swBtn.classList.add('btn-amber');
        sfx.startBucketFill();
        timerInterval = setInterval(() => {
          const elapsed = (performance.now() - timerStartMs) / 1000;
          if (manualSecInput) manualSecInput.value = elapsed.toFixed(1);
          swBtn.innerHTML = `${STOP_ICON_SVG}<span class="num-tabular">${elapsed.toFixed(1)}s</span>`;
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
      if (flowBadge) flowBadge.textContent = `${Math.round(q)} L/min`;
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
