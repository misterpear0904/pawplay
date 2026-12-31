/**
 * Window Sill ("Cat TV") — Propped Vertical Window Mode
 * Designed for propping the tablet upright against a wall, couch, or stand!
 * High-contrast sparrows and a bushy-tailed squirrel hop up onto a windowsill
 * from below, cock their heads, flick their tails, chirp directionally, and
 * fly/scramble away with realistic empty-window pauses between visits.
 */

function rand(min, max) {
  return min + Math.random() * (max - min);
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

export function createWindowGame() {
  let width = 800;
  let height = 600;
  let visitors = [];
  let feathers = [];
  let clouds = [];

  function sillY() {
    return height * 0.82;
  }

  function buildClouds() {
    clouds = Array.from({ length: 4 }, (_, i) => ({
      x: width * (0.15 + i * 0.26),
      y: height * (0.14 + (i % 2) * 0.12),
      r: rand(44, 78),
      speed: rand(5, 11),
    }));
  }

  function makeVisitor(idx) {
    const kind = idx === 1 ? 'squirrel' : Math.random() < 0.65 ? 'bird' : 'squirrel';
    const fromLeft = Math.random() < 0.5;
    const x = kind === 'bird'
      ? (fromLeft ? -60 : width + 60)
      : rand(width * 0.2, width * 0.8);
    const y = kind === 'bird' ? rand(height * 0.2, height * 0.5) : height + 50;
    return {
      id: idx,
      kind, // 'bird' | 'squirrel'
      x,
      y,
      targetX: rand(width * 0.2, width * 0.8),
      targetY: sillY(),
      facing: fromLeft ? 1 : -1,
      state: 'arrive', // empty | arrive | perch | hop | flee
      timer: 1.6,
      wingPhase: rand(0, Math.PI * 2),
      tailPhase: rand(0, Math.PI * 2),
      headTilt: 0,
      hopArc: 0,
      hopFromX: x,
      accent: idx === 0 ? '#38B6FF' : '#FFE44D',
    };
  }

  function respawnVisitor(v, state) {
    v.kind = Math.random() < 0.64 ? 'bird' : 'squirrel';
    const fromLeft = Math.random() < 0.5;
    v.facing = fromLeft ? 1 : -1;
    if (v.kind === 'bird') {
      v.x = fromLeft ? -70 : width + 70;
      v.y = rand(height * 0.14, height * 0.45);
      v.targetX = rand(width * 0.18, width * 0.82);
      v.targetY = sillY();
    } else {
      v.x = rand(width * 0.2, width * 0.8);
      v.y = height + 65;
      v.targetX = v.x;
      v.targetY = sillY();
    }
    v.state = 'arrive';
    v.timer = 1.6;
    const pan = state && state.stereoPan ? state.stereoPan(v.targetX) : 0;
    if (state && state.audio) {
      if (v.kind === 'bird') state.audio.playBirdChatter(true, pan);
      else state.audio.playSquirrelChatter(true, pan);
    }
  }

  function fleeVisitor(v, state, caught = false) {
    v.state = 'flee';
    v.timer = 1.2;
    const pan = state && state.stereoPan ? state.stereoPan(v.x) : 0;
    if (v.kind === 'bird') {
      v.targetX = v.x < width * 0.5 ? -100 : width + 100;
      v.targetY = rand(-60, height * 0.2);
      v.facing = v.targetX > v.x ? 1 : -1;
      if (caught) {
        for (let i = 0; i < 8; i += 1) {
          feathers.push({
            x: v.x,
            y: v.y - 16,
            vx: rand(-110, 110),
            vy: rand(-130, -30),
            rot: rand(0, Math.PI * 2),
            color: i % 2 === 0 ? v.accent : '#FFF5B8',
            life: 1.2,
            maxLife: 1.2,
          });
        }
      }
      if (state && state.audio) state.audio.playBirdChatter(false, pan);
    } else {
      v.targetX = v.x + rand(-80, 80);
      v.targetY = height + 90;
      if (state && state.audio) state.audio.playSquirrelChatter(false, pan);
    }
  }

  function init(ctx, state) {
    width = ctx.width;
    height = ctx.height;
    buildClouds();
    feathers = [];
    const count = state.players === 2 ? 2 : 1;
    visitors = Array.from({ length: count }, (_, i) => makeVisitor(i));
  }

  function resize(w, h) {
    width = w;
    height = h;
    for (const v of visitors) {
      if (v.state === 'perch') v.y = sillY();
    }
  }

  function update(dt, state) {
    const wanted = state.players === 2 ? 2 : 1;
    if (visitors.length !== wanted) {
      if (wanted === 2) visitors.push(makeVisitor(1));
      else visitors.length = 1;
    }

    for (const c of clouds) {
      c.x += c.speed * dt;
      if (c.x - c.r * 2 > width) c.x = -c.r * 2;
    }

    for (let i = feathers.length - 1; i >= 0; i -= 1) {
      const f = feathers[i];
      f.life -= dt;
      f.vy += 90 * dt;
      f.x += f.vx * dt + Math.sin(f.life * 9) * 28 * dt;
      f.y += f.vy * dt;
      f.rot += dt * 3;
      if (f.life <= 0) feathers.splice(i, 1);
    }

    const mult = state.speedFactor;
    const cam = state.camera;
    const puppet = state.puppet;
    const sy = sillY();

    for (let i = 0; i < visitors.length; i += 1) {
      const v = visitors[i];
      v.wingPhase += dt * (v.state === 'arrive' || v.state === 'flee' ? 28 : 4);
      v.tailPhase += dt * (v.kind === 'squirrel' ? 8.5 : 4.5);

      if (i === 0 && puppet && puppet.active && puppet.controlling) {
        if (puppet.hidden) {
          v.y = height + 100;
          continue;
        }
        if (!puppet.frozen) {
          const dx = puppet.x - v.x;
          if (Math.abs(dx) > 4) v.facing = dx > 0 ? 1 : -1;
          v.x += dx * Math.min(1, dt * 8);
          v.y += (Math.min(sy, puppet.y) - v.y) * Math.min(1, dt * 8);
          v.state = v.y < sy - 20 ? 'arrive' : 'perch';
        }
        continue;
      }

      // Red Light / Green Light: squirrel & bird freeze alertly when cat moves!
      if (cam && cam.active && cam.mode === 'redlight' && cam.isStalking && v.state === 'perch') {
        v.headTilt = -0.25;
        continue;
      }

      // Hover flinch spooks them off the sill!
      if (cam && cam.active && (cam.mode === 'hover' || cam.mode === 'mirror') && cam.hoverEvent && v.state === 'perch') {
        const hx = cam.hoverEvent.normX * width;
        const hy = cam.hoverEvent.normY * height;
        if (Math.hypot(v.x - hx, v.y - hy) < Math.min(width, height) * 0.36) {
          fleeVisitor(v, state, false);
          continue;
        }
      }

      v.timer -= dt * (v.state === 'empty' ? (state.idleBoost ? 1.6 : 1.0) : mult);

      if (v.state === 'empty') {
        if (v.timer <= 0) respawnVisitor(v, state);
      } else if (v.state === 'arrive') {
        const dx = v.targetX - v.x;
        const dy = v.targetY - v.y;
        const dist = Math.hypot(dx, dy);
        const spd = (v.kind === 'bird' ? 320 : 185) * mult;
        if (dist < 10) {
          v.x = v.targetX;
          v.y = sy;
          v.state = 'perch';
          v.timer = rand(1.4, 3.0);
        } else {
          v.x += (dx / dist) * spd * dt;
          v.y += (dy / dist) * spd * dt;
        }
      } else if (v.state === 'perch') {
        v.y = sy;
        // Quick bird head-cock / peck motion
        if (Math.random() < dt * 2.2) {
          v.headTilt = rand(-0.35, 0.45);
          if (Math.random() < 0.35) v.facing *= -1;
        }
        if (v.timer <= 0) {
          const r = Math.random();
          if (r < 0.52) {
            v.state = 'hop';
            v.hopFromX = v.x;
            v.hopArc = 0;
            v.targetX = clamp(v.x + rand(-180, 180), width * 0.14, width * 0.86);
            v.facing = v.targetX >= v.x ? 1 : -1;
            v.timer = 0.42;
            const pan = state.stereoPan ? state.stereoPan(v.x) : 0;
            if (state.audio && Math.random() < 0.55) {
              if (v.kind === 'bird') state.audio.playBirdChatter(true, pan);
              else state.audio.playSquirrelChatter(true, pan);
            }
          } else if (r < 0.8) {
            v.timer = rand(1.2, 2.4);
          } else {
            fleeVisitor(v, state, false);
          }
        }
      } else if (v.state === 'hop') {
        v.hopArc = Math.min(1, v.hopArc + dt * 2.7 * mult);
        v.x = v.hopFromX + (v.targetX - v.hopFromX) * v.hopArc;
        v.y = sy - Math.sin(v.hopArc * Math.PI) * (v.kind === 'bird' ? 38 : 26);
        if (v.hopArc >= 1) {
          v.x = v.targetX;
          v.y = sy;
          v.state = 'perch';
          v.timer = rand(1.1, 2.5);
        }
      } else if (v.state === 'flee') {
        const dx = v.targetX - v.x;
        const dy = v.targetY - v.y;
        const dist = Math.hypot(dx, dy);
        const spd = (v.kind === 'bird' ? 560 : 340) * mult;
        if (dist < 18 || v.timer <= 0) {
          v.state = 'empty';
          v.timer = rand(2.0, 3.8); // Empty window suspense!
        } else {
          v.x += (dx / dist) * spd * dt;
          v.y += (dy / dist) * spd * dt;
        }
      }
    }
  }

  function drawBird(ctx, v) {
    const flying = v.state === 'arrive' || v.state === 'flee' || v.y < sillY() - 8;
    ctx.save();
    ctx.translate(v.x, v.y - 22);
    ctx.scale(v.facing, 1);

    // Legs on sill
    if (!flying) {
      ctx.strokeStyle = '#1E242B';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-4, 10);
      ctx.lineTo(-4, 22);
      ctx.moveTo(4, 10);
      ctx.lineTo(5, 22);
      ctx.stroke();
    }

    // Tail feathers
    ctx.save();
    ctx.translate(-16, 4);
    ctx.rotate(-0.2 + Math.sin(v.tailPhase) * 0.14);
    ctx.fillStyle = '#1A2430';
    ctx.beginPath();
    ctx.moveTo(0, -3);
    ctx.lineTo(-24, -10);
    ctx.lineTo(-21, 3);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Plump body
    ctx.fillStyle = '#232F3D';
    ctx.beginPath();
    ctx.ellipse(0, 2, 22, 14, -0.1, 0, Math.PI * 2);
    ctx.fill();
    // Bright cat-visible breast patch
    ctx.fillStyle = '#FFF5B8';
    ctx.beginPath();
    ctx.ellipse(6, 5, 13, 9, -0.1, 0, Math.PI * 2);
    ctx.fill();

    // Wing (flapping when flying!)
    const flap = flying ? Math.sin(v.wingPhase) * 1.15 : 0;
    ctx.save();
    ctx.translate(-2, -1);
    ctx.rotate(flap);
    ctx.fillStyle = v.accent;
    ctx.beginPath();
    ctx.ellipse(-4, flying ? -14 : 1, 18, flying ? 10 : 8, flying ? -0.4 : 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Head + beak
    ctx.save();
    ctx.translate(15, -10);
    ctx.rotate(v.headTilt);
    ctx.fillStyle = '#1A2430';
    ctx.beginPath();
    ctx.arc(0, 0, 11.5, 0, Math.PI * 2);
    ctx.fill();
    // Crisp bright eye ring
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(4, -2, 3.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#080C10';
    ctx.beginPath();
    ctx.arc(4.8, -2, 1.8, 0, Math.PI * 2);
    ctx.fill();
    // Yellow beak
    ctx.fillStyle = '#FFE44D';
    ctx.beginPath();
    ctx.moveTo(10, -3);
    ctx.lineTo(22, 0);
    ctx.lineTo(10, 4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.restore();
  }

  function drawSquirrel(ctx, v) {
    ctx.save();
    ctx.translate(v.x, v.y - 24);
    ctx.scale(v.facing, 1);

    // Big flicking bushy S-curve tail (cat magnet!)
    const flick = Math.sin(v.tailPhase) * 0.28;
    ctx.save();
    ctx.translate(-16, 8);
    ctx.rotate(flick);
    ctx.strokeStyle = '#3A424D';
    ctx.lineWidth = 18;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-28, -4, -36, -42, -10, -52);
    ctx.stroke();
    ctx.strokeStyle = '#D8E3EC';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(-4, -4);
    ctx.bezierCurveTo(-24, -10, -30, -38, -11, -48);
    ctx.stroke();
    ctx.restore();

    // Body
    ctx.fillStyle = '#2B333E';
    ctx.beginPath();
    ctx.ellipse(0, 6, 22, 16, -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#E8EDF2';
    ctx.beginPath();
    ctx.ellipse(7, 9, 12, 10, -0.2, 0, Math.PI * 2);
    ctx.fill();

    // Head + perky ears
    ctx.save();
    ctx.translate(16, -10);
    ctx.rotate(v.headTilt * 0.7);
    ctx.fillStyle = '#2B333E';
    ctx.beginPath();
    ctx.ellipse(-6, -11, 4.5, 8, -0.2, 0, Math.PI * 2);
    ctx.ellipse(1, -11, 4.5, 8, 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(2, 0, 12, 10, 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(6, -2.5, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#080B0F';
    ctx.beginPath();
    ctx.arc(6.8, -2.5, 1.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5CE1FF';
    ctx.beginPath();
    ctx.arc(13.5, 1, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.restore();
  }

  function draw(ctx, w, h, state) {
    const windowTime = (state.settings && state.settings.windowTime) || 'day';
    const isDay = windowTime === 'day';

    const usedMirror = state.camera && state.camera.active && state.camera.mode === 'mirror'
      ? state.camera.drawMirrorBackdrop(ctx, w, h, 0.15)
      : false;

    if (!usedMirror) {
      const sky = ctx.createLinearGradient(0, 0, 0, h * 0.85);
      if (isDay) {
        sky.addColorStop(0, '#B9E2FA');
        sky.addColorStop(1, '#EEF6FA');
      } else {
        sky.addColorStop(0, '#0E213A');
        sky.addColorStop(1, '#29496B');
      }
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      // Soft drifting clouds
      ctx.fillStyle = isDay ? 'rgba(255, 255, 255, 0.72)' : 'rgba(150, 195, 235, 0.16)';
      for (const c of clouds) {
        ctx.beginPath();
        ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
        ctx.arc(c.x + c.r * 0.7, c.y + 6, c.r * 0.72, 0, Math.PI * 2);
        ctx.arc(c.x - c.r * 0.65, c.y + 8, c.r * 0.65, 0, Math.PI * 2);
        ctx.fill();
      }

      // Gently swaying upper tree branch silhouette
      const sway = Math.sin(state.time * 1.1) * 10;
      ctx.save();
      ctx.strokeStyle = isDay ? 'rgba(38, 52, 64, 0.36)' : 'rgba(8, 16, 28, 0.55)';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(w + 10, h * 0.16);
      ctx.quadraticCurveTo(w * 0.78, h * 0.22 + sway * 0.5, w * 0.62, h * 0.17 + sway);
      ctx.stroke();
      ctx.fillStyle = isDay ? 'rgba(56, 84, 72, 0.3)' : 'rgba(12, 26, 38, 0.55)';
      for (let i = 0; i < 6; i += 1) {
        ctx.beginPath();
        ctx.ellipse(w * (0.64 + i * 0.055), h * 0.18 + sway * (1 - i * 0.14) + (i % 2 ? 12 : -10), 18, 8, i * 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Draw visitors behind/on top of sill
    for (const v of visitors) {
      if (v.state === 'empty') continue;
      if (v.kind === 'bird') drawBird(ctx, v);
      else drawSquirrel(ctx, v);
    }

    // Floating startled feathers
    for (const f of feathers) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
      ctx.translate(f.x, f.y);
      ctx.rotate(f.rot);
      ctx.fillStyle = f.color;
      ctx.beginPath();
      ctx.ellipse(0, 0, 10, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Wooden windowsill ledge at bottom
    const sy = sillY();
    ctx.fillStyle = isDay ? '#4B3C32' : '#161C24';
    ctx.fillRect(0, sy, w, h - sy);
    ctx.fillStyle = isDay ? '#6B5647' : '#253140';
    ctx.fillRect(0, sy, w, 10);
  }

  function tryCatch(x, y, state, px, py) {
    const hitR = 62 * state.hitScale;
    let hit = false;
    for (const v of visitors) {
      if (v.state === 'empty' || v.state === 'flee') continue;
      const vx = v.x;
      const vy = v.y - 24;
      const d = px !== undefined
        ? state.distToSegment(vx, vy, px, py, x, y)
        : Math.hypot(vx - x, vy - y);
      if (d <= hitR) {
        hit = true;
        state.registerCatch(vx, vy, '#FFE44D', '#5CE1FF');
        fleeVisitor(v, state, true);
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
      for (const v of visitors) {
        if (v.state === 'empty') {
          v.timer = Math.min(v.timer, 0.35);
        } else if (v.state === 'perch') {
          fleeVisitor(v, state, false);
        }
      }
      if (state.audio) state.audio.playBirdChatter(true, state.stereoPan ? state.stereoPan(x) : 0);
      return true;
    },
  };
}
