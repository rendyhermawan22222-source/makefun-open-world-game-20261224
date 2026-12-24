// LANTERN TIDES — game logic: open-world movement on foot, bicycle, horse
// and sailboat; the 12-task chart chain; beacon lighting; NPC dialogue;
// relics, feats, upgrades, weather, day/night and free-roam deliveries.
import {
  BEACONS, DIFFICULTIES, FEATS, LANDMARKS, NPCS, PARKED_VEHICLES, RELICS,
  TASKS, UPGRADES, VEHICLES, WEATHERS, WORLD,
} from './archipelago-data.js';
import {
  clamp, dist, distToRoad, distToSeaRoute, generateDecoration, islandAt,
  islandField, isLand, makeRng,
} from './world-gen.js';
import { drawWorld, isNight } from './render-world.js';
import { drawBigMap, drawHud, drawTitleScreen, drawUpgradePanel, titleLayout } from './render-hud.js';
import {
  initAudio, setWaveLevel, sfxBeaconLit, sfxBuy, sfxDenied, sfxFeat, sfxMount,
  sfxRelic, sfxSplash, sfxStep, sfxTalk, sfxTaskDone, sfxThunder, toggleMute,
} from './audio-synth.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
let viewW = 1280, viewH = 480;

function resizeCanvas() {
  viewW = window.innerWidth;
  viewH = window.innerHeight;
  canvas.width = viewW;
  canvas.height = viewH;
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

const byId = (list) => new Map(list.map((item) => [item.id, item]));
const BEACON_BY_ID = byId(BEACONS);
const NPC_BY_ID = byId(NPCS);
const LANDMARK_BY_ID = byId(LANDMARKS);
const rng = makeRng(987654321);

function taskTargetFor(task) {
  if (!task) return null;
  const source = task.kind === 'talk' ? NPC_BY_ID.get(task.target)
    : task.kind === 'light' ? BEACON_BY_ID.get(task.target)
    : LANDMARK_BY_ID.get(task.target);
  return source ? { x: source.x, y: source.y, label: source.name } : null;
}

/** Fresh game state; difficulty + free-roam chosen on the title screen. */
function createState() {
  return {
    screen: 'title', // title | play
    difficulty: DIFFICULTIES[1],
    freeRoam: false,
    time: 0, hours: 8.6, day: 1,
    weather: WEATHERS[0], weatherTimer: 42, lightning: 0,
    decor: generateDecoration(),
    player: {
      x: 700, y: 1975, angle: -0.7, vx: 0, vy: 0, moving: false,
      walkPhase: 0, stamina: 100, riding: null, swimming: false, speedNow: 0,
    },
    camera: { x: 700, y: 1975, zoom: 0.98 },
    vehicles: PARKED_VEHICLES.map((v) => ({ ...v })),
    npcs: NPCS.map((npc, i) => ({
      ...npc, homeX: npc.x, homeY: npc.y, tx: npc.x, ty: npc.y,
      phase: i * 1.37, moving: false, wait: rng() * 3,
    })),
    relics: RELICS.map((r) => ({ ...r, got: false })),
    beaconsLit: new Set(),
    upgrades: new Set(),
    shells: 8, score: 0,
    taskIndex: 0, tasksDone: 0, currentTask: TASKS[0], taskTarget: taskTargetFor(TASKS[0]),
    freeTask: null,
    relicsGot: 0, featsGot: 0, feats: new Set(),
    talkedTo: new Set(), visitedIslands: new Set(['layar']),
    counters: { walked: 0, sailed: 0, rodeBike: 0, rodeHorse: 0 },
    waypoint: null, prompt: null, dialogue: null,
    channel: 0, channelBeacon: null,
    toasts: [], banner: null, particles: [],
    mapOpen: false, upgradeOpen: false, helpOpen: false, paused: false,
    locationName: 'Kampung Layar', vehicleName: '', speedKmh: 0,
    bigMapRect: null, frozen: false, stepTimer: 0,
  };
}
let state = createState();

function computeScore() {
  const minutes = state.time / 60;
  const raw = state.beaconsLit.size * 1000 + state.tasksDone * 350
    + state.relicsGot * 150 + state.featsGot * 100 + state.shells * 10 - minutes * 5;
  state.score = Math.max(0, Math.round(raw * state.difficulty.scoreMul));
}

function toast(title, desc) {
  state.toasts.push({ title, desc, t: 0 });
  if (state.toasts.length > 3) state.toasts.shift();
}
function banner(title, desc) { state.banner = { title, desc, t: 0 }; }

function awardFeat(id) {
  if (state.feats.has(id)) return;
  const feat = FEATS.find((f) => f.id === id);
  if (!feat) return;
  state.feats.add(id);
  state.featsGot = state.feats.size;
  toast(`🏅 FEAT: ${feat.name}`, feat.desc);
  sfxFeat();
  computeScore();
}

/** Check every feat condition against live counters. */
function checkFeats() {
  const c = state.counters;
  if (c.walked > 500) awardFeat('first-steps');
  if (c.sailed > 0) awardFeat('first-sail');
  if (c.rodeBike > 0) awardFeat('first-ride');
  if (c.rodeHorse > 0) awardFeat('first-horse');
  const lit = state.beaconsLit.size;
  if (lit >= 1) awardFeat('beacon-1');
  if (lit >= 3) awardFeat('beacon-3');
  if (lit >= 6) awardFeat('beacon-6');
  if (lit >= 9) awardFeat('beacon-9');
  if (state.relicsGot >= 1) awardFeat('relic-1');
  if (state.relicsGot >= 9) awardFeat('relic-9');
  if (state.relicsGot >= 18) awardFeat('relic-18');
  if (state.talkedTo.size >= 6) awardFeat('talk-6');
  if (state.talkedTo.size >= 12) awardFeat('talk-12');
  if (state.tasksDone >= 6) awardFeat('task-6');
  if (state.tasksDone >= 12) awardFeat('task-12');
  if (state.upgrades.size >= 1) awardFeat('upgrade-1');
  if (state.upgrades.size >= 6) awardFeat('upgrade-6');
  if (state.visitedIslands.size >= 9) awardFeat('explorer');
}

function startGame() {
  const keep = { difficulty: state.difficulty, freeRoam: state.freeRoam };
  state = createState();
  state.difficulty = keep.difficulty;
  state.freeRoam = keep.freeRoam;
  state.screen = 'play';
  if (state.freeRoam) {
    state.taskIndex = TASKS.length;
    state.currentTask = null;
    state.taskTarget = null;
    nextFreeTask();
  }
  banner('LANTERN TIDES', state.freeRoam
    ? 'Free-roam: jelajahi sembilan pulau sesukamu'
    : 'Temui Sari di Dermaga Layar — ikuti rute emas');
  statusEl.textContent = 'LANTERN TIDES dimulai. Temui Sari di Dermaga Layar.';
  computeScore();
}

/** Endless free-roam delivery once the chart chain is done. */
function nextFreeTask() {
  const lm = LANDMARKS[Math.floor(rng() * LANDMARKS.length)];
  state.freeTask = { title: `Antar paket lentera ke ${lm.name}`, target: lm, reward: 12 };
  state.taskTarget = { x: lm.x, y: lm.y, label: lm.name };
}

function completeCurrentTask() {
  const task = state.currentTask;
  if (!task) return;
  state.shells += task.reward;
  state.tasksDone += 1;
  toast(`★ TUGAS SELESAI  +🐚${task.reward}`, task.title);
  sfxTaskDone();
  state.taskIndex += 1;
  state.currentTask = TASKS[state.taskIndex] || null;
  state.taskTarget = taskTargetFor(state.currentTask);
  if (!state.currentTask) {
    banner('PETA ARUS LENGKAP!', 'Free-roam terbuka — antar paket, buru relik & feat');
    nextFreeTask();
  }
  checkFeats();
  computeScore();
}

function lightBeacon(beacon) {
  state.beaconsLit.add(beacon.id);
  state.shells += 8;
  banner(`✦ ${beacon.name.toUpperCase()} MENYALA ✦`, `Mercu ${state.beaconsLit.size}/9 · +🐚8`);
  sfxBeaconLit();
  burstParticles(beacon.x, beacon.y - 108, beacon.colour, 42);
  if (isNight(state.hours)) awardFeat('night-light');
  if (state.beaconsLit.size === 9) {
    banner('✦ SEMBILAN LENTERA MENYALA ✦', 'Laut bercerita lagi. Kamu Penjaga Lentera sejati!');
    state.shells += 50;
  }
  if (state.currentTask?.kind === 'light' && state.currentTask.target === beacon.id) completeCurrentTask();
  checkFeats();
  computeScore();
}

function burstParticles(x, y, colour, count) {
  for (let i = 0; i < count; i++) {
    const a = rng() * Math.PI * 2, sp = 40 + rng() * 170;
    state.particles.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60,
      life: 0, maxLife: 0.9 + rng() * 1.1, size: 2.4 + rng() * 3.4, colour, grow: false,
    });
  }
}

