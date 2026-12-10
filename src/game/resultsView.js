/**
 * SAQI 55 — Presentation-Grade Final Comparison Screen
 * Zero wordy essays. Spotlights ONLY the big numbers people care about,
 * visual Before vs. After palm vignettes, and 1 crystal-clear legal-quota chart.
 */

import { drawHeroDatePalmAndBubbler } from './farmArt.js';
import { sfx } from '../audio/soundEffects.js';

export function renderResultsShowcase(
  container,
  { simResult, onReplayDemo, onOpenRealApp }
) {
  const tradM3Rounded = Math.round(simResult.totalTradM3).toLocaleString();
  const saqiM3Rounded = Math.round(simResult.totalSaqiM3).toLocaleString();
  const savedPctRounded = Math.round(simResult.percentSaved);
  const saltSavedRounded = Math.round(simResult.saltAvoidedTons);

  container.innerHTML = `
    <div class="results-showcase">
      <div class="results-title-row">
        <div>
          <h2 style="margin:0; font-size:1.5rem; font-weight:800; letter-spacing:-0.02em;">
            1 Year · 100 Date Palms
          </h2>
          <div style="font-size:0.88rem; font-weight:600; color:var(--ink-muted);">
            Traditional 275 L/day vs. SAQI 55 on a 15 dS/m well
          </div>
        </div>
        <div style="display:flex; gap:8px; flex-wrap:wrap;">
          <button type="button" class="btn-secondary" id="res-replay-btn">↺ Replay Game</button>
          <button type="button" class="btn-primary" id="res-open-app-btn">Open Farmer App →</button>
        </div>
      </div>

      <!-- 3 Big Presentation Numbers -->
      <section class="hero-kpi-three">
        <div class="hero-kpi-card">
          <div class="hero-kpi-big num-tabular">${savedPctRounded}%</div>
          <div class="hero-kpi-label">Groundwater Saved</div>
          <div class="hero-kpi-sub num-tabular">${saqiM3Rounded} m³ vs ${tradM3Rounded} m³</div>
        </div>

        <div class="hero-kpi-card">
          <div class="hero-kpi-big num-tabular">−${saltSavedRounded} Tons</div>
          <div class="hero-kpi-label">Less Salt Dumped</div>
          <div class="hero-kpi-sub num-tabular">${Math.round(simResult.totalSaqiSaltTons)} t vs ${Math.round(simResult.totalTradSaltTons)} t</div>
        </div>

        <div class="hero-kpi-card">
          <div class="hero-kpi-big">Safe</div>
          <div class="hero-kpi-label">6,000 m³ Well Limit</div>
          <div class="hero-kpi-sub">Old habit broke limit Day ${simResult.tradQuotaBreachDay}</div>
        </div>
      </section>

      <!-- Visual Before vs After Snapshot -->
      <section class="compare-two-grid">
        <div class="outcome-visual-card bad">
          <div>
            <span class="ed-badge crimson">Level 1 · Old Habit</span>
            <h3 style="margin:8px 0 4px; font-size:1.18rem; font-weight:800;">275 L / day</h3>
            <div class="num-tabular" style="font-size:0.9rem; font-weight:800; color:var(--crimson-alert);">
              ${tradM3Rounded} m³ · Over Limit
            </div>
            <div style="font-size:0.82rem; color:var(--ink-secondary); margin-top:2px;">
              Salt-crusted soil & stressed palms
            </div>
          </div>
          <canvas id="vignette-bad" width="120" height="132" style="width:105px; height:115px; flex-shrink:0;"></canvas>
        </div>

        <div class="outcome-visual-card good">
          <div>
            <span class="ed-badge mint">Level 2 · SAQI 55</span>
            <h3 style="margin:8px 0 4px; font-size:1.18rem; font-weight:800;">~${simResult.meanSaqiLitersPerPalm} L / day</h3>
            <div class="num-tabular" style="font-size:0.9rem; font-weight:800; color:var(--emerald);">
              ${saqiM3Rounded} m³ · Under Limit
            </div>
            <div style="font-size:0.82rem; color:var(--ink-secondary); margin-top:2px;">
              Flushed clean soil & healthy palms
            </div>
          </div>
          <canvas id="vignette-good" width="120" height="132" style="width:105px; height:115px; flex-shrink:0;"></canvas>
        </div>
      </section>

      <!-- Single Super-Clear Chart: Annual Water Use vs 6,000 m³ Legal Limit -->
      <section class="ed-card chart-card-spacious">
        <div style="display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:12px;">
          <span style="font-weight:800; font-size:1.05rem;">Annual Well Water Used (m³)</span>
          <div style="display:flex; gap:18px; font-size:0.82rem; font-weight:800;">
            <span style="color:#C41E2E;">● Old Habit (${tradM3Rounded} m³)</span>
            <span style="color:#0B6B43;">● SAQI 55 (${saqiM3Rounded} m³)</span>
          </div>
        </div>
        <div class="chart-canvas-box">
          <canvas id="chart-cum-quota"></canvas>
        </div>
      </section>
    </div>
  `;

  drawPalmVignette(container.querySelector('#vignette-bad'), {
    saltCrust: 0.92,
    stressLevel: 0.85,
    showDates: false
  });
  drawPalmVignette(container.querySelector('#vignette-good'), {
    saltCrust: 0.06,
    stressLevel: 0.0,
    showDates: true
  });

  drawCumulativeQuotaChart(container.querySelector('#chart-cum-quota'), simResult);

  container.querySelector('#res-open-app-btn')?.addEventListener('click', () => {
    sfx.playTap();
    onOpenRealApp?.();
  });
  container.querySelector('#res-replay-btn')?.addEventListener('click', () => {
    sfx.playTap();
    onReplayDemo?.();
  });
}

