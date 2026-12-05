// ECHO ATLAS: Rift Odyssey v1.2 LEAN — pure game engine.
// DOM-free: the same module runs in the browser and in the Node test
// harness. No randomness anywhere — every run is deterministic.

import {
  BRIDGES, COST, MAX, ORDINARY_IDS, ROUTES, ROUTE_TIME, START,
  WIN_SURVEYS_NEEDED, WORLD_BY_ID,
} from './config.js';

export function newGame() {
  return {
    fuel: START.fuel, energy: START.energy, hull: START.hull, time: START.time,
    fuelUsed: 0, location: 'haven',
    surveyed: {}, servicesUsed: {},
    bridgeActive: null, bridgeCrossed: false, veilSurveyed: false,
    status: 'playing', loseReason: null,
    score: 0, medals: [],
    log: ['Aster-01 departs Haven. Meridian Window: 42 ticks.'],
    moves: 0, busy: false,
  };
}

export function ordinarySurveyed(state) {
  return ORDINARY_IDS.filter((id) => state.surveyed[id]).length;
}

export function routeBetween(a, b) {
  return ROUTES.find((r) => (r.a === a && r.b === b) || (r.a === b && r.b === a)) || null;
}

export function travelCost(route, mode) {
  const time = ROUTE_TIME(route.fuel);
  if (route.dangerous && mode === 'shielded') {
    return { fuel: route.fuel, hull: Math.max(0, route.hull - 6), time: time + 2 };
  }
  return { fuel: route.fuel, hull: route.hull, time };
}

export function canAct(state) {
  return state.status === 'playing' && !state.busy;
}

function log(state, line) {
  state.log.push(line);
  if (state.log.length > 40) state.log.shift();
}

// Terminal check order (LOCKED): 1. hull fatal → 2. win → 3. time out →
// 4. stranded. Arriving at Haven on Time 0 with all win conditions = WIN.
// opts.stranded=false skips the (expensive) stranded branch — used inside
// the stranded oracle itself and by the exhaustive BFS, which resolves
// stranded-ness through the memoised oracle instead of recursing.
export function checkTerminal(state, opts = {}) {
  const doStranded = opts.stranded !== false;
  if (state.hull <= 0) return endGame(state, 'lost', 'hull');
  if (isWin(state)) return endGame(state, 'won', null);
  if (state.time <= 0) return endGame(state, 'lost', 'time');
  if (doStranded && isStranded(state)) return endGame(state, 'lost', 'stranded');
  return state;
}

export function isWin(state) {
  return (
    ordinarySurveyed(state) >= WIN_SURVEYS_NEEDED &&
    state.bridgeActive !== null &&
    state.bridgeCrossed &&
    state.veilSurveyed &&
    state.location === 'haven' &&
    state.hull > 0 &&
    state.time >= 0
  );
}

function endGame(state, status, reason) {
  state.status = status;
  state.loseReason = reason;
  if (status === 'won') {
    state.score = computeScore(state);
    state.medals = computeMedals(state);
    log(state, `Expedition complete — score ${state.score}. Medals: ${state.medals.join(', ')}.`);
  } else {
    state.score = computeScore(state);
    log(state, `Expedition failed (${reason}). Score ${state.score}.`);
  }
  return state;
}

export function computeScore(state) {
  const n = ordinarySurveyed(state);
  let s = Math.min(n, 3) * 100 + Math.max(0, n - 3) * 20;
  if (state.veilSurveyed) s += 250;
  if (state.bridgeCrossed) s += 80;
  if (state.status === 'won') {
    s += 150 + state.fuel + state.energy + state.hull;
    s += Math.max(0, 150 - state.fuelUsed);
  }
  return s;
}

export function computeMedals(state) {
  const medals = ['Meridian Explorer'];
  if (ordinarySurveyed(state) === 5 && state.veilSurveyed) medals.push('Full Atlas');
  if (state.fuelUsed <= 110) medals.push('Efficient Navigator');
  if (state.hull >= 80) medals.push('Safe Return');
  return medals;
}

