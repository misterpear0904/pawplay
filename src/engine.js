/**
 * PawPlay — Core Canvas Engine, Ultra-Sensitive Multi-Touch Input,
 * Stereo Audio Panning, Front-Camera Hover/Red-Light/AR Mirror,
 * Tissue Paper Hybrid Sensors, Human Puppet Lure, Shuffle & Cooldown Timer.
 */
import { SPEED_MULTIPLIERS, GAME_MAP } from './config.js';
import { createFlyGame } from './games/fly.js';
import { createStringGame } from './games/string.js';
import { createTissueGame } from './games/tissue.js';
import { createSunbeamGame } from './games/sunbeam.js';
import { createWindowGame } from './games/window.js';
import { createWormsGame } from './games/worms.js';
import { createRugGame } from './games/rug.js';
import { createSpiderGame } from './games/spider.js';
import { createBubblesGame } from './games/bubbles.js';
import { createMouseGame } from './games/mouse.js';
import { createKoiGame } from './games/koi.js';
import { createLaserGame } from './games/laser.js';
import { createBugsGame } from './games/bugs.js';
import { createRibbonGame } from './games/ribbon.js';
import { createButterflyGame } from './games/butterfly.js';
import { createPeekabooGame } from './games/peekaboo.js';
import { CameraMotionSensor } from './camera.js';
import { HybridTissueSensors } from './sensors.js';

const DIRECT_PUPPET_GAMES = new Set(['fly', 'string', 'tissue', 'sunbeam', 'window']);
const NATIVE_MIRROR_GAMES = new Set(['fly', 'string', 'sunbeam', 'window']);

