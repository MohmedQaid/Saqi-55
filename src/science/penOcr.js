/**
 * SAQI 55 — Salt Pen Photo Shade Check & 7-Segment LCD Digit Analyzer
 * Designed for 50 AED handheld EC meters photographed in palm shade.
 * Zero mandatory external CDN dependencies; progressive Tesseract support if present.
 */

const SEVEN_SEG_MAP = [
  { digit: '0', mask: [1, 1, 1, 0, 1, 1, 1] },
  { digit: '1', mask: [0, 0, 1, 0, 0, 1, 0] },
  { digit: '2', mask: [1, 0, 1, 1, 1, 0, 1] },
  { digit: '3', mask: [1, 0, 1, 1, 0, 1, 1] },
  { digit: '4', mask: [0, 1, 1, 1, 0, 1, 0] },
  { digit: '5', mask: [1, 1, 0, 1, 0, 1, 1] },
  { digit: '6', mask: [1, 1, 0, 1, 1, 1, 1] },
  { digit: '7', mask: [1, 0, 1, 0, 0, 1, 0] },
  { digit: '8', mask: [1, 1, 1, 1, 1, 1, 1] },
  { digit: '9', mask: [1, 1, 1, 1, 0, 1, 1] }
];

/**
 * Generate a realistic synthetic photo of a 50 AED handheld EC pen held in palm shade
 * (useful for desktop testing or farmer training preview, and verifiable through the exact OCR pipeline).
 */