// --- Actions: each returns { ok: true } or { ok: false, reason }.
// A rejected action changes nothing and costs nothing (1x cost, no double).

export function doTravel(state, to, mode = 'direct', opts = {}) {
  if (!canAct(state)) return { ok: false, reason: state.status !== 'playing' ? 'ended' : 'busy' };
  if (to === state.location) return { ok: false, reason: 'same-world' };
  const route = routeBetween(state.location, to);
  if (!route) return { ok: false, reason: 'no-route' };
  if (mode === 'shielded' && !route.dangerous) return { ok: false, reason: 'not-dangerous' };
  const c = travelCost(route, mode);
  if (state.fuel < c.fuel) return { ok: false, reason: 'insufficient-fuel' };
  state.fuel -= c.fuel;
  state.fuelUsed += c.fuel;
  state.hull -= c.hull;
  state.time -= c.time;
  state.location = to;
  state.moves += 1;
  const w = WORLD_BY_ID[to];
  log(state, mode === 'shielded'
    ? `Shielded Drift to ${w.name} — ${c.fuel} fuel, ${c.hull} hull, ${c.time} ticks.`
    : `Travel to ${w.name} — ${c.fuel} fuel, ${c.hull} hull, ${c.time} ticks.`);
  return { ok: true, terminal: checkTerminal(state, opts) };
}

export function doBridgeTravel(state, to, opts = {}) {
  if (!canAct(state)) return { ok: false, reason: state.status !== 'playing' ? 'ended' : 'busy' };
  if (!state.bridgeActive) return { ok: false, reason: 'no-bridge' };
  const b = BRIDGES[state.bridgeActive];
  const other = state.location === b.a ? b.b : state.location === b.b ? b.a : null;
  if (other === null || to !== other) return { ok: false, reason: 'not-bridge-endpoint' };
  if (state.fuel < b.fuel) return { ok: false, reason: 'insufficient-fuel' };
  state.fuel -= b.fuel;
  state.fuelUsed += b.fuel;
  state.time -= b.time;
  state.location = to;
  state.bridgeCrossed = true;
  state.moves += 1;
  log(state, `Echo Bridge ${b.label} crossed to ${WORLD_BY_ID[to].name} — ${b.fuel} fuel, ${b.time} tick.`);
  return { ok: true, terminal: checkTerminal(state, opts) };
}

export function doSurvey(state, opts = {}) {
  if (!canAct(state)) return { ok: false, reason: state.status !== 'playing' ? 'ended' : 'busy' };
  const id = state.location;
  if (id === 'haven') return { ok: false, reason: 'nothing-to-survey' };
  if (state.surveyed[id]) return { ok: false, reason: 'already-surveyed' };
  if (id === 'veil') {
    if (ordinarySurveyed(state) < WIN_SURVEYS_NEEDED || !state.bridgeActive) {
      return { ok: false, reason: 'veil-locked' };
    }
  }
  if (state.energy < 6) return { ok: false, reason: 'insufficient-energy' };
  const c = id === 'veil' ? COST.surveyVeil : COST.survey;
  state.energy += c.energy;
  state.time += c.time;
  state.surveyed[id] = true;
  if (id === 'veil') state.veilSurveyed = true;
  state.moves += 1;
  log(state, `Surveyed ${WORLD_BY_ID[id].name} — discovery logged.`);
  return { ok: true, terminal: checkTerminal(state, opts) };
}

export function doActivate(state, bridgeId, opts = {}) {
  if (!canAct(state)) return { ok: false, reason: state.status !== 'playing' ? 'ended' : 'busy' };
  const b = BRIDGES[bridgeId];
  if (!b) return { ok: false, reason: 'no-such-bridge' };
  if (state.bridgeActive) return { ok: false, reason: 'bridge-already-active' };
  if (state.location !== b.a && state.location !== b.b) return { ok: false, reason: 'not-at-endpoint' };
  if (!b.needs.every((id) => state.surveyed[id])) return { ok: false, reason: 'pair-not-surveyed' };
  if (state.energy < 4) return { ok: false, reason: 'insufficient-energy' };
  state.energy += COST.activate.energy;
  state.time += COST.activate.time;
  state.bridgeActive = bridgeId;
  state.moves += 1;
  log(state, `Echo Bridge ${b.label} activated — ${b.a} ↔ ${b.b} linked.`);
  return { ok: true, terminal: checkTerminal(state, opts) };
}

