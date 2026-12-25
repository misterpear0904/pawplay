/**
 * Cricket Swarm — Active Hunt
 * Chartreuse & cobalt beetles/crickets with 6 scuttling legs, waving antennae,
 * stop-start erratic skittering, and rustling translucent leaves.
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

export function createBugsGame() {
  let width = 800;
  let height = 600;
  let bugs = [];
  let leaves = [];

  function makeLeaves() {
    leaves = [
      { bx: 0.16, by: 0.24, r: 58, rot: -0.5, wiggle: 0 },
      { bx: 0.84, by: 0.22, r: 54, rot: 2.4, wiggle: 0 },
      { bx: 0.18, by: 0.78, r: 56, rot: 0.9, wiggle: 0 },
      { bx: 0.82, by: 0.76, r: 60, rot: -2.1, wiggle: 0 },
    ];
  }

  function makeBug(i) {
    const isLime = i % 2 === 0;
    return {
      x: rand(60, Math.max(100, width - 60)),
      y: rand(60, Math.max(100, height - 60)),
      angle: rand(0, Math.PI * 2),
      targetAngle: rand(0, Math.PI * 2),
      speed: 0,
      state: Math.random() < 0.5 ? 'run' : 'pause',
      timer: rand(0.3, 1.1),
      legPhase: rand(0, Math.PI * 2),
      scale: rand(0.95, 1.2),
      color: isLime ? '#D4FF3D' : '#38B6FF',
      headColor: isLime ? '#F4FFA6' : '#AEE6FF',
      respawnTimer: 0,
    };
  }

  function init(ctx, state) {
    width = ctx.width;
    height = ctx.height;
    makeLeaves();
    const count = state.players === 2 ? 5 : 3;
    bugs = Array.from({ length: count }, (_, i) => makeBug(i));
  }

  function resize(w, h) {
    width = w;
    height = h;
  }

  function syncCount(players) {
    const wanted = players === 2 ? 5 : 3;
    if (bugs.length === wanted) return;
    while (bugs.length < wanted) bugs.push(makeBug(bugs.length));
    if (bugs.length > wanted) bugs.length = wanted;
  }

  function update(dt, state) {
    syncCount(state.players);
    const mult = state.speedFactor;

    for (const lf of leaves) {
      if (lf.wiggle > 0) lf.wiggle = Math.max(0, lf.wiggle - dt * 2.5);
    }

    for (const b of bugs) {
      if (b.respawnTimer > 0) {
        b.respawnTimer -= dt;
        if (b.respawnTimer <= 0) {
          const lf = leaves[Math.floor(Math.random() * leaves.length)];
          b.x = lf.bx * width;
          b.y = lf.by * height;
          lf.wiggle = 1;
          b.angle = Math.atan2(height * 0.5 - b.y, width * 0.5 - b.x) + rand(-0.6, 0.6);
          b.targetAngle = b.angle;
          b.state = 'run';
          b.speed = rand(210, 310);
          b.timer = rand(0.4, 0.85);
          state.audio.playRustle(true);
        }
        continue;
      }

      b.timer -= dt;
      if (b.state === 'pause') {
        if (b.timer <= 0 || state.idleBoost > 0) {
          b.state = 'run';
          b.targetAngle = b.angle + rand(-2.2, 2.2);
          b.speed = rand(200, 340);
          b.timer = rand(0.28, 0.68);
          if (Math.random() < 0.32) state.audio.playChirp(true);
        }
      } else {
        b.angle += normalizeAngle(b.targetAngle - b.angle) * Math.min(1, dt * 11);
        b.x += Math.cos(b.angle) * b.speed * mult * dt;
        b.y += Math.sin(b.angle) * b.speed * mult * dt;
        b.legPhase += dt * 36 * mult;

        // Slight skitter zigzag
        if (Math.random() < dt * 3.5) {
          b.targetAngle += rand(-0.85, 0.85);
        }

        // Edge bounce
        const pad = 42;
        if (b.x < pad || b.x > width - pad || b.y < pad || b.y > height - pad) {
          b.x = clamp(b.x, pad, width - pad);
          b.y = clamp(b.y, pad, height - pad);
          b.targetAngle = Math.atan2(height * 0.5 - b.y, width * 0.5 - b.x) + rand(-0.5, 0.5);
        }

        if (b.timer <= 0) {
          b.state = 'pause';
          b.speed = 0;
          b.timer = rand(0.25, 0.9);
        }
      }
    }
  }

  function handleHit(x, y, px, py, state) {
    let anyHit = false;
    const hitScale = state.hitScale || 1.4;
    for (const b of bugs) {
      if (b.respawnTimer > 0) continue;
      const d = state.distToSegment(b.x, b.y, px, py, x, y);
      if (d <= 52 * b.scale * hitScale) {
        b.respawnTimer = 0.75;
        state.registerCatch(b.x, b.y, b.color, b.headColor);
        state.audio.playChirp(false);
        anyHit = true;
      } else if (d <= 155 * hitScale) {
        // Scatter away from paw!
        b.state = 'run';
        b.targetAngle = Math.atan2(b.y - y, b.x - x) + rand(-0.4, 0.4);
        b.angle = b.targetAngle;
        b.speed = 390;
        b.timer = 0.55;
      }
    }
    return anyHit;
  }

  function onMissTap(x, y, state) {
    // Rustle leaves and wake up any paused beetles!
    for (const lf of leaves) {
      lf.wiggle = 0.9;
    }
    for (const b of bugs) {
      if (b.respawnTimer > 0) continue;
      b.state = 'run';
      b.targetAngle = Math.atan2(y - b.y, x - b.x) + rand(-0.9, 0.9);
      b.speed = 310;
      b.timer = 0.55;
    }
    state.audio.playRustle(false);
    return true;
  }

  function draw(ctx, w, h, state) {
    // Deep mossy night-earth background
    const bg = ctx.createRadialGradient(w * 0.5, h * 0.5, 40, w * 0.5, h * 0.5, Math.max(w, h) * 0.78);
    bg.addColorStop(0, '#13261C');
    bg.addColorStop(1, '#08110C');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Draw bugs
    for (const b of bugs) {
      if (b.respawnTimer > 0) continue;
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.angle);
      ctx.scale(b.scale, b.scale);

      // Shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
      ctx.beginPath();
      ctx.ellipse(-2, 4, 18, 12, 0, 0, Math.PI * 2);
      ctx.fill();

      // 6 animated scuttling legs
      const stride = Math.sin(b.legPhase) * 4.5;
      ctx.strokeStyle = b.color;
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(6, -7); ctx.lineTo(10 + stride, -20);
      ctx.moveTo(0, -8); ctx.lineTo(0 - stride, -22);
      ctx.moveTo(-7, -7); ctx.lineTo(-13 + stride, -20);
      ctx.moveTo(6, 7); ctx.lineTo(10 - stride, 20);
      ctx.moveTo(0, 8); ctx.lineTo(0 + stride, 22);
      ctx.moveTo(-7, 7); ctx.lineTo(-13 - stride, 20);
      ctx.stroke();

      // Antennae
      const ant = Math.sin(state.time * 18 + b.x) * 3;
      ctx.strokeStyle = b.headColor;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(18, -3); ctx.quadraticCurveTo(28, -10 + ant, 35, -14 + ant);
      ctx.moveTo(18, 3); ctx.quadraticCurveTo(28, 10 - ant, 35, 14 - ant);
      ctx.stroke();

      // Thorax & abdomen
      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.ellipse(-2, 0, 17, 10.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(8, 17, 12, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-16, 0);
      ctx.lineTo(6, 0);
      ctx.stroke();

      // Head
      ctx.fillStyle = b.headColor;
      ctx.beginPath();
      ctx.arc(14, 0, 6.8, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    // Rustling dark translucent leaves on corners
    for (const lf of leaves) {
      const lx = lf.bx * w;
      const ly = lf.by * h;
      const shake = lf.wiggle > 0 ? Math.sin(state.time * 42) * 0.14 * lf.wiggle : Math.sin(state.time * 0.7 + lf.rot) * 0.02;
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(lf.rot + shake);
      ctx.fillStyle = 'rgba(25, 52, 37, 0.84)';
      ctx.beginPath();
      ctx.moveTo(-lf.r, 0);
      ctx.quadraticCurveTo(0, -lf.r * 0.75, lf.r, 0);
      ctx.quadraticCurveTo(0, lf.r * 0.75, -lf.r, 0);
      ctx.fill();
      ctx.strokeStyle = 'rgba(212, 255, 61, 0.12)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-lf.r * 0.88, 0);
      ctx.lineTo(lf.r * 0.88, 0);
      ctx.stroke();
      ctx.restore();
    }
  }

  return {
    id: 'bugs',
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
