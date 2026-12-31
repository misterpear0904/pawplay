/**
 * PawPlay — Application entry point wiring UI, Engine, Custom Soundboard,
 * Front-Camera / Tissue Sensors, Stealth Corner Trackpad, Phone-as-Remote Puppet Link,
 * Wake Lock, Fullscreen, Cat-Proof Hold Pill, PWA Install, and Service Worker.
 */
import { GAMES, GAME_MAP, ANTI_BOREDOM_IDS, WORM_FAVORITE_IDS } from './config.js';
import { loadSettings, saveSettings, loadStats, recordCatch, resetStats } from './storage.js';
import { SoundEngine } from './audio.js';
import { SoundboardRecorder, loadSavedClips, saveClipRecord, deleteClipRecord } from './soundboard.js';
import { GameEngine } from './engine.js';
import { PuppetLink } from './puppet.js';
import {
  formatSeconds,
  renderGameDeck,
  renderStats,
  syncControlsUI,
  renderDrawerGames,
  renderSoundboard,
} from './ui.js';

const settings = loadSettings();
let stats = loadStats();
const audio = new SoundEngine();
audio.setMode(settings.soundMode);
audio.setSoundSource(settings.soundSource);
audio.setStereoEnabled(settings.stereoPanning);
audio.setVolume(settings.volume);

const soundRecorder = new SoundboardRecorder();
const savedClipsMap = new Map();
let recordingSlotId = null;

let wakeLockSentinel = null;
let deferredInstallPrompt = null;
let drawerTimerInterval = null;
let remoteLink = null; // Active when device is in Phone Remote Controller view

// Elements
const setupView = document.getElementById('setup-view');
const playView = document.getElementById('play-view');
const remoteView = document.getElementById('remote-view');
const canvas = document.getElementById('game-canvas');
const gameGrid = document.getElementById('game-grid');
const soundboardGrid = document.getElementById('soundboard-grid');
const soundboardStatus = document.getElementById('soundboard-status');
const cameraStatusMsg = document.getElementById('camera-status-msg');
const puppetLinkBadge = document.getElementById('puppet-link-badge');

const humanLockBtn = document.getElementById('human-lock-btn');
const holdRingProgress = document.getElementById('hold-ring-progress');
const stageStatusPill = document.getElementById('stage-status-pill');
const stealthTrackpad = document.getElementById('stealth-trackpad');
const stealthPadArea = document.getElementById('stealth-pad-area');
const stealthPadDot = document.getElementById('stealth-pad-dot');

const humanDrawer = document.getElementById('human-drawer');
const drawerTitle = document.getElementById('drawer-title');
const drawerShuffleTimer = document.getElementById('drawer-shuffle-timer');
const drawerSessionTimer = document.getElementById('drawer-session-timer');
const drawerSessionCatches = document.getElementById('drawer-session-catches');
const drawerGameList = document.getElementById('drawer-game-list');
const winddownOverlay = document.getElementById('winddown-overlay');
const winddownCatches = document.getElementById('winddown-catches');
const guideModal = document.getElementById('guide-modal');
const pairModal = document.getElementById('pair-modal');
const installBtn = document.getElementById('btn-install');

const hostOfferWrap = document.getElementById('host-offer-wrap');
const hostOfferOutput = document.getElementById('host-offer-output');
const hostAnswerInput = document.getElementById('host-answer-input');
const hostPairStatus = document.getElementById('host-pair-status');

const remoteStatusBadge = document.getElementById('remote-status-badge');
const remotePairBox = document.getElementById('remote-pair-box');
const remoteOfferInput = document.getElementById('remote-offer-input');
const remoteAnswerWrap = document.getElementById('remote-answer-wrap');
const remoteAnswerOutput = document.getElementById('remote-answer-output');
const remotePairError = document.getElementById('remote-pair-error');
const remoteTouchpad = document.getElementById('remote-touchpad');
const remoteCursor = document.getElementById('remote-cursor');
const remoteTabletGame = document.getElementById('remote-tablet-game');
const remoteTabletCatches = document.getElementById('remote-tablet-catches');
const remoteGameList = document.getElementById('remote-game-list');
const btnRemoteFreeze = document.getElementById('btn-remote-freeze');
const btnRemoteHide = document.getElementById('btn-remote-hide');

