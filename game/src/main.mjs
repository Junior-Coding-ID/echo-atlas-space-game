// ECHO ATLAS — browser entry point. Boots the canvas, wires mouse and
// keyboard to the engine, and runs the animation loop. With ?shot=<name> it
// stages that screenshot scene and draws exactly one fixed-time frame, so a
// headless capture is deterministic.

import { DISCOVERIES } from './data.mjs';
import {
  WORLD_BY_ID, applyAction, beginExpedition, createGame,
  restartGame, revealedBridges,
} from './engine.mjs';
import { CANVAS_H, CANVAS_W, MAP_X, MAP_Y, draw } from './render.mjs';
import { SHOT_NAMES, stageShot } from './shots.mjs';

export const SHOT_TIME = 2.4;

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

let game = createGame();
let ui = { popup: null };

function announce() {
  if (!statusEl) return;
  statusEl.textContent = game.phase === 'title'
    ? 'Echo Atlas title screen. Click to begin.'
    : `Aster-01 at ${WORLD_BY_ID[game.loc].name}. Fuel ${game.fuel}, energy ${game.energy}, hull ${game.hull}.`;
}

function render(time) {
  draw(ctx, game, ui, time);
  announce();
}

function dismissPopup() {
  if (ui.popup) {
    ui.popup = null;
    return true;
  }
  return false;
}

function trySurvey() {
  if (game.phase !== 'play') return;
  const before = game.loc;
  try {
    game = applyAction(game, { kind: 'survey' });
    ui.popup = DISCOVERIES[before];
  } catch {
    // Illegal here (already surveyed, not enough energy, Veil locked):
    // a quiet no-op, the panel already explains why.
  }
}

function tryBridge() {
  if (game.phase !== 'play') return;
  if (game.bridge !== null) {
    const br = game.bridge;
    const endpoints = { alpha: ['lumen', 'nereid'], beta: ['vesper', 'orison'] }[br];
    if (endpoints.includes(game.loc)) {
      const to = endpoints[0] === game.loc ? endpoints[1] : endpoints[0];
      try {
        game = applyAction(game, { kind: 'crossBridge', to });
      } catch { /* not enough fuel: panel shows it */ }
    }
    return;
  }
  const revealed = revealedBridges(game);
  if (revealed.length === 0) return;
  const here = revealed.find((b) => b.a === game.loc || b.b === game.loc) ?? revealed[0];
  try {
    game = applyAction(game, { kind: 'openBridge', bridge: here.id });
  } catch { /* not enough energy */ }
}

function tryService() {
  if (game.phase !== 'play') return;
  try {
    game = applyAction(game, { kind: 'service' });
  } catch { /* not eligible here */ }
}

function tryTravel() {
  if (game.phase !== 'play') return;
  if (game.selected === game.loc) return;
  try {
    game = applyAction(game, { kind: 'travel', to: game.selected });
  } catch { /* not a neighbour, or not enough fuel */ }
}

function onKey(event) {
  if (dismissPopup()) {
    render(performance.now() / 1000);
    return;
  }
  const key = event.key.toLowerCase();
  if (game.phase === 'title' && (key === 'enter' || key === ' ')) {
    game = beginExpedition(game);
  } else if (key === 'e') {
    trySurvey();
  } else if (key === 'q') {
    tryBridge();
  } else if (key === 'f') {
    tryService();
  } else if (key === ' ') {
    event.preventDefault();
    tryTravel();
  } else if (key === 'r') {
    game = restartGame();
    ui.popup = null;
  }
  render(performance.now() / 1000);
}

function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = CANVAS_W / rect.width;
  const scaleY = CANVAS_H / rect.height;
  return {
    x: (event.clientX - rect.left) * scaleX,
    y: (event.clientY - rect.top) * scaleY,
  };
}

function pickWorld(p) {
  let best = null;
  let bestD = Infinity;
  for (const w of Object.values(WORLD_BY_ID)) {
    const dx = p.x - (MAP_X + w.x);
    const dy = p.y - (MAP_Y + w.y);
    const d = Math.hypot(dx, dy);
    if (d < w.r + 12 && d < bestD) {
      best = w;
      bestD = d;
    }
  }
  return best;
}

function onClick(event) {
  if (dismissPopup()) {
    render(performance.now() / 1000);
    return;
  }
  if (game.phase === 'title') {
    game = beginExpedition(game);
    render(performance.now() / 1000);
    return;
  }
  if (game.phase === 'won' || game.phase === 'lost') return;
  const world = pickWorld(canvasPoint(event));
  if (world) {
    if (game.selected === world.id && event.detail === 2) {
      tryTravel();
    } else {
      game = { ...game, selected: world.id };
    }
  }
  render(performance.now() / 1000);
}

function main() {
  canvas.width = CANVAS_W;
  canvas.height = CANVAS_H;
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  if (shot && SHOT_NAMES.includes(shot)) {
    const staged = stageShot(shot, SHOT_TIME);
    game = staged.game;
    ui = staged.ui;
    render(SHOT_TIME);
    document.title = `ECHO ATLAS — shot ${shot}`;
    window.__echoShot = shot;
    return;
  }
  document.addEventListener('keydown', onKey);
  canvas.addEventListener('click', onClick);
  const loop = () => {
    render(performance.now() / 1000);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

main();
