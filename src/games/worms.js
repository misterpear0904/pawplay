/**
 * Wiggle Worms — Active / Tactile Wriggler Hunt
 * Built for cats that obsess over wiggly worms!
 * Features accordion inchworm & serpentine undulating worms emerging from soil mounds,
 * head-raising nose-boop wiggles, near-miss curl-ups, catch-and-split mini-worms,
 * and tap-anywhere soil puffs that summon a curious worm right toward their paw/nose.
 */

function rand(min, max) {
  return min + Math.random() * (max - min);
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function normalizeAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function createWormsGame() {
  let width = 800;
  let height = 600;
  let mounds = [];
  let worms = [];
  let miniWorms = [];
  let grassBlades = [];
  let soilPuffs = [];

  const PALETTES = [
    { body: '#D8FF3D', stripe: '#FFF599', head: '#F4FFB0', belly: '#89E01E' },
    { body: '#4CE0FF', stripe: '#C9F6FF', head: '#E6FBFF', belly: '#1EA6E0' },
    { body: '#FFE44D', stripe: '#FFF9C4', head: '#FFFFFF', belly: '#E6B800' },
  ];

  function buildEnvironment() {
    mounds = [
      { x: width * 0.15, y: height * 0.24, r: 46, rustle: 0 },
      { x: width * 0.85, y: height * 0.22, r: 44, rustle: 0 },
      { x: width * 0.18, y: height * 0.78, r: 48, rustle: 0 },
      { x: width * 0.82, y: height * 0.76, r: 46, rustle: 0 },
      { x: width * 0.5, y: height * 0.5, r: 40, rustle: 0 },
    ];
    grassBlades = Array.from({ length: 18 }, (_, i) => ({
      x: width * (0.06 + ((i * 37) % 88) / 100),
      y: height * (0.08 + ((i * 53) % 84) / 100),
      len: rand(18, 34),
      lean: rand(-0.4, 0.4),
      phase: rand(0, Math.PI * 2),
      rustle: 0,
    }));
  }

  function makeWorm(index, xOpt, yOpt) {
    const mound = mounds[index % mounds.length] || { x: width * 0.5, y: height * 0.5 };
    const x = xOpt ?? mound.x;
    const y = yOpt ?? mound.y;
    const angle = Math.atan2(height * 0.5 - y + rand(-120, 120), width * 0.5 - x + rand(-120, 120));
    const segCount = 13;
    const segments = Array.from({ length: segCount }, (_, s) => ({
      x: x - Math.cos(angle) * s * 9,
      y: y - Math.sin(angle) * s * 9,
    }));
    const pal = PALETTES[index % PALETTES.length];
    return {
      id: index,
      x,
      y,
      angle,
      targetAngle: angle,
      segments,
      pal,
      scale: rand(0.95, 1.18),
      phase: rand(0, Math.PI * 2),
      state: 'crawl', // crawl | wiggleHead | curl | dart | respawn
      timer: rand(1.4, 2.8),
      curlAmount: 0,
      fleeCooldown: 0,
    };
  }

  function spawnMiniWorms(x, y, pal) {
    for (let i = 0; i < 2; i += 1) {
      const a = rand(0, Math.PI * 2);
      const segs = Array.from({ length: 8 }, (_, s) => ({
        x: x - Math.cos(a) * s * 6,
        y: y - Math.sin(a) * s * 6,
      }));
      miniWorms.push({
        x,
        y,
        angle: a,
        targetAngle: a,
        segments: segs,
        pal,
        phase: rand(0, Math.PI * 2),
        life: 5.5,
      });
    }
    if (miniWorms.length > 8) miniWorms.splice(0, miniWorms.length - 8);
  }

  function addSoilPuff(x, y, color = '#D8FF3D') {
    for (let i = 0; i < 6; i += 1) {
      const a = rand(0, Math.PI * 2);
      const spd = rand(40, 115);
      soilPuffs.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        r: rand(2.5, 5),
        life: 0.45,
        maxLife: 0.45,
        color: i % 2 === 0 ? color : '#7CE4FF',
      });
    }
  }

  function init(ctx, state) {
    width = ctx.width;
    height = ctx.height;
    miniWorms = [];
    soilPuffs = [];
    buildEnvironment();
    const count = state.players === 2 ? 3 : 2;
    worms = Array.from({ length: count }, (_, i) => {
      const w = makeWorm(
        i,
        width * (0.25 + (i / Math.max(1, count - 1)) * 0.5),
        height * rand(0.32, 0.68)
      );
      return w;
    });
  }

  function resize(w, h) {
    width = w;
    height = h;
    buildEnvironment();
  }

  function syncCount(players) {
    const wanted = players === 2 ? 3 : 2;
    if (worms.length === wanted) return;
    while (worms.length < wanted) worms.push(makeWorm(worms.length));
    if (worms.length > wanted) worms.length = wanted;
  }

  function updateChain(entity, dt, mult, segBaseLen, waveAmp, waveFreq, isMini = false) {
    const inchPulse = isMini ? 1 : 0.72 + 0.34 * Math.sin(entity.phase * 1.15);
    const segLen = segBaseLen * (entity.scale || 1) * inchPulse;
    const segs = entity.segments;
    segs[0].x = entity.x;
    segs[0].y = entity.y;

    for (let i = 1; i < segs.length; i += 1) {
      const prev = segs[i - 1];
      const curr = segs[i];
      const dx = curr.x - prev.x;
      const dy = curr.y - prev.y;
      const d = Math.hypot(dx, dy) || 0.001;
      const curlWave = entity.curlAmount ? entity.curlAmount * 2.2 : 0;
      const sway =
        Math.sin(entity.phase * waveFreq - i * 0.68) * waveAmp * (0.4 + (i / segs.length) * 0.9) +
        curlWave * Math.sin(i * 0.55);
      const nx = -dy / d;
      const ny = dx / d;
      curr.x = prev.x + (dx / d) * segLen + nx * sway * dt * 18 * mult;
      curr.y = prev.y + (dy / d) * segLen + ny * sway * dt * 18 * mult;
    }
  }

  function update(dt, state) {
    syncCount(state.players);
    const mult = state.speedFactor;

    for (const m of mounds) {
      if (m.rustle > 0) m.rustle = Math.max(0, m.rustle - dt * 2.5);
    }
    for (const g of grassBlades) {
      if (g.rustle > 0) g.rustle = Math.max(0, g.rustle - dt * 2.2);
    }
    for (let i = soilPuffs.length - 1; i >= 0; i -= 1) {
      const p = soilPuffs[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.pow(0.15, dt);
      p.vy *= Math.pow(0.15, dt);
      if (p.life <= 0) soilPuffs.splice(i, 1);
    }

    for (const w of worms) {
      if (w.fleeCooldown > 0) w.fleeCooldown -= dt;
      w.timer -= dt;

      if (w.state === 'respawn') {
        if (w.timer <= 0) {
          const m = mounds[Math.floor(Math.random() * mounds.length)];
          m.rustle = 1;
          w.x = m.x;
          w.y = m.y;
          w.angle = Math.atan2(height * 0.5 - m.y + rand(-140, 140), width * 0.5 - m.x + rand(-140, 140));
          w.targetAngle = w.angle;
          w.segments.forEach((s) => {
            s.x = w.x;
            s.y = w.y;
          });
          w.state = 'crawl';
          w.timer = rand(1.4, 2.6);
          state.audio.playRustle(true);
        }
        continue;
      }

      w.phase += dt * (w.state === 'dart' ? 14 : w.state === 'wiggleHead' ? 12 : 6.8) * mult;
      w.curlAmount *= Math.pow(0.08, dt);

      if (w.state === 'wiggleHead') {
        // Enticing in-place head wiggle — irresistible for cat nose boops!
        w.angle += Math.sin(w.phase * 1.9) * dt * 4.2;
        w.x += Math.cos(w.angle) * 28 * mult * dt;
        w.y += Math.sin(w.angle) * 28 * mult * dt;
        if (w.timer <= 0 || state.idleBoost > 0) {
          w.state = 'dart';
          w.targetAngle = Math.atan2(height * 0.5 - w.y, width * 0.5 - w.x) + rand(-0.9, 0.9);
          w.timer = rand(0.55, 1.0);
        }
      } else if (w.state === 'curl') {
        w.curlAmount = 1;
        w.angle += dt * 7.5;
        if (w.timer <= 0) {
          w.state = 'dart';
          w.timer = rand(0.65, 1.1);
        }
      } else {
        const isDart = w.state === 'dart';
        // Inchworm surge: speeds up when extending, slows when bunching!
        const inchSpeed = isDart ? 275 : 75 + Math.max(0, Math.sin(w.phase * 1.15)) * 125;
        w.targetAngle += Math.sin(state.time * 1.6 + w.id * 2) * dt * 1.1;

        const pad = 54;
        if (w.x < pad || w.x > width - pad || w.y < pad || w.y > height - pad) {
          w.x = clamp(w.x, pad, width - pad);
          w.y = clamp(w.y, pad, height - pad);
          w.targetAngle = Math.atan2(height * 0.5 - w.y, width * 0.5 - w.x) + rand(-0.5, 0.5);
        }

        w.angle += normalizeAngle(w.targetAngle - w.angle) * Math.min(1, dt * (isDart ? 7.5 : 3.6));
        w.x += Math.cos(w.angle) * inchSpeed * mult * dt;
        w.y += Math.sin(w.angle) * inchSpeed * mult * dt;

        if (w.timer <= 0) {
          const r = Math.random();
          if (r < 0.42) {
            w.state = 'wiggleHead';
            w.timer = rand(0.85, 1.5);
          } else if (r < 0.72) {
            w.state = 'crawl';
            w.targetAngle += rand(-1.4, 1.4);
            w.timer = rand(1.4, 2.6);
          } else {
            w.state = 'dart';
            w.targetAngle += rand(-1.2, 1.2);
            w.timer = rand(0.5, 0.95);
            state.audio.playRustle(true);
          }
        }
      }

      updateChain(w, dt, mult, 10.5, 1.75, 1.35, false);
    }

    // Mini split worms
    for (let i = miniWorms.length - 1; i >= 0; i -= 1) {
      const mw = miniWorms[i];
      mw.life -= dt;
      mw.phase += dt * 15 * mult;
      mw.targetAngle += Math.sin(mw.phase * 0.7) * dt * 3.2;
      const pad = 34;
      if (mw.x < pad || mw.x > width - pad || mw.y < pad || mw.y > height - pad) {
        mw.targetAngle = Math.atan2(height * 0.5 - mw.y, width * 0.5 - mw.x);
      }
      mw.angle += normalizeAngle(mw.targetAngle - mw.angle) * Math.min(1, dt * 8);
      mw.x += Math.cos(mw.angle) * 215 * mult * dt;
      mw.y += Math.sin(mw.angle) * 215 * mult * dt;
      updateChain(mw, dt, mult, 6.2, 2.0, 1.5, true);
      if (mw.life <= 0) miniWorms.splice(i, 1);
    }
  }

  function handleHit(x, y, px, py, state) {
    let caught = false;
    const hitScale = state.hitScale || 1.4;

    // Check mini worms first
    for (let i = miniWorms.length - 1; i >= 0; i -= 1) {
      const mw = miniWorms[i];
      let dMin = Infinity;
      for (let s = 0; s < mw.segments.length; s += 2) {
        const seg = mw.segments[s];
        dMin = Math.min(dMin, state.distToSegment(seg.x, seg.y, px, py, x, y));
      }
      if (dMin <= 36 * hitScale) {
        state.registerCatch(mw.x, mw.y, mw.pal.body, mw.pal.stripe);
        state.audio.playBubblePop();
        miniWorms.splice(i, 1);
        caught = true;
      }
    }

    // Check main worms along their ENTIRE body so nose boops on any segment count!
    for (const w of worms) {
      if (w.state === 'respawn') continue;
      let dMin = Infinity;
      let hitPt = { x: w.x, y: w.y };
      for (let s = 0; s < w.segments.length; s += 2) {
        const seg = w.segments[s];
        const d = state.distToSegment(seg.x, seg.y, px, py, x, y);
        if (d < dMin) {
          dMin = d;
          hitPt = seg;
        }
      }

      if (dMin <= 46 * w.scale * hitScale) {
        state.registerCatch(hitPt.x, hitPt.y, w.pal.body, '#5CE1FF');
        state.audio.playSquish();
        spawnMiniWorms(hitPt.x, hitPt.y, w.pal);
        w.state = 'respawn';
        w.timer = 0.85;
        caught = true;
      } else if (dMin <= 145 * hitScale && w.fleeCooldown <= 0) {
        // Near-miss: worm curls up and squirms away excitedly!
        w.fleeCooldown = 0.6;
        w.state = 'curl';
        w.timer = 0.28;
        w.targetAngle = Math.atan2(w.y - y, w.x - x) + rand(-0.45, 0.45);
        addSoilPuff(w.x, w.y, w.pal.body);
        state.audio.playRustle(false);
      }
    }
    return caught;
  }

  function onMissTap(x, y, state) {
    // Tapping empty soil kicks up glowing specks, rustles grass, and lures the nearest worm!
    addSoilPuff(x, y, '#D8FF3D');
    for (const g of grassBlades) {
      if (Math.hypot(g.x - x, g.y - y) < 160) g.rustle = 1;
    }
    // Lure the farthest or a wiggling worm to turn playfully toward the tap so the cat stays locked in
    let best = null;
    let bestD = Infinity;
    for (const w of worms) {
      if (w.state === 'respawn') continue;
      const d = Math.hypot(w.x - x, w.y - y);
      if (d < bestD) {
        bestD = d;
        best = w;
      }
    }
    if (best) {
      best.targetAngle = Math.atan2(y - best.y, x - best.x) + rand(-0.35, 0.35);
      best.state = 'crawl';
      best.timer = 1.2;
    }
    state.audio.playRustle(false);
    return true; // Handled sound
  }

  function drawWormBody(ctx, entity, isMini) {
    const segs = entity.segments;
    const sc = isMini ? 0.62 : entity.scale;

    // Ground shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
    for (let i = segs.length - 1; i >= 0; i -= 1) {
      const p = segs[i];
      const taper = 1 - Math.abs(i / (segs.length - 1) - 0.35) * 0.55;
      const r = Math.max(4, 14.5 * sc * taper);
      ctx.beginPath();
      ctx.arc(p.x + 3, p.y + 5, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Plump segmented caterpillar/worm body
    for (let i = segs.length - 1; i >= 0; i -= 1) {
      const p = segs[i];
      const t = i / (segs.length - 1);
      const taper = 1 - Math.abs(t - 0.32) * 0.52;
      const r = Math.max(4.5, 14.5 * sc * taper);

      ctx.fillStyle = i === 0 ? entity.pal.head : i % 2 === 0 ? entity.pal.body : entity.pal.belly;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();

      // Luminous top stripe highlight for strong feline contrast
      if (i > 0 && i % 2 === 0) {
        ctx.fillStyle = entity.pal.stripe;
        ctx.beginPath();
        ctx.arc(p.x, p.y - r * 0.22, r * 0.48, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Head eyes & cute antennae
    const head = segs[0];
    const neck = segs[1] || head;
    const ang = Math.atan2(head.y - neck.y, head.x - neck.x);
    ctx.save();
    ctx.translate(head.x, head.y);
    ctx.rotate(ang);
    ctx.fillStyle = '#0B1017';
    ctx.beginPath();
    ctx.arc(5 * sc, -5.5 * sc, 3 * sc, 0, Math.PI * 2);
    ctx.arc(5 * sc, 5.5 * sc, 3 * sc, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(6 * sc, -6.2 * sc, 1.1 * sc, 0, Math.PI * 2);
    ctx.arc(6 * sc, 4.8 * sc, 1.1 * sc, 0, Math.PI * 2);
    ctx.fill();

    // Little bobbing feelers
    ctx.strokeStyle = entity.pal.stripe;
    ctx.lineWidth = 2 * sc;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(10 * sc, -4 * sc);
    ctx.lineTo(19 * sc, -11 * sc);
    ctx.moveTo(10 * sc, 4 * sc);
    ctx.lineTo(19 * sc, 11 * sc);
    ctx.stroke();
    ctx.restore();
  }

  function draw(ctx, w, h, state) {
    // Rich dark garden-soil backdrop for maximum lime/yellow/cyan worm pop
    const bg = ctx.createRadialGradient(w * 0.5, h * 0.5, 40, w * 0.5, h * 0.5, Math.max(w, h) * 0.8);
    bg.addColorStop(0, '#161F18');
    bg.addColorStop(1, '#0A0F0C');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle swaying grass blades
    for (const g of grassBlades) {
      const sway = Math.sin(state.time * 2.2 + g.phase) * 0.12 + (g.rustle > 0 ? Math.sin(state.time * 36) * 0.35 * g.rustle : 0);
      ctx.save();
      ctx.translate(g.x, g.y);
      ctx.rotate(g.lean + sway);
      ctx.strokeStyle = 'rgba(137, 224, 30, 0.14)';
      ctx.lineWidth = 2.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(6, -g.len * 0.5, 2, -g.len);
      ctx.stroke();
      ctx.restore();
    }

    // Soil mounds / worm holes
    for (const m of mounds) {
      const jolt = m.rustle > 0 ? Math.sin(state.time * 38) * 3 * m.rustle : 0;
      ctx.save();
      ctx.translate(m.x + jolt, m.y);
      ctx.fillStyle = '#070A08';
      ctx.beginPath();
      ctx.ellipse(0, 0, m.r, m.r * 0.58, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(216, 255, 61, 0.14)';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.restore();
    }

    // Soil puff sparks from nose/paw taps
    for (const p of soilPuffs) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    for (const mw of miniWorms) {
      drawWormBody(ctx, mw, true);
    }
    for (const worm of worms) {
      if (worm.state === 'respawn') continue;
      drawWormBody(ctx, worm, false);
    }
  }

  return {
    id: 'worms',
    init,
    resize,
    update,
    draw,
    onPointerDown(x, y, state) {
      return handleHit(x, y, x, y, state);
    },
    onPointerMove(x, y, px, py, state) {
      return handleHit(x, y, px, py, state);
    },
    onMissTap,
  };
}
