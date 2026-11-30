// Seeded random numbers for Emberwood Vale.
// One tiny deterministic generator (mulberry32) so the same seed always
// grows the same vale — screenshots and replays stay reproducible.

export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Integer in [min, max] inclusive.
export function int(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

// Float in [min, max).
export function range(rng, min, max) {
  return min + rng() * (max - min);
}

// Pick one element of an array.
export function pick(rng, arr) {
  return arr[Math.floor(rng() * arr.length)];
}

// A stable hash of a string, so a named seed still maps to one number.
export function hashSeed(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

// Parse ?seed= from the page URL; fall back to the default seed.
export function seedFromUrl(fallback = 20261130) {
  try {
    const params = new URLSearchParams(window.location.search);
    const raw = params.get('seed');
    if (raw === null || raw === '') return fallback;
    const n = Number(raw);
    if (Number.isFinite(n)) return n >>> 0;
    return hashSeed(raw);
  } catch {
    return fallback;
  }
}
