// LANTERN TIDES — HUD, minimap, parchment world map, title screen,
// upgrade stall, dialogue and feat toasts. Dense on purpose: the whole
// game state (task, route, score formula, weather, clock) is always visible.
import {
  BEACONS, DIFFICULTIES, FEATS, ISLANDS, LANDMARKS, ROADS, SCORE_FORMULA,
  SEA_ROUTES, TASKS, UPGRADES, WORLD,
} from './archipelago-data.js';
import { clamp, islandOutline } from './world-gen.js';
import { isNight } from './render-world.js';

const INK = '#10202e';
const PAPER = 'rgba(16,34,48,0.86)';
const GOLD = '#ffd166';
const CREAM = '#fff6e5';

export function panel(ctx, x, y, w, h, r = 12, fill = PAPER) {
  ctx.fillStyle = fill;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.55)';
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.stroke();
}

function text(ctx, str, x, y, size, colour = CREAM, weight = 700, align = 'left') {
  ctx.font = `${weight} ${size}px system-ui, "Segoe UI", sans-serif`;
  ctx.fillStyle = colour;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(str, x, y);
}

function wrapText(ctx, str, x, y, maxWidth, size, colour, weight = 600, lineHeight = null) {
  ctx.font = `${weight} ${size}px system-ui, "Segoe UI", sans-serif`;
  const words = str.split(' ');
  let line = '', yy = y;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      text(ctx, line, x, yy, size, colour, weight);
      line = word; yy += lineHeight || size * 1.32;
    } else line = trial;
  }
  if (line) text(ctx, line, x, yy, size, colour, weight);
  return yy;
}

