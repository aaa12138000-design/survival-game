// Emberwood Vale — tuning constants.
// Every number the game balances on lives here so the feel can be
// adjusted in one place. No imports; every other module reads from here.

export const VIEW_W = 1280;
export const VIEW_H = 720;

export const WORLD_W = 3400;
export const WORLD_H = 2600;

export const DAY_LENGTH = 150; // seconds per full day/night cycle
export const WIN_DAY = 4; // dawn of day 4 is the rescue

export const PLAYER_SPEED = 215;
export const PLAYER_RADIUS = 16;
export const PLAYER_MAX_HP = 100;
export const PLAYER_MAX_HUNGER = 100;

export const HUNGER_DRAIN = 0.34; // hunger points lost per second
export const STARVE_DAMAGE = 2.2; // hp lost per second while hunger is 0
export const HUNGER_EAT_BERRY = 14;
export const HUNGER_EAT_COOKED = 34;
export const HP_EAT_COOKED = 6;

export const ATTACK_RANGE = 82;
export const ATTACK_ARC = 1.05; // half-angle in radians around the aim
export const ATTACK_COOLDOWN = 0.38;
export const ATTACK_DAMAGE = 12;
export const HATCHET_WOLF_DAMAGE = 15;

export const CAMPFIRE_LIGHT = 200;
export const CAMPFIRE_SAFE = 215; // wolves will not step inside this
export const TORCH_LIGHT = 115;
export const BEACON_LIGHT = 260;

export const WOLF_HP = 30;
export const WOLF_SPEED = 132;
export const WOLF_STALK_SPEED = 62;
export const WOLF_DAMAGE = 9;
export const WOLF_ATTACK_COOLDOWN = 1.25;
export const WOLF_SIGHT = 320;
export const WOLF_SPAWN_DIST = 620;

// Day fractions (dayT runs 0..1 across one day)
export const DAY_START = 0.0;
export const DUSK_START = 0.55;
export const NIGHT_START = 0.66;
export const DAWN_START = 0.94;

// Resource tuning
export const TREE_HP = 3;
export const ROCK_HP = 3;
export const BUSH_BERRIES = 3;
export const TREE_WOOD_HIT = 1;
export const TREE_WOOD_FELL = 2;
export const ROCK_STONE_HIT = 1;
export const ROCK_STONE_BREAK = 2;

// Crafting recipes. cost is paid from the inventory; needsFire means
// the player must be standing near a lit campfire.
export const RECIPES = [
  { id: 'campfire', name: 'Campfire', hint: 'Light to hold the dark back', cost: { wood: 5, stone: 3 }, key: '1' },
  { id: 'torch', name: 'Torch', hint: 'A small light to carry', cost: { wood: 1, fiber: 1 }, key: '2' },
  { id: 'cooked', name: 'Cook Berries', hint: 'Needs a lit campfire nearby', cost: { berries: 2 }, key: '3', needsFire: true, yields: { cooked: 1 } },
  { id: 'spikes', name: 'Wooden Spikes', hint: 'Hurts wolves that step on them', cost: { wood: 4 }, key: '4' },
  { id: 'beacon', name: 'Signal Beacon', hint: 'Light it before dawn of Day 4', cost: { wood: 12, stone: 6, fiber: 4 }, key: '5' },
];

export const HOTBAR = [
  { id: 'wood', label: 'Wood', color: '#8a5a2e' },
  { id: 'stone', label: 'Stone', color: '#8d8d94' },
  { id: 'fiber', label: 'Fiber', color: '#c9b458' },
  { id: 'berries', label: 'Berries', color: '#c0392b' },
  { id: 'cooked', label: 'Cooked', color: '#e67e22' },
  { id: 'torch', label: 'Torch', color: '#f39c12' },
];

export const OBJECTIVES = [
  'Day 1 — Gather wood and stone before nightfall',
  'Day 2 — Build a campfire, cook what you find',
  'Day 3 — Raise the signal beacon',
  'Day 4 — Dawn comes. Light the beacon and be rescued',
];