const RING_CIRCUMFERENCE = 2 * Math.PI * 9.5; // ~59.69

// Tablet Host Puppet Link (always ready to accept Phone Remote connections)
const hostPuppetLink = new PuppetLink('host', {
  onStatus(state, label) {
    if (puppetLinkBadge) {
      puppetLinkBadge.textContent = label;
      puppetLinkBadge.classList.toggle('is-connected', state === 'connected');
    }
    if (hostPairStatus) {
      hostPairStatus.textContent = label;
      hostPairStatus.classList.toggle('status-error', state === 'error');
    }
    if (state === 'connected') {
      if (settings.puppetMode === 'off') {
        settings.puppetMode = 'remote';
        saveSettings(settings);
        engine.updateSettings(settings);
        syncControlsUI(settings);
      }
      broadcastHostStatus();
    }
    updateStageOverlayUI();
  },
  onMessage(msg) {
    if (!msg) return;
    if (msg.type === 'pingStatus') {
      broadcastHostStatus();
      return;
    }
    engine.applyPuppetCommand(msg);
  },
});

function broadcastHostStatus() {
  const meta = GAME_MAP[engine.currentGameId];
  hostPuppetLink.send({
    type: 'hostStatus',
    gameId: engine.currentGameId,
    gameName: meta ? meta.name : engine.currentGameId,
    catches: engine.sessionCatches,
  });
}

// Engine
const engine = new GameEngine(canvas, audio, settings, {
  onCatch(gameId, sessionCount) {
    stats = recordCatch(stats, gameId);
    renderStats(stats);
    updateDrawerMeta();
    broadcastHostStatus();
    if (winddownCatches) winddownCatches.textContent = `${sessionCount} ${sessionCount === 1 ? 'catch' : 'catches'}`;
  },
  onGameChange(gameId, meta) {
    if (drawerTitle) drawerTitle.textContent = meta ? meta.name : gameId;
    renderDrawerGames(drawerGameList, gameId, (id) => {
      engine.switchGame(id, true);
      closeDrawer();
    });
    broadcastHostStatus();
    updateStageOverlayUI();
  },
  onHardwareStatus(kind, msg, ok) {
    if (kind === 'camera' && cameraStatusMsg) {
      cameraStatusMsg.hidden = false;
      cameraStatusMsg.textContent = msg;
      cameraStatusMsg.classList.toggle('status-error', !ok);
    }
    updateStageOverlayUI();
  },
  onSessionComplete(sessionCount) {
    if (drawerTimerInterval) {
      clearInterval(drawerTimerInterval);
      drawerTimerInterval = null;
    }
    winddownCatches.textContent = `${sessionCount} ${sessionCount === 1 ? 'catch' : 'catches'}`;
    humanDrawer.hidden = true;
    winddownOverlay.hidden = false;
    releaseWakeLock();
  },
});
engine.attach();

function updateStageOverlayUI() {
  if (stealthTrackpad) {
    stealthTrackpad.hidden = settings.puppetMode !== 'trackpad';
  }
  if (stageStatusPill) {
    const bits = [];
    if (settings.cameraMode !== 'off') {
      bits.push(engine.camera.active ? `Cam: ${settings.cameraMode}` : `Cam: ${settings.cameraMode} (waiting)`);
    }
    if (hostPuppetLink.connected) {
      bits.push('Remote Linked');
    } else if (settings.puppetMode === 'trackpad') {
      bits.push('Puppet Pad');
    }
    if (engine.currentGameId === 'tissue') {
      const s = [];
      if (settings.tissueMic) s.push('Mic');
      if (settings.tissueAccel) s.push('Thump');
      if (s.length) bits.push(`Tissue: ${s.join('+')}`);
    }
    stageStatusPill.hidden = bits.length === 0;
    stageStatusPill.textContent = bits.join(' · ');
  }
}

// Wake Lock & Fullscreen helpers
async function requestWakeLock() {
  if (!('wakeLock' in navigator)) return;
  try {
    wakeLockSentinel = await navigator.wakeLock.request('screen');
    wakeLockSentinel.addEventListener('release', () => {
      wakeLockSentinel = null;
    });
  } catch {
    // Ignore
  }
}

