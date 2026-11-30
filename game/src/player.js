// The wayfarer — movement, health, hunger, inventory.
// Movement is WASD/arrows with smooth acceleration; the player is
// blocked by water, trees and rocks, and slowed slightly at night
// when stumbling through the dark without a light.

import {
  PLAYER_SPEED, PLAYER_RADIUS, PLAYER_MAX_HP, PLAYER_MAX_HUNGER,
  HUNGER_DRAIN, STARVE_DAMAGE, HUNGER_EAT_BERRY, HUNGER_EAT_COOKED,
  HP_EAT_COOKED, WORLD_W, WORLD_H, HOTBAR,
} from './config.js';
import { inPond } from './world.js';
import { sfx } from './audio.js';

export function createPlayer(x, y) {
  return {
    x, y,
    vx: 0, vy: 0,
    facing: 0, // aim angle in radians
    moving: false,
    walkPhase: 0,
    hp: PLAYER_MAX_HP,
    hunger: PLAYER_MAX_HUNGER,
    inv: { wood: 0, stone: 0, fiber: 0, berries: 0, cooked: 0, torch: 0 },
    selected: 3, // berries slot by default
    swing: 0, // swing animation timer
    swingT: 0,
    hurtT: 0, // red flash timer after taking damage
    stepT: 0,
    torchLit: false,
    dead: false,
  };
}

export function addItem(player, id, n) {
  player.inv[id] = (player.inv[id] || 0) + n;
}

export function hasItems(player, cost) {
  for (const [id, n] of Object.entries(cost)) {
    if ((player.inv[id] || 0) < n) return false;
  }
  return true;
}

export function takeItems(player, cost) {
  for (const [id, n] of Object.entries(cost)) {
    player.inv[id] = (player.inv[id] || 0) - n;
  }
}

// Eat the selected consumable (berries or cooked food).
export function useSelected(player, state) {
  const item = HOTBAR[player.selected];
  if (!item) return;
  if (item.id === 'berries' && player.inv.berries > 0) {
    player.inv.berries--;
    player.hunger = Math.min(PLAYER_MAX_HUNGER, player.hunger + HUNGER_EAT_BERRY);
    sfx.eat();
    state.popups.push({ x: player.x, y: player.y - 30, text: '+14 food', color: '#7ee787', t: 0 });
  } else if (item.id === 'cooked' && player.inv.cooked > 0) {
    player.inv.cooked--;
    player.hunger = Math.min(PLAYER_MAX_HUNGER, player.hunger + HUNGER_EAT_COOKED);
    player.hp = Math.min(PLAYER_MAX_HP, player.hp + HP_EAT_COOKED);
    sfx.eat();
    state.popups.push({ x: player.x, y: player.y - 30, text: '+34 food  +6 health', color: '#7ee787', t: 0 });
  } else if (item.id === 'torch') {
    if (player.inv.torch > 0) {
      player.torchLit = !player.torchLit;
      sfx.fire();
      state.popups.push({
        x: player.x, y: player.y - 30,
        text: player.torchLit ? 'Torch lit' : 'Torch out',
        color: '#f7c948', t: 0,
      });
    }
  }
}

function collideCircle(player, cx, cy, r) {
  const dx = player.x - cx;
  const dy = player.y - cy;
  const d = Math.hypot(dx, dy);
  const min = r + PLAYER_RADIUS;
  if (d > 0 && d < min) {
    player.x = cx + (dx / d) * min;
    player.y = cy + (dy / d) * min;
  }
}

export function updatePlayer(player, input, world, structures, dt, isNight) {
  // Movement input.
  let mx = 0;
  let my = 0;
  if (input.keys.has('w') || input.keys.has('ArrowUp')) my -= 1;
  if (input.keys.has('s') || input.keys.has('ArrowDown')) my += 1;
  if (input.keys.has('a') || input.keys.has('ArrowLeft')) mx -= 1;
  if (input.keys.has('d') || input.keys.has('ArrowRight')) mx += 1;
  const len = Math.hypot(mx, my);
  if (len > 0) { mx /= len; my /= len; }

  const lightNear = structures.campfires.some((f) => Math.hypot(f.x - player.x, f.y - player.y) < 220);
  const speed = PLAYER_SPEED * (isNight && !player.torchLit && !lightNear ? 0.88 : 1);
  const accel = 1400;
  player.vx += mx * accel * dt;
  player.vy += my * accel * dt;
  // Friction.
  const damp = Math.pow(0.0001, dt);
  player.vx *= damp;
  player.vy *= damp;
  const v = Math.hypot(player.vx, player.vy);
  if (v > speed) {
    player.vx = (player.vx / v) * speed;
    player.vy = (player.vy / v) * speed;
  }

  player.x += player.vx * dt;
  player.y += player.vy * dt;
  player.x = Math.max(24, Math.min(WORLD_W - 24, player.x));
  player.y = Math.max(24, Math.min(WORLD_H - 24, player.y));

  // Pond blocks walking — push back out.
  if (inPond(world, player.x, player.y)) {
    const dx = player.x - world.pond.x;
    const dy = player.y - world.pond.y;
    const nx = dx / (world.pond.rx || 1);
    const ny = dy / (world.pond.ry || 1);
    const d = Math.hypot(nx, ny) || 1;
    const push = 1.02;
    player.x = world.pond.x + (nx / d) * world.pond.rx * push;
    player.y = world.pond.y + (ny / d) * world.pond.ry * push;
  }

  // Solid obstacles.
  for (const t of world.trees) if (t.hp > 0) collideCircle(player, t.x, t.y, 15 * t.size);
  for (const r of world.rocks) if (r.hp > 0) collideCircle(player, r.x, r.y, 20 * r.size);

  player.moving = v > 30;
  if (player.moving) {
    player.walkPhase += dt * 11;
    player.stepT -= dt;
    if (player.stepT <= 0) {
      player.stepT = 0.34;
    }
  }

  // Hunger and starvation.
  player.hunger = Math.max(0, player.hunger - HUNGER_DRAIN * dt);
  if (player.hunger <= 0) {
    player.hp -= STARVE_DAMAGE * dt;
  }
  if (player.hurtT > 0) player.hurtT -= dt;
  if (player.swing > 0) player.swing -= dt;

  if (player.hp <= 0 && !player.dead) {
    player.hp = 0;
    player.dead = true;
  }
}

export function hurtPlayer(player, dmg, state, cause) {
  if (player.dead || player.hurtT > 0.25) return;
  player.hp -= dmg;
  player.hurtT = 0.6;
  state.shake = Math.min(14, state.shake + 7);
  sfx.hurt();
  state.popups.push({ x: player.x, y: player.y - 34, text: `-${dmg}`, color: '#ff6b5e', t: 0 });
  if (player.hp <= 0) {
    player.hp = 0;
    player.dead = true;
    state.deathCause = cause || 'Taken by the vale';
  }
}
