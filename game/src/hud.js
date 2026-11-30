// HUD and screens for Emberwood Vale — all drawn in the same flat,
// hand-drawn-by-code style as the world: soft panels, warm wood tones,
// no external assets. Also owns the craft-panel click targets.

import {
  VIEW_W, VIEW_H, RECIPES, HOTBAR, OBJECTIVES,
  PLAYER_MAX_HP, PLAYER_MAX_HUNGER,
  DUSK_START, NIGHT_START, DAWN_START,
} from './config.js';
import { hasItems } from './player.js';

// ---------- shared drawing helpers ----------

function panel(ctx, x, y, w, h, alpha = 0.82) {
  ctx.save();
  ctx.fillStyle = `rgba(24, 20, 14, ${alpha})`;
  ctx.strokeStyle = 'rgba(232, 196, 138, 0.5)';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function bar(ctx, x, y, w, h, frac, fill, label, value) {
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.fill();
  if (frac > 0) {
    ctx.fillStyle = fill;
    roundRect(ctx, x + 2, y + 2, Math.max(6, (w - 4) * frac), h - 4, (h - 4) / 2);
    ctx.fill();
  }
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 13px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,0.8)';
  ctx.shadowBlur = 3;
  ctx.fillText(label, x + 10, y + h / 2 + 0.5);
  ctx.textAlign = 'right';
  ctx.fillText(value, x + w - 10, y + h / 2 + 0.5);
  ctx.restore();
}

// ---------- in-game HUD ----------

export function drawHud(ctx, state) {
  const p = state.player;
  // Top-left: health + hunger.
  panel(ctx, 16, 14, 260, 74, 0.6);
  bar(ctx, 28, 26, 236, 20, p.hp / PLAYER_MAX_HP, p.hp < 30 ? '#e74c3c' : '#58b368', 'Health', `${Math.ceil(p.hp)}`);
  bar(ctx, 28, 54, 236, 20, p.hunger / PLAYER_MAX_HUNGER, p.hunger < 25 ? '#e67e22' : '#f2c14e', 'Hunger', `${Math.ceil(p.hunger)}`);

  // Top-center: day + sun/moon clock.
  drawClock(ctx, state);

  // Top-right: objective.
  const obj = OBJECTIVES[Math.min(state.day - 1, OBJECTIVES.length - 1)];
  ctx.save();
  ctx.font = 'italic 15px Georgia, serif';
  const ow = ctx.measureText(obj).width + 28;
  panel(ctx, VIEW_W - 16 - ow, 14, ow, 34, 0.6);
  ctx.fillStyle = '#f5e6c4';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(obj, VIEW_W - 16 - ow / 2, 32);
  ctx.restore();

  // Bottom: hotbar.
  drawHotbar(ctx, state);

  // Craft hint / context hint.
  let hint = state.gatherHint || '';
  if (state.craftOpen) hint = 'Click a recipe or press 1-5 to craft • C to close';
  else if (state.nearBeaconMsg) hint = state.nearBeaconMsg;
  else if (state.nearFireMsg) hint = state.nearFireMsg;
  if (hint) {
    ctx.save();
    ctx.font = '14px Georgia, serif';
    const w = ctx.measureText(hint).width + 24;
    panel(ctx, (VIEW_W - w) / 2, VIEW_H - 108, w, 28, 0.6);
    ctx.fillStyle = '#f5e6c4';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(hint, VIEW_W / 2, VIEW_H - 94);
    ctx.restore();
  }

  // Craft message toast.
  if (state.toast && state.toastT > 0) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, state.toastT);
    ctx.font = 'bold 15px Georgia, serif';
    const w = ctx.measureText(state.toast).width + 28;
    panel(ctx, (VIEW_W - w) / 2, 62, w, 32, 0.85);
    ctx.fillStyle = '#ffe9a8';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(state.toast, VIEW_W / 2, 79);
    ctx.restore();
  }

  // Banners (day change, warnings).
  drawBanners(ctx, state);

  // Craft panel.
  if (state.craftOpen) drawCraftPanel(ctx, state);

  // Low health pulse.
  if (p.hp < 30 && !p.dead) {
    const pulse = 0.1 + 0.06 * Math.sin(state.time * 6);
    ctx.save();
    ctx.strokeStyle = `rgba(231, 76, 60, ${pulse + 0.08})`;
    ctx.lineWidth = 14;
    ctx.strokeRect(0, 0, VIEW_W, VIEW_H);
    ctx.restore();
  }
}