function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  if (dx === 0 && dy === 0) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function createGameRegistry() {
  return {
    fly: createFlyGame(),
    string: createStringGame(),
    tissue: createTissueGame(),
    sunbeam: createSunbeamGame(),
    window: createWindowGame(),
    worms: createWormsGame(),
    rug: createRugGame(),
    spider: createSpiderGame(),
    bubbles: createBubblesGame(),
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
    this.currentGameId = settings.enabledGames[0] || 'fly';
    this.currentGame = this.games[this.currentGameId];

    this.camera = new CameraMotionSensor();
    this.tissueSensors = new HybridTissueSensors();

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
    this.lastMissSwipeAt = 0;

    // Human Puppet state (driven by Stealth Corner Trackpad OR Phone Remote)
    this.puppet = {
      active: false,
      controlling: false,
      x: 400,
      y: 300,
      drawX: 400,
      drawY: 300,
      frozen: false,
      hidden: false,
      dartPulse: 0,
      twitchPulse: 0,
      trail: [],
      caughtCooldown: 0,
    };

    this.sensorBridge = {
      pendingImpulse: null,
    };

    this._onPointerDown = this._onPointerDown.bind(this);
    this._onPointerMove = this._onPointerMove.bind(this);
    this._onPointerUp = this._onPointerUp.bind(this);
    this._onTouchPrevent = this._onTouchPrevent.bind(this);
    this._onResize = this._onResize.bind(this);
    this._tick = this._tick.bind(this);

    this.sharedState = {
      time: 0,
      players: settings.players,
      speedFactor: 1,
      hitScale: settings.sensitivity === 'standard' ? 1.0 : 1.55,
      idleBoost: 0,
      settings: this.settings,
      audio: this.audio,
      camera: {
        active: false,
        mode: 'off',
        motionLevel: 0,
        isHovering: false,
        isStalking: false,
        hoverEvent: null,
        drawMirrorBackdrop: (ctx, w, h, dim) => this.camera.drawMirrorBackdrop(ctx, w, h, dim),
      },
      puppet: this.puppet,
      sensors: this.sensorBridge,
      stereoPan: (x) => this._stereoPanForX(x),
      distToSegment,
      registerCatch: (x, y, colorA, colorB) => this._registerCatch(x, y, colorA, colorB),
    };
  }

  _stereoPanForX(x) {
    if (!this.settings.stereoPanning || !this.width) return 0;
    const norm = Math.max(0, Math.min(1, x / this.width));
    return (norm * 2 - 1) * 0.85;
  }

  attach() {
    this.canvas.addEventListener('pointerdown', this._onPointerDown, { passive: false });
    this.canvas.addEventListener('pointermove', this._onPointerMove, { passive: false });
    this.canvas.addEventListener('pointerup', this._onPointerUp);
    this.canvas.addEventListener('pointercancel', this._onPointerUp);
    this.canvas.addEventListener('touchstart', this._onTouchPrevent, { passive: false });
    this.canvas.addEventListener('touchmove', this._onTouchPrevent, { passive: false });
    this.canvas.addEventListener('contextmenu', this._onTouchPrevent);
    window.addEventListener('resize', this._onResize);
    this._onResize();
  }

  detach() {
    this.stop();
    this.canvas.removeEventListener('pointerdown', this._onPointerDown);
    this.canvas.removeEventListener('pointermove', this._onPointerMove);
    this.canvas.removeEventListener('pointerup', this._onPointerUp);
    this.canvas.removeEventListener('pointercancel', this._onPointerUp);
    this.canvas.removeEventListener('touchstart', this._onTouchPrevent);
    this.canvas.removeEventListener('touchmove', this._onTouchPrevent);
    this.canvas.removeEventListener('contextmenu', this._onTouchPrevent);
    window.removeEventListener('resize', this._onResize);
  }

  _onTouchPrevent(ev) {
    if (ev.cancelable) ev.preventDefault();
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
    this.sharedState.settings = settings;
    this.sharedState.players = settings.players;
    this.sharedState.hitScale = settings.sensitivity === 'standard' ? 1.0 : 1.55;
    this.audio.setMode(settings.soundMode);
    this.audio.setSoundSource(settings.soundSource);
    this.audio.setStereoEnabled(settings.stereoPanning);
    this.audio.setVolume(settings.volume);

    this.puppet.active = settings.puppetMode !== 'off';
    if (!this.puppet.active) {
      this.puppet.controlling = false;
      this.puppet.hidden = false;
      this.puppet.frozen = false;
    }

    if (this.running) {
      this._syncHardwareSensors();
    }
  }

  async _syncHardwareSensors() {
    // 1. Camera Hover / Red Light / AR Mirror
    const camMode = this.settings.cameraMode || 'off';
    if (camMode !== 'off') {
      const res = await this.camera.start(camMode, this.settings.cameraSensitivity || 'medium');
      if (this.callbacks.onHardwareStatus) {
        this.callbacks.onHardwareStatus('camera', res.ok ? `Camera ${camMode} active` : res.error, res.ok);
      }
    } else {
      this.camera.stop();
    }

    // 2. Hybrid Tissue Paper Mic / Accelerometer sensors (active on Tissue game)
    if (this.currentGameId === 'tissue' && (this.settings.tissueMic || this.settings.tissueAccel)) {
      const res = await this.tissueSensors.start({
        mic: Boolean(this.settings.tissueMic),
        accel: Boolean(this.settings.tissueAccel),
        sensitivity: this.settings.tissueSensitivity || 'medium',
        onImpulse: (imp) => {
          this.sensorBridge.pendingImpulse = imp;
        },
      });
      if (this.callbacks.onHardwareStatus && res.error) {
        this.callbacks.onHardwareStatus('tissue', res.error, false);
      }
    } else {
      this.tissueSensors.stop();
    }
  }

  // Receive commands from Stealth Trackpad or Phone Remote
  applyPuppetCommand(cmd) {
    if (!cmd) return;
    if (cmd.type === 'move') {
      this.puppet.active = true;
      this.puppet.controlling = true;
      this.puppet.hidden = false;
      this.puppet.frozen = false;
      this.puppet.x = Math.max(16, Math.min(this.width - 16, cmd.nx * this.width));
      this.puppet.y = Math.max(16, Math.min(this.height - 16, cmd.ny * this.height));
      this.lastInteractionAt = this.time;
    } else if (cmd.type === 'freeze') {
      this.puppet.active = true;
      this.puppet.controlling = true;
      this.puppet.frozen = Boolean(cmd.value);
    } else if (cmd.type === 'hide') {
      this.puppet.active = true;
      this.puppet.controlling = true;
      this.puppet.hidden = typeof cmd.value === 'boolean' ? cmd.value : !this.puppet.hidden;
    } else if (cmd.type === 'dart') {
      this.puppet.active = true;
      this.puppet.controlling = true;
      this.puppet.hidden = false;
      this.puppet.frozen = false;
      this.puppet.dartPulse = 0.55;
      if (typeof cmd.nx === 'number' && typeof cmd.ny === 'number') {
        this.puppet.x = Math.max(24, Math.min(this.width - 24, cmd.nx * this.width));
        this.puppet.y = Math.max(24, Math.min(this.height - 24, cmd.ny * this.height));
      } else {
        this.puppet.x = 60 + Math.random() * Math.max(60, this.width - 120);
        this.puppet.y = 60 + Math.random() * Math.max(60, this.height - 120);
      }
      this.audio.playRustle(false, this._stereoPanForX(this.puppet.x));
    } else if (cmd.type === 'twitch') {
      this.puppet.active = true;
      this.puppet.controlling = true;
      this.puppet.twitchPulse = 0.45;
      this.audio.playSqueak(true, this._stereoPanForX(this.puppet.x));
    } else if (cmd.type === 'release') {
      this.puppet.controlling = false;
      this.puppet.frozen = false;
      this.puppet.hidden = false;
    } else if (cmd.type === 'call') {
      this.audio.playCallCats(this._stereoPanForX(this.puppet.x));
    } else if (cmd.type === 'customSound') {
      this.audio.playCustomClip(cmd.slotId || null, this._stereoPanForX(this.puppet.x), true, 1.05);
    } else if (cmd.type === 'switchGame' && cmd.gameId && this.games[cmd.gameId]) {
      this.switchGame(cmd.gameId, true);
    }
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
    this.puppet.x = this.width * 0.5;
    this.puppet.y = this.height * 0.5;
    this.puppet.drawX = this.puppet.x;
    this.puppet.drawY = this.puppet.y;
    this.puppet.trail = [];

    const chosen = gameId && this.games[gameId] ? gameId : this._pickNextGame(true);
    this._activateGame(chosen);

    if (!this.running) {
      this.running = true;
      this.lastFrame = performance.now();
      this.rafId = requestAnimationFrame(this._tick);
    }
    this._syncHardwareSensors();
  }

  stop() {
    this.running = false;
    this.paused = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.pointers.clear();
    this.camera.stop();
    this.tissueSensors.stop();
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
    this.sensorBridge.pendingImpulse = null;
    this.currentGame.init({ width: this.width, height: this.height }, this.sharedState);
    if (this.running) {
      this._syncHardwareSensors();
    }
    if (this.callbacks.onGameChange) {
      this.callbacks.onGameChange(gameId, GAME_MAP[gameId]);
    }
  }

  _pickNextGame(allowCurrent = false) {
    const pool = this.settings.enabledGames.filter((id) => this.games[id]);
    if (pool.length === 0) return 'fly';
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
    this.audio.playRustle(true, 0);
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

  _triggerMissFeedback(x, y) {
    this._addPawRipple(x, y, true);
    const isBright = Boolean(this.currentGame && this.currentGame.isBrightSurface);
    for (let i = 0; i < 6; i += 1) {
      const a = (Math.PI * 2 * i) / 6 + Math.random() * 0.4;
      const spd = 55 + Math.random() * 80;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        r: 3 + Math.random() * 3,
        color: isBright ? (i % 2 === 0 ? '#1B76D1' : '#1C2026') : (i % 2 === 0 ? '#5CE1FF' : '#FFE44D'),
        life: 0.36,
        maxLife: 0.36,
        shape: 'dot',
      });
    }

    if (this.settings.haptics && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(8);
      } catch {
        // Ignore
      }
    }

    let handledSound = false;
    if (this.currentGame && typeof this.currentGame.onMissTap === 'function') {
      handledSound = Boolean(this.currentGame.onMissTap(x, y, this.sharedState));
    }
    if (!handledSound) {
      this.audio.playBoop(this._stereoPanForX(x));
    }
  }

  _tryCatchPuppetLure(x, y) {
    if (!this.puppet.active || !this.puppet.controlling || this.puppet.hidden) return false;
    if (DIRECT_PUPPET_GAMES.has(this.currentGameId)) return false;
    if (this.puppet.caughtCooldown > 0) return false;
    const d = Math.hypot(this.puppet.drawX - x, this.puppet.drawY - y);
    if (d <= 54 * this.sharedState.hitScale) {
      this.puppet.caughtCooldown = 0.65;
      this.audio.playLaserChime(this._stereoPanForX(this.puppet.drawX));
      this._registerCatch(this.puppet.drawX, this.puppet.drawY, '#FFE44D', '#5CE1FF');
      return true;
    }
    return false;
  }

  _onPointerDown(ev) {
    if (ev.cancelable) ev.preventDefault();
    this.audio.unlock();
    if (!this.running || this.paused) return;
    const { x, y } = this._getCanvasCoords(ev);
    this.pointers.set(ev.pointerId, { x, y });
    this.lastInteractionAt = this.time;

    const catchesBefore = this.sessionCatches;
    let hit = this._tryCatchPuppetLure(x, y);
    if (!hit && this.currentGame) {
      hit = Boolean(this.currentGame.onPointerDown(x, y, this.sharedState));
    }
    if (!hit && this.sessionCatches === catchesBefore) {
      this._triggerMissFeedback(x, y);
    } else {
      this._addPawRipple(x, y, false);
    }
  }

  _onPointerMove(ev) {
    if (!this.running || this.paused) return;
    let prev = this.pointers.get(ev.pointerId);
    if (!prev) {
      if (ev.pointerType !== 'touch' && ev.buttons === 0) return;
      if (ev.cancelable) ev.preventDefault();
      this.audio.unlock();
      const { x, y } = this._getCanvasCoords(ev);
      this.pointers.set(ev.pointerId, { x, y });
      this.lastInteractionAt = this.time;
      const before = this.sessionCatches;
      let hit = this._tryCatchPuppetLure(x, y);
      if (!hit && this.currentGame) {
        hit = Boolean(this.currentGame.onPointerDown(x, y, this.sharedState));
      }
      if (!hit && this.sessionCatches === before) {
        this._triggerMissFeedback(x, y);
      }
      return;
    }

    if (ev.cancelable) ev.preventDefault();
    const { x, y } = this._getCanvasCoords(ev);
    this.pointers.set(ev.pointerId, { x, y });
    this.lastInteractionAt = this.time;

    const before = this.sessionCatches;
    let hit = this._tryCatchPuppetLure(x, y);
    if (!hit && this.currentGame) {
      hit = Boolean(this.currentGame.onPointerMove(x, y, prev.x, prev.y, this.sharedState));
    }

    if (!hit && this.sessionCatches === before && this.time - this.lastMissSwipeAt > 0.11) {
      const moved = Math.hypot(x - prev.x, y - prev.y);
      if (moved > 10) {
        this.lastMissSwipeAt = this.time;
        this._addPawRipple(x, y, true);
      }
    }
  }

  _onPointerUp(ev) {
    this.pointers.delete(ev.pointerId);
  }

  _addPawRipple(x, y, bright = false) {
    const isBrightBg = Boolean(this.currentGame && this.currentGame.isBrightSurface);
    this.pawRipples.push({
      x,
      y,
      r: 10,
      maxR: bright ? 68 : 54,
      life: bright ? 0.48 : 0.4,
      maxLife: bright ? 0.48 : 0.4,
      color: isBrightBg ? '#1B76D1' : (bright ? '#5CE1FF' : '#FFFFFF'),
    });
    if (this.pawRipples.length > 18) this.pawRipples.shift();
  }

  _registerCatch(x, y, colorA = '#FFE44D', colorB = '#5CE1FF') {
    this.sessionCatches += 1;
    this.lastInteractionAt = this.time;

    for (let i = 0; i < 16; i += 1) {
      const a = (Math.PI * 2 * i) / 16 + (Math.random() - 0.5) * 0.3;
      const spd = 95 + Math.random() * 210;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        r: 4.5 + Math.random() * 6,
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
        navigator.vibrate([18, 22, 12]);
      } catch {
        // Ignore
      }
    }

    if (this.callbacks.onCatch) {
      this.callbacks.onCatch(this.currentGameId, this.sessionCatches);
    }
  }

  _drawPuppetOverlayLure(ctx) {
    if (!this.puppet.active || !this.puppet.controlling || this.puppet.hidden) return;
    if (DIRECT_PUPPET_GAMES.has(this.currentGameId)) return;

    const px = this.puppet.drawX;
    const py = this.puppet.drawY;
    const twitch = this.puppet.twitchPulse > 0 ? Math.sin(this.time * 48) * 5 : 0;

    ctx.save();
    // Ribbon trail behind the human-piloted lure
    if (this.puppet.trail.length > 2) {
      ctx.beginPath();
      ctx.moveTo(this.puppet.trail[0].x, this.puppet.trail[0].y);
      for (let i = 1; i < this.puppet.trail.length; i += 1) {
        ctx.lineTo(this.puppet.trail[i].x, this.puppet.trail[i].y);
      }
      ctx.strokeStyle = 'rgba(255, 228, 77, 0.55)';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke();
    }

    // Bright wand-tip feather/orb lure
    ctx.translate(px + twitch, py);
    const glow = ctx.createRadialGradient(0, 0, 3, 0, 0, 36);
    glow.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
    glow.addColorStop(0.45, 'rgba(255, 228, 77, 0.85)');
    glow.addColorStop(1, 'rgba(92, 225, 255, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 36, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _drawParticles(ctx) {
    for (const rp of this.pawRipples) {
      const alpha = (rp.life / rp.maxLife) * 0.55;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = rp.color || '#FFFFFF';
      ctx.lineWidth = 2.8;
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

      // Update microphone crinkle detector if active
      this.tissueSensors.update();

      // Update front-camera motion sensor if active
      const hoverEvent = this.camera.update(now);
      this.sharedState.camera.active = this.camera.active;
      this.sharedState.camera.mode = this.camera.mode;
      this.sharedState.camera.motionLevel = this.camera.motionLevel;
      this.sharedState.camera.isHovering = this.camera.isHovering;
      this.sharedState.camera.isStalking = this.camera.isStalking;
      this.sharedState.camera.hoverEvent = hoverEvent;

      // Hover Flinch reaction for classic games (so ALL 16 games benefit!)
      if (hoverEvent && this.camera.active && (this.camera.mode === 'hover' || this.camera.mode === 'mirror')) {
        const hx = hoverEvent.normX * this.width;
        const hy = hoverEvent.normY * this.height;
        if (!DIRECT_PUPPET_GAMES.has(this.currentGameId) && this.currentGame && typeof this.currentGame.onMissTap === 'function') {
          this.currentGame.onMissTap(hx, hy, this.sharedState);
        }
      }

      // Update puppet pulses & smoothing
      if (this.puppet.dartPulse > 0) this.puppet.dartPulse = Math.max(0, this.puppet.dartPulse - dt);
      if (this.puppet.twitchPulse > 0) this.puppet.twitchPulse = Math.max(0, this.puppet.twitchPulse - dt);
      if (this.puppet.caughtCooldown > 0) this.puppet.caughtCooldown = Math.max(0, this.puppet.caughtCooldown - dt);
      if (this.puppet.active && this.puppet.controlling && !this.puppet.frozen) {
        const rate = this.puppet.dartPulse > 0 ? 18 : 11;
        this.puppet.drawX += (this.puppet.x - this.puppet.drawX) * Math.min(1, dt * rate);
        this.puppet.drawY += (this.puppet.y - this.puppet.drawY) * Math.min(1, dt * rate);
        this.puppet.trail.push({ x: this.puppet.drawX, y: this.puppet.drawY });
        if (this.puppet.trail.length > 14) this.puppet.trail.shift();
      }

      // Speed factor including cooldown taper + Camera Red-Light Freeze on classic games
      let speedFactor = SPEED_MULTIPLIERS[this.settings.speed] || 1.0;
      if (this.camera.active && this.camera.mode === 'redlight' && this.camera.isStalking && !DIRECT_PUPPET_GAMES.has(this.currentGameId)) {
        speedFactor *= 0.05;
      }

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
          const t = remaining / cooldownWindow;
          speedFactor *= 0.35 + 0.65 * t;
        }
      }

      // Idle attention nudge (with alternating left/right stereo pan to make cats turn their head!)
      const idleSec = this.time - this.lastInteractionAt;
      const idleBoost = idleSec > 8 ? 1 : 0;
      if (idleBoost > 0 && this.time - this.lastIdleChirpAt > 5.0) {
        this.lastIdleChirpAt = this.time;
        const pan = Math.random() < 0.5 ? -0.75 : 0.75;
        this.audio.playChirp(true, pan);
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
        rp.r += dt * 130;
        if (rp.life <= 0) this.pawRipples.splice(i, 1);
      }
    }

    // Draw frame
    if (this.currentGame) {
      this.currentGame.draw(this.ctx, this.width, this.height, this.sharedState);
    }

    // For classic opaque-bg games, blend a subtle live reflection when AR Mirror is selected
    if (this.camera.active && this.camera.mode === 'mirror' && !NATIVE_MIRROR_GAMES.has(this.currentGameId) && this.currentGameId !== 'tissue') {
      this.ctx.save();
      this.ctx.globalAlpha = 0.24;
      this.camera.drawMirrorBackdrop(this.ctx, this.width, this.height, 0);
      this.ctx.restore();
    }

    this._drawPuppetOverlayLure(this.ctx);
    this._drawParticles(this.ctx);

    if (this.fadeAlpha > 0) {
      this.ctx.fillStyle = `rgba(8, 11, 16, ${this.fadeAlpha.toFixed(3)})`;
      this.ctx.fillRect(0, 0, this.width, this.height);
    }

    this.rafId = requestAnimationFrame(this._tick);
  }
}
