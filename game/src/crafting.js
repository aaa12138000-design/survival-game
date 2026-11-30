// Crafting and structures — campfires, torches, spikes, the beacon.
// Recipes live in config.js; this module checks costs, pays them,
// places structures, cooks food, and lights the beacon.

import { RECIPES, CAMPFIRE_LIGHT, BEACON_LIGHT } from './config.js';
import { hasItems, takeItems, addItem } from './player.js';
import { sfx } from './audio.js';

export function createStructures() {
  return {
    campfires: [], // {x, y, lit, flame}
    spikes: [], // {x, y, hp}
    beacon: null, // {x, y, lit, built}
  };
}

export function nearCampfire(state, dist = 130) {
  const p = state.player;
  return state.structures.campfires.some(
    (f) => f.lit && Math.hypot(f.x - p.x, f.y - p.y) < dist,
  );
}

export function nearestBeacon(state, dist = 110) {
  const p = state.player;
  const b = state.structures.beacon;
  if (!b) return null;
  return Math.hypot(b.x - p.x, b.y - p.y) < dist ? b : null;
}

// Try to craft a recipe by id. Returns a message for the HUD.
export function craft(state, recipeId) {
  const p = state.player;
  const recipe = RECIPES.find((r) => r.id === recipeId);
  if (!recipe) return null;
  if (recipe.needsFire && !nearCampfire(state, 150)) {
    sfx.denied();
    return 'You need a lit campfire nearby to cook.';
  }
  if (!hasItems(p, recipe.cost)) {
    sfx.denied();
    const missing = Object.entries(recipe.cost)
      .filter(([id, n]) => (p.inv[id] || 0) < n)
      .map(([id, n]) => `${n - (p.inv[id] || 0)} more ${id}`)
      .join(', ');
    return `Not enough: ${missing}.`;
  }
  takeItems(p, recipe.cost);

  if (recipe.id === 'campfire') {
    state.structures.campfires.push({ x: p.x + 46, y: p.y + 30, lit: true, flame: 0 });
    sfx.fire();
    state.stats.crafted++;
    return 'Campfire lit — the dark keeps its distance.';
  }
  if (recipe.id === 'torch') {
    addItem(p, 'torch', 1);
    p.torchLit = true;
    sfx.craft();
    state.stats.crafted++;
    return 'Torch crafted and lit.';
  }
  if (recipe.id === 'cooked') {
    addItem(p, 'cooked', 1);
    sfx.craft();
    state.stats.crafted++;
    return 'Berries cooked — much more filling now.';
  }
  if (recipe.id === 'spikes') {
    state.structures.spikes.push({ x: p.x + 52, y: p.y + 26, hp: 60 });
    sfx.craft();
    state.stats.crafted++;
    return 'Wooden spikes set — wolves will regret them.';
  }
  if (recipe.id === 'beacon') {
    if (state.structures.beacon) {
      // Refund — only one beacon.
      for (const [id, n] of Object.entries(recipe.cost)) addItem(p, id, n);
      sfx.denied();
      return 'The beacon already stands.';
    }
    state.structures.beacon = { x: p.x + 60, y: p.y - 10, lit: false, built: true };
    sfx.craft();
    state.stats.crafted++;
    return 'Signal beacon built. Light it before dawn of Day 4!';
  }
  return null;
}

// Light the beacon with E when standing beside it.
export function tryLightBeacon(state) {
  const b = nearestBeacon(state, 120);
  if (!b) return null;
  if (b.lit) return 'The beacon already burns.';
  b.lit = true;
  sfx.fire();
  state.banner('Beacon lit!', 'Hold on until dawn of Day 4 — rescue is coming.');
  return 'Beacon lit! Survive until dawn of Day 4.';
}

// Cook at a campfire with E when standing close and carrying berries.
export function tryCookAtFire(state) {
  const p = state.player;
  if (!nearCampfire(state, 130)) return null;
  if ((p.inv.berries || 0) < 2) return null;
  return craft(state, 'cooked');
}

// Campfire flames flicker; spikes decay when broken; beacon light.
export function updateStructures(state, dt) {
  for (const f of state.structures.campfires) {
    f.flame += dt * 9;
  }
  state.structures.spikes = state.structures.spikes.filter((s) => s.hp > 0);
}

// Light sources for the night renderer: {x, y, radius, color}.
export function lightSources(state) {
  const lights = [];
  for (const f of state.structures.campfires) {
    if (f.lit) lights.push({ x: f.x, y: f.y, r: CAMPFIRE_LIGHT, warm: true });
  }
  const p = state.player;
  if (p.torchLit && p.inv.torch > 0) {
    lights.push({ x: p.x, y: p.y, r: 115, warm: true });
  }
  const b = state.structures.beacon;
  if (b && b.lit) lights.push({ x: b.x, y: b.y, r: BEACON_LIGHT, warm: true });
  return lights;
}
