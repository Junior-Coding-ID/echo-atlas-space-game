// ECHO ATLAS v1.2 LEAN — HUD, panels, overlays. Draws the interface around
// the atlas and records clickable rects into view.hitRects for input.js.
import { BRIDGES, DISCOVERIES, GAME_TITLE, MISSIONS, TITLE_SPEC, WORLD_BY_ID } from './config.js';
import { ordinarySurveyed, routeBetween, travelCost } from './engine.js';

const PANEL_X = 928;
const PANEL_W = 336;

function bar(ctx, x, y, w, h, frac, color, label, value, max) {
  ctx.save();
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w * Math.max(0, Math.min(1, frac)), h);
  ctx.fillStyle = '#e8eefc';
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`${label} ${value}/${max}`, x + 4, y + h - 4);
  ctx.restore();
}

function button(ctx, view, id, x, y, w, h, label, enabled, accent = false) {
  ctx.save();
  ctx.fillStyle = !enabled ? 'rgba(255,255,255,0.06)' : accent ? '#1d5f7a' : 'rgba(255,255,255,0.12)';
  ctx.strokeStyle = !enabled ? 'rgba(160,190,230,0.35)' : accent ? '#57d7f0' : 'rgba(160,190,230,0.5)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 6);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = !enabled ? 'rgba(220,230,250,0.35)' : '#eaf2ff';
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, x + w / 2, y + h / 2 + 5);
  ctx.restore();
  if (enabled) view.hitRects.push({ id, x, y, w, h });
}

export function drawHUD(ctx, view, state, muted, liveScore = state.score) {
  const s = state;
  ctx.save();
  // Top bar.
  ctx.fillStyle = '#0b1226';
  ctx.fillRect(0, 0, 1280, 64);
  ctx.fillStyle = '#eaf2ff';
  ctx.font = '700 17px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('ECHO ATLAS', 16, 26);
  ctx.font = '400 11px system-ui, sans-serif';
  ctx.fillStyle = '#9fb4d8';
  ctx.fillText('Aster-01 · MIRA, operator', 16, 44);
  bar(ctx, 250, 14, 150, 18, s.fuel / 100, '#e8a13c', 'FUEL', s.fuel, 100);
  bar(ctx, 415, 14, 130, 18, s.energy / 36, '#57d7f0', 'ENERGY', s.energy, 36);
  bar(ctx, 560, 14, 130, 18, s.hull / 100, s.hull <= 30 ? '#e84c4c' : '#7ddc7d', 'HULL', s.hull, 100);
  bar(ctx, 705, 14, 130, 18, s.time / 42, '#c9a8ff', 'TIME', Math.max(0, s.time), 42);
  ctx.fillStyle = '#c9a8ff';
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.fillText('MERIDIAN WINDOW', 705, 48);
  // Score + mute.
  ctx.fillStyle = '#eaf2ff';
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`SCORE ${liveScore}`, 1180, 26);
  ctx.font = '400 11px system-ui, sans-serif';
  ctx.fillStyle = '#9fb4d8';
  ctx.fillText(s.status === 'playing' ? 'EXPEDITION LIVE' : s.status.toUpperCase(), 1180, 44);
  button(ctx, view, 'mute', 1196, 10, 68, 34, muted ? 'UNMUTE' : 'MUTE', true);
  ctx.restore();
}

function missionDone(state, m) {
  if (m === 'survey3') return ordinarySurveyed(state) >= 3;
  if (m === 'bridge') return state.bridgeCrossed;
  if (m === 'veil') return state.veilSurveyed;
  if (m === 'return') return state.status === 'won';
  return false;
}

