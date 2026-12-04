// ECHO ATLAS — pure rules engine (no DOM, no canvas).
// Every action the game offers lives here, so the browser game, the shot
// stager and the Node tests all play by the same code. State is a plain
// object; cloneState() copies it for search.

import {
  BRIDGES, BRIDGE_CROSS_FUEL, BRIDGE_OPEN_ENERGY, MAX_ENERGY, MAX_FUEL,
  ROUTES, SERVICE_IDS, START_ENERGY, START_FUEL, START_HULL, SURVEYABLE_IDS,
  SURVEY_ENERGY, WORLDS,
} from './data.mjs';

export const WORLD_BY_ID = Object.fromEntries(WORLDS.map((w) => [w.id, w]));
export const SURVEY_BIT = Object.fromEntries(SURVEYABLE_IDS.map((id, i) => [id, 1 << i]));
export const SERVICE_BIT = Object.fromEntries(SERVICE_IDS.map((id, i) => [id, 1 << i]));
export const ORDINARY_IDS = SURVEYABLE_IDS.filter((id) => id !== 'veil');

/** A fresh expedition: docked at Haven, full tanks, nothing surveyed. */
export function createGame() {
  return {
    phase: 'title', // title | play | won | lost
    loc: 'haven',
    selected: 'haven',
    fuel: START_FUEL,
    energy: START_ENERGY,
    hull: START_HULL,
    fuelUsed: 0,
    surveyedMask: 0,
    servicedMask: 0,
    bridge: null, // null | 'alpha' | 'beta'
    crossed: false,
    log: ['Aster-01 departs Haven. The Meridian is silent — go listen.'],
    moves: [],
    loseReason: null,
  };
}

export function cloneState(s) {
  return { ...s, log: [...s.log], moves: [...s.moves] };
}

export function isSurveyed(s, id) {
  return (s.surveyedMask & SURVEY_BIT[id]) !== 0;
}

export function isServiced(s, id) {
  return (s.servicedMask & SERVICE_BIT[id]) !== 0;
}

export function surveyedCount(s) {
  let n = 0;
  for (const id of ORDINARY_IDS) if (isSurveyed(s, id)) n += 1;
  return n;
}

export function routeBetween(a, b) {
  for (const r of ROUTES) {
    if ((r.a === a && r.b === b) || (r.a === b && r.b === a)) return r;
  }
  return null;
}

export function neighboursOf(id) {
  return ROUTES.filter((r) => r.a === id || r.b === id)
    .map((r) => (r.a === id ? r.b : r.a));
}

/** A bridge pair is revealed once both of its worlds are surveyed. */
export function revealedBridges(s) {
  return BRIDGES.filter((br) => isSurveyed(s, br.a) && isSurveyed(s, br.b));
}

export function bridgeById(id) {
  return BRIDGES.find((br) => br.id === id) ?? null;
}

export function veilUnlocked(s) {
  return surveyedCount(s) >= 3 && s.bridge !== null;
}

export function hasWon(s) {
  return s.loc === 'haven' && surveyedCount(s) >= 3 && s.bridge !== null
    && s.crossed && isSurveyed(s, 'veil') && s.hull > 0;
}

/** Mission stage 0..4: how far along the four-stage expedition the ship is. */
export function missionStage(s) {
  if (hasWon(s)) return 4;
  if (isSurveyed(s, 'veil')) return 3;
  if (s.crossed) return 2;
  if (surveyedCount(s) >= 3) return 1;
  return 0;
}

// ---- scoring (only final at a win, but the breakdown is shown live) ----

export function scoreBreakdown(s) {
  const n = surveyedCount(s);
  const surveys = Math.min(n, 3) * 100 + Math.max(0, n - 3) * 20;
  const veil = isSurveyed(s, 'veil') ? 250 : 0;
  const bridge = s.crossed ? 80 : 0;
  const won = hasWon(s);
  const leftover = won ? s.fuel + s.energy + s.hull : 0;
  const efficiency = won ? Math.max(0, 150 - s.fuelUsed) : 0;
  const returned = won ? 150 : 0;
  return {
    surveys, veil, bridge, returned, leftover, efficiency,
    total: surveys + veil + bridge + returned + leftover + efficiency,
  };
}

