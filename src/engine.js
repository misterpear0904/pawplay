/**
 * PawPlay — Core Canvas Engine, Multi-Touch Input, Shuffle Scheduler & Wind-Down Timer.
 */
import { SPEED_MULTIPLIERS, GAME_MAP } from './config.js';
import { createMouseGame } from './games/mouse.js';
import { createKoiGame } from './games/koi.js';
import { createLaserGame } from './games/laser.js';
import { createBugsGame } from './games/bugs.js';
import { createRibbonGame } from './games/ribbon.js';
import { createButterflyGame } from './games/butterfly.js';
import { createPeekabooGame } from './games/peekaboo.js';

function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  if (dx === 0 && dy === 0) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function createGameRegistry() {
  return {
    mouse: createMouseGame(),
    koi: createKoiGame(),
    laser: createLaserGame(),
    bugs: createBugsGame(),
    ribbon: createRibbonGame(),
    butterfly: createButterflyGame(),
    peekaboo: createPeekabooGame(),
  };
}

export class GameEngine {
  constructor(canvas, audio, settings, callbacks) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.audio = audio;
    this.settings = settings;
    this.callbacks = callbacks || {};

    this.games = createGameRegistry();
    this.currentGameId = settings.enabledGames[0] || 'mouse';
    this.currentGame = this.games[this.currentGameId];

    this.running = false;
    this.paused = false;
    this.rafId = null;
    this.lastFrame = 0;
    this.time = 0;

    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.dpr = 1;

    this.pointers = new Map(); // pointerId -> { x, y }
    this.particles = [];
    this.pawRipples = [];
    this.fadeAlpha = 0;
    this.fadePhase = null; // null | 'out' | 'in'
    this.pendingGameId = null;

    this.shuffleElapsed = 0;
    this.sessionElapsed = 0;
    this.sessionCatches = 0;
    this.lastInteractionAt = 0;
    this.lastIdleChirpAt = 0;

    this._onPointerDown = this._onPointerDown.bind(this);
    this._onPointerMove = this._onPointerMove.bind(this);
    this._onPointerUp = this._onPointerUp.bind(this);
    this._onResize = this._onResize.bind(this);
    this._tick = this._tick.bind(this);

