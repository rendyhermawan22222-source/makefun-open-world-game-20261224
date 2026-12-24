// LANTERN TIDES — deterministic world generation: wobbled coastlines,
// seeded forests, villages, reefs and buoys. Same seed, same archipelago.
import { ISLANDS, LANDMARKS, ROADS, SEA_ROUTES, WORLD } from './archipelago-data.js';

/** Small fast seeded RNG (mulberry32) so the world is identical every run. */
export function makeRng(seed) {
  let a = seed >>> 0;
  return function nextRandom() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
export const lerp = (a, b, t) => a + (b - a) * t;

/** Coastline wobble: three sine lobes per island make bays and headlands. */
function shoreWobble(island, angle) {
  const s = island.seed;
  return 1
    + 0.085 * Math.sin(angle * 3 + s)
    + 0.055 * Math.sin(angle * 5 + s * 1.7)
    + 0.035 * Math.sin(angle * 8 + s * 0.6);
}

/** Normalised island field: <1 is land, ~1 the beach, >1.15 open sea. */
export function islandField(x, y) {
  let best = Infinity;
  let owner = null;
  for (const island of ISLANDS) {
    const dx = (x - island.cx) / island.rx;
    const dy = (y - island.cy) / island.ry;
    const angle = Math.atan2(dy, dx);
    const d = Math.hypot(dx, dy) / shoreWobble(island, angle);
    if (d < best) { best = d; owner = island; }
  }
  return { d: best, island: owner };
}

export const isLand = (x, y) => islandField(x, y).d < 0.985;
export const isShallows = (x, y) => { const d = islandField(x, y).d; return d >= 0.985 && d < 1.16; };
export const isDeepSea = (x, y) => islandField(x, y).d >= 1.16;

/** Which island (if any) the player is standing on, for the explorer feat. */
export function islandAt(x, y) {
  const { d, island } = islandField(x, y);
  return d < 1 ? island : null;
}

/** Distance from a point to a segment — roads and sea routes use this. */
export function distToSegment(px, py, ax, ay, bx, by) {
  const vx = bx - ax, vy = by - ay;
  const wx = px - ax, wy = py - ay;
  const t = clamp((wx * vx + wy * vy) / (vx * vx + vy * vy || 1), 0, 1);
  return Math.hypot(px - (ax + vx * t), py - (ay + vy * t));
}

function distToPolylines(x, y, lines) {
  let best = Infinity;
  for (const line of lines) {
    for (let i = 0; i + 1 < line.length; i++) {
      best = Math.min(best, distToSegment(x, y, line[i][0], line[i][1], line[i + 1][0], line[i + 1][1]));
    }
  }
  return best;
}

export const distToRoad = (x, y) => distToPolylines(x, y, ROADS);
export const distToSeaRoute = (x, y) => distToPolylines(x, y, SEA_ROUTES);

/** Scatter points on land inside one island, away from roads. */
function scatterOnIsland(rng, island, count, minD, maxD) {
  const out = [];
  let guard = count * 30;
  while (out.length < count && guard-- > 0) {
    const angle = rng() * Math.PI * 2;
    const r = minD + rng() * (maxD - minD);
    const x = island.cx + Math.cos(angle) * island.rx * r;
    const y = island.cy + Math.sin(angle) * island.ry * r;
    if (!isLand(x, y) || distToRoad(x, y) < 54) continue;
    if (LANDMARKS.some((lm) => dist(x, y, lm.x, lm.y) < 118)) continue;
    out.push({ x, y, s: 0.75 + rng() * 0.7, tone: rng() });
  }
  return out;
}

/**
 * Build all static decoration once: ~900 trees, palms, grass, flowers,
 * village houses, market stalls, reef rocks and route buoys.
 */
export function generateDecoration() {
  const rng = makeRng(20261224);
  const trees = [], palms = [], grass = [], flowers = [], houses = [], stalls = [], reefs = [], buoys = [], rocks = [];
  for (const island of ISLANDS) {
    const forest = island.biome === 'rainforest' ? 138 : island.biome === 'volcano' ? 48 : 86;
    trees.push(...scatterOnIsland(rng, island, forest, 0.08, 0.9));
    palms.push(...scatterOnIsland(rng, island, 26, 0.82, 0.97));
    grass.push(...scatterOnIsland(rng, island, 90, 0.05, 0.95));
    flowers.push(...scatterOnIsland(rng, island, 34, 0.1, 0.9));
    rocks.push(...scatterOnIsland(rng, island, 16, 0.15, 0.95));
  }
  // Village houses ring the village landmarks; stalls ring the market.
  for (const lm of LANDMARKS) {
    if (lm.kind === 'village') {
      for (let i = 0; i < 11; i++) {
        const a = (i / 11) * Math.PI * 2 + rng() * 0.4;
        const r = 70 + rng() * 95;
        houses.push({ x: lm.x + Math.cos(a) * r, y: lm.y + Math.sin(a) * r * 0.8, s: 0.85 + rng() * 0.5, hue: Math.floor(rng() * 6) });
      }
    }
    if (lm.kind === 'market') {
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2;
        stalls.push({ x: lm.x + Math.cos(a) * 105, y: lm.y + Math.sin(a) * 82, hue: i % 6, s: 1 });
      }
    }
  }
  // Reef rocks cluster in the shallows, mostly around Karang Sunyi.
  let guard = 4000;
  while (reefs.length < 130 && guard-- > 0) {
    const x = rng() * WORLD.width, y = rng() * WORLD.height;
    const d = islandField(x, y).d;
    if (d > 1.02 && d < 1.3) reefs.push({ x, y, s: 0.6 + rng() * 1.1, tone: rng() });
  }
  // Golden buoys mark every sea route so sailors can follow the current.
  for (const route of SEA_ROUTES) {
    for (let i = 0; i + 1 < route.length; i++) {
      const [ax, ay] = route[i], [bx, by] = route[i + 1];
      const steps = Math.floor(dist(ax, ay, bx, by) / 150);
      for (let s = 0; s <= steps; s++) buoys.push({ x: lerp(ax, bx, s / Math.max(1, steps)), y: lerp(ay, by, s / Math.max(1, steps)) });
    }
  }
  // Mangrove roots crowd Pulau Rumbia's shore.
  const mangroves = scatterOnIsland(rng, ISLANDS[1], 70, 0.8, 0.98);
  return { trees, palms, grass, flowers, houses, stalls, reefs, buoys, rocks, mangroves };
}

/** Pre-rendered island silhouette path points for map + minimap drawing. */
export function islandOutline(island, points = 72) {
  const out = [];
  for (let i = 0; i < points; i++) {
    const a = (i / points) * Math.PI * 2;
    const w = shoreWobble(island, a);
    out.push([island.cx + Math.cos(a) * island.rx * w, island.cy + Math.sin(a) * island.ry * w]);
  }
  return out;
}
