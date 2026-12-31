/**
 * Safe localStorage persistence for PawPlay settings and catch stats.
 */
import { DEFAULT_SETTINGS, GAMES } from './config.js';

const SETTINGS_KEY = 'pawplay_settings_v1';
const STATS_KEY = 'pawplay_stats_v1';

function todayStamp() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function pickOne(val, allowed, fallback) {
  return allowed.includes(val) ? val : fallback;
}

export function loadSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS, enabledGames: [...DEFAULT_SETTINGS.enabledGames] };
    const parsed = JSON.parse(raw);
    const validIds = new Set(GAMES.map((g) => g.id));
    const allIds = GAMES.map((g) => g.id);
    const prevKnown = Array.isArray(parsed.knownGames) ? new Set(parsed.knownGames) : null;
    let enabled = Array.isArray(parsed.enabledGames)
      ? parsed.enabledGames.filter((id) => validIds.has(id))
      : [...allIds];
    // Automatically add any newly released games to returning users' shuffle pool
    const newGames = allIds.filter((id) => !prevKnown || !prevKnown.has(id));
    for (const id of newGames) {
      if (!enabled.includes(id)) enabled.unshift(id);
    }

    const rawMinutes = Number(parsed.windDownMinutes);
    const sessionMode = parsed.sessionMode === 'continuous' || parsed.sessionMode === 'timed'
      ? parsed.sessionMode
      : rawMinutes === 0
        ? 'continuous'
        : 'timed';
    const windDownMinutes = Number.isFinite(rawMinutes) && rawMinutes >= 1
      ? Math.min(180, Math.round(rawMinutes))
      : DEFAULT_SETTINGS.windDownMinutes;

    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      sessionMode,
      windDownMinutes,
      sensitivity: pickOne(parsed.sensitivity, ['forgiving', 'standard'], DEFAULT_SETTINGS.sensitivity),
      soundMode: pickOne(parsed.soundMode, ['full', 'gentle', 'off'], DEFAULT_SETTINGS.soundMode),
      soundSource: pickOne(parsed.soundSource, ['synth', 'mix', 'custom'], DEFAULT_SETTINGS.soundSource),
      stereoPanning: typeof parsed.stereoPanning === 'boolean' ? parsed.stereoPanning : DEFAULT_SETTINGS.stereoPanning,
      flySurface: pickOne(parsed.flySurface, ['white', 'parchment', 'slate'], DEFAULT_SETTINGS.flySurface),
      flyPrey: pickOne(parsed.flyPrey, ['housefly', 'ant', 'dot'], DEFAULT_SETTINGS.flyPrey),
      stringSurface: pickOne(parsed.stringSurface, ['light', 'dark'], DEFAULT_SETTINGS.stringSurface),
      stringStyle: pickOne(parsed.stringStyle, ['shoelace', 'yarn'], DEFAULT_SETTINGS.stringStyle),
      windowTime: pickOne(parsed.windowTime, ['day', 'dusk'], DEFAULT_SETTINGS.windowTime),
      tissueMic: typeof parsed.tissueMic === 'boolean' ? parsed.tissueMic : DEFAULT_SETTINGS.tissueMic,
      tissueAccel: typeof parsed.tissueAccel === 'boolean' ? parsed.tissueAccel : DEFAULT_SETTINGS.tissueAccel,
      tissueBuzz: typeof parsed.tissueBuzz === 'boolean' ? parsed.tissueBuzz : DEFAULT_SETTINGS.tissueBuzz,
      tissueSensitivity: pickOne(parsed.tissueSensitivity, ['low', 'medium', 'high'], DEFAULT_SETTINGS.tissueSensitivity),
      cameraMode: pickOne(parsed.cameraMode, ['off', 'hover', 'redlight', 'mirror'], DEFAULT_SETTINGS.cameraMode),
      cameraSensitivity: pickOne(parsed.cameraSensitivity, ['low', 'medium', 'high'], DEFAULT_SETTINGS.cameraSensitivity),
      puppetMode: pickOne(parsed.puppetMode, ['off', 'trackpad', 'remote'], DEFAULT_SETTINGS.puppetMode),
      knownGames: allIds,
      enabledGames: enabled.length > 0 ? enabled : [...allIds],
      players: parsed.players === 1 ? 1 : 2,
      volume: typeof parsed.volume === 'number' ? Math.max(0, Math.min(1, parsed.volume)) : DEFAULT_SETTINGS.volume,
    };
  } catch {
    return { ...DEFAULT_SETTINGS, enabledGames: [...DEFAULT_SETTINGS.enabledGames], knownGames: GAMES.map((g) => g.id) };
  }
}

export function saveSettings(settings) {
  try {
    const payload = { ...settings, knownGames: GAMES.map((g) => g.id) };
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

export function loadStats() {
  const today = todayStamp();
  try {
    const raw = localStorage.getItem(STATS_KEY);
    if (!raw) {
      return { todayDate: today, todayCatches: 0, totalCatches: 0, byGame: {} };
    }
    const parsed = JSON.parse(raw);
    return {
      todayDate: today,
      todayCatches: parsed.todayDate === today ? Number(parsed.todayCatches) || 0 : 0,
      totalCatches: Number(parsed.totalCatches) || 0,
      byGame: parsed.byGame && typeof parsed.byGame === 'object' ? { ...parsed.byGame } : {},
    };
  } catch {
    return { todayDate: today, todayCatches: 0, totalCatches: 0, byGame: {} };
  }
}

export function recordCatch(stats, gameId) {
  const today = todayStamp();
  if (stats.todayDate !== today) {
    stats.todayDate = today;
    stats.todayCatches = 0;
  }
  stats.todayCatches += 1;
  stats.totalCatches += 1;
  stats.byGame[gameId] = (stats.byGame[gameId] || 0) + 1;
  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(stats));
  } catch {
    // Ignore storage errors
  }
  return stats;
}

export function resetStats() {
  const fresh = { todayDate: todayStamp(), todayCatches: 0, totalCatches: 0, byGame: {} };
  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(fresh));
  } catch {
    // Ignore
  }
  return fresh;
}
