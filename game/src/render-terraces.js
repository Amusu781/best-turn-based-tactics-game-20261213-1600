// Sunward Orchard — drawing the terrace: bright orchard grass, hedges, channels,
// mud and stone; the glowing sun band and its dashed next position; blue move and
// red attack ranges that tint the board without hiding it; gardeners and blight as
// big readable silhouettes with HP numbers, charge pips and intent labels.

import { COLS, ROWS, isSunlit, nextBandTiles, nextSunPos } from './sun-band.js';
import { moveRange, attackTiles, selected, living } from './battle-state.js';
import { currentIntent, INTENT_LABEL } from './enemy-intent-ai.js';
import { TOOLS } from './classes-and-blight.js';

export const TILE = 54;
export const BX = 14;
export const BY = 96;
export const tileCentre = (x, y) => [BX + x * TILE + TILE / 2, BY + y * TILE + TILE / 2];

function hash(x, y, n) {
  let h = (x * 374761393 + y * 668265263 + n * 974634211) >>> 0;
  h = (h ^ (h >> 13)) * 1274126177 >>> 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967295;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

export function drawBoard(ctx, state) {
  // Terrace frame: warm earth border, then the tiles.
  ctx.fillStyle = '#6b4423';
  roundRect(ctx, BX - 6, BY - 6, COLS * TILE + 12, ROWS * TILE + 12, 14); ctx.fill();
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) drawTile(ctx, state, x, y);
  drawSunBand(ctx, state);
  drawRanges(ctx, state);
  // Units sorted by row so lower ones overlap naturally.
  const units = [...state.units].filter((u) => u.hp > 0).sort((a, b) => a.y - b.y);
  for (const u of units) drawUnit(ctx, state, u);
  drawCursor(ctx, state);
}

function drawTile(ctx, state, x, y) {
  const px = BX + x * TILE, py = BY + y * TILE;
  const code = state.grid[y][x];
  // Sunlit grass is golden-green; shade grass is deeper. The band must read instantly.
  const lit = isSunlit(state.sun, state.grid, x, y);
  const checker = (x + y) % 2 === 0;
  ctx.fillStyle = lit ? (checker ? '#a8d94e' : '#9ccc42') : (checker ? '#58a34c' : '#4f9845');
  ctx.fillRect(px, py, TILE, TILE);
  ctx.strokeStyle = 'rgba(20,60,25,0.25)';
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
  // Grass blades and orchard flowers, placed by a fixed hash (no flicker).
  ctx.strokeStyle = lit ? 'rgba(90,140,30,0.7)' : 'rgba(30,90,40,0.7)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const gx = px + 8 + hash(x, y, i) * (TILE - 16);
    const gy = py + TILE - 6 - hash(x, y, i + 9) * 10;
    ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx + 3, gy - 9); ctx.stroke();
  }
  if (hash(x, y, 21) > 0.72 && code === '.') {
    ctx.fillStyle = ['#fff3f8', '#ffd23e', '#ff9ecb'][Math.floor(hash(x, y, 22) * 3)];
    const fx = px + 12 + hash(x, y, 23) * 30, fy = py + 12 + hash(x, y, 24) * 30;
    for (let p = 0; p < 5; p++) {
      ctx.beginPath();
      ctx.arc(fx + Math.cos(p * 1.256) * 4, fy + Math.sin(p * 1.256) * 4, 3.2, 0, 7);
      ctx.fill();
    }
    ctx.fillStyle = '#f28c13';
    ctx.beginPath(); ctx.arc(fx, fy, 2.6, 0, 7); ctx.fill();
  }
  if (code === 'H') drawHedge(ctx, px, py, x, y);
  else if (code === 'W') drawWall(ctx, px, py);
  else if (code === '~') drawChannel(ctx, px, py, x, y, state.time);
  else if (code === 'm') drawMud(ctx, px, py, x, y);
}

function drawHedge(ctx, px, py, x, y) {
  ctx.fillStyle = '#1e5c2e';
  roundRect(ctx, px + 2, py + 4, TILE - 4, TILE - 6, 12); ctx.fill();
  for (let i = 0; i < 7; i++) {
    const cx = px + 10 + hash(x, y, i + 30) * (TILE - 20);
    const cy = py + 12 + hash(x, y, i + 40) * (TILE - 24);
    ctx.fillStyle = ['#2c7a3e', '#35934a', '#256b34'][i % 3];
    ctx.beginPath(); ctx.arc(cx, cy, 10 + hash(x, y, i + 50) * 5, 0, 7); ctx.fill();
  }
  ctx.fillStyle = '#e2543e';
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.arc(px + 10 + hash(x, y, i + 60) * 34, py + 12 + hash(x, y, i + 70) * 30, 2.8, 0, 7);
    ctx.fill();
  }
}

