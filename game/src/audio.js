// Tiny synthesized sound effects for Emberwood Vale.
// Everything is a WebAudio oscillator — no audio files, no network.
// The context is created lazily on the first user gesture so browsers
// do not complain about autoplay.

let ctx = null;
let muted = false;

function audioCtx() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  } catch {
    return null;
  }
  return ctx;
}

export function unlockAudio() {
  const c = audioCtx();
  if (c && c.state === 'suspended') c.resume().catch(() => {});
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

export function isMuted() {
  return muted;
}

function tone(freq, dur, type, vol, slideTo) {
  if (muted) return;
  const c = audioCtx();
  if (!c) return;
  try {
    const t0 = c.currentTime;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  } catch {
    // Sound is garnish; a failed blip must never break the game.
  }
}

function twoTones(f1, f2, dur, type, vol, gap = 0.07) {
  tone(f1, dur, type, vol);
  setTimeout(() => tone(f2, dur, type, vol), gap * 1000);
}

export const sfx = {
  chop() { tone(170, 0.09, 'square', 0.12, 90); },
  mine() { tone(240, 0.08, 'square', 0.1, 120); tone(320, 0.05, 'triangle', 0.06); },
  pickup() { twoTones(620, 880, 0.09, 'sine', 0.12); },
  eat() { twoTones(420, 520, 0.08, 'sine', 0.1); },
  craft() { twoTones(520, 780, 0.1, 'triangle', 0.12); },
  fire() { tone(300, 0.25, 'sawtooth', 0.07, 90); tone(520, 0.2, 'sine', 0.08); },
  hurt() { tone(140, 0.22, 'sawtooth', 0.16, 70); },
  wolfHit() { tone(220, 0.1, 'square', 0.12, 130); },
  wolfDie() { tone(320, 0.35, 'sawtooth', 0.1, 60); },
  growl() { tone(85, 0.5, 'sawtooth', 0.09, 55); },
  banner() { twoTones(440, 660, 0.22, 'sine', 0.1, 0.12); },
  dawn() { twoTones(523, 784, 0.25, 'sine', 0.09, 0.14); },
  victory() {
    [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'sine', 0.11), i * 130));
  },
  defeat() {
    [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.32, 'triangle', 0.1), i * 150));
  },
  denied() { tone(160, 0.12, 'square', 0.09, 120); },
  spike() { tone(500, 0.06, 'square', 0.08, 260); },
};