export function doService(state, opts = {}) {
  if (!canAct(state)) return { ok: false, reason: state.status !== 'playing' ? 'ended' : 'busy' };
  const w = WORLD_BY_ID[state.location];
  if (!w.service) return { ok: false, reason: 'no-service' };
  if (!state.surveyed[state.location]) return { ok: false, reason: 'not-surveyed' };
  if (state.servicesUsed[state.location]) return { ok: false, reason: 'service-used' };
  const svc = w.service;
  if (svc.fuel > 0 && state.fuel >= MAX.fuel) return { ok: false, reason: 'service-no-effect' };
  if (svc.fuel < 0 && (state.fuel < -svc.fuel || state.energy >= MAX.energy)) {
    return { ok: false, reason: 'service-no-effect' };
  }
  if (svc.fuel < 0) state.fuelUsed += -svc.fuel; // Orison burns 6 fuel: counts as fuel used.
  state.fuel = Math.min(MAX.fuel, Math.max(0, state.fuel + svc.fuel));
  state.energy = Math.min(MAX.energy, Math.max(0, state.energy + (svc.energy || 0)));
  state.time -= 1;
  state.servicesUsed[state.location] = true;
  state.moves += 1;
  log(state, `Service at ${w.name} — fuel ${state.fuel}, energy ${state.energy}.`);
  return { ok: true, terminal: checkTerminal(state, opts) };
}

// --- Legal-action enumeration (UI + BFS share this) ---

export function legalActions(state) {
  const out = [];
  if (state.status !== 'playing') return out;
  for (const r of ROUTES) {
    const to = state.location === r.a ? r.b : state.location === r.b ? r.a : null;
    if (to === null) continue;
    const c = travelCost(r, 'direct');
    if (state.fuel < c.fuel) continue;
    out.push({ t: 'travel', to, mode: 'direct' });
    if (r.dangerous) {
      const cs = travelCost(r, 'shielded');
      if (state.fuel >= cs.fuel) out.push({ t: 'travel', to, mode: 'shielded' });
    }
  }
  if (state.bridgeActive) {
    const b = BRIDGES[state.bridgeActive];
    const other = state.location === b.a ? b.b : state.location === b.b ? b.a : null;
    if (other !== null && state.fuel >= b.fuel) out.push({ t: 'bridge', to: other });
  }
  const id = state.location;
  if (id !== 'haven' && !state.surveyed[id] && state.energy >= 6) {
    if (id !== 'veil' || (ordinarySurveyed(state) >= WIN_SURVEYS_NEEDED && state.bridgeActive)) {
      out.push({ t: 'survey' });
    }
  }
  for (const [bid, b] of Object.entries(BRIDGES)) {
    if (!state.bridgeActive && (state.location === b.a || state.location === b.b)
      && b.needs.every((x) => state.surveyed[x]) && state.energy >= 4) {
      out.push({ t: 'activate', bridge: bid });
    }
  }
  const w = WORLD_BY_ID[id];
  if (w.service && state.surveyed[id] && !state.servicesUsed[id]) {
    if (w.service.fuel > 0 && state.fuel < MAX.fuel) out.push({ t: 'service' });
    if (w.service.fuel < 0 && state.fuel >= -w.service.fuel && state.energy < MAX.energy) {
      out.push({ t: 'service' });
    }
  }
  return out;
}

// Apply one legal action object (from legalActions) to a state clone.
export function applyAction(state, action, opts = {}) {
  if (action.t === 'travel') return doTravel(state, action.to, action.mode || 'direct', opts);
  if (action.t === 'bridge') return doBridgeTravel(state, action.to, opts);
  if (action.t === 'survey') return doSurvey(state, opts);
  if (action.t === 'activate') return doActivate(state, action.bridge, opts);
  if (action.t === 'service') return doService(state, opts);
  return { ok: false, reason: 'unknown-action' };
}