    this.sharedState = {
      time: 0,
      players: settings.players,
      speedFactor: 1,
      idleBoost: 0,
      audio: this.audio,
      distToSegment,
      registerCatch: (x, y, colorA, colorB) => this._registerCatch(x, y, colorA, colorB),
    };
  }

  attach() {
    this.canvas.addEventListener('pointerdown', this._onPointerDown, { passive: false });
    this.canvas.addEventListener('pointermove', this._onPointerMove, { passive: false });
    this.canvas.addEventListener('pointerup', this._onPointerUp);
    this.canvas.addEventListener('pointercancel', this._onPointerUp);
    window.addEventListener('resize', this._onResize);
    this._onResize();
  }

  detach() {
    this.stop();
    this.canvas.removeEventListener('pointerdown', this._onPointerDown);
    this.canvas.removeEventListener('pointermove', this._onPointerMove);
    this.canvas.removeEventListener('pointerup', this._onPointerUp);
    this.canvas.removeEventListener('pointercancel', this._onPointerUp);
    window.removeEventListener('resize', this._onResize);
  }

  _onResize() {
    const rect = this.canvas.getBoundingClientRect();
    this.width = Math.max(200, Math.floor(rect.width || window.innerWidth));
    this.height = Math.max(200, Math.floor(rect.height || window.innerHeight));
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    if (this.currentGame) this.currentGame.resize(this.width, this.height);
  }

  updateSettings(settings) {
    this.settings = settings;
    this.sharedState.players = settings.players;
    this.audio.setMode(settings.soundMode);
    this.audio.setVolume(settings.volume);
  }

  start(gameId) {
    this.updateSettings(this.settings);
    this.audio.unlock();
    this._onResize();
    this.sessionElapsed = 0;
    this.sessionCatches = 0;
    this.shuffleElapsed = 0;
    this.lastInteractionAt = this.time;
    this.particles = [];
    this.pawRipples = [];
    this.fadeAlpha = 0;
    this.fadePhase = null;
    this.paused = false;

    const chosen = gameId && this.games[gameId] ? gameId : this._pickNextGame(true);
    this._activateGame(chosen);

    if (!this.running) {
      this.running = true;
      this.lastFrame = performance.now();
      this.rafId = requestAnimationFrame(this._tick);
    }
  }

  stop() {
    this.running = false;
    this.paused = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.pointers.clear();
  }

  setPaused(paused) {
    this.paused = paused;
    if (!paused) {
      this.lastFrame = performance.now();
    }
  }

  _activateGame(gameId) {
    this.currentGameId = gameId;
    this.currentGame = this.games[gameId];
    this.shuffleElapsed = 0;
    this.particles = [];
    this.currentGame.init({ width: this.width, height: this.height }, this.sharedState);
    if (this.callbacks.onGameChange) {
      this.callbacks.onGameChange(gameId, GAME_MAP[gameId]);
    }
  }

  _pickNextGame(allowCurrent = false) {
    const pool = this.settings.enabledGames.filter((id) => this.games[id]);
    if (pool.length === 0) return 'mouse';
    if (pool.length === 1) return pool[0];
    const choices = allowCurrent ? pool : pool.filter((id) => id !== this.currentGameId);
    const list = choices.length > 0 ? choices : pool;
    return list[Math.floor(Math.random() * list.length)];
  }

  switchGame(gameId, immediate = false) {
    const target = gameId && this.games[gameId] ? gameId : this._pickNextGame(false);
    if (immediate || !this.running) {
      this._activateGame(target);
      return;
    }
    this.pendingGameId = target;
    this.fadePhase = 'out';
    this.audio.playRustle(true);
  }

  nextRandomGame(immediate = false) {
    this.switchGame(this._pickNextGame(false), immediate);
  }

  getRemainingShuffleSeconds() {
    if (!this.settings.shuffleMinutes || this.settings.enabledGames.length < 2) return null;
    return Math.max(0, this.settings.shuffleMinutes * 60 - this.shuffleElapsed);
  }

  getRemainingSessionSeconds() {
    if (this.settings.sessionMode === 'continuous' || !this.settings.windDownMinutes) return null;
    return Math.max(0, this.settings.windDownMinutes * 60 - this.sessionElapsed);
  }

  isCoolingDown() {
    const rem = this.getRemainingSessionSeconds();
    if (rem === null) return false;
    const total = this.settings.windDownMinutes * 60;
    const windowSec = Math.min(60, total);
    return rem > 0 && rem <= windowSec;
  }

  _getCanvasCoords(ev) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: ev.clientX - rect.left,
      y: ev.clientY - rect.top,
    };
  }

  _onPointerDown(ev) {
    if (ev.cancelable) ev.preventDefault();
    this.audio.unlock();
    if (!this.running || this.paused) return;
    const { x, y } = this._getCanvasCoords(ev);
    this.pointers.set(ev.pointerId, { x, y });
    this.lastInteractionAt = this.time;
    this._addPawRipple(x, y);
    if (this.currentGame) {
      this.currentGame.onPointerDown(x, y, this.sharedState);
    }
  }

  _onPointerMove(ev) {
    if (!this.running || this.paused) return;
    const prev = this.pointers.get(ev.pointerId);
    if (!prev) return;
    if (ev.cancelable) ev.preventDefault();
    const { x, y } = this._getCanvasCoords(ev);
    this.pointers.set(ev.pointerId, { x, y });
    this.lastInteractionAt = this.time;
    if (this.currentGame) {
      this.currentGame.onPointerMove(x, y, prev.x, prev.y, this.sharedState);
    }
  }

  _onPointerUp(ev) {
    this.pointers.delete(ev.pointerId);
  }

  _addPawRipple(x, y) {
    this.pawRipples.push({ x, y, r: 10, maxR: 54, life: 0.42, maxLife: 0.42 });
    if (this.pawRipples.length > 14) this.pawRipples.shift();
  }

  _registerCatch(x, y, colorA = '#FFE44D', colorB = '#5CE1FF') {
    this.sessionCatches += 1;
    this.lastInteractionAt = this.time;

    // Celebratory star/spark burst + floating paw print ring
    for (let i = 0; i < 14; i += 1) {
      const a = (Math.PI * 2 * i) / 14 + (Math.random() - 0.5) * 0.3;
      const spd = 90 + Math.random() * 190;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        r: 4 + Math.random() * 6,
        color: i % 3 === 0 ? '#FFFFFF' : i % 2 === 0 ? colorA : colorB,
        life: 0.55 + Math.random() * 0.25,
        maxLife: 0.8,
        shape: i % 4 === 0 ? 'ring' : 'dot',
      });
    }
    this.particles.push({
      x,
      y,
      vx: 0,
      vy: -24,
      r: 22,
      color: colorA,
      life: 0.72,
      maxLife: 0.72,
      shape: 'paw',
    });

    if (this.settings.haptics && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate([16, 20, 10]);
      } catch {
        // Ignore unsupported haptics errors
      }
    }

    if (this.callbacks.onCatch) {
      this.callbacks.onCatch(this.currentGameId, this.sessionCatches);
    }
  }

  _drawParticles(ctx) {
    for (const rp of this.pawRipples) {
      const alpha = (rp.life / rp.maxLife) * 0.38;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    for (const p of this.particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      if (p.shape === 'paw') {
        ctx.translate(p.x, p.y);
        ctx.scale(0.85 + (1 - alpha) * 0.55, 0.85 + (1 - alpha) * 0.55);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.ellipse(0, 5, 11, 8.5, 0, 0, Math.PI * 2);
        ctx.arc(-11, -6, 4.5, 0, Math.PI * 2);
        ctx.arc(-3.5, -12, 4.8, 0, Math.PI * 2);
        ctx.arc(4.5, -12, 4.8, 0, Math.PI * 2);
        ctx.arc(11.5, -5, 4.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.shape === 'ring') {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * (1.8 - alpha), 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * alpha + 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  _tick(now) {
    if (!this.running) return;
    const rawDt = (now - this.lastFrame) / 1000;
    this.lastFrame = now;
    const dt = Math.min(0.05, Math.max(0.001, rawDt));

    if (!this.paused) {
      this.time += dt;
      this.sessionElapsed += dt;
      this.shuffleElapsed += dt;

      // Speed factor including gentle final-minute cooldown taper before stopping
      let speedFactor = SPEED_MULTIPLIERS[this.settings.speed] || 1.0;
      if (this.settings.sessionMode === 'timed' && this.settings.windDownMinutes > 0) {
        const windDownSec = this.settings.windDownMinutes * 60;
        const remaining = windDownSec - this.sessionElapsed;
        if (remaining <= 0) {
          this.audio.playWindDownChime();
          this.setPaused(true);
          if (this.callbacks.onSessionComplete) {
            this.callbacks.onSessionComplete(this.sessionCatches);
          }
          this.rafId = requestAnimationFrame(this._tick);
          return;
        }
        const cooldownWindow = Math.min(60, windDownSec);
        if (remaining < cooldownWindow) {
          const t = remaining / cooldownWindow; // 1 -> 0
          speedFactor *= 0.35 + 0.65 * t;
        }
      }

      // Idle attention nudge after 15 seconds with no paw touches
      const idleSec = this.time - this.lastInteractionAt;
      const idleBoost = idleSec > 15 ? 1 : 0;
      if (idleBoost > 0 && this.time - this.lastIdleChirpAt > 6.5) {
        this.lastIdleChirpAt = this.time;
        this.audio.playChirp(true);
      }

      // Auto-shuffle between enabled games
      if (
        this.settings.shuffleMinutes > 0 &&
        this.settings.enabledGames.length >= 2 &&
        !this.fadePhase &&
        this.shuffleElapsed >= this.settings.shuffleMinutes * 60
      ) {
        this.nextRandomGame(false);
      }

      // Cross-fade transition between games
      if (this.fadePhase === 'out') {
        this.fadeAlpha = Math.min(1, this.fadeAlpha + dt * 3.2);
        if (this.fadeAlpha >= 1) {
          this._activateGame(this.pendingGameId || this._pickNextGame(false));
          this.pendingGameId = null;
          this.fadePhase = 'in';
        }
      } else if (this.fadePhase === 'in') {
        this.fadeAlpha = Math.max(0, this.fadeAlpha - dt * 2.8);
        if (this.fadeAlpha <= 0) this.fadePhase = null;
      }

      this.sharedState.time = this.time;
      this.sharedState.speedFactor = speedFactor;
      this.sharedState.idleBoost = idleBoost;

      if (this.currentGame) {
        this.currentGame.update(dt, this.sharedState);
      }

      // Update particles
      for (let i = this.particles.length - 1; i >= 0; i -= 1) {
        const p = this.particles[i];
        p.life -= dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= Math.pow(0.18, dt);
        p.vy *= Math.pow(0.18, dt);
        if (p.life <= 0) this.particles.splice(i, 1);
      }
      for (let i = this.pawRipples.length - 1; i >= 0; i -= 1) {
        const rp = this.pawRipples[i];
        rp.life -= dt;
        rp.r += dt * 115;
        if (rp.life <= 0) this.pawRipples.splice(i, 1);
      }
    }

    // Draw frame
    if (this.currentGame) {
      this.currentGame.draw(this.ctx, this.width, this.height, this.sharedState);
    }
    this._drawParticles(this.ctx);

    if (this.fadeAlpha > 0) {
      this.ctx.fillStyle = `rgba(8, 11, 16, ${this.fadeAlpha.toFixed(3)})`;
      this.ctx.fillRect(0, 0, this.width, this.height);
    }

    this.rafId = requestAnimationFrame(this._tick);
  }
}