/* ------------------------------ input ------------------------------ */
const keys = new Set();
let mouse = { x: 0, y: 0 };

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault();
  initAudio();
  if (event.repeat) { keys.add(key); return; }
  keys.add(key);
  handleKeyPress(key);
});
window.addEventListener('keyup', (event) => keys.delete(event.key.toLowerCase()));
window.addEventListener('blur', () => keys.clear());

function handleKeyPress(key) {
  if (state.screen === 'title') {
    if (key === '1' || key === '2' || key === '3') state.difficulty = DIFFICULTIES[Number(key) - 1];
    else if (key === 'f') state.freeRoam = !state.freeRoam;
    else if (key === 'enter' || key === ' ') startGame();
    return;
  }
  if (key === 'm') { state.mapOpen = !state.mapOpen; state.upgradeOpen = false; }
  else if (key === 'u') { state.upgradeOpen = !state.upgradeOpen; state.mapOpen = false; }
  else if (key === 'h') state.helpOpen = !state.helpOpen;
  else if (key === 'p') state.paused = !state.paused;
  else if (key === 'n') toast(toggleMute() ? '🔇 Suara mati' : '🔊 Suara hidup', 'N untuk ganti');
  else if (key === 'escape') {
    if (state.dialogue) state.dialogue = null;
    else if (state.mapOpen || state.upgradeOpen || state.helpOpen) {
      state.mapOpen = state.upgradeOpen = state.helpOpen = false;
    } else state.paused = !state.paused;
  } else if (key === 'e') interactPress();
  else if (state.upgradeOpen && ['1', '2', '3', '4', '5', '6'].includes(key)) buyUpgrade(Number(key) - 1);
  else if (key === '+' || key === '=') state.camera.zoom = clamp(state.camera.zoom * 1.12, 0.55, 1.6);
  else if (key === '-') state.camera.zoom = clamp(state.camera.zoom / 1.12, 0.55, 1.6);
}