export const formatClock = (hours) => {
  const h = Math.floor(hours) % 24;
  const m = Math.floor((hours % 1) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
};

const OUTLINES = new Map(ISLANDS.map((i) => [i.id, islandOutline(i, 56)]));

/** Shared archipelago drawing for minimap and the big parchment map. */
function drawArchipelago(ctx, state, x, y, w, h, detailed) {
  // Letterbox: keep the archipelago's true shape inside any rect.
  const scale = Math.min(w / WORLD.width, h / WORLD.height);
  const ox = x + (w - WORLD.width * scale) / 2;
  const oy = y + (h - WORLD.height * scale) / 2;
  const sx = (wx) => ox + wx * scale;
  const sy = (wy) => oy + wy * scale;
  const sea = ctx.createLinearGradient(x, y, x, y + h);
  sea.addColorStop(0, detailed ? '#1d6f8e' : '#175d7d');
  sea.addColorStop(1, detailed ? '#124a6e' : '#0f4266');
  ctx.fillStyle = sea;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.fill();
  // Sea routes + roads under the land labels.
  ctx.strokeStyle = 'rgba(255,209,102,0.65)';
  ctx.lineWidth = detailed ? 2 : 1.2;
  ctx.setLineDash([5, 5]);
  for (const route of SEA_ROUTES) {
    ctx.beginPath();
    route.forEach(([wx, wy], i) => (i ? ctx.lineTo(sx(wx), sy(wy)) : ctx.moveTo(sx(wx), sy(wy))));
    ctx.stroke();
  }
  ctx.setLineDash([]);
  for (const island of ISLANDS) {
    const pts = OUTLINES.get(island.id);
    for (const [scale, colour] of [[1.1, 'rgba(120,220,205,0.5)'], [1.0, island.sand], [0.9, island.grass]]) {
      ctx.beginPath();
      pts.forEach(([wx, wy], i) => {
        const px = island.cx + (wx - island.cx) * scale;
        const py = island.cy + (wy - island.cy) * scale;
        if (i === 0) ctx.moveTo(sx(px), sy(py)); else ctx.lineTo(sx(px), sy(py));
      });
      ctx.closePath();
      ctx.fillStyle = colour;
      ctx.fill();
    }
    if (detailed) text(ctx, island.name, sx(island.cx), sy(island.cy) + 4, 13, '#17301f', 800, 'center');
  }
  if (detailed) {
    ctx.strokeStyle = 'rgba(146,110,66,0.9)';
    ctx.lineWidth = 2.4;
    for (const road of ROADS) {
      ctx.beginPath();
      road.forEach(([wx, wy], i) => (i ? ctx.lineTo(sx(wx), sy(wy)) : ctx.moveTo(sx(wx), sy(wy))));
      ctx.stroke();
    }
    LANDMARKS.forEach((lm, i) => {
      ctx.fillStyle = '#fff6e5';
      ctx.beginPath(); ctx.arc(sx(lm.x), sy(lm.y), 2.8, 0, Math.PI * 2); ctx.fill();
      const dy = i % 2 ? 13 : -6;
      ctx.font = '600 9.5px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(10,30,45,0.75)';
      ctx.fillText(lm.name, sx(lm.x) + 6.5, sy(lm.y) + dy + 0.8);
      ctx.fillStyle = 'rgba(255,246,229,0.95)';
      ctx.fillText(lm.name, sx(lm.x) + 6, sy(lm.y) + dy);
    });
  }
  // Beacons: gold when lit, hollow grey when dark.
  for (const beacon of BEACONS) {
    const lit = state.beaconsLit.has(beacon.id);
    ctx.beginPath(); ctx.arc(sx(beacon.x), sy(beacon.y), detailed ? 7 : 4.4, 0, Math.PI * 2);
    ctx.fillStyle = lit ? GOLD : 'rgba(30,40,55,0.85)';
    ctx.fill();
    ctx.strokeStyle = lit ? '#fff3d6' : 'rgba(255,255,255,0.6)';
    ctx.lineWidth = 1.6; ctx.stroke();
    if (lit) text(ctx, '✦', sx(beacon.x), sy(beacon.y) + (detailed ? 4.5 : 3.4), detailed ? 11 : 8, '#7a4a00', 900, 'center');
  }
  // Relics show with the chart satchel upgrade (or on the big map once near).
  if (state.upgrades.has('chart-satchel')) {
    for (const relic of state.relics) {
      if (relic.got) continue;
      text(ctx, '◆', sx(relic.x), sy(relic.y) + 3, detailed ? 10 : 7, '#8fe8ff', 900, 'center');
    }
  }
  // Route to the task target.
  const p = state.player;
  if (state.taskTarget) {
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = detailed ? 3 : 2;
    ctx.setLineDash([7, 6]);
    ctx.lineDashOffset = -state.time * 30;
    ctx.beginPath();
    ctx.moveTo(sx(p.x), sy(p.y));
    ctx.quadraticCurveTo(
      (sx(p.x) + sx(state.taskTarget.x)) / 2,
      (sy(p.y) + sy(state.taskTarget.y)) / 2 - h * 0.07,
      sx(state.taskTarget.x), sy(state.taskTarget.y));
    ctx.stroke();
    ctx.setLineDash([]);
    text(ctx, '★', sx(state.taskTarget.x), sy(state.taskTarget.y) + (detailed ? 7 : 5), detailed ? 20 : 14, GOLD, 900, 'center');
  }
  if (state.waypoint) text(ctx, '⚑', sx(state.waypoint.x), sy(state.waypoint.y) + 5, detailed ? 16 : 11, '#6ee7c8', 900, 'center');
  // Player arrow.
  ctx.save();
  ctx.translate(sx(p.x), sy(p.y));
  ctx.rotate(p.angle);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
  ctx.beginPath();
  const r = detailed ? 10 : 7;
  ctx.moveTo(r, 0); ctx.lineTo(-r * 0.75, -r * 0.62); ctx.lineTo(-r * 0.35, 0); ctx.lineTo(-r * 0.75, r * 0.62);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  return { sx, sy };
}

function drawMinimap(ctx, state, width) {
  const w = 224, h = 154, x = width - w - 12, y = 56;
  panel(ctx, x - 6, y - 6, w + 12, h + 30, 14);
  drawArchipelago(ctx, state, x, y, w, h, false);
  text(ctx, 'PETA  ·  M = peta besar  ·  klik = rute', x + 2, y + h + 19, 11.5, 'rgba(255,246,229,0.85)', 700);
  // Compass rose.
  ctx.fillStyle = GOLD;
  ctx.beginPath(); ctx.arc(x + w - 14, y + 14, 11, 0, Math.PI * 2); ctx.fill();
  text(ctx, 'U', x + w - 14, y + 18.5, 12, INK, 900, 'center');
}

function drawTopBar(ctx, state, width) {
  panel(ctx, 0, -14, width, 58, 14, 'rgba(13,28,42,0.92)');
  text(ctx, 'LANTERN TIDES', 16, 27, 24, GOLD, 900);
  text(ctx, 'sembilan pulau · sembilan mercu', 17, 41, 11, 'rgba(255,246,229,0.8)', 600);
  const cx = width / 2;
  const phase = isNight(state.hours) ? '☾ Malam' : state.hours < 8 ? '✦ Pagi' : state.hours > 16.5 ? '✦ Senja' : '✦ Siang';
  text(ctx, `${formatClock(state.hours)}  ${phase}   ${state.weather.icon} ${state.weather.name}`, cx, 24, 16.5, CREAM, 800, 'center');
  text(ctx, `${state.difficulty.name}${state.freeRoam ? ' · FREE-ROAM' : ''} · hari ke-${state.day}`, cx, 41, 11.5, 'rgba(255,246,229,0.82)', 700, 'center');
  // Right: shells, beacons, score.
  const lit = state.beaconsLit.size;
  text(ctx, `🐚 ${state.shells}`, width - 452, 28, 17, CREAM, 800, 'right');
  for (let i = 0; i < 9; i++) {
    ctx.beginPath(); ctx.arc(width - 428 + i * 16, 20, 6.2, 0, Math.PI * 2);
    ctx.fillStyle = i < lit ? GOLD : 'rgba(255,255,255,0.18)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,209,102,0.7)'; ctx.lineWidth = 1.2; ctx.stroke();
  }
  text(ctx, `MERCU ${lit}/9`, width - 364, 41, 11, 'rgba(255,246,229,0.85)', 800, 'center');
  text(ctx, `SKOR ${state.score.toLocaleString('id-ID')}`, width - 16, 28, 19, GOLD, 900, 'right');
  text(ctx, 'mercu×1000 + tugas×350 + relik×150 + feat×100', width - 16, 42, 9.5, 'rgba(255,246,229,0.62)', 600, 'right');
  void SCORE_FORMULA;
}

function drawTaskCard(ctx, state) {
  const x = 12, y = 56, w = 308;
  panel(ctx, x, y, w, 132, 14);
  const task = state.currentTask;
  if (task) {
    text(ctx, `★ TUGAS PETA ${Math.min(state.taskIndex + 1, TASKS.length)}/${TASKS.length}`, x + 14, y + 24, 12.5, GOLD, 900);
    const endY = wrapText(ctx, task.title, x + 14, y + 47, w - 28, 17, CREAM, 800, 21);
    wrapText(ctx, task.hint, x + 14, endY + 19, w - 28, 12.5, 'rgba(255,246,229,0.82)', 600, 16);
    if (state.taskTarget) {
      const d = Math.round(Math.hypot(state.taskTarget.x - state.player.x, state.taskTarget.y - state.player.y) / 10);
      const bearing = Math.atan2(state.taskTarget.y - state.player.y, state.taskTarget.x - state.player.x);
      const dirs = ['timur', 'tenggara', 'selatan', 'barat daya', 'barat', 'barat laut', 'utara', 'timur laut'];
      const dir = dirs[Math.round(((bearing + Math.PI * 2) % (Math.PI * 2)) / (Math.PI / 4)) % 8];
      text(ctx, `➤ ${d} m ke ${dir} · hadiah 🐚${task.reward}`, x + 14, y + 118, 13, '#6ee7c8', 800);
    }
  } else {
    text(ctx, '★ SEMUA TUGAS SELESAI — FREE-ROAM', x + 14, y + 26, 13.5, GOLD, 900);
    wrapText(ctx, state.freeTask ? state.freeTask.title : 'Jelajahi kepulauan: relik, mercu, warga.',
      x + 14, y + 52, w - 28, 15.5, CREAM, 700, 20);
    text(ctx, `Mercu ${state.beaconsLit.size}/9 · relik ${state.relicsGot}/18 · feat ${state.featsGot}/20`,
      x + 14, y + 112, 13, '#6ee7c8', 800);
  }
}

function drawStatusCluster(ctx, state, height) {
  const x = 12, y = height - 92;
  panel(ctx, x, y, 308, 80, 14);
  text(ctx, `📍 ${state.locationName}`, x + 14, y + 23, 14.5, CREAM, 800);
  text(ctx, state.player.riding
    ? `${state.player.riding.kind === 'boat' ? '⛵' : state.player.riding.kind === 'horse' ? '♞' : '◎'} ${state.vehicleName} · ${state.speedKmh} km/j`
    : state.player.swimming ? `≋ Berenang · ${state.speedKmh} km/j` : `➤ Jalan kaki · ${state.speedKmh} km/j`,
  x + 14, y + 43, 13, 'rgba(255,246,229,0.9)', 700);
  // Stamina bar.
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath(); ctx.roundRect(x + 14, y + 54, 190, 11, 6); ctx.fill();
  const frac = clamp(state.player.stamina / 100, 0, 1);
  ctx.fillStyle = frac > 0.3 ? '#6ee7c8' : '#ef476f';
  ctx.beginPath(); ctx.roundRect(x + 14, y + 54, 190 * frac, 11, 6); ctx.fill();
  text(ctx, 'STAMINA', x + 212, y + 64, 10.5, 'rgba(255,246,229,0.8)', 800);
  text(ctx, `relik ${state.relicsGot}/18 · feat ${state.featsGot}/20 · tugas ${state.tasksDone}/12`,
    x + 14, y + 77, 11.5, 'rgba(255,246,229,0.78)', 700);
}

function drawControlsStrip(ctx, state, width, height) {
  const label = 'WASD/panah gerak · Shift lari · E naik/bicara/nyalakan (tahan) · M peta · U upgrade · klik rute · roda zoom · H bantuan · N suara';
  ctx.font = '600 11.5px system-ui, sans-serif';
  const w = ctx.measureText(label).width + 26;
  panel(ctx, (width - w) / 2, height - 34, w, 24, 12, 'rgba(13,28,42,0.78)');
  text(ctx, label, width / 2, height - 18, 11.5, 'rgba(255,246,229,0.92)', 600, 'center');
}

function drawPromptAndToasts(ctx, state, width, height) {
  if (state.prompt) {
    ctx.font = '800 15px system-ui, sans-serif';
    const w = ctx.measureText(state.prompt).width + 34;
    panel(ctx, (width - w) / 2, height - 96, w, 34, 17, 'rgba(90,58,10,0.92)');
    text(ctx, state.prompt, width / 2, height - 74, 15, '#ffe9b8', 800, 'center');
  }
  if (state.channel > 0 && state.channelBeacon) {
    const w = 300;
    panel(ctx, (width - w) / 2, height - 140, w, 30, 15);
    ctx.fillStyle = GOLD;
    ctx.beginPath(); ctx.roundRect((width - w) / 2 + 8, height - 131, (w - 16) * state.channel, 12, 6); ctx.fill();
    text(ctx, 'Menyalakan mercu…', width / 2, height - 144, 12.5, CREAM, 800, 'center');
  }
  let ty = 56;
  for (const toast of state.toasts) {
    const alpha = clamp(Math.min(toast.t * 3, (4.2 - toast.t) * 1.4), 0, 1);
    ctx.save();
    ctx.globalAlpha = alpha;
    const w = 392;
    panel(ctx, (width - w) / 2, ty, w, 52, 14, 'rgba(74,44,8,0.94)');
    text(ctx, toast.title, width / 2, ty + 23, 15.5, GOLD, 900, 'center');
    text(ctx, toast.desc, width / 2, ty + 42, 12.5, CREAM, 600, 'center');
    ctx.restore();
    ty += 60;
  }
  if (state.banner) {
    ctx.save();
    ctx.globalAlpha = clamp(Math.min(state.banner.t * 2.4, (3.6 - state.banner.t)), 0, 1);
    text(ctx, state.banner.title, width / 2, 118, 34, '#fff3d6', 900, 'center');
    text(ctx, state.banner.desc, width / 2, 144, 16, GOLD, 800, 'center');
    ctx.restore();
  }
}

function drawDialogue(ctx, state, width, height) {
  const d = state.dialogue;
  if (!d) return;
  const w = Math.min(760, width - 40), x = (width - w) / 2, y = height - 168;
  panel(ctx, x, y, w, 96, 16, 'rgba(18,30,44,0.95)');
  ctx.fillStyle = d.colour;
  ctx.beginPath(); ctx.arc(x + 44, y + 44, 27, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f2c29b';
  ctx.beginPath(); ctx.arc(x + 44, y + 38, 15, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3a2c22';
  ctx.beginPath(); ctx.arc(x + 44, y + 31, 15.5, Math.PI, 0); ctx.fill();
  text(ctx, `${d.name} — ${d.role}`, x + 86, y + 32, 16.5, GOLD, 900);
  wrapText(ctx, `“${d.lines[d.idx % d.lines.length]}”`, x + 86, y + 58, w - 118, 15, CREAM, 600, 20);
  text(ctx, 'E / klik = lanjut · Esc = tutup', x + w - 16, y + 84, 11, 'rgba(255,246,229,0.7)', 700, 'right');
}

export function drawHud(ctx, state, width, height) {
  drawTopBar(ctx, state, width);
  drawTaskCard(ctx, state);
  drawMinimap(ctx, state, width);
  drawStatusCluster(ctx, state, height);
  drawControlsStrip(ctx, state, width, height);
  drawPromptAndToasts(ctx, state, width, height);
  drawDialogue(ctx, state, width, height);
  if (state.paused) {
    ctx.fillStyle = 'rgba(8,16,28,0.55)';
    ctx.fillRect(0, 0, width, height);
    text(ctx, '⏸ JEDA', width / 2, height / 2 - 8, 42, CREAM, 900, 'center');
    text(ctx, 'P / Esc untuk lanjut', width / 2, height / 2 + 26, 16, GOLD, 700, 'center');
  }
  if (state.helpOpen) drawHelp(ctx, width, height);
}

function drawHelp(ctx, width, height) {
  const w = 620, h = 348, x = (width - w) / 2, y = (height - h) / 2;
  panel(ctx, x, y, w, h, 18, 'rgba(14,28,42,0.97)');
  text(ctx, 'CARA BERMAIN — LANTERN TIDES', x + 28, y + 42, 21, GOLD, 900);
  const lines = [
    'Tujuan: nyalakan 9 mercu, selesaikan 12 tugas peta, temukan 18 relik, raih 20 feat.',
    'WASD / panah — bergerak ke segala arah (dunia terbuka, tanpa rel).',
    'Shift — lari / kayuh / pacu lebih cepat (stamina).  E — naik-turun kendaraan,',
    'bicara dengan warga, tahan di mercu untuk menyalakannya.',
    '⛵ Perahu layar di dermaga (air) · 🚲 sepeda & 🐴 kuda di darat.',
    'Ikuti rute emas ke tugas, pelampung emas di jalur laut, jalan tanah di darat:',
    'keduanya memberi bonus kecepatan. Klik dunia/minimap = rute sendiri.',
    'M peta besar · U upgrade Putri (bayar kerang 🐚) · roda mouse zoom · N suara.',
    'Siang-malam & cuaca berubah: angin mempercepat layar, badai menguji pelaut.',
    'Setelah 12 tugas: free-roam + antar-paket tanpa akhir. Skor di bilah atas.',
  ];
  lines.forEach((line, i) => text(ctx, line, x + 28, y + 80 + i * 25, 14.5, CREAM, 600));
  text(ctx, 'H / Esc = tutup', x + w - 28, y + h - 20, 12, 'rgba(255,246,229,0.75)', 700, 'right');
}

/** Full parchment map (M): every island, landmark, route and the task list. */
export function drawBigMap(ctx, state, width, height) {
  ctx.fillStyle = 'rgba(6,14,24,0.72)';
  ctx.fillRect(0, 0, width, height);
  const mx = 26, my = 22, mw = width - 52, mh = height - 44;
  panel(ctx, mx, my, mw, mh, 20, 'rgba(238,222,182,0.98)');
  text(ctx, '✦ PETA KEPULAUAN SEMBILAN LENTERA', mx + 24, my + 36, 23, '#4a3418', 900);
  text(ctx, `Mercu menyala ${state.beaconsLit.size}/9 · tugas ${state.tasksDone}/12 · relik ${state.relicsGot}/18 · feat ${state.featsGot}/20 · 🐚 ${state.shells} · skor ${state.score.toLocaleString('id-ID')}`,
    mx + 24, my + 60, 14, '#6b4f26', 800);
  text(ctx, 'M / Esc = tutup · klik peta = tandai rute', mx + mw - 24, my + 36, 13, '#6b4f26', 700, 'right');
  const mapH = mh - 92;
  const mapW = Math.max(420, Math.min(mw - 660, mapH * (WORLD.width / WORLD.height) + 16));
  const { sx, sy } = drawArchipelago(ctx, state, mx + 20, my + 74, mapW, mapH, true);
  state.bigMapRect = { x: mx + 20, y: my + 74, w: mapW, h: mapH };
  // Two side columns: task chain, then legend + famous places.
  const px = mx + 40 + mapW;
  text(ctx, 'RANTAI TUGAS PETA', px, my + 92, 14.5, '#4a3418', 900);
  TASKS.forEach((task, i) => {
    const done = i < state.taskIndex;
    const current = i === state.taskIndex;
    text(ctx, `${done ? '✓' : current ? '★' : '·'} ${i + 1}. ${task.title}`,
      px, my + 113 + i * 16.5, 11.5, done ? '#7a8a6a' : current ? '#9a5a00' : '#5d4a2a', current ? 900 : 600);
  });
  const ly = my + 113 + TASKS.length * 16.5 + 14;
  text(ctx, 'LEGENDA', px, ly, 14.5, '#4a3418', 900);
  const legend = [
    ['✦', '#b97e00', 'Mercu menyala'], ['○', '#5d6b7f', 'Mercu padam'],
    ['★', '#b97e00', 'Tujuan + rute emas'], ['⚑', '#1a8a6a', 'Rute tandamu'],
    ['- -', '#b97e00', 'Jalur laut (pelampung)'], ['—', '#926e42', 'Jalan tanah'],
    ['◆', '#1a7a9a', 'Relik (dengan Tas Peta)'], ['➤', '#4a3418', 'Posisimu'],
  ];
  legend.forEach(([icon, colour, label], i) => {
    const colX = px + (i % 2) * 158;
    const rowY = ly + 22 + Math.floor(i / 2) * 17;
    text(ctx, icon, colX + 2, rowY, 12.5, colour, 900);
    text(ctx, label, colX + 30, rowY, 11, '#5d4a2a', 600);
  });
  // Famous places column: all 18 landmarks with their one-line story.
  const qx = px + 336;
  if (qx + 250 < mx + mw) {
    text(ctx, '18 TEMPAT TERKENAL', qx, my + 92, 14.5, '#4a3418', 900);
    LANDMARKS.forEach((lm, i) => {
      text(ctx, `• ${lm.name}`, qx, my + 113 + i * 16.5, 11.5, '#5d4a2a', 700);
    });
    text(ctx, `Feat ${state.featsGot}/20 · upgrade ${state.upgrades.size}/6`,
      qx, my + 113 + LANDMARKS.length * 16.5 + 8, 12, '#9a5a00', 900);
  }
  void sx; void sy;
}

/** Upgrade stall modal (U): 6 upgrades, bought with shells, keys 1-6. */
export function drawUpgradePanel(ctx, state, width, height) {
  ctx.fillStyle = 'rgba(6,14,24,0.6)';
  ctx.fillRect(0, 0, width, height);
  const w = 660, h = 372, x = (width - w) / 2, y = (height - h) / 2;
  panel(ctx, x, y, w, h, 18, 'rgba(20,32,46,0.98)');
  text(ctx, '🛍 LAPAK PUTRI — UPGRADE PENJAGA', x + 28, y + 42, 21, GOLD, 900);
  text(ctx, `Kerangmu 🐚 ${state.shells} · tekan 1-6 untuk beli · U/Esc tutup`, x + 28, y + 66, 13.5, 'rgba(255,246,229,0.85)', 700);
  UPGRADES.forEach((upgrade, i) => {
    const owned = state.upgrades.has(upgrade.id);
    const afford = state.shells >= upgrade.cost;
    const ry = y + 88 + i * 44;
    panel(ctx, x + 22, ry, w - 44, 38, 10, owned ? 'rgba(46,110,80,0.85)' : 'rgba(255,255,255,0.07)');
    text(ctx, `${i + 1}`, x + 42, ry + 26, 17, GOLD, 900, 'center');
    text(ctx, upgrade.name, x + 66, ry + 25, 16, CREAM, 800);
    text(ctx, upgrade.desc, x + 250, ry + 25, 13.5, 'rgba(255,246,229,0.85)', 600);
    text(ctx, owned ? '✓ MILIKMU' : `🐚 ${upgrade.cost}`, x + w - 42, ry + 25, 15,
      owned ? '#6ee7c8' : afford ? GOLD : '#ef8fa8', 900, 'right');
  });
}

/** Title screen layout shared by drawing + click handling. */
export function titleLayout(width, height) {
  const cardW = Math.min(300, (width - 160) / 3);
  const totalW = cardW * 3 + 36;
  const startX = (width - totalW) / 2;
  const cardY = height - 196;
  return {
    cards: DIFFICULTIES.map((d, i) => ({ x: startX + i * (cardW + 18), y: cardY, w: cardW, h: 92, difficulty: d })),
    freeRoam: { x: width / 2 - 190, y: cardY + 108, w: 380, h: 40 },
    start: { x: width / 2 - 170, y: cardY + 158, w: 340, h: 48 },
  };
}

export function drawTitleScreen(ctx, state, width, height) {
  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, 'rgba(8,20,38,0.42)');
  grad.addColorStop(0.55, 'rgba(8,20,38,0.18)');
  grad.addColorStop(1, 'rgba(8,20,38,0.78)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);
  text(ctx, '✦  L A N T E R N   T I D E S  ✦', width / 2, 74, 52, '#fff3d6', 900, 'center');
  text(ctx, 'Sail, ride and walk the nine-island archipelago to relight 9 beacons',
    width / 2, 106, 19, GOLD, 800, 'center');
  text(ctx, '12 tugas peta · 3 kendaraan (perahu, sepeda, kuda) · 18 relik pasang · 20 feat · 12 warga · siang-malam & cuaca · free-roam',
    width / 2, 132, 14.5, CREAM, 700, 'center');
  text(ctx, 'Kamu Penjaga Lentera terakhir. Sembilan mercu padam sejak badai besar — nyalakan lagi, satu pulau demi satu pulau.',
    width / 2, 156, 13.5, 'rgba(255,246,229,0.88)', 600, 'center');
  const layout = titleLayout(width, height);
  layout.cards.forEach(({ x, y, w, h, difficulty }, i) => {
    const selected = state.difficulty.id === difficulty.id;
    panel(ctx, x, y, w, h, 16, selected ? 'rgba(122,74,10,0.95)' : 'rgba(14,28,42,0.88)');
    text(ctx, `${i + 1} · ${difficulty.name}`, x + w / 2, y + 34, 19, selected ? '#ffe9b8' : CREAM, 900, 'center');
    wrapText(ctx, difficulty.desc, x + 18, y + 58, w - 36, 12.5, 'rgba(255,246,229,0.88)', 600, 16);
    if (selected) text(ctx, '✓ DIPILIH', x + w / 2, y + h - 12, 11, GOLD, 900, 'center');
  });
  const fr = layout.freeRoam;
  panel(ctx, fr.x, fr.y, fr.w, fr.h, 20, state.freeRoam ? 'rgba(23,110,90,0.92)' : 'rgba(14,28,42,0.88)');
  text(ctx, `${state.freeRoam ? '✓' : '○'} FREE-ROAM (tanpa rantai tugas) — F`, width / 2, fr.y + 26, 14.5, CREAM, 800, 'center');
  const st = layout.start;
  panel(ctx, st.x, st.y, st.w, st.h, 24, 'rgba(184,92,16,0.96)');
  text(ctx, '▶  MULAI BERLAYAR  (Enter)', width / 2, st.y + 32, 19, '#fff6e5', 900, 'center');
  text(ctx, 'WASD gerak · E interaksi · M peta · U upgrade · klik rute · H bantuan',
    width / 2, height - 14, 12.5, 'rgba(255,246,229,0.85)', 700, 'center');
  void FEATS;
}
