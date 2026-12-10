/**
 * SAQI 55 — Desert & Irrigation Particle System (60fps Canvas)
 * - Wind-blown Al Dhafra desert sand motes
 * - Pressurized water bubbler droplets & concentric sand-basin ripples
 * - 10-Liter calibration bucket splash & stream particles
 * - Evaporative white salt crystals precipitating in overwatered Level 1 basins
 */

export class FarmParticleSystem {
  constructor() {
    this.sandMotes = [];
    this.waterDrops = [];
    this.ripples = [];
    this.saltCrystals = [];
    this.footDust = [];
    this.initialized = false;
  }

  initSandMotes(width, height) {
    this.sandMotes = [];
    for (let i = 0; i < 32; i++) {
      this.sandMotes.push({
        x: Math.random() * width,
        y: height * 0.22 + Math.random() * (height * 0.72),
        vx: 22 + Math.random() * 38,
        vy: -3 + Math.random() * 6,
        size: 1.3 + Math.random() * 2.0,
        alpha: 0.22 + Math.random() * 0.34,
        phase: Math.random() * Math.PI * 2
      });
    }
    this.initialized = true;
  }

  spawnFootstepDust(x, y) {
    for (let i = 0; i < 4; i++) {
      this.footDust.push({
        x: x + (Math.random() - 0.5) * 10,
        y: y + (Math.random() - 0.5) * 4,
        vx: (Math.random() - 0.5) * 28,
        vy: -12 - Math.random() * 18,
        life: 0.45,
        maxLife: 0.45,
        r: 2.5 + Math.random() * 2.5
      });
    }
  }

  spawnBubblerDrops(bubblerPositions, intensity = 1.0) {
    for (const pos of bubblerPositions) {
      const count = intensity > 1.2 ? 3 : 2;
      for (let i = 0; i < count; i++) {
        const side = i % 2 === 0 ? -1 : 1;
        this.waterDrops.push({
          x: pos.x + side * 2,
          y: pos.nozzleY,
          vx: side * (16 + Math.random() * 24 * intensity),
          vy: -38 - Math.random() * 28 * intensity,
          floorY: pos.basinY + (Math.random() - 0.5) * 6,
          r: 1.8 + Math.random() * 1.4,
          life: 0.65
        });
      }
      if (Math.random() < 0.24) {
        this.ripples.push({
          x: pos.x - 10,
          y: pos.basinY + 1,
          rx: 5,
          maxRx: 24 * Math.min(1.3, intensity),
          alpha: 0.7
        });
      }
    }
  }

  spawnBucketSplash(bucketX, waterTopY) {
    for (let i = 0; i < 2; i++) {
      this.waterDrops.push({
        x: bucketX + (Math.random() - 0.5) * 8,
        y: waterTopY,
        vx: (Math.random() - 0.5) * 34,
        vy: -26 - Math.random() * 22,
        floorY: waterTopY + 5,
        r: 1.7,
        life: 0.35
      });
    }
  }

  spawnSaltSparkle(basinPositions) {
    if (this.saltCrystals.length > 48) return;
    const target = basinPositions[Math.floor(Math.random() * basinPositions.length)];
    if (!target) return;
    const angle = Math.random() * Math.PI * 2;
    this.saltCrystals.push({
      x: target.trunkX + Math.cos(angle) * (16 + Math.random() * 18),
      y: target.basinY + Math.sin(angle) * (4 + Math.random() * 5),
      vy: -4 - Math.random() * 4,
      life: 0.9,
      maxLife: 0.9,
      size: 2.2 + Math.random() * 1.6
    });
  }

  update(dt, width, height, { windFactor = 1.0 } = {}) {
    if (!this.initialized && width > 0) {
      this.initSandMotes(width, height);
    }

    // 1. Desert wind sand motes
    for (const m of this.sandMotes) {
      m.phase += dt * 2.4;
      m.x += m.vx * windFactor * dt;
      m.y += (m.vy + Math.sin(m.phase) * 7) * dt;
      if (m.x > width + 10) {
        m.x = -10;
        m.y = height * 0.2 + Math.random() * (height * 0.75);
      }
    }

    // 2. Water droplets
    for (let i = this.waterDrops.length - 1; i >= 0; i--) {
      const d = this.waterDrops[i];
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.vy += 170 * dt; // gravity
      d.life -= dt;
      if (d.y >= d.floorY || d.life <= 0) {
        this.waterDrops.splice(i, 1);
      }
    }

    // 3. Basin water ripples
    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const r = this.ripples[i];
      r.rx += 26 * dt;
      r.alpha -= 0.95 * dt;
      if (r.alpha <= 0 || r.rx >= r.maxRx) {
        this.ripples.splice(i, 1);
      }
    }

    // 4. Footstep sand dust
    for (let i = this.footDust.length - 1; i >= 0; i--) {
      const f = this.footDust[i];
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.life -= dt;
      if (f.life <= 0) this.footDust.splice(i, 1);
    }

    // 5. Salt precipitation crystals
    for (let i = this.saltCrystals.length - 1; i >= 0; i--) {
      const s = this.saltCrystals[i];
      s.y += s.vy * dt;
      s.life -= dt;
      if (s.life <= 0) this.saltCrystals.splice(i, 1);
    }
  }

  draw(ctx) {
    // Footstep dust
    for (const f of this.footDust) {
      const a = Math.max(0, f.life / f.maxLife) * 0.45;
      ctx.fillStyle = `rgba(194, 162, 108, ${a})`;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Ripples inside basins
    for (const r of this.ripples) {
      ctx.strokeStyle = `rgba(255, 255, 255, ${Math.max(0, r.alpha)})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(r.x, r.y, r.rx, r.rx * 0.3, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Water droplets
    ctx.fillStyle = '#2589C7';
    for (const d of this.waterDrops) {
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Salt crystal sparkles (Level 1 overwatering)
    for (const s of this.saltCrystals) {
      const a = Math.max(0, s.life / s.maxLife);
      ctx.fillStyle = `rgba(255, 255, 255, ${a * 0.9})`;
      ctx.strokeStyle = `rgba(20, 40, 29, ${a * 0.45})`;
      ctx.lineWidth = 1;
      ctx.fillRect(s.x - s.size / 2, s.y - s.size / 2, s.size, s.size);
      ctx.strokeRect(s.x - s.size / 2, s.y - s.size / 2, s.size, s.size);
    }

    // Wind-drifted desert sand motes
    for (const m of this.sandMotes) {
      ctx.fillStyle = `rgba(186, 148, 86, ${m.alpha})`;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
