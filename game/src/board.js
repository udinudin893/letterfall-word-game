// Letterfall's pile: a grid of letter tiles that fall, stack, clear and tumble.
import { LETTER_BAG } from './words.js';
import { makeRng, pickWeighted } from './rng.js';

export const COLS = 7;
export const ROWS = 6;
export const GOLD_CHANCE = 0.08;

export function makeBoard(seed) {
  const rng = makeRng(seed);
  return {
    rng,
    // cells[row][col], row 0 is the top. A cell is null or {letter, gold, id}.
    cells: Array.from({ length: ROWS }, () => Array(COLS).fill(null)),
    nextId: 1,
    // The next three letters, shown in the side panel.
    queue: [],
  };
}

export function drawLetter(board) {
  const letter = pickWeighted(board.rng, LETTER_BAG);
  return { letter, gold: board.rng() < GOLD_CHANCE, id: board.nextId++ };
}

export function refillQueue(board) {
  while (board.queue.length < 3) board.queue.push(drawLetter(board));
}

// Drop one letter into a column. Returns 'ok', 'full' (column has no room)
// or 'buried' (no column has room at all).
export function dropLetter(board, col) {
  const columns = [...Array(COLS).keys()];
  if (col === undefined || col === null) {
    // Prefer emptier columns so the pile grows evenly, not in one spike.
    const emptiest = columns
      .map((c) => [c, columnHeight(board, c)])
      .sort((a, b) => a[1] - b[1] || board.rng() - 0.5)
      .slice(0, 3);
    col = emptiest[Math.floor(board.rng() * emptiest.length)][0];
  }
  const letter = board.queue.length > 0 ? board.queue.shift() : drawLetter(board);
  refillQueue(board);
  for (let row = ROWS - 1; row >= 0; row--) {
    if (!board.cells[row][col]) {
      board.cells[row][col] = letter;
      return { status: 'ok', row, col, letter };
    }
  }
  return { status: 'full', col, letter };
}

export function columnHeight(board, col) {
  let h = 0;
  for (let row = 0; row < ROWS; row++) if (board.cells[row][col]) h++;
  return h;
}

export function isColumnFull(board, col) {
  return columnHeight(board, col) >= ROWS;
}

export function boardIsFull(board) {
  for (let c = 0; c < COLS; c++) if (!isColumnFull(board, c)) return false;
  return true;
}

// Remove tiles by id and let the tiles above tumble down (gravity).
export function clearTiles(board, ids) {
  const gone = new Set(ids);
  for (let col = 0; col < COLS; col++) {
    const kept = [];
    for (let row = ROWS - 1; row >= 0; row--) {
      const cell = board.cells[row][col];
      if (cell && !gone.has(cell.id)) kept.push(cell);
    }
    for (let row = ROWS - 1, i = 0; row >= 0; row--, i++) {
      board.cells[row][col] = i < kept.length ? kept[i] : null;
    }
  }
}

// Every word a player could spell from the tiles on the board right now
// (used by the self-test and by the hint in the side panel).
export function findableWords(board, dictionary) {
  const letters = [];
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      const cell = board.cells[row][col];
      if (cell) letters.push(cell.letter.toLowerCase());
    }
  }
  const counts = {};
  for (const l of letters) counts[l] = (counts[l] || 0) + 1;
  const out = [];
  for (const word of dictionary) {
    if (word.length < 3 || word.length > letters.length) continue;
    const need = {};
    let ok = true;
    for (const ch of word) {
      need[ch] = (need[ch] || 0) + 1;
      if (need[ch] > (counts[ch] || 0)) { ok = false; break; }
    }
    if (ok) out.push(word);
  }
  return out;
}