function buyUpgrade(index) {
  const upgrade = UPGRADES[index];
  if (!upgrade || state.upgrades.has(upgrade.id)) { sfxDenied(); return; }
  if (state.shells < upgrade.cost) {
    toast('🐚 Kerang belum cukup', `${upgrade.name} butuh ${upgrade.cost} kerang — selesaikan tugas & relik`);
    sfxDenied();
    return;
  }
  state.shells -= upgrade.cost;
  state.upgrades.add(upgrade.id);
  toast(`🛍 ${upgrade.name} terpasang!`, upgrade.desc);
  sfxBuy();
  checkFeats();
  computeScore();
}

canvas.addEventListener('mousemove', (event) => { mouse = { x: event.clientX, y: event.clientY }; });
canvas.addEventListener('wheel', (event) => {
  event.preventDefault();
  state.camera.zoom = clamp(state.camera.zoom * (event.deltaY < 0 ? 1.09 : 0.92), 0.55, 1.6);
}, { passive: false });

canvas.addEventListener('click', (event) => {
  initAudio();
  const mx = event.clientX, my = event.clientY;
  if (state.screen === 'title') {
    const layout = titleLayout(viewW, viewH);
    for (const card of layout.cards) {
      if (mx >= card.x && mx <= card.x + card.w && my >= card.y && my <= card.y + card.h) {
        state.difficulty = card.difficulty; return;
      }
    }
    const fr = layout.freeRoam;
    if (mx >= fr.x && mx <= fr.x + fr.w && my >= fr.y && my <= fr.y + fr.h) { state.freeRoam = !state.freeRoam; return; }
    const st = layout.start;
    if (mx >= st.x && mx <= st.x + st.w && my >= st.y && my <= st.y + st.h) startGame();
    return;
  }
  if (state.dialogue) { advanceDialogue(); return; }
  if (state.mapOpen && state.bigMapRect) {
    const r = state.bigMapRect;
    if (mx >= r.x && mx <= r.x + r.w && my >= r.y && my <= r.y + r.h) {
      const scale = Math.min(r.w / WORLD.width, r.h / WORLD.height);
      const ox = r.x + (r.w - WORLD.width * scale) / 2;
      const oy = r.y + (r.h - WORLD.height * scale) / 2;
      state.waypoint = {
        x: clamp((mx - ox) / scale, 0, WORLD.width),
        y: clamp((my - oy) / scale, 0, WORLD.height),
      };
      toast('⚑ Rute ditandai', 'Garis hijau menuntunmu ke sana');
    }
    return;
  }
  if (state.upgradeOpen || state.helpOpen) return;
  // Minimap click sets a waypoint; world click sets one where you clicked.
  const mm = { x: viewW - 224 - 12, y: 56, w: 224, h: 154 };
  if (mx >= mm.x && mx <= mm.x + mm.w && my >= mm.y && my <= mm.y + mm.h) {
    state.waypoint = { x: ((mx - mm.x) / mm.w) * WORLD.width, y: ((my - mm.y) / mm.h) * WORLD.height };
  } else {
    state.waypoint = {
      x: state.camera.x + (mx - viewW / 2) / state.camera.zoom,
      y: state.camera.y + (my - viewH / 2) / state.camera.zoom,
    };
  }
  toast('⚑ Rute ditandai', 'Klik kanan / sampai tujuan untuk menghapus');
});
canvas.addEventListener('contextmenu', (event) => {
  event.preventDefault();
  state.waypoint = null;
});

