/**
 * PawPlay — Application entry point wiring UI, Engine, Wake Lock, Fullscreen,
 * Cat-Proof 2-Second Hold Pill, PWA Install Prompt, and Service Worker.
 */
import { GAMES, GAME_MAP, WORM_FAVORITE_IDS } from './config.js';
import { loadSettings, saveSettings, loadStats, recordCatch, resetStats } from './storage.js';
import { SoundEngine } from './audio.js';
import { GameEngine } from './engine.js';
import { formatSeconds, renderGameDeck, renderStats, syncControlsUI, renderDrawerGames } from './ui.js';

const settings = loadSettings();
let stats = loadStats();
const audio = new SoundEngine();
audio.setMode(settings.soundMode);
audio.setVolume(settings.volume);

let wakeLockSentinel = null;
let deferredInstallPrompt = null;
let drawerTimerInterval = null;

// Elements
const setupView = document.getElementById('setup-view');
const playView = document.getElementById('play-view');
const canvas = document.getElementById('game-canvas');
const gameGrid = document.getElementById('game-grid');
const humanLockBtn = document.getElementById('human-lock-btn');
const holdRingProgress = document.getElementById('hold-ring-progress');
const humanDrawer = document.getElementById('human-drawer');
const drawerTitle = document.getElementById('drawer-title');
const drawerShuffleTimer = document.getElementById('drawer-shuffle-timer');
const drawerSessionTimer = document.getElementById('drawer-session-timer');
const drawerSessionCatches = document.getElementById('drawer-session-catches');
const drawerGameList = document.getElementById('drawer-game-list');
const winddownOverlay = document.getElementById('winddown-overlay');
const winddownCatches = document.getElementById('winddown-catches');
const guideModal = document.getElementById('guide-modal');
const installBtn = document.getElementById('btn-install');

const RING_CIRCUMFERENCE = 2 * Math.PI * 9.5; // ~59.69

// Engine
const engine = new GameEngine(canvas, audio, settings, {
  onCatch(gameId, sessionCount) {
    stats = recordCatch(stats, gameId);
    renderStats(stats);
    updateDrawerMeta();
    if (winddownCatches) winddownCatches.textContent = `${sessionCount} ${sessionCount === 1 ? 'catch' : 'catches'}`;
  },
  onGameChange(gameId, meta) {
    if (drawerTitle) drawerTitle.textContent = meta ? meta.name : gameId;
    renderDrawerGames(drawerGameList, gameId, (id) => {
      engine.switchGame(id, true);
      closeDrawer();
    });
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

// Wake Lock & Fullscreen helpers (gracefully no-op if unsupported)
async function requestWakeLock() {
  if (!('wakeLock' in navigator)) return;
  try {
    wakeLockSentinel = await navigator.wakeLock.request('screen');
    wakeLockSentinel.addEventListener('release', () => {
      wakeLockSentinel = null;
    });
  } catch {
    // Ignore denied/unsupported wake lock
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
    // Ignore fullscreen rejections (e.g. non-interactive contexts)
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
          // Always keep at least one game enabled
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
}

function openDrawer() {
  engine.setPaused(true);
  updateDrawerMeta();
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
  setupView.hidden = false;
  document.body.classList.remove('playing');
  releaseWakeLock();
  exitFullscreen();
  refreshHome();
}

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
  if (holdPointerId !== null) return; // Ignore second finger/paw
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
    });
  });
});

// Custom timed session minutes input
const customMinInput = document.getElementById('ctrl-wind-custom');
if (customMinInput) {
  const applyCustomMinutes = (clampInput = false) => {
    const parsed = Math.round(Number(customMinInput.value));
    if (!Number.isFinite(parsed) || parsed < 1) {
      if (clampInput) {
        customMinInput.value = String(settings.windDownMinutes);
      }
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

// Volume slider & haptics
const volInput = document.getElementById('ctrl-volume');
volInput.addEventListener('input', () => {
  settings.volume = Number(volInput.value) / 100;
  saveSettings(settings);
  engine.updateSettings(settings);
  syncControlsUI(settings);
});

const hapticsInput = document.getElementById('ctrl-haptics');
hapticsInput.addEventListener('change', () => {
  settings.haptics = hapticsInput.checked;
  saveSettings(settings);
  engine.updateSettings(settings);
});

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

// Escape key shortcut for human convenience on laptops
window.addEventListener('keydown', (ev) => {
  if (ev.key === 'Escape') {
    if (!guideModal.hidden) guideModal.hidden = true;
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
