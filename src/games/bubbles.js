/**
 * Bubble Critters — Nose-Boop & Pop-to-Release Game
 * Large luminous cyan & golden translucent bubbles wobble gently across the screen—
 * many with tiny wriggling worms or glowing fireflies trapped inside!
 * Ultra-forgiving for light nose boops: popping a bubble splashes bright rings
 * and releases the wriggling mini-critter inside to chase!
 */

function rand(min, max) {
  return min + Math.random() * (max - min);
}

export function createBubblesGame() {
  let width = 800;
  let height = 600;
  let bubbles = [];
  let freedCritters = [];
  let popRings = [];

  function makeBubble(fromEdge = false) {
    const r = rand(38, 56);
    const hasWorm = Math.random() < 0.7;
    const isCyan = Math.random() < 0.55;
    let x = rand(r + 20, Math.max(r + 40, width - r - 20));
    let y = fromEdge ? height + r + 10 : rand(r + 20, Math.max(r + 40, height - r - 20));
    return {
      x,
      y,
      r,
      vx: rand(-55, 55),
      vy: fromEdge ? rand(-95, -55) : rand(-55, 45),
      wobblePhase: rand(0, Math.PI * 2),
      rimColor: isCyan ? '#5CE1FF' : '#FFE44D',
      innerType: hasWorm ? 'worm' : 'firefly',
      critterColor: hasWorm ? '#D8FF3D' : '#FFE44D',
    };
  }

  function init(ctx, state) {
    width = ctx.width;
    height = ctx.height;
    freedCritters = [];
    popRings = [];
    const count = state.players === 2 ? 7 : 5;
    bubbles = Array.from({ length: count }, () => makeBubble(false));
  }

  function resize(w, h) {
    width = w;
    height = h;
  }

  function syncCount(players) {
    const wanted = players === 2 ? 7 : 5;
    while (bubbles.length < wanted) bubbles.push(makeBubble(true));
    if (bubbles.length > wanted) bubbles.length = wanted;
  }

  function releaseCritter(b) {
    const angle = rand(0, Math.PI * 2);
    const segs = Array.from({ length: 7 }, (_, i) => ({
      x: b.x - Math.cos(angle) * i * 6,
      y: b.y - Math.sin(angle) * i * 6,
    }));
    freedCritters.push({
      x: b.x,
      y: b.y,
      angle,
      type: b.innerType,
      color: b.critterColor,
      segments: segs,
      phase: rand(0, Math.PI * 2),
      life: 4.5,
    });
    if (freedCritters.length > 8) freedCritters.shift();
  }

  function update(dt, state) {
    syncCount(state.players);
    const mult = state.speedFactor;

    for (const b of bubbles) {
      b.wobblePhase += dt * 3.8 * mult;
      b.x += (b.vx + Math.sin(b.wobblePhase) * 24) * mult * dt;
      b.y += (b.vy + Math.cos(b.wobblePhase * 0.8) * 18) * mult * dt;

      // Soft bounce inside screen
      if (b.x < b.r + 12) {
        b.x = b.r + 12;
        b.vx = Math.abs(b.vx) + 12;
      } else if (b.x > width - b.r - 12) {
        b.x = width - b.r - 12;
        b.vx = -Math.abs(b.vx) - 12;
      }
      if (b.y < b.r + 12) {
        b.y = b.r + 12;
        b.vy = Math.abs(b.vy) + 10;
      } else if (b.y > height - b.r - 12 && b.vy > 0) {
        b.y = height - b.r - 12;
        b.vy = -Math.abs(b.vy) - 10;
      }
    }

    for (let i = freedCritters.length - 1; i >= 0; i -= 1) {
      const c = freedCritters[i];
      c.life -= dt;
      c.phase += dt * 15 * mult;
      c.angle += Math.sin(c.phase * 0.45) * dt * 2.8;
      c.x += Math.cos(c.angle) * 205 * mult * dt;
      c.y += Math.sin(c.angle) * 205 * mult * dt;
      if (c.x < 28 || c.x > width - 28 || c.y < 28 || c.y > height - 28) {
        c.angle = Math.atan2(height * 0.5 - c.y, width * 0.5 - c.x);
      }
      c.segments[0].x = c.x;
      c.segments[0].y = c.y;
      for (let s = 1; s < c.segments.length; s += 1) {
        const prev = c.segments[s - 1];
        const curr = c.segments[s];
        const dx = curr.x - prev.x;
        const dy = curr.y - prev.y;
        const d = Math.hypot(dx, dy) || 0.001;
        const sway = Math.sin(c.phase - s * 0.7) * 1.8;
        curr.x = prev.x + (dx / d) * 6.5 + (-dy / d) * sway;
        curr.y = prev.y + (dy / d) * 6.5 + (dx / d) * sway;
      }
      if (c.life <= 0) freedCritters.splice(i, 1);
    }

    for (let i = popRings.length - 1; i >= 0; i -= 1) {
      const rp = popRings[i];
      rp.r += dt * 190;
      rp.alpha -= dt * 2.4;
      if (rp.alpha <= 0) popRings.splice(i, 1);
    }
  }

  function handleHit(x, y, px, py, state) {
    let caught = false;
    const hitScale = state.hitScale || 1.4;

    // Catch freed wriggling critters
    for (let i = freedCritters.length - 1; i >= 0; i -= 1) {
      const c = freedCritters[i];
      if (state.distToSegment(c.x, c.y, px, py, x, y) <= 44 * hitScale) {
        state.registerCatch(c.x, c.y, c.color, '#5CE1FF');
        state.audio.playSquish();
        freedCritters.splice(i, 1);
        caught = true;
      }
    }

    // Pop bubbles effortlessly on nose boop or swipe!
    for (let i = bubbles.length - 1; i >= 0; i -= 1) {
      const b = bubbles[i];
      const d = state.distToSegment(b.x, b.y, px, py, x, y);
      if (d <= (b.r + 22) * Math.min(1.35, hitScale)) {
        popRings.push({ x: b.x, y: b.y, r: b.r * 0.85, color: b.rimColor, alpha: 0.9 });
        state.registerCatch(b.x, b.y, b.rimColor, b.critterColor);
        state.audio.playBubblePop();
        releaseCritter(b);
        bubbles.splice(i, 1);
        bubbles.push(makeBubble(true));
        caught = true;
      }
    }
    return caught;
  }

  function onMissTap(x, y, state) {
    // Tapping empty space blows a soft current that nudges nearby bubbles right toward the tap!
    popRings.push({ x, y, r: 12, color: '#5CE1FF', alpha: 0.65 });
    for (const b of bubbles) {
      const dx = x - b.x;
      const dy = y - b.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d < 280) {
        b.vx += (dx / d) * 65;
        b.vy += (dy / d) * 65;
      }
    }
    state.audio.playBoop();
    return true;
  }

  function draw(ctx, w, h, state) {
    const bg = ctx.createRadialGradient(w * 0.5, h * 0.5, 40, w * 0.5, h * 0.5, Math.max(w, h) * 0.8);
    bg.addColorStop(0, '#0E1F33');
    bg.addColorStop(1, '#070E18');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Pop splash rings
    for (const rp of popRings) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, rp.alpha);
      ctx.strokeStyle = rp.color;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Freed critters
    for (const c of freedCritters) {
      if (c.type === 'worm') {
        for (let i = c.segments.length - 1; i >= 0; i -= 1) {
          const s = c.segments[i];
          ctx.fillStyle = i % 2 === 0 ? '#D8FF3D' : '#FFF499';
          ctx.beginPath();
          ctx.arc(s.x, s.y, 8 - i * 0.6, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        const g = ctx.createRadialGradient(c.x, c.y, 2, c.x, c.y, 22);
        g.addColorStop(0, '#FFFFFF');
        g.addColorStop(0.4, '#FFE44D');
        g.addColorStop(1, 'rgba(255, 228, 77, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(c.x, c.y, 22, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Luminous wobbling bubbles with trapped mini-worms inside!
    for (const b of bubbles) {
      const sx = 1 + Math.sin(b.wobblePhase) * 0.06;
      const sy = 1 - Math.sin(b.wobblePhase) * 0.06;
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.scale(sx, sy);

      // Inside critter
      if (b.innerType === 'worm') {
        ctx.strokeStyle = '#D8FF3D';
        ctx.lineWidth = 8.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        const wOff = Math.sin(state.time * 9 + b.wobblePhase) * 9;
        ctx.moveTo(-16, wOff * 0.6);
        ctx.quadraticCurveTo(0, -wOff, 16, wOff * 0.6);
        ctx.stroke();
        ctx.fillStyle = '#070E18';
        ctx.beginPath();
        ctx.arc(14, wOff * 0.6 - 2, 2.2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        const pulse = 1 + Math.sin(state.time * 10 + b.wobblePhase) * 0.18;
        ctx.fillStyle = '#FFE44D';
        ctx.beginPath();
        ctx.arc(0, 0, 10 * pulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(0, 0, 4.5 * pulse, 0, Math.PI * 2);
        ctx.fill();
      }

      // Bubble shell
      const grad = ctx.createRadialGradient(-b.r * 0.3, -b.r * 0.3, 4, 0, 0, b.r);
      grad.addColorStop(0, 'rgba(255, 255, 255, 0.25)');
      grad.addColorStop(0.65, 'rgba(92, 225, 255, 0.08)');
      grad.addColorStop(1, b.rimColor + '88');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, b.r, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = b.rimColor;
      ctx.lineWidth = 2.6;
      ctx.stroke();

      // Glossy specular crescent
      ctx.fillStyle = 'rgba(255, 255, 255, 0.62)';
      ctx.beginPath();
      ctx.ellipse(-b.r * 0.36, -b.r * 0.36, b.r * 0.24, b.r * 0.11, -0.75, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  }

  return {
    id: 'bubbles',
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
