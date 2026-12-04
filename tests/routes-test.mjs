// ECHO ATLAS — rules test. Runs the three reference routes to their exact
// verified end states, probes the edge cases, and re-runs the exhaustive
// search. Exit 0 only when every check passes.
//
//   node tests/routes-test.mjs

import {
  SURVEY_BIT, applyAction, beginExpedition, bfsCounts, cloneState,
  createGame, isSurveyed, legalActions, medalsOf, missionStage,
  scoreBreakdown,
} from '../game/src/engine.mjs';

let passed = 0;
let failed = 0;
const failures = [];

function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (ok) {
    passed += 1;
    console.log(`  PASS ${label}`);
  } else {
    failed += 1;
    failures.push(label);
    console.log(`  FAIL ${label}: got ${JSON.stringify(actual)}, want ${JSON.stringify(expected)}`);
  }
}

function throws(label, fn) {
  let threw = false;
  try {
    fn();
  } catch {
    threw = true;
  }
  check(label, threw, true);
}

const T = (to) => ({ kind: 'travel', to });
const S = { kind: 'survey' };
const SVC = { kind: 'service' };

function runRoute(steps) {
  let s = beginExpedition(createGame());
  for (const step of steps) s = applyAction(s, step);
  return s;
}

function endState(s) {
  const b = scoreBreakdown(s);
  return {
    phase: s.phase, fuel: s.fuel, energy: s.energy, hull: s.hull,
    fuelUsed: s.fuelUsed, score: b.total, medals: medalsOf(s),
  };
}

// ---- reference route β: Vesper → Nereid → Orison, bridge β, Veil, home ----
console.log('route beta (Efficient Navigator, best score 920):');
const beta = runRoute([
  T('vesper'), S,
  T('nereid'), S, SVC,
  T('orison'), S, { kind: 'openBridge', bridge: 'beta' },
  T('veil'), S,
  T('orison'), { kind: 'crossBridge', to: 'vesper' }, T('haven'),
]);
check('beta end state', endState(beta), {
  phase: 'won', fuel: 24, energy: 8, hull: 68, fuelUsed: 110,
  score: 920, medals: ['Meridian Explorer', 'Efficient Navigator'],
});
check('beta mission stage', missionStage(beta), 4);

// ---- reference route α: Lumen → Halcyon → Nereid → Orison, bridge α ----
console.log('route alpha (Safe Return, 914):');
const alpha = runRoute([
  T('lumen'), S,
  T('halcyon'), S, SVC,
  T('nereid'), S, SVC,
  T('orison'), S, { kind: 'openBridge', bridge: 'alpha' },
  T('veil'), S,
  T('orison'), T('nereid'), { kind: 'crossBridge', to: 'lumen' }, T('haven'),
]);
check('alpha end state', endState(alpha), {
  phase: 'won', fuel: 14, energy: 2, hull: 80, fuelUsed: 132,
  score: 914, medals: ['Meridian Explorer', 'Safe Return'],
});

// ---- reference route Full Atlas: all five worlds + Veil, bridge β ----
console.log('route full atlas (Full Atlas, 914):');
const atlas = runRoute([
  T('lumen'), S,
  T('halcyon'), S, SVC,
  T('vesper'), S,
  T('nereid'), S, SVC,
  T('orison'), S, { kind: 'openBridge', bridge: 'beta' }, SVC,
  T('veil'), S,
  T('orison'), { kind: 'crossBridge', to: 'vesper' }, T('haven'),
]);
check('atlas end state', endState(atlas), {
  phase: 'won', fuel: 14, energy: 8, hull: 68, fuelUsed: 146,
  score: 914, medals: ['Meridian Explorer', 'Full Atlas'],
});

// ---- determinism: the same route twice is the same state ----
console.log('determinism:');
const beta2 = runRoute([
  T('vesper'), S,
  T('nereid'), S, SVC,
  T('orison'), S, { kind: 'openBridge', bridge: 'beta' },
  T('veil'), S,
  T('orison'), { kind: 'crossBridge', to: 'vesper' }, T('haven'),
]);
check('beta replay identical', JSON.stringify(beta) === JSON.stringify(beta2), true);

