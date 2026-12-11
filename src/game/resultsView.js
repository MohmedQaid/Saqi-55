import { drawHeroDatePalmAndBubbler } from './farmArt.js';

export function renderResultsShowcase(container, { simResult }) {
  const tradM3Rounded = Math.round(simResult.totalTradM3).toLocaleString();
  const saqiM3Rounded = Math.round(simResult.totalSaqiM3).toLocaleString();
  const savedPctRounded = Math.round(simResult.percentSaved);
  const saltSavedRounded = Math.round(simResult.saltAvoidedTons);

  container.innerHTML = `
    <div class="results-in-game">
      <section class="results-kpi-strip" aria-label="Key Simulation Statistics">
        <div class="results-kpi-card">
          <div class="results-kpi-big num-tabular">${savedPctRounded}%</div>
          <div class="results-kpi-label">Groundwater Saved</div>
          <div class="results-kpi-sub num-tabular">${saqiM3Rounded} m³ vs ${tradM3Rounded} m³</div>
        </div>

        <div class="results-kpi-card">
          <div class="results-kpi-big num-tabular">−${saltSavedRounded} Tons</div>
          <div class="results-kpi-label">Less Salt Dumped</div>
          <div class="results-kpi-sub num-tabular">${Math.round(simResult.totalSaqiSaltTons)} t vs ${Math.round(simResult.totalTradSaltTons)} t</div>
        </div>

        <div class="results-kpi-card">
          <div class="results-kpi-big">Safe</div>
          <div class="results-kpi-label">6,000 m³ Well Legal Annual Limit</div>
          <div class="results-kpi-sub">Old habit broke limit Day ${simResult.tradQuotaBreachDay}</div>
        </div>
      </section>

      <section class="results-main-grid">
        <div class="results-outcomes-stack">
          <div class="outcome-visual-card bad">
            <div>
              <span class="ed-badge crimson">Level 1 · Old Habit</span>
              <h3 class="outcome-rate-title num-tabular">275 L / day</h3>
              <div class="outcome-quota-line bad num-tabular">
                ${tradM3Rounded} m³ · Over Limit
              </div>
              <div class="outcome-desc-line">
                Salt-crusted soil &amp; stressed palms
              </div>
            </div>
            <canvas id="vignette-bad" width="110" height="120" class="outcome-palm-canvas"></canvas>
          </div>

          <div class="outcome-visual-card good">
            <div>
              <span class="ed-badge mint">Level 2 · SAQI 55</span>
              <h3 class="outcome-rate-title num-tabular">~${simResult.meanSaqiLitersPerPalm} L / day</h3>
              <div class="outcome-quota-line good num-tabular">
                ${saqiM3Rounded} m³ · Under Limit
              </div>
              <div class="outcome-desc-line">
                Flushed clean soil &amp; healthy palms
              </div>
            </div>
            <canvas id="vignette-good" width="110" height="120" class="outcome-palm-canvas"></canvas>
          </div>
        </div>

        <div class="ed-card results-chart-panel">
          <div class="results-chart-head">
            <span class="results-chart-title">Annual Well Water Used (m³)</span>
            <div class="results-chart-legend">
              <span style="color:#C41E2E;">● Old Habit (${tradM3Rounded} m³)</span>
              <span style="color:#0B6B43;">● SAQI 55 (${saqiM3Rounded} m³)</span>
            </div>
          </div>
          <div class="results-chart-box">
            <canvas id="chart-cum-quota"></canvas>
          </div>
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

  const chartCanvas = container.querySelector('#chart-cum-quota');
  drawCumulativeQuotaChart(chartCanvas, simResult);

  if (chartCanvas?.parentElement && typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(() => {
      if (!chartCanvas.isConnected) {
        ro.disconnect();
        return;
      }
      drawCumulativeQuotaChart(chartCanvas, simResult);
    });
    ro.observe(chartCanvas.parentElement);
  }
}

function drawPalmVignette(canvas, { saltCrust, stressLevel, showDates }) {
  if (!canvas) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = 110 * dpr;
  canvas.height = 120 * dpr;
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);
  drawHeroDatePalmAndBubbler(ctx, {
    x: 57,
    basinY: 103,
    pipeY: 99,
    scale: 0.66,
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
  if (!canvas || !canvas.parentElement) return;
  const rect = canvas.parentElement.getBoundingClientRect();
  const w = Math.max(260, rect.width || 480);
  const h = Math.max(170, rect.height || 210);
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);

  const pad = { l: 48, r: 20, t: 20, b: 30 };
  const pw = w - pad.l - pad.r;
  const ph = h - pad.t - pad.b;
  const maxY = 11000;

  const xOf = (dayIdx) => pad.l + (dayIdx / 364) * pw;
  const yOf = (val) => pad.t + ph - (val / maxY) * ph;

  ctx.strokeStyle = 'rgba(20, 40, 29, 0.10)';
  ctx.lineWidth = 1;
  ctx.fillStyle = '#5C7065';
  ctx.font = '700 10px "JetBrains Mono", monospace';
  ctx.textAlign = 'right';
  for (const gv of [0, 3000, 6000, 9000]) {
    const gy = yOf(gv);
    ctx.beginPath();
    ctx.moveTo(pad.l, gy);
    ctx.lineTo(w - pad.r, gy);
    ctx.stroke();
    ctx.fillText(`${gv / 1000}k`, pad.l - 7, gy + 3.5);
  }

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
  ctx.font = '800 10.5px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('6,000 m³ Well Legal Annual Limit', pad.l + 6, qY - 6);

  ctx.strokeStyle = '#C41E2E';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  sim.days.forEach((d, i) => {
    if (i === 0) ctx.moveTo(xOf(i), yOf(d.cumTradM3));
    else ctx.lineTo(xOf(i), yOf(d.cumTradM3));
  });
  ctx.stroke();

  ctx.strokeStyle = '#0B6B43';
  ctx.lineWidth = 2.8;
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
    ctx.arc(xOf(bIdx), qY, 4.8, 0, Math.PI * 2);
    ctx.fill();
  }

  const months = ['Jan', 'Mar', 'May', 'Jul', 'Sep', 'Nov'];
  ctx.fillStyle = '#5C7065';
  ctx.font = '700 10px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  months.forEach((m, idx) => {
    ctx.fillText(m, xOf(idx * 61), h - 8);
  });
}