function drawWall(ctx, px, py) {
  ctx.fillStyle = '#8d9299';
  roundRect(ctx, px + 2, py + 6, TILE - 4, TILE - 10, 5); ctx.fill();
  ctx.strokeStyle = '#5f646b'; ctx.lineWidth = 2;
  for (let r = 0; r < 3; r++) {
    const yy = py + 8 + r * 14;
    ctx.beginPath(); ctx.moveTo(px + 3, yy + 12); ctx.lineTo(px + TILE - 3, yy + 12); ctx.stroke();
    const off = r % 2 ? 14 : 26;
    ctx.beginPath(); ctx.moveTo(px + off, yy); ctx.lineTo(px + off, yy + 12); ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fillRect(px + 4, py + 8, TILE - 8, 4);
}

function drawChannel(ctx, px, py, x, y, time) {
  ctx.fillStyle = '#2e9fd8';
  ctx.fillRect(px, py + 4, TILE, TILE - 8);
  ctx.fillStyle = '#57c3ee';
  ctx.fillRect(px, py + 4, TILE, 7);
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2.5;
  for (let i = 0; i < 2; i++) {
    const wy = py + 18 + i * 18 + Math.sin(time * 2 + x + y) * 1.5;
    ctx.beginPath();
    for (let s = 0; s <= 4; s++) ctx.lineTo(px + 6 + s * 11, wy + (s % 2 ? -3 : 3));
    ctx.stroke();
  }
  ctx.fillStyle = '#c9a86a';
  ctx.fillRect(px, py, TILE, 4); ctx.fillRect(px, py + TILE - 4, TILE, 4);
}

function drawMud(ctx, px, py, x, y) {
  ctx.fillStyle = '#7a5a36';
  roundRect(ctx, px + 3, py + 6, TILE - 6, TILE - 12, 14); ctx.fill();
  ctx.fillStyle = '#93703f';
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.ellipse(px + 14 + hash(x, y, i + 80) * 26, py + 16 + hash(x, y, i + 90) * 22, 9, 5, 0.4, 0, 7);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.4)';
  ctx.beginPath(); ctx.ellipse(px + 20, py + 18, 6, 2.5, -0.4, 0, 7); ctx.fill();
}

function drawSunBand(ctx, state) {
  const sun = state.sun;
  // Golden wash + rays over every sunlit tile.
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    if (!isSunlit(sun, state.grid, x, y)) continue;
    const px = BX + x * TILE, py = BY + y * TILE;
    ctx.fillStyle = 'rgba(255,205,40,0.34)';
    ctx.fillRect(px, py, TILE, TILE);
    ctx.strokeStyle = 'rgba(255,240,170,0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(px + 6, py + TILE - 4);
    ctx.lineTo(px + TILE - 14, py + 4);
    ctx.stroke();
  }
  // Band outline.
  const bx = sun.axis === 'col' ? BX + sun.pos * TILE : BX;
  const by = sun.axis === 'col' ? BY : BY + sun.pos * TILE;
  const bw = sun.axis === 'col' ? sun.width * TILE : COLS * TILE;
  const bh = sun.axis === 'col' ? ROWS * TILE : sun.width * TILE;
  ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 4;
  ctx.strokeRect(bx + 2, by + 2, bw - 4, bh - 4);
  // Sun badge riding the band's leading edge.
  const [sx, sy] = sun.axis === 'col' ? [bx + bw / 2, BY - 2] : [BX - 2, by + bh / 2];
  ctx.fillStyle = '#ffb703';
  ctx.beginPath(); ctx.arc(sx, sy, 15, 0, 7); ctx.fill();
  ctx.strokeStyle = '#ff8c00'; ctx.lineWidth = 3;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + state.time * 0.4;
    ctx.beginPath();
    ctx.moveTo(sx + Math.cos(a) * 17, sy + Math.sin(a) * 17);
    ctx.lineTo(sx + Math.cos(a) * 23, sy + Math.sin(a) * 23);
    ctx.stroke();
  }
  ctx.fillStyle = '#7a4a00';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('☀', sx, sy + 1);
  // Next position: dashed white tiles + arrow.
  ctx.strokeStyle = 'rgba(255,255,255,0.95)';
  ctx.lineWidth = 2.5;
  ctx.setLineDash([6, 5]);
  for (const [x, y] of nextBandTiles(sun)) ctx.strokeRect(BX + x * TILE + 3, BY + y * TILE + 3, TILE - 6, TILE - 6);
  ctx.setLineDash([]);
  const next = nextSunPos(sun);
  const arrow = sun.axis === 'col' ? (next > sun.pos ? '▶' : '◀') : (next > sun.pos ? '▼' : '▲');
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px system-ui, sans-serif';
  const [ax, ay] = sun.axis === 'col'
    ? [BX + (next > sun.pos ? (sun.pos + sun.width) * TILE + 12 : sun.pos * TILE - 12), BY + 24]
    : [BX + 24, BY + (next > sun.pos ? (sun.pos + sun.width) * TILE + 12 : sun.pos * TILE - 12)];
  ctx.fillText(arrow, ax, ay);
}

