// ECHO ATLAS: Rift Odyssey v1.2 LEAN — bootstrap, game loop, camera,
// travel/survey/bridge/docking animation, particles. All player actions
// flow through act(); the screenshot driver uses the same function.
import { BRIDGES, DISCOVERIES, ROUTES, WORLD_BY_ID } from './config.js';
import { applyAction, computeScore, doActivate, doBridgeTravel, doService, doSurvey, doTravel, newGame, routeBetween, travelCost } from './engine.js';
import { ATLAS, drawAtlas, logicalToScreen } from './render.js';
import { drawCrewStrip, drawDangerChoice, drawDiscoveryCard, drawEndPanel, drawHUD, drawSidePanel, drawTitleOverlay } from './ui.js';
import { createAudio } from './audio.js';
import { attachInput } from './input.js';
import { runShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

export function createGame() {
  const game = {
    state: newGame(),
    audio: createAudio(),
    mode: 'title', // title | play | survey | bridge | veil | end
    cam: { cx: 450, cy: 300, zoom: 1 },
    camTarget: { cx: 450, cy: 300, zoom: 1 },
    shipLogical: { x: 95, y: 300 },
    shipScreen: { x: 0, y: 0 },
    shipAngle: 0,
    shipPhase: 'idle',
    trail: [],
    particles: [],
    selected: 'haven',
    anim: null, // { type, from, to, dur, t, mode, frozen }
    dangerChoice: null, // { to, route }
    endShownAt: 0,
    surveyFx: 0,
    bridgeFx: 0,
    muted: false,
    fps: 60,
    view: null, // filled below (self-reference for input/ui)
  };
  game.view = game;
  game.view.hitRects = [];
  return game;
}

const game = createGame();
window.__game = game;

function setCamTarget(cx, cy, zoom) {
  game.camTarget = { cx, cy, zoom };
}

function spawnParticles(x, y, n, color, speed) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.4 + Math.random() * 0.8);
    game.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      life: 500 + Math.random() * 400, maxLife: 900, r: 1.5 + Math.random() * 2, color,
    });
  }
  if (game.particles.length > 220) game.particles.splice(0, game.particles.length - 220);
}

// --- The single action pipeline (input, keyboard, shots driver) ---
function startAnim(anim) {
  game.anim = anim;
  game.state.busy = true;
}

function finishAnim() {
  game.anim = null;
  game.state.busy = false;
  game.shipPhase = 'idle';
  game.bridgeFx = 0;
  if (game.state.status !== 'playing' && game.mode !== 'end') {
    game.mode = 'end';
    game.endShownAt = performance.now();
    if (game.state.status === 'won') {
      game.audio.victory();
      setCamTarget(95, 300, 1.6); // docking close-up on Haven
      game.shipPhase = 'docking';
    }
  } else if (game.state.status === 'playing') {
    setCamTarget(450, 300, 1);
    game.mode = 'play';
  }
}

