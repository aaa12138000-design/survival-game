// Emberwood Vale — game loop, state machine, day/night clock.
// Modes: title -> playing -> paused -> gameover / victory.
// The loop is the only place that knows about modes; the other
// modules only know how to update their own slice of the state.

import {
  VIEW_W, VIEW_H, DAY_LENGTH, WIN_DAY,
  DUSK_START, NIGHT_START, DAWN_START, WORLD_W, WORLD_H,
} from './config.js';
import { seedFromUrl } from './random.js';
import { generateWorld } from './world.js';
import { createPlayer, updatePlayer, useSelected } from './player.js';
import { spawnPack, updateWolves, wolvesAlive } from './creatures.js';
import { startSwing, gatherHint, updateGathering } from './gathering.js';
import {
  createStructures, craft, nearCampfire, nearestBeacon,
  tryLightBeacon, tryCookAtFire, updateStructures,
} from './crafting.js';
import { createInput, drainPressed, drainClick } from './input.js';
import { sfx, unlockAudio } from './audio.js';
import { render } from './render.js';
import {
  drawHud, drawTitle, drawPaused, drawGameOver, drawVictory,
  craftPanelRects,
} from './hud.js';
import { shotFromUrl, applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

export function createState(seed) {
  const world = generateWorld(seed);
  const state = {
    seed,
    mode: 'title',
    time: 0, // wall-clock time since load (drives animations)
    playTime: 0, // seconds spent actually playing
    day: 1,
    dayT: 0.08, // start just after dawn
    world,
    player: createPlayer(WORLD_W / 2, WORLD_H / 2),
    wolves: [],
    structures: createStructures(),
    particles: [],
    popups: [],
    banners: [],
    camera: { x: WORLD_W / 2 - VIEW_W / 2, y: WORLD_H / 2 - VIEW_H / 2 },
    shake: 0,
    craftOpen: false,
    toast: '',
    toastT: 0,
    gatherHint: '',
    nearFire: false,
    nearFireMsg: '',
    nearBeaconMsg: '',
    deathCause: '',
    stats: { chopped: 0, gathered: 0, wolvesSlain: 0, crafted: 0 },
    weather: { rain: false, drops: [] },
    spawnedTonight: false,
    dayWolvesSpawned: 0,
    won: false,
    banner(title, sub) {
      // Uses `this` on purpose: startGame() copies a fresh state's fields
      // onto the live state object, so the banner must land on whichever
      // object it is called on, not the one it was created with.
      this.banners.push({ title, sub: sub || '', t: 0, life: 3.2 });
    },
  };
  return state;
}

const seed = seedFromUrl();
const state = createState(seed);
const input = createInput(canvas);

// Screenshot staging, if ?shot= is present.
const shot = shotFromUrl();
if (shot) applyShot(state, shot);

function isNight() {
  return state.dayT >= NIGHT_START && state.dayT < DAWN_START;
}

function aimAngle() {
  const cam = state.camera;
  const wx = input.mouse.x + cam.x;
  const wy = input.mouse.y + cam.y;
  return Math.atan2(wy - state.player.y, wx - state.player.x);
}

function showToast(msg) {
  state.toast = msg;
  state.toastT = 3;
}

function startGame() {
  const fresh = createState(state.seed);
  // Keep the same canvas/input bindings; copy fresh fields over.
  Object.keys(fresh).forEach((k) => { state[k] = fresh[k]; });
  state.mode = 'playing';
  state.banner('Day 1 — Emberwood Vale', 'Gather wood and stone before nightfall.');
  unlockAudio();
  sfx.dawn();
}

function updateCamera(dt) {
  const p = state.player;
  const tx = p.x - VIEW_W / 2;
  const ty = p.y - VIEW_H / 2;
  const k = 1 - Math.pow(0.001, dt);
  state.camera.x += (tx - state.camera.x) * k;
  state.camera.y += (ty - state.camera.y) * k;
  state.camera.x = Math.max(-60, Math.min(WORLD_W - VIEW_W + 60, state.camera.x));
  state.camera.y = Math.max(-60, Math.min(WORLD_H - VIEW_H + 60, state.camera.y));
}

function updateClock(dt) {
  state.dayT += dt / DAY_LENGTH;
  if (state.dayT >= 1) {
    state.dayT -= 1;
    state.day += 1;
    state.spawnedTonight = false;
    state.dayWolvesSpawned = 0;
    if (state.day === WIN_DAY) {
      const beacon = state.structures.beacon;
      if (beacon && beacon.lit) {
        state.mode = 'victory';
        state.won = true;
        sfx.victory();
        return;
      }
      state.mode = 'gameover';
      state.deathCause = 'Dawn of Day 4 — no signal burned, and the rescue sailed on.';
      sfx.defeat();
      return;
    }
    state.banner(`Day ${state.day}`, dayBannerSub(state.day));
    sfx.dawn();
  }
  // Dusk: the pack arrives.
  if (!state.spawnedTonight && state.dayT >= DUSK_START) {
    state.spawnedTonight = true;
    const count = Math.min(2 + state.day, 6);
    spawnPack(state, count);
    state.dayWolvesSpawned = count;
    state.banner(`Night ${state.day} — the wolves come out`, 'Stay by the fire. Spikes bite back.');
    sfx.banner();
  }
  // A couple of bold wolves in the deep forest by day.
  if (state.dayT > 0.25 && state.dayT < DUSK_START && wolvesAlive(state) === 0 && state.dayWolvesSpawned === 0 && Math.random() < dt * 0.02) {
    spawnPack(state, 1);
  }
}

function dayBannerSub(day) {
  if (day === 2) return 'Build a campfire, cook what you find.';
  if (day === 3) return 'Raise the signal beacon.';
  return 'Gather wood and stone before nightfall.';
}

function updateWeather(dt) {
  // Day 2 brings a light rain shower; otherwise dry.
  const wantRain = state.day === 2 && state.dayT > 0.2 && state.dayT < 0.5;
  state.weather.rain = wantRain;
  if (wantRain) {
    if (state.weather.drops.length < 90) {
      state.weather.drops.push({
        x: state.camera.x + Math.random() * (VIEW_W + 100),
        y: state.camera.y + Math.random() * VIEW_H,
      });
    }
    for (const d of state.weather.drops) {
      d.y += 520 * dt;
      d.x -= 60 * dt;
      if (d.y > state.camera.y + VIEW_H + 20) {
        d.y = state.camera.y - 20;
        d.x = state.camera.x + Math.random() * (VIEW_W + 100);
      }
    }
  } else {
    state.weather.drops = [];
  }
}

function updateFx(dt) {
  for (const pt of state.particles) {
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 260 * dt;
    pt.life -= dt;
  }
  state.particles = state.particles.filter((pt) => pt.life > 0);
  for (const pop of state.popups) pop.t += dt;
  state.popups = state.popups.filter((pop) => pop.t < 1.1);
  for (const b of state.banners) {
    b.t += dt;
    b.life -= dt;
  }
  state.banners = state.banners.filter((b) => b.life > 0);
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 30);
  if (state.toastT > 0) state.toastT -= dt;
}

