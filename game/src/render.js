// Letterfall's renderer: draws the pile, the HUD and the overlays into the DOM.
import { COLS, ROWS } from './board.js';
import { selectedWord } from './game.js';
import { LETTER_VALUES } from './words.js';

const $ = (id) => document.getElementById(id);

export function renderAll(game, ui) {
  renderHud(game);
  renderBoard(game, ui);
  renderTray(game);
  renderSide(game);
  renderOverlay(game, ui);
}

export function renderHud(game) {
  $('hud-score').textContent = game.score;
  $('hud-level').textContent = game.level;
  const combo = $('hud-combo');
  combo.textContent = '×' + Math.max(1, game.combo);
  combo.classList.toggle('hot', game.combo >= 3);
  $('hud-words').textContent = game.wordsFound.length;
  $('hud-best').textContent = Math.max(game.best, game.score);
}

export function renderBoard(game, ui) {
  const board = $('board');
  // Build the tile divs once; afterwards only update what changed.
  if (!ui.tileEls) {
    ui.tileEls = new Map();
    for (let row = 0; row < ROWS; row++) {
      for (let col = 0; col < COLS; col++) {
        const cell = document.createElement('div');
        cell.className = 'cell';
        cell.dataset.row = row;
        cell.dataset.col = col;
        board.appendChild(cell);
      }
    }
  }
  const seen = new Set();
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      const cell = game.board.cells[row][col];
      const holder = board.children[row * COLS + col];
      if (!cell) {
        holder.textContent = '';
        continue;
      }
      seen.add(cell.id);
      let el = ui.tileEls.get(cell.id);
      if (!el) {
        el = document.createElement('div');
        el.className = 'tile falling';
        el.dataset.id = cell.id;
        el.addEventListener('click', () => ui.onTileClick(cell.id));
        ui.tileEls.set(cell.id, el);
      }
      el.querySelector('b')?.remove();
      el.querySelector('small')?.remove();
      const letter = document.createElement('b');
      letter.textContent = cell.letter;
      const value = document.createElement('small');
      value.textContent = LETTER_VALUES[cell.letter] ?? 1;
      el.appendChild(letter);
      el.appendChild(value);
      el.classList.toggle('gold', !!cell.gold);
      el.classList.toggle('selected', game.selection.includes(cell.id));
      if (el.parentElement !== holder) holder.appendChild(el);
    }
  }
  for (const [id, el] of [...ui.tileEls]) {
    if (!seen.has(id)) {
      el.remove();
      ui.tileEls.delete(id);
    }
  }
  const msg = $('board-message');
  msg.textContent = game.message;
  msg.className = game.messageKind === 'good' ? 'good' : game.messageKind === 'bad' ? 'bad' : '';
}

export function renderTray(game) {
  const tray = $('word-tray');
  tray.textContent = '';
  const tiles = game.selection
    .map((id) => {
      for (let row = 0; row < ROWS; row++) {
        for (let col = 0; col < COLS; col++) {
          const cell = game.board.cells[row][col];
          if (cell && cell.id === id) return cell;
        }
      }
      return null;
    })
    .filter(Boolean);
  if (tiles.length === 0) {
    const empty = document.createElement('span');
    empty.className = 'tray-empty';
    empty.textContent = game.phase === 'playing'
      ? 'Click tiles or type letters to spell a word…'
      : 'Press PLAY to start the rain of letters.';
    tray.appendChild(empty);
  } else {
    for (const t of tiles) {
      const chip = document.createElement('span');
      chip.className = 'tray-letter' + (t.gold ? ' gold' : '');
      chip.textContent = t.letter;
      tray.appendChild(chip);
    }
    const word = tiles.map((t) => t.letter).join('');
    const score = document.createElement('span');
    score.className = 'tray-score';
    score.textContent = word;
    tray.appendChild(score);
  }
  $('btn-submit').disabled = game.phase !== 'playing' || game.selection.length < 1;
  $('btn-clear').disabled = game.phase !== 'playing' || game.selection.length < 1;
}