function drawClock(ctx, state) {
  const cx = VIEW_W / 2;
  const cy = 34;
  const r = 26;
  ctx.save();
  panel(ctx, cx - 150, 14, 300, 66, 0.6);
  // Clock face.
  ctx.beginPath();
  ctx.arc(cx - 108, cy + 6, r, 0, Math.PI * 2);
  ctx.fillStyle = '#1c2a44';
  ctx.fill();
  ctx.strokeStyle = '#e8c48a';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Sun / moon marker around the face.
  const a = -Math.PI / 2 + state.dayT * Math.PI * 2;
  const isNight = state.dayT >= NIGHT_START || state.dayT < DAWN_START - 0.9;
  const mx = cx - 108 + Math.cos(a) * (r - 7);
  const my = cy + 6 + Math.sin(a) * (r - 7);
  ctx.beginPath();
  ctx.arc(mx, my, 6, 0, Math.PI * 2);
  ctx.fillStyle = isNight ? '#f5f0dc' : '#f7c948';
  ctx.fill();
  // Day label.
  ctx.fillStyle = '#f5e6c4';
  ctx.font = 'bold 19px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`Day ${state.day}`, cx - 66, cy - 4);
  ctx.font = '13px Georgia, serif';
  ctx.fillStyle = '#d8c9a3';
  const phase = state.dayT < DUSK_START ? 'Daylight' : state.dayT < NIGHT_START ? 'Dusk — wolves stir' : state.dayT < DAWN_START ? 'Night — stay by the fire' : 'Dawn';
  ctx.fillText(phase, cx - 66, cy + 18);
  // Wolf count at night.
  if (state.dayT >= DUSK_START) {
    ctx.fillStyle = '#ff9d8a';
    ctx.font = 'bold 13px Georgia, serif';
    ctx.fillText(`Wolves out: ${state.wolves.filter((w) => !w.dead).length}`, cx - 66, cy + 36);
  }
  ctx.restore();
}

function drawHotbar(ctx, state) {
  const p = state.player;
  const slot = 52;
  const gap = 8;
  const total = HOTBAR.length * slot + (HOTBAR.length - 1) * gap;
  const x0 = (VIEW_W - total) / 2;
  const y0 = VIEW_H - 66;
  ctx.save();
  HOTBAR.forEach((item, i) => {
    const x = x0 + i * (slot + gap);
    const selected = p.selected === i;
    ctx.fillStyle = selected ? 'rgba(232, 196, 138, 0.95)' : 'rgba(24, 20, 14, 0.8)';
    ctx.strokeStyle = selected ? '#ffe9a8' : 'rgba(232, 196, 138, 0.45)';
    ctx.lineWidth = selected ? 3 : 1.5;
    roundRect(ctx, x, y0, slot, slot, 8);
    ctx.fill();
    ctx.stroke();
    // Item glyph: a small drawn icon per kind.
    drawItemGlyph(ctx, item.id, x + slot / 2, y0 + 20);
    ctx.fillStyle = selected ? '#241a08' : '#f5e6c4';
    ctx.font = 'bold 14px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${p.inv[item.id] || 0}`, x + slot / 2, y0 + 44);
    ctx.fillStyle = '#d8c9a3';
    ctx.font = '11px Georgia, serif';
    ctx.fillText(`${i + 1}`, x + 10, y0 + 13);
  });
  ctx.restore();
}

