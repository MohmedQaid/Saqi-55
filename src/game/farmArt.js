const INK = '#14281D';

function parseRgb(col) {
  if (col.startsWith('#')) {
    const n = Number.parseInt(col.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  const m = col.match(/\d+/g);
  return m ? [Number(m[0]), Number(m[1]), Number(m[2])] : [245, 238, 224];
}

function lerpColor(colA, colB, t) {
  const c = Math.min(1, Math.max(0, t));
  const [r1, g1, b1] = parseRgb(colA);
  const [r2, g2, b2] = parseRgb(colB);
  const r = Math.round(r1 * (1 - c) + r2 * c).toString(16).padStart(2, '0');
  const g = Math.round(g1 * (1 - c) + g2 * c).toString(16).padStart(2, '0');
  const bl = Math.round(b1 * (1 - c) + b2 * c).toString(16).padStart(2, '0');
  return `#${r}${g}${bl}`;
}

function smoothstep(edge0, edge1, x) {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export function computeCelestialState(
  progress0to1 = 0,
  isSimulatingYear = false,
  simMode = 'level1'
) {
  if (!isSimulatingYear) {
    return {
      cycleIndex: 0,
      cyclePhase: 0.14,
      sunT: 0.22,
      sunAlpha: 1,
      moonT: null,
      moonAlpha: 0,
      nightFactor: 0,
      twilightFactor: 0,
      workerAlpha: 1,
      valveOpen: false,
      reachingValve: false,
      valveTurnDir: 0,
      valveBadge: null
    };
  }

  const clamped = Math.min(0.9999, Math.max(0, progress0to1));
  const rawCycles = Math.min(2.9999, Math.max(0, 4.6 * clamped - 1.6 * clamped * clamped));
  const cycleIndex = Math.min(2, Math.floor(rawCycles));
  const cyclePhase = rawCycles - Math.floor(rawCycles);

  let sunT = null;
  if (cyclePhase >= 0.88) {
    sunT = (cyclePhase - 0.88) / 0.74;
  } else if (cyclePhase <= 0.62) {
    sunT = (cyclePhase + 0.12) / 0.74;
  }
  const sunAlpha =
    sunT !== null ? Math.min(1, Math.max(0, Math.sin(sunT * Math.PI) * 3.2)) : 0;

  let moonT = null;
  if (cyclePhase >= 0.57 && cyclePhase <= 0.95) {
    moonT = (cyclePhase - 0.57) / 0.38;
  }
  const moonAlpha =
    moonT !== null ? Math.min(1, Math.max(0, Math.sin(moonT * Math.PI) * 3.0)) : 0;

  let nightFactor = 0;
  if (cyclePhase >= 0.52 && cyclePhase < 0.68) {
    nightFactor = (1 - Math.cos(((cyclePhase - 0.52) / 0.16) * Math.PI)) / 2;
  } else if (cyclePhase >= 0.68 && cyclePhase < 0.84) {
    nightFactor = 1;
  } else if (cyclePhase >= 0.84) {
    nightFactor = (1 + Math.cos(((cyclePhase - 0.84) / 0.16) * Math.PI)) / 2;
  }

  const twilightFactor = Math.sin(nightFactor * Math.PI);

  const closeStart = simMode === 'level1' ? 0.36 : 0.31;
  const closeEnd = closeStart + 0.08;
  const holdClosedEnd = closeEnd + 0.04;
  const fadeOutEnd = holdClosedEnd + 0.085;

  let workerAlpha = 0;
  let valveOpen = false;
  let reachingValve = false;
  let valveTurnDir = 0;
  let valveBadge = null;

  if (cyclePhase < 0.075) {
    workerAlpha = smoothstep(0.0, 0.075, cyclePhase);
  } else if (cyclePhase < 0.155) {
    workerAlpha = 1;
    valveOpen = true;
    reachingValve = true;
    valveTurnDir = 1;
    valveBadge = 'OPENING';
  } else if (cyclePhase < closeStart) {
    workerAlpha = 1;
    valveOpen = true;
    valveBadge = 'OPEN';
  } else if (cyclePhase < closeEnd) {
    workerAlpha = 1;
    valveOpen = false;
    reachingValve = true;
    valveTurnDir = -1;
    valveBadge = 'CLOSING';
  } else if (cyclePhase < holdClosedEnd) {
    workerAlpha = 1;
    valveOpen = false;
    valveBadge = 'CLOSED';
  } else if (cyclePhase < fadeOutEnd) {
    workerAlpha = 1 - smoothstep(holdClosedEnd, fadeOutEnd, cyclePhase);
    valveOpen = false;
    valveBadge = cyclePhase < holdClosedEnd + 0.045 ? 'CLOSED' : null;
  }

  return {
    cycleIndex,
    cyclePhase,
    sunT,
    sunAlpha,
    moonT,
    moonAlpha,
    nightFactor,
    twilightFactor,
    workerAlpha,
    valveOpen,
    reachingValve,
    valveTurnDir,
    valveBadge
  };
}

const STAR_COORDS = [
  [0.08, 0.10, 1.4],
  [0.16, 0.21, 1.1],
  [0.23, 0.08, 1.7],
  [0.31, 0.17, 1.2],
  [0.39, 0.07, 1.5],
  [0.45, 0.23, 1.1],
  [0.53, 0.11, 1.6],
  [0.61, 0.19, 1.2],
  [0.68, 0.09, 1.5],
  [0.75, 0.22, 1.1],
  [0.84, 0.12, 1.4],
  [0.92, 0.20, 1.2]
];

export function drawUaeDesertBackdrop(
  ctx,
  w,
  h,
  {
    time,
    et0 = 6.4,
    simProgress = 0,
    isSimulatingYear = false,
    simMode = 'level1'
  }
) {
  const heatRatio = Math.min(1, Math.max(0, (et0 - 3.2) / 8.0));
  const celestial = computeCelestialState(simProgress, isSimulatingYear, simMode);
  const { sunT, sunAlpha, moonT, moonAlpha, nightFactor, twilightFactor } = celestial;

  let skyTop = lerpColor('#FCF9F2', '#FBF2E1', heatRatio);
  let skyMid = lerpColor('#F7EFE0', '#F5E4C3', heatRatio);
  let skyBot = lerpColor('#EFE2C8', '#ECD2A4', heatRatio);

  if (twilightFactor > 0.01) {
    skyMid = lerpColor(skyMid, '#EBC49F', twilightFactor * 0.45);
    skyBot = lerpColor(skyBot, '#E5A87E', twilightFactor * 0.58);
  }
  if (nightFactor > 0.01) {
    skyTop = lerpColor(skyTop, '#1A2D3F', nightFactor);
    skyMid = lerpColor(skyMid, '#263F54', nightFactor);
    skyBot = lerpColor(skyBot, '#38546B', nightFactor);
  }

  const skyGrad = ctx.createLinearGradient(0, 0, 0, h * 0.56);
  skyGrad.addColorStop(0, skyTop);
  skyGrad.addColorStop(0.65, skyMid);
  skyGrad.addColorStop(1, skyBot);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, w, h);

  if (nightFactor > 0.16) {
    ctx.save();
    for (let i = 0; i < STAR_COORDS.length; i++) {
      const [sx, sy, sr] = STAR_COORDS[i];
      const twinkle = 0.55 + 0.45 * Math.sin(time * 3.4 + i * 1.9);
      ctx.fillStyle = `rgba(253, 246, 216, ${(nightFactor * 0.85 * twinkle).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(w * sx, h * sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  if (sunT !== null && sunAlpha > 0.01) {
    const sunX = w * (0.07 + sunT * 0.62);
    const sunY = h * (0.50 - Math.sin(sunT * Math.PI) * 0.35);
    const sunR = 18 + heatRatio * 4;
    const horizonWarmth = 1 - Math.sin(sunT * Math.PI);
    ctx.save();
    ctx.globalAlpha = sunAlpha;
    ctx.fillStyle = `rgba(246, 193, 104, ${(0.2 + heatRatio * 0.14) * (1 - nightFactor * 0.6)})`;
    ctx.beginPath();
    ctx.arc(sunX, sunY, sunR + 11, 0, Math.PI * 2);
    ctx.fill();

    const baseSunHex = lerpColor('#FCE9B8', '#F7C55F', heatRatio);
    ctx.fillStyle = lerpColor(baseSunHex, '#F29B58', horizonWarmth * 0.55);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (heatRatio > 0.4 && nightFactor < 0.2) {
      ctx.strokeStyle = `rgba(205, 146, 62, ${(heatRatio - 0.4) * 0.32 * (1 - nightFactor * 4)})`;
      ctx.lineWidth = 1.4;
      for (let row = 0; row < 2; row++) {
        const yBase = h * (0.37 + row * 0.045);
        ctx.beginPath();
        for (let x = 24; x < w - 24; x += 14) {
          const wy = yBase + Math.sin(x * 0.045 + time * 3.0 + row * 1.7) * 2.2;
          if (x === 24) ctx.moveTo(x, wy);
          else ctx.lineTo(x, wy);
        }
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  if (moonT !== null && moonAlpha > 0.01) {
    const moonX = w * (0.10 + moonT * 0.56);
    const moonY = h * (0.50 - Math.sin(moonT * Math.PI) * 0.34);
    const moonR = 16;
    ctx.save();
    ctx.globalAlpha = moonAlpha;
    ctx.fillStyle = `rgba(245, 238, 205, ${(0.18 * nightFactor).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(moonX, moonY, moonR + 11, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FDF6D8';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.arc(moonX, moonY, moonR, Math.PI * 0.22, Math.PI * 1.58, false);
    ctx.arc(moonX + 6.5, moonY - 3.5, moonR * 0.84, Math.PI * 1.48, Math.PI * 0.34, true);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  drawEditorialCloud(
    ctx,
    ((w * 0.27 + time * 4.2) % (w + 140)) - 70,
    h * 0.14,
    0.9,
    nightFactor
  );
  drawEditorialCloud(
    ctx,
    ((w * 0.82 + time * 2.8) % (w + 140)) - 70,
    h * 0.16,
    1.05,
    nightFactor
  );
  if (nightFactor < 0.45) {
    drawDistantFalcon(ctx, w * 0.46 + Math.sin(time * 0.4) * 18, h * 0.18, 0.8, time);
    drawDistantFalcon(ctx, w * 0.49 + Math.sin(time * 0.4) * 18, h * 0.205, 0.58, time + 0.8);
  }

  const farDuneY = h * 0.45;
  ctx.save();
  let farDuneCol = lerpColor('#E7CFA3', '#D9A77D', twilightFactor * 0.38);
  farDuneCol = lerpColor(farDuneCol, '#496070', nightFactor);
  ctx.fillStyle = farDuneCol;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-10, farDuneY + 18);
  ctx.quadraticCurveTo(w * 0.18, farDuneY - 16, w * 0.38, farDuneY + 4);
  ctx.quadraticCurveTo(w * 0.56, farDuneY + 14, w * 0.72, farDuneY - 8);
  ctx.quadraticCurveTo(w * 0.88, farDuneY - 20, w + 10, farDuneY + 6);
  ctx.lineTo(w + 10, h * 0.6);
  ctx.lineTo(-10, h * 0.6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = nightFactor > 0.5
    ? 'rgba(20, 38, 52, 0.28)'
    : 'rgba(181, 137, 74, 0.26)';
  ctx.beginPath();
  ctx.moveTo(w * 0.18, farDuneY - 8);
  ctx.quadraticCurveTo(w * 0.29, farDuneY + 2, w * 0.38, farDuneY + 4);
  ctx.lineTo(w * 0.34, farDuneY + 26);
  ctx.lineTo(w * 0.15, farDuneY + 22);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  const midDuneY = h * 0.51;
  const fortX = w * 0.47;
  const fortBaseY = midDuneY - 5;

  drawDistantDetailedPalm(ctx, fortX - 66, fortBaseY + 9, 0.58, time);
  drawDistantDetailedPalm(ctx, fortX + 64, fortBaseY + 11, 0.54, time + 1.2);
  drawDistantDetailedPalm(ctx, w * 0.12, midDuneY + 4, 0.46, time + 2.1);

  drawAlDhafraFortComplex(ctx, fortX, fortBaseY, time, nightFactor);

  let midDuneCol = lerpColor('#EFE1C2', '#DFB690', twilightFactor * 0.34);
  midDuneCol = lerpColor(midDuneCol, '#566D7D', nightFactor);
  ctx.fillStyle = midDuneCol;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-10, midDuneY + 10);
  ctx.quadraticCurveTo(w * 0.25, midDuneY - 6, w * 0.50, midDuneY + 4);
  ctx.quadraticCurveTo(w * 0.65, midDuneY - 12, w + 10, midDuneY + 8);
  ctx.lineTo(w + 10, h);
  ctx.lineTo(-10, h);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  const farmTopY = h * 0.565;
  drawFarmBoundaryWall(ctx, w, farmTopY, nightFactor);

  const sandTop = lerpColor(
    lerpColor('#ECDCB9', '#DDB792', twilightFactor * 0.32),
    '#5E7483',
    nightFactor
  );
  const sandMid = lerpColor(
    lerpColor('#E4CFA4', '#D3A982', twilightFactor * 0.32),
    '#526877',
    nightFactor
  );
  const sandBot = lerpColor(
    lerpColor('#D8BE8D', '#C69A73', twilightFactor * 0.32),
    '#465A68',
    nightFactor
  );
  const sandGrad = ctx.createLinearGradient(0, farmTopY, 0, h);
  sandGrad.addColorStop(0, sandTop);
  sandGrad.addColorStop(0.55, sandMid);
  sandGrad.addColorStop(1, sandBot);
  ctx.fillStyle = sandGrad;
  ctx.fillRect(0, farmTopY, w, h - farmTopY);

  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, farmTopY);
  ctx.lineTo(w, farmTopY);
  ctx.stroke();

  ctx.save();
  ctx.strokeStyle = 'rgba(155, 118, 64, 0.28)';
  ctx.lineWidth = 1.4;
  ctx.lineCap = 'round';
  const rippleSeeds = [
    [0.14, 0.63, 36],
    [0.44, 0.62, 46],
    [0.81, 0.64, 40],
    [0.26, 0.92, 52],
    [0.64, 0.91, 58],
    [0.87, 0.93, 38]
  ];
  for (const [rx, ry, rw] of rippleSeeds) {
    const sx = w * rx;
    const sy = h * ry;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(sx + rw * 0.5, sy - 2.5, sx + rw, sy + 0.5);
    ctx.stroke();
  }

  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  for (const [gx, gy] of [
    [0.31, 0.565],
    [0.68, 0.565],
    [0.95, 0.565],
    [0.15, 0.90],
    [0.65, 0.92]
  ]) {
    const tx = w * gx;
    const ty = h * gy;
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.lineTo(tx + 2, ty - 5.5);
    ctx.moveTo(tx + 5, ty);
    ctx.lineTo(tx + 7.5, ty - 4.8);
    ctx.stroke();
  }

  ctx.fillStyle = 'rgba(138, 102, 54, 0.35)';
  for (const [px, py, pr] of [
    [0.19, 0.89, 2.2],
    [0.48, 0.87, 2.5],
    [0.50, 0.88, 1.6],
    [0.79, 0.90, 2.3],
    [0.81, 0.91, 1.5]
  ]) {
    ctx.beginPath();
    ctx.ellipse(w * px, h * py, pr * 1.4, pr * 0.8, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawEditorialCloud(ctx, x, y, scale = 1, nightFactor = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = lerpColor('#FCFBF6', '#5F778A', nightFactor);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-28, 8);
  ctx.arc(-19, 2, 9, Math.PI * 0.62, Math.PI * 1.56);
  ctx.arc(-4, -5, 13.5, Math.PI * 1.06, Math.PI * 1.94);
  ctx.arc(14, 1, 10, Math.PI * 1.32, Math.PI * 0.36);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = 'rgba(20, 40, 29, 0.14)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-22, 5.5);
  ctx.lineTo(18, 5.5);
  ctx.stroke();
  ctx.restore();
}

function drawDistantFalcon(ctx, x, y, scale, time) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  const flap = Math.sin(time * 3.2) * 2.2;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-8, -flap);
  ctx.quadraticCurveTo(-3, -4, 0, 0);
  ctx.quadraticCurveTo(3, -4, 8, -flap);
  ctx.stroke();
  ctx.restore();
}

function drawFarmBoundaryWall(ctx, w, y, nightFactor = 0) {
  ctx.save();
  const wallH = 11;
  ctx.fillStyle = lerpColor('#F3EAD7', '#687E8E', nightFactor);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.7;
  ctx.fillRect(0, y - wallH, w, wallH);
  ctx.beginPath();
  ctx.moveTo(0, y - wallH);
  ctx.lineTo(w, y - wallH);
  ctx.stroke();

  const step = Math.max(72, w / 11);
  for (let px = 28; px < w; px += step) {
    ctx.fillStyle = lerpColor('#FAF4E6', '#748A9A', nightFactor);
    ctx.fillRect(px - 4, y - wallH - 3, 8, wallH + 3);
    ctx.strokeRect(px - 4, y - wallH - 3, 8, wallH + 3);
  }
  ctx.restore();
}

function drawAlDhafraFortComplex(ctx, cx, baseY, time, nightFactor = 0) {
  ctx.save();
  const towerH = 72;
  const topY = baseY - towerH;

  ctx.fillStyle = lerpColor('#F7F2E4', '#718696', nightFactor);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.lineJoin = 'round';
  for (const dir of [-1, 1]) {
    const wx0 = cx + dir * 21;
    const wx1 = cx + dir * 48;
    const wyTop = baseY - 30;
    ctx.beginPath();
    ctx.moveTo(wx0, baseY + 6);
    ctx.lineTo(wx0, wyTop);
    ctx.lineTo(cx + dir * 28, wyTop);
    ctx.lineTo(cx + dir * 28, wyTop + 4);
    ctx.lineTo(cx + dir * 35, wyTop + 4);
    ctx.lineTo(cx + dir * 35, wyTop);
    ctx.lineTo(cx + dir * 42, wyTop);
    ctx.lineTo(cx + dir * 42, wyTop + 4);
    ctx.lineTo(wx1, wyTop + 4);
    ctx.lineTo(wx1, baseY + 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  const poleTopY = topY - 32;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx, topY + 6);
  ctx.lineTo(cx, poleTopY);
  ctx.stroke();
  ctx.fillStyle = '#C89B54';
  ctx.beginPath();
  ctx.arc(cx, poleTopY, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  const flagW = 30;
  const flagH = 17;
  const fy = poleTopY + 3;
  const w1 = Math.sin(time * 3.8) * 1.6;
  const w2 = Math.cos(time * 3.8) * 1.4;

  ctx.fillStyle = '#C8102E';
  ctx.fillRect(cx + 1, fy, 7.5, flagH);

  const drawStripe = (yOffset, hBand, color) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(cx + 8.5, fy + yOffset);
    ctx.quadraticCurveTo(cx + 19, fy + yOffset + w1, cx + 1 + flagW, fy + yOffset + w2);
    ctx.lineTo(cx + 1 + flagW, fy + yOffset + hBand + w2);
    ctx.quadraticCurveTo(cx + 19, fy + yOffset + hBand + w1, cx + 8.5, fy + yOffset + hBand);
    ctx.closePath();
    ctx.fill();
  };
  drawStripe(0, flagH / 3, '#0B6B43');
  drawStripe(flagH / 3, flagH / 3, '#FFFFFF');
  drawStripe((flagH * 2) / 3, flagH / 3, '#14281D');

  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.moveTo(cx + 1, fy);
  ctx.lineTo(cx + 8.5, fy);
  ctx.quadraticCurveTo(cx + 19, fy + w1, cx + 1 + flagW, fy + w2);
  ctx.lineTo(cx + 1 + flagW, fy + flagH + w2);
  ctx.quadraticCurveTo(cx + 19, fy + flagH + w1, cx + 8.5, fy + flagH);
  ctx.lineTo(cx + 1, fy + flagH);
  ctx.closePath();
  ctx.stroke();

  ctx.fillStyle = lerpColor('#FCF9F2', '#7D92A2', nightFactor);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(cx - 25, baseY + 6);
  ctx.lineTo(cx - 20, topY + 14);
  ctx.lineTo(cx - 23.5, topY + 14);
  ctx.lineTo(cx - 23.5, topY);
  ctx.lineTo(cx - 14.5, topY);
  ctx.lineTo(cx - 14.5, topY + 6);
  ctx.lineTo(cx - 5, topY + 6);
  ctx.lineTo(cx - 5, topY);
  ctx.lineTo(cx + 5, topY);
  ctx.lineTo(cx + 5, topY + 6);
  ctx.lineTo(cx + 14.5, topY + 6);
  ctx.lineTo(cx + 14.5, topY);
  ctx.lineTo(cx + 23.5, topY);
  ctx.lineTo(cx + 23.5, topY + 14);
  ctx.lineTo(cx + 20, topY + 14);
  ctx.lineTo(cx + 25, baseY + 6);
  ctx.closePath();
  ctx.fill();

  ctx.save();
  ctx.clip();
  ctx.fillStyle = 'rgba(205, 187, 152, 0.28)';
  ctx.fillRect(cx + 9, topY, 20, towerH + 10);
  ctx.restore();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(cx - 20.5, topY + 15);
  ctx.lineTo(cx + 20.5, topY + 15);
  ctx.stroke();

  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(cx - 21, topY + 19);
  ctx.lineTo(cx - 25, topY + 20);
  ctx.moveTo(cx + 21, topY + 19);
  ctx.lineTo(cx + 25, topY + 20);
  ctx.stroke();

  ctx.fillStyle = INK;
  for (const [vx, vy] of [
    [cx, topY + 25],
    [cx - 2.5, topY + 29],
    [cx + 2.5, topY + 29]
  ]) {
    ctx.beginPath();
    ctx.arc(vx, vy, 1.1, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = nightFactor > 0.38 ? lerpColor('#DFECE6', '#FAD57D', nightFactor) : '#DFECE6';
  for (const wx of [cx - 9.5, cx + 9.5]) {
    ctx.beginPath();
    ctx.arc(wx, topY + 26, 3.2, Math.PI, 0);
    ctx.lineTo(wx + 3.2, topY + 33);
    ctx.lineTo(wx - 3.2, topY + 33);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  ctx.fillStyle = '#DFECE6';
  ctx.beginPath();
  ctx.arc(cx, baseY - 13, 7.5, Math.PI, 0);
  ctx.lineTo(cx + 7.5, baseY + 5);
  ctx.lineTo(cx - 7.5, baseY + 5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(cx, baseY - 20.5);
  ctx.lineTo(cx, baseY + 5);
  ctx.stroke();

  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(cx - 2.5, baseY - 6, 1, 0, Math.PI * 2);
  ctx.arc(cx + 2.5, baseY - 6, 1, 0, Math.PI * 2);
  ctx.moveTo(cx - 17, baseY - 24);
  ctx.lineTo(cx - 10, baseY - 24);
  ctx.moveTo(cx + 10, baseY - 18);
  ctx.lineTo(cx + 17, baseY - 18);
  ctx.moveTo(cx - 5, topY + 41);
  ctx.lineTo(cx + 3, topY + 41);
  ctx.stroke();

  ctx.restore();
}

function drawDistantDetailedPalm(ctx, x, baseY, scale, time) {
  ctx.save();
  ctx.translate(x, baseY);
  ctx.scale(scale, scale);

  const sway = Math.sin(time * 1.5) * 2.2;
  ctx.fillStyle = '#DFC9A0';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.3;
  ctx.beginPath();
  ctx.moveTo(-4.5, 0);
  ctx.quadraticCurveTo(-3, -24, -2.5 + sway * 0.3, -48);
  ctx.lineTo(2.5 + sway * 0.3, -48);
  ctx.quadraticCurveTo(3, -24, 4.5, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#0B6B43';
  const fronds = [
    [-36, -35],
    [-30, -54],
    [-12, -64],
    [12, -64],
    [30, -54],
    [36, -35]
  ];
  for (const [fx, fy] of fronds) {
    ctx.beginPath();
    ctx.moveTo(sway * 0.3, -48);
    ctx.quadraticCurveTo(fx * 0.5, fy - 11, fx + sway, fy);
    ctx.quadraticCurveTo(fx * 0.45, fy - 1, sway * 0.3, -48);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

export function drawWellValveAndPipeline(
  ctx,
  {
    wellX,
    valveX,
    pipeEndX,
    pipeY,
    valveOpen,
    valveAngle = 0,
    valveBadge = null,
    cumM3 = 0,
    quotaM3 = 6000,
    highlightValve = false,
    time = 0
  }
) {
  ctx.save();

  ctx.fillStyle = 'rgba(20, 40, 29, 0.10)';
  ctx.beginPath();
  ctx.roundRect(wellX, pipeY + 5, pipeEndX - wellX, 4, 2);
  ctx.fill();

  ctx.fillStyle = valveOpen ? '#CAE8F8' : '#EAE4D7';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.roundRect(wellX, pipeY - 4.5, pipeEndX - wellX, 9, 4.5);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#F7F3EA';
  for (let cx = valveX + 46; cx < pipeEndX - 24; cx += 95) {
    ctx.fillRect(cx - 2.5, pipeY - 5.5, 5, 11);
    ctx.strokeRect(cx - 2.5, pipeY - 5.5, 5, 11);
  }

  if (valveOpen) {
    ctx.strokeStyle = '#197BB5';
    ctx.lineWidth = 2.4;
    ctx.setLineDash([9, 8]);
    ctx.lineDashOffset = -time * 46;
    ctx.beginPath();
    ctx.moveTo(valveX + 10, pipeY);
    ctx.lineTo(pipeEndX - 5, pipeY);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  const breached = cumM3 > quotaM3;

  ctx.fillStyle = '#CFC8B8';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(wellX - 18, pipeY + 12, 36, 8, 3);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#9DB3B8';
  ctx.fillRect(wellX - 9, pipeY - 26, 18, 38);
  ctx.strokeRect(wellX - 9, pipeY - 26, 18, 38);

  ctx.fillStyle = '#7E959B';
  ctx.fillRect(wellX - 12, pipeY - 14, 24, 5);
  ctx.strokeRect(wellX - 12, pipeY - 14, 24, 5);

  const dialY = pipeY - 41;
  ctx.fillStyle = breached ? '#FCE8EA' : '#FFFFFF';
  ctx.strokeStyle = breached ? '#C41E2E' : INK;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(wellX, dialY, 16.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = 'rgba(196, 30, 46, 0.45)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(wellX, dialY, 12.5, Math.PI * 0.05, Math.PI * 0.52);
  ctx.stroke();

  const ratio = Math.min(1.55, cumM3 / quotaM3);
  const needleAngle = -Math.PI * 0.8 + ratio * Math.PI * 1.3;
  ctx.strokeStyle = breached ? '#C41E2E' : '#0B6B43';
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(wellX, dialY);
  ctx.lineTo(wellX + Math.cos(needleAngle) * 11, dialY + Math.sin(needleAngle) * 11);
  ctx.stroke();

  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(wellX, dialY, 2.2, 0, Math.PI * 2);
  ctx.fill();

  if (breached) {
    const meterText = 'OVER LIMIT';
    const meterLabelX = Math.max(40, wellX);
    const meterLabelY = dialY - 25;
    ctx.font = '800 9px "Plus Jakarta Sans", sans-serif';
    const mTw = ctx.measureText(meterText).width + 10;
    ctx.fillStyle = '#FCE8EA';
    ctx.strokeStyle = '#C41E2E';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(meterLabelX - mTw / 2, meterLabelY - 9, mTw, 14, 7);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#C41E2E';
    ctx.textAlign = 'center';
    ctx.fillText(meterText, meterLabelX, meterLabelY + 1.5);
  }

  if (highlightValve) {
    const pulse = 21 + Math.sin(time * 5) * 3;
    ctx.strokeStyle = 'rgba(11, 107, 67, 0.48)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(valveX, pipeY - 15, pulse, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.fillStyle = '#D7CFC0';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.fillRect(valveX - 11, pipeY - 7.5, 3.5, 15);
  ctx.strokeRect(valveX - 11, pipeY - 7.5, 3.5, 15);
  ctx.fillRect(valveX + 7.5, pipeY - 7.5, 3.5, 15);
  ctx.strokeRect(valveX + 7.5, pipeY - 7.5, 3.5, 15);

  ctx.fillStyle = '#FAF6EE';
  ctx.beginPath();
  ctx.roundRect(valveX - 7.5, pipeY - 6.5, 15, 13, 3);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(valveX, pipeY - 6.5);
  ctx.lineTo(valveX, pipeY - 19);
  ctx.stroke();

  ctx.save();
  ctx.translate(valveX, pipeY - 23);
  ctx.rotate(valveAngle);
  const wheelColor = valveOpen ? '#0B6B43' : '#C41E2E';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, 11.5, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = wheelColor;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.arc(0, 0, 11.5, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  for (let a = 0; a < 3; a++) {
    const ang = (a * Math.PI) / 3;
    ctx.beginPath();
    ctx.moveTo(-Math.cos(ang) * 10, -Math.sin(ang) * 10);
    ctx.lineTo(Math.cos(ang) * 10, Math.sin(ang) * 10);
    ctx.stroke();
  }
  ctx.fillStyle = wheelColor;
  ctx.beginPath();
  ctx.arc(0, 0, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  if (valveBadge === 'OPENING' || valveBadge === 'CLOSING') {
    const isOpening = valveBadge === 'OPENING';
    ctx.save();
    ctx.translate(valveX, pipeY - 23);
    ctx.strokeStyle = isOpening ? '#0B6B43' : '#C41E2E';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    const baseRot = valveAngle * 0.7;
    for (const offset of [0, Math.PI]) {
      const startA = baseRot + offset;
      const endA = startA + 1.05;
      ctx.beginPath();
      ctx.arc(0, 0, 16.5, startA, endA);
      ctx.stroke();
      const tipAngle = isOpening ? endA : startA;
      const dirSign = isOpening ? 1 : -1;
      const tx = Math.cos(tipAngle) * 16.5;
      const ty = Math.sin(tipAngle) * 16.5;
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(
        tx - Math.cos(tipAngle - dirSign * 0.65) * 4.2,
        ty - Math.sin(tipAngle - dirSign * 0.65) * 4.2
      );
      ctx.stroke();
    }
    ctx.restore();
  }

  if (valveBadge) {
    const isOpenTag = valveBadge === 'OPENING' || valveBadge === 'OPEN';
    const tagText = isOpenTag ? '● VALVE OPEN' : '● VALVE CLOSED';
    const tagX = Math.max(54, valveX);
    const tagY = pipeY - 47;
    ctx.save();
    ctx.font = '800 9px "Plus Jakarta Sans", sans-serif';
    const tw = ctx.measureText(tagText).width + 12;
    ctx.fillStyle = isOpenTag ? '#E7F6EE' : '#FCE8EA';
    ctx.strokeStyle = isOpenTag ? '#0B6B43' : '#C41E2E';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(tagX - tw / 2, tagY - 8.5, tw, 15, 7.5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = isOpenTag ? '#0B6B43' : '#C41E2E';
    ctx.textAlign = 'center';
    ctx.fillText(tagText, tagX, tagY + 2);
    ctx.restore();
  } else if (!highlightValve) {
    const valveLabelX = valveX - 6;
    const valveLabelY = pipeY - 46;
    ctx.strokeStyle = 'rgba(20, 40, 29, 0.4)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(valveX, valveLabelY + 6);
    ctx.lineTo(valveX, pipeY - 36);
    ctx.stroke();
    drawWorldLabelPill(ctx, valveLabelX, valveLabelY, 'Valve · محبس');
  }
  ctx.restore();
}

function drawWorldLabelPill(ctx, x, y, text) {
  ctx.save();
  ctx.font = '800 9.5px "Plus Jakarta Sans", "IBM Plex Sans Arabic", sans-serif';
  const tw = ctx.measureText(text).width + 12;
  ctx.fillStyle = 'rgba(250, 246, 238, 0.92)';
  ctx.strokeStyle = 'rgba(20, 40, 29, 0.45)';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.roundRect(x - tw / 2, y - 9, tw, 14, 7);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.textAlign = 'center';
  ctx.fillText(text, x, y + 1.5);
  ctx.restore();
}

export function drawHeroDatePalmAndBubbler(
  ctx,
  {
    x,
    basinY,
    pipeY,
    scale = 1.0,
    valveOpen = false,
    flowIntensity = 1.0,
    saltCrust = 0.05,
    stressLevel = 0.0,
    showRipeningDates = false,
    isCalibrationPalm = false,
    highlightBubbler = false,
    hideBubblerLabel = false,
    time = 0
  }
) {
  ctx.save();
  const rxOuter = 40 * scale;
  const ryOuter = 12 * scale;
  const bubblerX = x - 18 * scale;
  const nozzleY = basinY - 16 * scale;

  ctx.fillStyle = 'rgba(130, 98, 52, 0.15)';
  ctx.beginPath();
  ctx.ellipse(x + 7 * scale, basinY + 4 * scale, rxOuter * 1.18, ryOuter * 1.1, 0, 0, Math.PI * 2);
  ctx.fill();
  for (let sa = -2; sa <= 2; sa++) {
    ctx.beginPath();
    ctx.ellipse(
      x + (8 + sa * 12) * scale,
      basinY + (6 + Math.abs(sa) * 1.5) * scale,
      10 * scale,
      2.6 * scale,
      sa * 0.18,
      0,
      Math.PI * 2
    );
    ctx.fill();
  }

  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(bubblerX, pipeY + 4);
  ctx.lineTo(bubblerX, basinY + 2);
  ctx.stroke();

  const bundGrad = ctx.createLinearGradient(x - rxOuter, basinY - ryOuter, x + rxOuter, basinY + ryOuter);
  bundGrad.addColorStop(0, '#E8CEA0');
  bundGrad.addColorStop(1, '#CCA971');
  ctx.fillStyle = bundGrad;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.ellipse(x, basinY, rxOuter, ryOuter, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#BC9860';
  ctx.strokeStyle = 'rgba(20, 40, 29, 0.45)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(x, basinY + 1.2 * scale, rxOuter * 0.80, ryOuter * 0.68, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  const waterPoolAlpha = valveOpen
    ? Math.min(0.86, 0.46 + flowIntensity * 0.25)
    : stressLevel > 0.35
    ? 0.30
    : 0;
  if (waterPoolAlpha > 0.02) {
    const poolRx = rxOuter * Math.min(0.81, 0.58 + flowIntensity * 0.17);
    const poolRy = ryOuter * 0.65;
    ctx.fillStyle = `rgba(33, 138, 202, ${waterPoolAlpha})`;
    ctx.beginPath();
    ctx.ellipse(x, basinY + 1.5 * scale, poolRx, poolRy, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = `rgba(255, 255, 255, ${waterPoolAlpha * 0.7})`;
    ctx.lineWidth = 1.3;
    const rippleScale = 0.45 + ((time * 0.8) % 0.45);
    ctx.beginPath();
    ctx.ellipse(bubblerX + 4 * scale, basinY + 1.5 * scale, poolRx * rippleScale * 0.5, poolRy * rippleScale * 0.5, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  if (saltCrust > 0.16) {
    const crustAlpha = Math.min(0.96, (saltCrust - 0.14) * 1.18);
    ctx.strokeStyle = `rgba(248, 251, 250, ${crustAlpha})`;
    ctx.lineWidth = (2.8 + saltCrust * 4.8) * scale;
    ctx.setLineDash([7, 3, 11, 3, 5, 4]);
    ctx.beginPath();
    ctx.ellipse(x, basinY + 0.6 * scale, rxOuter * 0.83, ryOuter * 0.72, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = `rgba(252, 254, 253, ${crustAlpha * 0.9})`;
    ctx.strokeStyle = `rgba(170, 182, 176, ${crustAlpha * 0.7})`;
    ctx.lineWidth = 1;
    for (let k = -2; k <= 2; k++) {
      const cxPatch = x + k * 11 * scale;
      const cyPatch = basinY + (5.5 + (Math.abs(k) % 2) * 2.2) * scale;
      ctx.beginPath();
      ctx.ellipse(cxPatch, cyPatch, 5.8 * scale, 2.3 * scale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  const trunkH = 104 * scale;
  const crownY = basinY - trunkH;
  const sway = Math.sin(time * 1.45 + x * 0.025) * 2.6 * scale;
  const crownX = x + sway * 0.38;

  const trunkGrad = ctx.createLinearGradient(x - 9 * scale, basinY, x + 9 * scale, basinY);
  trunkGrad.addColorStop(0, '#D7B584');
  trunkGrad.addColorStop(0.55, '#C39D69');
  trunkGrad.addColorStop(1, '#9E794A');

  ctx.fillStyle = trunkGrad;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.3;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(x - 8.2 * scale, basinY + 2.5 * scale);
  ctx.quadraticCurveTo(
    x - 5.5 * scale,
    basinY - trunkH * 0.48,
    crownX - 5.2 * scale,
    crownY + 3 * scale
  );
  ctx.lineTo(crownX + 5.2 * scale, crownY + 3 * scale);
  ctx.quadraticCurveTo(
    x + 5.5 * scale,
    basinY - trunkH * 0.48,
    x + 8.2 * scale,
    basinY + 2.5 * scale
  );
  ctx.closePath();
  ctx.fill();

  ctx.save();
  ctx.clip();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.45;
  const rows = 10;
  for (let r = 0; r <= rows; r++) {
    const t = r / rows;
    const ry = basinY - trunkH * t;
    const rxCenter = x + (crownX - x) * t;
    const halfW = (8.5 - t * 2.8) * scale;
    ctx.beginPath();
    ctx.moveTo(rxCenter - halfW - 2, ry + 3 * scale);
    ctx.lineTo(rxCenter - halfW * 0.35, ry - 2.5 * scale);
    ctx.lineTo(rxCenter + halfW * 0.35, ry + 2.5 * scale);
    ctx.lineTo(rxCenter + halfW + 2, ry - 3 * scale);
    ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.3;
  ctx.stroke();

  ctx.fillStyle = '#8C673B';
  ctx.beginPath();
  ctx.ellipse(crownX, crownY + 3 * scale, 6.5 * scale, 4 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  const backGreen = lerpColor('#074F31', '#6E6D33', stressLevel * 0.88);
  const midGreen = lerpColor('#0B6B43', '#88863E', stressLevel * 0.88);
  const brightGreen = lerpColor('#158757', '#9E964B', stressLevel * 0.88);
  const droop = stressLevel * 11 * scale;

  const backFronds = [
    { dx: -52, dy: 2 + droop * 0.8, cpX: -28, cpY: -25 },
    { dx: 52, dy: 2 + droop * 0.8, cpX: 28, cpY: -25 },
    { dx: -36, dy: -26 + droop * 0.4, cpX: -22, cpY: -42 },
    { dx: 36, dy: -26 + droop * 0.4, cpX: 22, cpY: -42 },
    { dx: -12, dy: -43, cpX: -8, cpY: -48 }
  ];
  for (const bf of backFronds) {
    drawPinnateFrond(ctx, {
      ox: crownX,
      oy: crownY + 2 * scale,
      tipX: crownX + (bf.dx + sway * 0.9) * scale,
      tipY: crownY + bf.dy * scale,
      cpX: crownX + bf.cpX * scale,
      cpY: crownY + bf.cpY * scale,
      fill: backGreen,
      scale,
      withSpine: false
    });
  }

  const dateScale = showRipeningDates ? 1.0 : 0.68;
  {
    const dateHue = stressLevel > 0.45 ? '#9B8255' : showRipeningDates ? '#E08A1E' : '#C89B3C';
    const dateHighlight = stressLevel > 0.45 ? '#B0986C' : showRipeningDates ? '#F6B93B' : '#DFB85C';
    for (const side of [-1, 1]) {
      ctx.strokeStyle = '#B8771D';
      ctx.lineWidth = 2.0 * scale;
      ctx.beginPath();
      ctx.moveTo(crownX + side * 3 * scale, crownY + 3 * scale);
      ctx.quadraticCurveTo(
        crownX + side * 13 * dateScale * scale,
        crownY + 6 * scale,
        crownX + side * 12 * dateScale * scale,
        crownY + 15 * dateScale * scale
      );
      ctx.stroke();

      const bunchOffsets = showRipeningDates
        ? [
            [10, 13],
            [15, 14],
            [12.5, 17.5],
            [9.5, 19],
            [15.5, 19.5],
            [12.5, 22.5]
          ]
        : [
            [8.5, 10.5],
            [11.5, 11.5],
            [10, 14]
          ];
      for (const [bx, by] of bunchOffsets) {
        ctx.fillStyle = bx > 11 ? dateHighlight : dateHue;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.ellipse(
          crownX + side * bx * scale,
          crownY + by * scale,
          2.2 * scale,
          2.9 * scale,
          side * 0.15,
          0,
          Math.PI * 2
        );
        ctx.fill();
        ctx.stroke();
      }
    }
  }

  const frontFronds = [
    { dx: -56, dy: 16 + droop, cpX: -28, cpY: -14, fill: midGreen },
    { dx: 56, dy: 16 + droop, cpX: 28, cpY: -14, fill: midGreen },
    { dx: -47, dy: -11 + droop * 0.65, cpX: -24, cpY: -35, fill: brightGreen },
    { dx: 47, dy: -11 + droop * 0.65, cpX: 24, cpY: -35, fill: brightGreen },
    { dx: -22, dy: -35 + droop * 0.3, cpX: -12, cpY: -47, fill: midGreen },
    { dx: 22, dy: -35 + droop * 0.3, cpX: 12, cpY: -47, fill: brightGreen },
    { dx: 4, dy: -46, cpX: 2, cpY: -50, fill: brightGreen }
  ];
  for (const ff of frontFronds) {
    drawPinnateFrond(ctx, {
      ox: crownX,
      oy: crownY + 1 * scale,
      tipX: crownX + (ff.dx + sway) * scale,
      tipY: crownY + ff.dy * scale,
      cpX: crownX + ff.cpX * scale,
      cpY: crownY + ff.cpY * scale,
      fill: ff.fill,
      scale,
      withSpine: true
    });
  }

  if (highlightBubbler) {
    const ringR = (16 + Math.sin(time * 5.5) * 3) * scale;
    ctx.fillStyle = 'rgba(11, 107, 67, 0.12)';
    ctx.strokeStyle = '#0B6B43';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(bubblerX, nozzleY + 4 * scale, ringR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.fillRect(bubblerX - 3 * scale, nozzleY + 2 * scale, 6 * scale, basinY - nozzleY);
  ctx.strokeRect(bubblerX - 3 * scale, nozzleY + 2 * scale, 6 * scale, basinY - nozzleY);

  ctx.fillStyle = '#33483E';
  ctx.fillRect(bubblerX - 4 * scale, nozzleY, 8 * scale, 3.2 * scale);
  ctx.strokeRect(bubblerX - 4 * scale, nozzleY, 8 * scale, 3.2 * scale);

  ctx.fillStyle = '#1B7EB8';
  ctx.beginPath();
  ctx.arc(bubblerX, nozzleY, 6.8 * scale, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (valveOpen) {
    const reachOuter = (13 + flowIntensity * 7.5) * scale;
    const reachInner = reachOuter * 0.58;
    const arch = (9 + flowIntensity * 6) * scale;

    ctx.lineCap = 'round';
    for (const dir of [-1, 1]) {
      ctx.strokeStyle = '#1B82C2';
      ctx.lineWidth = (2.4 + flowIntensity * 0.7) * scale;
      ctx.beginPath();
      ctx.moveTo(bubblerX + dir * 3.5 * scale, nozzleY - 1.5 * scale);
      ctx.quadraticCurveTo(
        bubblerX + dir * reachOuter * 0.58,
        nozzleY - arch,
        bubblerX + dir * reachOuter,
        basinY + 1.5 * scale
      );
      ctx.stroke();

      ctx.strokeStyle = '#6CC2F0';
      ctx.lineWidth = 1.6 * scale;
      ctx.beginPath();
      ctx.moveTo(bubblerX + dir * 2 * scale, nozzleY - 2 * scale);
      ctx.quadraticCurveTo(
        bubblerX + dir * reachInner * 0.55,
        nozzleY - arch * 0.75,
        bubblerX + dir * reachInner,
        basinY + 1.5 * scale
      );
      ctx.stroke();
    }

    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.beginPath();
    ctx.arc(bubblerX, nozzleY - 3 * scale, (3 + Math.sin(time * 18) * 0.8) * scale, 0, Math.PI * 2);
    ctx.fill();
  }

  if (isCalibrationPalm && !hideBubblerLabel) {
    const bubblerLabelX = bubblerX - 2 * scale;
    const bubblerLabelY = nozzleY - 17 * scale;
    ctx.strokeStyle = 'rgba(20, 40, 29, 0.4)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(bubblerX, bubblerLabelY + 6);
    ctx.lineTo(bubblerX, nozzleY - 7 * scale);
    ctx.stroke();
    drawWorldLabelPill(ctx, bubblerLabelX, bubblerLabelY, 'Bubbler · فوارة');
  }

  ctx.restore();

  return {
    trunkX: x,
    basinY,
    x: bubblerX,
    nozzleY
  };
}

function drawPinnateFrond(ctx, { ox, oy, tipX, tipY, cpX, cpY, fill, scale, withSpine }) {
  ctx.save();
  const dx = tipX - ox;
  const dy = tipY - oy;
  const len = Math.hypot(dx, dy) || 1;
  const nx = (-dy / len) * 6.8 * scale;
  const ny = (dx / len) * 6.8 * scale;

  ctx.fillStyle = fill;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.lineJoin = 'round';

  const mid1X = (ox + cpX * 2 + tipX) * 0.25;
  const mid1Y = (oy + cpY * 2 + tipY) * 0.25;

  ctx.beginPath();
  ctx.moveTo(ox, oy);
  ctx.quadraticCurveTo(cpX + nx, cpY + ny, tipX, tipY);
  ctx.quadraticCurveTo(mid1X - nx * 0.45, mid1Y - ny * 0.45 + 2 * scale, ox, oy);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (withSpine) {
    ctx.strokeStyle = 'rgba(20, 40, 29, 0.52)';
    ctx.lineWidth = 1.15;
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.quadraticCurveTo(cpX + nx * 0.28, cpY + ny * 0.28, tipX, tipY);
    for (const t of [0.28, 0.46, 0.64, 0.80]) {
      const mt = 1 - t;
      const sx = mt * mt * ox + 2 * mt * t * (cpX + nx * 0.28) + t * t * tipX;
      const sy = mt * mt * oy + 2 * mt * t * (cpY + ny * 0.28) + t * t * tipY;
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + nx * 0.42 + (dx / len) * 3 * scale, sy + ny * 0.42 + (dy / len) * 3 * scale);
    }
    ctx.stroke();
  }
  ctx.restore();
}

export function drawFarmWorker(
  ctx,
  {
    x,
    y,
    facing = 1,
    walkPhase = 0,
    isWalking = false,
    measuringProgress = null,
    holdingSaltPen = false,
    reachingValve = false,
    crankAngle = 0,
    alpha = 1
  }
) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = Math.min(1, Math.max(0, alpha));
  ctx.translate(x, y + (1 - alpha) * 3.5);

  const bob = isWalking ? Math.abs(Math.sin(walkPhase)) * 2.4 : 0;
  const stride = isWalking ? Math.sin(walkPhase) * 7.5 : 0;

  ctx.fillStyle = 'rgba(20, 40, 29, 0.16)';
  ctx.beginPath();
  ctx.ellipse(0, 2.5, 15, 4.8, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.scale(facing, 1);
  ctx.translate(0, -bob);

  const backSwing = isWalking ? stride * 0.55 : -2;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-2, -36);
  ctx.lineTo(-6 + backSwing, -23);
  ctx.stroke();
  ctx.strokeStyle = '#3B666D';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-2, -36);
  ctx.lineTo(-6 + backSwing, -23);
  ctx.stroke();

  for (const [hipX, footX, trouserShade] of [
    [-3.2, -4 - stride, '#2E3C34'],
    [3.2, 4 + stride, '#3D4F45']
  ]) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 6.2;
    ctx.beginPath();
    ctx.moveTo(hipX, -19);
    ctx.lineTo(footX, -3);
    ctx.stroke();

    ctx.strokeStyle = trouserShade;
    ctx.lineWidth = 3.8;
    ctx.beginPath();
    ctx.moveTo(hipX, -19);
    ctx.lineTo(footX, -3);
    ctx.stroke();

    ctx.fillStyle = '#5C4430';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(footX - 3.5, -4.5, 9, 5, 2.2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.fillStyle = '#4A7B83';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.roundRect(-9.5, -41, 19, 23.5, 6);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(1, -41);
  ctx.lineTo(4, -36);
  ctx.lineTo(6.5, -41);
  ctx.stroke();
  ctx.strokeRect(2, -33, 4.8, 5);

  ctx.fillStyle = '#C8996F';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.arc(0, -50, 7.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(3.5, -50.2, 1.35, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#EAE0C8';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-7.8, -51);
  ctx.lineTo(-11.2, -41.5);
  ctx.lineTo(-3.5, -42);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, -52, 8.1, Math.PI, 0);
  ctx.lineTo(13, -50.5);
  ctx.lineTo(-8.2, -51);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  const reachOut = measuringProgress !== null || holdingSaltPen;
  let frontHandX = reachOut ? 12 : 4 - (isWalking ? stride * 0.6 : -2);
  let frontHandY = reachOut ? -26 : -23;
  if (reachingValve) {
    frontHandX = 9.5 + Math.cos(crankAngle * 1.8) * 1.8;
    frontHandY = -47 + Math.sin(crankAngle * 1.8) * 2.8;
  }

  ctx.strokeStyle = INK;
  ctx.lineWidth = 5.6;
  ctx.beginPath();
  ctx.moveTo(1.5, -36);
  ctx.lineTo(frontHandX, frontHandY);
  ctx.stroke();
  ctx.strokeStyle = '#568B94';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(1.5, -36);
  ctx.lineTo(frontHandX, frontHandY);
  ctx.stroke();

  ctx.fillStyle = '#C8996F';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(frontHandX, frontHandY, 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (holdingSaltPen) {
    ctx.fillStyle = '#0B6B43';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.roundRect(frontHandX + 1, frontHandY - 7, 5.5, 17, 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#C5D8AF';
    ctx.fillRect(frontHandX + 2.2, frontHandY - 4, 3.1, 5);
  }

  ctx.restore();
  ctx.restore();
}

export function drawTenLiterBucketMeasurement(
  ctx,
  { bubblerX, basinY, nozzleY, progress0to1 }
) {
  ctx.save();
  const bx = bubblerX + 12;
  const by = basinY + 4;
  const bw = 24;
  const bh = 24;
  const fillPct = Math.min(1, Math.max(0, progress0to1));

  ctx.strokeStyle = '#1B82C2';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(bubblerX + 3, nozzleY);
  ctx.quadraticCurveTo(bx, nozzleY + 4, bx, by - 4);
  ctx.stroke();

  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.arc(bx, by - bh, bw * 0.45, Math.PI, 0);
  ctx.stroke();

  ctx.fillStyle = '#FCF9F2';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(bx - bw / 2, by - bh);
  ctx.lineTo(bx + bw / 2, by - bh);
  ctx.lineTo(bx + bw * 0.38, by);
  ctx.lineTo(bx - bw * 0.38, by);
  ctx.closePath();
  ctx.fill();

  if (fillPct > 0.01) {
    const waterH = (bh - 3) * fillPct;
    ctx.save();
    ctx.clip();
    ctx.fillStyle = '#2A93D5';
    ctx.fillRect(bx - bw / 2, by - waterH, bw, waterH + 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.fillRect(bx - bw / 2, by - waterH, bw, 2.5);
    ctx.restore();
  }

  ctx.stroke();

  ctx.fillStyle = INK;
  ctx.font = '800 8.5px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('10L', bx, by - bh * 0.42);

  const ringX = bx;
  const ringY = nozzleY - 36;
  const secLeft = Math.max(0, 10 - fillPct * 10).toFixed(0);

  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.roundRect(ringX - 58, ringY - 20, 116, 40, 20);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = '#E5DEC9';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(ringX - 36, ringY, 11, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#0B6B43';
  ctx.beginPath();
  ctx.arc(ringX - 36, ringY, 11, -Math.PI / 2, -Math.PI / 2 + fillPct * Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = INK;
  ctx.font = '800 12px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.fillText(`${secLeft}s`, ringX - 18, ringY + 4);
  ctx.fillStyle = '#0B6B43';
  ctx.font = '800 11px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('10L Test', ringX + 6, ringY + 4);

  ctx.restore();
}

export function drawSaltPenDipAnimation(
  ctx,
  {
    bubblerX,
    basinY,
    nozzleY,
    progress0to1 = 1,
    targetEcwDsm = 14.0,
    weekLabel = 'SALT PEN TEST'
  }
) {
  ctx.save();
  const cupX = bubblerX + 10;
  const cupY = basinY + 4;
  const pct = Math.min(1, Math.max(0, progress0to1));
  const dipT = Math.min(1, pct / 0.35);
  const readT = pct < 0.25 ? 0 : Math.min(1, (pct - 0.25) / 0.35);
  const locked = pct >= 0.6;

  ctx.fillStyle = 'rgba(250, 252, 255, 0.88)';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(cupX - 7, cupY - 14);
  ctx.lineTo(cupX + 7, cupY - 14);
  ctx.lineTo(cupX + 5.5, cupY);
  ctx.lineTo(cupX - 5.5, cupY);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#2B93D4';
  ctx.fillRect(cupX - 5.2, cupY - 10, 10.4, 9);
  ctx.stroke();

  const groundPenY = cupY - 27 + dipT * 10;
  ctx.fillStyle = '#0B6B43';
  ctx.beginPath();
  ctx.roundRect(cupX - 2.5, groundPenY, 5, 14, 2);
  ctx.fill();
  ctx.stroke();

  const cardW = 152;
  const cardH = 58;
  const cardX = Math.max(84, bubblerX + 12);
  const cardY = nozzleY - 46;

  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = locked && targetEcwDsm >= 15.5 ? '#B2590E' : INK;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.roundRect(cardX - cardW / 2, cardY - cardH / 2, cardW, cardH, 14);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.moveTo(cardX - 10, cardY + cardH / 2 - 1);
  ctx.lineTo(cardX - 4, cardY + cardH / 2 + 6);
  ctx.lineTo(cardX + 2, cardY + cardH / 2 - 1);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  const bkx = cardX - 48;
  const bky = cardY + 18;
  ctx.fillStyle = '#EBF6FC';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.moveTo(bkx - 12, bky - 22);
  ctx.lineTo(bkx + 12, bky - 22);
  ctx.lineTo(bkx + 10, bky);
  ctx.lineTo(bkx - 10, bky);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#3196D6';
  ctx.beginPath();
  ctx.moveTo(bkx - 10.5, bky - 13);
  ctx.lineTo(bkx + 10.5, bky - 13);
  ctx.lineTo(bkx + 9.5, bky - 1);
  ctx.lineTo(bkx - 9.5, bky - 1);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  const penTopY = cardY - 24 + dipT * 9;
  ctx.fillStyle = '#9BA8A1';
  ctx.fillRect(bkx - 2, penTopY + 21, 4, 5);
  ctx.fillStyle = '#0B6B43';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(bkx - 5, penTopY, 10, 22, 3);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#C6D9AE';
  ctx.fillRect(bkx - 3.2, penTopY + 5, 6.4, 7);

  if (dipT >= 0.85) {
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.ellipse(bkx, bky - 12.5, 4 + (pct % 0.35) * 14, 1.8, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  const rx = cardX - 24;
  ctx.fillStyle = '#5C7065';
  ctx.font = '800 8.5px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(weekLabel, rx, cardY - 11);

  ctx.fillStyle = locked ? '#BCCCA6' : '#D5DEC6';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(rx, cardY - 5, 88, 24, 6);
  ctx.fill();
  ctx.stroke();

  const shownVal = locked
    ? targetEcwDsm.toFixed(1)
    : (targetEcwDsm * (0.78 + readT * 0.22)).toFixed(1);
  ctx.fillStyle = '#14281D';
  ctx.font = '800 12.5px "JetBrains Mono", monospace';
  ctx.fillText(`${shownVal} dS/m`, rx + 7, cardY + 11);

  ctx.restore();
}
