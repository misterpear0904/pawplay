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

export function loadSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS, enabledGames: [...DEFAULT_SETTINGS.enabledGames] };
    const parsed = JSON.parse(raw);
    const validIds = new Set(GAMES.map((g) => g.id));
    const enabled = Array.isArray(parsed.enabledGames)
      ? parsed.enabledGames.filter((id) => validIds.has(id))
      : [...DEFAULT_SETTINGS.enabledGames];
    const rawMinutes = Number(parsed.windDownMinutes);
    let sessionMode = parsed.sessionMode === 'continuous' || parsed.sessionMode === 'timed'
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
      enabledGames: enabled.length > 0 ? enabled : [...DEFAULT_SETTINGS.enabledGames],
      players: parsed.players === 1 ? 1 : 2,
      volume: typeof parsed.volume === 'number' ? Math.max(0, Math.min(1, parsed.volume)) : DEFAULT_SETTINGS.volume,
    };
  } catch {
    return { ...DEFAULT_SETTINGS, enabledGames: [...DEFAULT_SETTINGS.enabledGames] };
  }
}

export function saveSettings(settings) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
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
