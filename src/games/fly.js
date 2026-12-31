/**
 * Housefly on White — Anti-Boredom Realism / "Laptop Cursor Effect"
 * Breaks habituation to glowing neon-on-black apps: a crisp bright surface
 * with ONE tiny, hyper-twitchy dark housefly, ant, or cursor dot that uses
 * long dead-still pauses, micro leg-rubs, sudden teleports, and off-screen flights.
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

const SURFACES = {
  white: { bg: '#F7F8F5', grain: 'rgba(20, 24, 30, 0.025)', shadow: 'rgba(15, 20, 28, 0.16)' },
  parchment: { bg: '#F2EBD9', grain: 'rgba(70, 52, 24, 0.035)', shadow: 'rgba(42, 30, 14, 0.18)' },
  slate: { bg: '#DCE2E8', grain: 'rgba(15, 24, 36, 0.03)', shadow: 'rgba(15, 20, 28, 0.18)' },
};

export function createFlyGame() {
  let width = 800;
  let height = 600;
  let flies = [];
  let swats = [];
  let speckles = [];

  function buildSpeckles() {
    speckles = Array.from({ length: 28 }, (_, i) => ({
      x: ((i * 197 + 43) % 1000) / 1000,
      y: ((i * 311 + 89) % 1000) / 1000,
      r: 0.8 + (i % 3) * 0.5,
    }));
  }

  function pickEdgeEntry() {
    const side = Math.floor(Math.random() * 4);
    if (side === 0) return { x: -24, y: rand(height * 0.15, height * 0.85), angle: rand(-0.4, 0.4) };
    if (side === 1) return { x: width + 24, y: rand(height * 0.15, height * 0.85), angle: Math.PI + rand(-0.4, 0.4) };
    if (side === 2) return { x: rand(width * 0.15, width * 0.85), y: -24, angle: Math.PI * 0.5 + rand(-0.4, 0.4) };
    return { x: rand(width * 0.15, width * 0.85), y: height + 24, angle: -Math.PI * 0.5 + rand(-0.4, 0.4) };
  }

  function makeFly(idx) {
    const entry = pickEdgeEntry();
    return {
      id: idx,
      x: clamp(width * (idx === 0 ? 0.46 : 0.62), 60, width - 60),
      y: clamp(height * 0.5, 60, height - 60),
      angle: entry.angle,
      targetX: width * 0.5,
      targetY: height * 0.5,
      state: 'still', // still | crawl | hop | offscreen | return | caught
      timer: rand(1.4, 3.2),
      wingPhase: rand(0, Math.PI * 2),
      rubPhase: 0,
      hopProgress: 0,
      hopStartX: 0,
      hopStartY: 0,
      altitude: 0, // 0 on surface, >0 flying
      scarcityCounter: 0,
    };
  }

  function enterState(f, next, state) {
    f.state = next;
    const pan = state && state.stereoPan ? state.stereoPan(f.x) : 0;
    if (next === 'still') {
      f.altitude = 0;
      f.timer = rand(1.8, 4.8);
    } else if (next === 'crawl') {
      f.altitude = 0;
      const dist = rand(38, 120);
      const a = f.angle + rand(-1.35, 1.35);
      f.targetX = clamp(f.x + Math.cos(a) * dist, 42, width - 42);
      f.targetY = clamp(f.y + Math.sin(a) * dist, 42, height - 42);
      f.angle = Math.atan2(f.targetY - f.y, f.targetX - f.x);
      f.timer = rand(0.35, 0.95);
    } else if (next === 'hop') {
      f.hopStartX = f.x;
      f.hopStartY = f.y;
      f.hopProgress = 0;
      const jumpDist = rand(110, Math.min(width, height) * 0.52);
      const a = rand(0, Math.PI * 2);
      f.targetX = clamp(f.x + Math.cos(a) * jumpDist, 48, width - 48);
      f.targetY = clamp(f.y + Math.sin(a) * jumpDist, 48, height - 48);
      f.angle = Math.atan2(f.targetY - f.y, f.targetX - f.x);
      f.timer = rand(0.18, 0.34);
      if (state && state.audio) state.audio.playFlyBuzz(true, pan);
    } else if (next === 'offscreen') {
      const exit = pickEdgeEntry();
      f.hopStartX = f.x;
      f.hopStartY = f.y;
      f.hopProgress = 0;
      f.targetX = exit.x;
      f.targetY = exit.y;
      f.angle = Math.atan2(exit.y - f.y, exit.x - f.x);
      f.timer = rand(2.2, 4.2); // Empty screen tension!
      if (state && state.audio) state.audio.playFlyBuzz(true, pan);
    } else if (next === 'return') {
      const entry = pickEdgeEntry();
      f.x = entry.x;
      f.y = entry.y;
      f.hopStartX = entry.x;
      f.hopStartY = entry.y;
      f.hopProgress = 0;
      f.targetX = rand(width * 0.14, width * 0.86);
      f.targetY = rand(height * 0.16, height * 0.84);
      f.angle = Math.atan2(f.targetY - f.y, f.targetX - f.x);
      f.timer = 0.42;
      if (state && state.audio) state.audio.playFlyBuzz(true, state.stereoPan ? state.stereoPan(f.targetX) : 0);
    } else if (next === 'caught') {
      f.timer = 1.85;
      f.altitude = 0;
    }
  }

  function init(ctx, state) {
    width = ctx.width;
    height = ctx.height;
    buildSpeckles();
    swats = [];
    // Scarcity works best with 1 tiny silhouette (or 2 in 2-cat mode)
    const count = state.players === 2 ? 2 : 1;
    flies = Array.from({ length: count }, (_, i) => makeFly(i));
  }

  function resize(w, h) {
    width = w;
    height = h;
  }

  function syncCount(players) {
    const wanted = players === 2 ? 2 : 1;
    if (flies.length === wanted) return;
    if (wanted === 2) flies.push(makeFly(1));
    else flies.length = 1;
  }

  function update(dt, state) {
    syncCount(state.players);
    const mult = state.speedFactor;
    const cam = state.camera;
    const puppet = state.puppet;

    for (let i = swats.length - 1; i >= 0; i -= 1) {
      swats[i].life -= dt;
      if (swats[i].life <= 0) swats.splice(i, 1);
    }

    for (let idx = 0; idx < flies.length; idx += 1) {
      const f = flies[idx];
      f.wingPhase += dt * (f.altitude > 0.05 ? 95 : 10);
      f.rubPhase += dt * 16;

      // Direct Human Puppet Steering on primary fly
      if (idx === 0 && puppet && puppet.active && puppet.controlling) {
        if (puppet.hidden) {
          f.state = 'offscreen';
          f.x = -60;
          f.y = -60;
          continue;
        }
        const dx = puppet.x - f.x;
        const dy = puppet.y - f.y;
        const dist = Math.hypot(dx, dy);
        if (puppet.dartPulse > 0) {
          f.altitude = 0.7;
        }
        if (puppet.frozen) {
          f.state = 'still';
          f.altitude *= Math.pow(0.05, dt);
        } else if (dist > 3) {
          const followRate = puppet.dartPulse > 0 ? 18 : 11;
          f.x += dx * Math.min(1, dt * followRate);
          f.y += dy * Math.min(1, dt * followRate);
          f.angle = Math.atan2(dy, dx);
          f.altitude = dist > 55 ? Math.min(1, dist / 140) : Math.max(0, f.altitude - dt * 5);
          f.state = 'crawl';
        } else {
          f.altitude = Math.max(0, f.altitude - dt * 6);
          f.state = 'still';
        }
        if (puppet.twitchPulse > 0) {
          f.angle += Math.sin(state.time * 42) * 0.25;
        }
        continue;
      }

      // Camera Red-Light / Green-Light: freeze dead still when cat stalks!
      if (cam && cam.active && cam.mode === 'redlight' && cam.isStalking && f.state !== 'offscreen' && f.state !== 'caught') {
        f.altitude = 0;
        f.state = 'still';
        f.timer = Math.max(f.timer, 0.7);
        continue;
      }

      // Camera Hover Flinch: looming paw above glass spooks the fly before contact!
      if (cam && cam.active && (cam.mode === 'hover' || cam.mode === 'mirror') && cam.hoverEvent && f.state !== 'offscreen' && f.state !== 'caught') {
        const hx = cam.hoverEvent.normX * width;
        const hy = cam.hoverEvent.normY * height;
        if (Math.hypot(f.x - hx, f.y - hy) < Math.min(width, height) * 0.34) {
          enterState(f, 'hop', state);
        }
      }

      f.timer -= dt * (f.state === 'still' ? (state.idleBoost ? 1.55 : 1.0) : mult);

      if (f.state === 'still') {
        // Subtle 1-2px startled twitch occasionally
        if (Math.random() < dt * 1.4) {
          f.angle += rand(-0.35, 0.35);
        }
        if (f.timer <= 0) {
          f.scarcityCounter += 1;
          if (f.scarcityCounter >= 5 && Math.random() < 0.55) {
            f.scarcityCounter = 0;
            enterState(f, 'offscreen', state);
          } else if (Math.random() < 0.45) {
            enterState(f, 'hop', state);
          } else {
            enterState(f, 'crawl', state);
          }
        }
      } else if (f.state === 'crawl') {
        const dx = f.targetX - f.x;
        const dy = f.targetY - f.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 6 || f.timer <= 0) {
          enterState(f, Math.random() < 0.25 ? 'hop' : 'still', state);
        } else {
          const desired = Math.atan2(dy, dx);
          f.angle += normalizeAngle(desired - f.angle) * Math.min(1, dt * 12);
          const spd = 92 * mult;
          f.x += Math.cos(f.angle) * spd * dt;
          f.y += Math.sin(f.angle) * spd * dt;
        }
      } else if (f.state === 'hop') {
        f.hopProgress = Math.min(1, f.hopProgress + dt * 4.4 * mult);
        const ease = 1 - Math.pow(1 - f.hopProgress, 3);
        const arc = Math.sin(f.hopProgress * Math.PI);
        f.x = f.hopStartX + (f.targetX - f.hopStartX) * ease + Math.sin(f.hopProgress * Math.PI * 3) * 14 * arc;
        f.y = f.hopStartY + (f.targetY - f.hopStartY) * ease;
        f.altitude = arc;
        if (f.hopProgress >= 1) {
          f.x = f.targetX;
          f.y = f.targetY;
          enterState(f, 'still', state);
        }
      } else if (f.state === 'offscreen') {
        if (f.hopProgress < 1) {
          f.hopProgress = Math.min(1, f.hopProgress + dt * 3.4 * mult);
          f.x = f.hopStartX + (f.targetX - f.hopStartX) * f.hopProgress;
          f.y = f.hopStartY + (f.targetY - f.hopStartY) * f.hopProgress;
          f.altitude = 0.85;
        } else {
          f.x = -120;
          f.y = -120;
        }
        if (f.timer <= 0) {
          enterState(f, 'return', state);
        }
      } else if (f.state === 'return') {
        f.hopProgress = Math.min(1, f.hopProgress + dt * 2.4 * mult);
        const ease = 1 - Math.pow(1 - f.hopProgress, 2.5);
        f.x = f.hopStartX + (f.targetX - f.hopStartX) * ease;
        f.y = f.hopStartY + (f.targetY - f.hopStartY) * ease;
        f.altitude = Math.sin(f.hopProgress * Math.PI) * 0.9;
        if (f.hopProgress >= 1) {
          enterState(f, 'still', state);
        }
      } else if (f.state === 'caught') {
        if (f.timer <= 0) {
          enterState(f, 'return', state);
        }
      }
    }
  }

  function drawHousefly(ctx, f, preyStyle, shadowColor) {
    const scale = 1 + f.altitude * 0.32;
    const shadowOffset = 3 + f.altitude * 18;

    // Ground drop shadow (huge depth cue on white surface!)
    ctx.save();
    ctx.translate(f.x + shadowOffset * 0.55, f.y + shadowOffset);
    ctx.rotate(f.angle);
    ctx.fillStyle = shadowColor;
    ctx.beginPath();
    ctx.ellipse(0, 0, preyStyle === 'dot' ? 9 : 11, preyStyle === 'dot' ? 9 : 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.rotate(f.angle);
    ctx.scale(scale, scale);

    if (preyStyle === 'dot') {
      // Pure laptop-cursor minimalist black dot + crisp tiny pointer sheen
      ctx.fillStyle = '#0D1014';
      ctx.beginPath();
      ctx.arc(0, 0, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#3B424D';
      ctx.beginPath();
      ctx.arc(-2.5, -2.5, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    if (preyStyle === 'ant') {
      const legWag = f.state === 'crawl' ? Math.sin(f.rubPhase * 1.9) * 3.2 : Math.sin(f.rubPhase * 0.3) * 0.7;
      ctx.strokeStyle = '#111418';
      ctx.lineWidth = 1.4;
      ctx.lineCap = 'round';
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(4, side * 2);
        ctx.lineTo(9 + legWag * side, side * 9);
        ctx.moveTo(0, side * 2);
        ctx.lineTo(-1 - legWag * side, side * 10);
        ctx.moveTo(-5, side * 2);
        ctx.lineTo(-11 + legWag * side, side * 9);
        ctx.stroke();
      }
      ctx.fillStyle = '#12151A';
      ctx.beginPath();
      ctx.ellipse(-9, 0, 6.2, 4.4, 0, 0, Math.PI * 2); // abdomen
      ctx.ellipse(-1, 0, 3.6, 2.7, 0, 0, Math.PI * 2); // thorax
      ctx.ellipse(6.5, 0, 4.2, 3.6, 0, 0, Math.PI * 2); // head
      ctx.fill();
      // Antennae
      ctx.strokeStyle = '#12151A';
      ctx.lineWidth = 1.1;
      const antTwitch = Math.sin(f.rubPhase * 1.2) * 1.6;
      ctx.beginPath();
      ctx.moveTo(9, -1.5);
      ctx.lineTo(15, -5 + antTwitch);
      ctx.moveTo(9, 1.5);
      ctx.lineTo(15, 5 - antTwitch);
      ctx.stroke();
      ctx.restore();
      return;
    }

    // Realistic Housefly
    const rub = f.state === 'still' && Math.sin(f.rubPhase * 0.25) > 0.3 ? Math.sin(f.rubPhase * 2.1) * 2.5 : 0;
    const walk = f.state === 'crawl' ? Math.sin(f.rubPhase * 1.8) * 3 : 0;

    // 6 jointed dark legs
    ctx.strokeStyle = '#14171D';
    ctx.lineWidth = 1.35;
    ctx.lineCap = 'round';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(4, side * 3);
      ctx.lineTo(10 + rub * side, side * (8 - Math.abs(rub) * 0.6));
      ctx.moveTo(0, side * 4);
      ctx.lineTo(-1 + walk * side, side * 12);
      ctx.moveTo(-5, side * 3.5);
      ctx.lineTo(-12 - walk * side, side * 10.5);
      ctx.stroke();
    }

    // Translucent buzzing wings
    const wingSpread = f.altitude > 0.05 ? 0.85 + Math.sin(f.wingPhase) * 0.45 : 0.42 + Math.sin(f.wingPhase * 0.2) * 0.04;
    ctx.fillStyle = f.altitude > 0.05 ? 'rgba(130, 148, 168, 0.28)' : 'rgba(120, 136, 154, 0.38)';
    ctx.strokeStyle = 'rgba(40, 48, 58, 0.45)';
    ctx.lineWidth = 0.8;
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(1, side * 2);
      ctx.rotate(side * (-wingSpread - 0.15));
      ctx.beginPath();
      ctx.ellipse(-7, side * 3.5, 9.5, 3.8, side * 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Striped dark abdomen & thorax
    ctx.fillStyle = '#1B1F26';
    ctx.beginPath();
    ctx.ellipse(-5.5, 0, 7.2, 5.2, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#101318';
    ctx.beginPath();
    ctx.ellipse(2.5, 0, 5.4, 4.6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Thorax subtle gray stripes
    ctx.strokeStyle = 'rgba(190, 198, 208, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-1, -2);
    ctx.lineTo(6, -2);
    ctx.moveTo(-1, 2);
    ctx.lineTo(6, 2);
    ctx.stroke();

    // Head + compound eyes
    ctx.fillStyle = '#0D1014';
    ctx.beginPath();
    ctx.arc(8.2, 0, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4A2020';
    ctx.beginPath();
    ctx.ellipse(8.8, -2.1, 2.0, 1.5, 0.2, 0, Math.PI * 2);
    ctx.ellipse(8.8, 2.1, 2.0, 1.5, -0.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function draw(ctx, w, h, state) {
    const surfaceKey = (state.settings && state.settings.flySurface) || 'white';
    const preyStyle = (state.settings && state.settings.flyPrey) || 'housefly';
    const surf = SURFACES[surfaceKey] || SURFACES.white;

    const usedMirror = state.camera && state.camera.active && state.camera.mode === 'mirror'
      ? state.camera.drawMirrorBackdrop(ctx, w, h, 0.08)
      : false;

    if (!usedMirror) {
      ctx.fillStyle = surf.bg;
      ctx.fillRect(0, 0, w, h);

      // Extremely subtle matte paper speckles so the screen feels tactile, not sterile LCD
      ctx.fillStyle = surf.grain;
      for (const sp of speckles) {
        ctx.beginPath();
        ctx.arc(sp.x * w, sp.y * h, sp.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Swat impact ink rings
    for (const s of swats) {
      const t = s.life / s.maxLife;
      ctx.save();
      ctx.globalAlpha = t * 0.45;
      ctx.strokeStyle = '#1B2028';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(s.x, s.y, 12 + (1 - t) * 44, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    for (const f of flies) {
      if (f.state === 'caught') continue;
      if (f.x < -50 || f.x > w + 50 || f.y < -50 || f.y > h + 50) continue;
      drawHousefly(ctx, f, preyStyle, surf.shadow);
    }
  }

  function tryCatch(x, y, state, px, py) {
    const hitR = 44 * state.hitScale;
    let caught = false;
    for (const f of flies) {
      if (f.state === 'caught' || f.state === 'offscreen') continue;
      const d = px !== undefined
        ? state.distToSegment(f.x, f.y, px, py, x, y)
        : Math.hypot(f.x - x, f.y - y);
      if (d <= hitR) {
        caught = true;
        swats.push({ x: f.x, y: f.y, life: 0.45, maxLife: 0.45 });
        const pan = state.stereoPan ? state.stereoPan(f.x) : 0;
        if (state.audio) state.audio.playFlyBuzz(false, pan);
        state.registerCatch(f.x, f.y, '#181C24', '#5CE1FF');
        enterState(f, 'caught', state);
      } else if (d < hitR * 2.5 && f.state === 'still') {
        // Near miss makes the fly buzz and hop away!
        enterState(f, 'hop', state);
      }
    }
    return caught;
  }

  return {
    isBrightSurface: true,
    init,
    resize,
    update,
    draw,
    onPointerDown(x, y, state) {
      return tryCatch(x, y, state);
    },
    onPointerMove(x, y, px, py, state) {
      return tryCatch(x, y, state, px, py);
    },
    onMissTap(x, y, state) {
      // Tap anywhere on empty white screen: if fly is hiding offscreen, lure it back shortly
      for (const f of flies) {
        if (f.state === 'offscreen' && f.timer > 0.6) {
          f.timer = 0.55;
        } else if (f.state === 'still') {
          enterState(f, 'hop', state);
        }
      }
      if (state.audio) state.audio.playFlyBuzz(true, state.stereoPan ? state.stereoPan(x) : 0);
      return true;
    },
  };
}
