// LANTERN TIDES — world renderer: gradient sea, wobbled island coasts,
// forests, villages, wonders, beacons with rotating beams, the lantern
// keeper on foot / bicycle / horse / sailboat, weather and night glow.
import { BEACONS, ISLANDS, LANDMARKS, ROADS, SEA_ROUTES } from './archipelago-data.js';
import { clamp, islandOutline, lerp } from './world-gen.js';

const OUTLINES = new Map(ISLANDS.map((i) => [i.id, islandOutline(i)]));

/** Sun height 0..1 from clock hours; drives every palette in the game. */
export function sunHeight(hours) {
  return clamp(Math.sin(((hours - 6) / 12) * Math.PI), 0, 1);
}
export const isNight = (hours) => hours < 6.2 || hours > 18.6;

function parseColour(colour) {
  if (colour.startsWith('#')) return [1, 3, 5].map((i) => parseInt(colour.slice(i, i + 2), 16));
  return colour.match(/\d+/g).slice(0, 3).map(Number);
}
function mixColour(a, b, t) {
  const pa = parseColour(a);
  const pb = parseColour(b);
  return `rgb(${pa.map((v, i) => Math.round(lerp(v, pb[i], t))).join(',')})`;
}

/** Sea colour from deep night blue through dawn gold to midday teal. */
function seaPalette(hours) {
  const sun = sunHeight(hours);
  const dusk = clamp(1 - Math.abs(sun - 0.18) * 4, 0, 1);
  return {
    deep: mixColour(mixColour('#0b2340', '#14607e', sun), '#7a4a63', dusk * 0.45),
    shallow: mixColour(mixColour('#123a5c', '#2fa3a0', sun), '#c97b5a', dusk * 0.4),
    foam: `rgba(255,255,255,${0.25 + sun * 0.45})`,
    sun, dusk,
  };
}

export function makeView(state, width, height) {
  const zoom = state.camera.zoom;
  return {
    width, height, zoom,
    ox: width / 2 - state.camera.x * zoom,
    oy: height / 2 - state.camera.y * zoom,
    left: state.camera.x - width / 2 / zoom - 80,
    right: state.camera.x + width / 2 / zoom + 80,
    top: state.camera.y - height / 2 / zoom - 80,
    bottom: state.camera.y + height / 2 / zoom + 80,
  };
}
const inView = (v, x, y, m = 90) => x > v.left - m && x < v.right + m && y > v.top - m && y < v.bottom + m;

function traceOutline(ctx, view, island, scale) {
  const pts = OUTLINES.get(island.id);
  ctx.beginPath();
  pts.forEach(([x, y], i) => {
    const px = island.cx + (x - island.cx) * scale;
    const py = island.cy + (y - island.cy) * scale;
    const sx = px * view.zoom + view.ox, sy = py * view.zoom + view.oy;
    if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
  });
  ctx.closePath();
}

function drawSea(ctx, view, state, pal) {
  const grad = ctx.createLinearGradient(0, 0, 0, view.height);
  grad.addColorStop(0, pal.shallow);
  grad.addColorStop(1, pal.deep);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, view.width, view.height);
  // Drifting wave arcs on a world grid, so the sea visibly moves.
  ctx.strokeStyle = `rgba(255,255,255,${0.10 + pal.sun * 0.13})`;
  ctx.lineWidth = 2;
  const step = 92;
  const t = state.time * 14;
  for (let gx = Math.floor(view.left / step) * step; gx < view.right; gx += step) {
    for (let gy = Math.floor(view.top / step) * step; gy < view.bottom; gy += step) {
      const wob = Math.sin((gx * 0.7 + gy * 1.3 + t) * 0.05) * 7;
      const sx = (gx + wob) * view.zoom + view.ox;
      const sy = gy * view.zoom + view.oy;
      ctx.beginPath();
      ctx.arc(sx, sy, 15 * view.zoom, Math.PI * 1.08, Math.PI * 1.72);
      ctx.stroke();
    }
  }
  // Sun glitter path at dawn/dusk.
  if (pal.dusk > 0.25) {
    ctx.fillStyle = `rgba(255,190,110,${pal.dusk * 0.16})`;
    for (let i = 0; i < 46; i++) {
      const gx = view.left + ((i * 173) % Math.max(1, view.right - view.left));
      const gy = view.top + ((i * 271 + Math.floor(state.time * 22)) % Math.max(1, view.bottom - view.top));
      ctx.fillRect(gx * view.zoom + view.ox, gy * view.zoom + view.oy, 22 * view.zoom, 2.5);
    }
  }
}

