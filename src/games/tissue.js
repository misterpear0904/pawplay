/**
 * Under Tissue Paper — Physical-Hybrid Tactile Mode
 * Built to run underneath 1 sheet of tissue paper, parchment paper, or a thin pillowcase!
 * Uses pure black + ultra-bright white/yellow light beams visible through paper,
 * plus microphone crinkle detection, accelerometer pounce detection, and haptic buzz lures.
 */

function rand(min, max) {
  return min + Math.random() * (max - min);
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

export function createTissueGame() {
  let width = 800;
  let height = 600;
  let orbs = [];
  let flashAlpha = 0;
  let tipTimer = 6.5;
  let buzzTimer = 3.5;

  function makeOrb(i, total) {
    return {
      id: i,
      x: width * (total === 2 ? (i === 0 ? 0.3 : 0.7) : 0.5),
      y: height * 0.5,
      targetX: width * 0.5,
      targetY: height * 0.5,
      state: 'creep', // creep | freeze | bolt
      timer: rand(1.0, 2.2),
      pulsePhase: rand(0, Math.PI * 2),
      radius: 44,
    };
  }

  function pickNextTarget(orb, farFromX, farFromY) {
    const pad = 74;
    let bestX = rand(pad, width - pad);
    let bestY = rand(pad, height - pad);
    if (farFromX !== undefined) {
      for (let attempt = 0; attempt < 5; attempt += 1) {
        const cx = rand(pad, width - pad);
        const cy = rand(pad, height - pad);
        if (Math.hypot(cx - farFromX, cy - farFromY) > Math.min(width, height) * 0.42) {
          bestX = cx;
          bestY = cy;
          break;
        }
      }
    }
    orb.targetX = clamp(bestX, pad, width - pad);
    orb.targetY = clamp(bestY, pad, height - pad);
  }

  function init(ctx, state) {
    width = ctx.width;
    height = ctx.height;
    flashAlpha = 0;
    tipTimer = 6.5;
    buzzTimer = 2.8;
    const count = state.players === 2 ? 2 : 1;
    orbs = Array.from({ length: count }, (_, i) => {
      const o = makeOrb(i, count);
      pickNextTarget(o);
      return o;
    });
  }

  function resize(w, h) {
    width = w;
    height = h;
  }

  function triggerBuzz(pattern, state) {
    const enabled = state.settings ? state.settings.tissueBuzz !== false && state.settings.haptics : true;
    if (enabled && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(pattern);
      } catch {
        // Ignore
      }
    }
  }

  function reactToPounce(x, y, state, label = 'pounce') {
    flashAlpha = 0.85;
    triggerBuzz([32, 30, 26], state);
    const first = orbs[0];
    const rx = x ?? (first ? first.x : width * 0.5);
    const ry = y ?? (first ? first.y : height * 0.5);
    const pan = state.stereoPan ? state.stereoPan(rx) : 0;
    if (state.audio) {
      if (label === 'crinkle') state.audio.playFabricRustle(pan);
      else state.audio.playSqueak(false, pan);
    }
    state.registerCatch(rx, ry, '#FFFFFF', '#FFE44D');
    for (const o of orbs) {
      o.state = 'bolt';
      o.timer = 0.85;
      pickNextTarget(o, rx, ry);
    }
  }

  function update(dt, state) {
    const wanted = state.players === 2 ? 2 : 1;
    if (orbs.length !== wanted) {
      if (wanted === 2) {
        const o = makeOrb(1, 2);
        pickNextTarget(o);
        orbs.push(o);
      } else {
        orbs.length = 1;
      }
    }

    if (tipTimer > 0) tipTimer = Math.max(0, tipTimer - dt);
    if (flashAlpha > 0) flashAlpha = Math.max(0, flashAlpha - dt * 2.8);

    // Periodic erratic insect-like vibration lure through paper/blanket!
    buzzTimer -= dt;
    if (buzzTimer <= 0) {
      buzzTimer = rand(3.6, 6.8);
      triggerBuzz([16, 40, 14], state);
      const o = orbs[0];
      if (o && state.audio) {
        state.audio.playRustle(true, state.stereoPan ? state.stereoPan(o.x) : 0);
      }
    }

    // Consume external crinkle/accelerometer pounce impulses from HybridTissueSensors
    if (state.sensors && state.sensors.pendingImpulse) {
      const imp = state.sensors.pendingImpulse;
      state.sensors.pendingImpulse = null;
      reactToPounce(undefined, undefined, state, imp.type);
    }

    const mult = state.speedFactor;
    const puppet = state.puppet;

    for (let i = 0; i < orbs.length; i += 1) {
      const o = orbs[i];
      o.pulsePhase += dt * (o.state === 'bolt' ? 18 : 6.5);

      if (i === 0 && puppet && puppet.active && puppet.controlling) {
        if (puppet.hidden) {
          o.x = -200;
          o.y = -200;
          continue;
        }
        if (!puppet.frozen) {
          const rate = puppet.dartPulse > 0 ? 15 : 9;
          o.x += (puppet.x - o.x) * Math.min(1, dt * rate);
          o.y += (puppet.y - o.y) * Math.min(1, dt * rate);
        }
        continue;
      }

      o.timer -= dt * mult;
      if (o.state === 'freeze') {
        if (o.timer <= 0) {
          o.state = Math.random() < 0.35 ? 'bolt' : 'creep';
          o.timer = o.state === 'bolt' ? rand(0.55, 0.95) : rand(1.4, 2.8);
          pickNextTarget(o);
        }
      } else {
        const dx = o.targetX - o.x;
        const dy = o.targetY - o.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 14 || o.timer <= 0) {
          o.state = 'freeze';
          o.timer = rand(0.9, 2.4);
        } else {
          const spd = (o.state === 'bolt' ? 520 : 145) * mult;
          o.x += (dx / dist) * Math.min(dist, spd * dt);
          o.y += (dy / dist) * Math.min(dist, spd * dt);
        }
      }
    }
  }

  function draw(ctx, w, h, state) {
    // Pure black background maximizes luminance contrast through tissue paper or thin fabric
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, w, h);

    if (flashAlpha > 0) {
      ctx.fillStyle = `rgba(255, 252, 220, ${(flashAlpha * 0.45).toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    }

    for (const o of orbs) {
      if (o.x < -100) continue;
      const pulse = 1 + Math.sin(o.pulsePhase) * 0.14;
      const outerR = o.radius * 2.35 * pulse;

      // High-luminance glowing spot visible cleanly through tissue paper
      const grad = ctx.createRadialGradient(o.x, o.y, 4, o.x, o.y, outerR);
      grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
      grad.addColorStop(0.35, 'rgba(255, 245, 130, 0.92)');
      grad.addColorStop(0.68, 'rgba(110, 230, 255, 0.45)');
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(o.x, o.y, outerR, 0, Math.PI * 2);
      ctx.fill();

      // Solid white-hot center + crisp vibrating outline
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(o.x, o.y, o.radius * 0.56 * pulse, 0, Math.PI * 2);
      ctx.fill();
    }

    // Brief human setup reminder that fades away after 6.5s
    if (tipTimer > 0) {
      const alpha = Math.min(1, tipTimer / 1.5);
      ctx.save();
      ctx.globalAlpha = alpha * 0.86;
      ctx.fillStyle = 'rgba(18, 24, 34, 0.85)';
      const boxW = Math.min(w - 36, 480);
      const bx = (w - boxW) * 0.5;
      const by = h - 76;
      ctx.beginPath();
      ctx.roundRect(bx, by, boxW, 46, 23);
      ctx.fill();
      ctx.fillStyle = '#FFF6B8';
      ctx.font = '600 13px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const sensors = [];
      if (state.settings && state.settings.tissueMic) sensors.push('Mic Crinkle');
      if (state.settings && state.settings.tissueAccel) sensors.push('Pounce Thump');
      const sensorLabel = sensors.length ? ` · ${sensors.join(' + ')} ON` : '';
      ctx.fillText(`Lay 1 sheet of tissue paper over screen & set brightness 100%${sensorLabel}`, w * 0.5, by + 23);
      ctx.restore();
    }
  }

  return {
    init,
    resize,
    update,
    draw,
    onPointerDown(x, y, state) {
      reactToPounce(x, y, state, 'touch');
      return true;
    },
    onPointerMove(x, y, px, py, state) {
      for (const o of orbs) {
        if (Math.hypot(o.x - x, o.y - y) < 75 * state.hitScale) {
          reactToPounce(x, y, state, 'touch');
          return true;
        }
      }
      return false;
    },
    onMissTap(x, y, state) {
      reactToPounce(x, y, state, 'touch');
      return true;
    },
  };
}