async function releaseWakeLock() {
  if (wakeLockSentinel) {
    try {
      await wakeLockSentinel.release();
    } catch {
      // Ignore
    }
    wakeLockSentinel = null;
  }
}

async function enterFullscreen() {
  const el = document.documentElement;
  if (document.fullscreenElement || !el.requestFullscreen) return;
  try {
    await el.requestFullscreen({ navigationUI: 'hide' });
  } catch {
    // Ignore
  }
}

async function exitFullscreen() {
  if (!document.fullscreenElement || !document.exitFullscreen) return;
  try {
    await document.exitFullscreen();
  } catch {
    // Ignore
  }
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && !playView.hidden) {
    requestWakeLock();
  }
});

// Soundboard init & refresh
function setSoundboardMsg(msg, isErr = false) {
  if (!soundboardStatus) return;
  soundboardStatus.hidden = !msg;
  soundboardStatus.textContent = msg || '';
  soundboardStatus.classList.toggle('status-error', isErr);
}

function refreshSoundboardUI() {
  renderSoundboard(soundboardGrid, savedClipsMap, recordingSlotId, {
    async onStartRecord(slotId, label) {
      audio.unlock();
      recordingSlotId = slotId;
      setSoundboardMsg('Listening... make the sound near your device mic (max 4s).');
      refreshSoundboardUI();
      try {
        const rec = await soundRecorder.startRecording(slotId, label, 4000, () => {
          recordingSlotId = null;
        });
        savedClipsMap.set(rec.id, rec);
        audio.upsertCustomClip(rec);
        recordingSlotId = null;
        setSoundboardMsg(`Saved "${rec.label}" (${(rec.durationMs / 1000).toFixed(1)}s)! Tap Play to test it.`);
        refreshSoundboardUI();
      } catch (err) {
        recordingSlotId = null;
        setSoundboardMsg(err && err.message ? err.message : 'Microphone access denied or unavailable.', true);
        refreshSoundboardUI();
      }
    },
    onStopRecord() {
      soundRecorder.stop();
    },
    onPlay(slotId) {
      audio.unlock();
      audio.playCustomClip(slotId, 0, true, 1.0);
    },
    async onDelete(slotId) {
      await deleteClipRecord(slotId);
      savedClipsMap.delete(slotId);
      audio.removeCustomClip(slotId);
      setSoundboardMsg('Clip deleted.');
      refreshSoundboardUI();
    },
    async onRename(slotId, newLabel) {
      const existing = savedClipsMap.get(slotId);
      if (existing) {
        existing.label = newLabel;
        await saveClipRecord(existing);
        audio.upsertCustomClip(existing);
      }
    },
  });
}

async function initSoundboard() {
  const clips = await loadSavedClips();
  savedClipsMap.clear();
  for (const c of clips) {
    if (c && c.id) savedClipsMap.set(c.id, c);
  }
  audio.setCustomClipRecords(clips);
  refreshSoundboardUI();
}

// UI Refresh
function refreshHome() {
  renderStats(stats);
  syncControlsUI(settings);
  renderGameDeck(gameGrid, settings, stats, {
    onPlayGame: (id) => startPlay(id),
    onToggleGame: (id, checked) => {
      if (checked) {
        if (!settings.enabledGames.includes(id)) settings.enabledGames.push(id);
      } else {
        if (settings.enabledGames.length <= 1) {
          refreshHome();
          return;
        }
        settings.enabledGames = settings.enabledGames.filter((g) => g !== id);
      }
      saveSettings(settings);
      engine.updateSettings(settings);
      refreshHome();
    },
  });
}

function updateDrawerMeta() {
  const rem = engine.getRemainingShuffleSeconds();
  if (drawerShuffleTimer) {
    drawerShuffleTimer.textContent = rem === null ? 'Shuffle: Off' : `Next shuffle: ${formatSeconds(rem)}`;
  }
  if (drawerSessionTimer) {
    const sessRem = engine.getRemainingSessionSeconds();
    if (sessRem === null) {
      drawerSessionTimer.textContent = 'Session: Continuous';
    } else if (engine.isCoolingDown()) {
      drawerSessionTimer.textContent = `Cooling down: ${formatSeconds(sessRem)}`;
    } else {
      drawerSessionTimer.textContent = `Stops in: ${formatSeconds(sessRem)}`;
    }
  }
  if (drawerSessionCatches) {
    const c = engine.sessionCatches;
    drawerSessionCatches.textContent = `${c} ${c === 1 ? 'catch' : 'catches'}`;
  }
}