export function drawSidePanel(ctx, view, state) {
  const s = state;
  ctx.save();
  const x = PANEL_X;
  const w = PANEL_W;
  // Mission tracker.
  ctx.fillStyle = '#0b1226';
  ctx.fillRect(x, 76, w, 118);
  ctx.fillStyle = '#eaf2ff';
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('MISSION — 4 STAGES', x + 12, 96);
  MISSIONS.forEach((m, i) => {
    const done = missionDone(s, m.id);
    ctx.fillStyle = done ? '#7ddc7d' : '#9fb4d8';
    ctx.font = '400 12.5px system-ui, sans-serif';
    ctx.fillText(`${done ? '✓' : '○'}  ${m.label}`, x + 12, 118 + i * 19);
  });
  // Selected world card.
  const sel = view.selected ? WORLD_BY_ID[view.selected] : WORLD_BY_ID[s.location];
  const cy = 206;
  ctx.fillStyle = '#0d1730';
  ctx.fillRect(x, cy, w, 168);
  ctx.fillStyle = '#eaf2ff';
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillText(sel.name.toUpperCase(), x + 12, cy + 24);
  ctx.font = '400 12px system-ui, sans-serif';
  ctx.fillStyle = '#b9c8e8';
  wrapText(ctx, sel.desc, x + 12, cy + 44, w - 24, 16);
  let ly = cy + 84;
  if (sel.resonance) {
    ctx.fillStyle = '#ffd76a';
    ctx.fillText(`Resonance ${sel.resonance === 'alpha' ? 'α' : 'β'}`, x + 12, ly);
    ly += 18;
  }
  if (sel.service) {
    ctx.fillStyle = '#7ddc7d';
    const svc = sel.service.fuel > 0 ? `Service: +${sel.service.fuel} fuel` : `Service: −6 fuel, +12 energy`;
    ctx.fillText(svc, x + 12, ly);
    ly += 18;
  }
  ctx.fillStyle = s.surveyed[sel.id] ? '#7ddc7d' : '#9fb4d8';
  ctx.fillText(s.surveyed[sel.id] ? '✓ Surveyed — discovery logged' : 'Not surveyed yet', x + 12, ly);
  // Travel cost line (from current location).
  if (sel.id !== s.location) {
    const r = routeBetween(s.location, sel.id);
    if (r) {
      const c = travelCost(r, 'direct');
      ctx.fillStyle = '#e8a13c';
      ctx.fillText(`Route: ${c.fuel} fuel · ${c.hull} hull · ${c.time} ticks${r.dangerous ? ' · DANGEROUS' : ''}`, x + 12, ly + 18);
    } else {
      ctx.fillStyle = '#9fb4d8';
      ctx.fillText('No direct route from here.', x + 12, ly + 18);
    }
  }
  // Action buttons.
  const by = 388;
  const canTravel = sel.id !== s.location && !!routeBetween(s.location, sel.id) && s.status === 'playing';
  const canSurvey = sel.id === s.location && s.status === 'playing' && !s.surveyed[sel.id] && sel.id !== 'haven';
  const canService = sel.id === s.location && !!sel.service && s.status === 'playing' && s.surveyed[sel.id] && !s.servicesUsed[sel.id];
  const bridgeHere = Object.values(BRIDGES).find((b) => (b.a === sel.id || b.b === sel.id));
  const canActivate = bridgeHere && !s.bridgeActive && s.status === 'playing'
    && bridgeHere.needs.every((id) => s.surveyed[id]) && (sel.id === s.location);
  const canCross = s.bridgeActive && bridgeHere && BRIDGES[s.bridgeActive].id === bridgeHere.id
    && s.location !== sel.id && (BRIDGES[s.bridgeActive].a === sel.id || BRIDGES[s.bridgeActive].b === sel.id);
  button(ctx, view, 'travel', x, by, 106, 34, 'TRAVEL [Space]', canTravel, true);
  button(ctx, view, 'survey', x + 114, by, 106, 34, 'SURVEY [E]', canSurvey, true);
  button(ctx, view, 'service', x + 228, by, 100, 34, 'SERVICE [F]', canService, true);
  button(ctx, view, 'bridge', x, by + 42, 162, 34, canCross ? 'CROSS BRIDGE [Q]' : 'ACTIVATE BRIDGE [Q]', canActivate || canCross, true);
  button(ctx, view, 'restart', x + 170, by + 42, 166, 34, 'RESTART [R]', true);
  // Log.
  const logY = 486;
  ctx.fillStyle = '#0b1226';
  ctx.fillRect(x, logY, w, 154);
  ctx.fillStyle = '#eaf2ff';
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.fillText('SHIP LOG', x + 12, logY + 20);
  ctx.font = '400 12px system-ui, sans-serif';
  const lines = s.log.slice(-6);
  lines.forEach((line, i) => {
    ctx.fillStyle = i === lines.length - 1 ? '#eaf2ff' : '#8fa3c8';
    wrapText(ctx, line, x + 12, logY + 40 + i * 19, w - 24, 15, 1);
  });
  ctx.restore();
}

function wrapText(ctx, text, x, y, maxW, lineH, maxLines = 3) {
  const words = text.split(' ');
  let line = '';
  let yy = y;
  let used = 0;
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, x, yy);
      yy += lineH;
      used += 1;
      if (used >= maxLines) return yy;
      line = word;
    } else {
      line = test;
    }
  }
  if (line && used < maxLines) ctx.fillText(line, x, yy);
  return yy;
}