// ---- edge cases ----
console.log('edge cases:');
const fresh = beginExpedition(createGame());
throws('travel to non-neighbour is illegal', () => applyAction(fresh, T('halcyon')));
throws('survey Haven is illegal', () => applyAction(fresh, S));
throws('survey The Veil while locked is illegal', () => {
  let s = beginExpedition(createGame());
  s = applyAction(s, T('vesper'));
  s = applyAction(s, S);
  s = applyAction(s, T('halcyon'));
  s = applyAction(s, S);
  s = applyAction(s, T('orison'));
  s = applyAction(s, S);
  s = applyAction(s, T('veil'));
});
throws('survey twice is illegal', () => {
  let s = beginExpedition(createGame());
  s = applyAction(s, T('lumen'));
  s = applyAction(s, S);
  applyAction(s, S);
});
throws('open bridge before pair revealed is illegal', () => {
  let s = beginExpedition(createGame());
  s = applyAction(s, T('lumen'));
  s = applyAction(s, S);
  applyAction(s, { kind: 'openBridge', bridge: 'alpha' });
});
throws('cross bridge while none active is illegal', () => applyAction(fresh, { kind: 'crossBridge', to: 'nereid' }));
throws('service before survey is illegal', () => {
  let s = beginExpedition(createGame());
  s = applyAction(s, T('halcyon'));
  applyAction(s, SVC);
});
throws('service twice is illegal', () => {
  let s = beginExpedition(createGame());
  s = applyAction(s, T('halcyon'));
  s = applyAction(s, S);
  s = applyAction(s, SVC);
  applyAction(s, SVC);
});
throws('travel without enough fuel is illegal', () => {
  const s = cloneState(fresh);
  s.fuel = 5;
  applyAction(s, T('lumen'));
});
throws('survey without enough energy is illegal', () => {
  const s = cloneState(fresh);
  s.energy = 5;
  applyAction(s, T('lumen'));
  applyAction(s, S);
});
throws('act after the game is over is illegal', () => applyAction(beta, T('vesper')));

// Service rules on hand-built states.
{
  const s = cloneState(fresh);
  s.loc = 'halcyon';
  s.surveyedMask |= SURVEY_BIT.halcyon;
  s.fuel = 100;
  check('fuel service refused at full tanks', legalActions(s).some((a) => a.kind === 'service'), false);
  s.fuel = 90;
  check('fuel service offered below full', legalActions(s).some((a) => a.kind === 'service'), true);
}
{
  const s = cloneState(fresh);
  s.loc = 'orison';
  s.surveyedMask |= SURVEY_BIT.orison;
  s.energy = 36;
  check('energy service refused at full energy', legalActions(s).some((a) => a.kind === 'service'), false);
  s.energy = 30;
  s.fuel = 5;
  check('energy service refused without 6 fuel', legalActions(s).some((a) => a.kind === 'service'), false);
  s.fuel = 6;
  check('energy service offered with fuel to pay', legalActions(s).some((a) => a.kind === 'service'), true);
  const after = applyAction(s, SVC);
  check('energy service pays 6 fuel, gains 12 energy', [after.fuel, after.energy], [0, 36]);
}

// Hull 0 is a loss, and docking without the Veil is not a win.
{
  const s = cloneState(fresh);
  s.loc = 'orison';
  s.hull = 10;
  s.fuel = 50;
  s.surveyedMask |= SURVEY_BIT.lumen | SURVEY_BIT.vesper | SURVEY_BIT.orison;
  s.bridge = 'beta';
  s.crossed = true;
  const dead = applyAction(s, T('veil'));
  check('hull 0 after rough leg loses', [dead.phase, dead.hull], ['lost', 0]);
}
{
  let s = beginExpedition(createGame());
  s = applyAction(s, T('vesper'));
  s = applyAction(s, S);
  s = applyAction(s, T('halcyon'));
  s = applyAction(s, S);
  s = applyAction(s, T('lumen'));
  s = applyAction(s, S);
  s = applyAction(s, T('haven'));
  check('docking without Veil/bridge is not a win', s.phase, 'play');
}
{
  // Stranded: no fuel, no energy, nothing surveyed, at Haven.
  const s = cloneState(fresh);
  s.fuel = 0;
  s.energy = 0;
  check('stranded ship has no legal action', legalActions(s).length, 0);
  check('one survey scores 100', scoreBreakdown(applyAction(applyAction(fresh, T('lumen')), S)).surveys, 100);
  check('no medals before winning', medalsOf(fresh).length, 0);
  check('Veil surveyed flag', isSurveyed(beta, 'veil'), true);
}

// ---- exhaustive search ----
console.log('exhaustive search (BFS over the full state space):');
const t0 = Date.now();
const counts = bfsCounts();
console.log(`  BFS took ${Date.now() - t0} ms`);
check('reachable states', counts.reachable, 127881);
check('winning states', counts.winning, 144);

console.log(`\nroutes-test: ${passed} passed, ${failed} failed`);
if (failed > 0) {
  console.log(`FAILED: ${failures.join(', ')}`);
  process.exit(1);
}
console.log('routes-test: ALL PASSED');
