// Letterfall's game state: phases, scoring, levels, combos, win/lose.
// The pile is the rack — and it never stops growing.
import {
  COLS, ROWS, makeBoard, dropLetter, clearTiles, isColumnFull,
} from './board.js';
import { isWord, scoreWord } from './words.js';
import { CONTRACT_BONUS, dealContract } from './contracts.js';

export const WORDS_PER_LEVEL = 5;
export const BASE_DROP_MS = 2600;
export const DROP_STEP_MS = 180;
export const MIN_DROP_MS = 900;

export function dropIntervalMs(level) {
  return Math.max(MIN_DROP_MS, BASE_DROP_MS - (level - 1) * DROP_STEP_MS);
}

export function makeGame(seed) {
  return {
    seed,
    phase: 'title', // 'title' | 'playing' | 'over'
    board: makeBoard(seed),
    score: 0,
    best: 0,
    level: 1,
    combo: 0,
    bestCombo: 0,
    wordsFound: [],
    longestWord: '',
    selection: [], // tile ids, in click order
    dropTimer: 0,
    message: '',
    messageKind: '',
    lastGain: 0,
    lastWord: '',
    drops: 0,
    contract: null, // dealt on first start so the title screen shows it too
    contractsDone: 0,
  };
}

export function dealFirstContract(game) {
  if (!game.contract) game.contract = dealContract(game.board.rng, null);
}

export function tileAt(game, id) {
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      const cell = game.board.cells[row][col];
      if (cell && cell.id === id) return { ...cell, row, col };
    }
  }
  return null;
}

export function selectedTiles(game) {
  return game.selection.map((id) => tileAt(game, id)).filter(Boolean);
}

export function selectedWord(game) {
  return selectedTiles(game).map((t) => t.letter).join('');
}

export function toggleTile(game, id) {
  if (game.phase !== 'playing') return false;
  const at = game.selection.indexOf(id);
  if (at >= 0) {
    // Deselecting a tile drops it and every tile picked after it.
    game.selection = game.selection.slice(0, at);
  } else {
    game.selection.push(id);
  }
  return true;
}

export function pickLetter(game, letter) {
  // Keyboard: take the lowest unselected tile carrying this letter.
  if (game.phase !== 'playing') return false;
  for (let row = ROWS - 1; row >= 0; row--) {
    for (let col = 0; col < COLS; col++) {
      const cell = game.board.cells[row][col];
      if (cell && cell.letter === letter && !game.selection.includes(cell.id)) {
        game.selection.push(cell.id);
        return true;
      }
    }
  }
  return false;
}

export function clearSelection(game) {
  game.selection = [];
}

export function submitWord(game) {
  if (game.phase !== 'playing') return { ok: false, reason: 'not-playing' };
  const tiles = selectedTiles(game);
  const word = tiles.map((t) => t.letter).join('');
  if (word.length < 3) {
    game.combo = 0;
    game.message = 'Too short — words need at least 3 letters.';
    game.messageKind = 'bad';
    return { ok: false, reason: 'short', word };
  }
  if (!isWord(word)) {
    game.combo = 0;
    game.message = `"${word}" is not in the word list — try another.`;
    game.messageKind = 'bad';
    // A miss costs pressure: a letter drops at once.
    dropOne(game);
    return { ok: false, reason: 'not-a-word', word };
  }
  const base = scoreWord(tiles);
  const comboMult = 1 + 0.25 * game.combo;
  let gain = Math.round(base * Math.min(comboMult, 3));
  // Contracts: a rotating bonus challenge, worth +50 when the word meets it.
  let contractDone = false;
  if (game.contract && game.contract.check(word, tiles)) {
    gain += CONTRACT_BONUS;
    game.contractsDone += 1;
    contractDone = true;
    game.contract = dealContract(game.board.rng, game.contract.id);
  }
  game.score += gain;
  game.lastGain = gain;
  game.lastWord = word;
  game.combo += 1;
  game.bestCombo = Math.max(game.bestCombo, game.combo);
  game.wordsFound.push({ word, gain, gold: tiles.some((t) => t.gold) });
  if (word.length > game.longestWord.length) game.longestWord = word;
  clearTiles(game.board, tiles.map((t) => t.id));
  game.selection = [];
  const leveled = game.wordsFound.length % WORDS_PER_LEVEL === 0;
  if (leveled) game.level += 1;
  game.message = leveled
    ? `"${word}" — +${gain} points! LEVEL ${game.level}: letters fall faster!`
    : `"${word}" — +${gain} points!` + (game.combo > 1 ? ` Combo ×${game.combo}!` : '')
      + (contractDone ? ' Contract done! +50' : '');
  game.messageKind = 'good';
  return { ok: true, word, gain, leveled, contractDone };
}

export function dropOne(game) {
  let result = dropLetter(game.board);
  if (result.status === 'full') {
    // The chosen column was full: try the other columns before giving up.
    for (let c = 0; c < COLS; c++) {
      const retry = dropLetter(game.board, c);
      if (retry.status === 'ok') { result = retry; break; }
    }
  }
  game.drops += 1;
  // The pile buries you the moment ANY column touches the danger line.
  let buried = result.status !== 'ok';
  if (!buried) {
    for (let c = 0; c < COLS; c++) {
      if (isColumnFull(game.board, c)) { buried = true; break; }
    }
  }
  if (buried) endGame(game);
  return result;
}

export function tick(game, dtMs) {
  if (game.phase !== 'playing') return;
  game.dropTimer += dtMs;
  const interval = dropIntervalMs(game.level);
  while (game.dropTimer >= interval) {
    game.dropTimer -= interval;
    dropOne(game);
    if (game.phase !== 'playing') break;
  }
}

export function endGame(game) {
  game.phase = 'over';
  game.selection = [];
  game.best = Math.max(game.best, game.score);
  game.message = 'The pile reached the top — buried!';
  game.messageKind = 'bad';
}

export function startGame(game) {
  dealFirstContract(game);
  game.phase = 'playing';
  game.dropTimer = 0;
  game.message = 'Letters are falling — spell your first word!';
  game.messageKind = '';
}

export function newRound(game) {
  const fresh = makeGame(game.seed + 1);
  fresh.best = game.best;
  return fresh;
}