function drawItemGlyph(ctx, id, x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.lineWidth = 2.5;
  if (id === 'wood') {
    ctx.fillStyle = '#8a5a2e';
    ctx.strokeStyle = '#5d3a1a';
    ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#d9a05b';
    ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.fill();
  } else if (id === 'stone') {
    ctx.fillStyle = '#8d8d94';
    ctx.strokeStyle = '#5d5d66';
    ctx.beginPath(); ctx.moveTo(-9, 4); ctx.lineTo(-4, -8); ctx.lineTo(6, -7); ctx.lineTo(10, 3); ctx.lineTo(2, 8); ctx.closePath(); ctx.fill(); ctx.stroke();
  } else if (id === 'fiber') {
    ctx.strokeStyle = '#c9b458';
    ctx.lineWidth = 2;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath(); ctx.moveTo(i * 5, 8); ctx.quadraticCurveTo(i * 7, -2, i * 4, -9); ctx.stroke();
    }
  } else if (id === 'berries') {
    ctx.fillStyle = '#c0392b';
    for (const [ox, oy] of [[-5, 2], [4, 3], [0, -5]]) {
      ctx.beginPath(); ctx.arc(ox, oy, 4.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#6fae4e';
    ctx.beginPath(); ctx.ellipse(2, -9, 6, 2.5, -0.4, 0, Math.PI * 2); ctx.fill();
  } else if (id === 'cooked') {
    ctx.fillStyle = '#e67e22';
    ctx.beginPath(); ctx.arc(0, 1, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f5c04e';
    ctx.beginPath(); ctx.arc(0, 1, 4.5, 0, Math.PI * 2); ctx.fill();
  } else if (id === 'torch') {
    ctx.strokeStyle = '#8a5a2e';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-2, 9); ctx.lineTo(2, -2); ctx.stroke();
    ctx.fillStyle = '#f39c12';
    ctx.beginPath(); ctx.ellipse(2, -6, 5, 7, 0.3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath(); ctx.arc(2, -6, 2.5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawBanners(ctx, state) {
  let y = 130;
  for (const b of state.banners) {
    const a = Math.min(1, b.t * 2, Math.max(0, b.life));
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, a));
    ctx.font = 'bold 34px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(0,0,0,0.7)';
    ctx.shadowBlur = 8;
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(b.title, VIEW_W / 2, y);
    if (b.sub) {
      ctx.font = 'italic 17px Georgia, serif';
      ctx.fillStyle = '#f5e6c4';
      ctx.fillText(b.sub, VIEW_W / 2, y + 30);
    }
    ctx.restore();
    y += 70;
  }
}

// ---------- craft panel ----------

export function craftPanelRects(state) {
  const w = 460;
  const h = 300;
  const x = (VIEW_W - w) / 2;
  const y = (VIEW_H - h) / 2 - 20;
  const rects = [];
  RECIPES.forEach((r, i) => {
    rects.push({ id: r.id, x: x + 16, y: y + 56 + i * 46, w: w - 32, h: 40 });
  });
  return { x, y, w, h, rects };
}

function drawCraftPanel(ctx, state) {
  const p = state.player;
  const { x, y, w, h, rects } = craftPanelRects(state);
  ctx.save();
  ctx.fillStyle = 'rgba(10, 8, 5, 0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, x, y, w, h, 0.94);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 21px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('Craft', x + w / 2, y + 32);
  ctx.font = '13px Georgia, serif';
  ctx.fillStyle = '#d8c9a3';
  ctx.fillText('Click a recipe or press 1–5 • C to close', x + w / 2, y + 52);

  RECIPES.forEach((r, i) => {
    const rect = rects[i];
    const afford = hasItems(p, r.cost) && (!r.needsFire || state.nearFire);
    ctx.fillStyle = afford ? 'rgba(88, 179, 104, 0.22)' : 'rgba(120, 60, 50, 0.18)';
    ctx.strokeStyle = afford ? 'rgba(140, 220, 160, 0.6)' : 'rgba(200, 120, 100, 0.4)';
    ctx.lineWidth = 1.5;
    roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 7);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = afford ? '#f5e6c4' : '#c9b8a0';
    ctx.font = 'bold 15px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${r.key}. ${r.name}`, rect.x + 12, rect.y + 14);
    ctx.font = '12px Georgia, serif';
    ctx.fillStyle = '#d8c9a3';
    ctx.fillText(r.hint, rect.x + 12, rect.y + 30);
    const cost = Object.entries(r.cost).map(([id, n]) => `${n} ${id}`).join(' + ');
    ctx.textAlign = 'right';
    ctx.font = 'bold 13px Georgia, serif';
    ctx.fillStyle = afford ? '#9fe6a8' : '#ff9d8a';
    ctx.fillText(cost, rect.x + rect.w - 12, rect.y + 20);
  });
  ctx.restore();
}

// ---------- screens ----------

function screenShade(ctx) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  g.addColorStop(0, 'rgba(16, 26, 20, 0.88)');
  g.addColorStop(1, 'rgba(8, 12, 10, 0.94)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

export function drawTitle(ctx, state) {
  screenShade(ctx);
  ctx.save();
  ctx.textAlign = 'center';
  // Moon + pines silhouette.
  ctx.fillStyle = '#f5f0dc';
  ctx.beginPath(); ctx.arc(VIEW_W - 220, 110, 42, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(245, 240, 220, 0.25)';
  ctx.beginPath(); ctx.arc(VIEW_W - 220, 110, 58, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#0e1a12';
  for (let i = 0; i < 14; i++) {
    const x = 60 + i * 88;
    const h = 90 + ((i * 37) % 70);
    ctx.beginPath();
    ctx.moveTo(x - 34, VIEW_H);
    ctx.lineTo(x, VIEW_H - h);
    ctx.lineTo(x + 34, VIEW_H);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 64px Georgia, serif';
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 12;
  ctx.fillText('Emberwood Vale', VIEW_W / 2, 190);
  ctx.font = 'italic 21px Georgia, serif';
  ctx.fillStyle = '#f5e6c4';
  ctx.fillText('A stranded wayfarer. Three days of wild. One signal fire.', VIEW_W / 2, 232);
  ctx.font = '16px Georgia, serif';
  ctx.fillStyle = '#d8c9a3';
  const lines = [
    'Survive 3 days — gather, craft, eat — and light the signal beacon',
    'before dawn of Day 4 to be rescued.',
    '',
    'WASD / Arrows — move        Mouse click / Space — chop, mine, fight',
    'E — use, cook, light beacon        1–6 — hotbar        C — craft        Esc — pause',
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW_W / 2, 300 + i * 28));
  const pulse = 0.65 + 0.35 * Math.sin(state.time * 3);
  ctx.globalAlpha = pulse;
  ctx.font = 'bold 24px Georgia, serif';
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText('— Click to begin —', VIEW_W / 2, 540);
  ctx.restore();
}

export function drawPaused(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(8, 10, 8, 0.6)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 44px Georgia, serif';
  ctx.fillText('Paused', VIEW_W / 2, VIEW_H / 2 - 20);
  ctx.font = '17px Georgia, serif';
  ctx.fillStyle = '#f5e6c4';
  ctx.fillText('Esc to resume — the vale waits for no one', VIEW_W / 2, VIEW_H / 2 + 22);
  ctx.restore();
}

export function drawGameOver(ctx, state) {
  screenShade(ctx);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff9d8a';
  ctx.font = 'bold 52px Georgia, serif';
  ctx.fillText('The Vale Claims You', VIEW_W / 2, 250);
  ctx.fillStyle = '#f5e6c4';
  ctx.font = 'italic 20px Georgia, serif';
  ctx.fillText(state.deathCause || 'Taken by the vale', VIEW_W / 2, 300);
  ctx.font = '17px Georgia, serif';
  ctx.fillStyle = '#d8c9a3';
  ctx.fillText(`You survived ${state.day - 1} day${state.day - 1 === 1 ? '' : 's'} • ${state.stats.wolvesSlain} wolves driven off • ${state.stats.chopped} trees felled`, VIEW_W / 2, 350);
  ctx.font = 'bold 22px Georgia, serif';
  ctx.fillStyle = '#ffe9a8';
  const pulse = 0.65 + 0.35 * Math.sin(state.time * 3);
  ctx.globalAlpha = pulse;
  ctx.fillText('— Click or press R to try again —', VIEW_W / 2, 430);
  ctx.restore();
}

export function drawVictory(ctx, state) {
  screenShade(ctx);
  ctx.save();
  ctx.textAlign = 'center';
  // Dawn glow.
  const g = ctx.createRadialGradient(VIEW_W / 2, 180, 10, VIEW_W / 2, 180, 320);
  g.addColorStop(0, 'rgba(247, 201, 72, 0.5)');
  g.addColorStop(1, 'rgba(247, 201, 72, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 56px Georgia, serif';
  ctx.fillText('Rescued at Dawn', VIEW_W / 2, 250);
  ctx.fillStyle = '#f5e6c4';
  ctx.font = 'italic 20px Georgia, serif';
  ctx.fillText('The beacon burned through the night. A boat answers from the far shore.', VIEW_W / 2, 300);
  ctx.font = '17px Georgia, serif';
  ctx.fillStyle = '#d8c9a3';
  ctx.fillText(`3 days survived • ${state.stats.wolvesSlain} wolves driven off • ${state.stats.crafted} things crafted`, VIEW_W / 2, 350);
  ctx.font = 'bold 22px Georgia, serif';
  ctx.fillStyle = '#ffe9a8';
  const pulse = 0.65 + 0.35 * Math.sin(state.time * 3);
  ctx.globalAlpha = pulse;
  ctx.fillText('— Click or press R to play again —', VIEW_W / 2, 430);
  ctx.restore();
}
