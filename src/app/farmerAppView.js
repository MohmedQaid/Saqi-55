import {
  MODEL_CONSTANTS,
  calculateBubblerFlowLpm,
  calculateDailyIrrigation
} from '../science/irrigationModel.js';
import { fetchLiveDailyWeather } from '../science/weatherService.js';
import { sfx } from '../audio/soundEffects.js';
import { stopVoiceCommand } from '../audio/voiceGuide.js';
import { renderSetupTab, GEAR_ICON_SVG } from './setupTab.js';
import { renderSaltCheckTab } from './saltCheckTab.js';
import { renderDailyCommandTab } from './dailyCommandTab.js';

const APP_STATE_KEY = 'saqi55_farmer_pwa_state_v2';

const DEFAULT_STATE = {
  activeTab: 'daily',
  isSetupComplete: false,
  setupOpen: false,
  latitude: MODEL_CONSTANTS.AL_DHAFRA_COORDS.latitude,
  longitude: MODEL_CONSTANTS.AL_DHAFRA_COORDS.longitude,
  locationName: 'Al Dhafra',
  bucketSeconds: MODEL_CONSTANTS.DEFAULT_BUCKET_SECONDS_10L,
  palmStage: 'adult',
  palmsPerZone: MODEL_CONSTANTS.DEFAULT_PALMS_PER_ZONE,
  hasSweetWater: false,
  ecSweetDsm: MODEL_CONSTANTS.DEFAULT_EC_SWEET_DSM,
  workerLang: 'en',
  ecwDsm: 15.0,
  rawPenValue: 15.0,
  rawPenUnit: 'mS/cm',
  lastSaltConfirmedAt: null,
  weather: null,
  weatherLoading: false
};

function loadPersistedState() {
  try {
    const raw = localStorage.getItem(APP_STATE_KEY);
    if (!raw) return { ...DEFAULT_STATE };
    const parsed = { ...DEFAULT_STATE, ...JSON.parse(raw), weatherLoading: false };
    if (parsed.activeTab !== 'salt' && parsed.activeTab !== 'daily') {
      parsed.activeTab = 'daily';
    }
    parsed.setupOpen = false;
    return parsed;
  } catch {
    return { ...DEFAULT_STATE };
  }
}

function savePersistedState(state) {
  try {
    localStorage.setItem(
      APP_STATE_KEY,
      JSON.stringify({ ...state, setupOpen: false, weatherLoading: false })
    );
  } catch {}
}

