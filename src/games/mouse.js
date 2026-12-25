/**
 * Mouse Scurry — Active Hunt
 * Articulated lemon-cream & cyan mice with stalk/freeze/dart/hide AI,
 * whip tails, edge burrows, squeak rewards, and startled near-miss flees.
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

export function createMouseGame() {
  let width = 800;
  let height = 600;
  let burrows = [];
  let mice = [];

  function buildBurrows() {
    burrows = [
      { x: width * 0.08, y: height * 0.84, r: 44 },
      { x: width * 0.92, y: height * 0.16, r: 44 },
      { x: width * 0.12, y: height * 0.18, r: 40 },
      { x: width * 0.88, y: height * 0.82, r: 42 },
    ];
  }

  function makeMouse(zoneIndex, total) {
    const startBurrow = burrows[zoneIndex % burrows.length];
    const isAlt = zoneIndex === 1;
    const x = startBurrow ? startBurrow.x : width * (total === 2 ? (zoneIndex === 0 ? 0.3 : 0.7) : 0.5);
    const y = startBurrow ? startBurrow.y : height * 0.5;
    const tail = Array.from({ length: 10 }, () => ({ x, y }));
    return {
      id: zoneIndex,
      x,
      y,
      angle: Math.atan2(height * 0.5 - y, width * 0.5 - x),
      targetAngle: 0,
      speed: 0,
      radius: 30,
      state: 'peek', // peek | freeze | cruise | dart | hide | caught
      timer: rand(0.5, 1.2),
      targetBurrow: null,
      tail,
      legPhase: rand(0, Math.PI * 2),
      twitch: 0,
      caughtAlpha: 1,
      bodyColor: isAlt ? '#E9FBFF' : '#FFF2A6',
      earColor: isAlt ? '#FFE44D' : '#2EB8FF',
      earInner: isAlt ? '#FFF6B8' : '#B6ECFF',
      noseColor: isAlt ? '#FFE44D' : '#5CE1FF',
      zoneBiasX: total === 2 ? (zoneIndex === 0 ? 0.28 : 0.72) : 0.5,
      fleeCooldown: 0,
    };
  }

  function pickWaypoint(m) {
    const margin = 64;
    const spread = Math.min(width * 0.42, 340);
    const cx = width * m.zoneBiasX;
    const x = clamp(rand(cx - spread, cx + spread), margin, width - margin);
    const y = clamp(rand(margin, height - margin), margin, height - margin);
    return { x, y };
  }

  function transitionState(m, next, state) {
    m.state = next;
    if (next === 'peek') {
      const b = burrows[Math.floor(Math.random() * burrows.length)];
      m.x = b.x;
      m.y = b.y;
      m.angle = Math.atan2(height * 0.5 - b.y + rand(-120, 120), width * 0.5 - b.x + rand(-120, 120));
      m.tail.forEach((p) => {
        p.x = m.x;
        p.y = m.y;
      });
      m.caughtAlpha = 1;
      m.speed = 46;
      m.timer = rand(0.55, 1.0);
      if (state && state.audio) state.audio.playRustle(true);
    } else if (next === 'freeze') {
      m.speed = 0;
      m.timer = rand(0.45, 1.35);
    } else if (next === 'cruise') {
      const wp = pickWaypoint(m);
      m.targetAngle = Math.atan2(wp.y - m.y, wp.x - m.x);
      m.speed = rand(125, 195);
      m.timer = rand(0.9, 1.8);
    } else if (next === 'dart') {
      const wp = pickWaypoint(m);
      m.targetAngle = Math.atan2(wp.y - m.y, wp.x - m.x);
      m.speed = rand(290, 410);
      m.timer = rand(0.4, 0.78);
      if (state && state.audio) state.audio.playRustle(true);
    } else if (next === 'hide') {
      m.targetBurrow = burrows[Math.floor(Math.random() * burrows.length)];
      m.speed = rand(260, 350);
      m.timer = 2.6;
    } else if (next === 'caught') {
      m.speed = 0;
      m.timer = 0.65;
    }
  }

  function init(ctx, state) {
    width = ctx.width;
    height = ctx.height;
    buildBurrows();
    const count = state.players === 2 ? 2 : 1;
    mice = Array.from({ length: count }, (_, i) => {
      const m = makeMouse(i, count);
      m.x = width * (count === 2 ? (i === 0 ? 0.3 : 0.7) : 0.5);
      m.y = height * (count === 2 ? (i === 0 ? 0.42 : 0.58) : 0.5);
      m.tail.forEach((p) => {
        p.x = m.x;
        p.y = m.y;
      });
      transitionState(m, i === 0 ? 'cruise' : 'freeze', null);
      return m;
    });
  }

  function resize(w, h) {
    width = w;
    height = h;
    buildBurrows();
    for (const m of mice) {
      m.x = clamp(m.x, 40, Math.max(40, width - 40));
      m.y = clamp(m.y, 40, Math.max(40, height - 40));
    }
  }

  function syncPlayerCount(players) {
    const wanted = players === 2 ? 2 : 1;
    if (mice.length === wanted) return;
    if (wanted > mice.length) {
      const extra = makeMouse(1, 2);
      mice[0].zoneBiasX = 0.28;
      transitionState(extra, 'peek', null);
      mice.push(extra);
    } else {
      mice = [mice[0]];
      mice[0].zoneBiasX = 0.5;
    }
  }

  function update(dt, state) {
    syncPlayerCount(state.players);
    const mult = state.speedFactor;

    for (const m of mice) {
      m.timer -= dt;
      if (m.fleeCooldown > 0) m.fleeCooldown -= dt;

      if (m.state === 'caught') {
        m.caughtAlpha = Math.max(0, m.timer / 0.65);
        m.twitch = Math.sin(state.time * 42) * 0.2;
        if (m.timer <= 0) transitionState(m, 'peek', state);
        continue;
      }

      if (m.state === 'freeze') {
        m.twitch = Math.sin(state.time * 28 + m.id) * 0.06;
        if (m.timer <= 0) {
          transitionState(m, Math.random() < 0.55 ? 'dart' : 'cruise', state);
        }
      } else if (m.state === 'peek') {
        m.twitch = 0;
        m.x += Math.cos(m.angle) * m.speed * mult * dt;
        m.y += Math.sin(m.angle) * m.speed * mult * dt;
        m.legPhase += dt * 10 * mult;
        if (m.timer <= 0) transitionState(m, 'freeze', state);
      } else if (m.state === 'cruise' || m.state === 'dart') {
        m.twitch = 0;
        // Organic sinusoidal wiggle
        const turn = normalizeAngle(m.targetAngle - m.angle);
        m.angle += turn * Math.min(1, dt * (m.state === 'dart' ? 6.5 : 4.2));
        const wobble = Math.sin(state.time * (m.state === 'dart' ? 14 : 8) + m.id) * 0.06;
        const moveAng = m.angle + wobble;
        m.x += Math.cos(moveAng) * m.speed * mult * dt;
        m.y += Math.sin(moveAng) * m.speed * mult * dt;
        m.legPhase += dt * (m.state === 'dart' ? 28 : 16) * mult;

        // Soft bounce off edges
        const pad = 42;
        if (m.x < pad) {
          m.x = pad;
          m.targetAngle = rand(-Math.PI * 0.35, Math.PI * 0.35);
          m.angle = m.targetAngle;
        } else if (m.x > width - pad) {
          m.x = width - pad;
          m.targetAngle = Math.PI + rand(-Math.PI * 0.35, Math.PI * 0.35);
          m.angle = m.targetAngle;
        }
        if (m.y < pad) {
          m.y = pad;
          m.targetAngle = Math.PI * 0.5 + rand(-0.6, 0.6);
          m.angle = m.targetAngle;
        } else if (m.y > height - pad) {
          m.y = height - pad;
          m.targetAngle = -Math.PI * 0.5 + rand(-0.6, 0.6);
          m.angle = m.targetAngle;
        }

        if (m.timer <= 0) {
          const r = Math.random();
          if (r < 0.38) transitionState(m, 'freeze', state);
          else if (r < 0.68) transitionState(m, 'dart', state);
          else if (r < 0.85) transitionState(m, 'cruise', state);
          else transitionState(m, 'hide', state);
        }
      } else if (m.state === 'hide') {
        const b = m.targetBurrow || burrows[0];
        const dx = b.x - m.x;
        const dy = b.y - m.y;
        const dist = Math.hypot(dx, dy);
        m.targetAngle = Math.atan2(dy, dx);
        m.angle += normalizeAngle(m.targetAngle - m.angle) * Math.min(1, dt * 8);
        m.x += Math.cos(m.angle) * m.speed * mult * dt;
        m.y += Math.sin(m.angle) * m.speed * mult * dt;
        m.legPhase += dt * 26 * mult;
        if (dist < 22 || m.timer <= 0) {
          transitionState(m, 'peek', state);
        }
      }

      // Idle attention nudge
      if (state.idleBoost > 0 && m.state === 'freeze') {
        m.targetAngle = Math.atan2(height * 0.5 - m.y, width * 0.5 - m.x);
        transitionState(m, 'dart', state);
      }

      // Follow-chain whip tail
      let prevX = m.x - Math.cos(m.angle) * 20;
      let prevY = m.y - Math.sin(m.angle) * 20;
      const segLen = 5.4;
      for (let i = 0; i < m.tail.length; i += 1) {
        const seg = m.tail[i];
        const dx = seg.x - prevX;
        const dy = seg.y - prevY;
        const d = Math.hypot(dx, dy) || 0.001;
        const sway = Math.sin(state.time * (m.state === 'freeze' ? 9 : 16) - i * 0.7) * (m.state === 'freeze' ? 0.5 : 0.9);
        const nx = -dy / d;
        const ny = dx / d;
        seg.x = prevX + (dx / d) * segLen + nx * sway * 0.4;
        seg.y = prevY + (dy / d) * segLen + ny * sway * 0.4;
        prevX = seg.x;
        prevY = seg.y;
      }
    }
  }

  function handleHitCheck(x, y, px, py, state) {
    let hit = false;
    const hitScale = state.hitScale || 1.4;
    for (const m of mice) {
      if (m.state === 'caught') continue;
      const hitRadius = m.radius * 1.85 * hitScale;
      let d = state.distToSegment(m.x, m.y, px, py, x, y);
      // Also allow catching the wiggly tail!
      for (let t = 0; t < m.tail.length; t += 2) {
        d = Math.min(d, state.distToSegment(m.tail[t].x, m.tail[t].y, px, py, x, y));
      }
      if (d <= hitRadius) {
        transitionState(m, 'caught', state);
        state.registerCatch(m.x, m.y, m.bodyColor, '#2EB8FF');
        state.audio.playSqueak(false);
        hit = true;
      } else if (d <= hitRadius * 2.4 && m.fleeCooldown <= 0) {
        // Near-miss startled dart away!
        m.fleeCooldown = 0.55;
        m.targetAngle = Math.atan2(m.y - y, m.x - x) + rand(-0.45, 0.45);
        m.angle = m.targetAngle;
        m.state = 'dart';
        m.speed = 390;
        m.timer = 0.58;
        state.audio.playRustle(false);
      }
    }
    return hit;
  }

  function onMissTap(x, y, state) {
    // Even if a paw taps far away, the mouse perks up and darts playfully past!
    for (const m of mice) {
      if (m.state === 'caught') continue;
      m.targetAngle = Math.atan2(y - m.y, x - m.x) + rand(-0.65, 0.65);
      m.state = 'dart';
      m.speed = 320;
      m.timer = 0.65;
    }
    state.audio.playRustle(false);
    return true;
  }

  function draw(ctx, w, h, state) {
    // Rich dark matte slate hardwood backdrop
    const bg = ctx.createRadialGradient(w * 0.5, h * 0.5, 40, w * 0.5, h * 0.5, Math.max(w, h) * 0.75);
    bg.addColorStop(0, '#1B1F27');
    bg.addColorStop(1, '#0F1217');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle matte plank texture lines
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.024)';
    ctx.lineWidth = 1;
    const step = 68;
    for (let y = step; y < h; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // Draw burrow holes
    for (const b of burrows) {
      const grad = ctx.createRadialGradient(b.x, b.y, 6, b.x, b.y, b.r * 1.15);
      grad.addColorStop(0, '#030406');
      grad.addColorStop(0.75, '#07090D');
      grad.addColorStop(1, 'rgba(7, 9, 13, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r * 1.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 242, 166, 0.09)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r * 0.85, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Draw mice
    for (const m of mice) {
      ctx.save();
      ctx.globalAlpha = m.caughtAlpha;

      // Tail
      ctx.beginPath();
      ctx.moveTo(m.x - Math.cos(m.angle) * 18, m.y - Math.sin(m.angle) * 18);
      for (let i = 0; i < m.tail.length; i += 1) {
        ctx.lineTo(m.tail[i].x, m.tail[i].y);
      }
      ctx.strokeStyle = '#9EE7FF';
      ctx.lineWidth = 4.2;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke();

      ctx.translate(m.x, m.y);
      ctx.rotate(m.angle + m.twitch);

      // Soft contact shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.beginPath();
      ctx.ellipse(-2, 4, 29, 17, 0, 0, Math.PI * 2);
      ctx.fill();

      // Scampering feet
      const legStride = Math.sin(m.legPhase) * 6;
      ctx.fillStyle = m.noseColor;
      ctx.beginPath();
      ctx.ellipse(9 + legStride, -14, 5, 3, 0.3, 0, Math.PI * 2);
      ctx.ellipse(9 - legStride, 14, 5, 3, -0.3, 0, Math.PI * 2);
      ctx.ellipse(-12 - legStride, -14, 6, 3.5, -0.2, 0, Math.PI * 2);
      ctx.ellipse(-12 + legStride, 14, 6, 3.5, 0.2, 0, Math.PI * 2);
      ctx.fill();

      // Body
      ctx.fillStyle = m.bodyColor;
      ctx.beginPath();
      ctx.ellipse(0, 0, 28, 16.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Subtle dorsal sheen
      ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.beginPath();
      ctx.ellipse(-3, -4, 16, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Whiskers
      const wTwitch = Math.sin(state.time * 24 + m.id) * 1.5;
      ctx.strokeStyle = 'rgba(232, 249, 255, 0.85)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(24, -3);
      ctx.lineTo(42, -13 + wTwitch);
      ctx.moveTo(25, 0);
      ctx.lineTo(44, wTwitch * 0.5);
      ctx.moveTo(24, 3);
      ctx.lineTo(42, 13 - wTwitch);
      ctx.stroke();

      // Rounded ears
      ctx.fillStyle = m.earColor;
      ctx.beginPath();
      ctx.arc(10, -13, 8.5, 0, Math.PI * 2);
      ctx.arc(10, 13, 8.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = m.earInner;
      ctx.beginPath();
      ctx.arc(11, -13, 4.5, 0, Math.PI * 2);
      ctx.arc(11, 13, 4.5, 0, Math.PI * 2);
      ctx.fill();

      // Bright dark eyes
      ctx.fillStyle = '#0B1017';
      ctx.beginPath();
      ctx.arc(18, -6.5, 2.8, 0, Math.PI * 2);
      ctx.arc(18, 6.5, 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(19, -7.2, 1, 0, Math.PI * 2);
      ctx.arc(19, 5.8, 1, 0, Math.PI * 2);
      ctx.fill();

      // Nose
      ctx.fillStyle = m.noseColor;
      ctx.beginPath();
      ctx.ellipse(27.5, 0, 4.2, 3.3, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  }

  return {
    id: 'mouse',
    init,
    resize,
    update,
    draw,
    onPointerDown(x, y, state) {
      return handleHitCheck(x, y, x, y, state);
    },
    onPointerMove(x, y, px, py, state) {
      return handleHitCheck(x, y, px, py, state);
    },
    onMissTap,
  };
}
