// ECHO ATLAS v1.2 LEAN — mouse + keyboard input. Hit-tests the atlas
// worlds and the clickable rects ui.js records each frame.
import { ATLAS, screenToLogical } from './render.js';
import { WORLDS } from './config.js';

export function attachInput(canvas, game) {
  function canvasPos(ev) {
    const r = canvas.getBoundingClientRect();
    return {
      x: ((ev.clientX - r.left) / r.width) * 1280,
      y: ((ev.clientY - r.top) / r.height) * 720,
    };
  }

  function worldAt(sx, sy) {
    const p = screenToLogical(game.cam, sx, sy);
    let best = null;
    let bestD = Infinity;
    for (const w of WORLDS) {
      const d = Math.hypot(p.x - w.x, p.y - w.y);
      if (d < w.r + 14 && d < bestD) { best = w; bestD = d; }
    }
    return best;
  }

  function clickRect(sx, sy) {
    const rects = game.view.hitRects;
    for (let i = rects.length - 1; i >= 0; i--) {
      const rc = rects[i];
      if (sx >= rc.x && sx <= rc.x + rc.w && sy >= rc.y && sy <= rc.y + rc.h) return rc.id;
    }
    return null;
  }

  canvas.addEventListener('click', (ev) => {
    game.audio.unlock();
    const { x, y } = canvasPos(ev);
    if (game.view.dangerChoice) {
      const id = clickRect(x, y);
      if (id === 'mode-direct') game.chooseMode('direct');
      else if (id === 'mode-shielded') game.chooseMode('shielded');
      return;
    }
    const id = clickRect(x, y);
    if (id) { game.pressButton(id); return; }
    if (x >= ATLAS.x && x <= ATLAS.x + ATLAS.w && y >= ATLAS.y && y <= ATLAS.y + ATLAS.h) {
      const w = worldAt(x, y);
      if (w) game.selectWorld(w.id);
    }
  });

  window.addEventListener('keydown', (ev) => {
    if (ev.repeat) return;
    game.audio.unlock();
    const k = ev.key;
    if (k === ' ') { ev.preventDefault(); game.pressButton('travel'); }
    else if (k === 'e' || k === 'E') game.pressButton('survey');
    else if (k === 'q' || k === 'Q') game.pressButton('bridge');
    else if (k === 'f' || k === 'F') game.pressButton('service');
    else if (k === 'r' || k === 'R') game.pressButton('restart');
    else if (k === 'm' || k === 'M') game.pressButton('mute');
    else if (k === 'Enter') game.pressButton('begin');
  });
}