export function scoreOf(s) {
  return scoreBreakdown(s).total;
}

/** Medals are awarded only on a win. */
export function medalsOf(s) {
  if (!hasWon(s)) return [];
  const medals = ['Meridian Explorer'];
  if (surveyedCount(s) === 5 && isSurveyed(s, 'veil')) medals.push('Full Atlas');
  if (s.fuelUsed <= 110) medals.push('Efficient Navigator');
  if (s.hull >= 80) medals.push('Safe Return');
  return medals;
}

// ---- legal actions ----

/**
 * Every action the ship can legally take right now, in menu order.
 * Restart is always available in the UI but is not a game action, so a state
 * with no action here and no win is stranded — a loss.
 * kinds: travel | survey | openBridge | crossBridge | service
 */
export function legalActions(s) {
  if (s.phase !== 'play') return [];
  const out = [];
  for (const to of neighboursOf(s.loc)) {
    const r = routeBetween(s.loc, to);
    if (to === 'veil' && !veilUnlocked(s)) continue;
    if (s.fuel >= r.fuel) out.push({ kind: 'travel', to, fuel: r.fuel, hull: r.hull });
  }
  const here = WORLD_BY_ID[s.loc];
  if (here.surveyable && !isSurveyed(s, s.loc) && s.energy >= SURVEY_ENERGY) {
    if (s.loc !== 'veil' || veilUnlocked(s)) out.push({ kind: 'survey' });
  }
  if (s.bridge === null) {
    for (const br of revealedBridges(s)) {
      if (s.energy >= BRIDGE_OPEN_ENERGY) out.push({ kind: 'openBridge', bridge: br.id });
    }
  } else {
    const br = bridgeById(s.bridge);
    if ((br.a === s.loc || br.b === s.loc) && s.fuel >= BRIDGE_CROSS_FUEL) {
      out.push({ kind: 'crossBridge', to: br.a === s.loc ? br.b : br.a });
    }
  }
  if (here.service && isSurveyed(s, s.loc) && !isServiced(s, s.loc)) {
    const svc = here.service;
    if (svc.kind === 'fuel' && s.fuel < MAX_FUEL) out.push({ kind: 'service' });
    if (svc.kind === 'energy' && s.energy < MAX_ENERGY && s.fuel >= svc.fuelCost) {
      out.push({ kind: 'service' });
    }
  }
  return out;
}

function note(s, text) {
  s.log.push(text);
  if (s.log.length > 7) s.log.splice(0, s.log.length - 7);
}

function checkEnd(s) {
  if (hasWon(s)) {
    s.phase = 'won';
    note(s, `Docked at Haven — expedition complete. Score ${scoreOf(s)}.`);
    return;
  }
  if (s.hull <= 0) {
    s.phase = 'lost';
    s.loseReason = 'Hull reached 0 — Aster-01 is lost with all hands.';
    note(s, s.loseReason);
    return;
  }
  if (legalActions(s).length === 0) {
    s.phase = 'lost';
    s.loseReason = 'No way forward — stranded, out of fuel, energy and options.';
    note(s, s.loseReason);
  }
}

/**
 * Apply one legal action to a cloned state and return it.
 * Throws on an illegal action, so tests and the UI can never drift apart.
 */