function startPlay(gameId) {
  audio.unlock();
  setupView.hidden = true;
  remoteView.hidden = true;
  playView.hidden = false;
  humanDrawer.hidden = true;
  winddownOverlay.hidden = true;
  document.body.classList.add('playing');
  enterFullscreen();
  requestWakeLock();
  engine.updateSettings(settings);
  engine.start(gameId || null);
  const current = GAME_MAP[engine.currentGameId];
  drawerTitle.textContent = current ? current.name : 'PawPlay';
  renderDrawerGames(drawerGameList, engine.currentGameId, (id) => {
    engine.switchGame(id, true);
    closeDrawer();
  });
  updateDrawerMeta();
  updateStageOverlayUI();
}

function openDrawer() {
  engine.setPaused(true);
  updateDrawerMeta();
  syncControlsUI(settings);
  renderDrawerGames(drawerGameList, engine.currentGameId, (id) => {
    engine.switchGame(id, true);
    closeDrawer();
  });
  humanDrawer.hidden = false;
  if (drawerTimerInterval) clearInterval(drawerTimerInterval);
  drawerTimerInterval = setInterval(updateDrawerMeta, 1000);
}

function closeDrawer() {
  humanDrawer.hidden = true;
  if (drawerTimerInterval) {
    clearInterval(drawerTimerInterval);
    drawerTimerInterval = null;
  }
  engine.setPaused(false);
  updateStageOverlayUI();
  enterFullscreen();
}

function exitToSetup() {
  engine.stop();
  if (drawerTimerInterval) {
    clearInterval(drawerTimerInterval);
    drawerTimerInterval = null;
  }
  humanDrawer.hidden = true;
  winddownOverlay.hidden = true;
  playView.hidden = true;
  remoteView.hidden = true;
  setupView.hidden = false;
  document.body.classList.remove('playing');
  releaseWakeLock();
  exitFullscreen();
  refreshHome();
}

// Stealth Corner Trackpad (Single-Device Human Puppet Mode)
if (stealthTrackpad && stealthPadArea) {
  let padPointerId = null;

  const stopPadEvent = (ev) => {
    ev.stopPropagation();
  };
  stealthTrackpad.addEventListener('pointerdown', stopPadEvent);
  stealthTrackpad.addEventListener('pointermove', stopPadEvent);
  stealthTrackpad.addEventListener('touchstart', (ev) => {
    ev.stopPropagation();
  }, { passive: true });

  const updateStealthPos = (ev) => {
    const rect = stealthPadArea.getBoundingClientRect();
    const nx = Math.max(0.03, Math.min(0.97, (ev.clientX - rect.left) / rect.width));
    const ny = Math.max(0.03, Math.min(0.97, (ev.clientY - rect.top) / rect.height));
    if (stealthPadDot) {
      stealthPadDot.style.left = `${nx * 100}%`;
      stealthPadDot.style.top = `${ny * 100}%`;
    }
    engine.applyPuppetCommand({ type: 'move', nx, ny });
  };

  stealthPadArea.addEventListener('pointerdown', (ev) => {
    ev.preventDefault();
    ev.stopPropagation();
    padPointerId = ev.pointerId;
    try {
      stealthPadArea.setPointerCapture(ev.pointerId);
    } catch {
      // Ignore
    }
    updateStealthPos(ev);
  });

  stealthPadArea.addEventListener('pointermove', (ev) => {
    if (ev.pointerId !== padPointerId) return;
    ev.preventDefault();
    ev.stopPropagation();
    updateStealthPos(ev);
  });

  const endPad = (ev) => {
    if (ev.pointerId !== padPointerId) return;
    padPointerId = null;
    // Lifting thumb dead-freezes the prey right where you stopped (classic wand-toy tease!)
    engine.applyPuppetCommand({ type: 'freeze', value: true });
  };
  stealthPadArea.addEventListener('pointerup', endPad);
  stealthPadArea.addEventListener('pointercancel', endPad);

  stealthTrackpad.querySelectorAll('[data-puppet-act]').forEach((btn) => {
    btn.addEventListener('click', (ev) => {
      ev.stopPropagation();
      const act = btn.dataset.puppetAct;
      engine.applyPuppetCommand({ type: act });
    });
  });
}

