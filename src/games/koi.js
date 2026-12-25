/**
 * Koi Pond — Calm Sensory
 * Luminous gold & cyan koi with 9-segment sinusoidal spine animation,
 * swaying lily pads, underwater caustics, and interactive water ripples.
 */

function rand(min, max) {
  return min + Math.random() * (max - min);
}

function normalizeAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function createKoiGame() {
  let width = 800;
  let height = 600;
  let fish = [];
  let pads = [];
  let ripples = [];
  let lastRippleMove = 0;

  function makePads() {
    pads = [
      { bx: 0.14, by: 0.22, r: 54, notch: 0.7, phase: 0.2 },
      { bx: 0.86, by: 0.74, r: 62, notch: 3.4, phase: 1.8 },
      { bx: 0.82, by: 0.2, r: 46, notch: 2.3, phase: 3.1 },
      { bx: 0.18, by: 0.8, r: 50, notch: 5.1, phase: 4.5 },
    ];
  }

  function makeFish(i, total) {
    const isGold = i % 2 === 0;
    const x = width * (0.2 + ((i + 0.5) / total) * 0.6);
    const y = rand(height * 0.25, height * 0.75);
    const angle = rand(0, Math.PI * 2);
    const spine = Array.from({ length: 9 }, (_, s) => ({
      x: x - Math.cos(angle) * s * 8,
      y: y - Math.sin(angle) * s * 8,
    }));
    return {
      x,
      y,
      angle,
      targetAngle: angle,
      speed: rand(75, 110),
      baseSpeed: rand(75, 115),
      dartTimer: 0,
      pauseTimer: rand(2.5, 5.5),
      turnTimer: rand(1.0, 2.8),
      phase: rand(0, Math.PI * 2),
      scale: rand(0.92, 1.18),
      spine,
      body: isGold ? '#FFE14D' : '#7CE4FF',
      spot: isGold ? '#FFFFFF' : '#FFE97A',
      fin: isGold ? 'rgba(255, 248, 194, 0.78)' : 'rgba(218, 249, 255, 0.78)',
      hitCooldown: 0,
    };
  }

  function addRipple(x, y, maxR = 95, color = 'rgba(124, 228, 255, 0.55)', lineWidth = 2.4) {
    ripples.push({ x, y, r: 8, maxR, alpha: 0.85, color, lineWidth });
    if (ripples.length > 26) ripples.shift();
  }

  function init(ctx, state) {
    width = ctx.width;
    height = ctx.height;
    ripples = [];
    makePads();
    const count = state.players === 2 ? 5 : 3;
    fish = Array.from({ length: count }, (_, i) => makeFish(i, count));
  }

  function resize(w, h) {
    width = w;
    height = h;
  }

  function syncCount(players) {
    const wanted = players === 2 ? 5 : 3;
    if (fish.length === wanted) return;
    while (fish.length < wanted) {
      fish.push(makeFish(fish.length, wanted));
    }
    if (fish.length > wanted) fish.length = wanted;
  }

  function update(dt, state) {
    syncCount(state.players);
    const mult = state.speedFactor;

    for (const f of fish) {
      if (f.hitCooldown > 0) f.hitCooldown -= dt;
      f.turnTimer -= dt;
      if (f.dartTimer > 0) {
        f.dartTimer -= dt;
        f.speed += (f.baseSpeed * 3.1 - f.speed) * Math.min(1, dt * 8);
      } else {
        f.pauseTimer -= dt;
        const cruise = f.pauseTimer < 0.8 && f.pauseTimer > 0 ? f.baseSpeed * 0.45 : f.baseSpeed;
        f.speed += (cruise - f.speed) * Math.min(1, dt * 3);
        if (f.pauseTimer <= 0) f.pauseTimer = rand(3.5, 6.5);
      }

      if (f.turnTimer <= 0) {
        f.targetAngle += rand(-1.3, 1.3);
        f.turnTimer = rand(1.2, 2.8);
      }

      // Gently steer back inside pond margins
      const margin = 72;
      if (f.x < margin || f.x > width - margin || f.y < margin || f.y > height - margin) {
        f.targetAngle = Math.atan2(height * 0.5 - f.y, width * 0.5 - f.x) + rand(-0.4, 0.4);
      }

      if (state.idleBoost > 0 && Math.random() < dt * 0.6) {
        f.targetAngle = Math.atan2(height * 0.5 - f.y, width * 0.5 - f.x);
        addRipple(f.x, f.y, 70, 'rgba(255, 225, 77, 0.45)', 2);
      }

      f.angle += normalizeAngle(f.targetAngle - f.angle) * Math.min(1, dt * (f.dartTimer > 0 ? 5.5 : 2.2));
      const spd = f.speed * mult;
      f.phase += dt * (3.2 + spd * 0.045);

      f.x += Math.cos(f.angle) * spd * dt;
      f.y += Math.sin(f.angle) * spd * dt;

      // Update spine segments
      f.spine[0].x = f.x;
      f.spine[0].y = f.y;
      const segLen = 8.5 * f.scale;
      for (let i = 1; i < f.spine.length; i += 1) {
        const prev = f.spine[i - 1];
        const curr = f.spine[i];
        const dx = curr.x - prev.x;
        const dy = curr.y - prev.y;
        const d = Math.hypot(dx, dy) || 0.001;
        const sway = Math.sin(f.phase - i * 0.55) * (0.45 + i * 0.24);
        const nx = -dy / d;
        const ny = dx / d;
        curr.x = prev.x + (dx / d) * segLen + nx * sway * 0.42;
        curr.y = prev.y + (dy / d) * segLen + ny * sway * 0.42;
      }
    }

    for (let i = ripples.length - 1; i >= 0; i -= 1) {
      const rp = ripples[i];
      rp.r += dt * (rp.maxR > 110 ? 155 : 95);
      rp.alpha = Math.max(0, 1 - rp.r / rp.maxR);
      if (rp.r >= rp.maxR) ripples.splice(i, 1);
    }
  }

  function interact(x, y, px, py, state, isTap) {
    if (isTap) {
      addRipple(x, y, 120, 'rgba(124, 228, 255, 0.68)', 2.8);
    } else if (state.time - lastRippleMove > 0.12) {
      lastRippleMove = state.time;
      addRipple(x, y, 72, 'rgba(124, 228, 255, 0.4)', 1.8);
    }

    const hitScale = state.hitScale || 1.4;
    let caught = false;
    for (const f of fish) {
      let d = state.distToSegment(f.x, f.y, px, py, x, y);
      for (let s = 2; s < f.spine.length; s += 2) {
        d = Math.min(d, state.distToSegment(f.spine[s].x, f.spine[s].y, px, py, x, y));
      }
      if (d <= 52 * f.scale * hitScale && f.hitCooldown <= 0) {
        f.hitCooldown = 0.55;
        f.dartTimer = 1.05;
        f.targetAngle = Math.atan2(f.y - y, f.x - x) + rand(-0.4, 0.4);
        f.angle = f.targetAngle;
        addRipple(f.x, f.y, 160, 'rgba(255, 225, 77, 0.85)', 3.6);
        addRipple(f.x, f.y, 118, 'rgba(255, 255, 255, 0.65)', 2.2);
        state.registerCatch(f.x, f.y, f.body, '#5CE1FF');
        state.audio.playWaterPlop(true);
        caught = true;
      } else if (d <= 145 * hitScale && f.dartTimer <= 0.1) {
        f.dartTimer = 0.55;
        f.targetAngle = Math.atan2(f.y - y, f.x - x) + rand(-0.6, 0.6);
      }
    }

    if (isTap && !caught) {
      state.audio.playWaterPlop(false);
    }
    return caught;
  }

  function onMissTap(x, y) {
    // Distant koi swim curiously toward the water ripple!
    for (const f of fish) {
      const d = Math.hypot(f.x - x, f.y - y);
      if (d > 160 && f.dartTimer <= 0) {
        f.targetAngle = Math.atan2(y - f.y, x - f.x) + rand(-0.35, 0.35);
      }
    }
    return true; // Water plop already played
  }

  function draw(ctx, w, h, state) {
    // Deep midnight-teal pond water
    const bg = ctx.createRadialGradient(w * 0.5, h * 0.5, 40, w * 0.5, h * 0.5, Math.max(w, h) * 0.78);
    bg.addColorStop(0, '#0C2D3F');
    bg.addColorStop(1, '#05131D');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle moving caustic light bands
    ctx.save();
    ctx.globalAlpha = 0.06;
    ctx.fillStyle = '#7CE4FF';
    for (let i = 0; i < 4; i += 1) {
      const cx = w * (0.2 + 0.22 * i) + Math.sin(state.time * 0.35 + i * 2) * 55;
      const cy = h * (0.35 + 0.14 * (i % 2)) + Math.cos(state.time * 0.28 + i) * 45;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 180, 68, state.time * 0.06 + i, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Koi fish
    for (const f of fish) {
      const head = f.spine[0];
      const neck = f.spine[1];
      const hAng = Math.atan2(head.y - neck.y, head.x - neck.x);

      // Soft shadow beneath koi
      ctx.save();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
      for (let i = 0; i < f.spine.length; i += 1) {
        const p = f.spine[i];
        const r = Math.max(3, (1 - i / 10) * 14 * f.scale);
        ctx.beginPath();
        ctx.arc(p.x + 8, p.y + 12, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Pectoral fins
      ctx.save();
      ctx.translate(neck.x, neck.y);
      ctx.rotate(hAng);
      ctx.fillStyle = f.fin;
      const finFlap = Math.sin(f.phase * 1.1) * 0.2;
      ctx.save();
      ctx.rotate(-0.65 + finFlap);
      ctx.beginPath();
      ctx.ellipse(-4, -15 * f.scale, 13 * f.scale, 6.5 * f.scale, -0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.save();
      ctx.rotate(0.65 - finFlap);
      ctx.beginPath();
      ctx.ellipse(-4, 15 * f.scale, 13 * f.scale, 6.5 * f.scale, 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.restore();

      // Tail fin (flowing fan)
      const tailEnd = f.spine[f.spine.length - 1];
      const tailPrev = f.spine[f.spine.length - 2];
      const tAng = Math.atan2(tailEnd.y - tailPrev.y, tailEnd.x - tailPrev.x);
      ctx.save();
      ctx.translate(tailEnd.x, tailEnd.y);
      ctx.rotate(tAng);
      ctx.fillStyle = f.fin;
      const swish = Math.sin(f.phase - 3.6) * 5;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(18 * f.scale, -14 * f.scale + swish, 28 * f.scale, -10 * f.scale + swish);
      ctx.quadraticCurveTo(16 * f.scale, swish * 0.6, 28 * f.scale, 10 * f.scale + swish);
      ctx.quadraticCurveTo(18 * f.scale, 14 * f.scale + swish, 0, 0);
      ctx.fill();
      ctx.restore();

      // Body segments
      for (let i = f.spine.length - 1; i >= 0; i -= 1) {
        const p = f.spine[i];
        const t = i / (f.spine.length - 1);
        const r = Math.max(3.5, Math.sin((1 - t * 0.85) * Math.PI * 0.65) * 15 * f.scale);
        ctx.fillStyle = f.body;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.fill();
        if (i === 2 || i === 4) {
          ctx.fillStyle = f.spot;
          ctx.beginPath();
          ctx.arc(p.x, p.y, r * 0.56, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Eyes
      ctx.save();
      ctx.translate(head.x, head.y);
      ctx.rotate(hAng);
      ctx.fillStyle = '#05131D';
      ctx.beginPath();
      ctx.arc(5 * f.scale, -7.2 * f.scale, 2.4 * f.scale, 0, Math.PI * 2);
      ctx.arc(5 * f.scale, 7.2 * f.scale, 2.4 * f.scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Translucent swaying lily pads on top
    for (const p of pads) {
      const px = p.bx * w + Math.sin(state.time * 0.5 + p.phase) * 7;
      const py = p.by * h + Math.cos(state.time * 0.4 + p.phase) * 5;
      const rot = p.notch + Math.sin(state.time * 0.25 + p.phase) * 0.08;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(rot);
      ctx.fillStyle = 'rgba(22, 62, 68, 0.72)';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, p.r, 0.22, Math.PI * 2 - 0.22);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(124, 228, 255, 0.16)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      // Subtle veins
      ctx.strokeStyle = 'rgba(124, 228, 255, 0.09)';
      for (let v = 0; v < 5; v += 1) {
        const a = 0.7 + v * 1.0;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * p.r * 0.82, Math.sin(a) * p.r * 0.82);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Water ripples
    for (const rp of ripples) {
      ctx.save();
      ctx.globalAlpha = rp.alpha;
      ctx.strokeStyle = rp.color;
      ctx.lineWidth = rp.lineWidth;
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  return {
    id: 'koi',
    init,
    resize,
    update,
    draw,
    onPointerDown(x, y, state) {
      return interact(x, y, x, y, state, true);
    },
    onPointerMove(x, y, px, py, state) {
      return interact(x, y, px, py, state, false);
    },
    onMissTap,
  };
}
