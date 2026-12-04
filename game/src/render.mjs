// ECHO ATLAS — canvas renderer. One draw() for every screen: title, play,
// won and lost. All drawing is immediate-mode 2D canvas; the only animation
// input is `time` in seconds, so a fixed time gives a fixed frame.

import {
  BEST_REFERENCE_SCORE, BRIDGES, CONTROLS, DISCOVERIES, GAME_SUBTITLE,
  GAME_TITLE, GOAL_LINE, LOSE_LINE, MAP_HEIGHT, MAP_WIDTH, MISSIONS,
  PROVEN_WINNING_ROUTES, ROUTES, WIN_LINE, WORLDS,
} from './data.mjs';
import {
  WORLD_BY_ID, hasWon, isServiced, isSurveyed, legalActions, medalsOf,
  missionStage, neighboursOf, revealedBridges, routeBetween, scoreBreakdown,
  surveyedCount, veilUnlocked,
} from './engine.mjs';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

export const CANVAS_W = 1280;
export const CANVAS_H = 720;
export const MAP_X = 24;
export const MAP_Y = 76;

const INK = '#dbe7ff';
const DIM = '#8fa3c8';
const FAINT = '#5a6c92';
const TEAL = '#5eead4';
const AMBER = '#fbbf24';
const RED = '#f87171';
const PANEL = 'rgba(13, 22, 46, 0.92)';
const PANEL_EDGE = 'rgba(94, 234, 212, 0.25)';

const KIND_COLOR = {
  station: '#cbd5e1', crystal: '#67e8f9', volcanic: '#fb923c',
  ice: '#bae6fd', ocean: '#38bdf8', desert: '#fcd34d', anomaly: '#c084fc',
};

/** Deterministic starfield: same seed, same sky, every run. */
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const STARS = (() => {
  const rnd = mulberry32(20261204);
  const stars = [];
  for (let i = 0; i < 220; i += 1) {
    stars.push({
      x: rnd() * CANVAS_W, y: rnd() * CANVAS_H,
      r: 0.4 + rnd() * 1.5, a: 0.25 + rnd() * 0.65, tw: rnd() * 6.28,
    });
  }
  return stars;
})();

function drawStars(ctx, time) {
  ctx.fillStyle = '#070b1a';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  for (const s of STARS) {
    const twinkle = 0.75 + 0.25 * Math.sin(time * 0.7 + s.tw);
    ctx.globalAlpha = s.a * twinkle;
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, 6.2832);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function pill(ctx, x, y, w, h, fill, edge) {
  ctx.fillStyle = fill;
  ctx.strokeStyle = edge;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();
}

function bar(ctx, x, y, w, h, frac, color, pulse) {
  ctx.fillStyle = 'rgba(148, 163, 184, 0.25)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 4);
  ctx.fill();
  const alpha = pulse ? 0.65 + 0.35 * Math.sin(Date.now() / 130) : 1;
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y, Math.max(0, w * Math.min(1, Math.max(0, frac))), h, 4);
  ctx.fill();
  ctx.globalAlpha = 1;
}

function worldScreen(w) {
  return { x: MAP_X + w.x, y: MAP_Y + w.y };
}