export function applyAction(state, action) {
  const s = cloneState(state);
  if (s.phase !== 'play') throw new Error(`cannot act while ${s.phase}`);
  const legal = legalActions(s);
  const match = legal.find((a) => {
    if (a.kind !== action.kind) return false;
    if (action.kind === 'travel') return a.to === action.to;
    if (action.kind === 'openBridge') return a.bridge === action.bridge;
    if (action.kind === 'crossBridge') return a.to === action.to;
    return true;
  });
  if (!match) throw new Error(`illegal action ${JSON.stringify(action)} at ${s.loc}`);

  if (action.kind === 'travel') {
    const r = routeBetween(s.loc, action.to);
    s.fuel -= r.fuel;
    s.fuelUsed += r.fuel;
    s.hull -= r.hull;
    s.loc = action.to;
    s.selected = action.to;
    s.moves.push(`${WORLD_BY_ID[action.to].name}`);
    note(s, `Travel ${r.fuel}F${r.hull ? ` −${r.hull} hull` : ''} → ${WORLD_BY_ID[action.to].name}.`);
  } else if (action.kind === 'survey') {
    s.energy -= SURVEY_ENERGY;
    s.surveyedMask |= SURVEY_BIT[s.loc];
    s.moves.push(`survey ${WORLD_BY_ID[s.loc].name}`);
    note(s, `Surveyed ${WORLD_BY_ID[s.loc].name} (−${SURVEY_ENERGY} energy).`);
  } else if (action.kind === 'openBridge') {
    const br = bridgeById(action.bridge);
    s.energy -= BRIDGE_OPEN_ENERGY;
    s.bridge = br.id;
    s.moves.push(`open bridge ${br.glyph}`);
    note(s, `${br.name} open — pattern ${br.glyph} hums across the dark.`);
  } else if (action.kind === 'crossBridge') {
    const br = bridgeById(s.bridge);
    s.fuel -= BRIDGE_CROSS_FUEL;
    s.fuelUsed += BRIDGE_CROSS_FUEL;
    s.loc = action.to;
    s.selected = action.to;
    s.crossed = true;
    s.moves.push(`cross bridge ${br.glyph}`);
    note(s, `Crossed ${br.name} (−${BRIDGE_CROSS_FUEL} fuel) → ${WORLD_BY_ID[action.to].name}.`);
  } else if (action.kind === 'service') {
    const here = WORLD_BY_ID[s.loc];
    const svc = here.service;
    s.servicedMask |= SERVICE_BIT[s.loc];
    if (svc.kind === 'fuel') {
      const gain = Math.min(svc.amount, MAX_FUEL - s.fuel);
      s.fuel += gain;
      s.moves.push(`service ${WORLD_BY_ID[s.loc].name} +${gain}F`);
      note(s, `Serviced at ${WORLD_BY_ID[s.loc].name}: +${gain} fuel.`);
    } else {
      s.fuel -= svc.fuelCost;
      s.fuelUsed += svc.fuelCost;
      s.energy = Math.min(MAX_ENERGY, s.energy + svc.amount);
      s.moves.push(`service ${WORLD_BY_ID[s.loc].name} +${svc.amount}E`);
      note(s, `Recharged at ${WORLD_BY_ID[s.loc].name}: +${svc.amount} energy (−${svc.fuelCost} fuel).`);
    }
  }
  checkEnd(s);
  return s;
}

/** Begin the expedition from the title screen. */
export function beginExpedition(state) {
  const s = cloneState(state);
  s.phase = 'play';
  return s;
}

/** Fresh expedition, back to the title screen. */
export function restartGame() {
  return createGame();
}

// ---- exhaustive search ----

function stateKey(s) {
  return [
    s.loc, s.fuel, s.energy, s.hull,
    s.surveyedMask, s.servicedMask, s.bridge ?? '-', s.crossed ? 1 : 0,
  ].join('|');
}

/**
 * Breadth-first walk of the whole reachable state space from a fresh game.
 * fuelUsed is deliberately NOT part of the key: it never gates a future
 * action, so two histories that reach the same resources are the same state.
 * Returns { reachable, winning }: reachable counts every distinct state the
 * rules can reach, stranded dead-ends included (a ship with no legal move is
 * still a state the rules reached; a hull-0 wreck is not — no such state is
 * reachable in this system); winning counts the distinct end states that
 * dock at Haven a winner.
 */
export function bfsCounts() {
  const start = beginExpedition(createGame());
  const seen = new Set([stateKey(start)]);
  const queue = [start];
  let winning = 0;
  let head = 0;
  while (head < queue.length) {
    const s = queue[head];
    head += 1;
    for (const action of legalActions(s)) {
      const next = applyAction(s, action);
      if (next.phase === 'lost') {
        // A stranded ship is a state the rules reached; count it, never expand it.
        // A hull-0 wreck has no reachable state in this system (verified: none).
        if (next.hull > 0) seen.add(stateKey(next));
        continue;
      }
      const key = stateKey(next);
      if (seen.has(key)) continue;
      seen.add(key);
      if (next.phase === 'won') {
        winning += 1;
        continue;
      }
      queue.push(next);
    }
  }
  return { reachable: seen.size, winning };
}
