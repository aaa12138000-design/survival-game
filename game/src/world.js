// World generation for Emberwood Vale.
// A seeded vale: meadow, pond, ruins, and scattered resources.
// Generation is pure — same seed, same vale, every time.

import { WORLD_W, WORLD_H } from './config.js';
import { makeRng, range, int } from './random.js';

export function generateWorld(seed) {
  const rng = makeRng(seed);
  const world = {
    seed,
    pond: { x: WORLD_W * 0.72, y: WORLD_H * 0.3, rx: 300, ry: 190 },
    ruins: [],
    trees: [],
    rocks: [],
    bushes: [],
    grass: [],
    flowers: [],
    clouds: [],
    groundPatches: [],
  };

  const cx = WORLD_W / 2;
  const cy = WORLD_H / 2;

  // Keep the spawn clearing free of obstacles.
  const clearOfSpawn = (x, y, r) => Math.hypot(x - cx, y - cy) > 170 + r;
  const clearOfPond = (x, y, r) => {
    const dx = (x - world.pond.x) / (world.pond.rx + r);
    const dy = (y - world.pond.y) / (world.pond.ry + r);
    return dx * dx + dy * dy > 1;
  };
  const place = (margin, r) => {
    for (let tries = 0; tries < 40; tries++) {
      const x = range(rng, margin, WORLD_W - margin);
      const y = range(rng, margin, WORLD_H - margin);
      if (clearOfSpawn(x, y, r) && clearOfPond(x, y, r)) return { x, y };
    }
    return { x: range(rng, 80, WORLD_W - 80), y: range(rng, 80, WORLD_H - 80) };
  };

  // Three old ruin rings: broken stone circles where the vale's
  // first travellers camped. Wolves den near the far one.
  for (let i = 0; i < 3; i++) {
    const p = place(260, 90);
    world.ruins.push({ x: p.x, y: p.y, r: range(rng, 55, 85), broken: rng() });
  }

  // Trees — the vale's backbone. Pine and broadleaf mixed.
  for (let i = 0; i < 150; i++) {
    const p = place(70, 26);
    world.trees.push({
      x: p.x, y: p.y,
      kind: rng() < 0.55 ? 'pine' : 'oak',
      size: range(rng, 0.8, 1.35),
      hp: 3, maxHp: 3,
      sway: range(rng, 0, Math.PI * 2),
      shade: range(rng, 0.85, 1.1),
    });
  }

  // Rocks — grey boulders, some clustered.
  for (let i = 0; i < 62; i++) {
    const p = place(70, 22);
    world.rocks.push({
      x: p.x, y: p.y,
      size: range(rng, 0.7, 1.5),
      hp: 3, maxHp: 3,
      tone: range(rng, 0.8, 1.15),
    });
  }

  // Berry bushes — the vale's food.
  for (let i = 0; i < 52; i++) {
    const p = place(70, 18);
    world.bushes.push({
      x: p.x, y: p.y,
      berries: 3, maxBerries: 3,
      size: range(rng, 0.85, 1.25),
      regrow: 0,
    });
  }

  // Fiber grass tufts.
  for (let i = 0; i < 130; i++) {
    const p = place(60, 10);
    world.grass.push({
      x: p.x, y: p.y,
      size: range(rng, 0.7, 1.3),
      sway: range(rng, 0, Math.PI * 2),
      taken: false,
    });
  }

  // Wildflowers for colour.
  for (let i = 0; i < 90; i++) {
    const p = place(50, 6);
    world.flowers.push({
      x: p.x, y: p.y,
      color: ['#e86a8a', '#f2c14e', '#ffffff', '#b07fe8'][int(rng, 0, 3)],
    });
  }

  // Soft ground patches so the meadow is not one flat green.
  for (let i = 0; i < 110; i++) {
    world.groundPatches.push({
      x: range(rng, 0, WORLD_W), y: range(rng, 0, WORLD_H),
      r: range(rng, 40, 130),
      tone: rng() < 0.5 ? 'dark' : 'light',
      a: range(rng, 0.05, 0.12),
    });
  }

  // Drifting clouds (world-space, for soft shadows and weather).
  for (let i = 0; i < 9; i++) {
    world.clouds.push({
      x: range(rng, 0, WORLD_W), y: range(rng, 0, WORLD_H),
      r: range(rng, 130, 260),
      speed: range(rng, 4, 10),
    });
  }

  return world;
}

// Is a point inside the pond (water blocks walking)?
export function inPond(world, x, y) {
  const dx = (x - world.pond.x) / world.pond.rx;
  const dy = (y - world.pond.y) / world.pond.ry;
  return dx * dx + dy * dy < 1;
}

// Nearest resource of any kind within maxDist of (x, y), or null.
export function nearestResource(world, x, y, maxDist) {
  let best = null;
  let bestD = maxDist;
  const consider = (list, type) => {
    for (const r of list) {
      if (type === 'bush' && r.berries <= 0) continue;
      if (type === 'grass' && r.taken) continue;
      if (type === 'tree' && r.hp <= 0) continue;
      if (type === 'rock' && r.hp <= 0) continue;
      const d = Math.hypot(r.x - x, r.y - y);
      if (d < bestD) { bestD = d; best = { kind: type, ref: r, dist: d }; }
    }
  };
  consider(world.trees, 'tree');
  consider(world.rocks, 'rock');
  consider(world.bushes, 'bush');
  consider(world.grass, 'grass');
  return best;
}
