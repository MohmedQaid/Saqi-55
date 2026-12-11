import {
  computeCelestialState,
  drawUaeDesertBackdrop,
  drawWellValveAndPipeline,
  drawHeroDatePalmAndBubbler,
  drawFarmWorker,
  drawTenLiterBucketMeasurement,
  drawSaltPenDipAnimation
} from './farmArt.js';
import { FarmParticleSystem } from './particles.js';
import { sfx } from '../audio/soundEffects.js';

export function createFarmCanvasController(canvasWrapEl, callbacks = {}) {
  const canvas = document.createElement('canvas');
  canvasWrapEl.appendChild(canvas);
  const ctx = canvas.getContext('2d');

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
  let lastNearBubbler = null;
  let prevSimValveOpen = false;

  const BUCKET_MEASURE_DURATION_SEC = 5.0;
  const SALT_DIP_DURATION_SEC = 2.4;

  const world = {
    workerNormX: 0.23,
    targetNormX: 0.23,
    facing: 1,
    isWalking: false,
    walkPhase: 0,
    moveDirInput: 0,
    displayWorkerAlpha: 1,

    wellNormX: 0.07,
    valveNormX: 0.21,
    palmNormXs: [0.38, 0.56, 0.74, 0.90],

    valveOpen: false,
    valveAngle: 0,
    flowIntensity: 1.0,
    et0: 3.5,
    cumM3: 0,
    quotaM3: 6000,
    saltCrust: 0.05,
    stressLevel: 0.0,
    dayOfYear: 1,
    smoothProgress: 0,
    simSpeed: 1,
    isSimulatingYear: false,
    simMode: 'level1',

    interactionMode: 'none',
    measureElapsedSec: 0,
    saltDipElapsedSec: 0,
    saltDipTargetEcw: 14.0,
    pendingArrivalAction: null,
    holdingSaltPen: false,

    seasonalFlashTimer: 0,
    seasonalFlashDuration: 2.0,
    seasonalFlashEcw: 15.0,
    seasonalFlashLabel: 'WEEK 12 CHECK'
  };

  function getFirstBubblerNormX() {
    return world.palmNormXs[0] - 0.02;
  }

  function isWorkerNearBubbler() {
    return Math.abs(world.workerNormX - getFirstBubblerNormX()) <= 0.085;
  }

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
    const wasSimulating = world.isSimulatingYear;
    Object.assign(world, patch);
    if (world.isSimulatingYear && !wasSimulating) {
      prevSimValveOpen = false;
      world.displayWorkerAlpha = 0;
    } else if (!world.isSimulatingYear && wasSimulating) {
      prevSimValveOpen = false;
      sfx.stopBubblers();
    } else if (!world.isSimulatingYear && patch.valveOpen !== undefined) {
      if (patch.valveOpen) {
        sfx.startBubblers((patch.flowIntensity ?? world.flowIntensity) > 1.15);
      } else {
        sfx.stopBubblers();
      }
    }
  }

  function isBusyMeasuring() {
    return (
      world.interactionMode === 'measuring_10s' ||
      world.interactionMode === 'measuring_salt'
    );
  }

  function walkWorkerToNormX(normX) {
    if (isBusyMeasuring()) return;
    world.pendingArrivalAction = null;
    world.targetNormX = Math.min(0.93, Math.max(0.11, normX));
  }

  function setMoveDirection(dir) {
    if (isBusyMeasuring()) {
      world.moveDirInput = 0;
      return;
    }
    world.pendingArrivalAction = null;
    world.moveDirInput = dir;
    if (dir !== 0) {
      world.targetNormX = world.workerNormX;
    }
  }

  function startTenSecondBucketMeasure() {
    if (isBusyMeasuring()) return;
    sfx.playValveTurn(true);
    sfx.startBucketFill();
    world.interactionMode = 'measuring_10s';
    world.measureElapsedSec = 0;
    world.valveOpen = true;
    world.flowIntensity = 0.9;
    world.facing = 1;
    callbacks.onMeasureStarted?.();
  }

  function startDay1SaltPenDip(targetEcw = 14.0) {
    if (isBusyMeasuring()) return;
    sfx.playTap();
    world.interactionMode = 'measuring_salt';
    world.saltDipElapsedSec = 0;
    world.saltDipTargetEcw = targetEcw;
    world.holdingSaltPen = true;
    world.facing = 1;
    callbacks.onSaltDipStarted?.();
  }

  function triggerMeasureBubbler() {
    if (isWorkerNearBubbler()) {
      startTenSecondBucketMeasure();
    } else {
      world.targetNormX = getFirstBubblerNormX() - 0.03;
      world.pendingArrivalAction = null;
    }
  }

  function triggerSaltPenDip(targetEcw = 14.0) {
    world.saltDipTargetEcw = targetEcw;
    if (isWorkerNearBubbler()) {
      startDay1SaltPenDip(targetEcw);
    } else {
      world.targetNormX = getFirstBubblerNormX() - 0.03;
      world.pendingArrivalAction = 'salt_dip';
    }
  }

  function triggerSeasonalSaltFlash({ ecwDsm, week }) {
    world.seasonalFlashEcw = ecwDsm;
    world.seasonalFlashLabel = `WEEK ${week} SALT CHECK`;
    world.seasonalFlashDuration = 0.92;
    world.seasonalFlashTimer = 0.92;
    sfx.playSoftSaltTick();
  }

  function isSeasonalFlashBusy() {
    return world.seasonalFlashTimer > 0.14;
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (isBusyMeasuring()) return;
    const rect = canvas.getBoundingClientRect();
    const normX = (e.clientX - rect.left) / rect.width;
    walkWorkerToNormX(normX);
  });

  const onKeyDown = (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') setMoveDirection(-1);
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') setMoveDirection(1);
  };
  const onKeyUp = (e) => {
    if (['ArrowLeft', 'ArrowRight', 'a', 'A', 'd', 'D'].includes(e.key)) {
      setMoveDirection(0);
    }
  };
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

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
      triggerMeasureBubbler();
    } else if (mode === 'go_test_salt') {
      triggerSaltPenDip(world.saltDipTargetEcw);
    }
  });

  function updateFloatingAnchor(pipeY) {
    const mode = world.interactionMode;
    if (mode !== 'go_open_valve_l1') {
      anchorEl.style.display = 'none';
      return;
    }

    const vx = world.valveNormX * width;
    const near = Math.abs(world.workerNormX - world.valveNormX) <= 0.08;
    anchorEl.style.display = 'flex';
    anchorEl.style.left = `${Math.min(width - 115, Math.max(125, vx + 16))}px`;
    anchorEl.style.top = `${pipeY - 46}px`;
    floatingBtn.className = 'world-action-btn warn-habit';
    floatingBtn.textContent = near
      ? 'Open Valve (275 L/day)'
      : 'Walk to Valve →';
  }

  function tick(ts) {
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    elapsed += dt;

    windSoundTimer -= dt;
    if (windSoundTimer <= 0) {
      windSoundTimer = 13 + Math.random() * 6;
      if (world.valveOpen || world.interactionMode !== 'none') {
        sfx.playDesertWindGust();
      }
    }

    if (world.seasonalFlashTimer > 0) {
      world.seasonalFlashTimer = Math.max(0, world.seasonalFlashTimer - dt);
      if (world.seasonalFlashTimer === 0) {
        world.holdingSaltPen = false;
      }
    }

    if (world.isSimulatingYear) {
      const targetProgress = Math.min(1, Math.max(0, (world.dayOfYear - 1) / 364));
      const nominalRate = (world.simSpeed === 3 ? 60 : 20) / 364;
      const drift = targetProgress - world.smoothProgress;
      const nextProg =
        world.smoothProgress + nominalRate * dt + drift * Math.min(1, dt * 6);
      world.smoothProgress = Math.min(1, Math.max(world.smoothProgress, nextProg));
    }

    const celestial = computeCelestialState(
      world.smoothProgress,
      world.isSimulatingYear,
      world.simMode
    );

    const speedNorm = 0.28;
    if (world.isSimulatingYear) {
      world.isWalking = false;
      world.valveOpen = celestial.valveOpen;
      world.displayWorkerAlpha = celestial.workerAlpha;

      if (celestial.valveOpen !== prevSimValveOpen) {
        prevSimValveOpen = celestial.valveOpen;
        sfx.playValveTurn(celestial.valveOpen);
        if (celestial.valveOpen) {
          sfx.startBubblers(world.flowIntensity > 1.15);
        } else {
          sfx.stopBubblers();
        }
      }

      if (celestial.valveTurnDir !== 0) {
        world.valveAngle += celestial.valveTurnDir * dt * 7.2;
      }
    } else if (world.interactionMode === 'measuring_10s') {
      world.displayWorkerAlpha = Math.min(1, world.displayWorkerAlpha + dt * 4.5);
      world.isWalking = false;
      world.measureElapsedSec += dt;
      if (world.measureElapsedSec < 0.8) {
        world.valveAngle += dt * 5.0;
      }
      const progress = Math.min(1, world.measureElapsedSec / BUCKET_MEASURE_DURATION_SEC);
      sfx.updateBucketFillProgress(progress);
      callbacks.onMeasureProgress?.(world.measureElapsedSec, progress);

      if (world.measureElapsedSec >= BUCKET_MEASURE_DURATION_SEC) {
        sfx.stopBucketFill();
        sfx.stopBubblers();
        sfx.playMeterBeep();
        world.valveOpen = false;
        world.interactionMode = 'go_test_salt';
        callbacks.onMeasureComplete?.({
          measuredRealSeconds: BUCKET_MEASURE_DURATION_SEC,
          bucketEquivalentSeconds: 40,
          flowLpm: 15.0
        });
      }
    } else if (world.interactionMode === 'measuring_salt') {
      world.displayWorkerAlpha = Math.min(1, world.displayWorkerAlpha + dt * 4.5);
      world.isWalking = false;
      world.saltDipElapsedSec += dt;
      const pct = Math.min(1, world.saltDipElapsedSec / SALT_DIP_DURATION_SEC);
      callbacks.onSaltDipProgress?.(pct);

      if (world.saltDipElapsedSec >= SALT_DIP_DURATION_SEC) {
        sfx.playMeterBeep();
        world.interactionMode = 'none';
        callbacks.onSaltPenSampled?.({ ecwDsm: world.saltDipTargetEcw });
      }
    } else if (world.moveDirInput !== 0) {
      world.displayWorkerAlpha = Math.min(1, world.displayWorkerAlpha + dt * 4.5);
      world.workerNormX = Math.min(
        0.93,
        Math.max(0.11, world.workerNormX + world.moveDirInput * speedNorm * dt)
      );
      world.targetNormX = world.workerNormX;
      world.facing = world.moveDirInput > 0 ? 1 : -1;
      world.isWalking = true;
    } else {
      world.displayWorkerAlpha = Math.min(1, world.displayWorkerAlpha + dt * 4.5);
      const diff = world.targetNormX - world.workerNormX;
      if (Math.abs(diff) > 0.005) {
        const step = Math.sign(diff) * Math.min(Math.abs(diff), speedNorm * dt);
        world.workerNormX += step;
        world.facing = diff > 0 ? 1 : -1;
        world.isWalking = true;
      } else {
        world.isWalking = false;
        if (world.pendingArrivalAction === 'salt_dip' && isWorkerNearBubbler()) {
          world.pendingArrivalAction = null;
          startDay1SaltPenDip(world.saltDipTargetEcw);
        }
      }
    }

    const nearNow = isWorkerNearBubbler();
    if (nearNow !== lastNearBubbler) {
      lastNearBubbler = nearNow;
      callbacks.onProximityChange?.(nearNow);
    }

    const pipeY = height * 0.725;
    const basinY = height * 0.775;
    const groundWalkY = Math.min(height - 8, Math.max(basinY + 62, height * 0.925));
    if (world.isWalking) {
      world.walkPhase += dt * 13;
      footstepTimer -= dt;
      if (footstepTimer <= 0) {
        footstepTimer = 0.28;
        sfx.playSandFootstep();
        particles.spawnFootstepDust(world.workerNormX * width, groundWalkY);
      }
    }

    ctx.save();
    ctx.scale(dpr, dpr);

    drawUaeDesertBackdrop(ctx, width, height, {
      time: elapsed,
      et0: world.et0,
      simProgress: world.smoothProgress,
      isSimulatingYear: world.isSimulatingYear,
      simMode: world.simMode
    });

    const palmScale = width < 520 ? 0.82 : 1.0;

    drawWellValveAndPipeline(ctx, {
      wellX: world.wellNormX * width,
      valveX: world.valveNormX * width,
      pipeEndX: world.palmNormXs[world.palmNormXs.length - 1] * width + 6,
      pipeY,
      valveOpen: world.valveOpen,
      valveAngle: world.valveAngle,
      valveBadge: celestial.valveBadge,
      cumM3: world.cumM3,
      quotaM3: world.quotaM3,
      highlightValve: world.interactionMode === 'go_open_valve_l1',
      time: elapsed
    });

    const showDates = world.dayOfYear >= 135 && world.dayOfYear <= 285;
    const saltOverlayActive =
      world.interactionMode === 'measuring_salt' || world.seasonalFlashTimer > 0;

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
        hideBubblerLabel:
          i === 0 &&
          (world.interactionMode === 'go_measure_bubbler' ||
            world.interactionMode === 'measuring_10s' ||
            world.interactionMode === 'go_test_salt' ||
            saltOverlayActive),
        time: elapsed
      });
      bubblerCoords.push(coords);
    }

    if (world.valveOpen) {
      if (world.interactionMode === 'measuring_10s') {
        const b0 = bubblerCoords[0];
        const progress = Math.min(1, world.measureElapsedSec / BUCKET_MEASURE_DURATION_SEC);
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

    if (world.isSimulatingYear) {
      drawFarmWorker(ctx, {
        x: world.valveNormX * width + 20,
        y: pipeY + 25,
        facing: -1,
        walkPhase: 0,
        isWalking: false,
        measuringProgress: null,
        holdingSaltPen: false,
        reachingValve: celestial.reachingValve,
        crankAngle: world.valveAngle,
        alpha: world.displayWorkerAlpha
      });
    } else if (world.workerNormX > -0.04) {
      drawFarmWorker(ctx, {
        x: world.workerNormX * width,
        y: groundWalkY,
        facing: world.facing,
        walkPhase: world.walkPhase,
        isWalking: world.isWalking,
        measuringProgress:
          world.interactionMode === 'measuring_10s'
            ? Math.min(1, world.measureElapsedSec / BUCKET_MEASURE_DURATION_SEC)
            : null,
        holdingSaltPen: world.holdingSaltPen,
        reachingValve: false,
        crankAngle: 0,
        alpha: world.displayWorkerAlpha
      });
    }

    if (celestial.nightFactor > 0.02) {
      ctx.fillStyle = `rgba(16, 34, 52, ${(celestial.nightFactor * 0.24).toFixed(3)})`;
      ctx.fillRect(0, height * 0.44, width, height * 0.56);
    }

    if (world.interactionMode === 'measuring_10s' && bubblerCoords[0]) {
      const b0 = bubblerCoords[0];
      drawTenLiterBucketMeasurement(ctx, {
        bubblerX: b0.x,
        basinY,
        nozzleY: b0.nozzleY,
        progress0to1: Math.min(1, world.measureElapsedSec / BUCKET_MEASURE_DURATION_SEC)
      });
    }

    if (world.interactionMode === 'measuring_salt' && bubblerCoords[0]) {
      const b0 = bubblerCoords[0];
      drawSaltPenDipAnimation(ctx, {
        bubblerX: b0.x,
        basinY,
        nozzleY: b0.nozzleY,
        progress0to1: Math.min(1, world.saltDipElapsedSec / SALT_DIP_DURATION_SEC),
        targetEcwDsm: world.saltDipTargetEcw,
        weekLabel: 'WEEK 1 SALT PEN'
      });
    } else if (
      world.seasonalFlashTimer > 0 &&
      celestial.nightFactor < 0.25 &&
      bubblerCoords[0]
    ) {
      const b0 = bubblerCoords[0];
      const elapsedFlash = world.seasonalFlashDuration - world.seasonalFlashTimer;
      drawSaltPenDipAnimation(ctx, {
        bubblerX: b0.x,
        basinY,
        nozzleY: b0.nozzleY,
        progress0to1: Math.min(1, elapsedFlash / 0.24),
        targetEcwDsm: world.seasonalFlashEcw,
        weekLabel: world.seasonalFlashLabel
      });
    }

    ctx.restore();

    if (bubblerCoords[0]) {
      updateFloatingAnchor(pipeY);
    }

    rafId = requestAnimationFrame(tick);
  }

  rafId = requestAnimationFrame(tick);

  return {
    setWorldState,
    getSmoothProgress: () => world.smoothProgress,
    walkWorkerToNormX,
    setMoveDirection,
    isWorkerNearBubbler,
    triggerMeasureBubbler,
    triggerSaltPenDip,
    triggerSeasonalSaltFlash,
    isSeasonalFlashBusy,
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
