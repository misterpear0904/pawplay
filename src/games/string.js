/**
 * Escaping String — Object Permanence & Slow Edge Disappearance
 * Mimics a real shoelace or yarn tail being pulled millimeter-by-millimeter
 * off the physical edge of the tablet, triggering cats to chase and look behind it.
 */

function rand(min, max) {
  return min + Math.random() * (max - min);
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

const SEGMENTS = 28;
const SEG_LEN = 12;

export function createStringGame() {
  let width = 800;
  let height = 600;
  let cord = null;

  function pickEdgePoint() {
    const side = Math.floor(Math.random() * 4);
    if (side === 0) return { x: -16, y: rand(height * 0.2, height * 0.8), inAngle: rand(-0.35, 0.35), side };
    if (side === 1) return { x: width + 16, y: rand(height * 0.2, height * 0.8), inAngle: Math.PI + rand(-0.35, 0.35), side };
    if (side === 2) return { x: rand(width * 0.2, width * 0.8), y: -16, inAngle: Math.PI * 0.5 + rand(-0.35, 0.35), side };
    return { x: rand(width * 0.2, width * 0.8), y: height + 16, inAngle: -Math.PI * 0.5 + rand(-0.35, 0.35), side };
  }

  function buildCord() {
    const edge = pickEdgePoint();
    const nodes = Array.from({ length: SEGMENTS }, (_, i) => ({
      x: edge.x - Math.cos(edge.inAngle) * i * SEG_LEN,
      y: edge.y - Math.sin(edge.inAngle) * i * SEG_LEN,
    }));
    cord = {
      nodes,
      edge,
      state: 'peek', // empty | peek | pause | creep | escape | yank
      timer: 1.4,
      headX: edge.x,
      headY: edge.y,
      angle: edge.inAngle,
      targetX: width * 0.5,
      targetY: height * 0.5,
      twitchTimer: 0.6,
      pullTugPhase: 0,
      pinnedFlash: 0,
    };
    enterState('peek', null);
  }

  function placeCordOutsideEdge(edge) {
    cord.edge = edge;
    cord.headX = edge.x;
    cord.headY = edge.y;
    cord.angle = edge.inAngle;
    for (let i = 0; i < SEGMENTS; i += 1) {
      cord.nodes[i].x = edge.x - Math.cos(edge.inAngle) * i * SEG_LEN;
      cord.nodes[i].y = edge.y - Math.sin(edge.inAngle) * i * SEG_LEN;
    }
  }

  function enterState(next, state) {
    cord.state = next;
    const pan = state && state.stereoPan ? state.stereoPan(cord.headX) : 0;
    if (next === 'empty') {
      cord.timer = rand(1.9, 3.6); // Screen completely empty -> builds curiosity!
    } else if (next === 'peek') {
      const edge = pickEdgePoint();
      placeCordOutsideEdge(edge);
      const pokeDist = rand(55, 105);
      cord.targetX = clamp(edge.x + Math.cos(edge.inAngle) * pokeDist, 32, width - 32);
      cord.targetY = clamp(edge.y + Math.sin(edge.inAngle) * pokeDist, 32, height - 32);
      cord.timer = rand(1.5, 2.6);
      if (state && state.audio) state.audio.playFabricRustle(state.stereoPan ? state.stereoPan(cord.targetX) : 0);
    } else if (next === 'creep') {
      const dist = rand(130, Math.min(width, height) * 0.48);
      const a = Math.atan2(height * 0.5 - cord.headY, width * 0.5 - cord.headX) + rand(-0.65, 0.65);
      cord.targetX = clamp(cord.headX + Math.cos(a) * dist, 75, width - 75);
      cord.targetY = clamp(cord.headY + Math.sin(a) * dist, 75, height - 75);
      cord.timer = rand(1.8, 3.2);
    } else if (next === 'pause') {
      cord.timer = rand(1.4, 3.2);
      cord.twitchTimer = rand(0.45, 1.1);
    } else if (next === 'escape') {
      // Pulls slowly back out the edge it entered from (or nearest edge!)
      cord.timer = 9.0;
      cord.pullTugPhase = 0;
      if (state && state.audio) state.audio.playFabricRustle(pan);
    } else if (next === 'yank') {
      cord.timer = 0.7;
      if (state && state.audio) state.audio.playStringWhip(pan);
    }
  }

  function solveChainFromHead() {
    cord.nodes[0].x = cord.headX;
    cord.nodes[0].y = cord.headY;
    for (let i = 1; i < SEGMENTS; i += 1) {
      const prev = cord.nodes[i - 1];
      const cur = cord.nodes[i];
      const dx = cur.x - prev.x;
      const dy = cur.y - prev.y;
      const d = Math.hypot(dx, dy) || 0.001;
      cur.x = prev.x + (dx / d) * SEG_LEN;
      cur.y = prev.y + (dy / d) * SEG_LEN;
    }
  }

  function pullChainFromTail(tx, ty) {
    const last = SEGMENTS - 1;
    cord.nodes[last].x = tx;
    cord.nodes[last].y = ty;
    for (let i = last - 1; i >= 0; i -= 1) {
      const next = cord.nodes[i + 1];
      const cur = cord.nodes[i];
      const dx = cur.x - next.x;
      const dy = cur.y - next.y;
      const d = Math.hypot(dx, dy) || 0.001;
      cur.x = next.x + (dx / d) * SEG_LEN;
      cur.y = next.y + (dy / d) * SEG_LEN;
    }
    cord.headX = cord.nodes[0].x;
    cord.headY = cord.nodes[0].y;
  }

  function isCompletelyOffscreen() {
    const pad = 22;
    return cord.nodes.every((n) => n.x < -pad || n.x > width + pad || n.y < -pad || n.y > height + pad);
  }

  function init(ctx) {
    width = ctx.width;
    height = ctx.height;
    buildCord();
  }

  function resize(w, h) {
    width = w;
    height = h;
  }

  function update(dt, state) {
    if (!cord) buildCord();
    const mult = state.speedFactor;
    const cam = state.camera;
    const puppet = state.puppet;

    if (cord.pinnedFlash > 0) cord.pinnedFlash = Math.max(0, cord.pinnedFlash - dt * 2.5);

    // Direct Human Puppet Steering
    if (puppet && puppet.active && puppet.controlling) {
      if (puppet.hidden) {
        const pullAngle = cord.edge.inAngle + Math.PI;
        const tail = cord.nodes[SEGMENTS - 1];
        pullChainFromTail(tail.x + Math.cos(pullAngle) * 420 * dt, tail.y + Math.sin(pullAngle) * 420 * dt);
        return;
      }
      if (!puppet.frozen) {
        const dx = puppet.x - cord.headX;
        const dy = puppet.y - cord.headY;
        const rate = puppet.dartPulse > 0 ? 15 : 8.5;
        cord.headX += dx * Math.min(1, dt * rate);
        cord.headY += dy * Math.min(1, dt * rate);
        solveChainFromHead();
      } else if (puppet.twitchPulse > 0) {
        cord.headX += Math.sin(state.time * 40) * 3.5;
        cord.headY += Math.cos(state.time * 36) * 3.5;
        solveChainFromHead();
      }
      return;
    }

    // Camera Red-Light / Green-Light: freeze dead still when cat stalks!
    if (cam && cam.active && cam.mode === 'redlight' && cam.isStalking && cord.state !== 'empty') {
      return;
    }

    // Camera Hover Flinch: start pulling away when a paw looms!
    if (cam && cam.active && (cam.mode === 'hover' || cam.mode === 'mirror') && cam.hoverEvent && (cord.state === 'pause' || cord.state === 'peek')) {
      const hx = cam.hoverEvent.normX * width;
      const hy = cam.hoverEvent.normY * height;
      if (Math.hypot(cord.headX - hx, cord.headY - hy) < Math.min(width, height) * 0.35) {
        enterState('escape', state);
      }
    }

    cord.timer -= dt * (cord.state === 'empty' ? (state.idleBoost ? 1.6 : 1.0) : mult);

    if (cord.state === 'empty') {
      if (cord.timer <= 0) enterState('peek', state);
    } else if (cord.state === 'peek') {
      const dx = cord.targetX - cord.headX;
      const dy = cord.targetY - cord.headY;
      const dist = Math.hypot(dx, dy);
      if (dist > 4) {
        const spd = 68 * mult;
        cord.headX += (dx / dist) * Math.min(dist, spd * dt);
        cord.headY += (dy / dist) * Math.min(dist, spd * dt);
        solveChainFromHead();
      } else {
        // Tiny millimeter tease twitch at the edge
        cord.twitchTimer -= dt;
        if (cord.twitchTimer <= 0) {
          cord.twitchTimer = rand(0.55, 1.1);
          const perp = cord.edge.inAngle + Math.PI * 0.5;
          const j = rand(-8, 8);
          cord.headX += Math.cos(perp) * j;
          cord.headY += Math.sin(perp) * j;
          solveChainFromHead();
        }
      }
      if (cord.timer <= 0) {
        enterState(Math.random() < 0.72 ? 'creep' : 'escape', state);
      }
    } else if (cord.state === 'creep') {
      const dx = cord.targetX - cord.headX;
      const dy = cord.targetY - cord.headY;
      const dist = Math.hypot(dx, dy);
      if (dist > 6 && cord.timer > 0) {
        const wave = Math.sin(state.time * 5.2) * 0.38;
        const moveAngle = Math.atan2(dy, dx) + wave;
        const spd = 95 * mult;
        cord.headX += Math.cos(moveAngle) * spd * dt;
        cord.headY += Math.sin(moveAngle) * spd * dt;
        solveChainFromHead();
      } else {
        enterState('pause', state);
      }
    } else if (cord.state === 'pause') {
      cord.twitchTimer -= dt;
      if (cord.twitchTimer <= 0) {
        cord.twitchTimer = rand(0.65, 1.35);
        cord.headX += rand(-7, 7);
        cord.headY += rand(-7, 7);
        solveChainFromHead();
      }
      if (cord.timer <= 0) {
        enterState(Math.random() < 0.7 ? 'escape' : 'creep', state);
      }
    } else if (cord.state === 'escape') {
      // Millimeter-by-millimeter jerky tug off the physical screen edge!
      cord.pullTugPhase += dt * 3.8 * mult;
      const tugPulse = Math.max(0.08, Math.pow(Math.max(0, Math.sin(cord.pullTugPhase)), 2));
      const pullAngle = cord.edge.inAngle + Math.PI;
      const tail = cord.nodes[SEGMENTS - 1];
      const pullSpeed = (18 + tugPulse * 95) * mult;
      pullChainFromTail(
        tail.x + Math.cos(pullAngle) * pullSpeed * dt,
        tail.y + Math.sin(pullAngle) * pullSpeed * dt
      );
      if (isCompletelyOffscreen() || cord.timer <= 0) {
        enterState('empty', state);
      }
    } else if (cord.state === 'yank') {
      const pullAngle = cord.edge.inAngle + Math.PI;
      const tail = cord.nodes[SEGMENTS - 1];
      const pullSpeed = 520 * mult;
      pullChainFromTail(
        tail.x + Math.cos(pullAngle) * pullSpeed * dt,
        tail.y + Math.sin(pullAngle) * pullSpeed * dt
      );
      if (isCompletelyOffscreen() || cord.timer <= 0) {
        enterState('empty', state);
      }
    }
  }

  function draw(ctx, w, h, state) {
    const surface = (state.settings && state.settings.stringSurface) || 'light';
    const style = (state.settings && state.settings.stringStyle) || 'shoelace';
    const isLight = surface === 'light';

    const usedMirror = state.camera && state.camera.active && state.camera.mode === 'mirror'
      ? state.camera.drawMirrorBackdrop(ctx, w, h, 0.14)
      : false;

    if (!usedMirror) {
      ctx.fillStyle = isLight ? '#EFEAE0' : '#11151C';
      ctx.fillRect(0, 0, w, h);

      // Subtle floorboard planks for tactile realism
      ctx.strokeStyle = isLight ? 'rgba(60, 48, 30, 0.05)' : 'rgba(255, 255, 255, 0.03)';
      ctx.lineWidth = 1;
      const step = Math.max(64, Math.floor(h / 7));
      for (let y = step; y < h; y += step) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
    }

    if (!cord || cord.state === 'empty') return;

    const cordMain = isLight ? '#1F2937' : '#F4F1D6';
    const cordWeave = isLight ? '#3B82F6' : '#FFE44D';
    const agletColor = isLight ? '#0F172A' : '#5CE1FF';

    // Soft drop shadow
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cord.nodes[0].x + 3, cord.nodes[0].y + 5);
    for (let i = 1; i < SEGMENTS; i += 1) {
      ctx.lineTo(cord.nodes[i].x + 3, cord.nodes[i].y + 5);
    }
    ctx.strokeStyle = isLight ? 'rgba(20, 24, 30, 0.18)' : 'rgba(0, 0, 0, 0.5)';
    ctx.lineWidth = style === 'yarn' ? 12 : 10;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.restore();

    // Main cord body
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cord.nodes[0].x, cord.nodes[0].y);
    for (let i = 1; i < SEGMENTS - 1; i += 1) {
      const mx = (cord.nodes[i].x + cord.nodes[i + 1].x) * 0.5;
      const my = (cord.nodes[i].y + cord.nodes[i + 1].y) * 0.5;
      ctx.quadraticCurveTo(cord.nodes[i].x, cord.nodes[i].y, mx, my);
    }
    ctx.lineTo(cord.nodes[SEGMENTS - 1].x, cord.nodes[SEGMENTS - 1].y);

    ctx.strokeStyle = cordMain;
    ctx.lineWidth = style === 'yarn' ? 11 : 9;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Braided texture dash
    ctx.strokeStyle = cordWeave;
    ctx.lineWidth = style === 'yarn' ? 3.5 : 2.6;
    ctx.setLineDash(style === 'yarn' ? [4, 7] : [7, 7]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Tip: crisp aglet (shoelace) or frayed tassel (yarn)
    const tip = cord.nodes[0];
    const neck = cord.nodes[1];
    const tipAngle = Math.atan2(tip.y - neck.y, tip.x - neck.x);

    ctx.translate(tip.x, tip.y);
    ctx.rotate(tipAngle);
    if (style === 'yarn') {
      ctx.strokeStyle = cordWeave;
      ctx.lineWidth = 2.2;
      for (let t = -2; t <= 2; t += 1) {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(14 + Math.abs(t) * -1.5, t * 4.2);
        ctx.stroke();
      }
      ctx.fillStyle = cordMain;
      ctx.beginPath();
      ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Plastic shoelace aglet
      ctx.fillStyle = agletColor;
      ctx.beginPath();
      ctx.roundRect(-2, -4.5, 20, 9, 4);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.globalAlpha = 0.5;
      ctx.fillRect(2, -2.5, 13, 2);
    }
    ctx.restore();
  }

  function tryCatch(x, y, state, px, py) {
    if (!cord || cord.state === 'empty' || cord.state === 'yank') return false;
    const hitR = 46 * state.hitScale;
    // Catchable along the first 16 segments (the visible active tail/tip!)
    for (let i = 0; i < Math.min(18, SEGMENTS - 1); i += 1) {
      const a = cord.nodes[i];
      const b = cord.nodes[i + 1];
      const d = px !== undefined
        ? Math.min(
            state.distToSegment(a.x, a.y, px, py, x, y),
            state.distToSegment(x, y, a.x, a.y, b.x, b.y)
          )
        : state.distToSegment(x, y, a.x, a.y, b.x, b.y);
      if (d <= hitR) {
        cord.pinnedFlash = 1;
        state.registerCatch(a.x, a.y, '#FFE44D', '#5CE1FF');
        enterState('yank', state);
        return true;
      }
    }
    return false;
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
      if (!cord) return false;
      if (cord.state === 'empty') {
        cord.timer = Math.min(cord.timer, 0.35);
      } else if (cord.state === 'pause' || cord.state === 'peek') {
        enterState('escape', state);
      }
      if (state.audio) state.audio.playFabricRustle(state.stereoPan ? state.stereoPan(x) : 0);
      return true;
    },
  };
}
