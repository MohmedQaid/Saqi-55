/**
 * SAQI 55 — Real-World Farmer Mobile PWA (/app)
 * Ultra-simple 3-step farmer interface backed by full live Open-Meteo ET0,
 * GPS, 10L bucket calibration, camera Shade Check OCR, and 5-language voice.
 */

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

const DEFAULT_STATE = {
  activeTab: 'daily',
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
    return { ...DEFAULT_STATE, ...JSON.parse(raw), weatherLoading: false };
  } catch {
    return { ...DEFAULT_STATE };
  }
}

function savePersistedState(state) {
  try {
    localStorage.setItem(
      APP_STATE_KEY,
      JSON.stringify({ ...state, weatherLoading: false })
    );
  } catch {
    // ignore
  }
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

    container.innerHTML = `
      <div class="pwa-shell">
        <nav class="pwa-tabs" aria-label="Farmer App Steps">
          <button type="button" class="pwa-tab-btn ${state.activeTab === 'daily' ? 'active' : ''}" data-tab="daily">
            <span class="tab-step">Today</span>
            <span>Valve Time</span>
          </button>
          <button type="button" class="pwa-tab-btn ${state.activeTab === 'salt' ? 'active' : ''}" data-tab="salt">
            <span class="tab-step">Weekly</span>
            <span>Salt Pen</span>
          </button>
          <button type="button" class="pwa-tab-btn ${state.activeTab === 'setup' ? 'active' : ''}" data-tab="setup">
            <span class="tab-step">Once</span>
            <span>Setup</span>
          </button>
        </nav>

        <div id="pwa-tab-body"></div>
      </div>
    `;

    container.querySelectorAll('[data-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        sfx.playTap();
        stopVoiceCommand();
        updateState({ activeTab: btn.dataset.tab });
      });
    });

    const tabBody = container.querySelector('#pwa-tab-body');
    const computed = getComputedIrrigation();

    if (state.activeTab === 'setup') {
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