/* --------------------------- interaction --------------------------- */
function nearestInteractable() {
  const p = state.player;
  let best = null;
  const consider = (kind, obj, x, y, label, range) => {
    const d = dist(p.x, p.y, x, y);
    if (d < range && (!best || d < best.d)) best = { kind, obj, x, y, label, d };
  };
  if (p.riding) {
    return { kind: 'dismount', obj: p.riding, x: p.x, y: p.y, d: 0, label: `E — turun dari ${VEHICLES[p.riding.kind].name}` };
  }
  for (const vehicle of state.vehicles) {
    consider('vehicle', vehicle, vehicle.x, vehicle.y,
      `E — naik ${VEHICLES[vehicle.kind].name}`, vehicle.kind === 'boat' ? 150 : 105);
  }
  for (const npc of state.npcs) consider('npc', npc, npc.x, npc.y, `E — bicara dengan ${npc.name}`, 92);
  for (const beacon of BEACONS) {
    if (!state.beaconsLit.has(beacon.id)) {
      consider('beacon', beacon, beacon.x, beacon.y, `Tahan E — nyalakan ${beacon.name}`, 110);
    }
  }
  return best;
}

function interactPress() {
  if (state.dialogue) { advanceDialogue(); return; }
  const near = nearestInteractable();
  if (!near) return;
  const p = state.player;
  if (near.kind === 'vehicle') {
    p.riding = near.obj;
    p.x = near.obj.x; p.y = near.obj.y; p.angle = near.obj.angle;
    state.vehicleName = VEHICLES[near.obj.kind].name;
    toast(`${near.obj.kind === 'boat' ? '⛵' : near.obj.kind === 'horse' ? '🐴' : '🚲'} ${state.vehicleName}`,
      near.obj.kind === 'boat' ? 'Ikuti pelampung emas — angin membantumu' : 'Jalan tanah memberi bonus kecepatan');
    sfxMount();
    if (near.obj.kind === 'boat') state.counters.sailed += 1;
    if (near.obj.kind === 'bike') state.counters.rodeBike += 1;
    if (near.obj.kind === 'horse') state.counters.rodeHorse += 1;
    checkFeats();
  } else if (near.kind === 'dismount') {
    const vehicle = p.riding;
    vehicle.x = p.x; vehicle.y = p.y; vehicle.angle = p.angle;
    p.riding = null;
    // Step ashore / aside: search a ring for a legal standing spot.
    for (let r = 34; r < 190; r += 18) {
      let placed = false;
      for (let i = 0; i < 12 && !placed; i++) {
        const a = (i / 12) * Math.PI * 2;
        const nx = p.x + Math.cos(a) * r, ny = p.y + Math.sin(a) * r;
        if (vehicle.kind !== 'boat' || isLand(nx, ny)) {
          p.x = nx; p.y = ny; placed = true;
        }
      }
      if (placed) break;
    }
    sfxMount();
  } else if (near.kind === 'npc') {
    const npc = near.obj;
    state.dialogue = { name: npc.name, role: npc.role, colour: npc.colour, lines: npc.lines, idx: 0, npcId: npc.id };
    state.talkedTo.add(npc.id);
    sfxTalk();
    if (state.currentTask?.kind === 'talk' && state.currentTask.target === npc.id) completeCurrentTask();
    checkFeats();
  }
}

function advanceDialogue() {
  if (!state.dialogue) return;
  state.dialogue.idx += 1;
  if (state.dialogue.idx >= state.dialogue.lines.length) state.dialogue = null;
  else sfxTalk();
}

/* ------------------------------ update ------------------------------ */
function inputVector() {
  let x = 0, y = 0;
  if (keys.has('a') || keys.has('arrowleft')) x -= 1;
  if (keys.has('d') || keys.has('arrowright')) x += 1;
  if (keys.has('w') || keys.has('arrowup')) y -= 1;
  if (keys.has('s') || keys.has('arrowdown')) y += 1;
  const len = Math.hypot(x, y);
  return len ? { x: x / len, y: y / len } : { x: 0, y: 0 };
}

