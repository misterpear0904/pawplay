/**
 * Peek-a-Boo Burrows — Calm Sensory / Ambush
 * Cozy grid of dark circular burrows where bright yellow mouse faces, twitching
 * cyan tails, and glowing lime critters peek out—and occasionally dash between holes!
 */

function rand(min, max) {
  return min + Math.random() * (max - min);
}

export function createPeekabooGame() {
  let width = 800;
  let height = 600;
  let holes = [];
  let critters = []; // active peeking critters
  let dasher = null; // occasional visible dash across holes
  let spawnTimer = 0.4;
  let dashTimer = 4.5;

  function buildHoles() {
    const isLandscape = width >= height;
    const cols = isLandscape ? 3 : 2;
    const rows = isLandscape ? 2 : 3;
    const r = Math.min(width / (cols * 3.1), height / (rows * 3.1), 62);
    holes = [];
    for (let row = 0; row < rows; row += 1) {
      for (let col = 0; col < cols; col += 1) {
        const x = width * ((col + 0.5) / cols);
        const y = height * ((row + 0.54) / rows);
        holes.push({ id: holes.length, x, y, r, occupied: false, wiggle: 0 });
      }
    }
  }

  function spawnCritter(state, preferredHole = null) {
    const free = holes.filter((h) => !h.occupied);
    if (free.length === 0) return;
    const hole = preferredHole && !preferredHole.occupied
      ? preferredHole
      : free[Math.floor(Math.random() * free.length)];
    hole.occupied = true;
    hole.wiggle = 0.9;
    // Extra worms since cats love wriggling caterpillars!
    const types = ['caterpillar', 'caterpillar', 'mouse', 'tail'];
    const kind = types[Math.floor(Math.random() * types.length)];
    critters.push({
      hole,
      kind,
      progress: 0, // 0..1 peek amount
      phase: 'rise', // rise | hold | duck
      holdTimer: rand(1.3, 2.7),
      phaseTime: rand(0, Math.PI * 2),
      color: kind === 'caterpillar' ? '#D8FF3D' : kind === 'tail' ? '#5CE1FF' : '#FFE44D',
    });
    if (state && state.audio) state.audio.playRustle(true);
  }

  function launchDasher(state) {
    if (holes.length < 2 || dasher) return;
    const from = holes[Math.floor(Math.random() * holes.length)];
    const others = holes.filter((h) => h.id !== from.id);
    const to = others[Math.floor(Math.random() * others.length)];
    dasher = {
      x: from.x,
      y: from.y,
      fx: from.x,
      fy: from.y,
      tx: to.x,
      ty: to.y,
      t: 0,
      dur: 0.78,
      angle: Math.atan2(to.y - from.y, to.x - from.x),
    };
    if (state && state.audio) state.audio.playRustle(true);
  }

  function init(ctx, state) {
    width = ctx.width;
    height = ctx.height;
    critters = [];
    dasher = null;
    buildHoles();
    spawnTimer = 0.2;
    dashTimer = 3.8;
    spawnCritter(null);
    if (state.players === 2) spawnCritter(null);
  }

  function resize(w, h) {
    width = w;
    height = h;
    critters.forEach((c) => {
      c.hole.occupied = false;
    });
    critters = [];
    dasher = null;
    buildHoles();
  }

  function update(dt, state) {
    const mult = state.speedFactor;
    const maxActive = state.players === 2 ? 4 : 3;

    for (const h of holes) {
      if (h.wiggle > 0) h.wiggle = Math.max(0, h.wiggle - dt * 2.5);
    }

    spawnTimer -= dt;
    if (spawnTimer <= 0 && critters.length < maxActive) {
      spawnCritter(state);
      spawnTimer = rand(0.45, 1.15) / Math.max(0.7, mult);
    }

    dashTimer -= dt;
    if ((dashTimer <= 0 || state.idleBoost > 0) && !dasher) {
      launchDasher(state);
      dashTimer = rand(4.0, 6.8);
    }

    for (let i = critters.length - 1; i >= 0; i -= 1) {
      const c = critters[i];
      c.phaseTime += dt * 8.2;
      if (c.phase === 'rise') {
        c.progress = Math.min(1, c.progress + dt * 2.4 * mult);
        if (c.progress >= 1) c.phase = 'hold';
      } else if (c.phase === 'hold') {
        c.holdTimer -= dt;
        if (c.holdTimer <= 0) c.phase = 'duck';
      } else if (c.phase === 'duck') {
        c.progress = Math.max(0, c.progress - dt * 2.6 * mult);
        if (c.progress <= 0) {
          c.hole.occupied = false;
          critters.splice(i, 1);
        }
      }
    }

    if (dasher) {
      dasher.t += (dt * mult) / dasher.dur;
      const p = Math.min(1, dasher.t);
      const curve = Math.sin(p * Math.PI) * 38;
      const nx = -Math.sin(dasher.angle);
      const ny = Math.cos(dasher.angle);
      dasher.x = dasher.fx + (dasher.tx - dasher.fx) * p + nx * curve;
      dasher.y = dasher.fy + (dasher.ty - dasher.fy) * p + ny * curve;
      if (dasher.t >= 1) dasher = null;
    }
  }

  function handleHit(x, y, px, py, state) {
    let caught = false;
    const hitScale = state.hitScale || 1.4;

    if (dasher && state.distToSegment(dasher.x, dasher.y, px, py, x, y) <= 58 * hitScale) {
      state.registerCatch(dasher.x, dasher.y, '#FFE44D', '#5CE1FF');
      state.audio.playSqueak(false);
      dasher = null;
      return true;
    }

    for (let i = critters.length - 1; i >= 0; i -= 1) {
      const c = critters[i];
      const cy = c.hole.y - c.progress * c.hole.r * 0.52;
      if (state.distToSegment(c.hole.x, cy, px, py, x, y) <= c.hole.r * 1.25 * hitScale) {
        state.registerCatch(c.hole.x, cy, c.color, '#2EB8FF');
        if (c.kind === 'mouse') state.audio.playSqueak(false);
        else if (c.kind === 'caterpillar') state.audio.playSquish();
        else state.audio.playChirp(false);
        c.hole.occupied = false;
        critters.splice(i, 1);
        spawnTimer = 0.25;
        caught = true;
      }
    }
    return caught;
  }

  function onMissTap(x, y, state) {
    // Tapping near any empty burrow makes a worm or mouse immediately peek out!
    let nearest = null;
    let bestD = Infinity;
    for (const h of holes) {
      if (h.occupied) continue;
      const d = Math.hypot(h.x - x, h.y - y);
      if (d < bestD) {
        bestD = d;
        nearest = h;
      }
    }
    if (nearest) {
      spawnCritter(state, nearest);
      state.audio.playRustle(false);
      return true;
    }
    return false;
  }

  function drawCritter(ctx, c, state) {
    const h = c.hole;
    const pop = c.progress;
    const sway = Math.sin(c.phaseTime) * 4;

    ctx.save();
    // Clip to the upper half above the burrow floor so critters cleanly emerge out of the hole
    ctx.beginPath();
    ctx.rect(h.x - h.r * 1.35, h.y - h.r * 2.1, h.r * 2.7, h.r * 2.25);
    ctx.clip();

    const baseY = h.y + h.r * 0.55 - pop * h.r * 1.15;

    if (c.kind === 'mouse') {
      ctx.translate(h.x + sway * 0.45, baseY);
      // Ears
      ctx.fillStyle = '#2EB8FF';
      ctx.beginPath();
      ctx.arc(-18, -22, 13, 0, Math.PI * 2);
      ctx.arc(18, -22, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#B8EDFF';
      ctx.beginPath();
      ctx.arc(-18, -22, 7, 0, Math.PI * 2);
      ctx.arc(18, -22, 7, 0, Math.PI * 2);
      ctx.fill();
      // Head
      ctx.fillStyle = '#FFE44D';
      ctx.beginPath();
      ctx.ellipse(0, 0, 26, 22, 0, 0, Math.PI * 2);
      ctx.fill();
      // Eyes
      ctx.fillStyle = '#0B1017';
      ctx.beginPath();
      ctx.arc(-9, -6, 4, 0, Math.PI * 2);
      ctx.arc(9, -6, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(-7.5, -7.5, 1.5, 0, Math.PI * 2);
      ctx.arc(10.5, -7.5, 1.5, 0, Math.PI * 2);
      ctx.fill();
      // Nose & whiskers
      ctx.fillStyle = '#5CE1FF';
      ctx.beginPath();
      ctx.ellipse(0, 6, 6, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-12, 5); ctx.lineTo(-34, 0);
      ctx.moveTo(-12, 8); ctx.lineTo(-32, 12);
      ctx.moveTo(12, 5); ctx.lineTo(34, 0);
      ctx.moveTo(12, 8); ctx.lineTo(32, 12);
      ctx.stroke();
    } else if (c.kind === 'tail') {
      ctx.strokeStyle = '#5CE1FF';
      ctx.lineWidth = 12;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(h.x, h.y + h.r * 0.4);
      ctx.quadraticCurveTo(h.x + Math.sin(state.time * 12) * 28, h.y - pop * h.r * 0.75, h.x - Math.sin(state.time * 10) * 18, baseY - 18);
      ctx.stroke();
      ctx.strokeStyle = '#FFE44D';
      ctx.lineWidth = 4;
      ctx.setLineDash([10, 10]);
      ctx.stroke();
    } else {
      // Glowing lime peeking caterpillar
      const x = h.x + sway * 0.6;
      for (let s = 2; s >= 0; s -= 1) {
        const sx = x + Math.sin(state.time * 8 + s) * 5;
        const sy = baseY + s * 13 - 8;
        ctx.fillStyle = s === 0 ? '#E8FF8A' : s === 1 ? '#C8FF3D' : '#2EB8FF';
        ctx.beginPath();
        ctx.arc(sx, sy, s === 0 ? 18 : 15, 0, Math.PI * 2);
        ctx.fill();
      }
      // Cute dark eyes on top segment
      ctx.fillStyle = '#0B1017';
      ctx.beginPath();
      ctx.arc(x - 6, baseY - 11, 3.2, 0, Math.PI * 2);
      ctx.arc(x + 6, baseY - 11, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  function draw(ctx, w, h, state) {
    const bg = ctx.createRadialGradient(w * 0.5, h * 0.5, 40, w * 0.5, h * 0.5, Math.max(w, h) * 0.78);
    bg.addColorStop(0, '#18202C');
    bg.addColorStop(1, '#0C1016');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Draw burrow interiors
    for (const hole of holes) {
      const rx = hole.r * 1.15;
      const ry = hole.r * 0.62;
      const jolt = hole.wiggle > 0 ? Math.sin(state.time * 40) * 3 * hole.wiggle : 0;

      ctx.save();
      ctx.translate(hole.x + jolt, hole.y);
      ctx.fillStyle = '#040608';
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(255, 228, 77, 0.14)';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();
    }

    // Critters emerging from burrows
    for (const c of critters) {
      drawCritter(ctx, c, state);
    }

    // Front rim lip of each burrow so critters look genuinely tucked inside
    for (const hole of holes) {
      const rx = hole.r * 1.18;
      const ry = hole.r * 0.64;
      ctx.save();
      ctx.translate(hole.x, hole.y);
      ctx.strokeStyle = '#253041';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.ellipse(0, 2, rx, ry, 0, 0.08 * Math.PI, 0.92 * Math.PI);
      ctx.stroke();
      ctx.restore();
    }

    // Dashing mouse darting between holes
    if (dasher) {
      ctx.save();
      ctx.translate(dasher.x, dasher.y);
      ctx.rotate(dasher.angle);
      ctx.fillStyle = '#9EE7FF';
      ctx.beginPath();
      ctx.moveTo(-20, 0);
      ctx.lineTo(-42, Math.sin(state.time * 32) * 8);
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#9EE7FF';
      ctx.lineCap = 'round';
      ctx.stroke();

      ctx.fillStyle = '#FFE44D';
      ctx.beginPath();
      ctx.ellipse(0, 0, 24, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2EB8FF';
      ctx.beginPath();
      ctx.arc(8, -11, 7, 0, Math.PI * 2);
      ctx.arc(8, 11, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  return {
    id: 'peekaboo',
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
