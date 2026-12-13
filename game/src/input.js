// Sunward Orchard — mouse and keyboard, both first-class.
// Mouse: click a gardener, click a blue tile to move, click a blight in red range
// to see the forecast, click buttons. Keyboard: WASD/arrows move the cursor,
// Enter/Space confirms (select / move / target), Tab cycles gardeners, 1-2 pick
// tools (1-3 pick grafts), E ends the turn, Esc cancels, M mutes.

import { BX, BY, TILE } from './render-terraces.js';
import { COLS, ROWS } from './sun-band.js';
import { layoutButtons } from './render-hud.js';

export function attachInput(canvas, getState, actions) {
  function toCanvas(event) {
    const rect = canvas.getBoundingClientRect();
    return [
      ((event.clientX - rect.left) / rect.width) * 1280,
      ((event.clientY - rect.top) / rect.height) * 720,
    ];
  }

  canvas.addEventListener('pointerdown', (event) => {
    const state = getState();
    const [mx, my] = toCanvas(event);
    // Buttons first — they sit above the board and panel.
    for (const b of layoutButtons(state)) {
      if (mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h) {
        if (!b.disabled) actions.button(b.id);
        return;
      }
    }
    const tx = Math.floor((mx - BX) / TILE);
    const ty = Math.floor((my - BY) / TILE);
    if (tx >= 0 && tx < COLS && ty >= 0 && ty < ROWS) actions.tile(tx, ty);
  });

  canvas.addEventListener('pointermove', (event) => {
    const [mx, my] = toCanvas(event);
    const tx = Math.floor((mx - BX) / TILE);
    const ty = Math.floor((my - BY) / TILE);
    if (tx >= 0 && tx < COLS && ty >= 0 && ty < ROWS) actions.hover(tx, ty);
  });

  window.addEventListener('keydown', (event) => {
    const state = getState();
    const key = event.key.toLowerCase();
    const cursor = state.cursor;
    if (key === 'arrowleft' || key === 'a') cursor.x = Math.max(0, cursor.x - 1);
    else if (key === 'arrowright' || key === 'd') cursor.x = Math.min(COLS - 1, cursor.x + 1);
    else if (key === 'arrowup' || key === 'w') cursor.y = Math.max(0, cursor.y - 1);
    else if (key === 'arrowdown' || key === 's') cursor.y = Math.min(ROWS - 1, cursor.y + 1);
    else if (key === 'enter' || key === ' ') {
      if (state.pending) actions.button('confirm');
      else if (state.phase === 'graft' || state.phase === 'victory' || state.phase === 'defeat') actions.button('next');
      else actions.tile(cursor.x, cursor.y);
    }
    else if (key === 'tab') { event.preventDefault(); actions.button('nextunit'); }
    else if (key === 'e') actions.button('endturn');
    else if (key === 'm') actions.button('mute');
    else if (key === 'escape') actions.cancel();
    else if (['1', '2', '3'].includes(key)) actions.numberKey(Number(key));
    else return;
    if (key.startsWith('arrow') || key === ' ') event.preventDefault();
  });
}
