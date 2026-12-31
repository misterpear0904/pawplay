/**
 * PawPlay — Human UI rendering helpers for game deck, stats, controls,
 * custom soundboard slots, and in-game / remote game pickers.
 */
import { GAMES, GAME_MAP, ANTI_BOREDOM_IDS, WORM_FAVORITE_IDS } from './config.js';
import { DEFAULT_SOUND_SLOTS } from './soundboard.js';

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
    const tagClass = game.category === 'novelty'
      ? 'tag-novelty'
      : game.category === 'active'
        ? 'tag-active'
        : 'tag-calm';

    const card = document.createElement('article');
    card.className = `game-card${enabled ? '' : ' is-excluded'}`;
    card.dataset.gameId = game.id;

    const tipHtml = game.setupTip
      ? `<p class="game-setup-tip"><strong>Setup:</strong> ${game.setupTip}</p>`
      : '';

    card.innerHTML = `
      <div class="game-preview" data-action="play" role="button" tabindex="0" aria-label="Play ${game.name}">
        ${game.previewSvg}
        <span class="game-cat-tag ${tagClass}">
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
        ${tipHtml}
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
  const extras = [];
  if (settings.cameraMode && settings.cameraMode !== 'off') extras.push(`Cam: ${settings.cameraMode}`);
  if (settings.puppetMode && settings.puppetMode !== 'off') extras.push(`Puppet: ${settings.puppetMode}`);
  const summary = document.getElementById('hero-pool-summary');
  if (summary) {
    const extraStr = extras.length ? ` · ${extras.join(' · ')}` : '';
    summary.textContent = `${activeCount} ${activeCount === 1 ? 'game' : 'games'} in shuffle · ${settings.players} ${settings.players === 1 ? 'Cat' : 'Cats'} · ${shuffleText} · ${sessionSummary}${extraStr}`;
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
      (p === 'novelty' && setMatches(ANTI_BOREDOM_IDS)) ||
      (p === 'worms' && setMatches(WORM_FAVORITE_IDS)) ||
      (p === 'active' && setMatches(activeIds)) ||
      (p === 'calm' && setMatches(calmIds));
    chip.classList.toggle('is-active', on);
  });

  // Volume & checkboxes
  const volInput = document.getElementById('ctrl-volume');
  const volVal = document.getElementById('ctrl-volume-val');
  if (volInput) volInput.value = String(Math.round(settings.volume * 100));
  if (volVal) volVal.textContent = `${Math.round(settings.volume * 100)}%`;

  const setCheck = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.checked = Boolean(val);
  };
  setCheck('ctrl-haptics', settings.haptics);
  setCheck('ctrl-stereo', settings.stereoPanning);
  setCheck('ctrl-tissue-mic', settings.tissueMic);
  setCheck('ctrl-tissue-accel', settings.tissueAccel);
  setCheck('ctrl-tissue-buzz', settings.tissueBuzz);
}

export function renderDrawerGames(container, currentGameId, onSelect) {
  if (!container) return;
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

export function renderSoundboard(container, savedClipsMap, recordingSlotId, handlers) {
  if (!container) return;
  container.innerHTML = '';

  for (const slot of DEFAULT_SOUND_SLOTS) {
    const rec = savedClipsMap.get(slot.id);
    const isRec = recordingSlotId === slot.id;
    const label = rec && rec.label ? rec.label : slot.defaultLabel;
    const sec = rec && rec.durationMs ? (rec.durationMs / 1000).toFixed(1) : null;

    const card = document.createElement('div');
    card.className = `sound-slot${rec ? ' is-recorded' : ''}${isRec ? ' is-recording' : ''}`;

    const top = document.createElement('div');
    top.className = 'sound-slot-top';
    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'sound-slot-name';
    input.value = label;
    input.maxLength = 26;
    input.setAttribute('aria-label', `Name for ${slot.defaultLabel}`);
    input.addEventListener('change', () => {
      if (handlers.onRename) handlers.onRename(slot.id, input.value.trim() || slot.defaultLabel);
    });
    top.appendChild(input);

    const meta = document.createElement('div');
    meta.className = 'sound-slot-meta';
    if (isRec) {
      meta.textContent = 'Recording... (auto-stops at 4s)';
    } else if (rec) {
      meta.textContent = `Saved (${sec}s) · Ready offline`;
    } else {
      meta.textContent = slot.hint;
    }

    const actions = document.createElement('div');
    actions.className = 'sound-slot-actions';

    const recBtn = document.createElement('button');
    recBtn.type = 'button';
    recBtn.className = isRec ? 'btn btn-danger btn-xs' : 'btn btn-primary btn-xs';
    recBtn.textContent = isRec ? 'Stop' : rec ? 'Re-record' : 'Record (4s)';
    recBtn.addEventListener('click', () => {
      if (isRec) handlers.onStopRecord();
      else handlers.onStartRecord(slot.id, input.value.trim() || slot.defaultLabel);
    });
    actions.appendChild(recBtn);

    if (rec && !isRec) {
      const playBtn = document.createElement('button');
      playBtn.type = 'button';
      playBtn.className = 'btn btn-secondary btn-xs';
      playBtn.textContent = 'Play';
      playBtn.addEventListener('click', () => handlers.onPlay(slot.id));
      actions.appendChild(playBtn);

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'btn btn-ghost btn-xs';
      delBtn.textContent = 'Delete';
      delBtn.addEventListener('click', () => handlers.onDelete(slot.id));
      actions.appendChild(delBtn);
    }

    card.appendChild(top);
    card.appendChild(meta);
    card.appendChild(actions);
    container.appendChild(card);
  }
}