function upgradeMul(kind) {
  if (kind === 'boat' && state.upgrades.has('wide-sail')) return 1.35;
  if (kind === 'bike' && state.upgrades.has('light-wheels')) return 1.35;
  if (kind === 'horse' && state.upgrades.has('wind-saddle')) return 1.3;
  return 1;
}

function updatePlayer(dt) {
  const p = state.player;
  const input = inputVector();
  const sprinting = keys.has('shift') && p.stamina > 1 && (input.x || input.y);
  const field = islandField(p.x, p.y).d;
  p.swimming = !p.riding && field >= 1.02;
  let topSpeed;
  if (p.riding) {
    topSpeed = VEHICLES[p.riding.kind].speed * upgradeMul(p.riding.kind);
    if (p.riding.kind === 'boat') {
      topSpeed *= state.weather.sailMul;
      if (distToSeaRoute(p.x, p.y) < 70) topSpeed *= 1.22; // favourable current
      // Reef rocks scrape the hull and slow you.
      for (const reef of state.decor.reefs) {
        if (dist(p.x, p.y, reef.x, reef.y) < 26) { topSpeed *= 0.45; break; }
      }
    } else if (distToRoad(p.x, p.y) < 30) topSpeed *= 1.24;
  } else if (p.swimming) {
    topSpeed = 92 * (state.upgrades.has('sand-shoes') ? 1.3 : 1);
  } else {
    topSpeed = 178 * state.weather.walkMul * (state.upgrades.has('sand-shoes') ? 1.3 : 1);
    if (distToRoad(p.x, p.y) < 30) topSpeed *= 1.18;
  }
  if (sprinting) topSpeed *= p.riding ? 1.28 : 1.52;
  const accel = p.riding?.kind === 'boat' ? 1.7 : 5.2;
  p.vx += (input.x * topSpeed - p.vx) * Math.min(1, accel * dt);
  p.vy += (input.y * topSpeed - p.vy) * Math.min(1, accel * dt);
  if (!input.x && !input.y) { p.vx *= Math.max(0, 1 - 4.4 * dt); p.vy *= Math.max(0, 1 - 4.4 * dt); }
  let nx = clamp(p.x + p.vx * dt, 40, WORLD.width - 40);
  let ny = clamp(p.y + p.vy * dt, 40, WORLD.height - 40);
  const newField = islandField(nx, ny).d;
  if (p.riding?.kind === 'boat' && newField < 0.93) { nx = p.x; ny = p.y; p.vx *= 0.4; p.vy *= 0.4; }
  if (p.riding && p.riding.kind !== 'boat' && newField > 1.04) { nx = p.x; ny = p.y; p.vx *= 0.4; p.vy *= 0.4; }
  const moved = dist(p.x, p.y, nx, ny);
  p.x = nx; p.y = ny;
  p.moving = moved > 0.4;
  p.speedNow = dt > 0 ? moved / dt : 0;
  state.speedKmh = Math.round(p.speedNow / 9);
  if (p.moving) {
    p.angle = Math.atan2(p.vy, p.vx);
    p.walkPhase += dt * (p.riding ? 7 : 10.5) * (sprinting ? 1.35 : 1);
    if (!p.riding && !p.swimming) state.counters.walked += moved / 10;
    if (p.riding) { p.riding.x = p.x; p.riding.y = p.y; p.riding.angle = p.angle; }
    spawnMovementParticles(dt);
    state.stepTimer -= dt;
    if (!p.riding && state.stepTimer <= 0) {
      state.stepTimer = sprinting ? 0.27 : 0.38;
      if (p.swimming) sfxSplash(); else sfxStep(field > 0.9);
    }
  }
  // Stamina: sprinting drains, resting (or a good saddle) restores.
  const drain = state.difficulty.staminaDrain
    * (state.upgrades.has('wind-saddle') || state.upgrades.has('sand-shoes') ? 0.62 : 1);
  p.stamina = clamp(p.stamina + (sprinting ? -17 * drain * dt : 13 * dt), 0, 100);
  // Camera glides after the keeper, leading slightly toward motion.
  const lead = 0.32;
  state.camera.x += (p.x + p.vx * lead - state.camera.x) * Math.min(1, 4.6 * dt);
  state.camera.y += (p.y + p.vy * lead - state.camera.y) * Math.min(1, 4.6 * dt);
  const island = islandAt(p.x, p.y);
  if (island) state.visitedIslands.add(island.id);
  let nearestLm = null, nearestD = 260;
  for (const lm of LANDMARKS) {
    const d = dist(p.x, p.y, lm.x, lm.y);
    if (d < nearestD) { nearestD = d; nearestLm = lm; }
  }
  state.locationName = nearestLm ? nearestLm.name : island ? island.name : 'Laut Sembilan Lentera';
  setWaveLevel(clamp((field - 0.72) * 1.8, 0, 1));
}

