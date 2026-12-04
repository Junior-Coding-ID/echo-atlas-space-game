// ECHO ATLAS — screenshot scenes. Each scene plays the real rules forward
// from a fresh game with a fixed script of legal actions, so every frame is
// what a short game really looks like — no mockups, no hand-placed pixels.
// Scenes: title | play | bridge | complete.

import { DISCOVERIES } from './data.mjs';
import { applyAction, beginExpedition, createGame } from './engine.mjs';

const TRAVEL = (to) => ({ kind: 'travel', to });
const SURVEY = { kind: 'survey' };
const SERVICE = { kind: 'service' };
const OPEN_BETA = { kind: 'openBridge', bridge: 'beta' };
const CROSS_BETA = { kind: 'crossBridge', to: 'vesper' };

function playScript(steps) {
  let game = beginExpedition(createGame());
  for (const step of steps) game = applyAction(game, step);
  return game;
}

/** The β reference route, played to the win: score 920, Efficient Navigator. */
export const BETA_ROUTE = [
  TRAVEL('vesper'), SURVEY,
  TRAVEL('nereid'), SURVEY, SERVICE,
  TRAVEL('orison'), SURVEY, OPEN_BETA,
  TRAVEL('veil'), SURVEY,
  TRAVEL('orison'), CROSS_BETA, TRAVEL('haven'),
];

/** Stage `name` and return { game, ui } ready to draw at a fixed time. */
export function stageShot(name, fixedTime) {
  void fixedTime;
  if (name === 'play') {
    const game = playScript([TRAVEL('lumen'), SURVEY]);
    return { game, ui: { popup: DISCOVERIES.lumen } };
  }
  if (name === 'bridge') {
    const game = playScript([
      TRAVEL('vesper'), SURVEY,
      TRAVEL('nereid'), SURVEY, SERVICE,
      TRAVEL('orison'), SURVEY, OPEN_BETA,
      TRAVEL('veil'), SURVEY,
    ]);
    // Discovery card docked top-left, so The Veil and the ship stay visible.
    return { game, ui: { popup: DISCOVERIES.veil, popupPos: 'left' } };
  }
  if (name === 'complete') {
    const game = playScript(BETA_ROUTE);
    return { game, ui: { popup: null } };
  }
  return { game: createGame(), ui: { popup: null } };
}

/** The four shots, in dossier order: the cover first. */
export const SHOT_NAMES = ['title', 'play', 'bridge', 'complete'];