export function drawCrewStrip(ctx, view, state) {
  // MIRA — one static portrait + short reaction line. Bottom strip.
  ctx.save();
  ctx.fillStyle = '#0b1226';
  ctx.fillRect(16, 648, 1248, 56);
  // Portrait: simple geometric operator bust.
  const px = 44;
  const py = 676;
  ctx.fillStyle = '#1d2c4a';
  ctx.beginPath();
  ctx.arc(px, py, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8b98a';
  ctx.beginPath();
  ctx.arc(px, py - 2, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2b3a55';
  ctx.beginPath();
  ctx.arc(px, py - 6, 11, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#37c8e8';
  ctx.fillRect(px - 8, py - 4, 16, 4);
  ctx.fillStyle = '#dfe8f5';
  ctx.beginPath();
  ctx.moveTo(px - 16, py + 18);
  ctx.quadraticCurveTo(px, py + 6, px + 16, py + 18);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#eaf2ff';
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('MIRA — operator', 76, 668);
  ctx.font = '400 12.5px system-ui, sans-serif';
  ctx.fillStyle = '#b9c8e8';
  const reaction = state.status === 'won'
    ? '“Atlas complete. Bring her home, Aster-01.”'
    : state.status === 'lost'
      ? '“Signal lost. Log the attempt — we fly again.”'
      : state.hull <= 30
        ? '“Hull is thin. Drift shielded where you can.”'
        : state.time <= 10
          ? '“Meridian Window is closing. Make the ticks count.”'
          : '“Resonance is out there. Follow the chord.”';
  ctx.fillText(reaction, 76, 688);
  ctx.font = '400 12px system-ui, sans-serif';
  ctx.fillStyle = '#8fa3c8';
  ctx.textAlign = 'right';
  ctx.fillText('Click a world to select · Space travel · E survey · Q bridge · F service · R restart', 1252, 678);
  ctx.restore();
}

export function drawTitleOverlay(ctx, view, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(4, 7, 16, 0.62)';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#eaf2ff';
  ctx.font = '700 54px system-ui, sans-serif';
  ctx.fillText('ECHO ATLAS', 640, 210);
  ctx.font = '400 26px system-ui, sans-serif';
  ctx.fillStyle = '#ffd76a';
  ctx.fillText('Rift Odyssey', 640, 252);
  ctx.font = '600 19px system-ui, sans-serif';
  ctx.fillStyle = '#eaf2ff';
  ctx.fillText(TITLE_SPEC, 640, 300);
  ctx.font = '400 15px system-ui, sans-serif';
  ctx.fillStyle = '#b9c8e8';
  ctx.fillText('7 worlds · 6 discoveries · 2 Echo Bridges · 42 ticks · 1 expedition', 640, 330);
  ctx.fillText('Plan → Travel → Survey → Discover → Connect → Return', 640, 356);
  button(ctx, view, 'begin', 560, 396, 160, 48, 'BEGIN EXPEDITION', true, true);
  ctx.font = '400 13px system-ui, sans-serif';
  ctx.fillStyle = '#8fa3c8';
  ctx.fillText('Click a world to select it. Space travels. E surveys. Q opens a bridge. F uses a service.', 640, 480);
  ctx.fillText('Dangerous routes offer Shielded Drift: −6 hull for +2 ticks. The Meridian Window is 42 ticks.', 640, 502);
  ctx.restore();
}

export function drawDiscoveryCard(ctx, view, state) {
  const worldId = view.lastDiscoveryWorld || state.location;
  const d = DISCOVERIES[worldId];
  if (!d || !state.surveyed[worldId]) return;
  ctx.save();
  const x = 928;
  const y = 76;
  ctx.fillStyle = 'rgba(13, 23, 48, 0.94)';
  ctx.strokeStyle = '#ffd76a';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, 336, 128, 8);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffd76a';
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('DISCOVERY — ' + WORLD_BY_ID[worldId].name.toUpperCase(), x + 14, y + 22);
  ctx.fillStyle = '#eaf2ff';
  ctx.font = '700 17px system-ui, sans-serif';
  ctx.fillText(d.title, x + 14, y + 48);
  ctx.font = '400 13px system-ui, sans-serif';
  ctx.fillStyle = '#c9d6f2';
  wrapText(ctx, d.text, x + 14, y + 70, 308, 17);
  ctx.restore();
}

export function drawDangerChoice(ctx, view, route, to) {
  ctx.save();
  ctx.fillStyle = 'rgba(13, 23, 48, 0.96)';
  ctx.strokeStyle = '#e8a13c';
  ctx.lineWidth = 1.5;
  const x = 340;
  const y = 560;
  const w = 600;
  const h = 76;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#eaf2ff';
  ctx.font = '700 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`Dangerous route to ${WORLD_BY_ID[to].name} — choose how to fly it`, 640, y + 24);
  ctx.font = '400 12.5px system-ui, sans-serif';
  ctx.fillStyle = '#b9c8e8';
  ctx.fillText(`Direct Burn: ${route.fuel} fuel · ${route.hull} hull · ${Math.ceil(route.fuel / 6)} ticks    |    Shielded Drift: ${route.fuel} fuel · ${Math.max(0, route.hull - 6)} hull · ${Math.ceil(route.fuel / 6) + 2} ticks`, 640, y + 46);
  ctx.restore();
  // Real buttons (drawn after the panel so hit rects land on top).
  view.hitRects.length = 0; // danger choice owns the click layer while open
  button(ctx, view, 'mode-direct', 400, 592, 200, 34, 'DIRECT BURN', true, true);
  button(ctx, view, 'mode-shielded', 680, 592, 200, 34, 'SHIELDED DRIFT', true, true);
}

export function drawEndPanel(ctx, view, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(4, 7, 16, 0.72)';
  ctx.fillRect(0, 0, 1280, 720);
  const x = 500; // shifted right so the Haven docking scene stays visible
  const y = 110;
  const w = 500;
  const h = 440;
  ctx.fillStyle = '#0d1730';
  ctx.strokeStyle = state.status === 'won' ? '#ffd76a' : '#e84c4c';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#eaf2ff';
  ctx.font = '700 30px system-ui, sans-serif';
  ctx.fillText(state.status === 'won' ? 'EXPEDITION COMPLETE' : 'EXPEDITION LOST', 750, y + 52);
  ctx.font = '400 14px system-ui, sans-serif';
  ctx.fillStyle = '#b9c8e8';
  if (state.status === 'lost') {
    const why = { hull: 'Hull reached zero.', time: 'The Meridian Window closed.', stranded: 'No legal move can reach victory.' }[state.loseReason] || '';
    ctx.fillText(why, 750, y + 80);
  } else {
    ctx.fillText('The atlas is home. Every resonance mapped.', 750, y + 80);
  }
  // Score breakdown.
  const n = ordinarySurveyed(state);
  const rows = [
    [`Surveys (${n} worlds)`, Math.min(n, 3) * 100 + Math.max(0, n - 3) * 20],
    ['The Veil', state.veilSurveyed ? 250 : 0],
    ['Bridge crossed', state.bridgeCrossed ? 80 : 0],
    ['Returned home', state.status === 'won' ? 150 : 0],
    ['Fuel + Energy + Hull left', state.status === 'won' ? state.fuel + state.energy + state.hull : 0],
    ['Efficiency bonus', state.status === 'won' ? Math.max(0, 150 - state.fuelUsed) : 0],
  ];
  ctx.font = '400 14px system-ui, sans-serif';
  let yy = y + 116;
  for (const [label, val] of rows) {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#c9d6f2';
    ctx.fillText(label, x + 30, yy);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#eaf2ff';
    ctx.fillText(String(val), x + w - 30, yy);
    yy += 26;
  }
  ctx.strokeStyle = 'rgba(160,190,230,0.4)';
  ctx.beginPath();
  ctx.moveTo(x + 30, yy - 8);
  ctx.lineTo(x + w - 30, yy - 8);
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#eaf2ff';
  ctx.font = '700 16px system-ui, sans-serif';
  ctx.fillText('FINAL SCORE', x + 30, yy + 16);
  ctx.textAlign = 'right';
  ctx.fillText(String(state.score), x + w - 30, yy + 16);
  yy += 44;
  ctx.textAlign = 'center';
  ctx.font = '700 14px system-ui, sans-serif';
  ctx.fillStyle = '#ffd76a';
  if (state.medals.length) ctx.fillText('MEDALS — ' + state.medals.join(' · '), 750, yy);
  ctx.font = '400 13px system-ui, sans-serif';
  ctx.fillStyle = '#b9c8e8';
  ctx.fillText(`Fuel ${state.fuel} · Energy ${state.energy} · Hull ${state.hull} · Time ${Math.max(0, state.time)} · Fuel used ${state.fuelUsed}`, 750, yy + 26);
  button(ctx, view, 'restart', 650, y + h - 58, 200, 40, 'FLY AGAIN [R]', true, true);
  ctx.restore();
}