export function renderSide(game) {
  const next = $('next-letters');
  next.textContent = '';
  for (const t of game.board.queue.slice(0, 3)) {
    const tile = document.createElement('div');
    tile.className = 'next-tile' + (t.gold ? ' gold' : '');
    tile.textContent = t.letter;
    next.appendChild(tile);
  }
  const intoLevel = game.wordsFound.length % 5;
  $('level-fill').style.width = (intoLevel / 5) * 100 + '%';
  $('level-note').textContent = intoLevel === 0 && game.wordsFound.length > 0
    ? `Level ${game.level} — letters fall every ${(2600 - (game.level - 1) * 180) / 1000}s.`
    : `${5 - intoLevel} word${5 - intoLevel === 1 ? '' : 's'} to level ${game.level + 1} — letters fall faster.`;
  $('longest-word').textContent = game.longestWord || '—';
  const contract = $('contract-text');
  if (game.contract) {
    contract.innerHTML = `<b>${game.contract.title}</b> — ${game.contract.blurb} <span class="contract-done">${game.contractsDone > 0 ? `· ${game.contractsDone} done` : ''}</span>`;
  } else {
    contract.textContent = '—';
  }
  const found = $('found-list');
  found.textContent = '';
  for (const entry of game.wordsFound.slice(-14)) {
    const li = document.createElement('li');
    li.textContent = `${entry.word} +${entry.gain}`;
    if (entry.gold) li.classList.add('gold-word');
    found.appendChild(li);
  }
}

export function renderOverlay(game, ui) {
  const overlay = $('overlay');
  const title = $('overlay-title');
  const sub = $('overlay-sub');
  const body = $('overlay-body');
  const btn = $('overlay-btn');
  if (game.phase === 'title') {
    overlay.classList.remove('hidden');
    title.innerHTML = 'LETTER<span>FALL</span>';
    sub.textContent = 'Harvest words from a falling pile — before it buries you.';
    body.innerHTML = `<b>The twist:</b> most word games hand you a rack. Here the <b>pile is the rack</b> — and it never stops growing. Letters rain into 7 columns; you spell words from the pile itself, and every word you clear digs the pile back down.<br><br>
      <b>Contracts:</b> each round sets a bonus challenge — “use a gold tile”, “no E allowed”, “clear 5+ tiles at once” — worth <b>+50</b> when your word meets it. Chasing the contract beats always spelling the longest word.<br><br>
      <b>How to play:</b> click tiles (or type letters) to spell a word of 3+ letters, then <b>Submit</b>. Real words clear their tiles and the pile above tumbles down. Longer words score more, back-to-back words build a <b>combo</b>, gold letters are worth <b>double</b>. Every 5 words the rain falls faster. If any column touches the danger line, you are <b>buried</b>.`;
    btn.textContent = 'PLAY';
    btn.onclick = () => ui.onStart();
  } else if (game.phase === 'over') {
    overlay.classList.remove('hidden');
    title.innerHTML = 'BUR<span>IED!</span>';
    sub.textContent = 'The pile reached the danger line.';
    const best = game.wordsFound.reduce((m, e) => (e.gain > m.gain ? e : m), { word: '—', gain: 0 });
    body.innerHTML = `<div class="stat-grid">
      <div>Final score<br><b>${game.score}</b></div>
      <div>Words found<br><b>${game.wordsFound.length}</b></div>
      <div>Longest word<br><b>${game.longestWord || '—'}</b></div>
      <div>Best combo<br><b>×${Math.max(1, game.bestCombo)}</b></div>
      <div>Best word<br><b>${best.word} (+${best.gain})</b></div>
      <div>Letters dropped<br><b>${game.drops}</b></div>
    </div><br>Tip: short words dig fast, long words score big. Clear a column's base and the whole column tumbles.`;
    btn.textContent = 'PLAY AGAIN';
    btn.onclick = () => ui.onRestart();
  } else {
    overlay.classList.add('hidden');
  }
  $('btn-start').textContent = game.phase === 'playing' ? 'RESTART' : 'START';
}

export function showToast(text) {
  const toast = $('toast');
  toast.textContent = text;
  toast.classList.remove('hidden');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => toast.classList.add('hidden'), 2600);
}
