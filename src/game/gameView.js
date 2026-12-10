/**
 * SAQI 55 — Zero-Scroll 2-Level Farm Game + Final Key-Numbers Reveal (/sim)
 *
 * Level 2 embeds the SAQI 55 Mobile Phone Widget directly inside the farm scene
 * (top-right floating smartphone overlay) so Locating, 10s Bubbler Measurement,
 * Salt Pen Confirmation, and Daily Valve Voice all happen on one screen with zero scroll!
 */

import { simulate365Days } from '../science/irrigationModel.js';
import { fetchHistorical365Weather } from '../science/weatherService.js';
import { createFarmCanvasController } from './farmCanvas.js';
import { renderSidePanelApp } from './sidePanelApp.js';
import { renderResultsShowcase } from './resultsView.js';
import { sfx } from '../audio/soundEffects.js';
import { stopVoiceCommand } from '../audio/voiceGuide.js';

const MONTH_NAMES = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
];

export function mountGameExperience(container, { onNavigateApp } = {}) {
  let destroyed = false;
  let canvasCtrl = null;
  let simTimer = null;

  const state = {
    stage: 'level1', // 'level1' | 'level2' | 'results'
    level1Completed: false,
    level2Completed: false,
    weatherDays: [],
    simResult: null,

    phase: 'l1_intro',
    dayIndex: 0,
    simSpeed: 1,
    widgetMinimized: false,
    measureSeconds: 0,
    measuredFlowLpm: 15.0,
    workerLang: 'en',
    breachAlertPlayed: false
  };

  function clearSimTimer() {
    if (simTimer) {
      clearInterval(simTimer);
      simTimer = null;
    }
  }

  function destroyCanvas() {
    if (canvasCtrl) {
      canvasCtrl.destroy();
      canvasCtrl = null;
    }
  }

  async function initData() {
    // Render immediately with local fallback, then upgrade seamlessly to live 2025 Open-Meteo ERA5 archive
    const fallback = await fetchHistorical365Weather({ preferFastOfflineFirst: true });
    if (destroyed) return;
    state.weatherDays = fallback.days;
    state.weatherSourceLabel = fallback.sourceLabel;
    state.simResult = simulate365Days({
      dailyWeather: state.weatherDays,
      ecwDsm: 15.0,
      palmStage: 'adult',
      flowLpm: 15.0,
      palmsPerZone: 100
    });
    startStage('level1');

    const liveArchive = await fetchHistorical365Weather({ preferFastOfflineFirst: false });
    if (!destroyed && liveArchive.source !== fallback.source) {
      state.weatherDays = liveArchive.days;
      state.weatherSourceLabel = liveArchive.sourceLabel;
      state.simResult = simulate365Days({
        dailyWeather: state.weatherDays,
        ecwDsm: 15.0,
        palmStage: 'adult',
        flowLpm: state.measuredFlowLpm,
        palmsPerZone: 100
      });
      if (state.stage !== 'results') {
        updateHudAndFooter();
        if (state.stage === 'level2') refreshMobileWidget();
      }
    }
  }

  function startStage(targetStage) {
    clearSimTimer();
    stopVoiceCommand();
    destroyCanvas();

    state.stage = targetStage;
    state.dayIndex = 0;
    state.breachAlertPlayed = false;

    if (targetStage === 'level1') {
      state.phase = 'l1_intro';
      renderPlayableLevel();
      canvasCtrl?.setWorldState({
        workerNormX: 0.28,
        targetNormX: 0.28,
        valveOpen: false,
        flowIntensity: 1.45,
        et0: state.simResult.days[0].et0,
        cumM3: 0,
        quotaM3: state.simResult.quotaM3,
        saltCrust: 0.05,
        stressLevel: 0.0,
        dayOfYear: 1,
        holdingSaltPen: false,
        interactionMode: 'go_open_valve_l1'
      });
    } else if (targetStage === 'level2') {
      // Mobile widget opens immediately right inside the Level 2 viewport — no bottom tab!
      state.phase = 'l2_locate';
      state.widgetMinimized = false;
      state.measureSeconds = 0;
      renderPlayableLevel();
      canvasCtrl?.setWorldState({
        workerNormX: 0.24,
        targetNormX: 0.24,
        valveOpen: false,
        flowIntensity: 0.85,
        et0: state.simResult.days[0].et0,
        cumM3: 0,
        quotaM3: state.simResult.quotaM3,
        saltCrust: 0.04,
        stressLevel: 0.0,
        dayOfYear: 1,
        holdingSaltPen: false,
        interactionMode: 'none'
      });
    } else {
      renderResults();
    }
  }

  function renderPlayableLevel() {
    const showMobileWidget = state.stage === 'level2';

    container.innerHTML = `
      <div class="sim-page">
        <section class="farm-viewport-card">
          <div class="farm-hud-bar" id="hud-bar"></div>
          <div class="canvas-wrap" id="farm-canvas-mount">
            <div class="mobile-widget-host" id="mobile-widget-mount" style="${
              showMobileWidget ? '' : 'display:none;'
            }"></div>
          </div>
          <div class="farm-footer-bar" id="footer-bar"></div>
        </section>
      </div>
    `;

    const canvasMount = container.querySelector('#farm-canvas-mount');
    canvasCtrl = createFarmCanvasController(canvasMount, {
      onOpenLevel1Valve: () => beginLevel1YearRun(),
      onMeasureStarted: () => {
        state.phase = 'l2_measuring';
        updateHudAndFooter();
        refreshMobileWidget();
      },
      onMeasureProgress: (sec) => {
        const prevWhole = Math.floor(state.measureSeconds);
        state.measureSeconds = sec;
        if (Math.floor(sec) !== prevWhole) {
          refreshMobileWidget();
        }
      },
      onMeasureComplete: ({ flowLpm }) => {
        state.measuredFlowLpm = flowLpm;
        state.phase = 'l2_salt_sample';
        updateHudAndFooter();
        refreshMobileWidget();
      },
      onSaltPenSampled: () => {
        state.phase = 'l2_salt_confirm';
        state.widgetMinimized = false;
        updateHudAndFooter();
        refreshMobileWidget();
      }
    });

    updateHudAndFooter();
    if (showMobileWidget) {
      refreshMobileWidget();
    }
  }

  function refreshMobileWidget() {
    const mwMount = container.querySelector('#mobile-widget-mount');
    if (!mwMount || state.stage !== 'level2') return;

    const stepMap = {
      l2_locate: 'locate',
      l2_measure: 'measure',
      l2_measuring: 'measuring',
      l2_salt_sample: 'salt_sample',
      l2_salt_confirm: 'salt_confirm',
      l2_ready_voice: 'ready_voice',
      l2_running: 'running_year',
      l2_done: 'running_year'
    };

    renderSidePanelApp(mwMount, {
      step: stepMap[state.phase] || 'locate',
      minimized: state.widgetMinimized,
      measureSeconds: state.measureSeconds,
      flowLpm: state.measuredFlowLpm,
      ecwDsm: 15.0,
      currentDayRecord: state.simResult?.days?.[state.dayIndex] || null,
      workerLang: state.workerLang,
      onToggleMinimize: (nextMin) => {
        state.widgetMinimized = nextMin;
        refreshMobileWidget();
      },
      onLocateClicked: () => {
        state.phase = 'l2_measure';
        canvasCtrl?.setWorldState({ interactionMode: 'go_measure_bubbler' });
        updateHudAndFooter();
        refreshMobileWidget();
      },
      onWalkToBubblerHint: () => {
        canvasCtrl?.walkWorkerToNormX(0.33);
      },
      onConfirmSaltClicked: () => {
        state.phase = 'l2_ready_voice';
        canvasCtrl?.setWorldState({
          interactionMode: 'none',
          holdingSaltPen: false
        });
        updateHudAndFooter();
        refreshMobileWidget();
      },
      onLanguageChange: (nextLang) => {
        state.workerLang = nextLang;
        refreshMobileWidget();
      },
      onRunSmartYear: () => {
        beginLevel2YearRun();
      }
    });
  }

  function beginLevel1YearRun() {
    state.phase = 'l1_running';
    state.dayIndex = 0;
    canvasCtrl?.setWorldState({
      interactionMode: 'none',
      valveOpen: true,
      flowIntensity: 1.45
    });
    startYearLoop('level1');
  }

  function beginLevel2YearRun() {
    state.phase = 'l2_running';
    state.dayIndex = 0;
    canvasCtrl?.setWorldState({
      interactionMode: 'none',
      valveOpen: true,
      flowIntensity: 0.80
    });
    refreshMobileWidget();
    startYearLoop('level2');
  }

  function startYearLoop(mode) {
    clearSimTimer();
    simTimer = setInterval(() => {
      const stepDays = state.simSpeed === 3 ? 7 : 3;
      state.dayIndex = Math.min(364, state.dayIndex + stepDays);
      const d = state.simResult.days[state.dayIndex];

      if (mode === 'level1') {
        const breached = d.cumTradM3 > state.simResult.quotaM3;
        if (breached && !state.breachAlertPlayed) {
          state.breachAlertPlayed = true;
          sfx.playMeterTick(true);
        }
        canvasCtrl?.setWorldState({
          dayOfYear: d.day,
          et0: d.et0,
          cumM3: d.cumTradM3,
          saltCrust: d.tradSurfaceCrust,
          stressLevel: Math.min(0.92, (d.day / 365) * 0.9),
          flowIntensity: 1.45
        });
      } else {
        canvasCtrl?.setWorldState({
          dayOfYear: d.day,
          et0: d.et0,
          cumM3: d.cumSaqiM3,
          saltCrust: d.saqiSurfaceCrust,
          stressLevel: 0.0,
          flowIntensity: 0.55 + (d.saqiPalmLiters / 240) * 0.5
        });
        if (state.dayIndex % 21 === 0 || state.dayIndex === 364) {
          refreshMobileWidget();
        }
      }

      updateHudAndFooter();

      if (state.dayIndex >= 364) {
        clearSimTimer();
        canvasCtrl?.setWorldState({ valveOpen: false });
        if (mode === 'level1') {
          state.phase = 'l1_done';
          state.level1Completed = true;
        } else {
          state.phase = 'l2_done';
          state.level2Completed = true;
          refreshMobileWidget();
        }
        updateHudAndFooter();
      }
    }, 80);
  }

  function finishCurrentYearInstantly() {
    clearSimTimer();
    state.dayIndex = 364;
    const d = state.simResult.days[364];
    if (state.stage === 'level1') {
      state.phase = 'l1_done';
      state.level1Completed = true;
      canvasCtrl?.setWorldState({
        valveOpen: false,
        dayOfYear: 365,
        et0: d.et0,
        cumM3: d.cumTradM3,
        saltCrust: d.tradSurfaceCrust,
        stressLevel: 0.9
      });
    } else {
      state.phase = 'l2_done';
      state.level2Completed = true;
      canvasCtrl?.setWorldState({
        valveOpen: false,
        dayOfYear: 365,
        et0: d.et0,
        cumM3: d.cumSaqiM3,
        saltCrust: d.saqiSurfaceCrust,
        stressLevel: 0.0
      });
      refreshMobileWidget();
    }
    updateHudAndFooter();
  }

  function updateHudAndFooter() {
    const hudBar = container.querySelector('#hud-bar');
    const footerBar = container.querySelector('#footer-bar');
    if (!hudBar || !footerBar || !state.simResult) return;

    const d = state.simResult.days[state.dayIndex];
    const isL1 = state.stage === 'level1';
    const monthName = MONTH_NAMES[d.monthIndex] || 'Jan';

    const notStartedYet =
      state.phase === 'l1_intro' ||
      [
        'l2_locate',
        'l2_measure',
        'l2_measuring',
        'l2_salt_sample',
        'l2_salt_confirm',
        'l2_ready_voice'
      ].includes(state.phase);

    const dailyLiters = isL1 ? 275 : d.saqiPalmLiters;
    const cumM3 = notStartedYet ? 0 : isL1 ? d.cumTradM3 : d.cumSaqiM3;
    const overQuota = cumM3 > state.simResult.quotaM3;

    hudBar.innerHTML = `
      <div class="level-tag-group">
        <button type="button" class="level-switch-pill ${
          state.stage === 'level1' ? 'active' : state.level1Completed ? 'done' : ''
        }" data-lvl="level1">
          Level 1 · Old Habit
        </button>
        <button type="button" class="level-switch-pill ${
          state.stage === 'level2' ? 'active' : state.level2Completed ? 'done' : ''
        }" data-lvl="level2">
          Level 2 · SAQI 55
        </button>
      </div>

      <div class="hud-key-stats">
        <span class="key-stat-pill num-tabular">${monthName} · Day ${d.day}</span>
        <span class="key-stat-pill num-tabular">💧 ${dailyLiters} L/day</span>
        <span class="key-stat-pill num-tabular ${overQuota ? 'danger' : cumM3 > 0 ? 'good' : ''}">
          ${overQuota ? '⚠️ ' : ''}${Math.round(cumM3).toLocaleString()} / 6,000 m³
        </span>
      </div>
    `;

    hudBar.querySelectorAll('[data-lvl]').forEach((btn) => {
      btn.addEventListener('click', () => {
        sfx.playTap();
        startStage(btn.dataset.lvl);
      });
    });

    const isRunning = state.phase === 'l1_running' || state.phase === 'l2_running';
    const showWalkButtons = ['l1_intro', 'l2_measure', 'l2_salt_sample'].includes(state.phase);

    let promptText = '';
    let actionHtml = '';

    if (state.phase === 'l1_intro') {
      promptText = 'Open the hand valve (275 L/day fixed habit)';
    } else if (state.phase === 'l1_running') {
      promptText = overQuota
        ? '⚠️ 6,000 m³ legal well limit exceeded — salt crusting soil'
        : 'Watering 275 L/palm every single day…';
    } else if (state.phase === 'l1_done') {
      promptText = '10,038 m³ used — Legal limit broken & palms salt-stressed.';
      actionHtml = `<button type="button" class="btn-primary" id="next-to-l2-btn" style="min-height:40px; padding:6px 18px; font-size:0.88rem;">Next: Level 2 (SAQI 55) →</button>`;
    } else if (state.phase === 'l2_locate') {
      promptText = 'Tap Locate on the SAQI 55 phone widget';
    } else if (state.phase === 'l2_measure') {
      promptText = 'Walk to the palm bubbler and press Measure (10s)';
    } else if (state.phase === 'l2_measuring') {
      promptText = 'Measuring 10-Liter bucket flow at the bubbler…';
    } else if (state.phase === 'l2_salt_sample') {
      promptText = 'Press Test Salt Pen at the running bubbler';
    } else if (state.phase === 'l2_salt_confirm') {
      promptText = 'Tap Confirm (15.0 dS/m) on the SAQI 55 widget';
    } else if (state.phase === 'l2_ready_voice') {
      promptText = 'Tap Voice or Run Year on the SAQI 55 widget';
    } else if (state.phase === 'l2_running') {
      promptText = `Adjusting daily water to weather (${d.saqiPalmLiters} L/day)…`;
    } else if (state.phase === 'l2_done') {
      const saqiTotal = Math.round(state.simResult.totalSaqiM3).toLocaleString();
      promptText = `${saqiTotal} m³ used — Under the 6,000 m³ legal limit!`;
      actionHtml = `<button type="button" class="btn-primary" id="goto-results-btn" style="min-height:40px; padding:6px 18px; font-size:0.88rem;">See Key Numbers →</button>`;
    }

    if (isRunning) {
      actionHtml = `
        <div style="display:flex; gap:6px; align-items:center;">
          <button type="button" class="preset-chip ${state.simSpeed === 1 ? 'active' : ''}" id="spd-1x">1×</button>
          <button type="button" class="preset-chip ${state.simSpeed === 3 ? 'active' : ''}" id="spd-3x">3×</button>
          <button type="button" class="btn-secondary" id="spd-skip" style="min-height:34px; padding:4px 12px; font-size:0.8rem;">Finish Year →</button>
        </div>
      `;
    }

    footerBar.innerHTML = `
      <div class="footer-prompt">${promptText}</div>
      <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
        ${
          showWalkButtons
            ? `
          <div class="walk-controls" aria-label="Move Worker">
            <button type="button" class="walk-btn" id="walk-left-btn" title="Walk Left">◀</button>
            <button type="button" class="walk-btn" id="walk-right-btn" title="Walk Right">▶</button>
          </div>
        `
            : ''
        }
        ${actionHtml}
      </div>
    `;

    const bindHold = (btn, dir) => {
      if (!btn) return;
      const start = (e) => {
        e.preventDefault();
        canvasCtrl?.setMoveDirection(dir);
      };
      const stop = () => canvasCtrl?.setMoveDirection(0);
      btn.addEventListener('pointerdown', start);
      btn.addEventListener('pointerup', stop);
      btn.addEventListener('pointerleave', stop);
      btn.addEventListener('pointercancel', stop);
    };
    bindHold(footerBar.querySelector('#walk-left-btn'), -1);
    bindHold(footerBar.querySelector('#walk-right-btn'), 1);

    footerBar.querySelector('#spd-1x')?.addEventListener('click', () => {
      sfx.playTap();
      state.simSpeed = 1;
      updateHudAndFooter();
    });
    footerBar.querySelector('#spd-3x')?.addEventListener('click', () => {
      sfx.playTap();
      state.simSpeed = 3;
      updateHudAndFooter();
    });
    footerBar.querySelector('#spd-skip')?.addEventListener('click', () => {
      sfx.playTap();
      finishCurrentYearInstantly();
    });

    footerBar.querySelector('#next-to-l2-btn')?.addEventListener('click', () => {
      sfx.playTap();
      startStage('level2');
    });

    footerBar.querySelector('#goto-results-btn')?.addEventListener('click', () => {
      sfx.playTap();
      startStage('results');
    });
  }

  function renderResults() {
    container.innerHTML = `
      <div class="sim-page results-mode">
        <div id="results-mount"></div>
      </div>
    `;

    renderResultsShowcase(container.querySelector('#results-mount'), {
      simResult: state.simResult,
      onReplayDemo: () => startStage('level1'),
      onOpenRealApp: () => onNavigateApp?.()
    });
  }

  initData();

  return () => {
    destroyed = true;
    clearSimTimer();
    stopVoiceCommand();
    destroyCanvas();
  };
}
