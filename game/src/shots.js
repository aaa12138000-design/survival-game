// Screenshot staging for Emberwood Vale.
// ?shot=title|day|night|build (with ?seed=N) sets up a deterministic
// scene so the parent can capture the same frame every time.
// These are staging helpers only — they reuse the real game state,
// nothing is faked on screen.

import { addItem } from './player.js';

export function shotFromUrl() {
  try {
    const params = new URLSearchParams(window.location.search);
    return params.get('shot');
  } catch {
    return null;
  }
}

// Apply a staged scene to a fresh state. Called once after the state
// is created and before the first frame.
export function applyShot(state, shot) {
  const p = state.player;
  const world = state.world;
  if (shot === 'title') {
    state.mode = 'title';
    return;
  }
  if (shot === 'day') {
    // Midday, day 1: the wayfarer chopping a tree, pockets half full.
    state.mode = 'playing';
    state.day = 1;
    state.dayT = 0.3;
    addItem(p, 'wood', 6);
    addItem(p, 'stone', 3);
    addItem(p, 'fiber', 2);
    addItem(p, 'berries', 4);
    // Stand beside the nearest living tree.
    const tree = world.trees.find((tr) => tr.hp > 0);
    if (tree) {
      p.x = tree.x - 60;
      p.y = tree.y + 20;
      p.facing = Math.atan2(tree.y - p.y, tree.x - p.x);
      p.swing = 0.2;
      p.swingT = 0.38;
    }
    return;
  }
  if (shot === 'night') {
    // Night, day 1: a lit campfire, spikes, wolves closing in.
    state.mode = 'playing';
    state.day = 1;
    state.dayT = 0.8;
    state.weather.rain = false;
    addItem(p, 'wood', 8);
    addItem(p, 'stone', 4);
    addItem(p, 'fiber', 3);
    addItem(p, 'berries', 5);
    addItem(p, 'cooked', 2);
    addItem(p, 'torch', 1);
    p.torchLit = true;
    state.structures.campfires.push({ x: p.x + 60, y: p.y + 40, lit: true, flame: 1.2 });
    state.structures.spikes.push({ x: p.x - 70, y: p.y + 60, hp: 60 });
    state.structures.spikes.push({ x: p.x + 130, y: p.y - 30, hp: 60 });
    // Three wolves at set offsets so the shot is repeatable.
    const offsets = [[-260, -140], [240, -180], [180, 200]];
    offsets.forEach(([dx, dy], i) => {
      state.wolves.push({
        id: 900 + i, x: p.x + dx, y: p.y + dy,
        vx: 0, vy: 0, hp: 30, maxHp: 30, state: 'chase',
        angle: Math.atan2(-dy, -dx),
        attackT: 0, hitT: 0, growlT: 5, wanderT: 0,
        wx: p.x + dx, wy: p.y + dy, dead: false, deathT: 0,
      });
    });
    state.banner('Night 1 — the wolves come out', 'Stay by the fire.');
    // The staged pack is the night's pack: mark dusk as already handled
    // so the clock does not spawn a second pack and a second banner.
    state.spawnedTonight = true;
    state.dayWolvesSpawned = 3;
    return;
  }
  if (shot === 'build') {
    // Day 3 afternoon: camp, spikes and the beacon standing, well stocked.
    state.mode = 'playing';
    state.day = 3;
    state.dayT = 0.42;
    addItem(p, 'wood', 14);
    addItem(p, 'stone', 8);
    addItem(p, 'fiber', 6);
    addItem(p, 'berries', 6);
    addItem(p, 'cooked', 3);
    addItem(p, 'torch', 1);
    state.structures.campfires.push({ x: p.x + 70, y: p.y + 50, lit: true, flame: 2 });
    state.structures.spikes.push({ x: p.x - 80, y: p.y + 70, hp: 60 });
    state.structures.spikes.push({ x: p.x + 150, y: p.y + 80, hp: 60 });
    state.structures.beacon = { x: p.x + 170, y: p.y - 60, lit: false, built: true };
    state.banner('Day 3 — Raise the signal beacon', 'Light it before dawn of Day 4.');
    return;
  }
  // Unknown shot value: plain play.
  state.mode = 'playing';
}