function spawnMovementParticles(dt) {
  const p = state.player;
  if (rng() > dt * 26) return;
  if (p.riding?.kind === 'boat') {
    state.particles.push({
      x: p.x - Math.cos(p.angle) * 42, y: p.y - Math.sin(p.angle) * 42,
      vx: -p.vx * 0.12 + (rng() - 0.5) * 22, vy: -p.vy * 0.12 + (rng() - 0.5) * 22,
      life: 0, maxLife: 1.15, size: 5.5, colour: 'rgba(235,250,255,0.9)', grow: true,
    });
  } else if (p.swimming) {
    state.particles.push({
      x: p.x, y: p.y + 8, vx: (rng() - 0.5) * 30, vy: (rng() - 0.5) * 18,
      life: 0, maxLife: 0.7, size: 3.6, colour: 'rgba(235,250,255,0.9)', grow: true,
    });
  } else {
    state.particles.push({
      x: p.x + (rng() - 0.5) * 16, y: p.y + 13,
      vx: -p.vx * 0.08, vy: -14 - rng() * 16,
      life: 0, maxLife: 0.55, size: 3.2, colour: 'rgba(232,214,170,0.85)', grow: true,
    });
  }
}

function updateNpcs(dt) {
  for (const npc of state.npcs) {
    const d = dist(npc.x, npc.y, npc.tx, npc.ty);
    if (d < 8) {
      npc.moving = false;
      npc.wait -= dt;
      if (npc.wait <= 0) {
        npc.wait = 2 + rng() * 4;
        const a = rng() * Math.PI * 2, r = 30 + rng() * 85;
        const tx = npc.homeX + Math.cos(a) * r, ty = npc.homeY + Math.sin(a) * r * 0.8;
        if (isLand(tx, ty)) { npc.tx = tx; npc.ty = ty; }
      }
    } else {
      npc.moving = true;
      npc.x += ((npc.tx - npc.x) / d) * 42 * dt;
      npc.y += ((npc.ty - npc.y) / d) * 42 * dt;
    }
  }
}

function updateWeatherAndClock(dt) {
  state.hours += dt * (24 / 260); // a full day-night cycle in ~4.3 minutes
  if (state.hours >= 24) { state.hours -= 24; state.day += 1; banner(`HARI KE-${state.day}`, 'Arus baru, cerita baru'); }
  state.weatherTimer -= dt;
  if (state.weatherTimer <= 0) {
    state.weatherTimer = 38 + rng() * 30;
    const roll = rng();
    const storm = state.difficulty.stormChance;
    state.weather = roll < storm ? WEATHERS[3]
      : roll < storm + 0.24 ? WEATHERS[2]
      : roll < storm + 0.52 ? WEATHERS[1] : WEATHERS[0];
    if (state.weather.id === 'badai') toast('⚡ Badai petir datang!', 'Layar berat — berlayar di badai adalah feat');
    else if (state.weather.id === 'angin') toast('≋ Angin baik!', 'Perahu layar 35% lebih cepat');
  }
  if (state.weather.id === 'badai') {
    if (state.player.riding?.kind === 'boat' && state.player.moving) awardFeat('storm-sail');
    if (rng() < dt * 0.24) { state.lightning = 1; sfxThunder(); }
  }
  state.lightning = Math.max(0, state.lightning - dt * 5);
}

