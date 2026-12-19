import {
  MODEL_CONSTANTS,
  calculateBubblerFlowLpm,
  calculateDailyIrrigation
} from '../science/irrigationModel.js';
import { fetchLiveDailyWeather, isWeatherStale } from '../science/weatherService.js';
import { sfx } from '../audio/soundEffects.js';
import { stopVoiceCommand } from '../audio/voiceGuide.js';
import { renderSetupTab, GEAR_ICON_SVG } from './setupTab.js';
import { renderSaltCheckTab } from './saltCheckTab.js';
import { renderDailyCommandTab } from './dailyCommandTab.js';

const APP_STATE_KEY = 'saqi55_farmer_pwa_state_v4';
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

const DEFAULT_STATE = {
  userRole: null,
  isSetupComplete: false,
  activeModal: null,
  latitude: MODEL_CONSTANTS.AL_DHAFRA_COORDS.latitude,
  longitude: MODEL_CONSTANTS.AL_DHAFRA_COORDS.longitude,
  locationName: 'Al Dhafra',
  bucketSeconds: MODEL_CONSTANTS.DEFAULT_BUCKET_SECONDS_10L,
  palmStage: 'adult',
  palmsPerZone: MODEL_CONSTANTS.DEFAULT_PALMS_PER_ZONE,
  hasSweetWater: false,
  ecSweetDsm: MODEL_CONSTANTS.DEFAULT_EC_SWEET_DSM,
  workerLang: 'en',
  ecwDsm: 14.5,
  rawPenValue: 14.5,
  rawPenUnit: 'mS/cm',
  lastSaltConfirmedAt: null,
  weather: null,
  weatherLoading: false
};

export function getSalinityWindowStatus(lastSaltConfirmedAt) {
  if (!lastSaltConfirmedAt) {
    return {
      isValid: false,
      daysRemaining: 0,
      label: 'Set salinity'
    };
  }
  const ts = new Date(lastSaltConfirmedAt).getTime();
  if (!Number.isFinite(ts)) {
    return {
      isValid: false,
      daysRemaining: 0,
      label: 'Set salinity'
    };
  }
  const remainingMs = SEVEN_DAYS_MS - Math.max(0, Date.now() - ts);
  if (remainingMs <= 0) {
    return {
      isValid: false,
      daysRemaining: 0,
      label: 'Set salinity (0d left)'
    };
  }
  const daysRemaining = Math.max(1, Math.min(7, Math.ceil(remainingMs / (24 * 60 * 60 * 1000))));
  const dayWord = daysRemaining === 1 ? '1d left' : `${daysRemaining}d left`;
  return {
    isValid: true,
    daysRemaining,
    label: `Salinity · ${dayWord}`
  };
}

function loadPersistedState() {
  try {
    const raw = localStorage.getItem(APP_STATE_KEY);
    if (!raw) return { ...DEFAULT_STATE };
    return {
      ...DEFAULT_STATE,
      ...JSON.parse(raw),
      palmStage: 'adult',
      activeModal: null,
      weatherLoading: false
    };
  } catch {
    return { ...DEFAULT_STATE };
  }
}

function savePersistedState(state) {
  try {
    localStorage.setItem(
      APP_STATE_KEY,
      JSON.stringify({
        ...state,
        palmStage: 'adult',
        activeModal: null,
        weatherLoading: false
      })
    );
  } catch {}
}

