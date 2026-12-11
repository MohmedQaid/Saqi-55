import {
  simulate365Days,
  getWeeklyWellSalinityDsm
} from '../science/irrigationModel.js';
import { fetchHistorical365Weather } from '../science/weatherService.js';
import { createFarmCanvasController } from './farmCanvas.js';
import { renderSidePanelApp } from './sidePanelApp.js';
import { renderResultsShowcase } from './resultsView.js';
import { sfx } from '../audio/soundEffects.js';
import { stopVoiceCommand } from '../audio/voiceGuide.js';

const SEASONAL_CHECK_WEEKS = [
  4, 7, 10, 13, 16, 19, 22, 25, 28, 31, 34, 37, 40, 43, 46, 49, 52
];

export function mountGameExperience(container, { onNavigateApp } = {}) {
  let destroyed = false;
  let canvasCtrl = null;
  let simTimer = null;
  let saltFlashClearTimer = null;

  const state = {
    stage: 'level1',
    level1Completed: false,
    level2Completed: false,
    weatherDays: [],
    weatherSourceLabel: '',
    simResult: null,

    phase: 'l1_intro',
    dayIndex: 0,
    simSpeed: 1,
    widgetMinimized: false,
    isNearBubbler: false,
    measureSeconds: 0,
    measuredFlowLpm: 15.0,
    sampledEcwDsm: getWeeklyWellSalinityDsm(1, 15.0),
    saltFlashActive: false,
    triggeredWeeks: new Set(),
    workerLang: 'en',
    breachAlertPlayed: false
  };

  function clearSimTimer() {
    if (simTimer) {
      clearInterval(simTimer);
      simTimer = null;
    }
    if (saltFlashClearTimer) {
      clearTimeout(saltFlashClearTimer);
      saltFlashClearTimer = null;
    }
  }

  function destroyCanvas() {
    if (canvasCtrl) {
      canvasCtrl.destroy();
      canvasCtrl = null;
    }
  }

  async function initData() {
    const fallback = await fetchHistorical365Weather({ preferFastOfflineFirst: true });
    if (destroyed) return;
    state.weatherDays = fallback.days;
    state.weatherSourceLabel = fallback.sourceLabel;
    state.simResult = simulate365Days({
      dailyWeather: state.weatherDays,
      ecwDsm: 15.0,
      seasonalSalinity: true,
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
        seasonalSalinity: true,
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
    state.saltFlashActive = false;
    state.triggeredWeeks = new Set();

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
      state.phase = 'l2_locate';
      state.widgetMinimized = false;
      state.measureSeconds = 0;
      state.sampledEcwDsm = state.simResult.days[0].ecwDsm;
      renderPlayableLevel();
      canvasCtrl?.setWorldState({
        workerNormX: 0.22,
        targetNormX: 0.22,
        valveOpen: false,
        flowIntensity: 0.85,
        et0: state.simResult.days[0].et0,
        cumM3: 0,
        quotaM3: state.simResult.quotaM3,
        saltCrust: 0.04,
        stressLevel: 0.0,
        dayOfYear: 1,
        saltDipTargetEcw: state.sampledEcwDsm,
        holdingSaltPen: false,
        interactionMode: 'none'
      });
      state.isNearBubbler = Boolean(canvasCtrl?.isWorkerNearBubbler());
      refreshMobileWidget();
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
      onProximityChange: (near) => {
        state.isNearBubbler = near;
        if (state.stage === 'level2') {
          refreshMobileWidget();
        }
      },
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
      onSaltDipStarted: () => {
        state.phase = 'l2_salt_dipping';
        updateHudAndFooter();
        refreshMobileWidget();
      },
      onSaltPenSampled: ({ ecwDsm }) => {
        state.sampledEcwDsm = ecwDsm;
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
      l2_salt_dipping: 'salt_dipping',
      l2_salt_confirm: 'salt_confirm',
      l2_ready_voice: 'ready_voice',
      l2_running: 'running_year',
      l2_done: 'year_done'
    };

    renderSidePanelApp(mwMount, {
      step: stepMap[state.phase] || 'locate',
      minimized: state.widgetMinimized,
      isNearBubbler: state.isNearBubbler,
      measureSeconds: state.measureSeconds,
      flowLpm: state.measuredFlowLpm,
      ecwDsm: state.sampledEcwDsm,
      saltFlashActive: state.saltFlashActive,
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
      onMeasureAction: () => {
        canvasCtrl?.triggerMeasureBubbler();
      },
      onSaltDipAction: () => {
        canvasCtrl?.triggerSaltPenDip(state.sampledEcwDsm);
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
    state.triggeredWeeks = new Set();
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
      const stepDays = state.simSpeed === 3 ? 6 : 2;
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

        if (!canvasCtrl?.isSeasonalFlashBusy?.()) {
          for (const targetWeek of SEASONAL_CHECK_WEEKS) {
            if (d.week >= targetWeek && !state.triggeredWeeks.has(targetWeek)) {
              state.triggeredWeeks.add(targetWeek);
              state.saltFlashActive = true;
              canvasCtrl?.triggerSeasonalSaltFlash({
                ecwDsm: d.ecwDsm,
                week: targetWeek
              });
              refreshMobileWidget();
              if (saltFlashClearTimer) clearTimeout(saltFlashClearTimer);
              saltFlashClearTimer = setTimeout(() => {
                if (!destroyed) {
                  state.saltFlashActive = false;
                  if (state.stage === 'level2') refreshMobileWidget();
                }
              }, 780);
              break;
            }
          }
        }

        if (state.dayIndex % 14 === 0 || state.dayIndex === 364) {
          refreshMobileWidget();
        }
      }

      updateHudAndFooter();

      if (state.dayIndex >= 364) {
        clearSimTimer();
        canvasCtrl?.setWorldState({
          valveOpen: false,
          holdingSaltPen: false,
          seasonalFlashTimer: 0
        });
        if (mode === 'level1') {
          state.phase = 'l1_done';
          state.level1Completed = true;
        } else {
          state.phase = 'l2_done';
          state.level2Completed = true;
          state.saltFlashActive = false;
          state.widgetMinimized = false;
          sfx.playMeterBeep();
          refreshMobileWidget();
        }
        updateHudAndFooter();
      }
    }, 85);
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
      state.saltFlashActive = false;
      state.widgetMinimized = false;
      canvasCtrl?.setWorldState({
        valveOpen: false,
        holdingSaltPen: false,
        seasonalFlashTimer: 0,
        dayOfYear: 365,
        et0: d.et0,
        cumM3: d.cumSaqiM3,
        saltCrust: d.saqiSurfaceCrust,
        stressLevel: 0.0
      });
      sfx.playMeterBeep();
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

    const l2SetupPhases = [
      'l2_locate',
      'l2_measure',
      'l2_measuring',
      'l2_salt_sample',
      'l2_salt_dipping',
      'l2_salt_confirm'
    ];
    const isL2Uncalibrated = !isL1 && l2SetupPhases.includes(state.phase);
    const notStartedYet =
      state.phase === 'l1_intro' ||
      isL2Uncalibrated ||
      state.phase === 'l2_ready_voice';

    const dailyWaterText = isL2Uncalibrated
      ? '— L/day'
      : `${isL1 ? 275 : d.saqiPalmLiters} L/day`;
    const cumM3 = notStartedYet ? 0 : isL1 ? d.cumTradM3 : d.cumSaqiM3;
    const quotaM3 = state.simResult.quotaM3;
    const overQuota = cumM3 > quotaM3;
    const quotaPct = Math.min(100, Math.max(0, (cumM3 / quotaM3) * 100)).toFixed(1);
    const yearPct = notStartedYet
      ? '0.0'
      : Math.min(100, Math.max(0, (d.day / 365) * 100)).toFixed(1);

    const l1Done = state.level1Completed && state.stage !== 'level1';
    const l2Done = state.level2Completed && state.stage !== 'level2';

    hudBar.innerHTML = `
      <div class="hud-progression-row" role="navigation" aria-label="Level Progression">
        <button type="button" class="prog-step ${
          state.stage === 'level1' ? 'active' : l1Done ? 'done' : ''
        }" data-lvl="level1">
          <span class="prog-num">${l1Done ? '✓' : '1'}</span>
          <span>Level 1 · Old Habit</span>
        </button>
        <span class="prog-connector ${state.level1Completed ? 'done' : ''}" aria-hidden="true"></span>
        <button type="button" class="prog-step ${
          state.stage === 'level2' ? 'active' : l2Done ? 'done' : ''
        }" data-lvl="level2">
          <span class="prog-num">${l2Done || state.phase === 'l2_done' ? '✓' : '2'}</span>
          <span>Level 2 · SAQI 55</span>
        </button>
      </div>

      <div class="hud-stats-row" aria-label="Daily Water Allocation">
        <div class="stat-metric inline ${isL2Uncalibrated ? 'pending' : !isL1 ? 'good' : ''}">
          <span class="stat-caption">Daily Water</span>
          <span class="stat-value num-tabular">${dailyWaterText}</span>
        </div>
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
        ? '⚠ 6,000 m³ legal well limit exceeded — salt crusting soil'
        : 'Watering 275 L/palm every single day…';
    } else if (state.phase === 'l1_done') {
      promptText = '10,038 m³ used — Legal limit broken & palms salt-stressed.';
      actionHtml = `<button type="button" class="btn-primary" id="next-to-l2-btn" style="min-height:40px; padding:6px 18px; font-size:0.88rem;">Next: Level 2 (SAQI 55) →</button>`;
    } else if (state.phase === 'l2_locate') {
      promptText = 'Tap Locate Farm on the SAQI 55 phone';
    } else if (state.phase === 'l2_measure') {
      promptText = state.isNearBubbler
        ? 'Press Measure on the SAQI 55 phone (10L bucket test)'
        : 'Use Move buttons below to reach the first palm';
    } else if (state.phase === 'l2_measuring') {
      promptText = 'Measuring 10-Liter bucket flow at the bubbler…';
    } else if (state.phase === 'l2_salt_sample') {
      promptText = 'Press Dip Salt Pen on the SAQI 55 phone';
    } else if (state.phase === 'l2_salt_dipping') {
      promptText = 'Dipping 50 AED salt pen into sample cup…';
    } else if (state.phase === 'l2_salt_confirm') {
      promptText = `Confirm ${state.sampledEcwDsm.toFixed(1)} dS/m on the SAQI 55 phone`;
    } else if (state.phase === 'l2_ready_voice') {
      promptText = 'Tap Voice or Run Year on the SAQI 55 phone';
    } else if (state.phase === 'l2_running') {
      promptText = state.saltFlashActive
        ? `Weekly Salt Check (Week ${d.week}): ${d.ecwDsm.toFixed(1)} dS/m — updating daily valve!`
        : `Adapting to weather & weekly salt (${d.saqiPalmLiters} L/day · ${d.ecwDsm.toFixed(1)} dS/m)…`;
    } else if (state.phase === 'l2_done') {
      const saqiTotal = Math.round(state.simResult.totalSaqiM3).toLocaleString();
      promptText = `${saqiTotal} m³ used across 52 weekly salt checks — Under the 6,000 m³ limit!`;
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
      <div class="dual-bars-grid" aria-label="Well Limit and Year Progress">
        <span class="bar-row-label ${overQuota ? 'overflow' : ''}">Well Limit</span>
        <div class="quota-bar-track ${overQuota ? 'overflow' : ''}">
          <div class="quota-bar-fill ${overQuota ? 'overflow' : ''}" style="width:${quotaPct}%;"></div>
        </div>
        <span class="bar-row-value num-tabular ${overQuota ? 'overflow' : ''}">${overQuota ? '⚠ ' : ''}${Math.round(cumM3).toLocaleString()} / 6,000 m³</span>

        <span class="bar-row-label">Year</span>
        <div class="year-bar-track">
          <div class="year-bar-fill" style="width:${yearPct}%;"></div>
        </div>
        <span class="bar-row-value num-tabular">Day ${d.day} / 365</span>
      </div>
      <div class="footer-controls-row">
        <div class="footer-prompt">${promptText}</div>
        <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap; justify-content:center;">
          ${
            showWalkButtons
              ? `
            <div class="walk-controls" role="group" aria-label="Move Worker">
              <span class="walk-label">Move</span>
              <button type="button" class="walk-btn" id="walk-left-btn">◀ Left</button>
              <button type="button" class="walk-btn" id="walk-right-btn">Right ▶</button>
            </div>
          `
              : ''
          }
          ${actionHtml}
        </div>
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
