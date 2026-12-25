/**
 * Spider Drop — Vertical Dangling Bounce Toy
 * Luminous yellow-striped & electric-cyan spiders rappel from the top edge on
 * springy silk threads, bounce playfully like dangling wand toys, and zip back up
 * when caught! Tapping anywhere plucks the nearest silk thread and makes the spider bounce!
 */

function rand(min, max) {
  return min + Math.random() * (max - min);
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

export function createSpiderGame() {
  let width = 800;
  let height = 600;
  let spiders = [];

  function makeSpider(i, total) {
    const anchorX = width * ((i + 0.5) / total);
    const targetY = rand(height * 0.32, height * 0.72);
    const isYellow = i % 2 === 0;
    return {
      id: i,
      anchorX,
      targetAnchorX: anchorX,
      x: anchorX,
      y: -30,
      vy: 0,
      targetY,
      swingAngle: rand(-0.25, 0.25),
      swingVel: rand(-0.6, 0.6),
      threadTwang: 0,
      legPhase: rand(0, Math.PI * 2),
      state: 'drop', // drop | dangle | zipUp
      timer: rand(1.8, 3.6),
      scale: rand(0.95, 1.15),
      bodyColor: isYellow ? '#FFE44D' : '#47C6FF',
      stripeColor: isYellow ? '#2EB8FF' : '#FFE44D',
      eyeColor: '#FFFFFF',
      hitCooldown: 0,
    };
  }

  function init(ctx, state) {
    width = ctx.width;
    height = ctx.height;
    const count = state.players === 2 ? 3 : 2;
    spiders = Array.from({ length: count }, (_, i) => makeSpider(i, count));
  }

  function resize(w, h) {
    width = w;
    height = h;
    spiders.forEach((s, i) => {
      s.anchorX = clamp(s.anchorX, 60, Math.max(60, width - 60));
      s.targetAnchorX = clamp(s.targetAnchorX, 60, Math.max(60, width - 60));
      s.targetY = clamp(s.targetY, height * 0.22, height * 0.78);
    });
  }

  function syncCount(players) {
    const wanted = players === 2 ? 3 : 2;
    if (spiders.length === wanted) return;
    while (spiders.length < wanted) spiders.push(makeSpider(spiders.length, wanted));
    if (spiders.length > wanted) spiders.length = wanted;
  }

  function update(dt, state) {
    syncCount(state.players);
    const mult = state.speedFactor;

    for (const s of spiders) {
      if (s.hitCooldown > 0) s.hitCooldown -= dt;
      s.timer -= dt;
      s.threadTwang *= Math.pow(0.05, dt);
      s.legPhase += dt * (s.state === 'zipUp' ? 28 : 11) * mult;

      // Smoothly drift anchor horizontally
      s.anchorX += (s.targetAnchorX - s.anchorX) * Math.min(1, dt * 1.4);

      if (s.state === 'zipUp') {
        s.y -= 520 * mult * dt;
        if (s.y < -55) {
          s.targetAnchorX = rand(70, Math.max(100, width - 70));
          s.anchorX = s.targetAnchorX;
          s.targetY = rand(height * 0.28, height * 0.78);
          s.state = 'drop';
          s.vy = 140;
          s.swingVel = rand(-1.6, 1.6);
          s.timer = rand(2.2, 4.2);
          state.audio.playRustle(true);
        }
      } else {
        // Springy vertical bounce like a real dangling elastic cat toy!
        const k = 16 * mult;
        const damping = 3.2;
        const force = (s.targetY - s.y) * k;
        s.vy += force * dt;
        s.vy *= Math.max(0, 1 - damping * dt);
        s.y += s.vy * dt;

        // Pendulum swing
        const pendAcc = -6.5 * Math.sin(s.swingAngle);
        s.swingVel += pendAcc * dt;
        s.swingVel *= Math.max(0, 1 - 1.1 * dt);
        s.swingAngle += s.swingVel * dt;

        if (s.timer <= 0 || state.idleBoost > 0) {
          s.targetY = rand(height * 0.25, height * 0.78);
          s.targetAnchorX = rand(75, Math.max(100, width - 75));
          s.vy += rand(-190, 220);
          s.swingVel += rand(-1.5, 1.5);
          s.timer = rand(1.6, 3.2);
        }
      }

      const len = Math.max(20, s.y);
      s.x = clamp(s.anchorX + Math.sin(s.swingAngle) * Math.min(len * 0.35, 110), 40, width - 40);
    }
  }

  function handleHit(x, y, px, py, state) {
    let caught = false;
    const hitScale = state.hitScale || 1.4;

    for (const s of spiders) {
      if (s.state === 'zipUp' || s.hitCooldown > 0) continue;
      const d = state.distToSegment(s.x, s.y, px, py, x, y);
      if (d <= 48 * s.scale * hitScale) {
        s.hitCooldown = 0.55;
        s.state = 'zipUp';
        s.threadTwang = 1;
        state.registerCatch(s.x, s.y, s.bodyColor, s.stripeColor);
        state.audio.playChirp(false);
        caught = true;
      } else if (d <= 145 * hitScale) {
        // Near-miss makes spider bounce wildly on its silk thread!
        s.vy -= 340;
        s.swingVel += (s.x >= x ? 2.4 : -2.4);
        s.threadTwang = 1;
        state.audio.playTwang();
      }
    }
    return caught;
  }

  function onMissTap(x, y, state) {
    // Pluck the nearest silk thread so even tapping empty space twangs & bounces a spider!
    let nearest = null;
    let bestD = Infinity;
    for (const s of spiders) {
      if (s.state === 'zipUp') continue;
      const d = state.distToSegment(x, y, s.anchorX, 0, s.x, s.y);
      if (d < bestD) {
        bestD = d;
        nearest = s;
      }
    }
    if (nearest) {
      nearest.threadTwang = 1;
      nearest.vy += rand(-280, 260);
      nearest.swingVel += (nearest.x >= x ? 2.2 : -2.2);
      nearest.targetY = clamp(y, height * 0.24, height * 0.8);
      state.audio.playTwang();
      return true;
    }
    return false;
  }

  function draw(ctx, w, h, state) {
    const bg = ctx.createRadialGradient(w * 0.5, h * 0.35, 40, w * 0.5, h * 0.5, Math.max(w, h) * 0.82);
    bg.addColorStop(0, '#131C2B');
    bg.addColorStop(1, '#080C14');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    for (const s of spiders) {
      // Shimmering silk thread with vibration wave when plucked
      const midX = (s.anchorX + s.x) * 0.5 + Math.sin(state.time * 55) * 18 * s.threadTwang;
      const midY = s.y * 0.5;
      ctx.strokeStyle = 'rgba(204, 240, 255, 0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(s.anchorX, 0);
      ctx.quadraticCurveTo(midX, midY, s.x, s.y - 12 * s.scale);
      ctx.stroke();

      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.swingAngle * 0.65);
      ctx.scale(s.scale, s.scale);

      // 8 lively animated jointed spider legs
      ctx.strokeStyle = s.bodyColor;
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (let side of [-1, 1]) {
        for (let leg = 0; leg < 4; leg += 1) {
          const baseAng = (-0.75 + leg * 0.5) * side;
          const wig = Math.sin(s.legPhase + leg * 1.3 + (side > 0 ? 0 : Math.PI)) * 5;
          const kx = side * (22 + (leg === 1 || leg === 2 ? 6 : 0));
          const ky = -14 + leg * 10 + wig;
          const fx = side * (34 + (leg === 1 || leg === 2 ? 7 : 0));
          const fy = -8 + leg * 13 + wig * 1.2;
          ctx.beginPath();
          ctx.moveTo(side * 9, -6 + leg * 4 + baseAng * 0.5);
          ctx.lineTo(kx, ky);
          ctx.lineTo(fx, fy);
          ctx.stroke();
        }
      }

      // Abdomen with high-contrast cat-visible stripes
      ctx.fillStyle = s.bodyColor;
      ctx.beginPath();
      ctx.ellipse(0, -4, 16, 19, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = s.stripeColor;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(-12, -10); ctx.lineTo(12, -10);
      ctx.moveTo(-14, -2); ctx.lineTo(14, -2);
      ctx.moveTo(-10, 6); ctx.lineTo(10, 6);
      ctx.stroke();

      // Head & bright curious eyes
      ctx.fillStyle = s.stripeColor;
      ctx.beginPath();
      ctx.arc(0, 15, 10, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#080C14';
      ctx.beginPath();
      ctx.arc(-4.5, 17, 3.2, 0, Math.PI * 2);
      ctx.arc(4.5, 17, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = s.eyeColor;
      ctx.beginPath();
      ctx.arc(-3.7, 16.2, 1.3, 0, Math.PI * 2);
      ctx.arc(5.3, 16.2, 1.3, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  }

  return {
    id: 'spider',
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