export function mountFarmerApp(container) {
  let state = loadPersistedState();
  let destroyed = false;
  let cleanupCurrentTab = null;
  let cleanupSetupModal = null;

  const updateState = (patch, { skipRender = false } = {}) => {
    if (destroyed) return;
    state = { ...state, ...patch };
    savePersistedState(state);
    if (!skipRender) render();
  };

  const refreshWeather = async () => {
    updateState({ weatherLoading: true });
    const weather = await fetchLiveDailyWeather({
      latitude: state.latitude,
      longitude: state.longitude
    });
    if (!destroyed) {
      updateState({ weather, weatherLoading: false });
    }
  };

  function getComputedIrrigation() {
    const flowLpm = calculateBubblerFlowLpm(state.bucketSeconds);
    const et0MmDay = state.weather?.et0MmDay ?? 7.5;
    return calculateDailyIrrigation({
      et0MmDay,
      ecwDsm: state.ecwDsm,
      palmStage: state.palmStage,
      flowLpm,
      palmsPerZone: state.palmsPerZone,
      hasSweetWater: state.hasSweetWater,
      ecSweetDsm: state.ecSweetDsm
    });
  }

  const onKeyDown = (e) => {
    if (e.key === 'Escape' && state.setupOpen) {
      sfx.playTap();
      updateState({ setupOpen: false });
    }
  };
  window.addEventListener('keydown', onKeyDown);

  function render() {
    if (destroyed) return;
    if (cleanupCurrentTab) {
      cleanupCurrentTab();
      cleanupCurrentTab = null;
    }
    if (cleanupSetupModal) {
      cleanupSetupModal();
      cleanupSetupModal = null;
    }

    const flowLpm = Math.round(calculateBubblerFlowLpm(state.bucketSeconds));
    const stageShort = state.palmStage === 'offshoot' ? 'Offshoot' : 'Adult';

    container.innerHTML = `
      <div class="pwa-shell" dir="ltr">
        <header class="pwa-topbar">
          <div class="pwa-farm-summary">
            ${
              state.isSetupComplete
                ? `
              <span>📍 ${state.locationName}</span>
              <span class="pwa-summary-dot">·</span>
              <span class="num-tabular">${flowLpm} L/m</span>
              <span class="pwa-summary-dot">·</span>
              <span>${stageShort}</span>
            `
                : `<span style="color:var(--amber-warn);">⚠️ Setup needed first</span>`
            }
          </div>
          <button
            type="button"
            class="pwa-settings-btn ${
              state.setupOpen ? 'active' : !state.isSetupComplete ? 'needs-setup' : ''
            }"
            id="pwa-setup-toggle-btn"
            aria-haspopup="dialog"
            aria-expanded="${state.setupOpen}"
            title="One-Time Farm Setup"
          >
            ${GEAR_ICON_SVG}
            <span>Setup</span>
          </button>
        </header>

        <nav class="pwa-tabs" aria-label="Routine Steps">
          <button type="button" class="pwa-tab-btn ${state.activeTab === 'salt' ? 'active' : ''}" data-tab="salt">
            <span class="tab-step">Weekly</span>
            <span>Salt Pen</span>
          </button>
          <button type="button" class="pwa-tab-btn ${state.activeTab === 'daily' ? 'active' : ''}" data-tab="daily">
            <span class="tab-step">Daily</span>
            <span>Valve Timer</span>
          </button>
        </nav>

        <div id="pwa-tab-body"></div>

        ${
          state.setupOpen
            ? `
          <div class="pwa-modal-backdrop" id="pwa-setup-backdrop" role="dialog" aria-modal="true" aria-label="One-Time Farm Setup">
            <div class="pwa-modal-dialog" id="pwa-setup-modal-body"></div>
          </div>
        `
            : ''
        }
      </div>
    `;

    container.querySelector('#pwa-setup-toggle-btn')?.addEventListener('click', () => {
      sfx.playTap();
      stopVoiceCommand();
      updateState({ setupOpen: !state.setupOpen });
    });

    container.querySelectorAll('[data-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        sfx.playTap();
        stopVoiceCommand();
        updateState({ activeTab: btn.dataset.tab });
      });
    });

    const tabBody = container.querySelector('#pwa-tab-body');
    const computed = getComputedIrrigation();

    if (state.activeTab === 'salt') {
      cleanupCurrentTab = renderSaltCheckTab(tabBody, {
        state,
        updateState
      });
    } else {
      cleanupCurrentTab = renderDailyCommandTab(tabBody, {
        state,
        computed,
        updateState,
        refreshWeather
      });
    }

    if (state.setupOpen) {
      const backdrop = container.querySelector('#pwa-setup-backdrop');
      const modalBody = container.querySelector('#pwa-setup-modal-body');
      backdrop?.addEventListener('click', (e) => {
        if (e.target === backdrop) {
          sfx.playTap();
          updateState({ setupOpen: false });
        }
      });
      if (modalBody) {
        cleanupSetupModal = renderSetupTab(modalBody, {
          state,
          updateState,
          refreshWeather
        });
      }
    }
  }

  render();
  if (!state.weather) {
    refreshWeather();
  }

  return () => {
    destroyed = true;
    window.removeEventListener('keydown', onKeyDown);
    stopVoiceCommand();
    if (cleanupCurrentTab) cleanupCurrentTab();
    if (cleanupSetupModal) cleanupSetupModal();
  };
}
