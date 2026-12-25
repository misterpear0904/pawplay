/**
 * Feather Ribbon — Active Hunt
 * Flowing multi-segment silk wand ribbons tipped with fluttering blue & gold feathers.
 * Sweeps gracefully across the screen, teases with pauses, and bursts floating feathers on catch.
 */

function rand(min, max) {
  return min + Math.random() * (max - min);
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

export function createRibbonGame() {
  let width = 800;
  let height = 600;
  let wands = [];
  let looseFeathers = [];

  function makeWand(i, total) {
    const x = width * (total === 2 ? (i === 0 ? 0.3 : 0.7) : 0.5);
    const y = height * 0.5;
    const isBlue = i === 0;
    const segments = Array.from({ length: 24 }, (_, s) => ({ x: x - s * 10, y }));
    return {
      id: i,
      x,
      y,
      tx: x,
      ty: y,
      vx: 0,
      vy: 0,
      angle: 0,
      segments,
      state: 'sweep', // sweep | tease
      timer: rand(1.1, 2.2),
      zoneBiasX: total === 2 ? (i === 0 ? 0.32 : 0.68) : 0.5,
      ribbonColor: isBlue ? '#2EB8FF' : '#FFE14D',
      stripeColor: isBlue ? '#FFE14D' : '#5CE1FF',
      featherColors: isBlue ? ['#FFE44D', '#5CE1FF', '#FFFFFF'] : ['#5CE1FF', '#FFE44D', '#C8FF3D'],
      catchCooldown: 0,
    };
  }

  function pickTarget(w) {
    const pad = 75;
    const spread = Math.min(width * 0.42, 340);
    const cx = width * w.zoneBiasX;
    w.tx = clamp(rand(cx - spread, cx + spread), pad, width - pad);
    w.ty = clamp(rand(pad, height - pad), pad, height - pad);
  }

  function init(ctx, state) {
    width = ctx.width;
    height = ctx.height;
    looseFeathers = [];
    const count = state.players === 2 ? 2 : 1;
    wands = Array.from({ length: count }, (_, i) => {
      const w = makeWand(i, count);
      pickTarget(w);
      return w;
    });
  }

  function resize(w, h) {
    width = w;
    height = h;
  }

  function syncCount(players) {
    const wanted = players === 2 ? 2 : 1;
    if (wands.length === wanted) return;
    if (wanted === 2) {
      wands[0].zoneBiasX = 0.32;
      const second = makeWand(1, 2);
      pickTarget(second);
      wands.push(second);
    } else {
      wands = [wands[0]];
      wands[0].zoneBiasX = 0.5;
    }
  }

  function spawnLooseFeathers(x, y, colors) {
    for (let i = 0; i < 6; i += 1) {
      const a = rand(0, Math.PI * 2);
      const spd = rand(80, 180);
      looseFeathers.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        rot: rand(0, Math.PI * 2),
        vRot: rand(-4, 4),
        life: 1.5,
        maxLife: 1.5,
        color: colors[i % colors.length],
      });
    }
  }

  function update(dt, state) {
    syncCount(state.players);
    const mult = state.speedFactor;

    for (const w of wands) {
      if (w.catchCooldown > 0) w.catchCooldown -= dt;
      w.timer -= dt;

      if (w.state === 'tease') {
        // Playful side-to-side flutter tease
        w.x += Math.sin(state.time * 16 + w.id) * 18 * mult * dt;
        w.y += Math.cos(state.time * 12 + w.id) * 14 * mult * dt;
        if (w.timer <= 0 || state.idleBoost > 0) {
          w.state = 'sweep';
          pickTarget(w);
          w.timer = rand(1.0, 2.1);
        }
      } else {
        const dx = w.tx - w.x;
        const dy = w.ty - w.y;
        const dist = Math.hypot(dx, dy);
        const targetSpd = (dist > 160 ? 310 : 210) * mult;
        if (dist > 18) {
          w.vx += ((dx / dist) * targetSpd - w.vx) * Math.min(1, dt * 4.5);
          w.vy += ((dy / dist) * targetSpd - w.vy) * Math.min(1, dt * 4.5);
          // Add airy S-curve sway perpendicular to motion
          const wave = Math.sin(state.time * 5.2 + w.id) * 90 * mult;
          const nx = -dy / dist;
          const ny = dx / dist;
          w.x += (w.vx + nx * wave * 0.45) * dt;
          w.y += (w.vy + ny * wave * 0.45) * dt;
        } else {
          pickTarget(w);
        }

        if (w.timer <= 0) {
          w.state = Math.random() < 0.45 ? 'tease' : 'sweep';
          if (w.state === 'sweep') pickTarget(w);
          w.timer = w.state === 'tease' ? rand(0.55, 1.0) : rand(1.0, 2.0);
        }
      }

      w.x = clamp(w.x, 48, width - 48);
      w.y = clamp(w.y, 48, height - 48);

      // Update head angle & follow chain
      const segs = w.segments;
      const moveAngle = Math.atan2(w.y - segs[1].y, w.x - segs[1].x);
      w.angle = Number.isFinite(moveAngle) ? moveAngle : w.angle;
      segs[0].x = w.x;
      segs[0].y = w.y;
      const segLen = 11.5;
      for (let i = 1; i < segs.length; i += 1) {
        const prev = segs[i - 1];
        const curr = segs[i];
        const dx = curr.x - prev.x;
        const dy = curr.y - prev.y;
        const d = Math.hypot(dx, dy) || 0.001;
        const flutter = Math.sin(state.time * 8 - i * 0.35 + w.id) * 0.55;
        const nx = -dy / d;
        const ny = dx / d;
        curr.x = prev.x + (dx / d) * segLen + nx * flutter * 0.4;
        curr.y = prev.y + (dy / d) * segLen + ny * flutter * 0.4;
      }
    }

    for (let i = looseFeathers.length - 1; i >= 0; i -= 1) {
      const f = looseFeathers[i];
      f.life -= dt;
      f.vx *= Math.pow(0.28, dt);
      f.vy = f.vy * Math.pow(0.28, dt) + 28 * dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.rot += f.vRot * dt;
      if (f.life <= 0) looseFeathers.splice(i, 1);
    }
  }

  function handleHit(x, y, px, py, state) {
    let caught = false;
    const hitScale = state.hitScale || 1.4;
    for (const w of wands) {
      if (w.catchCooldown > 0) continue;
      // Check feather head tip + entire silk ribbon length!
      const tipDist = state.distToSegment(w.x, w.y, px, py, x, y);
      let hit = tipDist <= 62 * hitScale;
      let hitPt = { x: w.x, y: w.y };
      if (!hit) {
        for (let i = 1; i < w.segments.length; i += 2) {
          const s = w.segments[i];
          if (state.distToSegment(s.x, s.y, px, py, x, y) <= 40 * hitScale) {
            hit = true;
            hitPt = s;
            break;
          }
        }
      }
      if (hit) {
        w.catchCooldown = 0.52;
        spawnLooseFeathers(hitPt.x, hitPt.y, w.featherColors);
        state.registerCatch(hitPt.x, hitPt.y, w.ribbonColor, w.stripeColor);
        state.audio.playFeatherWhoosh();
        // Whip away energetically to new side
        w.tx = width - w.x + rand(-80, 80);
        w.ty = clamp(rand(80, height - 80), 80, height - 80);
        w.state = 'sweep';
        w.timer = 1.4;
        caught = true;
      }
    }
    return caught;
  }

  function onMissTap(x, y) {
    // Flick the feather ribbon playfully toward the cat's paw!
    for (const w of wands) {
      w.tx = clamp(x + rand(-70, 70), 50, width - 50);
      w.ty = clamp(y + rand(-70, 70), 50, height - 50);
      w.state = 'sweep';
      w.timer = 0.9;
    }
    return false;
  }

  function drawFeather(ctx, length, widthF, color, angle) {
    ctx.save();
    ctx.rotate(angle);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(length * 0.45, -widthF, length, 0);
    ctx.quadraticCurveTo(length * 0.45, widthF, 0, 0);
    ctx.fill();
    ctx.strokeStyle = 'rgba(17, 19, 27, 0.35)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(length * 0.92, 0);
    ctx.stroke();
    ctx.restore();
  }

  function draw(ctx, w, h, state) {
    const bg = ctx.createRadialGradient(w * 0.5, h * 0.5, 40, w * 0.5, h * 0.5, Math.max(w, h) * 0.78);
    bg.addColorStop(0, '#181B27');
    bg.addColorStop(1, '#0C0E15');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Floating loose feathers from catches
    for (const f of looseFeathers) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
      ctx.translate(f.x, f.y);
      drawFeather(ctx, 28, 8.5, f.color, f.rot);
      ctx.restore();
    }

    for (const wand of wands) {
      const segs = wand.segments;
      // Soft shadow ribbon
      ctx.save();
      ctx.translate(0, 8);
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
      ctx.lineWidth = 14;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(segs[0].x, segs[0].y);
      for (let i = 1; i < segs.length; i += 1) ctx.lineTo(segs[i].x, segs[i].y);
      ctx.stroke();
      ctx.restore();

      // Main silk ribbon
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = wand.ribbonColor;
      ctx.lineWidth = 12;
      ctx.beginPath();
      ctx.moveTo(segs[0].x, segs[0].y);
      for (let i = 1; i < segs.length; i += 1) ctx.lineTo(segs[i].x, segs[i].y);
      ctx.stroke();

      // Animated dashed stripe highlight
      ctx.strokeStyle = wand.stripeColor;
      ctx.lineWidth = 3.2;
      ctx.setLineDash([14, 12]);
      ctx.beginPath();
      ctx.moveTo(segs[0].x, segs[0].y);
      for (let i = 1; i < segs.length; i += 1) ctx.lineTo(segs[i].x, segs[i].y);
      ctx.stroke();
      ctx.restore();

      // Feather cluster tip
      const flutter = Math.sin(state.time * 16 + wand.id) * 0.14;
      ctx.save();
      ctx.translate(wand.x, wand.y);
      ctx.rotate(wand.angle);
      drawFeather(ctx, 42, 11, wand.featherColors[0], -0.45 + flutter);
      drawFeather(ctx, 48, 12.5, wand.featherColors[1], 0.04 - flutter * 0.6);
      drawFeather(ctx, 38, 10, wand.featherColors[2], 0.52 + flutter);
      // Glowing clasp knot
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(0, 0, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = wand.stripeColor;
      ctx.beginPath();
      ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  return {
    id: 'ribbon',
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
