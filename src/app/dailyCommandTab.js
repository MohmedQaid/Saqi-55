import {
  WORKER_LANGUAGES,
  formatVoiceCommandText,
  speakValveCommand,
  stopVoiceCommand
} from '../audio/voiceGuide.js';
import { sfx } from '../audio/soundEffects.js';
import { GEAR_ICON_SVG } from './setupTab.js';

export function renderDailyCommandTab(root, { state, computed, updateState, refreshWeather }) {
  let activeSegment = null;
  let isSpeaking = false;

  function renderInner() {
    const isConfigured = Boolean(state.isSetupComplete);
    const hasSaltConfirmed = Boolean(state.lastSaltConfirmedAt) || isConfigured;
    const voiceText = formatVoiceCommandText(state.workerLang, computed.valveMinutes);
    const tempMax = Math.round(state.weather?.tempMaxC ?? 36);
    const langCodeUpper = (state.workerLang || 'en').toUpperCase();

    root.innerHTML = `
      <div style="display:flex; flex-direction:column; gap:10px;">
        <section class="command-hero">
          <div class="command-weather-strip">
            <span>
              ${
                isConfigured
                  ? `☀️ ${state.locationName} · <span class="num-tabular">${tempMax}°C</span> · <span class="num-tabular">ET₀ ${computed.et0MmDay}</span>`
                  : `☀️ Farm Location Not Set`
              }
            </span>
            ${
              isConfigured
                ? `<button type="button" id="refresh-weather-btn" class="preset-chip" style="padding:2px 9px; font-size:0.73rem;" title="Refresh Weather">
                    ${state.weatherLoading ? '…' : '↻'}
                  </button>`
                : ''
            }
          </div>

          <div class="command-center">
            <div class="command-eyebrow">Section Valve Timer</div>
            <div class="command-minutes-row">
              <span class="command-minutes-big num-tabular ${isConfigured ? '' : 'unconfigured'}">
                ${isConfigured ? computed.valveMinutes : '?'}
              </span>
              <span class="command-minutes-unit">MIN</span>
            </div>

            <div class="command-stat-boxes">
              <div class="command-stat-box">
                <span class="csb-label">Water</span>
                <span class="csb-value num-tabular" style="${isConfigured ? '' : 'color:var(--ink-muted);'}">
                  ${isConfigured ? `${computed.targetLitersPerPalm} L / palm` : '? L / palm'}
                </span>
              </div>
              <div class="command-stat-box">
                <span class="csb-label">Salt</span>
                <span class="csb-value num-tabular" style="${hasSaltConfirmed ? '' : 'color:var(--ink-muted);'}">
                  ${hasSaltConfirmed ? `${computed.ecwDsm.toFixed(1)} dS/m` : '? dS/m'}
                </span>
              </div>
            </div>

            ${
              isConfigured
                ? `
              <div class="voice-box">
                <div class="lang-pills" role="group" aria-label="Voice Language">
                  ${WORKER_LANGUAGES.map(
                    (l) => `
                    <button
                      type="button"
                      class="lang-pill ${state.workerLang === l.code ? 'active' : ''}"
                      data-vlang="${l.code}"
                      title="${l.label}"
                    >
                      ${l.code.toUpperCase()}
                    </button>
                  `
                  ).join('')}
                </div>

                <div class="stitched-phrase" dir="${voiceText.dir}" style="text-align:center;">
                  <span class="stitched-seg ${activeSegment === 0 ? 'speaking' : ''}">${voiceText.prefix}</span>
                  <span class="stitched-seg seg-num num-tabular ${activeSegment === 1 ? 'speaking' : ''}">${voiceText.number}</span>
                  <span class="stitched-seg ${activeSegment === 2 ? 'speaking' : ''}">${voiceText.suffix}</span>
                </div>

                <button type="button" class="btn-primary" id="play-voice-btn" style="width:100%; min-height:42px;">
                  ${isSpeaking ? '⏹ Stop' : `🔊 Speak · ${langCodeUpper}`}
                </button>
              </div>
            `
                : `
              <div class="setup-needed-box">
                <div class="setup-needed-title">Setup is needed first</div>
                <div class="setup-needed-sub">
                  Set farm GPS &amp; 10L bucket speed once before calculating valve time.
                </div>
                <button type="button" class="btn-primary" id="open-setup-cta-btn" style="margin-top:4px; min-height:40px; padding:8px 18px; font-size:0.84rem;">
                  <span style="display:inline-flex; width:15px; height:15px;">${GEAR_ICON_SVG}</span>
                  <span>Open Setup</span>
                </button>
              </div>
            `
            }
          </div>
        </section>

        ${
          isConfigured && computed.safetyMode === 'safe_survival'
            ? `
          <section class="safety-banner survival">
            <div class="safety-banner-title">⚠️ Survival Mode (${computed.ecwDsm.toFixed(1)} dS/m)</div>
            <div style="font-size:0.79rem;">
              Cap at <strong>${computed.valveMinutes} min</strong> (${computed.targetLitersPerPalm} L/palm) · Do not plant young offshoots.
            </div>
          </section>
        `
            : isConfigured && computed.safetyMode === 'mixing_active'
            ? `
          <section class="safety-banner mixing">
            <div class="safety-banner-title">💧 Sweet-Water Blend</div>
            <div style="font-size:0.8rem;">
              Mix <strong class="num-tabular">${computed.sweetWaterMixPercent}% Sweet</strong> + <strong class="num-tabular">${computed.wellWaterMixPercent}% Well</strong>.
            </div>
          </section>
        `
            : ''
        }
      </div>
    `;

    root.querySelector('#open-setup-cta-btn')?.addEventListener('click', () => {
      sfx.playTap();
      updateState({ setupOpen: true });
    });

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