export function act(action, opts = {}) {
  const s = game.state;
  if (s.status !== 'playing' || s.busy) return false;
  const from = WORLD_BY_ID[s.location];
  let res;
  if (action.t === 'travel') res = doTravel(s, action.to, action.mode || 'direct');
  else if (action.t === 'bridge') res = doBridgeTravel(s, action.to);
  else if (action.t === 'survey') res = doSurvey(s);
  else if (action.t === 'activate') res = doActivate(s, action.bridge);
  else if (action.t === 'service') res = doService(s);
  else return false;
  if (!res.ok) return false;
  const to = WORLD_BY_ID[s.location];
  // Animation per action kind.
  if (action.t === 'travel' || action.t === 'bridge') {
    const route = action.t === 'bridge' ? null : routeBetween(from.id, to.id);
    const dur = action.t === 'bridge' ? 1800 : route && route.dangerous ? 1500 : 1200;
    game.shipPhase = action.mode === 'shielded' ? 'drift' : 'thrust';
    if (action.t === 'bridge') {
      game.mode = 'bridge';
      game.bridgeFx = 1;
      setCamTarget((from.x + to.x) / 2, (from.y + to.y) / 2, 1.35);
      game.audio.bridge();
    } else {
      game.audio.thrust();
      setCamTarget((from.x + to.x) / 2, (from.y + to.y) / 2, 1.1);
    }
    startAnim({ type: action.t, from: { x: from.x, y: from.y }, to: { x: to.x, y: to.y }, dur, t: 0, mode: action.mode || 'direct' });
    if (opts.freezeAt !== undefined) {
      game.anim.t = game.anim.dur * opts.freezeAt;
      game.anim.frozen = true;
      game.shipPhase = action.t === 'bridge' ? 'cruise' : 'cruise';
    }
  } else if (action.t === 'survey') {
    game.audio.scan();
    game.surveyFx = 1;
    game.lastDiscoveryAt = performance.now();
    game.lastDiscoveryWorld = to.id;
    game.mode = to.id === 'veil' ? 'veil' : 'survey';
    setCamTarget(to.x, to.y, to.id === 'veil' ? 1.7 : 2.0);
    startAnim({ type: 'survey', from: { x: to.x, y: to.y }, to: { x: to.x, y: to.y }, dur: 1100, t: 0 });
    if (opts.freezeAt !== undefined) {
      game.anim.t = game.anim.dur * opts.freezeAt;
      game.anim.frozen = true;
    }
    spawnParticles(game.shipScreen.x, game.shipScreen.y, 14, '#7df3ff', 60);
  } else {
    startAnim({ type: action.t, from: { x: to.x, y: to.y }, to: { x: to.x, y: to.y }, dur: 500, t: 0 });
  }
  if (opts.instant) {
    game.shipLogical = { x: to.x, y: to.y };
    game.anim = null;
    game.state.busy = false;
    game.shipPhase = 'idle';
    game.bridgeFx = 0;
    game.surveyFx = 0;
    if (s.status !== 'playing') {
      game.mode = 'end';
      if (s.status === 'won') game.shipPhase = 'docking';
    } else {
      game.mode = 'play';
    }
    setCamTarget(450, 300, 1);
  }
  return true;
}

game.selectWorld = (id) => {
  game.selected = id;
};

game.chooseMode = (mode) => {
  const dc = game.view.dangerChoice;
  if (!dc) return;
  game.view.dangerChoice = null;
  act({ t: 'travel', to: dc.to, mode });
};

game.pressButton = (id) => {
  const s = game.state;
  if (id === 'mute') {
    game.muted = game.audio.toggleMute();
    return;
  }
  if (id === 'begin') {
    if (game.mode === 'title') {
      game.mode = 'play';
      game.audio.unlock();
    }
    return;
  }
  if (id === 'restart') {
    game.state = newGame();
    game.shipLogical = { x: 95, y: 300 };
    game.shipPhase = 'idle';
    game.mode = 'play';
    game.selected = 'haven';
    game.anim = null;
    game.trail = [];
    game.particles = [];
    game.bridgeFx = 0;
    game.surveyFx = 0;
    game.dangerChoice = null;
    setCamTarget(450, 300, 1);
    return;
  }
  if (game.mode === 'title' || game.mode === 'end') return;
  if (id === 'travel') {
    const to = game.selected;
    if (to === s.location) return;
    const route = routeBetween(s.location, to);
    if (!route) return;
    if (route.dangerous) {
      game.view.dangerChoice = { to, route };
      return;
    }
    act({ t: 'travel', to });
  } else if (id === 'survey') {
    act({ t: 'survey' });
  } else if (id === 'service') {
    act({ t: 'service' });
  } else if (id === 'bridge') {
    const b = s.bridgeActive ? BRIDGES[s.bridgeActive] : null;
    if (b && (b.a === s.location || b.b === s.location)) {
      const other = s.location === b.a ? b.b : b.a;
      act({ t: 'bridge', to: other });
      return;
    }
    // Activate a bridge whose pair is surveyed and we stand at an endpoint.
    for (const [bid, bb] of Object.entries(BRIDGES)) {
      if (!s.bridgeActive && (bb.a === s.location || bb.b === s.location)
        && bb.needs.every((x) => s.surveyed[x])) {
        act({ t: 'activate', bridge: bid });
        return;
      }
    }
  }
};