function updateTasksAndPickups(dt) {
  const p = state.player;
  const task = state.currentTask;
  if (task?.kind === 'goto' && state.taskTarget
      && dist(p.x, p.y, state.taskTarget.x, state.taskTarget.y) < 105) completeCurrentTask();
  if (task?.kind === 'light' && state.beaconsLit.has(task.target)) completeCurrentTask();
  if (!task && state.freeTask && state.taskTarget
      && dist(p.x, p.y, state.taskTarget.x, state.taskTarget.y) < 95) {
    state.shells += state.freeTask.reward;
    toast(`📦 Paket terkirim  +🐚${state.freeTask.reward}`, state.freeTask.title);
    sfxTaskDone();
    nextFreeTask();
    computeScore();
  }
  for (const relic of state.relics) {
    if (!relic.got && dist(p.x, p.y, relic.x, relic.y) < 52) {
      relic.got = true;
      state.relicsGot += 1;
      state.shells += 6;
      toast(`◆ RELIK: ${relic.name}  +🐚6`, `Relik pasang ${state.relicsGot}/18`);
      sfxRelic();
      burstParticles(relic.x, relic.y, '#8fe8ff', 24);
      checkFeats();
      computeScore();
    }
  }
  if (state.waypoint && dist(p.x, p.y, state.waypoint.x, state.waypoint.y) < 60) {
    state.waypoint = null;
    toast('⚑ Sampai di rute tandamu', 'Klik untuk menandai rute baru');
  }
  // Holding E beside a dark beacon channels its lighting.
  const near = nearestInteractable();
  state.prompt = state.dialogue || state.mapOpen || state.upgradeOpen ? null : near?.label || null;
  if (near?.kind === 'beacon' && keys.has('e')) {
    state.channelBeacon = near.obj.id;
    state.channel += dt / 2.2;
    if (rng() < dt * 18) {
      state.particles.push({
        x: near.obj.x + (rng() - 0.5) * 60, y: near.obj.y - 20,
        vx: 0, vy: -70 - rng() * 60, life: 0, maxLife: 0.8,
        size: 3, colour: near.obj.colour, grow: false,
      });
    }
    if (state.channel >= 1) {
      state.channel = 0;
      state.channelBeacon = null;
      lightBeacon(near.obj);
    }
  } else {
    state.channel = Math.max(0, state.channel - dt * 1.6);
    if (state.channel === 0) state.channelBeacon = null;
  }
}

function update(dt) {
  if (state.screen !== 'play' || state.paused || state.frozen) return;
  state.time += dt;
  for (const toastItem of state.toasts) toastItem.t += dt;
  state.toasts = state.toasts.filter((t) => t.t < 4.2);
  if (state.banner) { state.banner.t += dt; if (state.banner.t > 3.6) state.banner = null; }
  for (const particle of state.particles) {
    particle.life += dt;
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vy += (particle.colour.includes('255,250') ? 0 : 26) * dt;
  }
  state.particles = state.particles.filter((particle) => particle.life < particle.maxLife);
  if (!state.mapOpen && !state.upgradeOpen && !state.helpOpen) {
    updatePlayer(dt);
    updateNpcs(dt);
    updateTasksAndPickups(dt);
  }
  updateWeatherAndClock(dt);
  computeScore();
}

function render() {
  drawWorld(ctx, state, viewW, viewH);
  if (state.screen === 'title') drawTitleScreen(ctx, state, viewW, viewH);
  else {
    drawHud(ctx, state, viewW, viewH);
    if (state.mapOpen) drawBigMap(ctx, state, viewW, viewH);
    if (state.upgradeOpen) drawUpgradePanel(ctx, state, viewW, viewH);
  }
}

let lastTimestamp = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastTimestamp) / 1000);
  lastTimestamp = now;
  update(dt);
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

/* -------------------- screenshot staging (?shot=1..4) --------------------
   Each shot stages a real mid-game moment with the game's own state and
   freezes time, so screenshots are honest renders of this code. */
