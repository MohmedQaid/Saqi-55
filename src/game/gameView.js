import {
  simulate365Days,
  getWeeklyWellSalinityDsm
} from '../science/irrigationModel.js';
import { fetchHistorical365Weather } from '../science/weatherService.js';
import { createFarmCanvasController } from './farmCanvas.js';
import { computeCelestialState } from './farmArt.js';
import { renderSidePanelApp } from './sidePanelApp.js';
import { renderResultsShowcase } from './resultsView.js';
import { SUN_ICON_SVG, MOON_ICON_SVG } from '../app/setupTab.js';
import { sfx } from '../audio/soundEffects.js';
import { stopVoiceCommand } from '../audio/voiceGuide.js';

export function mountGameExperience(container, { onNavigateApp } = {}) {
  let destroyed = false;
  let canvasCtrl = null;
  let simTimer = null;
  let saltFlashClearTimer = null;
  let lastRenderedControlsKey = '';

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
    whyOpen: false,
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
      if (state.stage === 'results') {
        renderResults();
      } else {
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
    state.whyOpen = false;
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
    lastRenderedControlsKey = '';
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
          updateHudAndFooter();
          refreshMobileWidget();
        }
      },
      onMeasureStarted: () => {
        state.phase = 'l2_measuring';
        updateHudAndFooter();
        refreshMobileWidget();
      },
      onMeasureProgress: (sec) => {
        const prevLeft = Math.ceil(5 - state.measureSeconds);
        state.measureSeconds = sec;
        if (Math.ceil(5 - sec) !== prevLeft) {
          refreshMobileWidget();
        }
      },
      onMeasureComplete: ({ flowLpm }) => {
        state.measuredFlowLpm = flowLpm;
        state.phase = 'l2_salt_sample';
        state.whyOpen = false;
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
      whyOpen: state.whyOpen,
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
      onToggleWhy: (nextWhy) => {
        state.whyOpen = nextWhy;
        refreshMobileWidget();
      },
      onLocateClicked: () => {
        state.phase = 'l2_measure';
        state.whyOpen = false;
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
        state.whyOpen = false;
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
    updateHudAndFooter();
    canvasCtrl?.setWorldState({
      interactionMode: 'none',
      dayOfYear: 1,
      smoothProgress: 0,
      simSpeed: state.simSpeed,
      isSimulatingYear: true,
      simMode: 'level1',
      flowIntensity: 1.45
    });
    startYearLoop('level1');
  }

  function beginLevel2YearRun() {
    state.phase = 'l2_running';
    state.whyOpen = false;
    state.dayIndex = 0;
    state.triggeredWeeks = new Set();
    updateHudAndFooter();
    canvasCtrl?.setWorldState({
      interactionMode: 'none',
      dayOfYear: 1,
      smoothProgress: 0,
      simSpeed: state.simSpeed,
      isSimulatingYear: true,
      simMode: 'level2',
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
      const progress = canvasCtrl?.getSmoothProgress?.() ?? state.dayIndex / 364;
      const celestial = computeCelestialState(progress, true, mode);

      if (mode === 'level1') {
        const breached = d.cumTradM3 > state.simResult.quotaM3;
        if (breached && !state.breachAlertPlayed) {
          state.breachAlertPlayed = true;
          sfx.playMeterTick(true);
        }
        canvasCtrl?.setWorldState({
          dayOfYear: d.day,
          simSpeed: state.simSpeed,
          isSimulatingYear: true,
          simMode: 'level1',
          et0: d.et0,
          cumM3: d.cumTradM3,
          saltCrust: d.tradSurfaceCrust,
          stressLevel: Math.min(0.92, (d.day / 365) * 0.9),
          flowIntensity: 1.45
        });
      } else {
        canvasCtrl?.setWorldState({
          dayOfYear: d.day,
          simSpeed: state.simSpeed,
          isSimulatingYear: true,
          simMode: 'level2',
          et0: d.et0,
          cumM3: d.cumSaqiM3,
          saltCrust: d.saqiSurfaceCrust,
          stressLevel: 0.0,
          flowIntensity: 0.55 + (d.saqiPalmLiters / 240) * 0.5
        });

        const inMorningCheckWindow =
          celestial.cyclePhase >= 0.16 &&
          celestial.cyclePhase <= 0.30 &&
          celestial.nightFactor < 0.05;

        if (
          inMorningCheckWindow &&
          !state.triggeredWeeks.has(celestial.cycleIndex) &&
          !canvasCtrl?.isSeasonalFlashBusy?.()
        ) {
          state.triggeredWeeks.add(celestial.cycleIndex);
          state.saltFlashActive = true;
          canvasCtrl?.triggerSeasonalSaltFlash({
            ecwDsm: d.ecwDsm,
            week: d.week
          });
          refreshMobileWidget();
          if (saltFlashClearTimer) clearTimeout(saltFlashClearTimer);
          saltFlashClearTimer = setTimeout(() => {
            if (!destroyed) {
              state.saltFlashActive = false;
              if (state.stage === 'level2') refreshMobileWidget();
            }
          }, 680);
        }

        if (state.dayIndex % 14 === 0 || state.dayIndex === 364) {
          refreshMobileWidget();
        }
      }

      updateHudAndFooter();

      if (state.dayIndex >= 364) {
        clearSimTimer();
        canvasCtrl?.setWorldState({
          isSimulatingYear: false,
          workerNormX: mode === 'level2' ? 0.33 : 0.26,
          targetNormX: mode === 'level2' ? 0.33 : 0.26,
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
    }, 100);
  }

  function finishCurrentYearInstantly() {
    clearSimTimer();
    state.dayIndex = 364;
    const d = state.simResult.days[364];
    if (state.stage === 'level1') {
      state.phase = 'l1_done';
      state.level1Completed = true;
      canvasCtrl?.setWorldState({
        isSimulatingYear: false,
        workerNormX: 0.26,
        targetNormX: 0.26,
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
        isSimulatingYear: false,
        workerNormX: 0.33,
        targetNormX: 0.33,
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

  function computePromptText(d, overQuota) {
    if (state.phase === 'l1_intro') {
      return 'Open the hand valve (275 L/day fixed habit)';
    }
    if (state.phase === 'l1_running') {
      return overQuota
        ? '6,000 m³ well legal annual limit exceeded — salt crusting soil'
        : 'Watering 275 L/palm every single day…';
    }
    if (state.phase === 'l1_done') {
      return '10,038 m³ used — legal annual limit exceeded and palms salt-stressed';
    }
    if (state.phase === 'l2_locate') {
      return 'Tap Locate farm on the SAQI 55 phone (or tap Why)';
    }
    if (state.phase === 'l2_measure') {
      return state.isNearBubbler
        ? 'Press Measure on the SAQI 55 phone (10L bucket test)'
        : 'Use Move buttons below to reach the first palm';
    }
    if (state.phase === 'l2_measuring') {
      return 'Measuring 10-liter bucket flow at the bubbler…';
    }
    if (state.phase === 'l2_salt_sample') {
      return 'Press Dip salt pen on the SAQI 55 phone';
    }
    if (state.phase === 'l2_salt_dipping') {
      return 'Dipping 50 AED salt pen into sample cup…';
    }
    if (state.phase === 'l2_salt_confirm') {
      return `Confirm ${state.sampledEcwDsm.toFixed(1)} dS/m on the SAQI 55 phone`;
    }
    if (state.phase === 'l2_ready_voice') {
      return 'Tap voice or Run year on the SAQI 55 phone';
    }
    if (state.phase === 'l2_running') {
      return state.saltFlashActive
        ? `Weekly salt check (Week ${d.week}): ${d.ecwDsm.toFixed(1)} dS/m — updating daily valve`
        : `Adapting to weather and weekly salt (${d.saqiPalmLiters} L/day · ${d.ecwDsm.toFixed(1)} dS/m)…`;
    }
    if (state.phase === 'l2_done') {
      const saqiTotal = Math.round(state.simResult.totalSaqiM3).toLocaleString();
      return `${saqiTotal} m³ used across 52 weekly checks — under the 6,000 m³ legal annual limit`;
    }
    return '';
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
    const promptText = computePromptText(d, overQuota);

    const isRunning = state.phase === 'l1_running' || state.phase === 'l2_running';
    const progress = isRunning
      ? canvasCtrl?.getSmoothProgress?.() ?? state.dayIndex / 364
      : 0;
    const celestial = computeCelestialState(
      progress,
      isRunning,
      isL1 ? 'level1' : 'level2'
    );
    const dayIcon = celestial.nightFactor > 0.5 ? MOON_ICON_SVG : SUN_ICON_SVG;
    const isNightKey = celestial.nightFactor > 0.5 ? 'n' : 'd';

    const controlsKey = `${state.stage}|${state.phase}|${state.simSpeed}|${state.level1Completed}|${state.level2Completed}`;

    if (controlsKey === lastRenderedControlsKey) {
      const dayIconEl = hudBar.querySelector('#hud-day-icon');
      const dayNumEl = hudBar.querySelector('#hud-day-num');
      if (dayIconEl && dayIconEl.dataset.mode !== isNightKey) {
        dayIconEl.dataset.mode = isNightKey;
        dayIconEl.innerHTML = dayIcon;
      }
      if (dayNumEl) dayNumEl.textContent = `${d.day}`;

      const dwMetric = hudBar.querySelector('#hud-daily-water-metric');
      const dwVal = hudBar.querySelector('#hud-daily-water-val');
      if (dwMetric && dwVal) {
        dwMetric.className = `stat-metric inline ${isL2Uncalibrated ? 'pending' : !isL1 ? 'good' : ''}`;
        dwVal.textContent = dailyWaterText;
      }

      const limitLbl = footerBar.querySelector('#bar-limit-lbl');
      const limitTrack = footerBar.querySelector('#bar-limit-track');
      const limitFill = footerBar.querySelector('#bar-limit-fill');
      const limitVal = footerBar.querySelector('#bar-limit-val');
      const yearFill = footerBar.querySelector('#bar-year-fill');
      const yearVal = footerBar.querySelector('#bar-year-val');
      const promptEl = footerBar.querySelector('#footer-prompt-text');

      if (limitLbl) limitLbl.classList.toggle('overflow', overQuota);
      if (limitTrack) limitTrack.classList.toggle('overflow', overQuota);
      if (limitFill) {
        limitFill.classList.toggle('overflow', overQuota);
        limitFill.style.width = `${quotaPct}%`;
      }
      if (limitVal) {
        limitVal.classList.toggle('overflow', overQuota);
        limitVal.textContent = `${Math.round(cumM3).toLocaleString()} / 6,000 m³`;
      }
      if (yearFill) yearFill.style.width = `${yearPct}%`;
      if (yearVal) yearVal.textContent = `Day ${d.day} / 365`;
      if (promptEl) promptEl.textContent = promptText;
      return;
    }

    lastRenderedControlsKey = controlsKey;

    const l1Done = state.level1Completed && state.stage !== 'level1';
    const l2Done = state.level2Completed && state.stage !== 'level2';

    hudBar.innerHTML = `
      <div class="hud-progression-row" role="navigation" aria-label="Level Progression">
        <button type="button" class="prog-step ${
          state.stage === 'level1' ? 'active' : l1Done ? 'done' : ''
        }" data-lvl="level1">
          <span class="prog-num">${l1Done ? '✓' : '1'}</span>
          <span>Level 1<span class="prog-sub"> · Old habit</span></span>
        </button>
        <span class="prog-connector ${state.level1Completed ? 'done' : ''}" aria-hidden="true"></span>
        <button type="button" class="prog-step ${
          state.stage === 'level2' ? 'active' : l2Done ? 'done' : ''
        }" data-lvl="level2">
          <span class="prog-num">${l2Done || state.phase === 'l2_done' ? '✓' : '2'}</span>
          <span>Level 2<span class="prog-sub"> · SAQI 55</span></span>
        </button>
        <span class="prog-connector ${state.level2Completed ? 'done' : ''}" aria-hidden="true"></span>
        <button type="button" class="prog-step ${
          state.stage === 'results' ? 'active' : ''
        }" data-lvl="results">
          <span class="prog-num">3</span>
          <span>Key numbers</span>
        </button>
      </div>

      <div class="hud-stats-row" aria-label="Day counter and daily water">
        <div class="hud-day-badge" aria-label="Current day">
          <span class="hud-day-icon" id="hud-day-icon" data-mode="${isNightKey}">${dayIcon}</span>
          <span class="hud-day-lbl">Day</span>
          <span class="hud-day-num num-tabular" id="hud-day-num">${d.day}</span>
          <span class="hud-day-total num-tabular">/ 365</span>
        </div>
        <span class="stat-divider" aria-hidden="true"></span>
        <div class="stat-metric inline ${isL2Uncalibrated ? 'pending' : !isL1 ? 'good' : ''}" id="hud-daily-water-metric">
          <span class="stat-caption">Daily water</span>
          <span class="stat-value num-tabular" id="hud-daily-water-val">${dailyWaterText}</span>
        </div>
      </div>
    `;

    hudBar.querySelectorAll('[data-lvl]').forEach((btn) => {
      btn.addEventListener('click', () => {
        sfx.playTap();
        startStage(btn.dataset.lvl);
      });
    });

    const showWalkButtons = ['l1_intro', 'l2_measure', 'l2_salt_sample'].includes(state.phase);

    let actionHtml = '';
    if (state.phase === 'l1_done') {
      actionHtml = `<button type="button" class="btn-primary" id="next-to-l2-btn" style="min-height:40px; padding:6px 18px; font-size:0.86rem;">Next: Level 2 (SAQI 55) →</button>`;
    } else if (state.phase === 'l2_done') {
      actionHtml = `<button type="button" class="btn-primary" id="goto-results-btn" style="min-height:40px; padding:6px 18px; font-size:0.86rem;">See key numbers →</button>`;
    } else if (isRunning) {
      actionHtml = `
        <div style="display:flex; gap:6px; align-items:center;">
          <button type="button" class="preset-chip num-tabular ${state.simSpeed === 1 ? 'active' : ''}" id="spd-1x">1×</button>
          <button type="button" class="preset-chip num-tabular ${state.simSpeed === 3 ? 'active' : ''}" id="spd-3x">3×</button>
          <button type="button" class="btn-secondary" id="spd-skip" style="min-height:32px; padding:4px 12px; font-size:0.8rem;">Finish year →</button>
        </div>
      `;
    }

    footerBar.innerHTML = `
      <div class="dual-bars-grid" aria-label="Well legal annual limit and year progress">
        <span class="bar-row-label ${overQuota ? 'overflow' : ''}" id="bar-limit-lbl">Well legal annual limit</span>
        <div class="quota-bar-track ${overQuota ? 'overflow' : ''}" id="bar-limit-track">
          <div class="quota-bar-fill ${overQuota ? 'overflow' : ''}" id="bar-limit-fill" style="width:${quotaPct}%;"></div>
        </div>
        <span class="bar-row-value num-tabular ${overQuota ? 'overflow' : ''}" id="bar-limit-val">${Math.round(cumM3).toLocaleString()} / 6,000 m³</span>

        <span class="bar-row-label">Year</span>
        <div class="year-bar-track">
          <div class="year-bar-fill" id="bar-year-fill" style="width:${yearPct}%;"></div>
        </div>
        <span class="bar-row-value num-tabular" id="bar-year-val">Day ${d.day} / 365</span>
      </div>
      <div class="footer-controls-row">
        <div class="footer-prompt" id="footer-prompt-text">${promptText}</div>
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
      canvasCtrl?.setWorldState({ simSpeed: 1 });
      updateHudAndFooter();
    });
    footerBar.querySelector('#spd-3x')?.addEventListener('click', () => {
      sfx.playTap();
      state.simSpeed = 3;
      canvasCtrl?.setWorldState({ simSpeed: 3 });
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
    lastRenderedControlsKey = '';
    const savedPctRounded = Math.round(state.simResult.percentSaved);
    const saqiM3Rounded = Math.round(state.simResult.totalSaqiM3).toLocaleString();
    const saqiQuotaPct = Math.min(
      100,
      Math.max(0, (state.simResult.totalSaqiM3 / state.simResult.quotaM3) * 100)
    ).toFixed(1);

    container.innerHTML = `
      <div class="sim-page results-stage-page">
        <section class="farm-viewport-card">
          <div class="farm-hud-bar" id="hud-bar">
            <div class="hud-progression-row" role="navigation" aria-label="Level progression">
              <button type="button" class="prog-step done" data-lvl="level1">
                <span class="prog-num">✓</span>
                <span>Level 1<span class="prog-sub"> · Old habit</span></span>
              </button>
              <span class="prog-connector done" aria-hidden="true"></span>
              <button type="button" class="prog-step done" data-lvl="level2">
                <span class="prog-num">✓</span>
                <span>Level 2<span class="prog-sub"> · SAQI 55</span></span>
              </button>
              <span class="prog-connector done" aria-hidden="true"></span>
              <button type="button" class="prog-step active" data-lvl="results">
                <span class="prog-num">3</span>
                <span>Key numbers</span>
              </button>
            </div>

            <div class="hud-stats-row" aria-label="Year summary">
              <div class="hud-day-badge" aria-label="Full year completed">
                <span class="hud-day-icon">${SUN_ICON_SVG}</span>
                <span class="hud-day-lbl">Year</span>
                <span class="hud-day-num num-tabular">365</span>
                <span class="hud-day-total num-tabular">days · 100 palms</span>
              </div>
              <span class="stat-divider" aria-hidden="true"></span>
              <div class="stat-metric inline good">
                <span class="stat-caption">Daily water</span>
                <span class="stat-value num-tabular">275 → ~${state.simResult.meanSaqiLitersPerPalm} L/day</span>
              </div>
            </div>
          </div>

          <div class="game-results-stage" id="results-mount"></div>

          <div class="farm-footer-bar" id="footer-bar">
            <div class="dual-bars-grid" aria-label="SAQI 55 final well legal annual limit and year">
              <span class="bar-row-label">Well legal annual limit</span>
              <div class="quota-bar-track">
                <div class="quota-bar-fill" style="width:${saqiQuotaPct}%;"></div>
              </div>
              <span class="bar-row-value num-tabular">${saqiM3Rounded} / 6,000 m³</span>

              <span class="bar-row-label">Year</span>
              <div class="year-bar-track">
                <div class="year-bar-fill" style="width:100%;"></div>
              </div>
              <span class="bar-row-value num-tabular">Day 365 / 365</span>
            </div>

            <div class="footer-controls-row">
              <div class="footer-prompt">
                ${savedPctRounded}% groundwater saved (${saqiM3Rounded} m³ vs ${Math.round(state.simResult.totalTradM3).toLocaleString()} m³) — under the 6,000 m³ legal limit
              </div>
              <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap; justify-content:center;">
                <button type="button" class="btn-primary" id="res-replay-btn" style="min-height:40px; padding:6px 18px; font-size:0.86rem;">
                  Replay
                </button>
                <button type="button" class="btn-secondary" id="res-open-app-btn" style="min-height:40px; padding:6px 16px; font-size:0.85rem;">
                  Open Farmer App →
                </button>
              </div>
            </div>
          </div>
        </section>
      </div>
    `;

    container.querySelectorAll('[data-lvl]').forEach((btn) => {
      btn.addEventListener('click', () => {
        sfx.playTap();
        startStage(btn.dataset.lvl);
      });
    });

    renderResultsShowcase(container.querySelector('#results-mount'), {
      simResult: state.simResult
    });

    container.querySelector('#res-replay-btn')?.addEventListener('click', () => {
      sfx.playTap();
      state.level1Completed = false;
      state.level2Completed = false;
      startStage('level1');
    });

    container.querySelector('#res-open-app-btn')?.addEventListener('click', () => {
      sfx.playTap();
      onNavigateApp?.();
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
