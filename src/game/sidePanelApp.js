import {
  speakValveCommand,
  stopVoiceCommand
} from '../audio/voiceGuide.js';
import { calculateDailyIrrigation } from '../science/irrigationModel.js';
import { sfx } from '../audio/soundEffects.js';

const COMPACT_LANGS = [
  { code: 'en', short: 'EN' },
  { code: 'ar', short: 'AR' },
  { code: 'ur', short: 'UR' },
  { code: 'hi', short: 'HI' },
  { code: 'bn', short: 'BN' }
];

export function renderSidePanelApp(
  container,
  {
    step,
    minimized = false,
    isNearBubbler = false,
    measureSeconds = 0,
    flowLpm = 15.0,
    ecwDsm = 14.0,
    saltFlashActive = false,
    currentDayRecord = null,
    workerLang = 'en',
    onToggleMinimize,
    onLocateClicked,
    onMeasureAction,
    onSaltDipAction,
    onConfirmSaltClicked,
    onLanguageChange,
    onRunSmartYear
  }
) {
  let isSpeaking = false;

  const dayEt0 = currentDayRecord?.et0 ?? 3.55;
  const activeEcw = currentDayRecord?.ecwDsm ?? ecwDsm;
  const dailyCalc = calculateDailyIrrigation({
    et0MmDay: dayEt0,
    ecwDsm: activeEcw,
    palmStage: 'adult',
    flowLpm,
    palmsPerZone: 100,
    hasSweetWater: false
  });

  const isLocated = step !== 'locate';
  const isMeasured = [
    'salt_sample',
    'salt_dipping',
    'salt_confirm',
    'ready_voice',
    'running_year',
    'year_done'
  ].includes(step);
  const isSaltConfirmed = ['ready_voice', 'running_year', 'year_done'].includes(step);

  function draw() {
    if (minimized) {
      container.innerHTML = `
        <div class="phone-widget" style="border-radius:999px;">
          <div class="phone-widget-bezel" style="padding:6px 11px; cursor:pointer;" id="mw-expand-bar">
            <div class="phone-widget-brand">
              <img src="/assets/icons/saqi-symbol-light.png" alt="SAQI 55" />
              <span>SAQI 55</span>
              ${
                step === 'year_done'
                  ? `<span style="color:#A7F3D0;">· ✓ Year Done</span>`
                  : isSaltConfirmed
                  ? `<span class="num-tabular" style="color:#A7F3D0;">· ${dailyCalc.valveMinutes}m</span>`
                  : ''
              }
            </div>
            <button type="button" class="phone-minimize-btn">Open</button>
          </div>
        </div>
      `;
      container.querySelector('#mw-expand-bar')?.addEventListener('click', (e) => {
        e.stopPropagation();
        sfx.playTap();
        onToggleMinimize?.(false);
      });
      return;
    }

    let bodyHtml = '';

    if (step === 'locate') {
      bodyHtml = `
        <div class="mw-mini-map">
          <span>🌴 Al Dhafra Farm</span>
        </div>
        <button type="button" class="mw-btn" id="mw-locate-btn">Locate Farm</button>
      `;
    } else if (step === 'measure') {
      bodyHtml = `
        <div class="mw-stage-title">10L Bucket Test (10s)</div>
        <button type="button" class="mw-btn ${isNearBubbler ? '' : 'secondary'}" id="mw-measure-btn">
          ${isNearBubbler ? 'Measure' : 'At Bubbler →'}
        </button>
      `;
    } else if (step === 'measuring') {
      const pct = Math.min(100, Math.round((measureSeconds / 10) * 100));
      const left = Math.max(0, 10 - measureSeconds).toFixed(0);
      bodyHtml = `
        <div class="mw-stage-title num-tabular">Filling 10L Bucket… ${left}s</div>
        <div class="mw-progress-track">
          <div class="mw-progress-fill" style="width:${pct}%;"></div>
        </div>
      `;
    } else if (step === 'salt_sample') {
      bodyHtml = `
        <div class="mw-stage-title">50 AED Salt Pen Check</div>
        <button type="button" class="mw-btn ${isNearBubbler ? '' : 'secondary'}" id="mw-salt-dip-btn">
          ${isNearBubbler ? 'Dip Salt Pen' : 'At Bubbler →'}
        </button>
      `;
    } else if (step === 'salt_dipping') {
      bodyHtml = `
        <div class="mw-stage-title">Dipping Salt Pen in Cup…</div>
        <div class="mw-lcd-strip" style="justify-content:center;">
          <span class="num-tabular" style="font-weight:800; font-size:0.84rem;">Reading ECw…</span>
        </div>
      `;
    } else if (step === 'salt_confirm') {
      bodyHtml = `
        <div class="mw-stage-title">Week 1 Well Salinity</div>
        <div class="mw-lcd-strip">
          <span class="num-tabular" style="font-weight:800; font-size:0.92rem;">${activeEcw.toFixed(1)} dS/m</span>
          <button type="button" class="mw-btn" id="mw-confirm-salt-btn" style="width:auto; padding:3px 10px; min-height:25px;">Confirm</button>
        </div>
      `;
    } else if (step === 'year_done') {
      bodyHtml = `
        <div class="mw-done-box">
          <div class="mw-done-check" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="20 6 9 17 4 12"></polyline>
            </svg>
          </div>
          <div class="mw-done-title">You finished using SAQI 55 for the year</div>
          <div class="mw-done-sub">52 weekly checks complete</div>
        </div>
      `;
    } else {
      bodyHtml = `
        <div style="text-align:center;">
          <div style="font-size:0.6rem; font-weight:800; text-transform:uppercase; color:var(--ink-muted);">
            ${step === 'running_year' ? `Wk ${currentDayRecord?.week || 1} Timer` : 'Valve Timer'}
          </div>
          <div class="mw-minutes-num num-tabular">${dailyCalc.valveMinutes} MIN</div>
          <div class="mw-split-boxes">
            <div class="mw-mini-box">
              <span class="mw-mini-lbl">Water</span>
              <span class="mw-mini-val num-tabular">${dailyCalc.targetLitersPerPalm} L/palm</span>
            </div>
            <div class="mw-mini-box">
              <span class="mw-mini-lbl">Salt</span>
              <span class="mw-mini-val num-tabular">${activeEcw.toFixed(1)} dS/m</span>
            </div>
          </div>
        </div>

        <div class="mw-lang-row">
          ${COMPACT_LANGS.map(
            (l) => `
            <button type="button" class="mw-lang-chip ${workerLang === l.code ? 'active' : ''}" data-mwlang="${l.code}">
              ${l.short}
            </button>
          `
          ).join('')}
        </div>

        <div style="display:flex; gap:5px;">
          <button type="button" class="mw-btn secondary" id="mw-voice-btn" style="flex:1; font-size:0.7rem; min-height:28px;">
            ${isSpeaking ? '⏹' : '🔊 Voice'}
          </button>
          ${
            step === 'ready_voice'
              ? `<button type="button" class="mw-btn" id="mw-run-year-btn" style="flex:1.25; font-size:0.7rem; min-height:28px;">
                  Run Year →
                </button>`
              : ''
          }
        </div>
      `;
    }

    container.innerHTML = `
      <aside class="phone-widget" aria-label="SAQI 55 App">
        <div class="phone-widget-bezel">
          <div class="phone-widget-brand">
            <img src="/assets/icons/saqi-symbol-light.png" alt="SAQI 55" />
            <span>SAQI 55</span>
          </div>
          <button type="button" class="phone-minimize-btn" id="mw-min-btn" title="Minimize">—</button>
        </div>

        <div class="mw-status-strip">
          <span class="mw-chip ${isLocated ? 'ready' : ''}">
            ${isLocated ? '📍 GPS ✓' : '📍 GPS'}
          </span>
          <span class="mw-chip num-tabular ${isMeasured ? 'ready' : ''}">
            ${isMeasured ? `💧 ${flowLpm.toFixed(0)}L/m` : '💧 Flow'}
          </span>
          <span class="mw-chip num-tabular ${
            saltFlashActive ? 'pulse' : isSaltConfirmed ? 'ready' : ''
          }">
            ${isSaltConfirmed ? `🧂 ${activeEcw.toFixed(1)}` : '🧂 Salt'}
          </span>
        </div>

        <div class="phone-widget-screen">
          ${bodyHtml}
        </div>
      </aside>
    `;

    container.querySelector('.phone-widget')?.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
    });

    container.querySelector('#mw-min-btn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      sfx.playTap();
      onToggleMinimize?.(true);
    });

    container.querySelector('#mw-locate-btn')?.addEventListener('click', () => {
      sfx.playMeterBeep();
      onLocateClicked?.();
    });

    container.querySelector('#mw-measure-btn')?.addEventListener('click', () => {
      sfx.playTap();
      onMeasureAction?.();
    });

    container.querySelector('#mw-salt-dip-btn')?.addEventListener('click', () => {
      sfx.playTap();
      onSaltDipAction?.();
    });

    container.querySelector('#mw-confirm-salt-btn')?.addEventListener('click', () => {
      sfx.playMeterBeep();
      onConfirmSaltClicked?.();
    });

    container.querySelectorAll('[data-mwlang]').forEach((btn) => {
      btn.addEventListener('click', () => {
        sfx.playTap();
        stopVoiceCommand();
        isSpeaking = false;
        onLanguageChange?.(btn.dataset.mwlang);
      });
    });

    container.querySelector('#mw-voice-btn')?.addEventListener('click', () => {
      if (isSpeaking) {
        stopVoiceCommand();
        isSpeaking = false;
        draw();
        return;
      }
      isSpeaking = true;
      draw();
      speakValveCommand({
        langCode: workerLang,
        minutes: dailyCalc.valveMinutes,
        onSegmentChange: (seg) => {
          if (seg === 'done') {
            isSpeaking = false;
            draw();
          }
        }
      });
    });

    container.querySelector('#mw-run-year-btn')?.addEventListener('click', () => {
      sfx.playValveTurn(true);
      stopVoiceCommand();
      onRunSmartYear?.();
    });
  }

  draw();
}