export function mountFarmerApp(container) {
  let state = loadPersistedState();
  let destroyed = false;
  let cleanupTimerView = null;
  let cleanupModalView = null;

  const updateState = (patch, { skipRender = false } = {}) => {
    if (destroyed) return;
    state = { ...state, ...patch, palmStage: 'adult' };
    savePersistedState(state);
    if (!skipRender) render();
  };

  const applyUserRole = (role) => {
    if (role === 'tester') {
      updateState({
        userRole: 'tester',
        isSetupComplete: true,
        latitude: MODEL_CONSTANTS.AL_DHAFRA_COORDS.latitude,
        longitude: MODEL_CONSTANTS.AL_DHAFRA_COORDS.longitude,
        locationName: 'Al Dhafra',
        bucketSeconds: 40,
        ecwDsm: 14.5,
        rawPenValue: 14.5,
        rawPenUnit: 'mS/cm',
        lastSaltConfirmedAt: new Date().toISOString(),
        activeModal: null
      });
    } else {
      updateState({
        userRole: 'farmer',
        isSetupComplete: false,
        locationName: 'Al Dhafra',
        lastSaltConfirmedAt: null,
        activeModal: null
      });
    }
  };

  const refreshWeather = async () => {
    updateState({ weatherLoading: true }, { skipRender: true });
    const weather = await fetchLiveDailyWeather({
      latitude: state.latitude,
      longitude: state.longitude
    });
    if (!destroyed) {
      updateState({ weather, weatherLoading: false });
    }
  };

  const refreshWeatherIfStale = () => {
    if (destroyed || state.weatherLoading || state.activeModal) return;
    if (
      isWeatherStale(state.weather, {
        latitude: state.latitude,
        longitude: state.longitude
      })
    ) {
      refreshWeather();
    }
  };

  const onVisibilityChange = () => {
    if (document.visibilityState === 'visible') {
      refreshWeatherIfStale();
    }
  };
  document.addEventListener('visibilitychange', onVisibilityChange);

  function getComputedIrrigation() {
    const flowLpm = calculateBubblerFlowLpm(state.bucketSeconds);
    const et0MmDay = state.weather?.et0MmDay ?? 7.5;
    return calculateDailyIrrigation({
      et0MmDay,
      ecwDsm: state.ecwDsm,
      palmStage: 'adult',
      flowLpm,
      palmsPerZone: state.palmsPerZone,
      hasSweetWater: state.hasSweetWater,
      ecSweetDsm: state.ecSweetDsm
    });
  }

  const onKeyDown = (e) => {
    if (e.key === 'Escape' && state.activeModal) {
      sfx.playTap();
      updateState({ activeModal: null });
    }
  };
  window.addEventListener('keydown', onKeyDown);

  function render() {
    if (destroyed) return;
    if (cleanupTimerView) {
      cleanupTimerView();
      cleanupTimerView = null;
    }
    if (cleanupModalView) {
      cleanupModalView();
      cleanupModalView = null;
    }

    const salinityWindow = getSalinityWindowStatus(state.lastSaltConfirmedAt);

    container.innerHTML = `
      <div class="pwa-shell" dir="ltr">
        <section class="app-single-card" aria-label="SAQI 55 valve timer">
          <header class="app-card-topbar">
            <button
              type="button"
              class="app-top-btn ${
                state.activeModal === 'salinity'
                  ? 'active'
                  : !salinityWindow.isValid && state.isSetupComplete
                  ? 'attention'
                  : ''
              }"
              id="pwa-salinity-toggle-btn"
              aria-haspopup="dialog"
              aria-expanded="${state.activeModal === 'salinity'}"
            >
              <span class="status-dot ${salinityWindow.isValid ? 'ok' : 'warn'}" aria-hidden="true"></span>
              <span>${salinityWindow.label}</span>
            </button>

            <button
              type="button"
              class="app-top-btn app-settings-btn ${
                state.activeModal === 'settings'
                  ? 'active'
                  : !state.isSetupComplete
                  ? 'attention'
                  : ''
              }"
              id="pwa-setup-toggle-btn"
              aria-haspopup="dialog"
              aria-expanded="${state.activeModal === 'settings'}"
            >
              ${GEAR_ICON_SVG}
              <span>Settings</span>
            </button>
          </header>

          <div id="pwa-main-body" class="app-card-main"></div>
        </section>

        ${
          state.userRole === null
            ? `
          <div class="pwa-modal-backdrop" id="pwa-role-backdrop" role="dialog" aria-modal="true" aria-label="Choose app mode">
            <div class="pwa-modal-dialog">
              <section class="pwa-role-card">
                <h2 class="pwa-role-title">Testing or real farm?</h2>

                <div class="pwa-role-options">
                  <button type="button" class="pwa-role-btn tester" id="choose-role-tester">
                    <span class="pwa-role-btn-head"><span class="status-dot ok"></span><span>Just testing</span></span>
                    <span class="pwa-role-btn-desc">Loads sample Al Dhafra setup and salinity presets</span>
                  </button>

                  <button type="button" class="pwa-role-btn farmer" id="choose-role-farmer">
                    <span class="pwa-role-btn-head"><span class="status-dot"></span><span>Real farmer</span></span>
                    <span class="pwa-role-btn-desc">Enter your own farm location, bucket speed, and salt pen</span>
                  </button>
                </div>

                <div class="pwa-role-footnote">
                  Change anytime in <strong>Settings</strong>
                </div>
              </section>
            </div>
          </div>
        `
            : ''
        }

        ${
          state.activeModal
            ? `
          <div class="pwa-modal-backdrop" id="pwa-sheet-backdrop" role="dialog" aria-modal="true">
            <div class="pwa-modal-dialog" id="pwa-sheet-modal-body"></div>
          </div>
        `
            : ''
        }
      </div>
    `;

    container.querySelector('#choose-role-tester')?.addEventListener('click', () => {
      sfx.playTap();
      applyUserRole('tester');
    });

    container.querySelector('#choose-role-farmer')?.addEventListener('click', () => {
      sfx.playTap();
      applyUserRole('farmer');
    });

    container.querySelector('#pwa-salinity-toggle-btn')?.addEventListener('click', () => {
      sfx.playTap();
      stopVoiceCommand();
      updateState({
        activeModal: state.activeModal === 'salinity' ? null : 'salinity'
      });
    });

    container.querySelector('#pwa-setup-toggle-btn')?.addEventListener('click', () => {
      sfx.playTap();
      stopVoiceCommand();
      updateState({
        activeModal: state.activeModal === 'settings' ? null : 'settings'
      });
    });

    const mainBody = container.querySelector('#pwa-main-body');
    const computed = getComputedIrrigation();

    cleanupTimerView = renderDailyCommandTab(mainBody, {
      state,
      computed,
      salinityWindow,
      updateState
    });

    if (state.activeModal) {
      const backdrop = container.querySelector('#pwa-sheet-backdrop');
      const modalBody = container.querySelector('#pwa-sheet-modal-body');
      backdrop?.addEventListener('click', (e) => {
        if (e.target === backdrop) {
          sfx.playTap();
          updateState({ activeModal: null });
        }
      });
      if (modalBody) {
        if (state.activeModal === 'settings') {
          cleanupModalView = renderSetupTab(modalBody, {
            state,
            updateState,
            applyUserRole,
            refreshWeather
          });
        } else if (state.activeModal === 'salinity') {
          cleanupModalView = renderSaltCheckTab(modalBody, {
            state,
            updateState
          });
        }
      }
    }
  }

  render();
  refreshWeatherIfStale();

  return () => {
    destroyed = true;
    window.removeEventListener('keydown', onKeyDown);
    document.removeEventListener('visibilitychange', onVisibilityChange);
    stopVoiceCommand();
    if (cleanupTimerView) cleanupTimerView();
    if (cleanupModalView) cleanupModalView();
  };
}
