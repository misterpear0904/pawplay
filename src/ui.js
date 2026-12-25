/**
 * PawPlay — Human UI rendering helpers for game deck, stats, controls, and drawer.
 */
import { GAMES, GAME_MAP, WORM_FAVORITE_IDS } from './config.js';

export function formatSeconds(sec) {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

export function renderGameDeck(container, settings, stats, handlers) {
  container.innerHTML = '';

  for (const game of GAMES) {
    const enabled = settings.enabledGames.includes(game.id);
    const catches = stats.byGame[game.id] || 0;

    const card = document.createElement('article');
    card.className = `game-card${enabled ? '' : ' is-excluded'}`;
    card.dataset.gameId = game.id;

    card.innerHTML = `
      <div class="game-preview" data-action="play" role="button" tabindex="0" aria-label="Play ${game.name}">
        ${game.previewSvg}
        <span class="game-cat-tag ${game.category === 'active' ? 'tag-active' : 'tag-calm'}">
          ${game.categoryLabel}
        </span>
      </div>
      <div class="game-body">
        <div class="game-title-row">
          <h3 class="game-title">${game.name}</h3>
          <span class="game-catches">${catches} ${catches === 1 ? 'catch' : 'catches'}</span>
        </div>
        <p class="game-tagline">${game.tagline}</p>
        <p class="game-science">${game.catAppeal}</p>
        <div class="game-footer">
          <label class="switch-label">
            <input type="checkbox" class="toggle-input" data-action="toggle" ${enabled ? 'checked' : ''} aria-label="Include ${game.name} in shuffle" />
            <span class="toggle-track" aria-hidden="true"></span>
            <span>In shuffle</span>
          </label>
          <button type="button" class="btn btn-secondary btn-sm" data-action="play" id="play-${game.id}">Play Now</button>
        </div>
      </div>
    `;

    card.querySelectorAll('[data-action="play"]').forEach((el) => {
      el.addEventListener('click', () => handlers.onPlayGame(game.id));
      if (el.getAttribute('role') === 'button') {
        el.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handlers.onPlayGame(game.id);
          }
        });
      }
    });

    const toggle = card.querySelector('[data-action="toggle"]');
    toggle.addEventListener('change', () => {
      handlers.onToggleGame(game.id, toggle.checked);
    });

    container.appendChild(card);
  }
}

export function renderStats(stats) {
  const todayEl = document.getElementById('stat-today');
  const totalEl = document.getElementById('stat-total');
  const favEl = document.getElementById('stat-favorite');
  if (todayEl) todayEl.textContent = String(stats.todayCatches || 0);
  if (totalEl) totalEl.textContent = String(stats.totalCatches || 0);

  let topId = null;
  let topCount = 0;
  for (const [id, count] of Object.entries(stats.byGame || {})) {
    if (count > topCount && GAME_MAP[id]) {
      topCount = count;
      topId = id;
    }
  }
  if (favEl) favEl.textContent = topId ? GAME_MAP[topId].name : 'Not played yet';
}

export function syncControlsUI(settings) {
  const activeCount = settings.enabledGames.length;
  const shuffleText = settings.shuffleMinutes > 0 && activeCount >= 2
    ? (settings.shuffleMinutes < 1 ? `${Math.round(settings.shuffleMinutes * 60)}s rotate` : `${settings.shuffleMinutes}m rotate`)
    : 'No rotate';
  const sessionSummary = settings.sessionMode === 'continuous'
    ? 'Continuous'
    : `${settings.windDownMinutes}m + cooldown`;
  const summary = document.getElementById('hero-pool-summary');
  if (summary) {
    summary.textContent = `${activeCount} ${activeCount === 1 ? 'game' : 'games'} in shuffle · ${settings.players} ${settings.players === 1 ? 'Cat' : 'Cats'} · ${shuffleText} · ${sessionSummary}`;
  }

  // Segmented buttons across home & drawer
  document.querySelectorAll('.segmented[data-setting]').forEach((group) => {
    const key = group.dataset.setting;
    const current = String(settings[key]);
    group.querySelectorAll('.seg-btn').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.value === current);
    });
  });

  // Session mode row visibility & helper text
  const timedRow = document.getElementById('timed-duration-row');
  if (timedRow) {
    timedRow.hidden = settings.sessionMode === 'continuous';
  }
  const sessionNote = document.getElementById('ctrl-session-note');
  if (sessionNote) {
    if (settings.sessionMode === 'continuous') {
      sessionNote.textContent = 'Plays non-stop until you pause or exit from the Hold 2s menu.';
    } else if (settings.windDownMinutes <= 1) {
      sessionNote.textContent = 'Plays with a gentle 1 min cooldown, then stops.';
    } else {
      sessionNote.textContent = `Plays ${settings.windDownMinutes - 1} min at full speed, then cools down for 1 min and stops.`;
    }
  }
  const customMinInput = document.getElementById('ctrl-wind-custom');
  if (customMinInput && document.activeElement !== customMinInput) {
    customMinInput.value = String(settings.windDownMinutes);
  }

  // Preset chips active state
  const allIds = GAMES.map((g) => g.id);
  const activeIds = GAMES.filter((g) => g.category === 'active').map((g) => g.id);
  const calmIds = GAMES.filter((g) => g.category === 'calm').map((g) => g.id);
  const setMatches = (arr) =>
    arr.length === settings.enabledGames.length &&
    arr.every((id) => settings.enabledGames.includes(id));

  document.querySelectorAll('.chip[data-preset]').forEach((chip) => {
    const p = chip.dataset.preset;
    const on = (p === 'all' && setMatches(allIds)) ||
      (p === 'worms' && setMatches(WORM_FAVORITE_IDS)) ||
      (p === 'active' && setMatches(activeIds)) ||
      (p === 'calm' && setMatches(calmIds));
    chip.classList.toggle('is-active', on);
  });

  // Volume & haptics
  const volInput = document.getElementById('ctrl-volume');
  const volVal = document.getElementById('ctrl-volume-val');
  if (volInput) volInput.value = String(Math.round(settings.volume * 100));
  if (volVal) volVal.textContent = `${Math.round(settings.volume * 100)}%`;

  const hapticsEl = document.getElementById('ctrl-haptics');
  if (hapticsEl) hapticsEl.checked = Boolean(settings.haptics);
}

export function renderDrawerGames(container, currentGameId, onSelect) {
  container.innerHTML = '';
  for (const game of GAMES) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `drawer-game-btn${game.id === currentGameId ? ' is-current' : ''}`;
    btn.textContent = game.name;
    btn.addEventListener('click', () => onSelect(game.id));
    container.appendChild(btn);
  }
}