// --- Frame loop ---
let lastT = performance.now();
let fpsAcc = 0;
let fpsN = 0;

function easeInOut(p) {
  return p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
}

function frame(now) {
  const dt = Math.min(100, now - lastT);
  lastT = now;
  fpsAcc += dt;
  fpsN += 1;
  if (fpsAcc >= 500) {
    game.fps = Math.round(1000 / (fpsAcc / fpsN));
    fpsAcc = 0;
    fpsN = 0;
  }
  const s = game.state;
  // Camera easing.
  const k = 1 - Math.pow(0.001, dt / 1000);
  game.cam.cx += (game.camTarget.cx - game.cam.cx) * k;
  game.cam.cy += (game.camTarget.cy - game.cam.cy) * k;
  game.cam.zoom += (game.camTarget.zoom - game.cam.zoom) * k;
  // Animation progress.
  if (game.anim && !game.anim.frozen) {
    game.anim.t += dt;
    const a = game.anim;
    const p = Math.min(1, a.t / a.dur);
    const e = easeInOut(p);
    if (a.type === 'travel' || a.type === 'bridge') {
      // Slight arc: perpendicular bow.
      const mx = (a.from.x + a.to.x) / 2;
      const my = (a.from.y + a.to.y) / 2;
      const dx = a.to.x - a.from.x;
      const dy = a.to.y - a.from.y;
      const len = Math.hypot(dx, dy) || 1;
      const bow = 26;
      const cxp = mx + (-dy / len) * bow;
      const cyp = my + (dx / len) * bow;
      const x = (1 - e) * (1 - e) * a.from.x + 2 * (1 - e) * e * cxp + e * e * a.to.x;
      const y = (1 - e) * (1 - e) * a.from.y + 2 * (1 - e) * e * cyp + e * e * a.to.y;
      const x2 = (1 - Math.min(1, e + 0.02)) * (1 - Math.min(1, e + 0.02)) * a.from.x
        + 2 * (1 - Math.min(1, e + 0.02)) * Math.min(1, e + 0.02) * cxp
        + Math.min(1, e + 0.02) * Math.min(1, e + 0.02) * a.to.x;
      const y2 = (1 - Math.min(1, e + 0.02)) * (1 - Math.min(1, e + 0.02)) * a.from.y
        + 2 * (1 - Math.min(1, e + 0.02)) * Math.min(1, e + 0.02) * cyp
        + Math.min(1, e + 0.02) * Math.min(1, e + 0.02) * a.to.y;
      game.shipLogical = { x, y };
      game.shipAngle = Math.atan2(y2 - y, x2 - x);
      if (a.type === 'travel' && a.mode !== 'shielded') game.shipPhase = p < 0.15 ? 'thrust' : 'cruise';
      if (a.type === 'bridge') setCamTarget(x, y, 1.35);
      // Exhaust particles.
      const sp = logicalToScreen(game.cam, x, y);
      if (Math.random() < 0.6) {
        spawnParticles(sp.x - Math.cos(game.shipAngle) * 26, sp.y - Math.sin(game.shipAngle) * 26, 1,
          a.mode === 'shielded' ? '#7dc8ff' : '#ffb050', 24);
      }
    }
    if (p >= 1) finishAnim();
  } else if (!game.anim) {
    // Idle bob at the current world (hover clear of the planet disc).
    const w = WORLD_BY_ID[s.location];
    const bob = Math.sin(now * 0.0012) * 3;
    game.shipLogical = { x: w.x + 70, y: w.y - 50 + bob };
    game.shipAngle = -0.5 + Math.sin(now * 0.0006) * 0.08;
    if (s.status === 'won') game.shipPhase = 'docking';
  }
  // Frozen animation (screenshot shots): hold the staged pose.
  if (game.anim && game.anim.frozen) {
    const a = game.anim;
    if (a.type === 'travel' || a.type === 'bridge') {
      const p = Math.min(1, a.t / a.dur);
      const e = easeInOut(p);
      const mx = (a.from.x + a.to.x) / 2;
      const my = (a.from.y + a.to.y) / 2;
      const dx = a.to.x - a.from.x;
      const dy = a.to.y - a.from.y;
      const len = Math.hypot(dx, dy) || 1;
      const cxp = mx + (-dy / len) * 26;
      const cyp = my + (dx / len) * 26;
      const x = (1 - e) * (1 - e) * a.from.x + 2 * (1 - e) * e * cxp + e * e * a.to.x;
      const y = (1 - e) * (1 - e) * a.from.y + 2 * (1 - e) * e * cyp + e * e * a.to.y;
      game.shipLogical = { x, y };
      game.shipAngle = Math.atan2(dy, dx);
      setCamTarget(x, y, 1.35);
      game.cam.cx = x;
      game.cam.cy = y;
      game.cam.zoom = 1.35;
    } else {
      // Survey freeze: ship hovers beside the surveyed world.
      const w = WORLD_BY_ID[s.location];
      game.shipLogical = { x: w.x + 70, y: w.y - 50 };
      game.shipAngle = -0.5;
    }
  }
  // Survey pulse decay (held at full strength for frozen screenshot shots).
  if (game.holdSurveyFx) game.surveyFx = 1;
  else if (game.surveyFx > 0) game.surveyFx = Math.max(0, game.surveyFx - dt / 1100);
  // Ship screen position + trail.
  game.shipScreen = logicalToScreen(game.cam, game.shipLogical.x, game.shipLogical.y);
  game.trail.push({ x: game.shipScreen.x, y: game.shipScreen.y });
  if (game.trail.length > 16) game.trail.shift();
  // Particles update.
  for (const pt of game.particles) {
    pt.x += (pt.vx * dt) / 1000;
    pt.y += (pt.vy * dt) / 1000;
    pt.life -= dt;
  }
  game.particles = game.particles.filter((pt) => pt.life > 0);
  // --- Draw ---
  game.view.hitRects = [];
  ctx.clearRect(0, 0, 1280, 720);
  ctx.fillStyle = '#05070f';
  ctx.fillRect(0, 0, 1280, 720);
  drawAtlas(ctx, game.cam, s, game, now);
  drawHUD(ctx, game.view, s, game.muted, computeScore(s));
  const discoveryVisible = game.mode !== 'end' && game.mode !== 'title'
    && (game.mode === 'survey' || game.mode === 'veil'
      || (game.lastDiscoveryAt && now - game.lastDiscoveryAt < 4000));
  if (discoveryVisible) drawDiscoveryCard(ctx, game.view, s);
  else drawSidePanel(ctx, game.view, s);
  drawCrewStrip(ctx, game.view, s);
  if (game.view.dangerChoice) {
    drawDangerChoice(ctx, game.view, game.view.dangerChoice.route, game.view.dangerChoice.to);
  }
  if (game.mode === 'title') drawTitleOverlay(ctx, game.view, s);
  if (game.mode === 'end') drawEndPanel(ctx, game.view, s);
  requestAnimationFrame(frame);
}

attachInput(canvas, game);
requestAnimationFrame(frame);

// Screenshot driver: ?shot=1..4 stages a legal gameplay state.
const shotParam = new URLSearchParams(window.location.search).get('shot');
if (shotParam) {
  const n = parseInt(shotParam, 10);
  if (n >= 1 && n <= 4) {
    runShot(n, game, act);
    window.__shotReady = true;
  }
}
window.__fps = () => game.fps;
