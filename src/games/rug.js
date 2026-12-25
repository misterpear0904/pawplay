/**
 * Under the Rug — Tactile Ambush Hunt
 * Cats obsess over lumps moving beneath a blanket!
 * A softly textured dark blanket fills the screen while bright luminous bulges
 * slither underneath with fabric rustles, and wiggly worm-tails peek out from beneath.
 * Tapping anywhere ripples the fabric; pouncing on a lump launches the critter out!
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

export function createRugGame() {
  let width = 800;
  let height = 600;
  let lumps = [];
  let fabricRipples = [];
  let poppedCritters = [];

  function makeLump(i, total) {
    const x = width * (total === 2 ? (i === 0 ? 0.3 : 0.7) : 0.5);
    const y = height * 0.5;
    const angle = rand(0, Math.PI * 2);
    return {
      id: i,
      x,
      y,
      angle,
      targetAngle: angle,
      speed: 120,
      state: 'slither', // slither | freeze | peekTail | zip
      timer: rand(1.0, 2.2),
      tailExtend: 0,
      tailPhase: rand(0, Math.PI * 2),
      glowColor: i === 0 ? '#FFE44D' : '#5CE1FF',
      tailColor: i === 0 ? '#5CE1FF' : '#D8FF3D',
      respawnTimer: 0,
    };
  }

  function init(ctx, state) {
    width = ctx.width;
    height = ctx.height;
    fabricRipples = [];
    poppedCritters = [];
    const count = state.players === 2 ? 2 : 1;
    lumps = Array.from({ length: count }, (_, i) => makeLump(i, count));
  }

  function resize(w, h) {
    width = w;
    height = h;
  }

  function syncCount(players) {
    const wanted = players === 2 ? 2 : 1;
    if (lumps.length === wanted) return;
    if (wanted === 2) lumps.push(makeLump(1, 2));
    else lumps.length = 1;
  }

  function addFabricRipple(x, y, maxR = 120) {
    fabricRipples.push({ x, y, r: 14, maxR, alpha: 0.7 });
    if (fabricRipples.length > 16) fabricRipples.shift();
  }

  function update(dt, state) {
    syncCount(state.players);
    const mult = state.speedFactor;

    for (let i = fabricRipples.length - 1; i >= 0; i -= 1) {
      const rp = fabricRipples[i];
      rp.r += dt * 165;
      rp.alpha = Math.max(0, 1 - rp.r / rp.maxR);
      if (rp.r >= rp.maxR) fabricRipples.splice(i, 1);
    }

    for (let i = poppedCritters.length - 1; i >= 0; i -= 1) {
      const c = poppedCritters[i];
      c.life -= dt;
      c.x += Math.cos(c.angle) * 340 * mult * dt;
      c.y += Math.sin(c.angle) * 340 * mult * dt;
      c.phase += dt * 24;
      if (c.life <= 0) poppedCritters.splice(i, 1);
    }

    for (const lp of lumps) {
      if (lp.respawnTimer > 0) {
        lp.respawnTimer -= dt;
        if (lp.respawnTimer <= 0) {
          lp.x = rand(90, Math.max(120, width - 90));
          lp.y = rand(90, Math.max(120, height - 90));
          lp.state = 'peekTail';
          lp.timer = 1.4;
          addFabricRipple(lp.x, lp.y, 130);
          state.audio.playFabricRustle();
        }
        continue;
      }

      lp.timer -= dt;
      lp.tailPhase += dt * 11 * mult;

      if (lp.state === 'peekTail') {
        lp.tailExtend = Math.min(1, lp.tailExtend + dt * 3.5);
        lp.x += Math.cos(lp.angle) * 18 * mult * dt;
        lp.y += Math.sin(lp.angle) * 18 * mult * dt;
        if (lp.timer <= 0) {
          lp.state = 'zip';
          lp.targetAngle = rand(0, Math.PI * 2);
          lp.timer = rand(0.6, 1.1);
          state.audio.playFabricRustle();
        }
      } else if (lp.state === 'freeze') {
        lp.tailExtend = Math.max(0.15, lp.tailExtend - dt * 2.5);
        if (lp.timer <= 0 || state.idleBoost > 0) {
          lp.state = Math.random() < 0.55 ? 'peekTail' : 'zip';
          lp.timer = lp.state === 'peekTail' ? rand(1.1, 1.9) : rand(0.6, 1.1);
          state.audio.playFabricRustle();
        }
      } else {
        lp.tailExtend = Math.max(0.25, lp.tailExtend - dt * 1.4);
        const spd = (lp.state === 'zip' ? 280 : 125) * mult;
        lp.targetAngle += Math.sin(state.time * 2.1 + lp.id) * dt * 1.2;

        const pad = 76;
        if (lp.x < pad || lp.x > width - pad || lp.y < pad || lp.y > height - pad) {
          lp.x = clamp(lp.x, pad, width - pad);
          lp.y = clamp(lp.y, pad, height - pad);
          lp.targetAngle = Math.atan2(height * 0.5 - lp.y, width * 0.5 - lp.x) + rand(-0.5, 0.5);
        }

        lp.angle += normalizeAngle(lp.targetAngle - lp.angle) * Math.min(1, dt * 5.2);
        lp.x += Math.cos(lp.angle) * spd * dt;
        lp.y += Math.sin(lp.angle) * spd * dt;

        if (lp.timer <= 0) {
          const r = Math.random();
          if (r < 0.45) {
            lp.state = 'peekTail';
            lp.timer = rand(1.2, 2.2);
            state.audio.playRustle(true);
          } else if (r < 0.72) {
            lp.state = 'freeze';
            lp.timer = rand(0.55, 1.1);
          } else {
            lp.state = 'slither';
            lp.targetAngle += rand(-1.5, 1.5);
            lp.timer = rand(1.1, 2.0);
          }
        }
      }
    }
  }

  function handleHit(x, y, px, py, state) {
    let caught = false;
    const hitScale = state.hitScale || 1.4;

    for (let i = poppedCritters.length - 1; i >= 0; i -= 1) {
      const c = poppedCritters[i];
      if (state.distToSegment(c.x, c.y, px, py, x, y) <= 52 * hitScale) {
        state.registerCatch(c.x, c.y, c.color, '#FFFFFF');
        state.audio.playSqueak(false);
        poppedCritters.splice(i, 1);
        caught = true;
      }
    }

    for (const lp of lumps) {
      if (lp.respawnTimer > 0) continue;
      // Check lump center AND peeking wiggly tail!
      const tailX = lp.x + Math.cos(lp.angle) * (46 + lp.tailExtend * 38);
      const tailY = lp.y + Math.sin(lp.angle) * (46 + lp.tailExtend * 38);
      const dBody = state.distToSegment(lp.x, lp.y, px, py, x, y);
      const dTail = state.distToSegment(tailX, tailY, px, py, x, y);
      const d = Math.min(dBody, dTail);

      if (d <= 60 * hitScale) {
        addFabricRipple(lp.x, lp.y, 175);
        state.registerCatch(lp.x, lp.y, lp.glowColor, lp.tailColor);
        state.audio.playSqueak(false);
        // Launch a visible little glowing critter shooting out from under the rug!
        poppedCritters.push({
          x: lp.x,
          y: lp.y,
          angle: Math.atan2(lp.y - y, lp.x - x) + rand(-0.6, 0.6),
          color: lp.tailColor,
          life: 1.4,
          phase: 0,
        });
        lp.respawnTimer = 0.85;
        caught = true;
      } else if (d <= 165 * hitScale) {
        addFabricRipple(lp.x, lp.y, 120);
        lp.state = 'zip';
        lp.targetAngle = Math.atan2(lp.y - y, lp.x - x) + rand(-0.4, 0.4);
        lp.timer = 0.7;
        state.audio.playFabricRustle();
      }
    }
    return caught;
  }

  function onMissTap(x, y, state) {
    addFabricRipple(x, y, 125);
    // Poke the rug anywhere -> fabric rustles and nearest lump peeks its wiggly tail toward the tap!
    for (const lp of lumps) {
      if (lp.respawnTimer > 0) continue;
      lp.targetAngle = Math.atan2(y - lp.y, x - lp.x);
      lp.angle = lp.targetAngle;
      lp.state = 'peekTail';
      lp.timer = 1.4;
    }
    state.audio.playFabricRustle();
    return true;
  }

  function draw(ctx, w, h, state) {
    // Cozy matte dark woven blanket surface
    const bg = ctx.createRadialGradient(w * 0.5, h * 0.5, 40, w * 0.5, h * 0.5, Math.max(w, h) * 0.8);
    bg.addColorStop(0, '#1B2230');
    bg.addColorStop(1, '#0F141D');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle woven textile crosshatch lines
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.028)';
    ctx.lineWidth = 1;
    const step = 36;
    for (let x = step; x < w; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = step; y < h; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // Fabric ripples from paws
    for (const rp of fabricRipples) {
      ctx.save();
      ctx.globalAlpha = rp.alpha * 0.45;
      ctx.strokeStyle = '#9EE7FF';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Moving lumps beneath the rug + peeking wiggly worm-tails
    for (const lp of lumps) {
      if (lp.respawnTimer > 0) continue;

      // Soft raised fabric dome shadow & luminous highlight
      ctx.save();
      ctx.translate(lp.x, lp.y);
      ctx.rotate(lp.angle);

      const dome = ctx.createRadialGradient(-8, -6, 6, 0, 0, 62);
      dome.addColorStop(0, 'rgba(255, 228, 77, 0.34)');
      dome.addColorStop(0.45, 'rgba(46, 184, 255, 0.18)');
      dome.addColorStop(0.82, 'rgba(11, 16, 23, 0.65)');
      dome.addColorStop(1, 'rgba(11, 16, 23, 0)');
      ctx.fillStyle = dome;
      ctx.beginPath();
      ctx.ellipse(0, 0, 66, 48, 0, 0, Math.PI * 2);
      ctx.fill();

      // Fabric crease arcs showing physical bump under blanket
      ctx.strokeStyle = lp.glowColor;
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, 0, 34, -0.9, 0.9);
      ctx.stroke();
      ctx.globalAlpha = 0.3;
      ctx.beginPath();
      ctx.arc(-4, 0, 46, -0.75, 0.75);
      ctx.stroke();

      // Peeking wiggly worm-tail sticking out from under the lump!
      const len = 24 + lp.tailExtend * 54;
      const w1 = Math.sin(lp.tailPhase) * 16;
      const w2 = Math.cos(lp.tailPhase * 1.2) * 18;
      ctx.globalAlpha = 1;
      ctx.strokeStyle = lp.tailColor;
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(26, 0);
      ctx.bezierCurveTo(26 + len * 0.35, w1, 26 + len * 0.7, -w2, 26 + len, w1 * 0.6);
      ctx.stroke();

      // Bright tip bead for nose-boop focus
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(26 + len, w1 * 0.6, 5.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    // Popped critters darting out briefly
    for (const c of poppedCritters) {
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.angle);
      ctx.fillStyle = c.color;
      for (let s = 0; s < 5; s += 1) {
        const sy = Math.sin(c.phase - s * 0.9) * 5;
        ctx.beginPath();
        ctx.arc(-s * 9, sy, 10 - s * 1.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  return {
    id: 'rug',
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
