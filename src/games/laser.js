/**
 * Neon Firefly — Active Hunt
 * High-contrast electric cyan & lemon laser orb that moves with realistic hand-wand
 * sweeps, micro-trembles, and pauses—and pops into 5 catchable drifting sparks on catch
 * so cats always get a satisfying capture payoff (preventing Laser Pointer Syndrome).
 */

function rand(min, max) {
  return min + Math.random() * (max - min);
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

export function createLaserGame() {
  let width = 800;
  let height = 600;
  let orbs = [];
  let sparks = [];

  function makeOrb(i, total) {
    const x = width * (total === 2 ? (i === 0 ? 0.3 : 0.7) : 0.5);
    const y = height * 0.5;
    return {
      id: i,
      x,
      y,
      tx: x,
      ty: y,
      vx: 0,
      vy: 0,
      state: 'move', // move | freeze | respawn
      timer: rand(0.5, 1.4),
      trail: [],
      coreColor: i === 0 ? '#5CE1FF' : '#FFE94A',
      haloColor: i === 0 ? '#FFE94A' : '#5CE1FF',
      zoneBiasX: total === 2 ? (i === 0 ? 0.28 : 0.72) : 0.5,
      patternPhase: rand(0, Math.PI * 2),
      mode: 'sweep',
    };
  }

  function pickTarget(o) {
    const pad = 70;
    const spread = Math.min(width * 0.44, 380);
    const cx = width * o.zoneBiasX;
    o.tx = clamp(rand(cx - spread, cx + spread), pad, width - pad);
    o.ty = clamp(rand(pad, height - pad), pad, height - pad);
  }

  function init(ctx, state) {
    width = ctx.width;
    height = ctx.height;
    sparks = [];
    const count = state.players === 2 ? 2 : 1;
    orbs = Array.from({ length: count }, (_, i) => {
      const o = makeOrb(i, count);
      pickTarget(o);
      return o;
    });
  }

  function resize(w, h) {
    width = w;
    height = h;
    for (const o of orbs) {
      o.x = clamp(o.x, 40, Math.max(40, width - 40));
      o.y = clamp(o.y, 40, Math.max(40, height - 40));
    }
  }

  function syncCount(players) {
    const wanted = players === 2 ? 2 : 1;
    if (orbs.length === wanted) return;
    if (wanted === 2) {
      orbs[0].zoneBiasX = 0.28;
      const second = makeOrb(1, 2);
      pickTarget(second);
      orbs.push(second);
    } else {
      orbs = [orbs[0]];
      orbs[0].zoneBiasX = 0.5;
    }
  }

  function spawnCatchableSparks(x, y, color) {
    for (let i = 0; i < 5; i += 1) {
      const a = (Math.PI * 2 * i) / 5 + rand(-0.25, 0.25);
      const spd = rand(70, 140);
      sparks.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        life: 3.4,
        maxLife: 3.4,
        r: rand(12, 16),
        color: i % 2 === 0 ? color : '#C8FF3D',
      });
    }
    if (sparks.length > 18) sparks.splice(0, sparks.length - 18);
  }

  function update(dt, state) {
    syncCount(state.players);
    const mult = state.speedFactor;

    for (const o of orbs) {
      o.timer -= dt;
      o.patternPhase += dt * 4.2 * mult;

      if (o.state === 'respawn') {
        if (o.timer <= 0) {
          pickTarget(o);
          o.x = o.tx;
          o.y = o.ty;
          pickTarget(o);
          o.trail = [];
          o.state = 'freeze';
          o.timer = rand(0.35, 0.7);
        }
        continue;
      }

      if (o.state === 'freeze') {
        // Subtle nervous laser tremor keeps feline eyes locked on
        o.x += Math.sin(state.time * 45 + o.id) * 0.45;
        o.y += Math.cos(state.time * 39 + o.id) * 0.45;
        if (o.timer <= 0 || state.idleBoost > 0) {
          o.state = 'move';
          o.mode = Math.random() < 0.35 ? 'figure8' : 'sweep';
          pickTarget(o);
          o.timer = rand(0.6, 1.55);
        }
      } else {
        if (o.mode === 'figure8') {
          const cx = width * o.zoneBiasX + Math.sin(o.patternPhase * 0.45) * Math.min(width * 0.24, 210);
          const cy = height * 0.5 + Math.sin(o.patternPhase * 0.9) * Math.min(height * 0.26, 175);
          o.tx = cx;
          o.ty = cy;
        }
        const dx = o.tx - o.x;
        const dy = o.ty - o.y;
        const dist = Math.hypot(dx, dy);
        const speed = (dist > 140 ? 460 : 270) * mult;
        if (dist > 8) {
          o.vx += ((dx / dist) * speed - o.vx) * Math.min(1, dt * 8.5);
          o.vy += ((dy / dist) * speed - o.vy) * Math.min(1, dt * 8.5);
          o.x += o.vx * dt;
          o.y += o.vy * dt;
        } else {
          pickTarget(o);
        }

        if (o.timer <= 0) {
          if (Math.random() < 0.48) {
            o.state = 'freeze';
            o.vx = 0;
            o.vy = 0;
            o.timer = rand(0.45, 1.15);
          } else {
            pickTarget(o);
            o.timer = rand(0.55, 1.25);
          }
        }
      }

      o.x = clamp(o.x, 32, width - 32);
      o.y = clamp(o.y, 32, height - 32);

      o.trail.unshift({ x: o.x, y: o.y });
      if (o.trail.length > 18) o.trail.pop();
    }

    // Slow-drifting catchable sparks
    for (let i = sparks.length - 1; i >= 0; i -= 1) {
      const s = sparks[i];
      s.life -= dt;
      s.vx *= Math.pow(0.18, dt);
      s.vy *= Math.pow(0.18, dt);
      s.x = clamp(s.x + s.vx * dt, 24, width - 24);
      s.y = clamp(s.y + s.vy * dt, 24, height - 24);
      if (s.life <= 0) sparks.splice(i, 1);
    }
  }

  function checkHit(x, y, px, py, state) {
    let hit = false;
    const hitScale = state.hitScale || 1.4;
    // Check catchable sparks first for instant tactile reward
    for (let i = sparks.length - 1; i >= 0; i -= 1) {
      const s = sparks[i];
      if (state.distToSegment(s.x, s.y, px, py, x, y) <= 46 * hitScale) {
        state.registerCatch(s.x, s.y, s.color, '#FFFFFF');
        state.audio.playLaserChime();
        sparks.splice(i, 1);
        hit = true;
      }
    }

    for (const o of orbs) {
      if (o.state === 'respawn') continue;
      if (state.distToSegment(o.x, o.y, px, py, x, y) <= 58 * hitScale) {
        spawnCatchableSparks(o.x, o.y, o.haloColor);
        state.registerCatch(o.x, o.y, o.coreColor, o.haloColor);
        state.audio.playLaserChime();
        o.state = 'respawn';
        o.timer = 0.62;
        o.trail = [];
        hit = true;
      }
    }
    return hit;
  }

  function onMissTap(x, y) {
    // Make the firefly zip teasingly right near the paw/nose tap!
    for (const o of orbs) {
      if (o.state === 'respawn') continue;
      o.state = 'move';
      o.mode = 'sweep';
      o.tx = clamp(x + rand(-85, 85), 40, width - 40);
      o.ty = clamp(y + rand(-85, 85), 40, height - 40);
      o.timer = 0.7;
    }
    return false;
  }

  function draw(ctx, w, h, state) {
    // Matte charcoal-navy night surface for extreme contrast
    const bg = ctx.createRadialGradient(w * 0.5, h * 0.5, 40, w * 0.5, h * 0.5, Math.max(w, h) * 0.75);
    bg.addColorStop(0, '#101624');
    bg.addColorStop(1, '#070A10');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Drifting catchable sparks
    for (const s of sparks) {
      const alpha = Math.min(1, s.life / 0.8);
      const pulse = 1 + Math.sin(state.time * 12 + s.x) * 0.14;
      ctx.save();
      ctx.globalAlpha = alpha;
      const g = ctx.createRadialGradient(s.x, s.y, 1, s.x, s.y, s.r * 2.2 * pulse);
      g.addColorStop(0, '#FFFFFF');
      g.addColorStop(0.35, s.color);
      g.addColorStop(1, 'rgba(255, 233, 74, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r * 2.2 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Orbs & comet trails
    for (const o of orbs) {
      if (o.state === 'respawn') continue;

      if (o.trail.length > 2) {
        for (let i = 0; i < o.trail.length - 1; i += 1) {
          const p0 = o.trail[i];
          const p1 = o.trail[i + 1];
          const ratio = 1 - i / o.trail.length;
          ctx.strokeStyle = o.coreColor;
          ctx.globalAlpha = ratio * 0.55;
          ctx.lineWidth = Math.max(2, ratio * 18);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }

      const pulse = 1 + Math.sin(state.time * 11 + o.id) * 0.12;
      const halo = ctx.createRadialGradient(o.x, o.y, 4, o.x, o.y, 48 * pulse);
      halo.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
      halo.addColorStop(0.28, o.coreColor);
      halo.addColorStop(0.6, o.haloColor + '66');
      halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(o.x, o.y, 48 * pulse, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(o.x, o.y, 12, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  return {
    id: 'laser',
    init,
    resize,
    update,
    draw,
    onPointerDown(x, y, state) {
      return checkHit(x, y, x, y, state);
    },
    onPointerMove(x, y, px, py, state) {
      return checkHit(x, y, px, py, state);
    },
    onMissTap,
  };
}