// Phone-as-Remote Controller View (2-Device Puppet Mode)
let remoteFrozen = false;
let remoteHidden = false;
let remoteLastSendAt = 0;

function openRemoteController() {
  engine.stop();
  setupView.hidden = true;
  playView.hidden = true;
  remoteView.hidden = false;
  document.body.classList.remove('playing');

  if (!remoteLink) {
    remoteLink = new PuppetLink('remote', {
      onStatus(state, label) {
        if (remoteStatusBadge) {
          remoteStatusBadge.textContent = label;
          remoteStatusBadge.classList.toggle('is-connected', state === 'connected');
        }
        if (state === 'connected') {
          if (remotePairBox) remotePairBox.open = false;
          remoteLink.send({ type: 'pingStatus' });
        }
      },
      onMessage(msg) {
        if (msg && msg.type === 'hostStatus') {
          if (remoteTabletGame) remoteTabletGame.textContent = `Tablet game: ${msg.gameName || msg.gameId}`;
          if (remoteTabletCatches) remoteTabletCatches.textContent = `Catches: ${msg.catches || 0}`;
          renderDrawerGames(remoteGameList, msg.gameId, (id) => {
            remoteLink.send({ type: 'switchGame', gameId: id });
          });
        }
      },
    });
  }

  renderDrawerGames(remoteGameList, null, (id) => {
    if (remoteLink) remoteLink.send({ type: 'switchGame', gameId: id });
  });
  remoteLink.pingLocalHost();
}

if (remoteTouchpad) {
  let rPointerId = null;
  let lastX = 0.5;
  let lastY = 0.5;

  const sendMove = (ev, force = false) => {
    const rect = remoteTouchpad.getBoundingClientRect();
    const nx = Math.max(0.02, Math.min(0.98, (ev.clientX - rect.left) / rect.width));
    const ny = Math.max(0.02, Math.min(0.98, (ev.clientY - rect.top) / rect.height));
    lastX = nx;
    lastY = ny;
    if (remoteCursor) {
      remoteCursor.style.left = `${nx * 100}%`;
      remoteCursor.style.top = `${ny * 100}%`;
      remoteCursor.classList.remove('is-frozen', 'is-hidden');
    }
    remoteFrozen = false;
    remoteHidden = false;
    if (btnRemoteFreeze) btnRemoteFreeze.classList.remove('is-active');
    if (btnRemoteHide) btnRemoteHide.classList.remove('is-active');

    const now = performance.now();
    if (force || now - remoteLastSendAt >= 30) {
      remoteLastSendAt = now;
      if (remoteLink) remoteLink.send({ type: 'move', nx, ny });
    }
  };

  remoteTouchpad.addEventListener('pointerdown', (ev) => {
    ev.preventDefault();
    rPointerId = ev.pointerId;
    try {
      remoteTouchpad.setPointerCapture(ev.pointerId);
    } catch {
      // Ignore
    }
    sendMove(ev, true);
  });

  remoteTouchpad.addEventListener('pointermove', (ev) => {
    if (ev.pointerId !== rPointerId) return;
    ev.preventDefault();
    sendMove(ev, false);
  });

  const endRemoteDrag = (ev) => {
    if (ev.pointerId !== rPointerId) return;
    rPointerId = null;
    remoteFrozen = true;
    if (remoteCursor) remoteCursor.classList.add('is-frozen');
    if (btnRemoteFreeze) btnRemoteFreeze.classList.add('is-active');
    if (remoteLink) remoteLink.send({ type: 'freeze', value: true });
  };
  remoteTouchpad.addEventListener('pointerup', endRemoteDrag);
  remoteTouchpad.addEventListener('pointercancel', endRemoteDrag);

  document.querySelectorAll('[data-remote-act]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!remoteLink) return;
      const act = btn.dataset.remoteAct;
      if (act === 'freeze') {
        remoteFrozen = !remoteFrozen;
        btn.classList.toggle('is-active', remoteFrozen);
        if (remoteCursor) remoteCursor.classList.toggle('is-frozen', remoteFrozen);
        remoteLink.send({ type: 'freeze', value: remoteFrozen });
      } else if (act === 'hide') {
        remoteHidden = !remoteHidden;
        btn.classList.toggle('is-active', remoteHidden);
        if (remoteCursor) remoteCursor.classList.toggle('is-hidden', remoteHidden);
        remoteLink.send({ type: 'hide', value: remoteHidden });
      } else if (act === 'dart') {
        remoteFrozen = false;
        remoteHidden = false;
        if (btnRemoteFreeze) btnRemoteFreeze.classList.remove('is-active');
        if (btnRemoteHide) btnRemoteHide.classList.remove('is-active');
        if (remoteCursor) remoteCursor.classList.remove('is-frozen', 'is-hidden');
        remoteLink.send({ type: 'dart', nx: 1 - lastX, ny: 1 - lastY });
      } else {
        remoteLink.send({ type: act });
      }
    });
  });
}

