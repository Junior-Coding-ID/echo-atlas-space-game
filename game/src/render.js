// ECHO ATLAS v1.2 LEAN — atlas renderer: parallax stars, routes, bridges,
// seven parametric planets, the ship Aster-01, particles. One reusable
// camera; the six screens are compositions of this renderer, not engines.
import { BRIDGES, ROUTES, WORLDS, WORLD_BY_ID } from './config.js';

export const ATLAS = { x: 44, y: 76, w: 840, h: 560, scale: 840 / 900 };

// Deterministic star fields (two parallax layers, seeded — no Math.random
// at draw time so screenshots are reproducible).
function seededStars(n, seed) {
  const out = [];
  let s = seed;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < n; i++) out.push({ x: rnd() * 900, y: rnd() * 600, r: 0.5 + rnd() * 1.4, tw: rnd() * Math.PI * 2 });
  return out;
}
const STARS_FAR = seededStars(90, 12345);
const STARS_NEAR = seededStars(45, 98765);

export function logicalToScreen(cam, lx, ly) {
  const s = ATLAS.scale * cam.zoom;
  return {
    x: ATLAS.x + ATLAS.w / 2 + (lx - cam.cx) * s,
    y: ATLAS.y + ATLAS.h / 2 + (ly - cam.cy) * s,
  };
}
export function screenToLogical(cam, sx, sy) {
  const s = ATLAS.scale * cam.zoom;
  return {
    x: cam.cx + (sx - (ATLAS.x + ATLAS.w / 2)) / s,
    y: cam.cy + (sy - (ATLAS.y + ATLAS.h / 2)) / s,
  };
}

