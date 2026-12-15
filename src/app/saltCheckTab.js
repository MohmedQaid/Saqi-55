import { normalizeSalinityReading } from '../science/irrigationModel.js';
import { analyzeSaltPenImage } from '../science/penOcr.js';
import { sfx } from '../audio/soundEffects.js';
import { CAMERA_ICON_SVG, CLOSE_ICON_SVG } from './setupTab.js';

export function renderSaltCheckTab(root, { state, updateState }) {
  let pendingRaw = state.rawPenValue ?? state.ecwDsm;
  let pendingUnit = state.rawPenUnit || 'mS/cm';
  let ocrStatus = null;

  function renderInner() {
    const norm = normalizeSalinityReading(pendingRaw, pendingUnit);
    const isTester = state.userRole === 'tester';

    root.innerHTML = `
      <section class="sheet-modal-card">
        <div class="setup-card-header">
          <div>
            <h2 class="sheet-modal-title">Set salinity</h2>
            <p class="field-hint">Valid for 7 days</p>
          </div>
          <button type="button" class="sheet-close-btn" id="close-salinity-btn" aria-label="Close">${CLOSE_ICON_SVG}</button>
        </div>

        ${
          isTester
            ? `
          <div class="field-group">
            <div class="field-label"><span>Sample presets</span></div>
            <div class="preset-chips">
              <button type="button" class="preset-chip num-tabular ${Math.abs(norm.ecwDsm - 6.5) < 0.3 ? 'active' : ''}" data-sample-ec="6.5">6.5 dS/m</button>
              <button type="button" class="preset-chip num-tabular ${Math.abs(norm.ecwDsm - 14.5) < 0.3 ? 'active' : ''}" data-sample-ec="14.5">14.5 dS/m</button>
              <button type="button" class="preset-chip num-tabular ${Math.abs(norm.ecwDsm - 18.5) < 0.3 ? 'active' : ''}" data-sample-ec="18.5">18.5 dS/m</button>
            </div>
          </div>
        `
            : ''
        }

        <div class="field-group">
          <div class="input-row">
            <input
              id="raw-pen-input"
              type="number"
              step="0.1"
              min="0"
              max="50000"
              class="ed-input num-tabular"
              value="${pendingRaw}"
              aria-label="Salinity reading"
            />
            <select id="raw-pen-unit" class="ed-input" style="max-width:112px;">
              <option value="mS/cm" ${pendingUnit === 'mS/cm' ? 'selected' : ''}>dS/m</option>
              <option value="uS/cm" ${pendingUnit === 'uS/cm' ? 'selected' : ''}>µS/cm</option>
              <option value="ppm" ${pendingUnit === 'ppm' ? 'selected' : ''}>ppm</option>
            </select>
          </div>

          ${
            norm.autoUnitHint
              ? `<button type="button" class="preset-chip active" id="apply-unit-hint-btn" data-unit="${norm.autoUnitHint}" style="align-self:flex-start;">
                  Convert ${norm.autoUnitHint === 'uS/cm' ? 'µS/cm' : 'ppm'} to dS/m
                </button>`
              : ''
          }

          <input
            id="ecw-slider"
            type="range"
            min="0.5"
            max="35.0"
            step="0.5"
            value="${norm.ecwDsm}"
            class="ec-slider"
          />

          <label class="btn-secondary" style="min-height:40px; padding:0 14px; font-size:0.82rem; cursor:pointer;">
            ${CAMERA_ICON_SVG}
            <span>Scan pen photo</span>
            <input id="pen-camera-input" type="file" accept="image/*" capture="environment" style="display:none;" />
          </label>

          ${
            ocrStatus
              ? `
            <div class="ocr-preview-frame">
              <img src="${ocrStatus.previewDataUrl}" alt="Scanned EC pen" />
            </div>
            ${
              ocrStatus.hasSunGlare
                ? `<div class="timer-safety-note survival">Shade the pen screen or adjust the slider above</div>`
                : ocrStatus.detectedText
                ? `<div class="ed-badge mint" style="align-self:flex-start;"><span class="status-dot ok"></span><span>${ocrStatus.detectedText}</span></div>`
                : ''
            }
          `
              : ''
          }
        </div>

        <button type="button" class="btn-primary" id="confirm-salt-btn" style="width:100%; min-height:44px; margin-top:8px;">
          Save <span class="num-tabular">${norm.ecwDsm.toFixed(1)}</span> dS/m
        </button>
      </section>
    `;

    root.querySelector('#close-salinity-btn')?.addEventListener('click', () => {
      sfx.playTap();
      updateState({ activeModal: null });
    });

    root.querySelectorAll('[data-sample-ec]').forEach((chip) => {
      chip.addEventListener('click', () => {
        sfx.playTap();
        pendingUnit = 'mS/cm';
        pendingRaw = Number(chip.dataset.sampleEc);
        renderInner();
      });
    });

    root.querySelector('#pen-camera-input')?.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const img = new Image();
      const objUrl = URL.createObjectURL(file);
      img.onload = async () => {
        URL.revokeObjectURL(objUrl);
        const res = await analyzeSaltPenImage(img);
        ocrStatus = res;
        if (res.detectedValue !== null) {
          pendingRaw = res.detectedValue;
          pendingUnit =
            res.detectedValue >= 100
              ? res.detectedValue >= 4500
                ? 'uS/cm'
                : 'ppm'
              : 'mS/cm';
          sfx.playMeterBeep();
        }
        renderInner();
      };
      img.src = objUrl;
    });

    const rawInput = root.querySelector('#raw-pen-input');
    const unitSelect = root.querySelector('#raw-pen-unit');
    const slider = root.querySelector('#ecw-slider');

    rawInput?.addEventListener('change', () => {
      pendingRaw = rawInput.value;
      renderInner();
    });

    unitSelect?.addEventListener('change', () => {
      sfx.playTap();
      pendingUnit = unitSelect.value;
      renderInner();
    });

    root.querySelector('#apply-unit-hint-btn')?.addEventListener('click', (e) => {
      sfx.playTap();
      pendingUnit = e.currentTarget.dataset.unit;
      renderInner();
    });

    slider?.addEventListener('input', () => {
      pendingUnit = 'mS/cm';
      pendingRaw = Number(slider.value);
      renderInner();
    });

    root.querySelector('#confirm-salt-btn')?.addEventListener('click', () => {
      sfx.playMeterBeep();
      const confirmed = normalizeSalinityReading(pendingRaw, pendingUnit);
      updateState({
        ecwDsm: confirmed.ecwDsm,
        rawPenValue: Number(pendingRaw) || confirmed.ecwDsm,
        rawPenUnit: pendingUnit,
        lastSaltConfirmedAt: new Date().toISOString(),
        activeModal: null
      });
    });
  }

  renderInner();
  return () => {};
}