// Pairing buttons (Host Modal + Remote View)
async function copyText(text, btn) {
  try {
    await navigator.clipboard.writeText(text);
    if (btn) {
      const orig = btn.textContent;
      btn.textContent = 'Copied!';
      setTimeout(() => {
        btn.textContent = orig;
      }, 1500);
    }
  } catch {
    // Fallback selection
  }
}

document.getElementById('btn-pair-remote').addEventListener('click', () => {
  pairModal.hidden = false;
});
document.getElementById('drawer-pair-remote').addEventListener('click', () => {
  pairModal.hidden = false;
});
document.getElementById('btn-close-pair').addEventListener('click', () => {
  pairModal.hidden = true;
});
pairModal.addEventListener('click', (ev) => {
  if (ev.target === pairModal) pairModal.hidden = true;
});

document.getElementById('btn-copy-remote-url').addEventListener('click', (ev) => {
  const url = `${window.location.origin}${window.location.pathname}?mode=remote`;
  copyText(url, ev.currentTarget);
});

document.getElementById('btn-host-create-offer').addEventListener('click', async () => {
  hostPairStatus.textContent = 'Generating pairing code...';
  hostPairStatus.classList.remove('status-error');
  try {
    const code = await hostPuppetLink.createHostOffer();
    hostOfferOutput.value = code;
    hostOfferWrap.hidden = false;
  } catch (err) {
    hostPairStatus.textContent = err && err.message ? err.message : 'Failed to create pairing code.';
    hostPairStatus.classList.add('status-error');
  }
});

document.getElementById('btn-host-copy-offer').addEventListener('click', (ev) => {
  copyText(hostOfferOutput.value, ev.currentTarget);
});

document.getElementById('btn-host-accept-answer').addEventListener('click', async () => {
  try {
    await hostPuppetLink.acceptHostAnswer(hostAnswerInput.value);
  } catch (err) {
    hostPairStatus.textContent = err && err.message ? err.message : 'Invalid answer code.';
    hostPairStatus.classList.add('status-error');
  }
});

document.getElementById('btn-remote-local-connect').addEventListener('click', () => {
  if (remoteLink) remoteLink.pingLocalHost();
});

document.getElementById('btn-remote-create-answer').addEventListener('click', async () => {
  remotePairError.hidden = true;
  try {
    const answer = await remoteLink.acceptOfferAndCreateAnswer(remoteOfferInput.value);
    remoteAnswerOutput.value = answer;
    remoteAnswerWrap.hidden = false;
  } catch (err) {
    remotePairError.hidden = false;
    remotePairError.textContent = err && err.message ? err.message : 'Invalid Tablet Code.';
  }
});

document.getElementById('btn-remote-copy-answer').addEventListener('click', (ev) => {
  copyText(remoteAnswerOutput.value, ev.currentTarget);
});

document.getElementById('btn-open-remote-top').addEventListener('click', openRemoteController);
document.getElementById('btn-open-remote-card').addEventListener('click', openRemoteController);
document.getElementById('btn-remote-exit').addEventListener('click', exitToSetup);

// Cat-Proof 2-Second Single-Finger Hold Pill
const HOLD_MS = 2000;
let holdPointerId = null;
let holdStartX = 0;
let holdStartY = 0;
let holdStartAt = 0;
let holdRaf = null;