function drawStars(ctx, cam, t) {
  for (const [stars, alpha, par] of [[STARS_FAR, 0.5, 0.15], [STARS_NEAR, 0.9, 0.35]]) {
    for (const st of stars) {
      const p = logicalToScreen(cam, st.x + (450 - cam.cx) * par * 0.1, st.y + (300 - cam.cy) * par * 0.1);
      if (p.x < ATLAS.x - 4 || p.x > ATLAS.x + ATLAS.w + 4 || p.y < ATLAS.y - 4 || p.y > ATLAS.y + ATLAS.h + 4) continue;
      const tw = 0.6 + 0.4 * Math.sin(t * 0.001 + st.tw);
      ctx.globalAlpha = alpha * tw;
      ctx.fillStyle = '#cfe4ff';
      ctx.beginPath();
      ctx.arc(p.x, p.y, st.r * cam.zoom, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function drawRoutes(ctx, cam, state) {
  for (const r of ROUTES) {
    const a = WORLD_BY_ID[r.a];
    const b = WORLD_BY_ID[r.b];
    const pa = logicalToScreen(cam, a.x, a.y);
    const pb = logicalToScreen(cam, b.x, b.y);
    ctx.save();
    if (r.dangerous) {
      ctx.strokeStyle = 'rgba(255, 176, 66, 0.55)';
      ctx.setLineDash([7, 6]);
      ctx.lineWidth = 1.6;
    } else {
      ctx.strokeStyle = 'rgba(120, 160, 220, 0.30)';
      ctx.setLineDash([]);
      ctx.lineWidth = 1.2;
    }
    ctx.beginPath();
    ctx.moveTo(pa.x, pa.y);
    ctx.lineTo(pb.x, pb.y);
    ctx.stroke();
    ctx.restore();
  }
  // Active Echo Bridge: glowing twin line with travelling dashes.
  if (state.bridgeActive) {
    const b = BRIDGES[state.bridgeActive];
    const a = WORLD_BY_ID[b.a];
    const bb = WORLD_BY_ID[b.b];
    const pa = logicalToScreen(cam, a.x, a.y);
    const pb = logicalToScreen(cam, bb.x, bb.y);
    ctx.save();
    ctx.strokeStyle = 'rgba(120, 240, 255, 0.9)';
    ctx.lineWidth = 3;
    ctx.shadowColor = '#37e0ff';
    ctx.shadowBlur = 14;
    ctx.setLineDash([14, 10]);
    ctx.lineDashOffset = -Date.now() * 0.02;
    ctx.beginPath();
    ctx.moveTo(pa.x, pa.y);
    ctx.lineTo(pb.x, pb.y);
    ctx.stroke();
    ctx.restore();
  }
}

// --- Parametric planet painters (shape + phenomenon, not just colour) ---
function planetPath(ctx, p, r) {
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
}

function drawPlanet(ctx, cam, w, state, t) {
  const p = logicalToScreen(cam, w.x, w.y);
  const r = w.r * ATLAS.scale * cam.zoom;
  const surveyed = !!state.surveyed[w.id];
  ctx.save();
  switch (w.kind) {
    case 'station': {
      ctx.fillStyle = '#2a3348';
      planetPath(ctx, p, r);
      ctx.fill();
      ctx.strokeStyle = '#8fb7ff';
      ctx.lineWidth = 2;
      ctx.stroke();
      // Ring + spokes + docking arms.
      ctx.strokeStyle = '#c8d8f0';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, r * 1.35, r * 0.42, -0.4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#6f87b3';
      ctx.lineWidth = 3;
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2 + 0.3;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x + Math.cos(a) * r * 1.15, p.y + Math.sin(a) * r * 1.15);
        ctx.stroke();
      }
      ctx.fillStyle = '#ffd76a';
      ctx.beginPath();
      ctx.arc(p.x, p.y, r * 0.28, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'crystal': {
      const g = ctx.createRadialGradient(p.x, p.y, r * 0.1, p.x, p.y, r);
      g.addColorStop(0, '#bff5ef');
      g.addColorStop(0.6, '#37b8a8');
      g.addColorStop(1, '#0e4f4a');
      ctx.fillStyle = g;
      planetPath(ctx, p, r);
      ctx.fill();
      // Singing spires: bright triangles + shimmer.
      ctx.fillStyle = 'rgba(220, 255, 248, 0.9)';
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2 + 0.2;
        const bx = p.x + Math.cos(a) * r * 0.55;
        const by = p.y + Math.sin(a) * r * 0.55;
        const h = r * (0.55 + 0.3 * Math.sin(t * 0.002 + i * 1.7));
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + Math.cos(a + 2.4) * r * 0.28, by + Math.sin(a + 2.4) * r * 0.28);
        ctx.lineTo(p.x + Math.cos(a) * h * 1.15, p.y + Math.sin(a) * h * 1.15);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }
    case 'volcanic': {
      const g = ctx.createRadialGradient(p.x, p.y, r * 0.1, p.x, p.y, r);
      g.addColorStop(0, '#3a2a22');
      g.addColorStop(1, '#120b08');
      ctx.fillStyle = g;
      planetPath(ctx, p, r);
      ctx.fill();
      // Lava rivers: slow repeating glowing lines.
      ctx.strokeStyle = '#ff6a2a';
      ctx.shadowColor = '#ff4d00';
      ctx.shadowBlur = 10;
      ctx.lineWidth = 2.2;
      for (let i = 0; i < 3; i++) {
        const y0 = p.y - r * 0.5 + i * r * 0.5;
        ctx.beginPath();
        for (let x = -r; x <= r; x += 6) {
          const y = y0 + Math.sin(x * 0.09 + t * 0.0012 + i * 2) * r * 0.16;
          if (x === -r) ctx.moveTo(p.x + x, y);
          else ctx.lineTo(p.x + x, y);
        }
        ctx.stroke();
      }
      ctx.shadowBlur = 0;
      break;
    }
    case 'ice': {
      const g = ctx.createRadialGradient(p.x, p.y, r * 0.1, p.x, p.y, r);
      g.addColorStop(0, '#eaf6ff');
      g.addColorStop(0.7, '#7fb8dd');
      g.addColorStop(1, '#2e5f86');
      ctx.fillStyle = g;
      planetPath(ctx, p, r);
      ctx.fill();
      // Bright ring + ice cracks.
      ctx.strokeStyle = 'rgba(230, 245, 255, 0.95)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, r * 1.45, r * 0.4, -0.35, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 1;
      for (let i = 0; i < 4; i++) {
        const a = i * 1.9 + 0.4;
        ctx.beginPath();
        ctx.moveTo(p.x + Math.cos(a) * r * 0.2, p.y + Math.sin(a) * r * 0.2);
        ctx.lineTo(p.x + Math.cos(a + 0.5) * r * 0.85, p.y + Math.sin(a + 0.5) * r * 0.85);
        ctx.stroke();
      }
      break;
    }
    case 'ocean': {
      const g = ctx.createRadialGradient(p.x, p.y, r * 0.1, p.x, p.y, r);
      g.addColorStop(0, '#2f7fc9');
      g.addColorStop(0.7, '#144a7d');
      g.addColorStop(1, '#081f3d');
      ctx.fillStyle = g;
      planetPath(ctx, p, r);
      ctx.fill();
      // Tidal arcs: concentric waves breathing in pattern alpha.
      ctx.strokeStyle = 'rgba(160, 220, 255, 0.75)';
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 3; i++) {
        const rr = r * (0.35 + 0.22 * i) * (1 + 0.06 * Math.sin(t * 0.0016 + i * 2.1));
        ctx.beginPath();
        ctx.arc(p.x, p.y, rr, 0.3 + i * 0.7, 2.4 + i * 0.7);
        ctx.stroke();
      }
      break;
    }
    case 'desert': {
      const g = ctx.createRadialGradient(p.x, p.y, r * 0.1, p.x, p.y, r);
      g.addColorStop(0, '#f2d38a');
      g.addColorStop(0.7, '#c99a4a');
      g.addColorStop(1, '#6b4a1e');
      ctx.fillStyle = g;
      planetPath(ctx, p, r);
      ctx.fill();
      // Glass dunes: sweeping arcs + solar glints.
      ctx.strokeStyle = 'rgba(255, 240, 190, 0.7)';
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.arc(p.x, p.y + r * (0.5 - i * 0.35), r * 0.75, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
      }
      ctx.fillStyle = '#fff6c8';
      for (let i = 0; i < 3; i++) {
        const a = 0.6 + i * 1.8;
        ctx.fillRect(p.x + Math.cos(a) * r * 0.5 - 2, p.y + Math.sin(a) * r * 0.5 - 2, 4, 4);
      }
      break;
    }
    case 'anomaly': {
      // The Veil: swirling spiral, pulsing core.
      const pulse = 1 + 0.08 * Math.sin(t * 0.0022);
      const g = ctx.createRadialGradient(p.x, p.y, r * 0.05, p.x, p.y, r * 1.5 * pulse);
      g.addColorStop(0, 'rgba(220, 170, 255, 0.95)');
      g.addColorStop(0.45, 'rgba(120, 60, 200, 0.75)');
      g.addColorStop(1, 'rgba(30, 8, 70, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r * 1.5 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(200, 150, 255, 0.85)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        for (let a = 0; a < Math.PI * 4; a += 0.25) {
          const rr = (a / (Math.PI * 4)) * r * 1.1;
          const x = p.x + Math.cos(a + t * 0.0009 + i * 2.1) * rr;
          const y = p.y + Math.sin(a + t * 0.0009 + i * 2.1) * rr;
          if (a === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      ctx.fillStyle = state.veilSurveyed ? '#ffe9a8' : '#d9a8ff';
      ctx.shadowColor = '#b46bff';
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r * 0.22 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      break;
    }
    default: break;
  }
  ctx.restore();
  // Surveyed marker: thin gold ring + check tick.
  if (surveyed) {
    ctx.save();
    ctx.strokeStyle = '#ffd76a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r + 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  // Name label.
  ctx.save();
  ctx.font = `600 ${Math.max(11, 13 * cam.zoom)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(220, 232, 255, 0.92)';
  ctx.fillText(w.name.toUpperCase(), p.x, p.y + r + 18);
  ctx.restore();
}

// --- The ship Aster-01: a readable vehicle, not a marker. ---
// sizePx = drawn length. phase: 'idle' | 'thrust' | 'cruise' | 'drift' | 'docking'
export function drawShip(ctx, x, y, angle, sizePx, phase, t, trail) {
  ctx.save();
  // Trail: 12–20 fading segments.
  if (trail && trail.length > 1) {
    for (let i = 1; i < trail.length; i++) {
      const a = (i / trail.length) * 0.45;
      ctx.strokeStyle = phase === 'drift' ? `rgba(120, 200, 255, ${a})` : `rgba(255, 170, 80, ${a})`;
      ctx.lineWidth = 2.5 * (i / trail.length);
      ctx.beginPath();
      ctx.moveTo(trail[i - 1].x, trail[i - 1].y);
      ctx.lineTo(trail[i].x, trail[i].y);
      ctx.stroke();
    }
  }
  ctx.translate(x, y);
  ctx.rotate(angle);
  const s = sizePx / 60; // design unit: ship is 60 long
  ctx.scale(s, s);
  // Engine flame (thrust / cruise).
  if (phase === 'thrust' || phase === 'cruise') {
    const fl = phase === 'thrust' ? 26 + Math.sin(t * 0.03) * 7 : 14 + Math.sin(t * 0.03) * 3;
    const g = ctx.createLinearGradient(-26, 0, -26 - fl, 0);
    g.addColorStop(0, 'rgba(255, 220, 120, 0.95)');
    g.addColorStop(1, 'rgba(255, 90, 20, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-24, -6);
    ctx.lineTo(-26 - fl, 0);
    ctx.lineTo(-24, 6);
    ctx.closePath();
    ctx.fill();
  }
  // Shielded drift envelope.
  if (phase === 'drift') {
    ctx.strokeStyle = 'rgba(120, 210, 255, 0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, 38, 20, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Hull: dart silhouette.
  ctx.fillStyle = '#dfe8f5';
  ctx.strokeStyle = '#5a6b8c';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(30, 0);
  ctx.lineTo(6, -11);
  ctx.lineTo(-18, -9);
  ctx.lineTo(-26, -4);
  ctx.lineTo(-26, 4);
  ctx.lineTo(-18, 9);
  ctx.lineTo(6, 11);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Cockpit.
  ctx.fillStyle = '#37c8e8';
  ctx.beginPath();
  ctx.ellipse(14, 0, 8, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Wing stripe + registry.
  ctx.fillStyle = '#e8604c';
  ctx.fillRect(-14, -8, 18, 2.5);
  ctx.fillRect(-14, 5.5, 18, 2.5);
  ctx.restore();
  // Docking clamps (docking phase): small arms reaching from the station.
  if (phase === 'docking') {
    ctx.save();
    ctx.strokeStyle = '#8fb7ff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - 20, y - 26);
    ctx.lineTo(x - 6, y - 10);
    ctx.moveTo(x - 20, y + 26);
    ctx.lineTo(x - 6, y + 10);
    ctx.stroke();
    ctx.restore();
  }
}

export function drawAtlas(ctx, cam, state, view, t) {
  // Frame background.
  ctx.save();
  ctx.fillStyle = '#070b18';
  ctx.fillRect(ATLAS.x, ATLAS.y, ATLAS.w, ATLAS.h);
  ctx.beginPath();
  ctx.rect(ATLAS.x, ATLAS.y, ATLAS.w, ATLAS.h);
  ctx.clip();
  // Faint nebula wash for depth: flat low-alpha discs (PNG-cheap, no
  // gradients — a gradient wash pushed the hero over the 256 KiB cap).
  ctx.save();
  ctx.globalAlpha = 0.05;
  for (const [lx, ly, rx, ry, rot, col] of [
    [210, 160, 230, 170, 0.3, '#2a7a8c'],
    [700, 460, 250, 180, -0.3, '#5a3ca0'],
  ]) {
    const p = logicalToScreen(cam, lx, ly);
    const s = ATLAS.scale * cam.zoom;
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, rx * s, ry * s, rot, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  drawStars(ctx, cam, t);
  drawRoutes(ctx, cam, state);
  for (const w of WORLDS) drawPlanet(ctx, cam, w, state, t);
  // Bridge tunnel effect while crossing.
  if (view.bridgeFx > 0) {
    const a = view.bridgeFx;
    ctx.save();
    ctx.globalAlpha = a * 0.55;
    ctx.strokeStyle = '#7df3ff';
    ctx.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.ellipse(view.shipScreen.x, view.shipScreen.y, 30 + i * 26 + Math.sin(t * 0.004 + i) * 8, 18 + i * 14, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }
  // Particles (single engine).
  for (const p of view.particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  // Ship.
  const shipSize = cam.zoom > 1.4 ? 150 : 64;
  drawShip(ctx, view.shipScreen.x, view.shipScreen.y, view.shipAngle, shipSize, view.shipPhase, t, view.trail);
  // Scan pulse: expanding ring from the surveyed world while surveyFx > 0.
  if (view.surveyFx > 0 && state.location !== 'haven') {
    const w = WORLD_BY_ID[state.location];
    const p = logicalToScreen(cam, w.x, w.y);
    const r = w.r * ATLAS.scale * cam.zoom;
    const prog = 1 - view.surveyFx;
    ctx.save();
    ctx.globalAlpha = view.surveyFx;
    ctx.strokeStyle = '#7df3ff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r + prog * r * 1.6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = view.surveyFx * 0.6;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r + prog * r * 0.9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  // Selection ring on the selected world.
  if (view.selected) {
    const w = WORLD_BY_ID[view.selected];
    const p = logicalToScreen(cam, w.x, w.y);
    ctx.save();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(p.x, p.y, w.r * ATLAS.scale * cam.zoom + 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  // Atlas border.
  ctx.strokeStyle = 'rgba(120, 160, 220, 0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(ATLAS.x + 0.5, ATLAS.y + 0.5, ATLAS.w - 1, ATLAS.h - 1);
  ctx.restore();
}