function drawRanges(ctx, state) {
  const unit = selected(state);
  if (!unit || unit.side !== 'garden' || state.phase !== 'player') return;
  if (!unit.moved && !state.toolMode) {
    for (const [x, y] of moveRange(state, unit)) {
      ctx.fillStyle = 'rgba(46,140,255,0.42)';
      ctx.fillRect(BX + x * TILE + 2, BY + y * TILE + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = 'rgba(190,225,255,0.9)'; ctx.lineWidth = 1.5;
      ctx.strokeRect(BX + x * TILE + 2, BY + y * TILE + 2, TILE - 4, TILE - 4);
    }
  }
  if (!unit.acted) {
    const tool = state.toolMode ? TOOLS[state.toolMode] : null;
    let range = unit.range;
    if (tool) range = tool.name === 'Prune' && state.grafts.shears ? 2 : tool.range;
    const colour = tool ? 'rgba(255,170,0,0.40)' : 'rgba(255,60,50,0.34)';
    for (const [x, y] of attackTiles(state, unit, Math.max(1, range))) {
      ctx.fillStyle = colour;
      ctx.fillRect(BX + x * TILE + 5, BY + y * TILE + 5, TILE - 10, TILE - 10);
    }
    // Enemies actually in reach get a hard red frame + crosshair.
    for (const foe of living(state, 'blight')) {
      const d = Math.abs(foe.x - unit.x) + Math.abs(foe.y - unit.y);
      if (d >= 1 && d <= Math.max(1, range)) {
        const px = BX + foe.x * TILE, py = BY + foe.y * TILE;
        ctx.strokeStyle = '#ff2e2e'; ctx.lineWidth = 3.5;
        ctx.strokeRect(px + 3, py + 3, TILE - 6, TILE - 6);
      }
    }
  }
}

function drawCursor(ctx, state) {
  if (state.phase !== 'player') return;
  const px = BX + state.cursor.x * TILE, py = BY + state.cursor.y * TILE;
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
  const L = 13;
  for (const [cx, cy, dx, dy] of [[px, py, 1, 1], [px + TILE, py, -1, 1], [px, py + TILE, 1, -1], [px + TILE, py + TILE, -1, -1]]) {
    ctx.beginPath();
    ctx.moveTo(cx + dx * L, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + dy * L);
    ctx.stroke();
  }
}

function drawUnit(ctx, state, u) {
  const [cx, cy] = tileCentre(u.x, u.y);
  const isSel = u.id === state.selectedId && state.phase === 'player';
  const spent = u.side === 'garden' && u.moved && u.acted && state.phase === 'player';
  // Shadow + selection ring.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath(); ctx.ellipse(cx, cy + 21, 19, 6, 0, 0, 7); ctx.fill();
  if (isSel) {
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.ellipse(cx, cy + 20, 24 + Math.sin(state.time * 5) * 2, 9, 0, 0, 7); ctx.stroke();
    ctx.strokeStyle = '#2e8cff';
    ctx.beginPath(); ctx.ellipse(cx, cy + 20, 19, 7, 0, 0, 7); ctx.stroke();
  }
  if (u.side === 'garden') drawGardener(ctx, u, cx, cy, spent);
  else drawBlight(ctx, state, u, cx, cy);
  drawHpBar(ctx, u, cx, cy);
  if (u.side === 'garden') {
    // Sunlight charge pips.
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = i < u.charge ? '#ffd23e' : 'rgba(0,0,0,0.35)';
      ctx.beginPath(); ctx.arc(cx - 12 + i * 12, cy - 30, 4.5, 0, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(122,74,0,0.8)'; ctx.lineWidth = 1; ctx.stroke();
    }
    if (isSunlit(state.sun, state.grid, u.x, u.y)) {
      ctx.fillStyle = '#fff3b0';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('☀', cx + 20, cy - 26);
    }
  } else {
    // Intent label — the blight wears its plan.
    const label = INTENT_LABEL[currentIntent(state, u)];
    ctx.font = 'bold 11px system-ui, sans-serif';
    const w = ctx.measureText(label).width + 12;
    ctx.fillStyle = u.boss ? '#8f1020' : 'rgba(35,10,50,0.88)';
    roundRect(ctx, cx - w / 2, cy - 44, w, 17, 8); ctx.fill();
    ctx.fillStyle = '#ffd9ec';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(label, cx, cy - 35);
    if (u.snared) {
      ctx.strokeStyle = '#7be382'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(cx, cy + 14, 15, 0.2, 2.9); ctx.stroke();
    }
  }
}

function drawHpBar(ctx, u, cx, cy) {
  const w = 46, x = cx - w / 2, y = cy + 24;
  ctx.fillStyle = 'rgba(10,25,12,0.85)';
  roundRect(ctx, x - 1, y - 1, w + 2, 13, 4); ctx.fill();
  const frac = Math.max(0, u.hp / u.maxHp);
  ctx.fillStyle = u.side === 'garden' ? (frac > 0.35 ? '#52d273' : '#ffb703') : '#e2543e';
  if (frac > 0) { roundRect(ctx, x, y, w * frac, 11, 3); ctx.fill(); }
  if (u.shield > 0) {
    ctx.fillStyle = '#9fd8ff';
    roundRect(ctx, x, y, Math.min(w, (u.shield / u.maxHp) * w), 4, 2); ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 10.5px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(`${u.hp}/${u.maxHp}`, cx, y + 6);
}

function drawGardener(ctx, u, cx, cy, spent) {
  ctx.save();
  if (spent) ctx.globalAlpha = 0.55;
  // Boots + body (a bright tunic in the class colour).
  ctx.fillStyle = '#4a3220';
  ctx.fillRect(cx - 13, cy + 14, 9, 9); ctx.fillRect(cx + 4, cy + 14, 9, 9);
  ctx.fillStyle = u.colour;
  ctx.beginPath();
  ctx.moveTo(cx - 15, cy + 18); ctx.lineTo(cx - 11, cy - 6); ctx.lineTo(cx + 11, cy - 6); ctx.lineTo(cx + 15, cy + 18);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillRect(cx - 11, cy + 6, 22, 4); // sash
  // Arms.
  ctx.strokeStyle = u.colour; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(cx - 11, cy - 2); ctx.lineTo(cx - 19, cy + 9); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx + 11, cy - 2); ctx.lineTo(cx + 19, cy + 6); ctx.stroke();
  // Head.
  ctx.fillStyle = u.skin;
  ctx.beginPath(); ctx.arc(cx, cy - 15, 10.5, 0, 7); ctx.fill();
  ctx.fillStyle = '#1c1208';
  ctx.beginPath(); ctx.arc(cx - 3.5, cy - 15, 1.7, 0, 7); ctx.arc(cx + 3.5, cy - 15, 1.7, 0, 7); ctx.fill();
  ctx.strokeStyle = '#1c1208'; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.arc(cx, cy - 11.5, 4, 0.3, Math.PI - 0.3); ctx.stroke();
  drawHat(ctx, u, cx, cy);
  drawToolInHand(ctx, u, cx, cy);
  ctx.restore();
}

function drawHat(ctx, u, cx, cy) {
  if (u.hat === 'scarf') {
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath(); ctx.arc(cx, cy - 18, 11, Math.PI, 0); ctx.fill();
    ctx.beginPath(); ctx.moveTo(cx + 9, cy - 20); ctx.lineTo(cx + 18, cy - 6); ctx.lineTo(cx + 8, cy - 8); ctx.fill();
  } else if (u.hat === 'sunhat') {
    ctx.fillStyle = '#f7d774';
    ctx.beginPath(); ctx.ellipse(cx, cy - 21, 19, 6, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(cx, cy - 21, 10, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#e2543e'; ctx.fillRect(cx - 10, cy - 24, 20, 4);
  } else if (u.hat === 'hood') {
    ctx.strokeStyle = '#2e7fc2'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(cx, cy - 15, 12, Math.PI * 0.95, Math.PI * 2.05); ctx.stroke();
  } else if (u.hat === 'veil') {
    ctx.fillStyle = 'rgba(255,248,220,0.75)';
    roundRect(ctx, cx - 13, cy - 28, 26, 22, 8); ctx.fill();
    ctx.strokeStyle = '#c9a86a'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#f4c81e';
    ctx.beginPath(); ctx.arc(cx, cy - 27, 11, Math.PI, 0); ctx.fill();
  } else if (u.hat === 'helm') {
    ctx.fillStyle = '#9fb4a4';
    ctx.beginPath(); ctx.arc(cx, cy - 16, 12, Math.PI, 0); ctx.fill();
    ctx.fillRect(cx - 12, cy - 17, 24, 4);
    ctx.fillStyle = '#3f9e57';
    ctx.beginPath(); ctx.moveTo(cx, cy - 34); ctx.lineTo(cx + 6, cy - 24); ctx.lineTo(cx - 2, cy - 24); ctx.fill();
  } else { // cap
    ctx.fillStyle = '#5a7d2a';
    ctx.beginPath(); ctx.arc(cx, cy - 18, 11, Math.PI, 0); ctx.fill();
    ctx.beginPath(); ctx.ellipse(cx + 12, cy - 18, 9, 3.5, 0.2, 0, 7); ctx.fill();
  }
}

function drawToolInHand(ctx, u, cx, cy) {
  const hx = cx + 20, hy = cy + 5;
  ctx.lineCap = 'round';
  if (u.defId === 'pruner') { // shears
    ctx.strokeStyle = '#d7dde3'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + 9, hy - 13); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + 13, hy - 6); ctx.stroke();
    ctx.strokeStyle = '#e2543e'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(hx - 2, hy + 3, 4, 0, 7); ctx.stroke();
  } else if (u.defId === 'sun') { // sun staff
    ctx.strokeStyle = '#8a5a2e'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(hx, hy + 12); ctx.lineTo(hx + 4, hy - 16); ctx.stroke();
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath(); ctx.arc(hx + 5, hy - 19, 7, 0, 7); ctx.fill();
  } else if (u.defId === 'rain') { // watering can
    ctx.fillStyle = '#57c3ee';
    roundRect(ctx, hx - 3, hy - 4, 15, 12, 3); ctx.fill();
    ctx.strokeStyle = '#2e7fc2'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(hx + 12, hy); ctx.lineTo(hx + 20, hy - 7); ctx.stroke();
  } else if (u.defId === 'bee') { // hive frame
    ctx.fillStyle = '#f4c81e';
    roundRect(ctx, hx - 4, hy - 8, 15, 17, 3); ctx.fill();
    ctx.strokeStyle = '#8a5a2e'; ctx.lineWidth = 2;
    ctx.strokeRect(hx - 4, hy - 8, 15, 17);
    ctx.fillStyle = '#3a2a10';
    ctx.beginPath(); ctx.arc(hx + 16, hy - 14, 3, 0, 7); ctx.arc(hx + 21, hy - 8, 2.5, 0, 7); ctx.fill();
  } else if (u.defId === 'knight') { // trellis shield
    ctx.fillStyle = '#7a4a2b';
    roundRect(ctx, hx - 6, hy - 14, 17, 26, 4); ctx.fill();
    ctx.strokeStyle = '#3f9e57'; ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(hx - 6, hy - 6); ctx.lineTo(hx + 11, hy - 6);
    ctx.moveTo(hx - 6, hy + 3); ctx.lineTo(hx + 11, hy + 3);
    ctx.moveTo(hx + 2, hy - 14); ctx.lineTo(hx + 2, hy + 12);
    ctx.stroke();
  } else { // compost fork
    ctx.strokeStyle = '#8a5a2e'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(hx, hy + 12); ctx.lineTo(hx + 5, hy - 12); ctx.stroke();
    ctx.strokeStyle = '#d7dde3'; ctx.lineWidth = 3;
    for (const off of [-4, 0, 4]) {
      ctx.beginPath(); ctx.moveTo(hx + 5 + off, hy - 12); ctx.lineTo(hx + 6 + off, hy - 20); ctx.stroke();
    }
  }
}

function drawBlight(ctx, state, u, cx, cy) {
  const s = u.boss ? 1.3 : u.shape === 'brute' ? 1.15 : u.shape === 'skitter' ? 0.8 : 1;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(s, s);
  ctx.fillStyle = u.colour;
  // Spiky blighted body.
  ctx.beginPath();
  const spikes = u.shape === 'queen' ? 11 : 8;
  for (let i = 0; i <= spikes; i++) {
    const a = (i / spikes) * Math.PI * 2;
    const r = i % 2 ? 15 : 21;
    const px = Math.cos(a) * r, py = Math.sin(a) * r * 0.92 + 2;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 2; ctx.stroke();
  // Rot patches.
  ctx.fillStyle = 'rgba(122,200,90,0.5)';
  ctx.beginPath(); ctx.arc(-8, 8, 5, 0, 7); ctx.arc(9, 11, 4, 0, 7); ctx.fill();
  // Eyes: angry slits.
  ctx.fillStyle = '#ffe14d';
  ctx.beginPath(); ctx.ellipse(-6, -4, 4.4, 3, -0.4, 0, 7); ctx.ellipse(6, -4, 4.4, 3, 0.4, 0, 7); ctx.fill();
  ctx.fillStyle = '#160a20';
  ctx.beginPath(); ctx.arc(-6, -4, 1.8, 0, 7); ctx.arc(6, -4, 1.8, 0, 7); ctx.fill();
  // Jagged mouth.
  ctx.strokeStyle = '#160a20'; ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-8, 7);
  for (let i = 1; i <= 4; i++) ctx.lineTo(-8 + i * 4, 7 + (i % 2 ? 4 : 0));
  ctx.stroke();
  if (u.shape === 'queen') {
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath();
    ctx.moveTo(-13, -17); ctx.lineTo(-13, -27); ctx.lineTo(-6, -20); ctx.lineTo(0, -30);
    ctx.lineTo(6, -20); ctx.lineTo(13, -27); ctx.lineTo(13, -17);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e2543e';
    ctx.beginPath(); ctx.arc(0, -19, 3.4, 0, 7); ctx.fill();
  } else if (u.shape === 'spitter') {
    ctx.fillStyle = '#93335f';
    ctx.beginPath(); ctx.ellipse(0, 9, 6, 4.5, 0, 0, 7); ctx.fill();
  } else if (u.shape === 'mender') {
    ctx.fillStyle = '#b6ff7a';
    ctx.fillRect(-2.5, -20, 5, 13); ctx.fillRect(-6.5, -16, 13, 5);
  } else if (u.shape === 'skitter') {
    ctx.strokeStyle = u.colour; ctx.lineWidth = 3; ctx.lineCap = 'round';
    for (const side of [-1, 1]) for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(side * 13, 4 + i * 5);
      ctx.lineTo(side * 23, 12 + i * 5);
      ctx.stroke();
    }
  } else if (u.shape === 'brute') {
    ctx.fillStyle = '#2b1638';
    ctx.beginPath(); ctx.arc(-17, -8, 8, 0, 7); ctx.arc(17, -8, 8, 0, 7); ctx.fill();
  }
  ctx.restore();
}

// Floating damage / miss / heal callouts, in-scene where they happened.
export function drawCallouts(ctx, state) {
  for (const c of state.callouts) {
    const age = state.time - c.born;
    if (age > c.life) continue;
    const [cx, cy] = tileCentre(c.x, c.y);
    const rise = state.shotMode ? 0 : Math.min(26, age * 22);
    const alpha = state.shotMode ? 1 : Math.max(0, 1 - age / c.life);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = `bold ${c.big ? 21 : 17}px system-ui, sans-serif`;
    const w = ctx.measureText(c.text).width + 20;
    const x = Math.max(BX + 4, Math.min(BX + COLS * TILE - w - 4, cx - w / 2));
    const y = cy - 58 - rise;
    ctx.fillStyle = 'rgba(18,30,16,0.9)';
    roundRect(ctx, x, y, w, c.big ? 32 : 27, 9); ctx.fill();
    ctx.strokeStyle = c.colour; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = c.colour;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(c.text, x + w / 2, y + (c.big ? 17 : 14));
    ctx.restore();
  }
}