export function stateKey(state) {
  const surveyedMask = ORDINARY_IDS.map((id) => (state.surveyed[id] ? '1' : '0')).join('')
    + (state.veilSurveyed ? '1' : '0');
  const serviceMask = ['halcyon', 'nereid', 'orison'].map((id) => (state.servicesUsed[id] ? '1' : '0')).join('');
  return [
    state.location, state.fuel, state.energy, state.hull, state.time,
    surveyedMask, serviceMask, state.bridgeActive || '-', state.bridgeCrossed ? '1' : '0',
  ].join('|');
}

export function cloneState(state) {
  return {
    ...state,
    surveyed: { ...state.surveyed },
    servicesUsed: { ...state.servicesUsed },
    log: [...state.log],
    medals: [...state.medals],
  };
}

// Memoised win-reachability oracle. key -> true (can reach a win) /
// false (proven cannot). Sound across games: stateKey holds every field
// that affects reachability (fuelUsed/score/log do not).
const winReachCache = new Map();

// Stranded = no winning state reachable from here (bounded BFS).
// The inner BFS applies actions with the stranded branch OFF, so the
// oracle never recurses into itself; results are cached per state key.
export function isStranded(state, cap = 400000) {
  if (state.status !== 'playing') return false;
  if (isWin(state)) return false;
  const startKey = stateKey(state);
  const cached = winReachCache.get(startKey);
  if (cached === true) return false;
  if (cached === false) return true;
  const seen = new Set([startKey]);
  const queue = [{ s: cloneState(state), parent: -1 }];
  const visitedKeys = [startKey];
  let head = 0;
  let expansions = 0;
  const markWinPath = (idx, extraKey) => {
    if (extraKey) winReachCache.set(extraKey, true);
    let i = idx;
    while (i !== -1) {
      winReachCache.set(stateKey(queue[i].s), true);
      i = queue[i].parent;
    }
  };
  while (head < queue.length) {
    const cur = queue[head].s;
    if (isWin(cur)) {
      markWinPath(head);
      return false;
    }
    for (const action of legalActions(cur)) {
      const next = cloneState(cur);
      const res = applyAction(next, action, { stranded: false });
      if (!res.ok) continue;
      if (next.status === 'won') {
        markWinPath(head, stateKey(next));
        return false;
      }
      if (next.status === 'lost') continue;
      const key = stateKey(next);
      const c = winReachCache.get(key);
      if (c === false) continue; // proven dead end
      if (c === true) {
        markWinPath(head, key);
        return false;
      }
      if (seen.has(key)) continue;
      seen.add(key);
      visitedKeys.push(key);
      queue.push({ s: next, parent: head });
      if (++expansions > cap) return false; // cap hit: assume winnable, cache nothing
    }
    head++;
  }
  // Exhausted: no visited state can reach a win.
  for (const k of visitedKeys) winReachCache.set(k, false);
  return true;
}

// Exhaustive BFS from the start state: reachable states + winning states.
// Used by the test harness (fresh numbers for v1.2 — never reuse v1.1's).
export function bfsFull() {
  const start = newGame();
  const seen = new Set([stateKey(start)]);
  const queue = [start];
  let head = 0;
  let wins = 0;
  let maxScore = 0;
  while (head < queue.length) {
    const cur = queue[head++];
    for (const action of legalActions(cur)) {
      const next = cloneState(cur);
      const res = applyAction(next, action);
      if (!res.ok) continue;
      if (next.status === 'won') {
        wins += 1;
        if (next.score > maxScore) maxScore = next.score;
        continue;
      }
      if (next.status === 'lost') continue;
      const key = stateKey(next);
      if (seen.has(key)) continue;
      seen.add(key);
      queue.push(next);
    }
  }
  return { reachableStates: seen.size, winningStates: wins, maxScore };
}
