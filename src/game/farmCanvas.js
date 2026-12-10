/**
 * SAQI 55 — Interactive 2D UAE Palm Farm Canvas Engine
 * Handles responsive high-DPI sizing, simple touch/click/arrow worker movement,
 * contextual floating world button positioning ("Open Valve", "Measure", "Dip Salt Pen"),
 * the live 10-second physical bubbler bucket calibration, and 365-day seasonal animation.
 */

import {
  drawUaeDesertBackdrop,
  drawWellValveAndPipeline,
  drawHeroDatePalmAndBubbler,
  drawFarmWorker,
  drawTenLiterBucketMeasurement
} from './farmArt.js';
import { FarmParticleSystem } from './particles.js';
import { sfx } from '../audio/soundEffects.js';

export function createFarmCanvasController(canvasWrapEl, callbacks = {}) {
  const canvas = document.createElement('canvas');
  canvasWrapEl.appendChild(canvas);
  const ctx = canvas.getContext('2d');

  // Floating in-world button overlay (crisp HTML typography, never blurry canvas text!)
  const anchorEl = document.createElement('div');
  anchorEl.className = 'world-action-anchor';
  anchorEl.style.display = 'none';
  anchorEl.innerHTML = `
    <button type="button" class="world-action-btn" id="world-floating-btn"></button>
    <div class="world-pointer-caret"></div>
  `;
  canvasWrapEl.appendChild(anchorEl);
  const floatingBtn = anchorEl.querySelector('#world-floating-btn');

  const particles = new FarmParticleSystem();

  let width = 800;
  let height = 400;
  let dpr = 1;
  let rafId = null;
  let lastTs = performance.now();
  let elapsed = 0;
  let footstepTimer = 0;
  let windSoundTimer = 4.5;

  // World state driven by gameView
  const world = {
    workerNormX: 0.23, // 0..1 normalized horizontal coordinate so mobile & desktop stay aligned
    targetNormX: 0.23,
    facing: 1,
    isWalking: false,
    walkPhase: 0,
    moveDirInput: 0, // -1, 0, +1 from arrow buttons / keys

    // Farm physical objects (normalized X)
    wellNormX: 0.07,
    valveNormX: 0.21,
    palmNormXs: [0.38, 0.56, 0.74, 0.90], // 4 crystal-clear Hero Palms representing 100-palm zone

    // Irrigation & seasonal visual state
    valveOpen: false,
    valveAngle: 0,
    flowIntensity: 1.0,
    et0: 3.5,
    cumM3: 0,
    quotaM3: 6000,
    saltCrust: 0.05,
    stressLevel: 0.0,
    dayOfYear: 1,

    // Interactive prompt state:
    // 'none' | 'go_open_valve_l1' | 'go_measure_bubbler' | 'measuring_10s' | 'go_test_salt'
    interactionMode: 'none',
    measureElapsedSec: 0,
    holdingSaltPen: false
  };

  function resize() {
    const rect = canvasWrapEl.getBoundingClientRect();
    width = Math.max(300, rect.width);
    height = Math.max(280, rect.height);
    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
  }

  const resizeObserver = new ResizeObserver(() => resize());
  resizeObserver.observe(canvasWrapEl);
  resize();

  function setWorldState(patch) {
    Object.assign(world, patch);
    if (patch.valveOpen !== undefined) {
      if (patch.valveOpen) {
        sfx.startBubblers((patch.flowIntensity ?? world.flowIntensity) > 1.15);
      } else {
        sfx.stopBubblers();
      }
    }
  }

  function walkWorkerToNormX(normX) {
    if (world.interactionMode === 'measuring_10s') return;
    world.targetNormX = Math.min(0.93, Math.max(0.11, normX));
  }

  function setMoveDirection(dir) {
    if (world.interactionMode === 'measuring_10s') {
      world.moveDirInput = 0;
      return;
    }
    world.moveDirInput = dir;
    if (dir !== 0) {
      world.targetNormX = world.workerNormX;
    }
  }

  // Click / Tap on canvas: walk worker smoothly toward tapped X (or directly to highlighted target!)
  canvas.addEventListener('pointerdown', (e) => {
    if (world.interactionMode === 'measuring_10s') return;
    const rect = canvas.getBoundingClientRect();
    const normX = (e.clientX - rect.left) / rect.width;
    walkWorkerToNormX(normX);
  });

  // Keyboard arrow support
  const onKeyDown = (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') setMoveDirection(-1);
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') setMoveDirection(1);
  };
  const onKeyUp = (e) => {
    if (
      ['ArrowLeft', 'ArrowRight', 'a', 'A', 'd', 'D'].includes(e.key)
    ) {
      setMoveDirection(0);
    }
  };
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  // Floating World Button Click
  floatingBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const mode = world.interactionMode;

    if (mode === 'go_open_valve_l1') {
      const dist = Math.abs(world.workerNormX - world.valveNormX);
      if (dist > 0.08) {
        walkWorkerToNormX(world.valveNormX + 0.02);
        return;
      }
      sfx.playValveTurn(true);
      callbacks.onOpenLevel1Valve?.();
    } else if (mode === 'go_measure_bubbler') {
      const firstBubblerNormX = world.palmNormXs[0] - 0.02;
      const dist = Math.abs(world.workerNormX - firstBubblerNormX);
      if (dist > 0.085) {
        // Walk worker right up to the bubbler first!
        walkWorkerToNormX(firstBubblerNormX - 0.03);
        return;
      }
      // Start the physical 10-second bubbler bucket calibration!
      sfx.playValveTurn(true);
      sfx.startBucketFill();
      world.interactionMode = 'measuring_10s';
      world.measureElapsedSec = 0;
      world.valveOpen = true;
      world.flowIntensity = 0.9;
      world.facing = 1;
      callbacks.onMeasureStarted?.();
    } else if (mode === 'go_test_salt') {
      const firstBubblerNormX = world.palmNormXs[0] - 0.02;
      const dist = Math.abs(world.workerNormX - firstBubblerNormX);
      if (dist > 0.085) {
        walkWorkerToNormX(firstBubblerNormX - 0.03);
        return;
      }
      world.holdingSaltPen = true;
      sfx.playMeterBeep();
      callbacks.onSaltPenSampled?.();
    }
  });

  function updateFloatingAnchor(pipeY, basinY, firstBubblerPos) {
    const mode = world.interactionMode;
    if (mode === 'none' || mode === 'measuring_10s') {
      anchorEl.style.display = 'none';
      return;
    }

    if (mode === 'go_open_valve_l1') {
      const vx = world.valveNormX * width;
      const near = Math.abs(world.workerNormX - world.valveNormX) <= 0.08;
      anchorEl.style.display = 'flex';
      anchorEl.style.left = `${Math.min(width - 115, Math.max(125, vx + 16))}px`;
      anchorEl.style.top = `${pipeY - 46}px`;
      floatingBtn.className = 'world-action-btn warn-habit';
      floatingBtn.textContent = near
        ? 'Open Valve (275 L/day)'
        : 'Walk to Valve →';
    } else if (mode === 'go_measure_bubbler') {
      const bx = firstBubblerPos.x;
      const firstBubblerNormX = world.palmNormXs[0] - 0.02;
      const near = Math.abs(world.workerNormX - firstBubblerNormX) <= 0.085;
      anchorEl.style.display = 'flex';
      anchorEl.style.left = `${Math.min(width - 90, Math.max(90, bx))}px`;
      anchorEl.style.top = `${basinY - 28}px`;
      floatingBtn.className = 'world-action-btn';
      floatingBtn.textContent = near ? 'Measure' : 'Go to Bubbler →';
    } else if (mode === 'go_test_salt') {
      const bx = firstBubblerPos.x;
      const firstBubblerNormX = world.palmNormXs[0] - 0.02;
      const near = Math.abs(world.workerNormX - firstBubblerNormX) <= 0.085;
      anchorEl.style.display = 'flex';
      anchorEl.style.left = `${Math.min(width - 95, Math.max(95, bx))}px`;
      anchorEl.style.top = `${basinY - 28}px`;
      floatingBtn.className = 'world-action-btn';
      floatingBtn.textContent = near ? 'Test Salt Pen' : 'Go to Bubbler →';
    }
  }

  function tick(ts) {
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    elapsed += dt;

    // Subtle desert breeze SFX every ~14 seconds when active
    windSoundTimer -= dt;
    if (windSoundTimer <= 0) {
      windSoundTimer = 13 + Math.random() * 6;
      if (world.valveOpen || world.interactionMode !== 'none') {
        sfx.playDesertWindGust();
      }
    }

    // Worker movement update
    const speedNorm = 0.28; // crosses farm in ~3 seconds
    if (world.interactionMode === 'measuring_10s') {
      world.isWalking = false;
      world.measureElapsedSec += dt;
      const progress = Math.min(1, world.measureElapsedSec / 10.0);
      sfx.updateBucketFillProgress(progress);
      callbacks.onMeasureProgress?.(world.measureElapsedSec, progress);

      if (world.measureElapsedSec >= 10.0) {
        sfx.stopBucketFill();
        sfx.stopBubblers();
        sfx.playMeterBeep();
        world.valveOpen = false;
        world.interactionMode = 'go_test_salt';
        callbacks.onMeasureComplete?.({
          measuredRealSeconds: 10.0,
          bucketEquivalentSeconds: 40,
          flowLpm: 15.0
        });
      }
    } else if (world.moveDirInput !== 0) {
      world.workerNormX = Math.min(
        0.93,
        Math.max(0.11, world.workerNormX + world.moveDirInput * speedNorm * dt)
      );
      world.targetNormX = world.workerNormX;
      world.facing = world.moveDirInput > 0 ? 1 : -1;
      world.isWalking = true;
    } else {
      const diff = world.targetNormX - world.workerNormX;
      if (Math.abs(diff) > 0.005) {
        const step = Math.sign(diff) * Math.min(Math.abs(diff), speedNorm * dt);
        world.workerNormX += step;
        world.facing = diff > 0 ? 1 : -1;
        world.isWalking = true;
      } else {
        world.isWalking = false;
      }
    }

    const groundWalkY = height * 0.91;
    if (world.isWalking) {
      world.walkPhase += dt * 13;
      footstepTimer -= dt;
      if (footstepTimer <= 0) {
        footstepTimer = 0.28;
        sfx.playSandFootstep();
        particles.spawnFootstepDust(world.workerNormX * width, groundWalkY);
      }
    }

    if (world.valveOpen) {
      world.valveAngle += dt * 2.4;
    }

    // Render Scene
    ctx.save();
    ctx.scale(dpr, dpr);

    drawUaeDesertBackdrop(ctx, width, height, {
      time: elapsed,
      et0: world.et0
    });

    const pipeY = height * 0.745;
    const basinY = height * 0.795;
    const palmScale = width < 520 ? 0.82 : 1.0;

    drawWellValveAndPipeline(ctx, {
      wellX: world.wellNormX * width,
      valveX: world.valveNormX * width,
      pipeEndX: world.palmNormXs[world.palmNormXs.length - 1] * width + 6,
      pipeY,
      valveOpen: world.valveOpen,
      valveAngle: world.valveAngle,
      cumM3: world.cumM3,
      quotaM3: world.quotaM3,
      highlightValve: world.interactionMode === 'go_open_valve_l1',
      time: elapsed
    });

    // Draw the 4 Hero Date Palms & Bubblers
    const showDates = world.dayOfYear >= 135 && world.dayOfYear <= 285;
    const bubblerCoords = [];
    for (let i = 0; i < world.palmNormXs.length; i++) {
      const px = world.palmNormXs[i] * width;
      const coords = drawHeroDatePalmAndBubbler(ctx, {
        x: px,
        basinY,
        pipeY,
        scale: palmScale,
        valveOpen:
          world.valveOpen &&
          (world.interactionMode !== 'measuring_10s' || i === 0),
        flowIntensity: world.flowIntensity,
        saltCrust: world.saltCrust,
        stressLevel: world.stressLevel,
        showRipeningDates: showDates,
        isCalibrationPalm: i === 0,
        highlightBubbler:
          i === 0 &&
          (world.interactionMode === 'go_measure_bubbler' ||
            world.interactionMode === 'go_test_salt'),
        time: elapsed
      });
      bubblerCoords.push(coords);
    }

    // Spawn water & salt particles
    if (world.valveOpen) {
      if (world.interactionMode === 'measuring_10s') {
        const b0 = bubblerCoords[0];
        const progress = Math.min(1, world.measureElapsedSec / 10.0);
        particles.spawnBucketSplash(b0.x + 10, basinY + 3 - progress * 18);
      } else {
        particles.spawnBubblerDrops(bubblerCoords, world.flowIntensity);
        if (world.flowIntensity > 1.2 && Math.random() < 0.35) {
          particles.spawnSaltSparkle(bubblerCoords);
        }
      }
    }

    particles.update(dt, width, height, {
      windFactor: 0.7 + (world.et0 / 10) * 0.7
    });
    particles.draw(ctx);

    // Draw 10-Liter Bucket Calibration if actively measuring for 10 seconds
    if (world.interactionMode === 'measuring_10s') {
      const b0 = bubblerCoords[0];
      drawTenLiterBucketMeasurement(ctx, {
        bubblerX: b0.x,
        basinY,
        nozzleY: b0.nozzleY,
        progress0to1: Math.min(1, world.measureElapsedSec / 10.0)
      });
    }

    // Draw Farm Worker
    drawFarmWorker(ctx, {
      x: world.workerNormX * width,
      y: groundWalkY,
      facing: world.facing,
      walkPhase: world.walkPhase,
      isWalking: world.isWalking,
      measuringProgress:
        world.interactionMode === 'measuring_10s'
          ? Math.min(1, world.measureElapsedSec / 10.0)
          : null,
      holdingSaltPen: world.holdingSaltPen
    });

    ctx.restore();

    if (bubblerCoords[0]) {
      updateFloatingAnchor(pipeY, basinY, bubblerCoords[0]);
    }

    rafId = requestAnimationFrame(tick);
  }

  rafId = requestAnimationFrame(tick);

  return {
    setWorldState,
    walkWorkerToNormX,
    setMoveDirection,
    destroy() {
      if (rafId) cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      sfx.stopBubblers();
      sfx.stopBucketFill();
    }
  };
}
