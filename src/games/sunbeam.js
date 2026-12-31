/**
 * Sunbeam Reflection — Shimmering Watch-Face / Mirror Caustic Light
 * Recreates the irresistible dancing sunlight reflection on a dim floor or wall,
 * with realistic micro-tremor shimmer, sudden wrist-flick snaps, cloud fade-outs,
 * and prismatic shard bursts when swatted.
 */

function rand(min, max) {
  return min + Math.random() * (max - min);
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

export function createSunbeamGame() {
  let width = 800;
  let height = 600;
  let beams = [];
  let shards = [];

  function makeBeam(i, total) {
    return {
      id: i,
      x: width * (total === 2 ? (i === 0 ? 0.32 : 0.68) : 0.5),
      y: height * 0.5,
      targetX: width * 0.5,
      targetY: height * 0.5,
      angle: rand(0, Math.PI),
      scaleX: 1.25,
      scaleY: 0.72,
      alpha: 1,
      state: 'drift', // drift | shiver | snap | cloud
      timer: rand(1.6, 3.2),
      shimmerPhase: rand(0, Math.PI * 2),
      cloudCycle: 0,
    };
  }

  function enterState(b, next, state) {
    b.state = next;
    const pad = 70;
    if (next === 'drift') {
      b.targetX = clamp(b.x + rand(-240, 240), pad, width - pad);
      b.targetY = clamp(b.y + rand(-190, 190), pad, height - pad);
      b.timer = rand(1.5, 3.0);
    } else if (next === 'shiver') {
      b.timer = rand(1.4, 3.1);
    } else if (next === 'snap') {
      b.targetX = rand(pad, width - pad);
      b.targetY = rand(pad, height - pad);
      b.angle = rand(0, Math.PI);
      b.timer = 0.28;
      if (state && state.audio) state.audio.playSunShimmer(state.stereoPan ? state.stereoPan(b.targetX) : 0);
    } else if (next === 'cloud') {
      // Cloud passes over sun -> complete fade-out builds curiosity before flashing back!
      b.timer = rand(2.2, 3.6);
      b.targetX = rand(pad, width - pad);
      b.targetY = rand(pad, height - pad);
    }
  }

  function init(ctx, state) {
    width = ctx.width;
    height = ctx.height;
    shards = [];
    const count = state.players === 2 ? 2 : 1;
    beams = Array.from({ length: count }, (_, i) => {
      const b = makeBeam(i, count);
      enterState(b, 'drift', state);
      return b;
    });
  }

  function resize(w, h) {
    width = w;
    height = h;
  }

  function spawnPrismShards(x, y) {
    const colors = ['#FFFFFF', '#FFE44D', '#5CE1FF', '#FFF6B8'];
    for (let i = 0; i < 12; i += 1) {
      const a = (Math.PI * 2 * i) / 12 + rand(-0.2, 0.2);
      const spd = rand(100, 240);
      shards.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        rot: a,
        size: rand(7, 15),
        color: colors[i % colors.length],
        life: 0.55,
        maxLife: 0.55,
      });
    }
  }

  function update(dt, state) {
    const wanted = state.players === 2 ? 2 : 1;
    if (beams.length !== wanted) {
      if (wanted === 2) beams.push(makeBeam(1, 2));
      else beams.length = 1;
    }

    for (let i = shards.length - 1; i >= 0; i -= 1) {
      const s = shards[i];
      s.life -= dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vx *= Math.pow(0.12, dt);
      s.vy *= Math.pow(0.12, dt);
      if (s.life <= 0) shards.splice(i, 1);
    }

    const mult = state.speedFactor;
    const cam = state.camera;
    const puppet = state.puppet;

    for (let i = 0; i < beams.length; i += 1) {
      const b = beams[i];
      b.shimmerPhase += dt * 11;

      if (i === 0 && puppet && puppet.active && puppet.controlling) {
        if (puppet.hidden) {
          b.alpha = Math.max(0, b.alpha - dt * 5);
          continue;
        }
        b.alpha = Math.min(1, b.alpha + dt * 5);
        if (!puppet.frozen) {
          const rate = puppet.dartPulse > 0 ? 18 : 9;
          b.x += (puppet.x - b.x) * Math.min(1, dt * rate);
          b.y += (puppet.y - b.y) * Math.min(1, dt * rate);
        }
        continue;
      }

      if (cam && cam.active && cam.mode === 'redlight' && cam.isStalking && b.state !== 'cloud') {
        b.state = 'shiver';
        continue;
      }

      if (cam && cam.active && (cam.mode === 'hover' || cam.mode === 'mirror') && cam.hoverEvent && b.state !== 'cloud') {
        const hx = cam.hoverEvent.normX * width;
        const hy = cam.hoverEvent.normY * height;
        if (Math.hypot(b.x - hx, b.y - hy) < Math.min(width, height) * 0.34) {
          enterState(b, 'snap', state);
        }
      }

      b.timer -= dt * (b.state === 'cloud' ? (state.idleBoost ? 1.5 : 1.0) : mult);

      if (b.state === 'cloud') {
        b.alpha = Math.max(0, b.alpha - dt * 2.4);
        if (b.timer <= 0) {
          b.x = b.targetX;
          b.y = b.targetY;
          enterState(b, 'shiver', state);
        }
      } else {
        b.alpha = Math.min(1, b.alpha + dt * 3.8);
        if (b.state === 'drift') {
          const dx = b.targetX - b.x;
          const dy = b.targetY - b.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 10 || b.timer <= 0) {
            b.cloudCycle += 1;
            if (b.cloudCycle >= 5 && Math.random() < 0.5) {
              b.cloudCycle = 0;
              enterState(b, 'cloud', state);
            } else {
              enterState(b, Math.random() < 0.45 ? 'shiver' : 'snap', state);
            }
          } else {
            const spd = 110 * mult;
            b.x += (dx / dist) * Math.min(dist, spd * dt);
            b.y += (dy / dist) * Math.min(dist, spd * dt);
            b.angle += dt * 0.25;
          }
        } else if (b.state === 'shiver') {
          // Organic hand-held watch-face micro tremor
          if (b.timer <= 0) {
            enterState(b, Math.random() < 0.55 ? 'snap' : 'drift', state);
          }
        } else if (b.state === 'snap') {
          b.x += (b.targetX - b.x) * Math.min(1, dt * 15 * mult);
          b.y += (b.targetY - b.y) * Math.min(1, dt * 15 * mult);
          if (b.timer <= 0) enterState(b, 'shiver', state);
        }
      }
    }
  }

  function draw(ctx, w, h, state) {
    const usedMirror = state.camera && state.camera.active && state.camera.mode === 'mirror'
      ? state.camera.drawMirrorBackdrop(ctx, w, h, 0.35)
      : false;

    if (!usedMirror) {
      // Muted dim afternoon floor/wall gradient so the caustic sunbeam pops intensely
      const bgGrad = ctx.createLinearGradient(0, 0, w, h);
      bgGrad.addColorStop(0, '#141920');
      bgGrad.addColorStop(1, '#1B1F24');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      // Faint diagonal window blind shadow bands
      ctx.save();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
      for (let i = -2; i < 8; i += 1) {
        ctx.beginPath();
        const x0 = i * (w / 5);
        ctx.moveTo(x0, 0);
        ctx.lineTo(x0 + w * 0.08, 0);
        ctx.lineTo(x0 - w * 0.12, h);
        ctx.lineTo(x0 - w * 0.2, h);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    for (const b of beams) {
      if (b.alpha <= 0.01) continue;
      const tremorX = Math.sin(b.shimmerPhase * 1.7) * 3.5 + Math.cos(b.shimmerPhase * 2.9) * 1.8;
      const tremorY = Math.cos(b.shimmerPhase * 1.3) * 3.2;
      const cx = b.x + tremorX;
      const cy = b.y + tremorY;

      ctx.save();
      ctx.globalAlpha = b.alpha;
      ctx.globalCompositeOperation = 'lighter';
      ctx.translate(cx, cy);
      ctx.rotate(b.angle + Math.sin(b.shimmerPhase * 0.4) * 0.12);

      // Soft ambient light pool
      const halo = ctx.createRadialGradient(0, 0, 6, 0, 0, 74);
      halo.addColorStop(0, 'rgba(255, 250, 220, 0.65)');
      halo.addColorStop(0.5, 'rgba(255, 232, 120, 0.22)');
      halo.addColorStop(1, 'rgba(92, 225, 255, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.ellipse(0, 0, 76, 48, 0, 0, Math.PI * 2);
      ctx.fill();

      // Prismatic cyan & gold dispersion rims
      ctx.fillStyle = 'rgba(92, 225, 255, 0.48)';
      ctx.beginPath();
      ctx.ellipse(-6, -3, 30, 17, 0.12, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(255, 230, 88, 0.55)';
      ctx.beginPath();
      ctx.ellipse(6, 3, 30, 17, -0.1, 0, Math.PI * 2);
      ctx.fill();

      // Crisp specular diamond/oval watch-face core
      ctx.fillStyle = 'rgba(255, 255, 250, 0.96)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 24 + Math.sin(b.shimmerPhase) * 2.5, 13.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Prism refraction shards
    for (const s of shards) {
      const t = s.life / s.maxLife;
      ctx.save();
      ctx.globalAlpha = t * 0.9;
      ctx.translate(s.x, s.y);
      ctx.rotate(s.rot);
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.moveTo(s.size, 0);
      ctx.lineTo(0, s.size * 0.38);
      ctx.lineTo(-s.size * 0.6, 0);
      ctx.lineTo(0, -s.size * 0.38);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  function tryCatch(x, y, state, px, py) {
    const hitR = 54 * state.hitScale;
    let hit = false;
    for (const b of beams) {
      if (b.alpha < 0.25) continue;
      const d = px !== undefined
        ? state.distToSegment(b.x, b.y, px, py, x, y)
        : Math.hypot(b.x - x, b.y - y);
      if (d <= hitR) {
        hit = true;
        spawnPrismShards(b.x, b.y);
        state.registerCatch(b.x, b.y, '#FFFFFF', '#5CE1FF');
        enterState(b, 'snap', state);
      }
    }
    return hit;
  }

  return {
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
      for (const b of beams) {
        if (b.state === 'cloud') {
          b.timer = 0.2;
        } else {
          b.targetX = clamp(x + rand(-110, 110), 60, width - 60);
          b.targetY = clamp(y + rand(-110, 110), 60, height - 60);
          b.state = 'snap';
          b.timer = 0.25;
        }
      }
      if (state.audio) state.audio.playSunShimmer(state.stereoPan ? state.stereoPan(x) : 0);
      return true;
    },
  };
}
