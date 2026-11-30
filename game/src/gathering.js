// Gathering — the hatchet swing.
// Click (or Space) swings toward the cursor: trees give wood, rocks
// give stone, bushes give berries, grass gives fiber. Wolves in the
// arc take damage too. Every hit pops a floating label and particles.

import {
  ATTACK_RANGE, ATTACK_ARC, ATTACK_COOLDOWN,
  HATCHET_WOLF_DAMAGE,
  TREE_WOOD_HIT, TREE_WOOD_FELL, ROCK_STONE_HIT, ROCK_STONE_BREAK,
} from './config.js';
import { addItem } from './player.js';
import { damageWolf } from './creatures.js';
import { sfx } from './audio.js';

export function startSwing(state, aimAngle) {
  const p = state.player;
  if (p.swing > 0 || p.dead) return;
  p.swing = ATTACK_COOLDOWN;
  p.swingT = ATTACK_COOLDOWN;
  p.facing = aimAngle;
  applySwingHit(state, aimAngle);
}

function inArc(state, tx, ty, aimAngle) {
  const p = state.player;
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d > ATTACK_RANGE + 22) return false;
  let diff = Math.atan2(dy, dx) - aimAngle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return Math.abs(diff) < ATTACK_ARC;
}

function burst(state, x, y, color, n, speed = 120) {
  for (let i = 0; i < n; i++) {
    state.particles.push({
      x, y,
      vx: (Math.random() - 0.5) * speed * 2,
      vy: (Math.random() - 0.5) * speed * 2 - 30,
      life: 0.45, max: 0.45, color, size: 3,
    });
  }
}

function popup(state, x, y, text, color) {
  state.popups.push({ x, y, text, color, t: 0 });
}

function applySwingHit(state, aimAngle) {
  const p = state.player;
  const world = state.world;
  let hitSomething = false;

  // Wolves first — the swing is a weapon before it is a tool.
  for (const w of state.wolves) {
    if (w.dead) continue;
    if (inArc(state, w.x, w.y, aimAngle)) {
      damageWolf(state, w, HATCHET_WOLF_DAMAGE, p.x, p.y);
      burst(state, w.x, w.y - 10, '#ff5a4e', 6);
      hitSomething = true;
    }
  }

  // Trees.
  for (const t of world.trees) {
    if (t.hp <= 0) continue;
    if (inArc(state, t.x, t.y, aimAngle)) {
      t.hp -= 1;
      addItem(p, 'wood', TREE_WOOD_HIT);
      popup(state, t.x, t.y - 40, '+1 Wood', '#d9a05b');
      burst(state, t.x, t.y - 10, '#8a5a2e', 7);
      sfx.chop();
      state.stats.chopped++;
      if (t.hp <= 0) {
        addItem(p, 'wood', TREE_WOOD_FELL);
        popup(state, t.x, t.y - 58, '+2 Wood — tree felled', '#d9a05b');
        burst(state, t.x, t.y, '#6fae4e', 12, 170);
        for (let i = 0; i < 3; i++) {
          world.grass.push({ x: t.x + (Math.random() - 0.5) * 60, y: t.y + (Math.random() - 0.5) * 40, size: 1, sway: Math.random() * 6, taken: false });
        }
      }
      hitSomething = true;
      break;
    }
  }

  // Rocks.
  for (const r of world.rocks) {
    if (r.hp <= 0) continue;
    if (inArc(state, r.x, r.y, aimAngle)) {
      r.hp -= 1;
      addItem(p, 'stone', ROCK_STONE_HIT);
      popup(state, r.x, r.y - 30, '+1 Stone', '#b9b9c0');
      burst(state, r.x, r.y - 8, '#8d8d94', 7);
      sfx.mine();
      state.stats.gathered++;
      if (r.hp <= 0) {
        addItem(p, 'stone', ROCK_STONE_BREAK);
        popup(state, r.x, r.y - 48, '+2 Stone — boulder cracked', '#b9b9c0');
        burst(state, r.x, r.y, '#8d8d94', 12, 170);
      }
      hitSomething = true;
      break;
    }
  }

  // Berry bushes.
  for (const b of world.bushes) {
    if (b.berries <= 0) continue;
    if (inArc(state, b.x, b.y, aimAngle)) {
      b.berries -= 1;
      addItem(p, 'berries', 1);
      popup(state, b.x, b.y - 30, '+1 Berries', '#e26d5a');
      burst(state, b.x, b.y - 12, '#c0392b', 5);
      sfx.pickup();
      state.stats.gathered++;
      if (b.berries <= 0) b.regrow = 90; // berries grow back after 90s
      hitSomething = true;
      break;
    }
  }

  // Fiber grass.
  for (const g of world.grass) {
    if (g.taken) continue;
    if (inArc(state, g.x, g.y, aimAngle)) {
      g.taken = true;
      addItem(p, 'fiber', 1);
      popup(state, g.x, g.y - 22, '+1 Fiber', '#c9b458');
      burst(state, g.x, g.y - 8, '#c9b458', 5);
      sfx.pickup();
      state.stats.gathered++;
      hitSomething = true;
      break;
    }
  }

  // Swinging at nothing still makes a soft whoosh.
  if (!hitSomething) {
    // No sound file; the miss is silent on purpose — the swing arc
    // itself is the feedback.
  }
}

// Per-frame gathering upkeep: stripped berry bushes grow back.
export function updateGathering(state, dt) {
  for (const b of state.world.bushes) {
    if (b.berries < b.maxBerries && b.regrow > 0) {
      b.regrow -= dt;
      if (b.regrow <= 0) b.berries = b.maxBerries;
    }
  }
}

// Nearest interactable hint for the HUD ("Chop tree", "Pick berries"...).
export function gatherHint(state) {
  const p = state.player;
  const world = state.world;
  const near = (list, r, label, ok) => {
    for (const e of list) {
      if (!ok(e)) continue;
      if (Math.hypot(e.x - p.x, e.y - p.y) < r) return label;
    }
    return null;
  };
  return (
    near(world.trees, ATTACK_RANGE + 26, 'Chop tree', (t) => t.hp > 0) ||
    near(world.rocks, ATTACK_RANGE + 26, 'Mine rock', (r) => r.hp > 0) ||
    near(world.bushes, ATTACK_RANGE + 26, 'Pick berries', (b) => b.berries > 0) ||
    near(world.grass, ATTACK_RANGE + 26, 'Gather fiber', (g) => !g.taken) ||
    null
  );
}
