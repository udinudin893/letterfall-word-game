// Letterfall's bootstrap: stage scaling, the game loop, shots and self-test.
import { makeGame, startGame, newRound, tick, toggleTile, submitWord, dropOne, dealFirstContract } from './game.js';
import { refillQueue } from './board.js';
import { renderAll, showToast } from './render.js';
import { bindInput } from './input.js';
import { applyShot, findPlayableWord } from './shots.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7);
const shot = params.get('shot');
const selftest = params.get('selftest') === '1';

let game = makeGame(seed);
refillQueue(game.board);
dealFirstContract(game);

// Scale the fixed 1280x480 stage to fit any window, keeping its aspect.
function fitStage() {
  const stage = document.getElementById('stage');
  const scale = Math.min(window.innerWidth / 1280, window.innerHeight / 480);
  stage.style.transform = `scale(${scale})`;
}
window.addEventListener('resize', fitStage);
fitStage();

const ui = {
  tileEls: null,
  onTileClick: () => {},
  onStart: () => {
    startGame(game);
    render();
  },
  onRestart: () => {
    game = newRound(game);
    refillQueue(game.board);
    dealFirstContract(game);
    render();
  },
};

let needsRender = true;
function render() {
  renderAll(game, ui);
  needsRender = false;
}

bindInput(() => game, ui, render);

// Screenshot presets: deterministic states for the maker's own screenshots.
let shotToast = null;
if (shot) {
  const out = applyShot(game, shot, seed);
  if (out && out.toast) shotToast = out.toast;
  render();
  if (shotToast) showToast(shotToast);
  window.__shotReady = true;
}

// Live play: letters rain on a timer; the loop only re-renders on change.
let last = performance.now();
function loop(now) {
  const dt = Math.min(100, now - last);
  last = now;
  if (game.phase === 'playing' && !shot) {
    const before = game.drops;
    tick(game, dt);
    if (game.drops !== before || game.phase !== 'playing') needsRender = true;
  }
  if (needsRender) render();
  requestAnimationFrame(loop);
}

if (!shot) {
  render();
  window.__shotReady = true;
  requestAnimationFrame(loop);
}

// Self-test (?selftest=1): play the real game by script — drop letters, spell
// a word the pile can make, submit it — and report what happened.
if (selftest) {
  const report = { dropped: 0, words: [], score: 0, errors: [] };
  try {
    startGame(game);
    for (let i = 0; i < 16; i++) dropOne(game);
    report.dropped = game.drops;
    for (let round = 0; round < 4; round++) {
      const play = findPlayableWord(game);
      if (!play) { report.errors.push('no playable word on round ' + round); break; }
      for (const id of play.ids) toggleTile(game, id);
      const before = game.score;
      const result = submitWord(game);
      report.words.push({
        word: play.word, ok: result.ok, gain: result.gain || 0,
        scoreAfter: game.score, delta: game.score - before,
      });
      if (!result.ok) report.errors.push('submit failed for ' + play.word);
      for (let i = 0; i < 4; i++) dropOne(game);
      if (game.phase !== 'playing') break;
    }
    report.score = game.score;
    report.phase = game.phase;
    report.tilesLeft = game.board.cells.flat().filter(Boolean).length;
  } catch (err) {
    report.errors.push('exception: ' + err.message);
  }
  window.__selftest = report;
  document.title = 'SELFTEST ' + JSON.stringify(report);
  render();
  window.__shotReady = true;
}

window.__letterfall = { game: () => game };
