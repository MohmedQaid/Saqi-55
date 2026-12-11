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

const WHY_CONTENT = {
  location: {
    text: 'Queries Open-Meteo for your farm’s daily evaporation (ET₀), capturing how much moisture sun, heat, and wind pull from each palm (FAO-56).',
    svg: `
      <svg viewBox="0 0 236 68" width="100%" class="mw-eq-svg" role="img" aria-label="Equation showing GPS sets ET0">
        <rect x="1" y="1" width="234" height="66" rx="10" fill="#FAF6EE" stroke="#14281D" stroke-width="1.5"/>
        <text x="12" y="21.5" font-family="JetBrains Mono, monospace" font-size="10.5" font-weight="800" fill="#14281D">V =</text>
        <rect x="35" y="7" width="38" height="21" rx="6" fill="#D7EFE2" stroke="#0B6B43" stroke-width="1.8"/>
        <text x="54" y="21.5" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="10.5" font-weight="800" fill="#0B6B43">ET₀</text>
        <text x="78" y="21.5" font-family="JetBrains Mono, monospace" font-size="10" font-weight="700" fill="#354C3F">× Kc × A × Ks × Flush</text>
        <polygon points="54,30 49,37 59,37" fill="#0B6B43"/>
        <path d="M54,36 L54,50 L65,50" fill="none" stroke="#0B6B43" stroke-width="1.8" stroke-linecap="round"/>
        <text x="70" y="53.5" font-family="Plus Jakarta Sans, sans-serif" font-size="10" font-weight="800" fill="#0B6B43">From Farm GPS Weather</text>
      </svg>
    `
  },
  flow: {
    text: 'Times how fast your farm’s bubbler fills 10 liters to find pipe speed (Q), converting daily liters into exact valve minutes.',
    svg: `
      <svg viewBox="0 0 236 68" width="100%" class="mw-eq-svg" role="img" aria-label="Equation showing 10L bucket sets pipe flow Q">
        <rect x="1" y="1" width="234" height="66" rx="10" fill="#FAF6EE" stroke="#14281D" stroke-width="1.5"/>
        <text x="14" y="21.5" font-family="JetBrains Mono, monospace" font-size="10.5" font-weight="800" fill="#14281D">Minutes = Water (L) ÷</text>
        <rect x="155" y="7" width="67" height="21" rx="6" fill="#DFF1FA" stroke="#184D4E" stroke-width="1.8"/>
        <text x="188.5" y="21.5" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="10.2" font-weight="800" fill="#184D4E">Q (L/m)</text>
        <polygon points="188.5,30 183.5,37 193.5,37" fill="#184D4E"/>
        <path d="M188.5,36 L188.5,50 L176,50" fill="none" stroke="#184D4E" stroke-width="1.8" stroke-linecap="round"/>
        <text x="171" y="53.5" text-anchor="end" font-family="Plus Jakarta Sans, sans-serif" font-size="10" font-weight="800" fill="#184D4E">From 10L Bucket Speed</text>
      </svg>
    `
  },
  salt: {
    text: 'Well salinity (ECw) slows root uptake via osmotic pressure (Ks) while setting a capped rinse (Flush) to push salt below roots.',
    svg: `
      <svg viewBox="0 0 236 68" width="100%" class="mw-eq-svg" role="img" aria-label="Equation showing salt pen sets Ks and Flush">
        <rect x="1" y="1" width="234" height="66" rx="10" fill="#FAF6EE" stroke="#14281D" stroke-width="1.5"/>
        <text x="11" y="21.5" font-family="JetBrains Mono, monospace" font-size="10.2" font-weight="800" fill="#354C3F">V = ET₀·Kc·A ×</text>
        <rect x="108" y="7" width="36" height="21" rx="6" fill="#FDF0DC" stroke="#B2590E" stroke-width="1.8"/>
        <text x="126" y="21.5" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="10.5" font-weight="800" fill="#B2590E">Ks</text>
        <text x="151" y="21.5" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="10.5" font-weight="800" fill="#354C3F">×</text>
        <rect x="158" y="7" width="64" height="21" rx="6" fill="#FDF0DC" stroke="#B2590E" stroke-width="1.8"/>
        <text x="190" y="21.5" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="10.5" font-weight="800" fill="#B2590E">Flush</text>
        <polygon points="126,30 121,36.5 131,36.5" fill="#B2590E"/>
        <polygon points="190,30 185,36.5 195,36.5" fill="#B2590E"/>
        <path d="M126,35.5 L126,43 L190,43 L190,35.5 M158,43 L158,47" fill="none" stroke="#B2590E" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>
        <text x="118" y="59.5" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="9.8" font-weight="800" fill="#B2590E">From 50 AED Salt Pen (ECw)</text>
      </svg>
    `
  }
};

function getWhyCategoryForStep(step) {
  if (step === 'locate') return 'location';
  if (step === 'measure' || step === 'measuring') return 'flow';
  if (step === 'salt_sample' || step === 'salt_dipping' || step === 'salt_confirm') return 'salt';
  return null;
}

