// Letterfall's screenshot presets: deterministic game states behind ?shot=.
// The shots are real renders of the game's own code, never edited pictures.
import { COLS, ROWS, drawLetter } from './board.js';
import { findableWords } from './board.js';
import { WORDS } from './words.js';
import { CONTRACTS } from './contracts.js';
import { startGame, endGame } from './game.js';

function put(game, row, col, letter, gold = false) {
  const tile = drawLetter(game.board);
  tile.letter = letter;
  tile.gold = gold;
  game.board.cells[row][col] = tile;
  return tile;
}

function sprinkle(game, count) {
  // Rain a few letters into the pile so the board looks alive.
  for (let i = 0; i < count; i++) {
    const col = Math.floor(game.board.rng() * COLS);
    for (let row = ROWS - 1; row >= 0; row--) {
      if (!game.board.cells[row][col]) {
        game.board.cells[row][col] = drawLetter(game.board);
        break;
      }
    }
  }
}

function settle(game) {
  // Let every column tumble down so no preset tile floats above a gap.
  for (let col = 0; col < COLS; col++) {
    const kept = [];
    for (let row = ROWS - 1; row >= 0; row--) {
      const cell = game.board.cells[row][col];
      if (cell) kept.push(cell);
    }
    for (let row = ROWS - 1, i = 0; row >= 0; row--, i++) {
      game.board.cells[row][col] = i < kept.length ? kept[i] : null;
    }
  }
}

function seedFound(game, entries) {
  game.wordsFound = entries;
  game.score = entries.reduce((sum, e) => sum + e.gain, 0);
  game.longestWord = entries.reduce((m, e) => (e.word.length > m.length ? e.word : m), '');
  game.bestCombo = Math.max(1, ...entries.map((_, i) => i + 1));
}

export function applyShot(game, shot, seed) {
  if (shot === 'title') {
    sprinkle(game, 12);
    game.message = 'Letters are falling — spell your first word!';
    return;
  }
  if (shot === 'play') {
    startGame(game);
    sprinkle(game, 24);
    // A word worth spelling, laid out across the pile and already selected.
    const picks = [
      put(game, 2, 1, 'P'), put(game, 3, 0, 'L'), put(game, 3, 2, 'A'),
      put(game, 2, 4, 'N'), put(game, 4, 3, 'E', true), put(game, 3, 5, 'T'),
    ];
    settle(game);
    game.selection = picks.map((t) => t.id);
    seedFound(game, [
      { word: 'GARDEN', gain: 74, gold: false },
      { word: 'RAIN', gain: 32, gold: false },
      { word: 'STONE', gain: 68, gold: true },
    ]);
    game.score = 1240;
    game.level = 2;
    game.combo = 3;
    game.contract = CONTRACTS.find((c) => c.id === 'gold-rush');
    game.message = 'PLANET is ready — press Enter to clear it!';
    game.messageKind = '';
    return;
  }
  if (shot === 'clear') {
    startGame(game);
    sprinkle(game, 26);
    seedFound(game, [
      { word: 'GARDEN', gain: 74, gold: false },
      { word: 'RAIN', gain: 32, gold: false },
      { word: 'STONE', gain: 68, gold: true },
      { word: 'PLANET', gain: 96, gold: true },
    ]);
    game.score = 1336;
    game.level = 2;
    game.combo = 4;
    game.lastWord = 'PLANET';
    game.lastGain = 96;
    game.contract = CONTRACTS.find((c) => c.id === 'long-haul');
    game.contractsDone = 1;
    game.message = '"PLANET" — +96 points! Combo ×4! Contract done! +50';
    game.messageKind = 'good';
    return { toast: 'PLANET +96 · CONTRACT +50' };
  }
  if (shot === 'end') {
    startGame(game);
    sprinkle(game, 34);
    // One column touches the danger line: the pile wins.
    for (let row = 0; row < ROWS; row++) put(game, row, 6, 'X');
    seedFound(game, [
      { word: 'GARDEN', gain: 74, gold: false },
      { word: 'JOURNEY', gain: 112, gold: true },
      { word: 'PLANET', gain: 96, gold: true },
      { word: 'STONE', gain: 68, gold: true },
      { word: 'RAIN', gain: 32, gold: false },
    ]);
    game.score = 1870;
    game.level = 3;
    game.combo = 0;
    game.bestCombo = 5;
    game.drops = 96;
    endGame(game);
    return;
  }
  return;
}

// The self-test driver lives in main.js (it drives the public game functions);
// this helper finds one spellable word and its tile ids on the current pile.
export function findPlayableWord(game) {
  const words = findableWords(game.board, WORDS).sort((a, b) => b.length - a.length);
  for (const word of words) {
    const need = [...word];
    const ids = [];
    const used = new Set();
    let ok = true;
    for (const ch of need) {
      let found = false;
      for (let row = ROWS - 1; row >= 0 && !found; row--) {
        for (let col = 0; col < COLS && !found; col++) {
          const cell = game.board.cells[row][col];
          if (cell && cell.letter.toLowerCase() === ch && !used.has(cell.id)) {
            used.add(cell.id);
            ids.push(cell.id);
            found = true;
          }
        }
      }
      if (!found) { ok = false; break; }
    }
    if (ok) return { word, ids };
  }
  return null;
}