function drawWorld(ctx, w, time, game) {
  const p = worldScreen(w);
  const color = KIND_COLOR[w.kind];
  const surveyed = isSurveyed(game, w.id);
  const isHere = game.loc === w.id;
  const isSelected = game.selected === w.id;
  const locked = w.id === 'veil' && !veilUnlocked(game);

  // Glow: the Veil breathes — its radius pulses with time.
  let glowR = w.r + 8;
  if (w.id === 'veil') glowR = w.r + 8 + 7 * Math.sin(time * 1.6);
  const glow = ctx.createRadialGradient(p.x, p.y, w.r * 0.4, p.x, p.y, glowR + 14);
  glow.addColorStop(0, color + '44');
  glow.addColorStop(1, color + '00');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(p.x, p.y, glowR + 14, 0, 6.2832);
  ctx.fill();

  ctx.globalAlpha = locked ? 0.45 : 1;
  ctx.fillStyle = '#0b1226';
  ctx.strokeStyle = color;
  ctx.lineWidth = isSelected ? 3 : 2;
  ctx.beginPath();
  ctx.arc(p.x, p.y, w.r, 0, 6.2832);
  ctx.fill();
  ctx.stroke();

  // One silhouette per kind, so each world reads as a place at a glance.
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 1.5;
  if (w.kind === 'crystal') {
    ctx.beginPath();
    ctx.moveTo(p.x - 16, p.y + 12); ctx.lineTo(p.x - 6, p.y - 18);
    ctx.lineTo(p.x + 2, p.y + 4); ctx.lineTo(p.x + 10, p.y - 14);
    ctx.lineTo(p.x + 18, p.y + 12); ctx.closePath();
    ctx.fill();
  } else if (w.kind === 'volcanic') {
    ctx.beginPath();
    ctx.moveTo(p.x - 18, p.y + 8);
    ctx.quadraticCurveTo(p.x - 6, p.y - 8, p.x + 4, p.y + 6);
    ctx.quadraticCurveTo(p.x + 12, p.y - 4, p.x + 18, p.y + 10);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(p.x - 8, p.y + 12, 3, 0, 6.2832);
    ctx.arc(p.x + 9, p.y - 10, 2.5, 0, 6.2832);
    ctx.fill();
  } else if (w.kind === 'ice') {
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, w.r + 12, 8, -0.35, 0, 6.2832);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(p.x, p.y, 6, 0, 6.2832);
    ctx.fill();
  } else if (w.kind === 'ocean') {
    for (let i = -1; i <= 1; i += 1) {
      ctx.beginPath();
      ctx.arc(p.x, p.y + i * 9, 12, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    }
  } else if (w.kind === 'desert') {
    ctx.beginPath();
    ctx.moveTo(p.x - 20, p.y + 10);
    ctx.quadraticCurveTo(p.x, p.y - 12, p.x + 20, p.y + 10);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(p.x - 14, p.y + 16);
    ctx.quadraticCurveTo(p.x, p.y + 2, p.x + 14, p.y + 16);
    ctx.stroke();
  } else if (w.kind === 'station') {
    ctx.beginPath();
    ctx.arc(p.x, p.y, 10, 0, 6.2832);
    ctx.stroke();
    for (let i = 0; i < 4; i += 1) {
      const a = (i * Math.PI) / 2 + 0.6;
      ctx.beginPath();
      ctx.moveTo(p.x + Math.cos(a) * 10, p.y + Math.sin(a) * 10);
      ctx.lineTo(p.x + Math.cos(a) * (w.r - 3), p.y + Math.sin(a) * (w.r - 3));
      ctx.stroke();
    }
  } else if (w.kind === 'anomaly') {
    for (let i = 0; i < 3; i += 1) {
      const a0 = time * 0.5 + (i * 2.1);
      ctx.beginPath();
      ctx.arc(p.x, p.y, 8 + i * 7, a0, a0 + 4.2);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(p.x, p.y, 4, 0, 6.2832);
    ctx.fill();
  }

  // Surveyed worlds get a small tick; the Veil shows a lock until it opens.
  if (surveyed) {
    ctx.fillStyle = TEAL;
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText('✓', p.x + w.r - 8, p.y - w.r + 4);
  } else if (locked) {
    ctx.fillStyle = DIM;
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText('🔒', p.x + w.r - 10, p.y - w.r + 4);
  }

  // Selection ring.
  if (isSelected) {
    ctx.strokeStyle = '#ffffff';
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, w.r + 7, 0, 6.2832);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Ship marker: Aster-01 sits visibly on its current world.
  if (isHere) {
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = TEAL;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - w.r - 16);
    ctx.lineTo(p.x - 8, p.y - w.r - 2);
    ctx.lineTo(p.x + 8, p.y - w.r - 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = TEAL;
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('ASTER-01', p.x, p.y - w.r - 21);
    ctx.textAlign = 'left';
  }

  // Name label under every world.
  ctx.fillStyle = surveyed ? '#ffffff' : INK;
  ctx.font = `${surveyed ? 'bold' : '600'} 13px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(w.name.toUpperCase(), p.x, p.y + w.r + 16);
  ctx.textAlign = 'left';
  ctx.globalAlpha = 1;
}

function drawRoutes(ctx, game, time) {
  for (const r of ROUTES) {
    const a = worldScreen(WORLD_BY_ID[r.a]);
    const b = worldScreen(WORLD_BY_ID[r.b]);
    const fromHere = game.loc === r.a || game.loc === r.b;
    ctx.strokeStyle = fromHere ? 'rgba(219, 231, 255, 0.55)' : 'rgba(143, 163, 200, 0.28)';
    ctx.lineWidth = fromHere ? 1.6 : 1;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    // Route cost on the edge, so every leg reads as a decision.
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2;
    const label = r.hull > 0 ? `${r.fuel}F · −${r.hull}` : `${r.fuel}F`;
    ctx.font = '600 11px system-ui, sans-serif';
    const tw = ctx.measureText(label).width;
    pill(ctx, mx - tw / 2 - 5, my - 9, tw + 10, 16, 'rgba(7, 11, 26, 0.85)', 'rgba(143, 163, 200, 0.35)');
    ctx.fillStyle = fromHere ? '#ffffff' : DIM;
    ctx.textAlign = 'center';
    ctx.fillText(label, mx, my + 3);
    ctx.textAlign = 'left';
  }
}

function drawBridges(ctx, game, time) {
  for (const br of BRIDGES) {
    const a = worldScreen(WORLD_BY_ID[br.a]);
    const b = worldScreen(WORLD_BY_ID[br.b]);
    const revealed = revealedBridges(game).some((x) => x.id === br.id);
    const active = game.bridge === br.id;
    if (!revealed && !active) continue;
    ctx.save();
    if (active) {
      // Active bridge: marching dashed teal line.
      ctx.strokeStyle = TEAL;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([10, 7]);
      ctx.lineDashOffset = -time * 22;
    } else {
      ctx.strokeStyle = 'rgba(94, 234, 212, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([2, 6]);
    }
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.restore();
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2;
    ctx.fillStyle = active ? '#04211c' : 'rgba(7, 11, 26, 0.9)';
    ctx.strokeStyle = TEAL;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(mx, my, 13, 0, 6.2832);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = active ? TEAL : DIM;
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(br.glyph, mx, my + 5);
    ctx.textAlign = 'left';
  }
}

function drawHeader(ctx, game) {
  ctx.fillStyle = 'rgba(7, 11, 26, 0.9)';
  ctx.fillRect(0, 0, CANVAS_W, 56);
  ctx.strokeStyle = PANEL_EDGE;
  ctx.beginPath();
  ctx.moveTo(0, 56);
  ctx.lineTo(CANVAS_W, 56);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('ECHO ATLAS', 24, 26);
  ctx.fillStyle = TEAL;
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillText(GAME_SUBTITLE, 24, 45);
  ctx.fillStyle = DIM;
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.textAlign = 'right';
  const stage = missionStage(game);
  ctx.fillText(`MISSION ${Math.min(stage, 4)}/4  ·  SCORE ${scoreBreakdown(game).total}`, CANVAS_W - 24, 26);
  ctx.fillText(`${surveyedCount(game)} worlds surveyed  ·  ${game.fuelUsed} fuel used`, CANVAS_W - 24, 45);
  ctx.textAlign = 'left';
}

function drawSidePanel(ctx, game) {
  const x = 948;
  const y = MAP_Y;
  const w = 308;
  const h = MAP_HEIGHT;
  ctx.fillStyle = PANEL;
  ctx.strokeStyle = PANEL_EDGE;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 12);
  ctx.fill();
  ctx.stroke();
  let cy = y + 22;

  // Resources.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText('SHIP — ASTER-01', x + 16, cy);
  cy += 26;
  const rows = [
    ['FUEL', game.fuel, 100, AMBER, false],
    ['ENERGY', game.energy, 36, '#67e8f9', false],
    ['HULL', game.hull, 100, game.hull <= 25 ? RED : '#4ade80', game.hull <= 25],
  ];
  for (const [label, val, max, color, pulse] of rows) {
    ctx.fillStyle = DIM;
    ctx.font = '600 12px system-ui, sans-serif';
    ctx.fillText(label, x + 16, cy);
    ctx.fillStyle = pulse ? RED : '#ffffff';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(String(val), x + w - 16, cy);
    ctx.textAlign = 'left';
    cy += 7;
    bar(ctx, x + 16, cy, w - 32, 9, val / max, color, pulse);
    cy += 24;
  }
  if (game.hull <= 25) {
    ctx.fillStyle = RED;
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText('⚠ HULL CRITICAL — find a safe route home', x + 16, cy);
    cy += 22;
  }

  // Selected world.
  const sel = WORLD_BY_ID[game.selected];
  ctx.strokeStyle = 'rgba(143, 163, 200, 0.25)';
  ctx.beginPath();
  ctx.moveTo(x + 16, cy);
  ctx.lineTo(x + w - 16, cy);
  ctx.stroke();
  cy += 22;
  ctx.fillStyle = KIND_COLOR[sel.kind];
  ctx.font = 'bold 16px system-ui, sans-serif';
  const nameText = sel.name.toUpperCase();
  const nameW = ctx.measureText(nameText).width;
  ctx.fillText(nameText, x + 16, cy);
  ctx.fillStyle = DIM;
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.fillText(`  ${sel.kind}${sel.resonance ? ` · resonance ${sel.resonance}` : ''}`, x + 16 + nameW + 4, cy);
  cy += 20;
  ctx.fillStyle = INK;
  ctx.font = '13px system-ui, sans-serif';
  wrapText(ctx, sel.blurb, x + 16, cy, w - 32, 17);
  cy += 42;
  const lines = [];
  if (sel.surveyable) {
    lines.push(isSurveyed(game, sel.id) ? '✓ Surveyed' : '○ Not surveyed — press E (6 energy)');
  }
  if (sel.service) {
    const svc = sel.service;
    const desc = svc.kind === 'fuel'
      ? `Service: +${svc.amount} fuel (once)`
      : `Service: +${svc.amount} energy for ${svc.fuelCost} fuel (once)`;
    lines.push(isServiced(game, sel.id) ? `✓ Service used` : desc);
  }
  if (sel.id === 'veil' && !veilUnlocked(game)) {
    lines.push('🔒 Locked — survey 3 worlds & open a bridge first.');
  }
  if (sel.id === 'haven') lines.push('Home dock — return here with the Veil scanned to win.');
  for (const line of lines) {
    ctx.fillStyle = DIM;
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText(line, x + 16, cy);
    cy += 17;
  }

  // Missions.
  cy += 8;
  ctx.strokeStyle = 'rgba(143, 163, 200, 0.25)';
  ctx.beginPath();
  ctx.moveTo(x + 16, cy);
  ctx.lineTo(x + w - 16, cy);
  ctx.stroke();
  cy += 22;
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText('MISSION', x + 16, cy);
  cy += 22;
  const stage = missionStage(game);
  MISSIONS.forEach((m, i) => {
    const done = i < stage;
    ctx.fillStyle = done ? TEAL : INK;
    ctx.font = `${done ? 'bold' : '400'} 13px system-ui, sans-serif`;
    ctx.fillText(`${done ? '✓' : `${i + 1}.`} ${m}`, x + 16, cy);
    cy += 20;
  });

  // Log.
  cy += 6;
  ctx.strokeStyle = 'rgba(143, 163, 200, 0.25)';
  ctx.beginPath();
  ctx.moveTo(x + 16, cy);
  ctx.lineTo(x + w - 16, cy);
  ctx.stroke();
  cy += 22;
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText('SHIP LOG', x + 16, cy);
  cy += 20;
  ctx.font = '12px ui-monospace, monospace';
  for (const entry of game.log.slice(-5)) {
    ctx.fillStyle = DIM;
    wrapText(ctx, `› ${entry}`, x + 16, cy, w - 32, 15);
    cy += 30;
  }
}

function wrapText(ctx, text, x, y, maxW, lh) {
  const words = text.split(' ');
  let line = '';
  let yy = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, x, yy);
      line = word;
      yy += lh;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, x, yy);
}

function drawPopup(ctx, popup, pos) {
  if (!popup) return;
  ctx.fillStyle = 'rgba(3, 6, 18, 0.72)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  const w = 620;
  const h = 210;
  // 'left' docks the card top-left so the ship's current world (top-right of
  // the chart, e.g. The Veil) stays visible behind it; default is centred.
  const x = pos === 'left' ? 140 : (CANVAS_W - w) / 2;
  const y = pos === 'left' ? 150 : (CANVAS_H - h) / 2 - 40;
  const cx = x + w / 2;
  ctx.fillStyle = '#0d162e';
  ctx.strokeStyle = TEAL;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = TEAL;
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('— DISCOVERY —', cx, y + 34);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(popup.title, cx, y + 76);
  ctx.fillStyle = INK;
  ctx.font = '16px system-ui, sans-serif';
  wrapTextCenter(ctx, popup.text, cx, y + 112, w - 80, 22);
  ctx.fillStyle = DIM;
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillText('Click or press any key to continue', cx, y + h - 22);
  ctx.textAlign = 'left';
}

function wrapTextCenter(ctx, text, cx, y, maxW, lh) {
  const words = text.split(' ');
  let line = '';
  let yy = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, cx, yy);
      line = word;
      yy += lh;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, cx, yy);
}

function drawTitle(ctx, game, time) {
  drawStars(ctx, time);
  // Faint chart behind the title: the system you are about to enter.
  ctx.save();
  ctx.globalAlpha = 0.16;
  const ghost = { ...game, phase: 'play', selected: 'haven' };
  drawRoutes(ctx, ghost, time);
  for (const w of WORLDS) drawWorld(ctx, w, time, ghost);
  ctx.restore();

  ctx.fillStyle = 'rgba(3, 6, 18, 0.68)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  ctx.textAlign = 'center';
  ctx.fillStyle = TEAL;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('A  SPACE  EXPLORATION  GAME', CANVAS_W / 2, 108);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 78px system-ui, sans-serif';
  ctx.fillText('ECHO ATLAS', CANVAS_W / 2, 182);
  ctx.fillStyle = TEAL;
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText('7 Worlds, 2 Bridges, 1 Silent Meridian', CANVAS_W / 2, 226);
  ctx.fillStyle = DIM;
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.fillText('Ship Aster-01  ·  The Silent Meridian', CANVAS_W / 2, 254);

  // The proof line: real content numbers, measured from the shipped rules.
  const stats = `7 worlds  ·  2 Echo Bridges  ·  ${PROVEN_WINNING_ROUTES} winning routes  ·  best score ${BEST_REFERENCE_SCORE}`;
  ctx.font = 'bold 16px system-ui, sans-serif';
  const tw = ctx.measureText(stats).width;
  pill(ctx, CANVAS_W / 2 - tw / 2 - 18, 276, tw + 36, 36, 'rgba(94, 234, 212, 0.12)', 'rgba(94, 234, 212, 0.5)');
  ctx.fillStyle = '#ffffff';
  ctx.fillText(stats, CANVAS_W / 2, 299);

  ctx.textAlign = 'left';
  const lx = 360;
  let cy = 360;
  const rows = [
    ['GOAL', GOAL_LINE],
    ['WIN', WIN_LINE],
    ['LOSE', LOSE_LINE],
  ];
  for (const [tag, text] of rows) {
    ctx.fillStyle = TEAL;
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText(tag, lx, cy);
    ctx.fillStyle = INK;
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText(text, lx + 64, cy);
    cy += 28;
  }

  cy += 12;
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText('HOW TO PLAY', lx, cy);
  cy += 24;
  ctx.font = '14px system-ui, sans-serif';
  for (const c of CONTROLS) {
    ctx.fillStyle = TEAL;
    ctx.fillText(c.key, lx, cy);
    ctx.fillStyle = INK;
    ctx.fillText(c.action, lx + 74, cy);
    cy += 22;
  }

  // Begin button, gently pulsing.
  const bw = 320;
  const bh = 54;
  const bx = CANVAS_W / 2 - bw / 2;
  const by = 606;
  const pulse = 0.85 + 0.15 * Math.sin(time * 2.2);
  ctx.save();
  ctx.globalAlpha = pulse;
  ctx.fillStyle = TEAL;
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, bh, 12);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#04211c';
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('▶  CLICK TO BEGIN', CANVAS_W / 2, by + 35);
  ctx.textAlign = 'left';
  ctx.fillStyle = FAINT;
  ctx.font = '12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Fuel is a decision. The Meridian is listening.', CANVAS_W / 2, 692);
  ctx.textAlign = 'left';
}

function drawComplete(ctx, game) {
  drawStars(ctx, 0);
  const won = hasWon(game);
  const b = scoreBreakdown(game);
  const medals = medalsOf(game);
  ctx.fillStyle = 'rgba(3, 6, 18, 0.6)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? TEAL : RED;
  ctx.font = 'bold 54px system-ui, sans-serif';
  ctx.fillText(won ? 'EXPEDITION COMPLETE' : 'EXPEDITION LOST', CANVAS_W / 2, 96);
  ctx.fillStyle = INK;
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillText(
    won ? 'The Veil data is home. The Meridian finally answers.' : (game.loseReason ?? 'The expedition ends here.'),
    CANVAS_W / 2, 130,
  );

  // Score breakdown card.
  const w = 560;
  const x = CANVAS_W / 2 - w / 2;
  let cy = 168;
  ctx.fillStyle = PANEL;
  ctx.strokeStyle = PANEL_EDGE;
  ctx.beginPath();
  ctx.roundRect(x, cy, w, 300, 14);
  ctx.fill();
  ctx.stroke();
  cy += 40;
  const rows = [
    ['Surveys', b.surveys],
    ['The Veil scanned', b.veil],
    ['Bridge crossed', b.bridge],
    ['Returned home', b.returned],
    ['Leftover fuel + energy + hull', b.leftover],
    ['Fuel efficiency', b.efficiency],
  ];
  ctx.textAlign = 'left';
  for (const [label, val] of rows) {
    ctx.fillStyle = INK;
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText(label, x + 28, cy);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(String(val), x + w - 28, cy);
    ctx.textAlign = 'left';
    cy += 32;
  }
  ctx.strokeStyle = 'rgba(143, 163, 200, 0.35)';
  ctx.beginPath();
  ctx.moveTo(x + 28, cy - 8);
  ctx.lineTo(x + w - 28, cy - 8);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('FINAL SCORE', x + 28, cy + 16);
  ctx.fillStyle = TEAL;
  ctx.font = 'bold 28px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(String(b.total), x + w - 28, cy + 20);
  ctx.textAlign = 'center';

  // Medals.
  cy = 500;
  if (medals.length > 0) {
    ctx.fillStyle = AMBER;
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillText(`🏅  ${medals.join('   ·   ')}`, CANVAS_W / 2, cy);
  } else {
    ctx.fillStyle = DIM;
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText('No medals — the Meridian keeps its silence.', CANVAS_W / 2, cy);
  }

  // Route flown, so the run can be replayed and checked.
  cy = 536;
  ctx.fillStyle = DIM;
  ctx.font = '13px ui-monospace, monospace';
  const route = game.moves.length > 0 ? game.moves.join(' → ') : '—';
  wrapTextCenter(ctx, `ROUTE: ${route}`, CANVAS_W / 2, cy, 1080, 18);
  ctx.fillStyle = FAINT;
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText('Press R to fly again  ·  Fuel used ' + game.fuelUsed + '  ·  Hull ' + game.hull, CANVAS_W / 2, 690);
  ctx.textAlign = 'left';
}

/** Draw the current screen. `ui.popup` is {title, text} or null. */
export function draw(ctx, game, ui, time) {
  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
  if (game.phase === 'title') {
    drawTitle(ctx, game, time);
    return;
  }
  if (game.phase === 'won' || game.phase === 'lost') {
    drawComplete(ctx, game);
    return;
  }
  drawStars(ctx, time);
  drawHeader(ctx, game);
  drawRoutes(ctx, game, time);
  drawBridges(ctx, game, time);
  for (const w of WORLDS) drawWorld(ctx, w, time, game);
  drawSidePanel(ctx, game);
  drawPopup(ctx, ui.popup, ui.popupPos);
}
