// Renderer for Emberwood Vale — canvas shapes only, no image files.
// Draws the ground, pond, ruins, resources, structures, player,
// wolves, particles, then the day/night lighting pass and weather.
// Everything is painted in world space through the camera.

import { VIEW_W, VIEW_H, DUSK_START, NIGHT_START, DAWN_START, WORLD_W, WORLD_H } from './config.js';
import { lightSources } from './crafting.js';

let lightCanvas = null;

function getLightCanvas() {
  if (!lightCanvas) {
    lightCanvas = document.createElement('canvas');
    lightCanvas.width = VIEW_W;
    lightCanvas.height = VIEW_H;
  }
  return lightCanvas;
}

// 0 = full day, 1 = deepest night.
export function darknessAt(dayT) {
  if (dayT < DUSK_START) return 0;
  if (dayT < NIGHT_START) return ((dayT - DUSK_START) / (NIGHT_START - DUSK_START)) * 0.45;
  if (dayT < DAWN_START) return 0.45 + ((dayT - NIGHT_START) / (DAWN_START - NIGHT_START)) * 0.4;
  return 0.85 * (1 - (dayT - DAWN_START) / (1 - DAWN_START));
}

function skyTint(ctx, dayT) {
  if (dayT >= DUSK_START && dayT < NIGHT_START) {
    const f = (dayT - DUSK_START) / (NIGHT_START - DUSK_START);
    ctx.fillStyle = `rgba(230, 120, 50, ${0.1 * f})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  } else if (dayT >= NIGHT_START) {
    ctx.fillStyle = 'rgba(30, 50, 110, 0.08)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
}

export function render(ctx, state) {
  const cam = state.camera;
  const p = state.player;
  const world = state.world;
  const t = state.time;

  ctx.save();
  // Screen shake on hurt.
  if (state.shake > 0.2) {
    ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
  }
  ctx.translate(-cam.x, -cam.y);

  drawGround(ctx, state, world);
  drawPond(ctx, world, t);
  drawRuins(ctx, world);
  drawGrassAndFlowers(ctx, state, world, t);
  drawBushes(ctx, world);
  drawRocks(ctx, world);
  drawSpikes(ctx, state);
  drawCampfires(ctx, state, t);
  drawBeacon(ctx, state, t);
  drawTrees(ctx, world, t);
  drawWolves(ctx, state, t);
  drawPlayer(ctx, state, t);
  drawParticles(ctx, state);
  drawPopups(ctx, state);
  ctx.restore();

  // Clouds drift over everything, soft shadows on the ground.
  drawCloudShadows(ctx, state);

  // Sky tint, then the darkness + light pass.
  skyTint(ctx, state.dayT);
  drawLighting(ctx, state);

  // Weather on top of the light.
  if (state.weather.rain) drawRain(ctx, state, t);

  // Night vignette.
  const dark = darknessAt(state.dayT);
  if (dark > 0.25) {
    const g = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.35, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.85);
    g.addColorStop(0, 'rgba(0,0,10,0)');
    g.addColorStop(1, `rgba(0,0,10,${0.35 * dark})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }

  // Hurt flash.
  if (p.hurtT > 0) {
    ctx.fillStyle = `rgba(200, 30, 20, ${Math.min(0.28, p.hurtT * 0.35)})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
}

// ---------- ground ----------

function drawGround(ctx, state, world) {
  const cam = state.camera;
  ctx.fillStyle = '#5d7a3a';
  ctx.fillRect(cam.x - 40, cam.y - 40, VIEW_W + 80, VIEW_H + 80);
  for (const patch of world.groundPatches) {
    if (patch.x + patch.r < cam.x || patch.x - patch.r > cam.x + VIEW_W) continue;
    if (patch.y + patch.r < cam.y || patch.y - patch.r > cam.y + VIEW_H) continue;
    ctx.fillStyle = patch.tone === 'dark' ? `rgba(52, 84, 32, ${patch.a})` : `rgba(140, 170, 80, ${patch.a})`;
    ctx.beginPath();
    ctx.ellipse(patch.x, patch.y, patch.r, patch.r * 0.62, 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  // World edge: darker forest wall.
  ctx.strokeStyle = 'rgba(30, 50, 24, 0.9)';
  ctx.lineWidth = 26;
  ctx.strokeRect(8, 8, WORLD_W - 16, WORLD_H - 16);
}

function drawPond(ctx, world, t) {
  const pond = world.pond;
  ctx.save();
  ctx.fillStyle = '#3f7d9e';
  ctx.beginPath();
  ctx.ellipse(pond.x, pond.y, pond.rx, pond.ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5b9db8';
  ctx.beginPath();
  ctx.ellipse(pond.x - 30, pond.y - 20, pond.rx * 0.7, pond.ry * 0.55, 0, 0, Math.PI * 2);
  ctx.fill();
  // Ripples.
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const ph = (t * 0.25 + i / 3) % 1;
    ctx.beginPath();
    ctx.ellipse(pond.x + 40, pond.y + 10, pond.rx * 0.25 * ph + 12, pond.ry * 0.25 * ph + 8, 0, 0, Math.PI * 2);
    ctx.globalAlpha = 0.35 * (1 - ph);
    ctx.stroke();
  }
  ctx.restore();
}

function drawRuins(ctx, world) {
  for (const r of world.ruins) {
    ctx.save();
    ctx.translate(r.x, r.y);
    // Broken ring of stones.
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      if (((i * 7 + Math.floor(r.broken * 10)) % 9) === 4) continue; // the gap
      const sx = Math.cos(a) * r.r;
      const sy = Math.sin(a) * r.r * 0.7;
      ctx.fillStyle = '#9a9a92';
      ctx.strokeStyle = '#6d6d66';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(sx, sy, 13, 9, a, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    // Mossy centre stone.
    ctx.fillStyle = '#7d8a5a';
    ctx.beginPath();
    ctx.ellipse(0, 0, 18, 12, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawGrassAndFlowers(ctx, state, world, t) {
  const cam = state.camera;
  ctx.lineWidth = 2;
  for (const g of world.grass) {
    if (g.taken) continue;
    if (g.x < cam.x - 30 || g.x > cam.x + VIEW_W + 30) continue;
    if (g.y < cam.y - 30 || g.y > cam.y + VIEW_H + 30) continue;
    const sway = Math.sin(t * 1.4 + g.sway) * 2.5;
    ctx.strokeStyle = '#7ba24a';
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(g.x + i * 5, g.y);
      ctx.quadraticCurveTo(g.x + i * 6 + sway, g.y - 8, g.x + i * 4 + sway * 1.6, g.y - 15 * g.size);
      ctx.stroke();
    }
  }
  for (const f of world.flowers) {
    if (f.x < cam.x - 10 || f.x > cam.x + VIEW_W + 10) continue;
    if (f.y < cam.y - 10 || f.y > cam.y + VIEW_H + 10) continue;
    ctx.fillStyle = f.color;
    ctx.beginPath();
    ctx.arc(f.x, f.y, 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBushes(ctx, world) {
  for (const b of world.bushes) {
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath();
    ctx.ellipse(2, 6, 26 * b.size, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3f6b2e';
    ctx.beginPath();
    ctx.arc(-10, -4, 13 * b.size, 0, Math.PI * 2);
    ctx.arc(8, -8, 14 * b.size, 0, Math.PI * 2);
    ctx.arc(12, 2, 11 * b.size, 0, Math.PI * 2);
    ctx.fill();
    // Berries still on the bush.
    ctx.fillStyle = '#c0392b';
    for (let i = 0; i < b.berries; i++) {
      const a = i * 2.1;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 12, -6 + Math.sin(a) * 6, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawRocks(ctx, world) {
  for (const r of world.rocks) {
    if (r.hp <= 0) continue;
    ctx.save();
    ctx.translate(r.x, r.y);
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.beginPath();
    ctx.ellipse(2, 8, 24 * r.size, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    const shade = Math.floor(141 * r.tone);
    ctx.fillStyle = `rgb(${shade}, ${shade}, ${shade + 8})`;
    ctx.strokeStyle = '#5d5d66';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-22 * r.size, 6);
    ctx.lineTo(-12 * r.size, -16 * r.size);
    ctx.lineTo(8 * r.size, -18 * r.size);
    ctx.lineTo(22 * r.size, 2);
    ctx.lineTo(10 * r.size, 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Cracks show how much mining is left.
    ctx.strokeStyle = 'rgba(60,60,66,0.7)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 3 - r.hp; i++) {
      ctx.beginPath();
      ctx.moveTo(-8 + i * 8, -14);
      ctx.lineTo(-4 + i * 8, -2);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawTrees(ctx, world, t) {
  // Painter's order: far trees first by y so nearer trunks overlap.
  const list = world.trees.filter((tr) => tr.hp > 0).sort((a, b) => a.y - b.y);
  for (const tr of list) {
    ctx.save();
    ctx.translate(tr.x, tr.y);
    const sway = Math.sin(t * 0.9 + tr.sway) * 0.02;
    ctx.rotate(sway);
    const s = tr.size;
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.ellipse(4, 4, 26 * s, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    // Trunk.
    ctx.fillStyle = '#6b4423';
    ctx.fillRect(-4 * s, -14 * s, 8 * s, 18 * s);
    if (tr.kind === 'pine') {
      ctx.fillStyle = `rgb(${Math.floor(46 * tr.shade)}, ${Math.floor(96 * tr.shade)}, ${Math.floor(52 * tr.shade)})`;
      for (let i = 0; i < 3; i++) {
        const w = (34 - i * 8) * s;
        const y = -14 * s - i * 16 * s;
        ctx.beginPath();
        ctx.moveTo(-w / 2, y + 12 * s);
        ctx.lineTo(0, y - 8 * s);
        ctx.lineTo(w / 2, y + 12 * s);
        ctx.closePath();
        ctx.fill();
      }
    } else {
      ctx.fillStyle = `rgb(${Math.floor(84 * tr.shade)}, ${Math.floor(130 * tr.shade)}, ${Math.floor(58 * tr.shade)})`;
      ctx.beginPath();
      ctx.arc(-12 * s, -26 * s, 17 * s, 0, Math.PI * 2);
      ctx.arc(10 * s, -30 * s, 19 * s, 0, Math.PI * 2);
      ctx.arc(0, -42 * s, 18 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgb(${Math.floor(104 * tr.shade)}, ${Math.floor(152 * tr.shade)}, ${Math.floor(72 * tr.shade)})`;
      ctx.beginPath();
      ctx.arc(-6 * s, -34 * s, 10 * s, 0, Math.PI * 2);
      ctx.fill();
    }
    // Chop marks.
    if (tr.hp < tr.maxHp) {
      ctx.strokeStyle = '#3d2c14';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-6, -6);
      ctx.lineTo(4, -2);
      ctx.stroke();
    }
    ctx.restore();
  }
  // Fallen stumps.
  for (const tr of world.trees) {
    if (tr.hp > 0) continue;
    ctx.save();
    ctx.translate(tr.x, tr.y);
    ctx.fillStyle = '#7a5230';
    ctx.beginPath();
    ctx.ellipse(0, 2, 14 * tr.size, 8 * tr.size, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c9a06a';
    ctx.beginPath();
    ctx.ellipse(0, 0, 10 * tr.size, 6 * tr.size, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawSpikes(ctx, state) {
  for (const s of state.structures.spikes) {
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.beginPath();
    ctx.ellipse(0, 4, 18, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#7a5230';
    ctx.fillStyle = '#a97c46';
    ctx.lineWidth = 2;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 11 - 4, 6);
      ctx.lineTo(i * 11, -16);
      ctx.lineTo(i * 11 + 4, 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawCampfires(ctx, state, t) {
  for (const f of state.structures.campfires) {
    ctx.save();
    ctx.translate(f.x, f.y);
    // Stone ring.
    ctx.fillStyle = '#8d8d94';
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 16, Math.sin(a) * 10, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    // Logs.
    ctx.strokeStyle = '#6b4423';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(-10, 4); ctx.lineTo(10, -4); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(10, 4); ctx.lineTo(-10, -4); ctx.stroke();
    if (f.lit) {
      const flick = Math.sin(f.flame * 2.3) * 2 + Math.sin(f.flame * 5.1) * 1.2;
      const glow = ctx.createRadialGradient(0, -6, 2, 0, -6, 46);
      glow.addColorStop(0, 'rgba(255, 190, 80, 0.55)');
      glow.addColorStop(1, 'rgba(255, 120, 30, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, -6, 46, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f39c12';
      ctx.beginPath();
      ctx.ellipse(0, -10, 8 + flick * 0.4, 14 + flick, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffe9a8';
      ctx.beginPath();
      ctx.ellipse(0, -8, 4, 8 + flick * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawBeacon(ctx, state, t) {
  const b = state.structures.beacon;
  if (!b) return;
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(0, 6, 30, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  // Timber tower.
  ctx.strokeStyle = '#6b4423';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(-14, 4); ctx.lineTo(-6, -52);
  ctx.moveTo(14, 4); ctx.lineTo(6, -52);
  ctx.moveTo(-10, -24); ctx.lineTo(10, -24);
  ctx.moveTo(-12, -40); ctx.lineTo(12, -40);
  ctx.stroke();
  // Pyre on top.
  ctx.fillStyle = '#8a5a2e';
  ctx.beginPath();
  ctx.ellipse(0, -54, 18, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  if (b.lit) {
    const flick = Math.sin(t * 7) * 3;
    const glow = ctx.createRadialGradient(0, -70, 4, 0, -70, 90);
    glow.addColorStop(0, 'rgba(255, 200, 90, 0.6)');
    glow.addColorStop(1, 'rgba(255, 120, 30, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, -70, 90, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f39c12';
    ctx.beginPath();
    ctx.ellipse(0, -68, 12 + flick * 0.4, 24 + flick, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath();
    ctx.ellipse(0, -64, 6, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    // Smoke.
    ctx.fillStyle = 'rgba(200, 200, 200, 0.35)';
    for (let i = 0; i < 3; i++) {
      const sy = -96 - ((t * 22 + i * 26) % 70);
      ctx.beginPath();
      ctx.arc(Math.sin(t + i * 2) * 8, sy, 7 + i * 2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    ctx.fillStyle = '#f5e6c4';
    ctx.font = 'bold 13px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('Unlit — press E', 0, -78);
  }
  ctx.restore();
}

function drawWolves(ctx, state, t) {
  for (const w of state.wolves) {
    ctx.save();
    ctx.translate(w.x, w.y);
    const fade = w.dead ? Math.max(0, w.deathT / 0.6) : 1;
    ctx.globalAlpha = fade;
    if (w.dead) ctx.rotate(1.2);
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(0, 8, 22, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    const flip = Math.cos(w.angle) < 0 ? -1 : 1;
    ctx.scale(flip, 1);
    const body = w.hitT > 0 ? '#e8e8e8' : '#6f6f78';
    ctx.fillStyle = body;
    // Body, head, ears, tail.
    ctx.beginPath();
    ctx.ellipse(0, 0, 22, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(20, -4, 11, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(14, -12); ctx.lineTo(18, -22); ctx.lineTo(22, -12); ctx.closePath();
    ctx.moveTo(24, -12); ctx.lineTo(28, -22); ctx.lineTo(30, -11); ctx.closePath();
    ctx.fill();
    const wag = Math.sin(t * 6 + w.id) * 4;
    ctx.beginPath();
    ctx.moveTo(-20, -2);
    ctx.quadraticCurveTo(-32, -6 + wag, -34, -14 + wag);
    ctx.lineTo(-30, -4);
    ctx.closePath();
    ctx.fill();
    // Legs — simple trot.
    const trot = Math.sin(t * 10 + w.id * 2) * 4;
    ctx.strokeStyle = body;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-12, 8); ctx.lineTo(-12 + trot, 16);
    ctx.moveTo(12, 8); ctx.lineTo(12 - trot, 16);
    ctx.stroke();
    // Eye.
    ctx.fillStyle = w.state === 'chase' || w.state === 'attack' ? '#ff5a4e' : '#f7c948';
    ctx.beginPath();
    ctx.arc(24, -6, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Health bar.
    if (!w.dead && w.hp < w.maxHp) {
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(w.x - 18, w.y - 30, 36, 5);
      ctx.fillStyle = '#e74c3c';
      ctx.fillRect(w.x - 17, w.y - 29, 34 * (w.hp / w.maxHp), 3);
      ctx.restore();
    }
  }
}

function drawPlayer(ctx, state, t) {
  const p = state.player;
  ctx.save();
  ctx.translate(p.x, p.y);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(0, 12, 16, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  const bob = p.moving ? Math.sin(p.walkPhase) * 2 : Math.sin(t * 2) * 0.8;
  ctx.translate(0, bob * 0.4);
  // Cloak body.
  ctx.fillStyle = p.hurtT > 0 ? '#c0392b' : '#4a6741';
  ctx.beginPath();
  ctx.moveTo(-11, 12);
  ctx.quadraticCurveTo(-13, -6, -6, -12);
  ctx.lineTo(6, -12);
  ctx.quadraticCurveTo(13, -6, 11, 12);
  ctx.closePath();
  ctx.fill();
  // Hooded head.
  ctx.fillStyle = '#e8b98a';
  ctx.beginPath();
  ctx.arc(0, -16, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#4a6741';
  ctx.beginPath();
  ctx.arc(0, -18, 10, Math.PI, 0);
  ctx.fill();
  // Hatchet swing arc.
  if (p.swing > 0) {
    const prog = 1 - p.swing / p.swingT;
    const a0 = p.facing - 1.1 + prog * 2.2;
    ctx.strokeStyle = 'rgba(220, 230, 240, 0.9)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 52, a0 - 0.4, a0 + 0.4);
    ctx.stroke();
    // Hatchet head at the arc tip.
    const hx = Math.cos(a0) * 52;
    const hy = Math.sin(a0) * 52;
    ctx.fillStyle = '#b9b9c0';
    ctx.beginPath();
    ctx.arc(hx, hy, 6, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Hatchet resting at the side.
    const hx = Math.cos(p.facing + 0.7) * 16;
    const hy = Math.sin(p.facing + 0.7) * 16;
    ctx.strokeStyle = '#8a5a2e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(hx, hy);
    ctx.lineTo(hx + Math.cos(p.facing) * 12, hy + Math.sin(p.facing) * 12);
    ctx.stroke();
  }
  // Torch glow dot in hand at night.
  if (p.torchLit && p.inv.torch > 0) {
    ctx.fillStyle = '#f39c12';
    ctx.beginPath();
    ctx.arc(Math.cos(p.facing) * 20, Math.sin(p.facing) * 20 - 6, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawParticles(ctx, state) {
  for (const pt of state.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.max);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawPopups(ctx, state) {
  ctx.save();
  ctx.font = 'bold 14px Georgia, serif';
  ctx.textAlign = 'center';
  for (const pop of state.popups) {
    ctx.globalAlpha = Math.max(0, 1 - pop.t / 1.1);
    ctx.fillStyle = pop.color;
    ctx.shadowColor = 'rgba(0,0,0,0.8)';
    ctx.shadowBlur = 3;
    ctx.fillText(pop.text, pop.x, pop.y - pop.t * 34);
  }
  ctx.restore();
}

function drawCloudShadows(ctx, state) {
  const cam = state.camera;
  ctx.save();
  for (const c of state.world.clouds) {
    const x = ((c.x + state.time * c.speed) % (3400 + 600)) - 300;
    if (x + c.r < cam.x || x - c.r > cam.x + VIEW_W) continue;
    if (c.y + c.r < cam.y || c.y - c.r > cam.y + VIEW_H) continue;
    ctx.fillStyle = 'rgba(20, 30, 20, 0.08)';
    ctx.beginPath();
    ctx.ellipse(x, c.y, c.r, c.r * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawLighting(ctx, state) {
  const dark = darknessAt(state.dayT);
  if (dark <= 0.02) return;
  const lc = getLightCanvas();
  const lctx = lc.getContext('2d');
  lctx.clearRect(0, 0, VIEW_W, VIEW_H);
  lctx.globalCompositeOperation = 'source-over';
  lctx.fillStyle = `rgba(8, 10, 26, ${dark})`;
  lctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Punch light holes.
  lctx.globalCompositeOperation = 'destination-out';
  const cam = state.camera;
  const lights = lightSources(state);
  // The player always has a small halo so the game stays readable.
  lights.push({ x: state.player.x, y: state.player.y, r: 70, warm: false });
  for (const L of lights) {
    const sx = L.x - cam.x;
    const sy = L.y - cam.y;
    if (sx < -L.r || sx > VIEW_W + L.r || sy < -L.r || sy > VIEW_H + L.r) continue;
    const g = lctx.createRadialGradient(sx, sy, 8, sx, sy, L.r);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(0.6, 'rgba(0,0,0,0.85)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    lctx.fillStyle = g;
    lctx.beginPath();
    lctx.arc(sx, sy, L.r, 0, Math.PI * 2);
    lctx.fill();
  }
  // Moonlight: a soft wide glow at night.
  if (dark > 0.5) {
    const mg = lctx.createRadialGradient(VIEW_W * 0.78, 90, 10, VIEW_W * 0.78, 90, 260);
    mg.addColorStop(0, 'rgba(0,0,0,0.35)');
    mg.addColorStop(1, 'rgba(0,0,0,0)');
    lctx.fillStyle = mg;
    lctx.beginPath();
    lctx.arc(VIEW_W * 0.78, 90, 260, 0, Math.PI * 2);
    lctx.fill();
  }
  ctx.drawImage(lc, 0, 0);
}

function drawRain(ctx, state, t) {
  ctx.save();
  ctx.strokeStyle = 'rgba(180, 200, 230, 0.35)';
  ctx.lineWidth = 1.5;
  const drops = state.weather.drops || [];
  for (const d of drops) {
    ctx.beginPath();
    ctx.moveTo(d.x, d.y);
    ctx.lineTo(d.x - 4, d.y + 16);
    ctx.stroke();
  }
  ctx.restore();
}