function drawPalmVignette(canvas, { saltCrust, stressLevel, showDates }) {
  if (!canvas) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = 120 * dpr;
  canvas.height = 132 * dpr;
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);
  drawHeroDatePalmAndBubbler(ctx, {
    x: 62,
    basinY: 112,
    pipeY: 108,
    scale: 0.72,
    valveOpen: false,
    flowIntensity: 0.8,
    saltCrust,
    stressLevel,
    showRipeningDates: showDates,
    isCalibrationPalm: false,
    time: 0
  });
}

function drawCumulativeQuotaChart(canvas, sim) {
  if (!canvas) return;
  const rect = canvas.parentElement.getBoundingClientRect();
  const w = Math.max(280, rect.width || 600);
  const h = Math.max(190, rect.height || 220);
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);

  const pad = { l: 58, r: 28, t: 24, b: 36 };
  const pw = w - pad.l - pad.r;
  const ph = h - pad.t - pad.b;
  const maxY = 11000;

  const xOf = (dayIdx) => pad.l + (dayIdx / 364) * pw;
  const yOf = (val) => pad.t + ph - (val / maxY) * ph;

  ctx.strokeStyle = 'rgba(20, 40, 29, 0.10)';
  ctx.lineWidth = 1;
  ctx.fillStyle = '#5C7065';
  ctx.font = '700 10.5px "JetBrains Mono", monospace';
  ctx.textAlign = 'right';
  for (const gv of [0, 3000, 6000, 9000]) {
    const gy = yOf(gv);
    ctx.beginPath();
    ctx.moveTo(pad.l, gy);
    ctx.lineTo(w - pad.r, gy);
    ctx.stroke();
    ctx.fillText(`${gv / 1000}k`, pad.l - 8, gy + 3.5);
  }

  // 6,000 m³ Legal Limit Line
  const qY = yOf(sim.quotaM3);
  ctx.strokeStyle = '#B2590E';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  ctx.moveTo(pad.l, qY);
  ctx.lineTo(w - pad.r, qY);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#B2590E';
  ctx.font = '800 11px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('6,000 m³ Legal Limit', pad.l + 8, qY - 6);

  // Level 1 Curve
  ctx.strokeStyle = '#C41E2E';
  ctx.lineWidth = 3;
  ctx.beginPath();
  sim.days.forEach((d, i) => {
    if (i === 0) ctx.moveTo(xOf(i), yOf(d.cumTradM3));
    else ctx.lineTo(xOf(i), yOf(d.cumTradM3));
  });
  ctx.stroke();

  // Level 2 Curve
  ctx.strokeStyle = '#0B6B43';
  ctx.lineWidth = 3;
  ctx.beginPath();
  sim.days.forEach((d, i) => {
    if (i === 0) ctx.moveTo(xOf(i), yOf(d.cumSaqiM3));
    else ctx.lineTo(xOf(i), yOf(d.cumSaqiM3));
  });
  ctx.stroke();

  if (sim.tradQuotaBreachDay) {
    const bIdx = sim.tradQuotaBreachDay - 1;
    ctx.fillStyle = '#C41E2E';
    ctx.beginPath();
    ctx.arc(xOf(bIdx), qY, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  const months = ['Jan', 'Mar', 'May', 'Jul', 'Sep', 'Nov'];
  ctx.fillStyle = '#5C7065';
  ctx.font = '700 10.5px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  months.forEach((m, idx) => {
    ctx.fillText(m, xOf(idx * 61), h - 8);
  });
}
