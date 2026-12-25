/**
 * Butterfly Meadow — Calm Sensory
 * Luminous blue-morpho and lemon-yellow butterflies with smooth wing-flap kinematics,
 * figure-8 glides, gentle landings, and floating dusk pollen.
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

export function createButterflyGame() {
  let width = 800;
  let height = 600;
  let butterflies = [];
  let pollen = [];

  function makePollen() {
    pollen = Array.from({ length: 24 }, () => ({
      x: rand(0, width),
      y: rand(0, height),
      r: rand(1.6, 3.8),
      vx: rand(-12, 12),
      vy: rand(-16, -4),
      alpha: rand(0.18, 0.5),
      color: Math.random() < 0.5 ? '#FFEE63' : '#47C6FF',
    }));
  }

  function makeButterfly(i, total) {
    const isBlue = i % 2 === 0;
    return {
      x: width * (0.2 + ((i + 0.5) / total) * 0.6),
      y: rand(height * 0.22, height * 0.78),
      angle: rand(0, Math.PI * 2),
      targetAngle: rand(0, Math.PI * 2),
      speed: rand(75, 115),
      wingPhase: rand(0, Math.PI * 2),
      state: 'glide', // glide | rest | flutterAway
      timer: rand(1.8, 3.5),
      scale: rand(0.95, 1.18),
      primary: isBlue ? '#47C6FF' : '#FFEE63',
      secondary: isBlue ? '#B2ECFF' : '#FFF8BC',
      respawnTimer: 0,
    };
  }

  function init(ctx, state) {
    width = ctx.width;
    height = ctx.height;
    makePollen();
    const count = state.players === 2 ? 4 : 2;
    butterflies = Array.from({ length: count }, (_, i) => makeButterfly(i, count));
  }

  function resize(w, h) {
    width = w;
    height = h;
    makePollen();
  }

  function syncCount(players) {
    const wanted = players === 2 ? 4 : 2;
    if (butterflies.length === wanted) return;
    while (butterflies.length < wanted) butterflies.push(makeButterfly(butterflies.length, wanted));
    if (butterflies.length > wanted) butterflies.length = wanted;
  }

  function update(dt, state) {
    syncCount(state.players);
    const mult = state.speedFactor;

    for (const p of pollen) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.y < -10) {
        p.y = height + 10;
        p.x = rand(0, width);
      }
      if (p.x < -10) p.x = width + 10;
      if (p.x > width + 10) p.x = -10;
    }

    for (const b of butterflies) {
      if (b.respawnTimer > 0) {
        b.respawnTimer -= dt;
        if (b.respawnTimer <= 0) {
          b.x = Math.random() < 0.5 ? -30 : width + 30;
          b.y = rand(height * 0.2, height * 0.8);
          b.targetAngle = Math.atan2(height * 0.5 - b.y, width * 0.5 - b.x);
          b.angle = b.targetAngle;
          b.state = 'glide';
          b.timer = rand(2.0, 3.8);
        }
        continue;
      }

      b.timer -= dt;
      if (b.state === 'rest') {
        b.wingPhase += dt * 3.0; // gentle slow wing breathing
        if (b.timer <= 0 || state.idleBoost > 0) {
          b.state = 'glide';
          b.targetAngle = rand(0, Math.PI * 2);
          b.timer = rand(2.0, 3.8);
        }
      } else {
        const isFast = b.state === 'flutterAway';
        const spd = (isFast ? 210 : b.speed) * mult;
        b.wingPhase += dt * (isFast ? 20 : 12.5);
        b.targetAngle += Math.sin(state.time * 1.4 + b.scale * 10) * dt * 1.25;

        const pad = 68;
        if (b.x < pad || b.x > width - pad || b.y < pad || b.y > height - pad) {
          b.targetAngle = Math.atan2(height * 0.5 - b.y, width * 0.5 - b.x);
        }

        b.angle += normalizeAngle(b.targetAngle - b.angle) * Math.min(1, dt * (isFast ? 5.5 : 2.8));
        b.x += Math.cos(b.angle) * spd * dt;
        b.y += Math.sin(b.angle) * spd * dt;

        if (b.timer <= 0) {
          if (!isFast && Math.random() < 0.4) {
            b.state = 'rest';
            b.timer = rand(1.1, 2.2);
          } else {
            b.state = 'glide';
            b.targetAngle += rand(-1.4, 1.4);
            b.timer = rand(1.8, 3.2);
          }
        }
      }
    }
  }

  function handleHit(x, y, px, py, state) {
    let caught = false;
    const hitScale = state.hitScale || 1.4;
    for (const b of butterflies) {
      if (b.respawnTimer > 0) continue;
      const d = state.distToSegment(b.x, b.y, px, py, x, y);
      if (d <= 56 * b.scale * hitScale) {
        b.respawnTimer = 0.7;
        state.registerCatch(b.x, b.y, b.primary, b.secondary);
        state.audio.playChirp(false);
        caught = true;
      } else if (d <= 155 * hitScale && b.state !== 'flutterAway') {
        b.state = 'flutterAway';
        b.targetAngle = Math.atan2(b.y - y, b.x - x);
        b.timer = 0.85;
      }
    }
    return caught;
  }

  function onMissTap(x, y) {
    // Gently flutter the nearest butterfly down toward the nose/paw tap!
    for (const b of butterflies) {
      if (b.respawnTimer > 0) continue;
      b.state = 'glide';
      b.targetAngle = Math.atan2(y - b.y, x - b.x) + rand(-0.4, 0.4);
      b.timer = 1.6;
    }
    return false;
  }

  function draw(ctx, w, h) {
    const bg = ctx.createRadialGradient(w * 0.5, h * 0.45, 40, w * 0.5, h * 0.5, Math.max(w, h) * 0.78);
    bg.addColorStop(0, '#132440');
    bg.addColorStop(1, '#08101E');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Floating dusk pollen
    for (const p of pollen) {
      ctx.save();
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    for (const b of butterflies) {
      if (b.respawnTimer > 0) continue;
      const flap = b.state === 'rest'
        ? 0.55 + Math.sin(b.wingPhase) * 0.35
        : 0.22 + Math.abs(Math.sin(b.wingPhase)) * 0.78;

      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.angle + Math.PI * 0.5);
      ctx.scale(b.scale, b.scale);

      // Soft shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
      ctx.beginPath();
      ctx.ellipse(0, 12, 22 * flap, 14, 0, 0, Math.PI * 2);
      ctx.fill();

      // Left & right wings scaled horizontally by flap
      ctx.save();
      ctx.scale(flap, 1);

      // Upper wings
      ctx.fillStyle = b.primary;
      ctx.beginPath();
      ctx.ellipse(-18, -8, 22, 14.5, -0.4, 0, Math.PI * 2);
      ctx.ellipse(18, -8, 22, 14.5, 0.4, 0, Math.PI * 2);
      ctx.fill();

      // Lower wings
      ctx.fillStyle = b.secondary;
      ctx.beginPath();
      ctx.ellipse(-13, 12, 14, 10.5, 0.35, 0, Math.PI * 2);
      ctx.ellipse(13, 12, 14, 10.5, -0.35, 0, Math.PI * 2);
      ctx.fill();

      // Wing contrast spots
      ctx.fillStyle = '#08101E';
      ctx.beginPath();
      ctx.arc(-20, -10, 4.2, 0, Math.PI * 2);
      ctx.arc(20, -10, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(-26, -6, 2.2, 0, Math.PI * 2);
      ctx.arc(26, -6, 2.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();

      // Body & antennae
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.ellipse(0, 2, 3.6, 15, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-1, -12); ctx.quadraticCurveTo(-7, -22, -10, -25);
      ctx.moveTo(1, -12); ctx.quadraticCurveTo(7, -22, 10, -25);
      ctx.stroke();

      ctx.restore();
    }
  }

  return {
    id: 'butterfly',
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
