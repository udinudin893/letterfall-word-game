// Letterfall's input: mouse clicks on tiles plus a full keyboard game.
import { toggleTile, pickLetter, clearSelection, submitWord } from './game.js';
import { showToast } from './render.js';

export function bindInput(getGame, ui, render) {
  const onSubmit = () => {
    const game = getGame();
    const before = game.score;
    const result = submitWord(game);
    if (result.ok) {
      showToast(`${result.word}  +${result.gain}`);
      if (result.leveled) showToast(`LEVEL ${game.level}!`);
    } else if (result.reason === 'not-a-word') {
      // Shake the selected tiles so the miss reads at a glance.
      for (const id of [...game.selection]) {
        const el = document.querySelector(`.tile[data-id="${id}"]`);
        if (el) {
          el.classList.remove('shake');
          void el.offsetWidth;
          el.classList.add('shake');
        }
      }
    }
    if (game.score !== before || result.ok) render();
    render();
  };

  document.getElementById('btn-submit').addEventListener('click', onSubmit);
  document.getElementById('btn-clear').addEventListener('click', () => {
    clearSelection(getGame());
    render();
  });
  document.getElementById('btn-start').addEventListener('click', () => {
    const game = getGame();
    if (game.phase === 'playing') ui.onRestart();
    else ui.onStart();
  });

  document.addEventListener('keydown', (event) => {
    const game = getGame();
    if (game.phase !== 'playing') {
      if ((event.key === 'Enter' || event.key === ' ') && game.phase !== 'playing') {
        event.preventDefault();
        if (game.phase === 'title') ui.onStart();
        else if (game.phase === 'over') ui.onRestart();
      }
      return;
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      onSubmit();
    } else if (event.key === 'Backspace') {
      event.preventDefault();
      game.selection = game.selection.slice(0, -1);
      render();
    } else if (event.key === 'Escape') {
      clearSelection(game);
      render();
    } else if (/^[a-zA-Z]$/.test(event.key)) {
      const letter = event.key.toUpperCase();
      if (pickLetter(game, letter)) render();
    }
  });

  ui.onTileClick = (id) => {
    if (toggleTile(getGame(), id)) render();
  };
}
