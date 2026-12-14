import {
  formatVoiceCommandText,
  speakValveCommand,
  stopVoiceCommand
} from '../audio/voiceGuide.js';
import { sfx } from '../audio/soundEffects.js';

export function renderDailyCommandTab(root, { state, computed, salinityWindow, updateState }) {
  let activeSegment = null;
  let isSpeaking = false;

  function renderInner() {
    const isConfigured = Boolean(state.isSetupComplete);
    const isSalinityReady = Boolean(salinityWindow?.isValid);
    const isReady = isConfigured && isSalinityReady;
    const voiceText = formatVoiceCommandText(state.workerLang, computed.valveMinutes);

    root.innerHTML = `
      <div class="timer-minimal-view">
        <div class="timer-hero-center">
          <div class="command-eyebrow">Section Valve Timer</div>

          <div class="command-minutes-row">
            <span class="command-minutes-big num-tabular ${isReady ? '' : 'unconfigured'}">
              ${isReady ? computed.valveMinutes : '?'}
            </span>
            <span class="command-minutes-unit">MIN</span>
          </div>

          ${
            isReady
              ? `
            <p class="timer-instruction" dir="${voiceText.dir}">
              <span class="stitched-seg ${activeSegment === 0 ? 'speaking' : ''}">${voiceText.prefix}</span>
              <span class="stitched-seg seg-num num-tabular ${activeSegment === 1 ? 'speaking' : ''}">${voiceText.number}</span>
              <span class="stitched-seg ${activeSegment === 2 ? 'speaking' : ''}">${voiceText.suffix}</span>
            </p>
          `
              : !isConfigured
              ? `<p class="timer-unready-note">Complete one-time setup in Settings first.</p>`
              : `<p class="timer-unready-note">Set your 7-day well salinity reading to calculate minutes.</p>`
          }

          ${
            isReady && computed.safetyMode === 'mixing_active'
              ? `<div class="timer-safety-note mixing">
                  Mix <strong class="num-tabular">${computed.sweetWaterMixPercent}%</strong> sweet + <strong class="num-tabular">${computed.wellWaterMixPercent}%</strong> well water
                </div>`
              : isReady && computed.safetyMode === 'safe_survival'
              ? `<div class="timer-safety-note survival">
                  High-salinity cap active — do not exceed <strong class="num-tabular">${computed.valveMinutes} min</strong>
                </div>`
              : ''
          }
        </div>

        <div class="timer-bottom-dock">
          ${
            isReady
              ? `
            <button type="button" class="btn-primary timer-speak-btn" id="play-voice-btn">
              ${isSpeaking ? '⏹ Stop' : '🔊 Speak Instruction'}
            </button>
          `
              : !isConfigured
              ? `
            <button type="button" class="btn-primary timer-speak-btn" id="open-settings-cta-btn">
              Open Settings
            </button>
          `
              : `
            <button type="button" class="btn-primary timer-speak-btn" id="open-salinity-cta-btn">
              Set Salinity
            </button>
          `
          }
        </div>
      </div>
    `;

    root.querySelector('#open-settings-cta-btn')?.addEventListener('click', () => {
      sfx.playTap();
      updateState({ activeModal: 'settings' });
    });

    root.querySelector('#open-salinity-cta-btn')?.addEventListener('click', () => {
      sfx.playTap();
      updateState({ activeModal: 'salinity' });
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