function handlePlayingInput(dt) {
  const p = state.player;
  const pressed = drainPressed(input);
  for (const k of pressed) {
    if (k === 'Escape') {
      state.mode = 'paused';
      state.craftOpen = false;
      return;
    }
    if (k === 'c' || k === 'Tab') {
      state.craftOpen = !state.craftOpen;
      return;
    }
    if (state.craftOpen) {
      const idx = ['1', '2', '3', '4', '5'].indexOf(k);
      if (idx >= 0) {
        const recipe = ['campfire', 'torch', 'cooked', 'spikes', 'beacon'][idx];
        const msg = craft(state, recipe);
        if (msg) showToast(msg);
        return;
      }
      continue;
    }
    if (k === ' ') {
      startSwing(state, p.facing);
    }
    if (k === 'e') {
      const beaconMsg = tryLightBeacon(state);
      if (beaconMsg) { showToast(beaconMsg); continue; }
      const cookMsg = tryCookAtFire(state);
      if (cookMsg) { showToast(cookMsg); continue; }
      useSelected(p, state);
    }
    if (k >= '1' && k <= '6') {
      const idx = Number(k) - 1;
      if (p.selected === idx) useSelected(p, state);
      else p.selected = idx;
    }
  }

  // Mouse aim follows the cursor; click swings the hatchet.
  p.facing = aimAngle();
  const click = drainClick(input);
  if (click) {
    unlockAudio();
    if (state.craftOpen) {
      const { rects } = craftPanelRects(state);
      const hit = rects.find((r) => click.x >= r.x && click.x <= r.x + r.w && click.y >= r.y && click.y <= r.y + r.h);
      if (hit) {
        const msg = craft(state, hit.id);
        if (msg) showToast(msg);
      } else {
        state.craftOpen = false;
      }
      return;
    }
    startSwing(state, aimAngle());
  }
  // Holding the mouse button keeps swinging.
  if (input.mouse.down && !state.craftOpen) {
    startSwing(state, aimAngle());
  }

  // Context hints for the HUD.
  state.gatherHint = gatherHint(state);
  state.nearFire = nearCampfire(state, 150);
  state.nearFireMsg = state.nearFire && p.inv.berries >= 2
    ? 'Press E to cook berries at the fire'
    : '';
  const beacon = nearestBeacon(state, 120);
  state.nearBeaconMsg = beacon && !beacon.lit
    ? 'Press E to light the signal beacon'
    : beacon && beacon.lit
      ? 'Beacon lit — survive until dawn of Day 4'
      : '';
}

function updatePlaying(dt) {
  state.playTime += dt;
  updateClock(dt);
  if (state.mode !== 'playing') return;
  updateWeather(dt);
  updatePlayer(state.player, input, state.world, state.structures, dt, isNight());
  handlePlayingInput(dt);
  updateWolves(state, dt);
  updateStructures(state, dt);
  updateGathering(state, dt);
  updateCamera(dt);
  updateFx(dt);
  if (state.player.dead && state.mode === 'playing') {
    if (!state.deathCause) state.deathCause = 'Hunger took you in the end.';
    state.mode = 'gameover';
    sfx.defeat();
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  state.time += dt;

  if (state.mode === 'title') {
    const click = drainClick(input);
    const pressed = drainPressed(input);
    if (click || pressed.length > 0) {
      unlockAudio();
      startGame();
    }
  } else if (state.mode === 'playing') {
    updatePlaying(dt);
  } else if (state.mode === 'paused') {
    const pressed = drainPressed(input);
    const click = drainClick(input);
    if (pressed.includes('Escape') || pressed.includes('p') || click) {
      state.mode = 'playing';
    }
  } else if (state.mode === 'gameover' || state.mode === 'victory') {
    const click = drainClick(input);
    const pressed = drainPressed(input);
    if (click || pressed.includes('r') || pressed.includes('Enter') || pressed.includes(' ')) {
      startGame();
    }
  }

  // Always render the world behind the screens.
  render(ctx, state);
  if (state.mode === 'playing' || state.mode === 'paused') drawHud(ctx, state);
  if (state.mode === 'title') drawTitle(ctx, state);
  if (state.mode === 'paused') drawPaused(ctx);
  if (state.mode === 'gameover') drawGameOver(ctx, state);
  if (state.mode === 'victory') drawVictory(ctx, state);

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
