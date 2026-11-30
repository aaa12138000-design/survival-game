// Grey wolves — the vale's night threat.
// Wolves stalk from the treeline at dusk, circle campfire light, and
// lunge when close. A few bold ones hunt the deep forest by day.
// AI states: spawn -> stalk -> chase -> attack -> (flee fire / die).

import {
  WOLF_HP, WOLF_SPEED, WOLF_STALK_SPEED, WOLF_DAMAGE,
  WOLF_ATTACK_COOLDOWN, WOLF_SIGHT, WOLF_SPAWN_DIST,
  CAMPFIRE_SAFE, WORLD_W, WORLD_H,
} from './config.js';
import { sfx } from './audio.js';
import { addItem, hurtPlayer } from './player.js';

let wolfId = 0;

export function spawnWolf(state, x, y) {
  const w = {
    id: ++wolfId,
    x, y,
    vx: 0, vy: 0,
    hp: WOLF_HP, maxHp: WOLF_HP,
    state: 'stalk',
    angle: 0,
    attackT: 0,
    hitT: 0, // white flash after being hit
    growlT: Math.random() * 2,
    wanderT: 0,
    wx: x, wy: y,
    dead: false,
    deathT: 0,
  };
  state.wolves.push(w);
  return w;
}

// Spawn a pack around the player at a distance, inside the world.
export function spawnPack(state, count) {
  const p = state.player;
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const d = WOLF_SPAWN_DIST + Math.random() * 160;
    const x = Math.max(40, Math.min(WORLD_W - 40, p.x + Math.cos(a) * d));
    const y = Math.max(40, Math.min(WORLD_H - 40, p.y + Math.sin(a) * d));
    spawnWolf(state, x, y);
  }
  if (count > 0) sfx.growl();
}

export function wolvesAlive(state) {
  return state.wolves.filter((w) => !w.dead).length;
}

function nearestFire(state, x, y) {
  let best = Infinity;
  for (const f of state.structures.campfires) {
    if (!f.lit) continue;
    const d = Math.hypot(f.x - x, f.y - y);
    if (d < best) best = d;
  }
  return best;
}

function stepOnSpikes(state, w, dt) {
  for (const s of state.structures.spikes) {
    if (s.hp <= 0) continue;
    if (Math.hypot(s.x - w.x, s.y - w.y) < 30) {
      w.hp -= 26 * dt;
      s.hp -= 14 * dt;
      if (Math.random() < dt * 8) {
        state.particles.push({ x: w.x, y: w.y - 8, vx: (Math.random() - 0.5) * 90, vy: -60, life: 0.4, max: 0.4, color: '#ff5a4e', size: 3 });
        sfx.spike();
      }
      if (w.hp <= 0) killWolf(state, w);
      if (s.hp <= 0) {
        state.popups.push({ x: s.x, y: s.y - 20, text: 'Spikes broken', color: '#c9a227', t: 0 });
      }
    }
  }
}

export function killWolf(state, w) {
  if (w.dead) return;
  w.dead = true;
  w.deathT = 0.6;
  state.stats.wolvesSlain++;
  sfx.wolfDie();
  addItem(state.player, 'berries', 2);
  addItem(state.player, 'fiber', 1);
  state.popups.push({ x: w.x, y: w.y - 24, text: '+2 Berries  +1 Fiber', color: '#c9b458', t: 0 });
  for (let i = 0; i < 10; i++) {
    state.particles.push({
      x: w.x, y: w.y, vx: (Math.random() - 0.5) * 160, vy: (Math.random() - 0.5) * 160 - 40,
      life: 0.5, max: 0.5, color: '#8d8d94', size: 3,
    });
  }
}

export function damageWolf(state, w, dmg, fromX, fromY) {
  if (w.dead) return;
  w.hp -= dmg;
  w.hitT = 0.18;
  // Knockback away from the blow.
  const dx = w.x - fromX;
  const dy = w.y - fromY;
  const d = Math.hypot(dx, dy) || 1;
  w.x += (dx / d) * 16;
  w.y += (dy / d) * 16;
  sfx.wolfHit();
  if (w.hp <= 0) killWolf(state, w);
}

export function updateWolves(state, dt) {
  const p = state.player;
  for (const w of state.wolves) {
    if (w.dead) {
      w.deathT -= dt;
      continue;
    }
    if (w.hitT > 0) w.hitT -= dt;
    if (w.attackT > 0) w.attackT -= dt;
    w.growlT -= dt;
    if (w.growlT <= 0) {
      w.growlT = 4 + Math.random() * 5;
      const d = Math.hypot(w.x - p.x, w.y - p.y);
      if (d < 520) sfx.growl();
    }

    const dx = p.x - w.x;
    const dy = p.y - w.y;
    const dist = Math.hypot(dx, dy) || 1;
    const fireDist = nearestFire(state, w.x, w.y);

    // Fire keeps them out: if too close to a lit campfire, back away.
    let mx = 0;
    let my = 0;
    let speed = 0;
    if (fireDist < CAMPFIRE_SAFE) {
      const fx = nearestFirePos(state, w);
      mx = (w.x - fx.x) / (Math.hypot(w.x - fx.x, w.y - fx.y) || 1);
      my = (w.y - fx.y) / (Math.hypot(w.x - fx.x, w.y - fx.y) || 1);
      speed = WOLF_STALK_SPEED;
      w.state = 'flee';
    } else if (dist < 46) {
      w.state = 'attack';
      if (w.attackT <= 0) {
        w.attackT = WOLF_ATTACK_COOLDOWN;
        hurtPlayer(p, WOLF_DAMAGE, state, 'Mauled by a grey wolf');
        // Lunge shove.
        p.x += (dx / dist) * 10;
        p.y += (dy / dist) * 10;
      }
    } else if (dist < WOLF_SIGHT) {
      w.state = 'chase';
      mx = dx / dist;
      my = dy / dist;
      speed = WOLF_SPEED;
    } else {
      w.state = 'stalk';
      w.wanderT -= dt;
      if (w.wanderT <= 0) {
        w.wanderT = 2 + Math.random() * 2;
        const a = Math.random() * Math.PI * 2;
        w.wx = w.x + Math.cos(a) * 120;
        w.wy = w.y + Math.sin(a) * 120;
      }
      const wdx = w.wx - w.x;
      const wdy = w.wy - w.y;
      const wd = Math.hypot(wdx, wdy);
      if (wd > 12) {
        mx = wdx / wd;
        my = wdy / wd;
        speed = WOLF_STALK_SPEED;
      }
    }

    if (speed > 0) {
      w.x += mx * speed * dt;
      w.y += my * speed * dt;
      w.angle = Math.atan2(my, mx);
    }
    w.x = Math.max(24, Math.min(WORLD_W - 24, w.x));
    w.y = Math.max(24, Math.min(WORLD_H - 24, w.y));

    stepOnSpikes(state, w, dt);
  }
  // Fade out the dead.
  state.wolves = state.wolves.filter((w) => !w.dead || w.deathT > 0);
}

function nearestFirePos(state, w) {
  let best = null;
  let bestD = Infinity;
  for (const f of state.structures.campfires) {
    if (!f.lit) continue;
    const d = Math.hypot(f.x - w.x, f.y - w.y);
    if (d < bestD) { bestD = d; best = f; }
  }
  return best || { x: w.x + 1, y: w.y };
}