export function renderSidePanelApp(
  container,
  {
    step,
    minimized = false,
    whyOpen = false,
    isNearBubbler = false,
    measureSeconds = 0,
    flowLpm = 15.0,
    ecwDsm = 14.0,
    saltFlashActive = false,
    currentDayRecord = null,
    workerLang = 'en',
    onToggleMinimize,
    onToggleWhy,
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
  const whyCategory = getWhyCategoryForStep(step);
  const showWhyPanel = Boolean(whyCategory && whyOpen);

  container.classList.toggle('why-expanded', !minimized && showWhyPanel);

  function renderWhyButton() {
    if (!whyCategory) return '';
    return `
      <button type="button" class="mw-why-btn ${whyOpen ? 'active' : ''}" id="mw-why-toggle-btn" aria-expanded="${whyOpen}">
        ${whyOpen ? '✕ Close' : '? Why'}
      </button>
    `;
  }

  function renderWhyDrawer() {
    if (!showWhyPanel) return '';
    const info = WHY_CONTENT[whyCategory];
    return `
      <div class="mw-why-drawer">
        <p class="mw-why-text">${info.text}</p>
        ${info.svg}
      </div>
    `;
  }

  function draw() {
    if (minimized) {
      container.innerHTML = `
        <div class="phone-widget" style="border-radius:999px;">
          <div class="phone-widget-bezel" style="padding:6px 11px; cursor:pointer;" id="mw-expand-bar">
            <div class="phone-widget-brand">
              <img src="./assets/icons/saqi-symbol-light.png" alt="SAQI 55" />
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
        <div class="mw-stage-head">
          <span class="mw-stage-title">1 · Farm Location</span>
          ${renderWhyButton()}
        </div>
        <div class="mw-mini-map">
          <span>🌴 Al Dhafra Farm</span>
        </div>
        <button type="button" class="mw-btn" id="mw-locate-btn">Locate Farm</button>
        ${renderWhyDrawer()}
      `;
    } else if (step === 'measure') {
      bodyHtml = `
        <div class="mw-stage-head">
          <span class="mw-stage-title">2 · 10L Bucket (5s)</span>
          ${renderWhyButton()}
        </div>
        <button type="button" class="mw-btn ${isNearBubbler ? '' : 'secondary'}" id="mw-measure-btn">
          ${isNearBubbler ? 'Measure' : 'At Bubbler →'}
        </button>
        ${renderWhyDrawer()}
      `;
    } else if (step === 'measuring') {
      const pct = Math.min(100, Math.round((measureSeconds / 5) * 100));
      const left = Math.max(1, Math.ceil(5 - measureSeconds));
      bodyHtml = `
        <div class="mw-stage-head">
          <span class="mw-stage-title num-tabular">Filling 10L… ${left}s</span>
          ${renderWhyButton()}
        </div>
        <div class="mw-progress-track">
          <div class="mw-progress-fill" style="width:${pct}%;"></div>
        </div>
        ${renderWhyDrawer()}
      `;
    } else if (step === 'salt_sample') {
      bodyHtml = `
        <div class="mw-stage-head">
          <span class="mw-stage-title">3 · Salt Pen Check</span>
          ${renderWhyButton()}
        </div>
        <button type="button" class="mw-btn ${isNearBubbler ? '' : 'secondary'}" id="mw-salt-dip-btn">
          ${isNearBubbler ? 'Dip Salt Pen' : 'At Bubbler →'}
        </button>
        ${renderWhyDrawer()}
      `;
    } else if (step === 'salt_dipping') {
      bodyHtml = `
        <div class="mw-stage-head">
          <span class="mw-stage-title">Dipping Salt Pen…</span>
          ${renderWhyButton()}
        </div>
        <div class="mw-lcd-strip" style="justify-content:center;">
          <span class="num-tabular" style="font-weight:800; font-size:0.84rem;">Reading ECw…</span>
        </div>
        ${renderWhyDrawer()}
      `;
    } else if (step === 'salt_confirm') {
      bodyHtml = `
        <div class="mw-stage-head">
          <span class="mw-stage-title">Week 1 Salinity</span>
          ${renderWhyButton()}
        </div>
        <div class="mw-lcd-strip">
          <span class="num-tabular" style="font-weight:800; font-size:0.92rem;">${activeEcw.toFixed(1)} dS/m</span>
          <button type="button" class="mw-btn" id="mw-confirm-salt-btn" style="width:auto; padding:3px 10px; min-height:25px;">Confirm</button>
        </div>
        ${renderWhyDrawer()}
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

        <div class="mw-lang-voice-bar">
          <div class="mw-lang-row">
            ${COMPACT_LANGS.map(
              (l) => `
              <button type="button" class="mw-lang-chip ${workerLang === l.code ? 'active' : ''}" data-mwlang="${l.code}">
                ${l.short}
              </button>
            `
            ).join('')}
          </div>
          <button
            type="button"
            class="mw-voice-icon-btn ${isSpeaking ? 'speaking' : ''}"
            id="mw-voice-btn"
            title="Play Voice Command"
            aria-label="Play Voice Command"
          >
            ${isSpeaking ? '⏹' : '🔊'}
          </button>
        </div>

        ${
          step === 'ready_voice'
            ? `<button type="button" class="mw-btn mw-run-year-hero" id="mw-run-year-btn">
                Run Year →
              </button>`
            : ''
        }
      `;
    }

    container.innerHTML = `
      <aside class="phone-widget" aria-label="SAQI 55 App">
        <div class="phone-widget-bezel">
          <div class="phone-widget-brand">
            <img src="./assets/icons/saqi-symbol-light.png" alt="SAQI 55" />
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

    container.querySelector('#mw-why-toggle-btn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      sfx.playTap();
      onToggleWhy?.(!whyOpen);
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
