/**
 * SAQI 55 — Daily Valve Time Card (Ultra-Simple, High-Contrast, Zero Extra Math Clutter)
 */

import {
  WORKER_LANGUAGES,
  formatVoiceCommandText,
  speakValveCommand,
  stopVoiceCommand
} from '../audio/voiceGuide.js';
import { sfx } from '../audio/soundEffects.js';

export function renderDailyCommandTab(root, { state, computed, updateState, refreshWeather }) {
  let activeSegment = null;
  let isSpeaking = false;

  function renderInner() {
    const voiceText = formatVoiceCommandText(state.workerLang, computed.valveMinutes);
    const tempMax = Math.round(state.weather?.tempMaxC ?? 36);

    root.innerHTML = `
      <div style="display:flex; flex-direction:column; gap:12px;">
        <section class="command-hero">
          <div class="command-weather-strip">
            <span>☀️ ${state.locationName} · <span class="num-tabular">${tempMax}°C</span></span>
            <button type="button" id="refresh-weather-btn" class="preset-chip" style="padding:3px 10px; font-size:0.74rem;">
              ${state.weatherLoading ? 'Syncing…' : '↻ Refresh'}
            </button>
          </div>

          <div class="command-center">
            <div class="command-eyebrow">Open Each Section Valve For</div>
            <div class="command-minutes-row">
              <span class="command-minutes-big num-tabular">${computed.valveMinutes}</span>
              <span class="command-minutes-unit">MIN</span>
            </div>

            <div class="command-liters-pill num-tabular">
              <span>💧 ${computed.targetLitersPerPalm} L / palm</span>
              <span>·</span>
              <span>🧂 ${computed.ecwDsm} dS/m</span>
            </div>

            <div class="voice-box">
              <div class="lang-pills">
                ${WORKER_LANGUAGES.map(
                  (l) => `
                  <button type="button" class="lang-pill ${state.workerLang === l.code ? 'active' : ''}" data-vlang="${l.code}">
                    ${l.nativeLabel}
                  </button>
                `
                ).join('')}
              </div>

              <div class="stitched-phrase" dir="${voiceText.dir}" style="text-align:center;">
                <span class="stitched-seg ${activeSegment === 0 ? 'speaking' : ''}">${voiceText.prefix}</span>
                <span class="stitched-seg seg-num num-tabular ${activeSegment === 1 ? 'speaking' : ''}">${voiceText.number}</span>
                <span class="stitched-seg ${activeSegment === 2 ? 'speaking' : ''}">${voiceText.suffix}</span>
              </div>

              <button type="button" class="btn-primary" id="play-voice-btn" style="width:100%; margin-top:8px;">
                ${isSpeaking ? '⏹ Stop Voice' : `🔊 Play Voice (${voiceText.nativeLabel})`}
              </button>
            </div>
          </div>
        </section>

        ${
          computed.safetyMode === 'safe_survival'
            ? `
          <section class="safety-banner survival">
            <div class="safety-banner-title">⚠️ Safe Survival Mode (${computed.ecwDsm} dS/m)</div>
            <div style="font-size:0.83rem;">
              Do not exceed <strong>${computed.valveMinutes} min</strong> (${computed.targetLitersPerPalm} L) and do not plant young offshoots on this salty well.
            </div>
          </section>
        `
            : computed.safetyMode === 'mixing_active'
            ? `
          <section class="safety-banner mixing">
            <div class="safety-banner-title">💧 Mix Sweet Water First</div>
            <div style="font-size:0.84rem;">
              Blend <strong class="num-tabular">${computed.sweetWaterMixPercent}% Sweet</strong> + <strong class="num-tabular">${computed.wellWaterMixPercent}% Well</strong> water.
            </div>
          </section>
        `
            : ''
        }
      </div>
    `;

    root.querySelector('#refresh-weather-btn')?.addEventListener('click', () => {
      sfx.playTap();
      refreshWeather();
    });

    root.querySelectorAll('[data-vlang]').forEach((btn) => {
      btn.addEventListener('click', () => {
        sfx.playTap();
        stopVoiceCommand();
        isSpeaking = false;
        activeSegment = null;
        updateState({ workerLang: btn.dataset.vlang });
      });
    });

    root.querySelector('#play-voice-btn')?.addEventListener('click', () => {
      if (isSpeaking) {
        stopVoiceCommand();
        isSpeaking = false;
        activeSegment = null;
        renderInner();
        return;
      }
      isSpeaking = true;
      renderInner();
      speakValveCommand({
        langCode: state.workerLang,
        minutes: computed.valveMinutes,
        onSegmentChange: (seg) => {
          if (seg === 'done') {
            isSpeaking = false;
            activeSegment = null;
          } else {
            activeSegment = seg;
          }
          renderInner();
        }
      });
    });
  }

  renderInner();

  return () => {
    stopVoiceCommand();
  };
}