function cancelHold() {
  holdPointerId = null;
  if (holdRaf !== null) {
    cancelAnimationFrame(holdRaf);
    holdRaf = null;
  }
  humanLockBtn.classList.remove('is-holding');
  holdRingProgress.style.strokeDashoffset = String(RING_CIRCUMFERENCE);
}

function stepHold() {
  if (holdPointerId === null) return;
  const elapsed = performance.now() - holdStartAt;
  const progress = Math.min(1, elapsed / HOLD_MS);
  holdRingProgress.style.strokeDashoffset = String(RING_CIRCUMFERENCE * (1 - progress));
  if (progress >= 1) {
    cancelHold();
    openDrawer();
    return;
  }
  holdRaf = requestAnimationFrame(stepHold);
}

humanLockBtn.addEventListener('pointerdown', (ev) => {
  ev.preventDefault();
  ev.stopPropagation();
  if (holdPointerId !== null) return;
  holdPointerId = ev.pointerId;
  holdStartX = ev.clientX;
  holdStartY = ev.clientY;
  holdStartAt = performance.now();
  humanLockBtn.classList.add('is-holding');
  try {
    humanLockBtn.setPointerCapture(ev.pointerId);
  } catch {
    // Ignore
  }
  holdRaf = requestAnimationFrame(stepHold);
});

humanLockBtn.addEventListener('pointermove', (ev) => {
  if (ev.pointerId !== holdPointerId) return;
  const dist = Math.hypot(ev.clientX - holdStartX, ev.clientY - holdStartY);
  if (dist > 24) cancelHold();
});

humanLockBtn.addEventListener('pointerup', (ev) => {
  if (ev.pointerId === holdPointerId) cancelHold();
});

humanLockBtn.addEventListener('pointercancel', (ev) => {
  if (ev.pointerId === holdPointerId) cancelHold();
});

// Wire Home & Settings Controls
document.getElementById('btn-start-shuffle').addEventListener('click', () => startPlay(null));
document.getElementById('btn-try-antiboredom').addEventListener('click', () => {
  settings.enabledGames = [...ANTI_BOREDOM_IDS];
  saveSettings(settings);
  engine.updateSettings(settings);
  refreshHome();
  startPlay('fly');
});
document.getElementById('btn-call-cats-home').addEventListener('click', () => audio.playCallCats());

document.getElementById('btn-open-guide').addEventListener('click', () => {
  guideModal.hidden = false;
});
document.getElementById('btn-close-guide').addEventListener('click', () => {
  guideModal.hidden = true;
});
guideModal.addEventListener('click', (ev) => {
  if (ev.target === guideModal) guideModal.hidden = true;
});

document.getElementById('btn-reset-stats').addEventListener('click', () => {
  stats = resetStats();
  refreshHome();
});

// Preset chips
document.querySelectorAll('.chip[data-preset]').forEach((chip) => {
  chip.addEventListener('click', () => {
    const preset = chip.dataset.preset;
    if (preset === 'all') settings.enabledGames = GAMES.map((g) => g.id);
    else if (preset === 'novelty') settings.enabledGames = [...ANTI_BOREDOM_IDS];
    else if (preset === 'worms') settings.enabledGames = [...WORM_FAVORITE_IDS];
    else if (preset === 'active') settings.enabledGames = GAMES.filter((g) => g.category === 'active').map((g) => g.id);
    else if (preset === 'calm') settings.enabledGames = GAMES.filter((g) => g.category === 'calm').map((g) => g.id);
    saveSettings(settings);
    engine.updateSettings(settings);
    refreshHome();
  });
});

// Segmented settings (shared between Home & In-Game Drawer)
document.querySelectorAll('.segmented[data-setting]').forEach((group) => {
  const key = group.dataset.setting;
  group.querySelectorAll('.seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const raw = btn.dataset.value;
      if (key === 'players' || key === 'shuffleMinutes' || key === 'windDownMinutes') {
        settings[key] = Number(raw);
        if (key === 'windDownMinutes') settings.sessionMode = 'timed';
      } else {
        settings[key] = raw;
      }
      saveSettings(settings);
      engine.updateSettings(settings);
      syncControlsUI(settings);
      updateDrawerMeta();
      updateStageOverlayUI();
    });
  });
});