function stageShot(name) {
  startGame();
  state.banner = null;
  state.toasts = [];
  const p = state.player;
  const rideKind = (kind, x, y, angle) => {
    const vehicle = state.vehicles.find((v) => v.kind === kind);
    vehicle.x = x; vehicle.y = y; vehicle.angle = angle;
    p.riding = vehicle; p.x = x; p.y = y; p.angle = angle;
    state.vehicleName = VEHICLES[kind].name;
  };
  if (name === '1') {
    // Cover: morning in Kampung Layar, on the bicycle, route to the beacon.
    state.hours = 9.4; state.weather = WEATHERS[0]; state.time = 64;
    state.taskIndex = 1; state.tasksDone = 1;
    state.currentTask = TASKS[1]; state.taskTarget = taskTargetFor(TASKS[1]);
    state.shells = 24; state.relicsGot = 2;
    state.relics[0].got = state.relics[1].got = true;
    state.feats = new Set(['first-steps', 'first-ride', 'talk-6']);
    state.featsGot = 3;
    rideKind('bike', 745, 2005, -2.35);
    p.moving = true; p.walkPhase = 2.1; state.speedKmh = 31;
    state.camera = { x: 685, y: 1955, zoom: 0.82 };
    state.locationName = 'Kampung Layar';
    state.prompt = 'E — bicara dengan Sari';
  } else if (name === '2') {
    // Sailing at golden hour toward Pulau Rumbia, buoys + route ahead.
    state.hours = 17.7; state.weather = WEATHERS[1]; state.time = 318;
    state.beaconsLit = new Set(['beacon-layar']);
    state.taskIndex = 3; state.tasksDone = 3;
    state.currentTask = TASKS[3]; state.taskTarget = taskTargetFor(TASKS[3]);
    state.shells = 47; state.relicsGot = 4;
    state.feats = new Set(['first-steps', 'first-ride', 'first-sail', 'beacon-1', 'relic-1']);
    state.featsGot = 5;
    rideKind('boat', 1105, 2275, -0.3);
    p.moving = true; state.speedKmh = 44;
    state.camera = { x: 1235, y: 2205, zoom: 0.74 };
    state.locationName = 'Laut Sembilan Lentera';
    for (let i = 0; i < 26; i++) {
      state.particles.push({
        x: 1105 - 46 - i * 14, y: 2275 + 16 + Math.sin(i * 1.3) * 10,
        vx: 0, vy: 0, life: i * 0.025, maxLife: 1.3, size: 7.5,
        colour: 'rgba(235,250,255,0.9)', grow: true,
      });
    }
  } else if (name === '3') {
    // The parchment world map mid-journey: 4 beacons lit, chart task 9.
    state.hours = 11.2; state.weather = WEATHERS[0]; state.time = 902;
    state.beaconsLit = new Set(['beacon-layar', 'beacon-rumbia', 'beacon-batuapi', 'beacon-pasir']);
    state.taskIndex = 8; state.tasksDone = 8;
    state.currentTask = TASKS[8]; state.taskTarget = taskTargetFor(TASKS[8]);
    state.shells = 86; state.relicsGot = 9;
    state.upgrades = new Set(['wide-sail', 'big-lantern', 'chart-satchel']);
    state.feats = new Set(['first-steps', 'first-sail', 'first-ride', 'first-horse', 'beacon-1', 'beacon-3', 'relic-1', 'relic-9', 'task-6', 'upgrade-1']);
    state.featsGot = 10;
    p.x = 1985; p.y = 1330; p.angle = -0.9;
    state.camera = { x: 1985, y: 1330, zoom: 0.95 };
    state.locationName = 'Candi Cermin';
    state.mapOpen = true;
  } else if (name === '4') {
    // Night at Pulau Purnama: the ninth beacon just lit, Candra talking.
    state.hours = 20.35; state.weather = WEATHERS[0]; state.time = 1510;
    state.beaconsLit = new Set(BEACONS.map((b) => b.id));
    state.taskIndex = TASKS.length; state.tasksDone = 12;
    state.currentTask = null;
    state.freeTask = { title: 'Antar paket lentera ke Pasar Pasir Putih', reward: 12 };
    state.taskTarget = { x: 3140, y: 2060, label: 'Pasar Pasir Putih' };
    state.shells = 132; state.relicsGot = 14;
    state.upgrades = new Set(['wide-sail', 'light-wheels', 'wind-saddle', 'big-lantern', 'chart-satchel']);
    state.feats = new Set(FEATS.slice(0, 16).map((f) => f.id));
    state.featsGot = 16;
    p.x = 2612; p.y = 432; p.angle = -1.35; p.moving = false; p.walkPhase = 1.2;
    const horse = state.vehicles.find((v) => v.kind === 'horse');
    horse.x = 2528; horse.y = 478; horse.angle = -0.35;
    state.camera = { x: 2430, y: 455, zoom: 0.68 };
    state.locationName = 'Mercu Purnama';
    state.banner = null;
    state.toasts = [];
    const candra = state.npcs.find((n) => n.id === 'candra');
    candra.x = 2692; candra.y = 452;
    state.dialogue = {
      name: candra.name, role: candra.role, colour: candra.colour,
      lines: candra.lines, idx: 1, npcId: 'candra',
    };
  }
  computeScore();
  state.frozen = true;
  render();
}

const shotParam = new URLSearchParams(window.location.search).get('shot');
if (shotParam) stageShot(shotParam);

/* Small handle for automated play-testing (not used by the game itself). */
window.__lantern = {
  get state() { return state; },
  startGame, stageShot, keys,
  press(key) { keys.add(key); handleKeyPress(key); },
  release(key) { keys.delete(key); },
  step(seconds) {
    const wasFrozen = state.frozen;
    state.frozen = false;
    for (let t = 0; t < seconds; t += 1 / 60) update(1 / 60);
    state.frozen = wasFrozen;
    render();
  },
};
