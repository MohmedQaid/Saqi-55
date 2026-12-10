/**
 * SAQI 55 — Weekly Salt Pen Tab (Clean, Low-Word-Count, Real Camera & Unit Guard)
 */

import { normalizeSalinityReading } from '../science/irrigationModel.js';
import { analyzeSaltPenImage, createSamplePenPhotoCanvas } from '../science/penOcr.js';
import { sfx } from '../audio/soundEffects.js';

export function renderSaltCheckTab(root, { state, updateState }) {
  let pendingRaw = state.rawPenValue ?? state.ecwDsm;
  let pendingUnit = state.rawPenUnit || 'mS/cm';
  let ocrStatus = null;

  function renderInner() {
    const norm = normalizeSalinityReading(pendingRaw, pendingUnit);

    root.innerHTML = `
      <section class="ed-card">
        <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:4px;">
          <h2 style="margin:0; font-size:1.15rem; font-weight:800;">Water Salt Check</h2>
          <span class="ed-badge water num-tabular">${norm.ecwDsm} dS/m</span>
        </div>
        <p class="field-hint">Test running bubbler water in the shade.</p>

        <div class="field-group">
          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            <label class="btn-secondary" style="flex:1 1 180px; cursor:pointer;">
              📷 Scan Pen Screen
              <input id="pen-camera-input" type="file" accept="image/*" capture="environment" style="display:none;" />
            </label>
            <button type="button" class="preset-chip" id="demo-shaded-photo-btn">
              Sample Photo
            </button>
          </div>

          ${
            ocrStatus
              ? `
            <div class="ocr-preview-frame" style="margin-top:6px;">
              <img src="${ocrStatus.previewDataUrl}" alt="Scanned EC pen" />
            </div>
            ${
              ocrStatus.hasSunGlare
                ? `<div class="safety-banner survival" style="padding:9px 12px; font-size:0.82rem;">
                    <strong>☀️ Sun Glare:</strong> Move pen into shade or set slider below.
                  </div>`
                : ocrStatus.detectedText
                ? `<div class="ed-badge mint" style="align-self:flex-start;">
                    ✓ Read: ${ocrStatus.detectedText}
                  </div>`
                : ''
            }
          `
              : ''
          }
        </div>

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
              aria-label="Pen number"
            />
            <select id="raw-pen-unit" class="ed-input" style="max-width:135px;">
              <option value="mS/cm" ${pendingUnit === 'mS/cm' ? 'selected' : ''}>dS/m (mS)</option>
              <option value="uS/cm" ${pendingUnit === 'uS/cm' ? 'selected' : ''}>µS/cm</option>
              <option value="ppm" ${pendingUnit === 'ppm' ? 'selected' : ''}>ppm</option>
            </select>
          </div>

          ${
            norm.autoUnitHint
              ? `<button type="button" class="preset-chip active" id="apply-unit-hint-btn" data-unit="${norm.autoUnitHint}" style="align-self:flex-start;">
                  Convert from ${norm.autoUnitHint === 'uS/cm' ? 'µS/cm' : 'ppm'}?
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
        </div>

        <button type="button" class="btn-primary" id="confirm-salt-btn" style="width:100%; margin-top:8px;">
          ✓ Confirm ${norm.ecwDsm} dS/m
        </button>
      </section>
    `;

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

    root.querySelector('#demo-shaded-photo-btn')?.addEventListener('click', async () => {
      sfx.playTap();
      const sampleCanvas = createSamplePenPhotoCanvas('15.0', false);
      const res = await analyzeSaltPenImage(sampleCanvas);
      ocrStatus = res;
      if (res.detectedValue !== null) {
        pendingRaw = res.detectedValue;
        pendingUnit = 'mS/cm';
        sfx.playMeterBeep();
      }
      renderInner();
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
        activeTab: 'daily'
      });
    });
  }

  renderInner();
  return () => {};
}