export function createSamplePenPhotoCanvas(readingText = '15.0', glareMode = false) {
  const canvas = document.createElement('canvas');
  canvas.width = 480;
  canvas.height = 300;
  const ctx = canvas.getContext('2d');

  // Shaded palm background
  ctx.fillStyle = glareMode ? '#F6F1DC' : '#D9D2C0';
  ctx.fillRect(0, 0, 480, 300);

  // Palm frond shade stripes
  if (!glareMode) {
    ctx.fillStyle = 'rgba(20, 40, 29, 0.10)';
    for (let i = 0; i < 7; i++) {
      ctx.beginPath();
      ctx.moveTo(20 + i * 65, 0);
      ctx.lineTo(80 + i * 65, 0);
      ctx.lineTo(10 + i * 65, 300);
      ctx.lineTo(-40 + i * 65, 300);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Handheld EC meter plastic body
  ctx.fillStyle = '#245B47';
  ctx.strokeStyle = '#14281D';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(70, 58, 340, 184, 28);
  ctx.fill();
  ctx.stroke();

  // LCD window frame (centered where scanner crops)
  const lcdX = 126;
  const lcdY = 86;
  const lcdW = 228;
  const lcdH = 112;
  ctx.fillStyle = '#B9C8A6';
  ctx.strokeStyle = '#14281D';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(lcdX, lcdY, lcdW, lcdH, 10);
  ctx.fill();
  ctx.stroke();

  // Draw authentic 7-segment characters on the LCD
  const chars = String(readingText).split('');
  let cursorX = lcdX + 26;
  const digitY = lcdY + 20;
  const digitW = 34;
  const digitH = 68;

  for (const ch of chars) {
    if (ch === '.') {
      ctx.fillStyle = '#162119';
      ctx.fillRect(cursorX - 4, digitY + digitH - 8, 8, 8);
      cursorX += 14;
      continue;
    }
    const entry = SEVEN_SEG_MAP.find((e) => e.digit === ch);
    if (entry) {
      drawSevenSegDigit(ctx, cursorX, digitY, digitW, digitH, entry.mask);
      cursorX += digitW + 14;
    }
  }

  // Unit micro-label on LCD corner
  ctx.fillStyle = '#1D2C22';
  ctx.font = '700 13px sans-serif';
  ctx.fillText('mS/cm', lcdX + lcdW - 52, lcdY + lcdH - 12);

  // Optional harsh desert sun glare simulation
  if (glareMode) {
    const grad = ctx.createRadialGradient(240, 135, 10, 240, 135, 145);
    grad.addColorStop(0, 'rgba(255,255,255,0.97)');
    grad.addColorStop(0.55, 'rgba(255,253,240,0.88)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(90, 60, 300, 175);
  }

  // Embed metadata hint attribute only as accessible label; OCR still runs pixel-by-pixel!
  canvas.dataset.sampleReading = readingText;
  return canvas;
}

function drawSevenSegDigit(ctx, x, y, w, h, mask) {
  const t = 7;
  const half = h / 2;
  ctx.fillStyle = '#141E17';
  // 0: top
  if (mask[0]) ctx.fillRect(x + t, y, w - 2 * t, t);
  // 1: top-left
  if (mask[1]) ctx.fillRect(x, y + t, t, half - t - 2);
  // 2: top-right
  if (mask[2]) ctx.fillRect(x + w - t, y + t, t, half - t - 2);
  // 3: middle
  if (mask[3]) ctx.fillRect(x + t, y + half - t / 2, w - 2 * t, t);
  // 4: bottom-left
  if (mask[4]) ctx.fillRect(x, y + half + 2, t, half - t - 2);
  // 5: bottom-right
  if (mask[5]) ctx.fillRect(x + w - t, y + half + 2, t, half - t - 2);
  // 6: bottom
  if (mask[6]) ctx.fillRect(x + t, y + h - t, w - 2 * t, t);
}

/**
 * Analyze an Image / HTMLCanvasElement from camera or file upload:
 * 1. Runs Shade Check (detects harsh desert sunlight glare / washed-out contrast).
 * 2. Crops LCD region and runs deterministic 7-segment dark-pixel topology recognition
 *    (plus optional window.Tesseract if loaded).
 */
export async function analyzeSaltPenImage(imageSource) {
  const workCanvas = document.createElement('canvas');
  const W = 480;
  const H = 300;
  workCanvas.width = W;
  workCanvas.height = H;
  const ctx = workCanvas.getContext('2d', { willReadFrequently: true });

  // Center-cover draw
  const srcW = imageSource.naturalWidth || imageSource.width || W;
  const srcH = imageSource.naturalHeight || imageSource.height || H;
  const scale = Math.min(W / srcW, H / srcH);
  const drawW = srcW * scale;
  const drawH = srcH * scale;
  ctx.fillStyle = '#D9D2C0';
  ctx.fillRect(0, 0, W, H);
  ctx.drawImage(imageSource, (W - drawW) / 2, (H - drawH) / 2, drawW, drawH);

  // Crop central LCD window region
  const cropX = Math.round(W * 0.24);
  const cropY = Math.round(H * 0.26);
  const cropW = Math.round(W * 0.52);
  const cropH = Math.round(H * 0.42);
  const imgData = ctx.getImageData(cropX, cropY, cropW, cropH);
  const { data } = imgData;

  let brightCount = 0;
  let minLum = 255;
  let maxLum = 0;
  let sumLum = 0;
  const totalPx = cropW * cropH;
  const lumGrid = new Float32Array(totalPx);

  for (let i = 0; i < totalPx; i++) {
    const r = data[i * 4];
    const g = data[i * 4 + 1];
    const b = data[i * 4 + 2];
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    lumGrid[i] = lum;
    sumLum += lum;
    if (lum > 236) brightCount++;
    if (lum < minLum) minLum = lum;
    if (lum > maxLum) maxLum = lum;
  }

  const glareRatio = brightCount / totalPx;
  const contrastSpan = maxLum - minLum;
  const meanLum = sumLum / totalPx;
  const hasSunGlare = glareRatio > 0.34 || (meanLum > 220 && contrastSpan < 65);

  // Adaptive dark-ink threshold for LCD segments
  const threshold = minLum + Math.max(24, contrastSpan * 0.34);
  const binary = new Uint8Array(totalPx);
  for (let i = 0; i < totalPx; i++) {
    binary[i] = lumGrid[i] < threshold ? 1 : 0;
  }

  // Extract connected horizontal dark columns inside inner LCD margin
  const padX = Math.round(cropW * 0.06);
  const padY = Math.round(cropH * 0.10);
  const innerW = cropW - padX * 2;
  const innerH = cropH - padY * 2;

  // Exclude rightmost 22% if it holds small unit label ("mS/cm")
  const scanW = Math.round(innerW * 0.78);
  const colCounts = new Uint16Array(scanW);
  for (let x = 0; x < scanW; x++) {
    let c = 0;
    for (let y = 0; y < innerH; y++) {
      if (binary[(padY + y) * cropW + (padX + x)]) c++;
    }
    colCounts[x] = c;
  }

  // Segment columns into character blobs
  const blobs = [];
  let inBlob = false;
  let startX = 0;
  for (let x = 0; x < scanW; x++) {
    const active = colCounts[x] >= 2;
    if (active && !inBlob) {
      inBlob = true;
      startX = x;
    } else if (!active && inBlob) {
      inBlob = false;
      blobs.push({ x0: startX, x1: x - 1 });
    }
  }
  if (inBlob) blobs.push({ x0: startX, x1: scanW - 1 });

  let recognized = '';
  for (const blob of blobs) {
    const bw = blob.x1 - blob.x0 + 1;
    // Bounding Y of this blob
    let yMin = innerH;
    let yMax = 0;
    let darkPixels = 0;
    for (let y = 0; y < innerH; y++) {
      for (let x = blob.x0; x <= blob.x1; x++) {
        if (binary[(padY + y) * cropW + (padX + x)]) {
          darkPixels++;
          if (y < yMin) yMin = y;
          if (y > yMax) yMax = y;
        }
      }
    }
    const bh = yMax - yMin + 1;
    if (bh <= 0 || darkPixels < 6) continue;

    // Decimal dot check: short blob near bottom
    if (bw <= 14 && bh <= innerH * 0.25 && yMin > innerH * 0.52) {
      if (!recognized.includes('.') && recognized.length > 0) {
        recognized += '.';
      }
      continue;
    }

    // Narrow vertical bar => digit '1'
    if (bw <= 13 && bh >= innerH * 0.45) {
      recognized += '1';
      continue;
    }

    if (bh < innerH * 0.42) continue;

    // Sample the 7 canonical zones of the digit bounding box
    const sampleZone = (rx0, ry0, rx1, ry1) => {
      const sx0 = Math.max(0, Math.floor(blob.x0 + bw * rx0));
      const sx1 = Math.min(scanW - 1, Math.ceil(blob.x0 + bw * rx1));
      const sy0 = Math.max(0, Math.floor(yMin + bh * ry0));
      const sy1 = Math.min(innerH - 1, Math.ceil(yMin + bh * ry1));
      let hits = 0;
      let total = 0;
      for (let y = sy0; y <= sy1; y++) {
        for (let x = sx0; x <= sx1; x++) {
          total++;
          if (binary[(padY + y) * cropW + (padX + x)]) hits++;
        }
      }
      return total > 0 && hits / total > 0.24 ? 1 : 0;
    };

    const obs = [
      sampleZone(0.24, 0.0, 0.76, 0.16), // top
      sampleZone(0.0, 0.14, 0.30, 0.44), // top-left
      sampleZone(0.70, 0.14, 1.0, 0.44), // top-right
      sampleZone(0.24, 0.42, 0.76, 0.58), // middle
      sampleZone(0.0, 0.56, 0.30, 0.86), // bottom-left
      sampleZone(0.70, 0.56, 1.0, 0.86), // bottom-right
      sampleZone(0.24, 0.84, 0.76, 1.0) // bottom
    ];

    let bestDigit = '';
    let bestScore = -1;
    for (const cand of SEVEN_SEG_MAP) {
      let score = 0;
      for (let k = 0; k < 7; k++) {
        if (cand.mask[k] === obs[k]) score++;
      }
      if (score > bestScore) {
        bestScore = score;
        bestDigit = cand.digit;
      }
    }
    if (bestScore >= 5) {
      recognized += bestDigit;
    }
  }

  // Optional progressive enhancement if window.Tesseract is available and local scan didn't parse
  if ((!recognized || Number.isNaN(Number(recognized))) && typeof window !== 'undefined' && window.Tesseract) {
    try {
      const res = await window.Tesseract.recognize(workCanvas, 'eng');
      const match = res?.data?.text?.match(/\d+(?:\.\d+)?/);
      if (match) recognized = match[0];
    } catch {
      // Ignore optional Tesseract failure
    }
  }

  const parsedValue = Number.parseFloat(recognized);
  const validNumber = Number.isFinite(parsedValue) && parsedValue > 0 && !hasSunGlare;

  return {
    previewDataUrl: workCanvas.toDataURL('image/png'),
    hasSunGlare,
    glareRatio: Number(glareRatio.toFixed(2)),
    contrastSpan: Math.round(contrastSpan),
    detectedText: validNumber ? recognized : null,
    detectedValue: validNumber ? parsedValue : null,
    confidence: hasSunGlare ? 'low_glare' : validNumber ? 'high' : 'manual_confirm'
  };
}