// Custom timed session minutes input
const customMinInput = document.getElementById('ctrl-wind-custom');
if (customMinInput) {
  const applyCustomMinutes = (clampInput = false) => {
    const parsed = Math.round(Number(customMinInput.value));
    if (!Number.isFinite(parsed) || parsed < 1) {
      if (clampInput) customMinInput.value = String(settings.windDownMinutes);
      return;
    }
    const clamped = Math.min(180, parsed);
    settings.windDownMinutes = clamped;
    settings.sessionMode = 'timed';
    if (clampInput) customMinInput.value = String(clamped);
    saveSettings(settings);
    engine.updateSettings(settings);
    syncControlsUI(settings);
    updateDrawerMeta();
  };
  customMinInput.addEventListener('input', () => applyCustomMinutes(false));
  customMinInput.addEventListener('change', () => applyCustomMinutes(true));
  customMinInput.addEventListener('blur', () => applyCustomMinutes(true));
}

// Volume slider & toggle switches
const volInput = document.getElementById('ctrl-volume');
volInput.addEventListener('input', () => {
  settings.volume = Number(volInput.value) / 100;
  saveSettings(settings);
  engine.updateSettings(settings);
  syncControlsUI(settings);
});

const bindToggle = (id, key) => {
  const el = document.getElementById(id);
  if (!el) return;
  el.addEventListener('change', () => {
    settings[key] = el.checked;
    saveSettings(settings);
    engine.updateSettings(settings);
    updateStageOverlayUI();
  });
};
bindToggle('ctrl-haptics', 'haptics');
bindToggle('ctrl-stereo', 'stereoPanning');
bindToggle('ctrl-tissue-mic', 'tissueMic');
bindToggle('ctrl-tissue-accel', 'tissueAccel');
bindToggle('ctrl-tissue-buzz', 'tissueBuzz');

// Drawer buttons
document.getElementById('drawer-resume').addEventListener('click', closeDrawer);
document.getElementById('drawer-next-game').addEventListener('click', () => {
  engine.nextRandomGame(true);
  closeDrawer();
});
document.getElementById('drawer-call-cats').addEventListener('click', () => audio.playCallCats());
document.getElementById('drawer-wind-down').addEventListener('click', () => {
  if (drawerTimerInterval) {
    clearInterval(drawerTimerInterval);
    drawerTimerInterval = null;
  }
  audio.playWindDownChime();
  winddownCatches.textContent = `${engine.sessionCatches} ${engine.sessionCatches === 1 ? 'catch' : 'catches'}`;
  humanDrawer.hidden = true;
  winddownOverlay.hidden = false;
  releaseWakeLock();
});
document.getElementById('drawer-exit').addEventListener('click', exitToSetup);

// Wind-down overlay buttons
document.getElementById('btn-winddown-restart').addEventListener('click', () => startPlay(null));
document.getElementById('btn-winddown-home').addEventListener('click', exitToSetup);

// Escape key shortcut for human convenience
window.addEventListener('keydown', (ev) => {
  if (ev.key === 'Escape') {
    if (!pairModal.hidden) pairModal.hidden = true;
    else if (!guideModal.hidden) guideModal.hidden = true;
    else if (!playView.hidden && humanDrawer.hidden && winddownOverlay.hidden) openDrawer();
    else if (!humanDrawer.hidden) closeDrawer();
  }
});

// PWA install prompt
window.addEventListener('beforeinstallprompt', (ev) => {
  ev.preventDefault();
  deferredInstallPrompt = ev;
  if (installBtn) installBtn.hidden = false;
});

if (installBtn) {
  installBtn.addEventListener('click', async () => {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    try {
      await deferredInstallPrompt.userChoice;
    } catch {
      // Ignore
    }
    deferredInstallPrompt = null;
    installBtn.hidden = true;
  });
}

window.addEventListener('appinstalled', () => {
  deferredInstallPrompt = null;
  if (installBtn) installBtn.hidden = true;
});

// Register Service Worker
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      // Ignore SW registration failure on unsupported local origins
    });
  });
}

// Initial render
refreshHome();
initSoundboard();

// Auto-launch Phone Remote Controller if opened via ?mode=remote
const params = new URLSearchParams(window.location.search);
if (params.get('mode') === 'remote') {
  openRemoteController();
}
