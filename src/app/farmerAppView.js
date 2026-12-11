import {
  MODEL_CONSTANTS,
  calculateBubblerFlowLpm,
  calculateDailyIrrigation
} from '../science/irrigationModel.js';
import { fetchLiveDailyWeather } from '../science/weatherService.js';
import { sfx } from '../audio/soundEffects.js';
import { stopVoiceCommand } from '../audio/voiceGuide.js';
import { renderSetupTab } from './setupTab.js';
import { renderSaltCheckTab } from './saltCheckTab.js';
import { renderDailyCommandTab } from './dailyCommandTab.js';

const APP_STATE_KEY = 'saqi55_farmer_pwa_state_v1';

const GEAR_ICON_SVG = `
  <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <circle cx="10" cy="10" r="2.7"></circle>
    <path d="M16.2 12.3a1.3 1.3 0 0 0 .26 1.43l.05.05a1.58 1.58 0 1 1-2.23 2.23l-.05-.05a1.3 1.3 0 0 0-1.43-.26 1.3 1.3 0 0 0-.8 1.2v.14a1.58 1.58 0 1 1-3.16 0V17a1.3 1.3 0 0 0-.85-1.2 1.3 1.3 0 0 0-1.43.26l-.05.05a1.58 1.58 0 1 1-2.23-2.23l.05-.05a1.3 1.3 0 0 0 .26-1.43 1.3 1.3 0 0 0-1.2-.8H3.2a1.58 1.58 0 1 1 0-3.16h.14a1.3 1.3 0 0 0 1.2-.85 1.3 1.3 0 0 0-.26-1.43l-.05-.05a1.58 1.58 0 1 1 2.23-2.23l.05.05a1.3 1.3 0 0 0 1.43.26h.06a1.3 1.3 0 0 0 .79-1.2V3.2a1.58 1.58 0 1 1 3.16 0v.14a1.3 1.3 0 0 0 .8 1.2 1.3 1.3 0 0 0 1.43-.26l.05-.05a1.58 1.58 0 1 1 2.23 2.23l-.05.05a1.3 1.3 0 0 0-.26 1.43v.06a1.3 1.3 0 0 0 1.2.79h.14a1.58 1.58 0 1 1 0 3.16H17a1.3 1.3 0 0 0-1.2.8z"></path>
  </svg>
`;

const DEFAULT_STATE = {
  activeTab: 'daily',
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

  function render() {
    if (destroyed) return;
    if (cleanupCurrentTab) {
      cleanupCurrentTab();
      cleanupCurrentTab = null;
    }

    const flowLpm = Math.round(calculateBubblerFlowLpm(state.bucketSeconds));
    const stageShort = state.palmStage === 'offshoot' ? 'Offshoot' : 'Adult';

    container.innerHTML = `
      <div class="pwa-shell" dir="ltr">
        <header class="pwa-topbar">
          <div class="pwa-farm-summary">
            <span>📍 ${state.locationName}</span>
            <span class="pwa-summary-dot">·</span>
            <span class="num-tabular">${flowLpm} L/m</span>
            <span class="pwa-summary-dot">·</span>
            <span>${stageShort}</span>
          </div>
          <button
            type="button"
            class="pwa-settings-btn ${state.setupOpen ? 'active' : ''}"
            id="pwa-setup-toggle-btn"
            aria-expanded="${state.setupOpen}"
            title="One-Time Farm Setup"
          >
            ${GEAR_ICON_SVG}
            <span>${state.setupOpen ? 'Close' : 'Setup'}</span>
          </button>
        </header>

        ${
          state.setupOpen
            ? ''
            : `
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
        `
        }

        <div id="pwa-tab-body"></div>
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
        updateState({ activeTab: btn.dataset.tab, setupOpen: false });
      });
    });

    const tabBody = container.querySelector('#pwa-tab-body');
    const computed = getComputedIrrigation();

    if (state.setupOpen) {
      cleanupCurrentTab = renderSetupTab(tabBody, {
        state,
        updateState,
        refreshWeather
      });
    } else if (state.activeTab === 'salt') {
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
  }

  render();
  if (!state.weather) {
    refreshWeather();
  }

  return () => {
    destroyed = true;
    stopVoiceCommand();
    if (cleanupCurrentTab) cleanupCurrentTab();
  };
}