function drawIsland(ctx, view, island, pal) {
  if (!inView(view, island.cx, island.cy, Math.max(island.rx, island.ry) + 120)) return;
  // Shallows halo, wet sand, dry sand, grass, deep interior.
  const layers = [
    [1.17, pal.shallow], [1.06, mixColour('#c9b078', island.sand, pal.sun)],
    [1.0, island.sand], [0.93, island.grass], [0.68, island.deep],
  ];
  for (const [scale, colour] of layers) {
    traceOutline(ctx, view, island, scale);
    ctx.fillStyle = colour;
    ctx.globalAlpha = scale > 1.1 ? 0.55 : 1;
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  // Foam edge that breathes with the tide.
  traceOutline(ctx, view, island, 1.015);
  ctx.strokeStyle = pal.foam;
  ctx.lineWidth = 3;
  ctx.setLineDash([16, 11]);
  ctx.lineDashOffset = -performance.now() / 90;
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawPolyline(ctx, view, line, colour, width, dash) {
  ctx.beginPath();
  line.forEach(([x, y], i) => {
    const sx = x * view.zoom + view.ox, sy = y * view.zoom + view.oy;
    if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
  });
  ctx.strokeStyle = colour;
  ctx.lineWidth = width * view.zoom;
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (dash) ctx.setLineDash(dash.map((d) => d * view.zoom));
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawRoadsAndRoutes(ctx, view, state) {
  for (const route of SEA_ROUTES) drawPolyline(ctx, view, route, 'rgba(255,209,102,0.5)', 3.5, [4, 14]);
  for (const road of ROADS) {
    drawPolyline(ctx, view, road, 'rgba(146,110,66,0.85)', 21);
    drawPolyline(ctx, view, road, '#d9bd85', 15);
    drawPolyline(ctx, view, road, 'rgba(255,244,214,0.75)', 2.4, [10, 12]);
  }
  // Golden buoys bobbing along the sea routes.
  for (const buoy of state.decor.buoys) {
    if (!inView(view, buoy.x, buoy.y, 30)) continue;
    const sx = buoy.x * view.zoom + view.ox;
    const sy = (buoy.y + Math.sin(state.time * 2 + buoy.x) * 3) * view.zoom + view.oy;
    ctx.fillStyle = '#ffb703';
    ctx.beginPath(); ctx.arc(sx, sy, 5 * view.zoom, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff3d6';
    ctx.beginPath(); ctx.arc(sx, sy - 3 * view.zoom, 2.2 * view.zoom, 0, Math.PI * 2); ctx.fill();
  }
}

function drawTree(ctx, sx, sy, s, tone, zoom) {
  ctx.fillStyle = 'rgba(20,50,25,0.28)';
  ctx.beginPath(); ctx.ellipse(sx + 5 * s, sy + 4 * s, 17 * s, 7 * s, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#6b4a2b';
  ctx.fillRect(sx - 2.4 * s, sy - 8 * s, 4.8 * s, 11 * s);
  const greens = ['#2e7d46', '#37975a', '#43a866', '#2f8f5b'];
  const base = greens[Math.floor(tone * greens.length) % greens.length];
  for (const [dx, dy, r] of [[-11, -14, 14], [11, -15, 15], [0, -26, 18], [0, -13, 15]]) {
    ctx.fillStyle = base;
    ctx.beginPath(); ctx.arc(sx + dx * s, sy + dy * s, r * s, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = 'rgba(190,255,190,0.35)';
  ctx.beginPath(); ctx.arc(sx - 5 * s, sy - 30 * s, 8 * s, 0, Math.PI * 2); ctx.fill();
}

function drawPalm(ctx, sx, sy, s, lean) {
  ctx.strokeStyle = '#8a6a42'; ctx.lineWidth = 4.4 * s; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo(sx + lean * 8 * s, sy - 20 * s, sx + lean * 15 * s, sy - 34 * s); ctx.stroke();
  const tx = sx + lean * 15 * s, ty = sy - 34 * s;
  ctx.strokeStyle = '#2f9e5f'; ctx.lineWidth = 3.4 * s;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + lean;
    ctx.beginPath(); ctx.moveTo(tx, ty);
    ctx.quadraticCurveTo(tx + Math.cos(a) * 20 * s, ty + Math.sin(a) * 9 * s - 7 * s, tx + Math.cos(a) * 30 * s, ty + Math.sin(a) * 15 * s + 6 * s);
    ctx.stroke();
  }
  ctx.fillStyle = '#7a5a2e';
  ctx.beginPath(); ctx.arc(tx - 3 * s, ty + 3 * s, 3.4 * s, 0, Math.PI * 2); ctx.arc(tx + 4 * s, ty + 4 * s, 3 * s, 0, Math.PI * 2); ctx.fill();
}

const ROOFS = ['#c75146', '#e07a3f', '#8c5a3c', '#b54434', '#d98e4a', '#96503a'];
function drawHouse(ctx, sx, sy, s, hue, lit) {
  ctx.fillStyle = 'rgba(30,40,30,0.25)';
  ctx.beginPath(); ctx.ellipse(sx + 4 * s, sy + 16 * s, 30 * s, 9 * s, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f3e5c3';
  ctx.fillRect(sx - 24 * s, sy - 14 * s, 48 * s, 30 * s);
  ctx.fillStyle = ROOFS[hue % ROOFS.length];
  ctx.beginPath();
  ctx.moveTo(sx - 30 * s, sy - 13 * s); ctx.lineTo(sx, sy - 38 * s); ctx.lineTo(sx + 30 * s, sy - 13 * s);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  ctx.beginPath(); ctx.moveTo(sx, sy - 38 * s); ctx.lineTo(sx + 30 * s, sy - 13 * s); ctx.lineTo(sx, sy - 13 * s); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#6b4a2b';
  ctx.fillRect(sx - 6 * s, sy - 2 * s, 12 * s, 18 * s);
  ctx.fillStyle = lit ? '#ffd166' : '#7fb3c8';
  ctx.fillRect(sx - 19 * s, sy - 6 * s, 9 * s, 10 * s);
  ctx.fillRect(sx + 10 * s, sy - 6 * s, 9 * s, 10 * s);
}

function drawStall(ctx, sx, sy, s, hue) {
  const canopies = ['#ef476f', '#ffd166', '#06d6a0', '#118ab2', '#f78c6b', '#9b5de5'];
  ctx.fillStyle = '#8a6a42';
  ctx.fillRect(sx - 24 * s, sy + 2 * s, 48 * s, 14 * s);
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = i % 2 ? '#fff6e5' : canopies[hue % canopies.length];
    ctx.beginPath();
    ctx.moveTo(sx - 28 * s + i * 11.2 * s, sy + 4 * s);
    ctx.lineTo(sx - 22 * s + i * 11.2 * s, sy - 18 * s);
    ctx.lineTo(sx - 11 * s + i * 11.2 * s, sy - 18 * s);
    ctx.lineTo(sx - 17 * s + i * 11.2 * s, sy + 4 * s);
    ctx.closePath(); ctx.fill();
  }
  const goods = ['#ffb703', '#ef476f', '#06d6a0', '#fb8500'];
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = goods[(hue + i) % goods.length];
    ctx.beginPath(); ctx.arc(sx - 15 * s + i * 10 * s, sy + 6 * s, 4.6 * s, 0, Math.PI * 2); ctx.fill();
  }
}

/** A beacon tower: striped stone, lantern room, flame + rotating beams. */
function drawBeaconTower(ctx, sx, sy, beacon, lit, time, zoom) {
  const s = zoom;
  ctx.fillStyle = 'rgba(25,35,45,0.3)';
  ctx.beginPath(); ctx.ellipse(sx + 8 * s, sy + 6 * s, 34 * s, 11 * s, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#8d99ae';
  ctx.beginPath(); ctx.ellipse(sx, sy + 2 * s, 30 * s, 12 * s, 0, 0, Math.PI * 2); ctx.fill();
  for (let i = 0; i < 4; i++) {
    const wTop = (17 - i * 2.2) * s, wBot = (19.5 - i * 2.2) * s;
    const yBot = sy - i * 21 * s, yTop = sy - (i + 1) * 21 * s;
    ctx.fillStyle = i % 2 ? '#e63946' : '#f1faee';
    ctx.beginPath();
    ctx.moveTo(sx - wBot, yBot); ctx.lineTo(sx - wTop, yTop); ctx.lineTo(sx + wTop, yTop); ctx.lineTo(sx + wBot, yBot);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#33415c';
  ctx.fillRect(sx - 15 * s, sy - 96 * s, 30 * s, 8 * s);
  // Lantern room: glass, flame when lit, grey when dark.
  const flicker = 1 + Math.sin(time * 11 + sx) * 0.12;
  if (lit) {
    const glow = ctx.createRadialGradient(sx, sy - 108 * s, 2, sx, sy - 108 * s, 74 * s);
    glow.addColorStop(0, 'rgba(255,214,120,0.85)');
    glow.addColorStop(1, 'rgba(255,170,60,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(sx, sy - 108 * s, 74 * s, 0, Math.PI * 2); ctx.fill();
    // Two rotating light beams sweeping the sea.
    for (const off of [0, Math.PI]) {
      const a = time * 0.55 + off + sx * 0.001;
      ctx.save();
      ctx.translate(sx, sy - 108 * s);
      ctx.rotate(a);
      const beam = ctx.createLinearGradient(0, 0, 330 * s, 0);
      beam.addColorStop(0, 'rgba(255,224,150,0.34)');
      beam.addColorStop(1, 'rgba(255,224,150,0)');
      ctx.fillStyle = beam;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(330 * s, -34 * s); ctx.lineTo(330 * s, 34 * s); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
  }
  ctx.fillStyle = lit ? '#ffe29a' : '#5b6b7f';
  ctx.fillRect(sx - 11 * s, sy - 120 * s, 22 * s, 24 * s);
  ctx.strokeStyle = '#22304a'; ctx.lineWidth = 2.4 * s;
  ctx.strokeRect(sx - 11 * s, sy - 120 * s, 22 * s, 24 * s);
  if (lit) {
    ctx.fillStyle = beacon.colour;
    ctx.beginPath();
    ctx.ellipse(sx, sy - 108 * s, 6.5 * s * flicker, 10 * s * flicker, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff8e1';
    ctx.beginPath(); ctx.ellipse(sx, sy - 105 * s, 3 * s, 5.5 * s, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#22304a';
  ctx.beginPath();
  ctx.moveTo(sx - 16 * s, sy - 120 * s); ctx.lineTo(sx, sy - 140 * s); ctx.lineTo(sx + 16 * s, sy - 120 * s);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#6b4a2b';
  ctx.fillRect(sx - 6 * s, sy - 18 * s, 12 * s, 18 * s);
}

/** The named wonders: volcano, temple, windmills, lighthouse, falls, gate. */
function drawLandmarkWonder(ctx, sx, sy, lm, time, zoom) {
  const s = zoom;
  if (lm.kind === 'volcano') {
    ctx.fillStyle = '#6d5a4e';
    ctx.beginPath(); ctx.moveTo(sx - 150 * s, sy + 40 * s); ctx.lineTo(sx - 34 * s, sy - 105 * s); ctx.lineTo(sx + 34 * s, sy - 105 * s); ctx.lineTo(sx + 150 * s, sy + 40 * s); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#57463c';
    ctx.beginPath(); ctx.moveTo(sx, sy - 105 * s); ctx.lineTo(sx + 34 * s, sy - 105 * s); ctx.lineTo(sx + 150 * s, sy + 40 * s); ctx.lineTo(sx + 30 * s, sy + 40 * s); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ff6b35';
    ctx.beginPath(); ctx.ellipse(sx, sy - 105 * s, 34 * s, 10 * s, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.ellipse(sx, sy - 106 * s, 19 * s, 6 * s, 0, 0, Math.PI * 2); ctx.fill();
    for (let i = 0; i < 4; i++) {
      const puff = (time * 0.14 + i * 0.25) % 1;
      ctx.fillStyle = `rgba(240,240,245,${0.5 * (1 - puff)})`;
      ctx.beginPath(); ctx.arc(sx + puff * 46 * s, sy - 118 * s - puff * 74 * s, (12 + puff * 22) * s, 0, Math.PI * 2); ctx.fill();
    }
  } else if (lm.kind === 'temple') {
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = ['#9c8b78', '#a8977f', '#b3a189', '#bfab92'][i];
      const w = (150 - i * 30) * s;
      ctx.fillRect(sx - w / 2, sy + 26 * s - i * 24 * s, w, 24 * s);
    }
    ctx.fillStyle = '#7d6c57';
    ctx.fillRect(sx - 22 * s, sy - 96 * s, 44 * s, 34 * s);
    ctx.fillStyle = '#e9c46a';
    ctx.beginPath(); ctx.moveTo(sx - 30 * s, sy - 96 * s); ctx.lineTo(sx, sy - 132 * s); ctx.lineTo(sx + 30 * s, sy - 96 * s); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#8fd8ff';
    ctx.beginPath(); ctx.ellipse(sx, sy + 58 * s, 74 * s, 17 * s, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 2 * s;
    ctx.beginPath(); ctx.ellipse(sx, sy + 58 * s, (40 + Math.sin(time * 2) * 8) * s, 9 * s, 0, 0, Math.PI * 2); ctx.stroke();
  } else if (lm.kind === 'windmill') {
    for (const [dx, dy, sc] of [[-70, 18, 0.8], [0, 0, 1], [72, 22, 0.72]]) {
      const mx = sx + dx * s, my = sy + dy * s, ms = s * sc;
      ctx.fillStyle = '#f3e5c3';
      ctx.beginPath(); ctx.moveTo(mx - 17 * ms, my + 34 * ms); ctx.lineTo(mx - 11 * ms, my - 40 * ms); ctx.lineTo(mx + 11 * ms, my - 40 * ms); ctx.lineTo(mx + 17 * ms, my + 34 * ms); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#b54434';
      ctx.beginPath(); ctx.moveTo(mx - 14 * ms, my - 40 * ms); ctx.lineTo(mx, my - 58 * ms); ctx.lineTo(mx + 14 * ms, my - 40 * ms); ctx.closePath(); ctx.fill();
      ctx.save(); ctx.translate(mx, my - 34 * ms); ctx.rotate(time * 0.9 + dx);
      for (let i = 0; i < 4; i++) {
        ctx.rotate(Math.PI / 2);
        ctx.fillStyle = '#fff6e5';
        ctx.fillRect(-3.4 * ms, -52 * ms, 13 * ms, 48 * ms);
        ctx.strokeStyle = '#8a6a42'; ctx.lineWidth = 1.6 * ms;
        ctx.strokeRect(-3.4 * ms, -52 * ms, 13 * ms, 48 * ms);
      }
      ctx.restore();
      ctx.fillStyle = '#6b4a2b';
      ctx.beginPath(); ctx.arc(mx, my - 34 * ms, 5 * ms, 0, Math.PI * 2); ctx.fill();
    }
  } else if (lm.kind === 'lighthouse') {
    ctx.fillStyle = '#e8e3d5';
    ctx.beginPath(); ctx.moveTo(sx - 20 * s, sy + 30 * s); ctx.lineTo(sx - 13 * s, sy - 86 * s); ctx.lineTo(sx + 13 * s, sy - 86 * s); ctx.lineTo(sx + 20 * s, sy + 30 * s); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#2a6f97';
    ctx.fillRect(sx - 16.5 * s, sy - 34 * s, 33 * s, 15 * s);
    ctx.fillRect(sx - 14.5 * s, sy - 66 * s, 29 * s, 13 * s);
    ctx.fillStyle = '#ffe29a';
    ctx.fillRect(sx - 10 * s, sy - 104 * s, 20 * s, 18 * s);
    ctx.fillStyle = '#22304a';
    ctx.beginPath(); ctx.moveTo(sx - 14 * s, sy - 104 * s); ctx.lineTo(sx, sy - 122 * s); ctx.lineTo(sx + 14 * s, sy - 104 * s); ctx.closePath(); ctx.fill();
  } else if (lm.kind === 'waterfall') {
    ctx.fillStyle = '#5d7261';
    ctx.beginPath(); ctx.moveTo(sx - 92 * s, sy + 66 * s); ctx.lineTo(sx - 60 * s, sy - 88 * s); ctx.lineTo(sx + 66 * s, sy - 88 * s); ctx.lineTo(sx + 96 * s, sy + 66 * s); ctx.closePath(); ctx.fill();
    const fall = ctx.createLinearGradient(0, sy - 88 * s, 0, sy + 66 * s);
    fall.addColorStop(0, 'rgba(190,240,255,0.95)');
    fall.addColorStop(1, 'rgba(110,200,240,0.75)');
    ctx.fillStyle = fall;
    ctx.fillRect(sx - 17 * s, sy - 88 * s, 34 * s, 150 * s);
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2.2 * s;
    for (let i = 0; i < 4; i++) {
      const off = ((time * 130 + i * 42) % 150) * s;
      ctx.beginPath(); ctx.moveTo(sx - 12 * s + i * 8 * s, sy - 88 * s + off); ctx.lineTo(sx - 12 * s + i * 8 * s, sy - 62 * s + off); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(220,250,255,0.8)';
    ctx.beginPath(); ctx.ellipse(sx, sy + 68 * s, 52 * s, 14 * s, 0, 0, Math.PI * 2); ctx.fill();
  } else if (lm.kind === 'gate') {
    ctx.fillStyle = '#4a4458';
    ctx.fillRect(sx - 58 * s, sy - 92 * s, 20 * s, 104 * s);
    ctx.fillRect(sx + 38 * s, sy - 92 * s, 20 * s, 104 * s);
    ctx.fillRect(sx - 72 * s, sy - 112 * s, 144 * s, 22 * s);
    ctx.fillStyle = '#e9d5ff';
    ctx.beginPath(); ctx.arc(sx, sy - 101 * s, 9 * s, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#4a4458';
    ctx.beginPath(); ctx.arc(sx + 4.5 * s, sy - 103 * s, 7.5 * s, 0, Math.PI * 2); ctx.fill();
    for (const dx of [-48, 48]) {
      const glow = ctx.createRadialGradient(sx + dx * s, sy - 66 * s, 1, sx + dx * s, sy - 66 * s, 26 * s);
      glow.addColorStop(0, 'rgba(255,214,120,0.9)'); glow.addColorStop(1, 'rgba(255,170,60,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(sx + dx * s, sy - 66 * s, 26 * s, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(sx + dx * s - 4 * s, sy - 72 * s, 8 * s, 12 * s);
    }
  } else if (lm.kind === 'telescope') {
    ctx.fillStyle = '#8d99ae';
    ctx.fillRect(sx - 24 * s, sy - 52 * s, 48 * s, 62 * s);
    ctx.fillStyle = '#5b6b7f';
    ctx.beginPath(); ctx.arc(sx, sy - 52 * s, 27 * s, Math.PI, 0); ctx.fill();
    ctx.save(); ctx.translate(sx + 8 * s, sy - 66 * s); ctx.rotate(-0.62);
    ctx.fillStyle = '#c9973f';
    ctx.fillRect(0, -6 * s, 58 * s, 12 * s);
    ctx.fillStyle = '#8a6420';
    ctx.fillRect(48 * s, -8 * s, 12 * s, 16 * s);
    ctx.restore();
  } else if (lm.kind === 'harbour') {
    ctx.fillStyle = '#9a7648';
    for (let i = 0; i < 5; i++) ctx.fillRect(sx - 8 * s + i * 4 * s, sy - 6 * s + i * 13 * s, 86 * s, 10 * s);
    ctx.fillStyle = '#6b4a2b';
    for (const [dx, dy] of [[6, 0], [76, 8], [10, 48], [80, 54]]) ctx.fillRect(sx + dx * s, sy + dy * s, 6 * s, 16 * s);
    ctx.strokeStyle = '#6b4a2b'; ctx.lineWidth = 3.4 * s;
    ctx.beginPath(); ctx.moveTo(sx - 34 * s, sy - 44 * s); ctx.lineTo(sx - 34 * s, sy + 14 * s); ctx.stroke();
    ctx.fillStyle = '#e63946';
    ctx.beginPath(); ctx.moveTo(sx - 34 * s, sy - 44 * s); ctx.lineTo(sx - 8 * s, sy - 37 * s); ctx.lineTo(sx - 34 * s, sy - 29 * s); ctx.closePath(); ctx.fill();
  } else if (lm.kind === 'stable') {
    ctx.fillStyle = '#a97c50';
    ctx.fillRect(sx - 56 * s, sy - 30 * s, 112 * s, 44 * s);
    ctx.fillStyle = '#7a4a2b';
    ctx.beginPath(); ctx.moveTo(sx - 64 * s, sy - 30 * s); ctx.lineTo(sx, sy - 62 * s); ctx.lineTo(sx + 64 * s, sy - 30 * s); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#5d3a1e';
    for (const dx of [-40, -13, 14]) ctx.fillRect(sx + dx * s, sy - 18 * s, 22 * s, 32 * s);
    ctx.strokeStyle = '#e9c46a'; ctx.lineWidth = 3 * s;
    ctx.beginPath(); ctx.arc(sx + 44 * s, sy - 6 * s, 9 * s, Math.PI * 0.15, Math.PI * 1.5); ctx.stroke();
  } else if (lm.kind === 'boardwalk') {
    ctx.fillStyle = '#b08954';
    for (let i = 0; i < 7; i++) ctx.fillRect(sx - 84 * s + i * 4 * s, sy - 8 * s + i * 2 * s, 168 * s, 9 * s);
    ctx.fillStyle = '#7a5a34';
    for (const dx of [-76, -30, 20, 70]) ctx.fillRect(sx + dx * s, sy + 2 * s, 6 * s, 22 * s);
  } else if (lm.kind === 'stones' || lm.kind === 'cove' || lm.kind === 'reef') {
    ctx.fillStyle = lm.kind === 'reef' ? 'rgba(249,168,212,0.75)' : '#7d8590';
    for (const [dx, dy, r] of [[-34, 8, 20], [0, -8, 27], [36, 10, 18], [12, 20, 14]]) {
      ctx.beginPath(); ctx.ellipse(sx + dx * s, sy + dy * s, r * s, r * 0.62 * s, 0, 0, Math.PI * 2); ctx.fill();
    }
    if (lm.kind === 'cove') {
      ctx.fillStyle = '#fff1d6';
      for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.arc(sx - 44 * s + i * 17 * s, sy + 26 * s, 4.6 * s, 0, Math.PI * 2); ctx.fill(); }
    }
  }
}

/** The lantern keeper: straw hat, teal cloak, red scarf, glowing lantern. */
export function drawKeeper(ctx, sx, sy, angle, walkPhase, moving, s, swimming) {
  ctx.fillStyle = 'rgba(15,35,45,0.32)';
  ctx.beginPath(); ctx.ellipse(sx + 3 * s, sy + 15 * s, 15 * s, 5.5 * s, 0, 0, Math.PI * 2); ctx.fill();
  if (swimming) {
    ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 2.4 * s;
    ctx.beginPath(); ctx.ellipse(sx, sy + 8 * s, 19 * s, 8 * s, 0, 0, Math.PI * 2); ctx.stroke();
  }
  const bob = moving ? Math.abs(Math.sin(walkPhase)) * 3.2 * s : Math.sin(walkPhase * 0.4) * 0.8 * s;
  const swing = moving ? Math.sin(walkPhase) * 8 * s : 0;
  const fx = Math.cos(angle), fy = Math.sin(angle);
  // Legs + sandals.
  if (!swimming) {
    ctx.strokeStyle = '#5d4a68'; ctx.lineWidth = 6 * s; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(sx - 4 * s, sy + 2 * s - bob); ctx.lineTo(sx - 5 * s + swing * 0.7, sy + 15 * s); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(sx + 4 * s, sy + 2 * s - bob); ctx.lineTo(sx + 5 * s - swing * 0.7, sy + 15 * s); ctx.stroke();
  }
  // Cloak body.
  const bodyY = sy - 12 * s - bob;
  ctx.fillStyle = '#177e89';
  ctx.beginPath();
  ctx.moveTo(sx - 11 * s, sy + 6 * s - bob);
  ctx.quadraticCurveTo(sx - 13 * s, bodyY - 8 * s, sx - 6 * s, bodyY - 16 * s);
  ctx.lineTo(sx + 6 * s, bodyY - 16 * s);
  ctx.quadraticCurveTo(sx + 13 * s, bodyY - 8 * s, sx + 11 * s, sy + 6 * s - bob);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#0f5e66';
  ctx.beginPath();
  ctx.moveTo(sx, bodyY - 16 * s); ctx.lineTo(sx + 6 * s, bodyY - 16 * s);
  ctx.quadraticCurveTo(sx + 13 * s, bodyY - 8 * s, sx + 11 * s, sy + 6 * s - bob);
  ctx.lineTo(sx, sy + 6 * s - bob); ctx.closePath(); ctx.fill();
  // Sash + backpack.
  ctx.strokeStyle = '#e9c46a'; ctx.lineWidth = 3.6 * s;
  ctx.beginPath(); ctx.moveTo(sx - 8 * s, bodyY - 2 * s); ctx.lineTo(sx + 8 * s, bodyY - 9 * s); ctx.stroke();
  ctx.fillStyle = '#a9713f';
  ctx.fillRect(sx - 8 * s - fx * 7 * s, bodyY - 13 * s - fy * 5 * s, 11 * s, 14 * s);
  // Red scarf flowing behind.
  ctx.strokeStyle = '#e63946'; ctx.lineWidth = 5 * s;
  ctx.beginPath();
  ctx.moveTo(sx, bodyY - 17 * s);
  ctx.quadraticCurveTo(
    sx - fx * 20 * s + Math.sin(walkPhase * 1.4) * 4 * s, bodyY - 12 * s - fy * 14 * s,
    sx - fx * 31 * s, bodyY - 4 * s - fy * 22 * s + Math.sin(walkPhase * 1.4 + 1) * 4 * s);
  ctx.stroke();
  // Head + straw hat.
  ctx.fillStyle = '#f2c29b';
  ctx.beginPath(); ctx.arc(sx, bodyY - 23 * s, 8.6 * s, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3a2c22';
  ctx.beginPath(); ctx.arc(sx + fx * 3.4 * s - 3 * s, bodyY - 24 * s, 1.5 * s, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(sx + fx * 3.4 * s + 3 * s, bodyY - 24 * s, 1.5 * s, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e9c46a';
  ctx.beginPath(); ctx.ellipse(sx, bodyY - 29 * s, 15.5 * s, 5 * s, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#d9a441';
  ctx.beginPath(); ctx.ellipse(sx, bodyY - 31.5 * s, 9 * s, 5.6 * s, 0, Math.PI, 0); ctx.fill();
  ctx.strokeStyle = '#e63946'; ctx.lineWidth = 2.6 * s;
  ctx.beginPath(); ctx.ellipse(sx, bodyY - 29.6 * s, 9.6 * s, 3.4 * s, 0, 0.15, Math.PI - 0.15); ctx.stroke();
  // Lantern arm, held toward facing.
  const hx = sx + fx * 15 * s + 7 * s, hy = bodyY - 4 * s + fy * 10 * s;
  ctx.strokeStyle = '#146b75'; ctx.lineWidth = 5 * s;
  ctx.beginPath(); ctx.moveTo(sx + 7 * s, bodyY - 12 * s); ctx.lineTo(hx, hy); ctx.stroke();
  const glow = ctx.createRadialGradient(hx, hy + 8 * s, 1, hx, hy + 8 * s, 30 * s);
  glow.addColorStop(0, 'rgba(255,220,140,0.95)');
  glow.addColorStop(1, 'rgba(255,180,80,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(hx, hy + 8 * s, 30 * s, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#33415c';
  ctx.fillRect(hx - 5 * s, hy + 1 * s, 10 * s, 14 * s);
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(hx - 3.4 * s, hy + 3.4 * s, 6.8 * s, 9 * s);
}

function drawNpcFigure(ctx, sx, sy, npc, time, s) {
  const bob = Math.abs(Math.sin(time * 5 + npc.phase)) * (npc.moving ? 2.6 : 0.7) * s;
  ctx.fillStyle = 'rgba(15,35,45,0.28)';
  ctx.beginPath(); ctx.ellipse(sx + 2 * s, sy + 13 * s, 12 * s, 4.6 * s, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = npc.colour;
  ctx.beginPath();
  ctx.moveTo(sx - 9 * s, sy + 11 * s);
  ctx.quadraticCurveTo(sx - 10 * s, sy - 12 * s - bob, sx, sy - 15 * s - bob);
  ctx.quadraticCurveTo(sx + 10 * s, sy - 12 * s - bob, sx + 9 * s, sy + 11 * s);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f2c29b';
  ctx.beginPath(); ctx.arc(sx, sy - 21 * s - bob, 7.6 * s, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3a2c22';
  ctx.beginPath(); ctx.arc(sx, sy - 24.5 * s - bob, 7.8 * s, Math.PI, 0); ctx.fill();
  // Name plate + talk marker.
  ctx.font = `700 ${11 * s}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  const w = ctx.measureText(npc.name).width + 12 * s;
  ctx.fillStyle = 'rgba(16,32,44,0.72)';
  ctx.beginPath(); ctx.roundRect(sx - w / 2, sy - 52 * s - bob, w, 16 * s, 8 * s); ctx.fill();
  ctx.fillStyle = '#fff6e5';
  ctx.fillText(npc.name, sx, sy - 40.5 * s - bob);
  ctx.fillStyle = '#ffd166';
  ctx.beginPath(); ctx.arc(sx + w / 2 - 1 * s, sy - 52 * s - bob, 6.4 * s, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#5d3a1e';
  ctx.font = `900 ${10 * s}px system-ui, sans-serif`;
  ctx.fillText('!', sx + w / 2 - 1 * s, sy - 48.4 * s - bob);
}

/** Sailboat with billowing sail, bow lantern and the keeper at the stern. */
function drawSailboat(ctx, sx, sy, angle, time, s, withKeeper, walkPhase) {
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(angle);
  ctx.fillStyle = 'rgba(10,40,60,0.35)';
  ctx.beginPath(); ctx.ellipse(2 * s, 9 * s, 46 * s, 15 * s, 0, 0, Math.PI * 2); ctx.fill();
  // Hull.
  ctx.fillStyle = '#8a5a33';
  ctx.beginPath();
  ctx.moveTo(-42 * s, -13 * s); ctx.quadraticCurveTo(18 * s, -19 * s, 50 * s, 0);
  ctx.quadraticCurveTo(18 * s, 19 * s, -42 * s, 13 * s); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#a9713f';
  ctx.beginPath();
  ctx.moveTo(-36 * s, -9 * s); ctx.quadraticCurveTo(16 * s, -14 * s, 42 * s, 0);
  ctx.quadraticCurveTo(16 * s, 14 * s, -36 * s, 9 * s); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#6b4a2b'; ctx.lineWidth = 2 * s;
  for (const yy of [-6, 0, 6]) { ctx.beginPath(); ctx.moveTo(-34 * s, yy * s); ctx.lineTo(36 * s, yy * 0.4 * s); ctx.stroke(); }
  // Mast + billowing sail with a red sun emblem.
  ctx.strokeStyle = '#5d3a1e'; ctx.lineWidth = 4 * s;
  ctx.beginPath(); ctx.moveTo(4 * s, 0); ctx.lineTo(4 * s, -72 * s); ctx.stroke();
  const billow = 16 + Math.sin(time * 2.2) * 4;
  ctx.fillStyle = '#fff6e5';
  ctx.beginPath();
  ctx.moveTo(6 * s, -70 * s);
  ctx.quadraticCurveTo((6 + billow) * s, -38 * s, 40 * s, -8 * s);
  ctx.lineTo(6 * s, -8 * s); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f3e5c3';
  ctx.beginPath();
  ctx.moveTo(2 * s, -66 * s);
  ctx.quadraticCurveTo((-16 - billow * 0.5) * s, -36 * s, -30 * s, -8 * s);
  ctx.lineTo(2 * s, -8 * s); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e63946';
  ctx.beginPath(); ctx.arc(16 * s, -36 * s, 8.5 * s, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#e9c46a'; ctx.lineWidth = 2.4 * s;
  ctx.beginPath(); ctx.arc(16 * s, -36 * s, 11.5 * s, 0, Math.PI * 2); ctx.stroke();
  // Bow lantern.
  const glow = ctx.createRadialGradient(44 * s, -6 * s, 1, 44 * s, -6 * s, 26 * s);
  glow.addColorStop(0, 'rgba(255,220,140,0.95)'); glow.addColorStop(1, 'rgba(255,180,80,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(44 * s, -6 * s, 26 * s, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(40 * s, -12 * s, 8 * s, 11 * s);
  ctx.restore();
  if (withKeeper) drawKeeper(ctx, sx - Math.cos(angle) * 26 * s, sy - Math.sin(angle) * 26 * s - 4 * s, angle, walkPhase, false, s * 0.92, false);
}

/** Bicycle with spinning wheels and the keeper pedalling. */
function drawBicycle(ctx, sx, sy, angle, time, s, withKeeper, walkPhase, moving) {
  const fx = Math.cos(angle), fy = Math.sin(angle);
  const px = -fy, py = fx;
  const wheel = (cx, cy) => {
    ctx.strokeStyle = '#263238'; ctx.lineWidth = 3.4 * s;
    ctx.beginPath(); ctx.arc(cx, cy, 13 * s, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(38,50,56,0.55)'; ctx.lineWidth = 1.6 * s;
    const spin = moving ? time * 9 : 0.6;
    for (let i = 0; i < 3; i++) {
      const a = spin + (i * Math.PI) / 3;
      ctx.beginPath();
      ctx.moveTo(cx - Math.cos(a) * 12 * s, cy - Math.sin(a) * 12 * s);
      ctx.lineTo(cx + Math.cos(a) * 12 * s, cy + Math.sin(a) * 12 * s);
      ctx.stroke();
    }
  };
  ctx.fillStyle = 'rgba(15,35,45,0.28)';
  ctx.beginPath(); ctx.ellipse(sx, sy + 14 * s, 34 * s, 7 * s, angle, 0, Math.PI * 2); ctx.fill();
  const rear = [sx - fx * 24 * s, sy - fy * 24 * s + 2 * s];
  const front = [sx + fx * 26 * s, sy + fy * 26 * s + 2 * s];
  wheel(rear[0], rear[1]); wheel(front[0], front[1]);
  ctx.strokeStyle = '#c75146'; ctx.lineWidth = 4 * s; ctx.lineCap = 'round';
  const seat = [sx - fx * 8 * s, sy - fy * 8 * s - 16 * s];
  const crank = [sx + fx * 2 * s, sy + fy * 2 * s + 2 * s];
  const bars = [sx + fx * 22 * s, sy + fy * 22 * s - 18 * s];
  ctx.beginPath();
  ctx.moveTo(rear[0], rear[1]); ctx.lineTo(seat[0], seat[1]); ctx.lineTo(bars[0], bars[1]);
  ctx.lineTo(front[0], front[1]); ctx.moveTo(crank[0], crank[1]); ctx.lineTo(seat[0], seat[1]);
  ctx.moveTo(crank[0], crank[1]); ctx.lineTo(bars[0], bars[1]);
  ctx.stroke();
  ctx.strokeStyle = '#263238'; ctx.lineWidth = 3.4 * s;
  ctx.beginPath();
  ctx.moveTo(bars[0] - px * 10 * s, bars[1] - py * 10 * s);
  ctx.lineTo(bars[0] + px * 10 * s, bars[1] + py * 10 * s);
  ctx.stroke();
  ctx.fillStyle = '#6b4a2b';
  ctx.beginPath(); ctx.ellipse(seat[0], seat[1] - 2 * s, 8 * s, 3.6 * s, angle, 0, Math.PI * 2); ctx.fill();
  if (withKeeper) drawKeeper(ctx, sx - fx * 4 * s, sy - fy * 4 * s - 20 * s, angle, walkPhase, moving, s * 0.94, false);
}

/** Horse with galloping legs, flowing mane and the keeper in the saddle. */
function drawHorse(ctx, sx, sy, angle, time, s, withKeeper, walkPhase, moving) {
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(angle);
  ctx.fillStyle = 'rgba(15,35,45,0.3)';
  ctx.beginPath(); ctx.ellipse(0, 16 * s, 40 * s, 9 * s, 0, 0, Math.PI * 2); ctx.fill();
  const gallop = moving ? Math.sin(time * 11) : 0;
  ctx.strokeStyle = '#7a4a2b'; ctx.lineWidth = 6 * s; ctx.lineCap = 'round';
  for (const [lx, phase] of [[-24, 0], [-18, Math.PI], [22, Math.PI * 0.8], [28, Math.PI * 1.8]]) {
    const swing = moving ? Math.sin(time * 11 + phase) * 13 : 0;
    ctx.beginPath();
    ctx.moveTo(lx * s, 6 * s);
    ctx.lineTo((lx + swing) * s, 26 * s - Math.abs(gallop) * 4 * s);
    ctx.stroke();
  }
  // Tail.
  ctx.strokeStyle = '#4a2e18'; ctx.lineWidth = 6.5 * s;
  ctx.beginPath();
  ctx.moveTo(-36 * s, -8 * s);
  ctx.quadraticCurveTo(-52 * s, 2 * s + Math.sin(time * 6) * 4 * s, -48 * s, 20 * s);
  ctx.stroke();
  // Body.
  ctx.fillStyle = '#96613a';
  ctx.beginPath(); ctx.ellipse(0, -4 * s, 38 * s, 17 * s, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#a9713f';
  ctx.beginPath(); ctx.ellipse(-2 * s, -9 * s, 34 * s, 13 * s, 0, 0, Math.PI * 2); ctx.fill();
  // Neck + head.
  ctx.fillStyle = '#96613a';
  ctx.beginPath();
  ctx.moveTo(24 * s, -14 * s); ctx.lineTo(46 * s, -34 * s); ctx.lineTo(58 * s, -26 * s);
  ctx.lineTo(62 * s, -14 * s); ctx.lineTo(44 * s, -6 * s); ctx.lineTo(30 * s, 2 * s);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#4a2e18';
  ctx.beginPath(); ctx.arc(52 * s, -24 * s, 2.4 * s, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(40 * s, -36 * s); ctx.lineTo(44 * s, -46 * s); ctx.lineTo(48 * s, -35 * s);
  ctx.closePath(); ctx.fill();
  // Mane.
  ctx.strokeStyle = '#4a2e18'; ctx.lineWidth = 7 * s;
  ctx.beginPath();
  ctx.moveTo(44 * s, -36 * s);
  ctx.quadraticCurveTo(28 * s, -30 * s + Math.sin(time * 7) * 3 * s, 18 * s, -14 * s);
  ctx.stroke();
  // Saddle blanket + saddle.
  ctx.fillStyle = '#c75146';
  ctx.fillRect(-14 * s, -20 * s, 28 * s, 15 * s);
  ctx.fillStyle = '#e9c46a';
  ctx.fillRect(-14 * s, -8 * s, 28 * s, 3.4 * s);
  ctx.fillStyle = '#6b4a2b';
  ctx.beginPath(); ctx.ellipse(0, -21 * s, 13 * s, 6 * s, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  if (withKeeper) {
    const bobY = moving ? Math.abs(Math.sin(time * 11)) * -4 * s : 0;
    drawKeeper(ctx, sx, sy - 30 * s + bobY, angle, walkPhase, false, s * 0.94, false);
  }
}

export function drawVehicle(ctx, sx, sy, kind, angle, time, s, withKeeper, walkPhase, moving) {
  if (kind === 'boat') drawSailboat(ctx, sx, sy, angle, time, s * 1.28, withKeeper, walkPhase);
  else if (kind === 'bike') drawBicycle(ctx, sx, sy, angle, time, s * 1.14, withKeeper, walkPhase, moving);
  else if (kind === 'horse') drawHorse(ctx, sx, sy, angle, time, s * 1.18, withKeeper, walkPhase, moving);
}

/** Dashed gold route from the keeper to the current task (and waypoint). */
function drawRouteLine(ctx, view, state) {
  const p = state.player;
  const sx = p.x * view.zoom + view.ox, sy = p.y * view.zoom + view.oy;
  const drawTo = (target, colour, width) => {
    if (!target) return;
    const tx = target.x * view.zoom + view.ox, ty = target.y * view.zoom + view.oy;
    const mx = (sx + tx) / 2, my = (sy + ty) / 2 - Math.hypot(tx - sx, ty - sy) * 0.12;
    ctx.strokeStyle = colour;
    ctx.lineWidth = width;
    ctx.setLineDash([13, 10]);
    ctx.lineDashOffset = -state.time * 46;
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo(mx, my, tx, ty); ctx.stroke();
    ctx.setLineDash([]);
    // Pulsing target ring + flag.
    const pulse = 1 + Math.sin(state.time * 4) * 0.16;
    ctx.strokeStyle = colour; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(tx, ty, 20 * pulse, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = colour;
    ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(tx, ty - 38); ctx.lineTo(tx + 22, ty - 30); ctx.lineTo(tx, ty - 22); ctx.closePath(); ctx.fill();
  };
  drawTo(state.taskTarget, 'rgba(255,183,3,0.92)', 4);
  drawTo(state.waypoint, 'rgba(110,231,200,0.9)', 3);
}

function drawRelicSparkle(ctx, sx, sy, time, s) {
  const bob = Math.sin(time * 3 + sx) * 4 * s;
  const glow = ctx.createRadialGradient(sx, sy + bob, 1, sx, sy + bob, 30 * s);
  glow.addColorStop(0, 'rgba(160,240,255,0.9)');
  glow.addColorStop(1, 'rgba(110,200,255,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(sx, sy + bob, 30 * s, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#b8f1ff';
  ctx.save();
  ctx.translate(sx, sy + bob);
  ctx.rotate(time * 1.6);
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const r = (i % 2 ? 5.5 : 13) * s;
    if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

/** Main world draw: sea → islands → roads → sorted entities → weather. */
export function drawWorld(ctx, state, width, height) {
  const view = makeView(state, width, height);
  const pal = seaPalette(state.hours);
  const zoom = view.zoom;
  drawSea(ctx, view, state, pal);
  for (const island of ISLANDS) drawIsland(ctx, view, island, pal);
  drawRoadsAndRoutes(ctx, view, state);
  const decor = state.decor;
  const sx = (x) => x * zoom + view.ox;
  const sy = (y) => y * zoom + view.oy;
  // Ground detail first.
  for (const g of decor.grass) {
    if (!inView(view, g.x, g.y, 24)) continue;
    ctx.strokeStyle = 'rgba(30,90,40,0.5)'; ctx.lineWidth = 1.8 * zoom;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(sx(g.x) + i * 4 * zoom, sy(g.y));
      ctx.lineTo(sx(g.x) + i * 6 * zoom, sy(g.y) - 9 * g.s * zoom);
      ctx.stroke();
    }
  }
  for (const f of decor.flowers) {
    if (!inView(view, f.x, f.y, 20)) continue;
    ctx.fillStyle = ['#ffd166', '#f9a8d4', '#fff6e5', '#f78c6b'][Math.floor(f.tone * 4) % 4];
    ctx.beginPath(); ctx.arc(sx(f.x), sy(f.y), 3 * zoom, 0, Math.PI * 2); ctx.fill();
  }
  for (const reef of decor.reefs) {
    if (!inView(view, reef.x, reef.y, 40)) continue;
    ctx.fillStyle = reef.tone > 0.6 ? 'rgba(249,168,212,0.8)' : 'rgba(90,110,120,0.85)';
    ctx.beginPath();
    ctx.ellipse(sx(reef.x), sy(reef.y) + Math.sin(state.time * 1.7 + reef.x) * 1.6 * zoom, 15 * reef.s * zoom, 8 * reef.s * zoom, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Y-sorted entities so trees, houses and people overlap naturally.
  const entities = [];
  for (const t of decor.trees) if (inView(view, t.x, t.y)) entities.push({ y: t.y, draw: () => drawTree(ctx, sx(t.x), sy(t.y), t.s * zoom * 0.8, t.tone, zoom) });
  for (const t of decor.mangroves) if (inView(view, t.x, t.y)) entities.push({ y: t.y, draw: () => drawTree(ctx, sx(t.x), sy(t.y), t.s * 0.8 * zoom, 0.15, zoom) });
  for (const p of decor.palms) if (inView(view, p.x, p.y)) entities.push({ y: p.y, draw: () => drawPalm(ctx, sx(p.x), sy(p.y), p.s * zoom, p.tone > 0.5 ? 1 : -1) });
  for (const h of decor.houses) if (inView(view, h.x, h.y)) entities.push({ y: h.y, draw: () => drawHouse(ctx, sx(h.x), sy(h.y), h.s * zoom, h.hue, isNight(state.hours)) });
  for (const st of decor.stalls) if (inView(view, st.x, st.y)) entities.push({ y: st.y, draw: () => drawStall(ctx, sx(st.x), sy(st.y), zoom, st.hue) });
  for (const r of decor.rocks) if (inView(view, r.x, r.y, 40)) entities.push({
    y: r.y,
    draw: () => {
      ctx.fillStyle = '#7d8590';
      ctx.beginPath(); ctx.ellipse(sx(r.x), sy(r.y), 13 * r.s * zoom, 9 * r.s * zoom, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#9aa5b1';
      ctx.beginPath(); ctx.ellipse(sx(r.x) - 3 * zoom, sy(r.y) - 4 * zoom, 8 * r.s * zoom, 5 * r.s * zoom, 0, 0, Math.PI * 2); ctx.fill();
    },
  });
  for (const lm of LANDMARKS) {
    if (['village', 'market'].includes(lm.kind) || !inView(view, lm.x, lm.y, 220)) continue;
    entities.push({ y: lm.y + 30, draw: () => drawLandmarkWonder(ctx, sx(lm.x), sy(lm.y), lm, state.time, zoom) });
  }
  for (const beacon of BEACONS) {
    if (!inView(view, beacon.x, beacon.y, 420)) continue;
    entities.push({
      y: beacon.y + 6,
      draw: () => {
        drawBeaconTower(ctx, sx(beacon.x), sy(beacon.y), beacon, state.beaconsLit.has(beacon.id), state.time, zoom);
        if (state.channelBeacon === beacon.id && state.channel > 0) {
          ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.arc(sx(beacon.x), sy(beacon.y) - 108 * zoom, 30 * zoom, -Math.PI / 2, -Math.PI / 2 + state.channel * Math.PI * 2);
          ctx.stroke();
        }
      },
    });
  }
  for (const relic of state.relics) {
    if (relic.got || !inView(view, relic.x, relic.y, 60)) continue;
    entities.push({ y: relic.y, draw: () => drawRelicSparkle(ctx, sx(relic.x), sy(relic.y), state.time, zoom) });
  }
  for (const npc of state.npcs) {
    if (!inView(view, npc.x, npc.y, 80)) continue;
    entities.push({ y: npc.y, draw: () => drawNpcFigure(ctx, sx(npc.x), sy(npc.y), npc, state.time, zoom) });
  }
  for (const vehicle of state.vehicles) {
    if (vehicle === state.player.riding || !inView(view, vehicle.x, vehicle.y, 120)) continue;
    entities.push({ y: vehicle.y, draw: () => drawVehicle(ctx, sx(vehicle.x), sy(vehicle.y), vehicle.kind, vehicle.angle, state.time, zoom, false, 0, false) });
  }
  const p = state.player;
  entities.push({
    y: p.y + 4,
    draw: () => {
      if (p.riding) drawVehicle(ctx, sx(p.x), sy(p.y), p.riding.kind, p.angle, state.time, zoom, true, p.walkPhase, p.moving);
      else drawKeeper(ctx, sx(p.x), sy(p.y), p.angle, p.walkPhase, p.moving, zoom * 1.28, p.swimming);
    },
  });
  entities.sort((a, b) => a.y - b.y);
  for (const e of entities) e.draw();
  drawRouteLine(ctx, view, state);
  drawParticles(ctx, view, state);
  drawWeatherOverlay(ctx, view, state, pal);
  drawNightAndLantern(ctx, view, state);
  return view;
}

function drawParticles(ctx, view, state) {
  for (const particle of state.particles) {
    const sx = particle.x * view.zoom + view.ox;
    const sy = particle.y * view.zoom + view.oy;
    const alpha = clamp(particle.life / particle.maxLife, 0, 1);
    ctx.globalAlpha = alpha * 0.85;
    ctx.fillStyle = particle.colour;
    ctx.beginPath();
    ctx.arc(sx, sy, particle.size * view.zoom * (particle.grow ? 1.6 - alpha * 0.6 : 1), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawWeatherOverlay(ctx, view, state, pal) {
  const weather = state.weather.id;
  if (weather === 'hujan' || weather === 'badai') {
    ctx.strokeStyle = 'rgba(190,225,255,0.55)';
    ctx.lineWidth = 1.6;
    const drops = weather === 'badai' ? 240 : 150;
    ctx.beginPath();
    for (let i = 0; i < drops; i++) {
      const x = ((i * 137 + state.time * 620) % (view.width + 120)) - 60;
      const y = ((i * 251 + state.time * 980) % (view.height + 60)) - 30;
      ctx.moveTo(x, y);
      ctx.lineTo(x - 7, y + 19);
    }
    ctx.stroke();
    ctx.fillStyle = 'rgba(30,45,70,0.20)';
    ctx.fillRect(0, 0, view.width, view.height);
  }
  if (weather === 'angin' || weather === 'badai') {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 14; i++) {
      const x = ((i * 211 + state.time * 540) % (view.width + 220)) - 110;
      const y = (i * 97) % view.height;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + 42, y - 9, x + 88, y);
      ctx.stroke();
    }
  }
  if (state.lightning > 0) {
    ctx.fillStyle = `rgba(240,245,255,${state.lightning * 0.5})`;
    ctx.fillRect(0, 0, view.width, view.height);
  }
  // Fireflies drift out at night over the grass.
  if (isNight(state.hours)) {
    for (let i = 0; i < 42; i++) {
      const gx = view.left + ((i * 389) % Math.max(1, view.right - view.left));
      const gy = view.top + ((i * 613) % Math.max(1, view.bottom - view.top));
      const blink = 0.35 + 0.65 * Math.abs(Math.sin(state.time * 1.8 + i * 1.7));
      ctx.fillStyle = `rgba(220,255,150,${blink * 0.85})`;
      ctx.beginPath();
      ctx.arc(gx * view.zoom + view.ox + Math.sin(state.time + i) * 12, gy * view.zoom + view.oy, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/** Night darkens the world; the keeper's lantern (and lit beacons) cut holes. */
function drawNightAndLantern(ctx, view, state) {
  const sun = sunHeight(state.hours);
  const dayFactor = clamp(Math.sin(((state.hours - 5.8) / 13.4) * Math.PI), 0, 1);
  const darkness = 0.74 * (1 - Math.sqrt(dayFactor));
  void sun;
  if (darkness <= 0.02) return;
  const p = state.player;
  const lanternR = (state.upgrades.has('big-lantern') ? 340 : 215) * view.zoom;
  const px = p.x * view.zoom + view.ox, py = p.y * view.zoom + view.oy;
  // One radial gradient: clear inside the lantern circle, dark beyond it.
  const shade = ctx.createRadialGradient(px, py, lanternR * 0.18, px, py, lanternR * 1.3);
  shade.addColorStop(0, 'rgba(8,14,38,0)');
  shade.addColorStop(0.5, `rgba(8,14,38,${darkness * 0.66})`);
  shade.addColorStop(1, `rgba(8,14,38,${darkness})`);
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, view.width, view.height);
  // Warm lantern tint + lit-beacon glows painted back over the dark.
  const warm = ctx.createRadialGradient(px, py, 4, px, py, lanternR);
  warm.addColorStop(0, 'rgba(255,205,110,0.20)');
  warm.addColorStop(1, 'rgba(255,180,80,0)');
  ctx.fillStyle = warm;
  ctx.beginPath(); ctx.arc(px, py, lanternR, 0, Math.PI * 2); ctx.fill();
  for (const beacon of BEACONS) {
    if (!state.beaconsLit.has(beacon.id)) continue;
    const bx = beacon.x * view.zoom + view.ox, by = beacon.y * view.zoom + view.oy - 100 * view.zoom;
    if (bx < -320 || bx > view.width + 320 || by < -320 || by > view.height + 320) continue;
    const bg = ctx.createRadialGradient(bx, by, 4, bx, by, 260 * view.zoom);
    bg.addColorStop(0, 'rgba(255,220,150,0.34)');
    bg.addColorStop(1, 'rgba(255,190,90,0)');
    ctx.fillStyle = bg;
    ctx.beginPath(); ctx.arc(bx, by, 260 * view.zoom, 0, Math.PI * 2); ctx.fill();
  }
}
