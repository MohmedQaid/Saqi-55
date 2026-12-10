/**
 * SAQI 55 — Unified In-Scene Floating Mobile Phone Widget (Level 2)
 *
 * Combines Farm Locating, 10s Bubbler Flow Sync, 50 AED Salt Pen Reading & Confirmation,
 * and the Daily Valve Minutes + 5-Language Voice Player inside ONE single compact
 * mobile widget screen overlaid on the game canvas — zero bottom tabs, zero scroll!
 */

import {
  speakValveCommand,
  stopVoiceCommand
} from '../audio/voiceGuide.js';
import { calculateDailyIrrigation } from '../science/irrigationModel.js';
import { sfx } from '../audio/soundEffects.js';

const COMPACT_LANGS = [
  { code: 'en', short: 'EN' },
  { code: 'ar', short: 'عربي' },
  { code: 'ur', short: 'اردو' },
  { code: 'hi', short: 'हिन्दी' },
  { code: 'bn', short: 'বাংলা' }
];

export function renderSidePanelApp(
  container,
  {
    step, // 'locate' | 'measure' | 'measuring' | 'salt_sample' | 'salt_confirm' | 'ready_voice' | 'running_year'
    minimized = false,
    measureSeconds = 0,
    flowLpm = 15.0,
    ecwDsm = 15.0,
    currentDayRecord = null,
    workerLang = 'en',
    onToggleMinimize,
    onLocateClicked,
    onWalkToBubblerHint,
    onConfirmSaltClicked,
    onLanguageChange,
    onRunSmartYear
  }
) {
  let isSpeaking = false;

  const dayEt0 = currentDayRecord?.et0 ?? 3.55;
  const dailyCalc = calculateDailyIrrigation({
    et0MmDay: dayEt0,
    ecwDsm,
    palmStage: 'adult',
    flowLpm,
    palmsPerZone: 100,
    hasSweetWater: false
  });

  const isLocated = step !== 'locate';
  const isMeasured = ['salt_sample', 'salt_confirm', 'ready_voice', 'running_year'].includes(step);
  const isSaltConfirmed = ['ready_voice', 'running_year'].includes(step);

  function draw() {
    if (minimized) {
      container.innerHTML = `
        <div class="phone-widget" style="border-radius:999px;">
          <div class="phone-widget-bezel" style="border-bottom:none; padding:7px 12px; cursor:pointer;" id="mw-expand-bar">
            <div class="phone-widget-brand">
              <img src="/assets/icons/saqi-symbol-light.png" alt="SAQI 55" />
              <span>SAQI 55</span>
              ${isSaltConfirmed ? `<span class="num-tabular" style="color:#A7F3D0;">· ${dailyCalc.valveMinutes}m</span>` : ''}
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

    container.innerHTML = `
      <aside class="phone-widget" aria-label="SAQI 55 Mobile App Widget">
        <!-- Phone Bezel with Uploaded SAQI 55 Emblem -->
        <div class="phone-widget-bezel">
          <div class="phone-widget-brand">
            <img src="/assets/icons/saqi-symbol-light.png" alt="SAQI 55" />
            <span>SAQI 55 · ساقي 55</span>
          </div>
          <button type="button" class="phone-minimize-btn" id="mw-min-btn" title="Minimize Widget">—</button>
        </div>

        <!-- Unified Single-Screen Mobile App Body (All sections visible at once!) -->
        <div class="phone-widget-screen">

          <!-- 1. Location & Open-Meteo ET0 -->
          <div class="mw-section ${step === 'locate' ? 'active-step' : 'done-step'}">
            <div class="mw-row-between">
              <span class="mw-label">📍 Farm GPS</span>
              ${
                isLocated
                  ? `<span class="mw-val">✓ Al Dhafra</span>`
                  : `<span style="font-size:0.68rem; color:var(--ink-muted); font-weight:700;">Tap Locate</span>`
              }
            </div>
            ${
              !isLocated
                ? `
              <div class="mw-mini-map">
                <div style="display:flex; align-items:center; gap:6px;">
                  <span style="font-size:1.15rem;">🌴</span>
                  <span style="font-size:0.71rem; font-weight:800;">Your Farm</span>
                </div>
                <button type="button" class="mw-btn" id="mw-locate-btn">Locate</button>
              </div>
            `
                : ''
            }
          </div>

          <!-- 2. Bubbler Pipe Flow (10s Physical Farm Test) -->
          <div class="mw-section ${
            step === 'measure' || step === 'measuring'
              ? 'active-step'
              : isMeasured
              ? 'done-step'
              : ''
          }">
            <div class="mw-row-between">
              <span class="mw-label">💧 Bubbler Speed</span>
              ${
                isMeasured
                  ? `<span class="mw-val num-tabular">✓ ${flowLpm.toFixed(0)} L/min</span>`
                  : step === 'measuring'
                  ? `<span class="mw-val num-tabular">${Math.max(0, 10 - measureSeconds).toFixed(0)}s left…</span>`
                  : step === 'measure'
                  ? `<button type="button" class="mw-btn secondary" id="mw-go-bubbler-btn" style="padding:3px 9px; min-height:24px; font-size:0.69rem;">At Bubbler →</button>`
                  : `<span style="font-size:0.7rem; color:var(--ink-muted);">-- L/min</span>`
              }
            </div>
          </div>

          <!-- 3. 50 AED Salt Pen Reading & Confirmation -->
          <div class="mw-section ${
            step === 'salt_sample' || step === 'salt_confirm'
              ? 'active-step'
              : isSaltConfirmed
              ? 'done-step'
              : ''
          }">
            <div class="mw-row-between">
              <span class="mw-label">🧂 Salt Pen</span>
              ${
                isSaltConfirmed
                  ? `<span class="mw-val num-tabular">✓ ${ecwDsm.toFixed(1)} dS/m</span>`
                  : step === 'salt_sample'
                  ? `<button type="button" class="mw-btn secondary" id="mw-go-salt-btn" style="padding:3px 9px; min-height:24px; font-size:0.69rem;">Dip at Bubbler →</button>`
                  : `<span style="font-size:0.7rem; color:var(--ink-muted);">-- dS/m</span>`
              }
            </div>
            ${
              step === 'salt_confirm'
                ? `
              <div class="mw-lcd-strip">
                <span class="num-tabular" style="font-weight:800; font-size:0.95rem; color:#14281D;">15.0 dS/m</span>
                <button type="button" class="mw-btn" id="mw-confirm-salt-btn" style="padding:3px 10px; min-height:26px;">Confirm</button>
              </div>
            `
                : ''
            }
          </div>

          <!-- 4. General App Daily Valve Time & Voice Player (Always in Same Interface!) -->
          <div class="mw-command-card ${isSaltConfirmed ? '' : 'locked'}">
            <div style="font-size:0.66rem; font-weight:800; text-transform:uppercase; color:var(--ink-secondary);">
              Section Valve Time
            </div>
            <div class="mw-minutes-num num-tabular">
              ${isSaltConfirmed ? `${dailyCalc.valveMinutes} MIN` : '-- MIN'}
            </div>
            <div class="num-tabular" style="font-size:0.71rem; font-weight:700; color:var(--ink-secondary);">
              ${isSaltConfirmed ? `${dailyCalc.targetLitersPerPalm} L / palm today` : 'Complete setup above'}
            </div>

            ${
              isSaltConfirmed
                ? `
              <div class="mw-lang-row">
                ${COMPACT_LANGS.map(
                  (l) => `
                  <button type="button" class="mw-lang-chip ${workerLang === l.code ? 'active' : ''}" data-mwlang="${l.code}">
                    ${l.short}
                  </button>
                `
                ).join('')}
              </div>

              <div style="display:flex; gap:5px; margin-top:4px;">
                <button type="button" class="mw-btn secondary" id="mw-voice-btn" style="flex:1; font-size:0.72rem;">
                  ${isSpeaking ? '⏹ Stop' : '🔊 Voice'}
                </button>
                ${
                  step === 'ready_voice'
                    ? `<button type="button" class="mw-btn" id="mw-run-year-btn" style="flex:1.25; font-size:0.72rem;">
                        Run Year →
                      </button>`
                    : ''
                }
              </div>
            `
                : ''
            }
          </div>

        </div>
      </aside>
    `;

    // Prevent clicks inside the floating phone widget from walking the character on the canvas underneath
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

    container.querySelector('#mw-go-bubbler-btn')?.addEventListener('click', () => {
      sfx.playTap();
      onWalkToBubblerHint?.();
    });

    container.querySelector('#mw-go-salt-btn')?.addEventListener('click', () => {
      sfx.playTap();
      onWalkToBubblerHint?.('salt');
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
