// Sunward Orchard — everything around the board: objective banner, round and sun
// indicators, the turn-order strip, unit cards with exact HP, the damage forecast
// panel (damage, hit chance, kill marker, why it might miss, counterattack),
// ability buttons, the battle log, controls bar, and graft / victory overlays.
// Buttons are laid out once here and shared with input.js so what you see is
// exactly what you can click.

import { TOOLS } from './classes-and-blight.js';
import { selected, byId, living } from './battle-state.js';
import { forecast } from './damage-forecast.js';
import { sunLabel, isSunlit } from './sun-band.js';
import { BX, BY, TILE } from './render-terraces.js';
import { COLS } from './sun-band.js';
import { isMuted } from './audio.js';

export const PANEL_X = 676;
export const PANEL_W = 590;

function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }

function wrap(ctx, text, x, y, maxW, lineH) {
  const words = text.split(' ');
  let line = '', yy = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxW && line) { ctx.fillText(line, x, yy); line = word; yy += lineH; }
    else line = test;
  }
  if (line) ctx.fillText(line, x, yy);
  return yy + lineH;
}

// The clickable layout for the current state. input.js hit-tests this same list.
export function layoutButtons(state) {
  const buttons = [];
  const add = (id, x, y, w, h, label, opts = {}) => buttons.push({ id, x, y, w, h, label, ...opts });
  if (state.phase === 'graft') {
    state.graftChoices.forEach((g, i) => add(`graft:${g.id}`, 190 + i * 310, 300, 280, 190, g.name, { graft: g }));
    return buttons;
  }
  if (state.phase === 'victory' || state.phase === 'defeat') {
    add('next', 440, 520, 400, 58, state.phase === 'defeat' ? '↻ Retry this terrace'
      : state.mode === 'skirmish' ? `▶ Wave ${state.wave + 1}` : '▶ Play again — Terrace 1', { primary: true });
    add('skirmish', 440, 592, 400, 48, '⚔ Skirmish (endless waves)');
    add('campaign', 14, 656, 170, 46, '🌻 Campaign');
    add('restart', 394, 656, 170, 46, '↻ Restart map');
    add('mute', 574, 656, 130, 46, isMuted() ? '🔇 Muted (M)' : '🔊 Sound (M)');
    return buttons;
  }
  const unit = selected(state);
  if (state.pending) {
    add('confirm', PANEL_X + 18, 470, 265, 56, '⚔ CONFIRM ATTACK', { primary: true });
    add('cancel', PANEL_X + 297, 470, 265, 56, '✕ Cancel');
  } else if (unit && unit.side === 'garden' && state.phase === 'player') {
    unit.tools.forEach((toolId, i) => {
      const tool = TOOLS[toolId];
      add(`tool:${toolId}`, PANEL_X + 18 + i * 281, 452, 267, 62,
        `${i + 1} ${tool.icon} ${tool.name}  ☀×${tool.charge}`,
        { disabled: unit.acted || unit.charge < tool.charge, active: state.toolMode === toolId, tool });
    });
    add('wait', PANEL_X + 18, 526, 267, 50, '⌛ Wait (done)', { disabled: unit.moved && unit.acted });
    add('nextunit', PANEL_X + 299, 526, 267, 50, '⇥ Next gardener');
  }
  add('endturn', PANEL_X + 18, 588, PANEL_W - 36, 54,
    state.phase === 'enemy' ? '☠ BLIGHT PHASE…' : '▶ END TURN — blight moves, then the sun sweeps',
    { primary: true, disabled: state.phase !== 'player' });
  // Controls bar.
  add('campaign', 14, 656, 170, 46, '🌻 Campaign');
  add('skirmish', 194, 656, 190, 46, '⚔ Skirmish');
  add('restart', 394, 656, 170, 46, '↻ Restart map');
  add('mute', 574, 656, 130, 46, isMuted() ? '🔇 Muted (M)' : '🔊 Sound (M)');
  return buttons;
}

export function drawHud(ctx, state) {
  drawBackground(ctx, state);
  drawTopBar(ctx, state);
  drawPanel(ctx, state);
  drawControlsBar(ctx, state);
  for (const b of layoutButtons(state)) drawButton(ctx, b, state);
}

// Drawn after the board so banners and end panels sit above the terrace.
export function drawOverlays(ctx, state) {
  if (state.phase === 'enemy') drawPhaseBanner(ctx, '☠ BLIGHT PHASE — watch their intent labels');
  if (state.phase === 'graft') { drawGraftOverlay(ctx, state); }
  if (state.phase === 'victory') drawEndOverlay(ctx, state, true);
  if (state.phase === 'defeat') drawEndOverlay(ctx, state, false);
  if (state.phase === 'graft' || state.phase === 'victory' || state.phase === 'defeat') {
    for (const b of layoutButtons(state)) if (!b.graft) drawButton(ctx, b, state);
  }
}

function drawBackground(ctx, state) {
  const grad = ctx.createLinearGradient(0, 0, 0, 720);
  grad.addColorStop(0, '#bfe8ff');
  grad.addColorStop(0.35, '#e8f7c8');
  grad.addColorStop(1, '#7fb84e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1280, 720);
  // Distant orchard hills + tree crowns along the top.
  ctx.fillStyle = 'rgba(90,160,70,0.55)';
  ctx.beginPath();
  ctx.ellipse(180, 92, 320, 46, 0, Math.PI, 0);
  ctx.ellipse(760, 96, 420, 54, 0, Math.PI, 0);
  ctx.ellipse(1220, 90, 260, 44, 0, Math.PI, 0);
  ctx.fill();
  for (let i = 0; i < 14; i++) {
    const x = 30 + i * 94 + (i % 3) * 12;
    ctx.fillStyle = i % 2 ? '#3f8f3a' : '#4da344';
    ctx.beginPath(); ctx.arc(x, 74, 24, 0, 7); ctx.arc(x + 20, 82, 18, 0, 7); ctx.fill();
    ctx.fillStyle = '#e2543e';
    ctx.beginPath(); ctx.arc(x - 8, 68, 3.4, 0, 7); ctx.arc(x + 12, 78, 3.4, 0, 7); ctx.fill();
  }
}

function drawTopBar(ctx, state) {
  ctx.fillStyle = 'rgba(24,58,28,0.94)';
  rr(ctx, 8, 8, 1264, 80, 14); ctx.fill();
  ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 27px system-ui, sans-serif';
  ctx.fillText('☀ SUNWARD ORCHARD', 24, 32);
  ctx.fillStyle = '#eaffea';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillText(state.terrace.name, 24, 64);
  // Objective banner, centre.
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 21px system-ui, sans-serif';
  ctx.fillText(`🎯 ${state.terrace.objective}`, 700, 32);
  ctx.fillStyle = '#b6ff7a';
  ctx.font = 'bold 16px system-ui, sans-serif';
  const blightLeft = living(state, 'blight').length;
  ctx.fillText(`Gardeners standing: ${living(state, 'garden').length}/6    Blight left: ${blightLeft}    Hedges pruned: ${state.stats.pruned}`, 700, 64);
  // Round + phase + sun, right.
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText(`ROUND ${state.round}`, 1252, 30);
  ctx.fillStyle = state.phase === 'player' ? '#7be382' : '#ff9ecb';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText(state.phase === 'player' ? '🌻 YOUR PHASE' : state.phase === 'enemy' ? '☠ BLIGHT PHASE' : state.phase.toUpperCase(), 1252, 56);
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText(sunLabel(state.sun), 1252, 76);
}

function drawPanel(ctx, state) {
  ctx.fillStyle = 'rgba(255,253,240,0.96)';
  rr(ctx, PANEL_X, BY - 6, PANEL_W, 552, 14); ctx.fill();
  ctx.strokeStyle = '#6b4423'; ctx.lineWidth = 3; ctx.stroke();
  drawTurnStrip(ctx, state);
  const unit = selected(state);
  if (state.pending) drawForecast(ctx, state);
  else if (unit) drawUnitCard(ctx, state, unit);
  if (!state.pending && state.log[0]) {
    ctx.fillStyle = '#5a6b4a';
    ctx.font = 'italic 14.5px system-ui, sans-serif';
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    let line = `• ${state.log[0]}`;
    if (ctx.measureText(line).width > PANEL_W - 36) {
      while (ctx.measureText(`${line}…`).width > PANEL_W - 36 && line.length > 10) line = line.slice(0, -2);
      line += '…';
    }
    ctx.fillText(line, PANEL_X + 16, 436);
  }
  drawLog(ctx, state);
}

function drawTurnStrip(ctx, state) {
  ctx.fillStyle = '#274d1e';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('TURN ORDER — gardeners act, then blight:', PANEL_X + 16, BY + 12);
  const order = [...state.units].sort((a, b) => (a.side === b.side ? a.id - b.id : a.side === 'garden' ? -1 : 1));
  const chipW = Math.min(44, (PANEL_W - 24) / order.length);
  order.forEach((u, i) => {
    const x = PANEL_X + 12 + i * chipW, y = BY + 26;
    const dead = u.hp <= 0;
    ctx.fillStyle = dead ? '#c9c9c9' : u.side === 'garden' ? '#e6f7dc' : '#f3e2f5';
    rr(ctx, x, y, chipW - 4, 52, 8); ctx.fill();
    ctx.strokeStyle = u.id === state.selectedId ? '#2e8cff' : u.side === 'garden' ? '#3f9e57' : '#7d2a6e';
    ctx.lineWidth = u.id === state.selectedId ? 3.5 : 1.8; ctx.stroke();
    ctx.fillStyle = dead ? '#888' : u.colour;
    ctx.beginPath(); ctx.arc(x + (chipW - 4) / 2, y + 16, 10, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(u.side === 'garden' ? u.name[0] : u.boss ? '♛' : '☠', x + (chipW - 4) / 2, y + 17);
    ctx.fillStyle = dead ? '#888' : '#1c2b16';
    ctx.font = 'bold 11.5px system-ui, sans-serif';
    ctx.fillText(dead ? '✕' : `${u.hp}`, x + (chipW - 4) / 2, y + 38);
    ctx.font = '9px system-ui, sans-serif';
    ctx.fillText('HP', x + (chipW - 4) / 2, y + 48);
  });
}

function drawUnitCard(ctx, state, unit) {
  const x = PANEL_X + 16;
  let y = BY + 100;
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillStyle = unit.colour;
  ctx.beginPath(); ctx.arc(x + 22, y + 16, 21, 0, 7); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(unit.side === 'garden' ? unit.name[0] : '☠', x + 22, y + 17);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#1c2b16';
  ctx.font = 'bold 25px system-ui, sans-serif';
  ctx.fillText(unit.name, x + 54, y + 8);
  ctx.fillStyle = '#5a6b4a';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText(unit.side === 'garden' ? unit.role : `${unit.role} — intent shown over its head`, x + 54, y + 32);
  y += 56;
  // Exact numbers row.
  const inSun = isSunlit(state.sun, state.grid, unit.x, unit.y);
  const stats = [
    [`HP ${unit.hp}/${unit.maxHp}${unit.shield ? ` +${unit.shield}🛡` : ''}`, '#c0392b'],
    [`MOVE ${unit.move}`, '#2e7fc2'],
    [`ATK ${unit.atk}`, '#e2543e'],
    [`DEF ${unit.def}`, '#5a6b4a'],
    [`RANGE ${unit.range}`, '#7d2a6e'],
    [unit.side === 'garden' ? `☀ CHARGE ${unit.charge}/3` : inSun ? '☀ SCORCHING' : 'in shade', '#b8860b'],
  ];
  let sx = x;
  ctx.font = 'bold 15px system-ui, sans-serif';
  for (const [label, colour] of stats) {
    const w = ctx.measureText(label).width + 18;
    ctx.fillStyle = '#ffffff';
    rr(ctx, sx, y, w, 30, 8); ctx.fill();
    ctx.strokeStyle = colour; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = colour;
    ctx.textAlign = 'center';
    ctx.fillText(label, sx + w / 2, y + 16);
    sx += w + 8;
  }
  ctx.textAlign = 'left';
  y += 46;
  ctx.fillStyle = '#33402a';
  ctx.font = '16px system-ui, sans-serif';
  if (unit.side === 'garden') {
    y = wrap(ctx, unit.blurb, x, y, PANEL_W - 32, 21);
    const status = state.phase === 'enemy' ? 'Blight phase — their intent labels show each plan. Cover and shade decide who survives it.'
      : unit.acted && unit.moved ? 'Done for this round.'
      : state.toolMode ? `Choose a target for ${TOOLS[state.toolMode].name} (gold tiles). Esc cancels.`
      : unit.moved ? 'Moved. Now click a blight in red range to attack, use a tool, or Wait.'
      : 'Click a blue tile to move, a blight in red range to attack, or pick a tool below.';
    ctx.fillStyle = '#274d1e';
    ctx.font = 'bold 16.5px system-ui, sans-serif';
    y = wrap(ctx, status, x, y + 2, PANEL_W - 32, 22);
    if (inSun) {
      ctx.fillStyle = '#b8860b';
      ctx.font = 'bold 15.5px system-ui, sans-serif';
      ctx.fillText('☀ Standing in sunlight: heals + gains charge when the round ends.', x, y + 4);
    }
  } else {
    y = wrap(ctx, 'Blight scorches for 3 at round end if it stands in the sun band. Hedges give it cover — prune them, or flank it.', x, y, PANEL_W - 32, 21);
  }
}

function drawForecast(ctx, state) {
  const attacker = byId(state, state.pending.attackerId);
  const defender = byId(state, state.pending.defenderId);
  if (!attacker || !defender) return;
  const fc = forecast(state, attacker, defender);
  const x = PANEL_X + 16;
  let y = BY + 100;
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#8f1020';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('⚔ DAMAGE FORECAST', x, y);
  y += 34;
  ctx.fillStyle = '#1c2b16';
  ctx.font = 'bold 21px system-ui, sans-serif';
  ctx.fillText(`${attacker.name}  →  ${defender.name}`, x, y);
  y += 36;
  const boxes = [
    [`DAMAGE ${fc.damage}`, '#e2543e'],
    [`HIT ${fc.hit}%`, '#2e7fc2'],
    [fc.kills ? '☠ KILL!' : `leaves ${Math.max(0, defender.hp + (defender.shield || 0) - fc.damage)} HP`, fc.kills ? '#8f1020' : '#5a6b4a'],
  ];
  let sx = x;
  ctx.font = 'bold 20px system-ui, sans-serif';
  for (const [label, colour] of boxes) {
    const w = ctx.measureText(label).width + 26;
    ctx.fillStyle = fc.kills && label.includes('KILL') ? '#ffe1e1' : '#ffffff';
    rr(ctx, sx, y, w, 42, 10); ctx.fill();
    ctx.strokeStyle = colour; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = colour;
    ctx.textAlign = 'center';
    ctx.fillText(label, sx + w / 2, y + 22);
    sx += w + 10;
  }
  ctx.textAlign = 'left';
  y += 62;
  ctx.font = 'bold 16.5px system-ui, sans-serif';
  if (fc.reasons.length) {
    ctx.fillStyle = '#7a4a00';
    const text = fc.reasons.map(([p, r]) => `${r} (${p > 0 ? '−' : '+'}${Math.abs(p)}% hit)`).join('   ·   ');
    y = wrap(ctx, `Why it might miss: ${text}`, x, y, PANEL_W - 32, 22);
  } else {
    ctx.fillStyle = '#3f9e57';
    ctx.fillText('Clear shot — nothing between them.', x, y);
    y += 24;
  }
  ctx.font = 'bold 16.5px system-ui, sans-serif';
  if (fc.counter) {
    ctx.fillStyle = '#8f1020';
    y = wrap(ctx, `Counterattack if it survives: ${fc.counter.damage} damage at ${fc.counter.hit}%${fc.counter.kills ? ' — THAT WOULD FELL ' + attacker.name + '!' : ''}`, x, y + 2, PANEL_W - 32, 22);
  } else if (!fc.kills) {
    ctx.fillStyle = '#3f9e57';
    ctx.fillText('No counterattack — it cannot reach back.', x, y + 2);
    y += 24;
  }
  // Defender HP bar with the forecast damage marked as the pale chunk.
  y += 14;
  ctx.fillStyle = '#33402a';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText(`${defender.name} HP ${defender.hp}/${defender.maxHp}${defender.shield ? ` +${defender.shield} shield` : ''}`, x, y);
  y += 18;
  const barW = PANEL_W - 32;
  ctx.fillStyle = '#e8e0cc';
  rr(ctx, x, y, barW, 20, 6); ctx.fill();
  ctx.fillStyle = '#e2543e';
  rr(ctx, x, y, barW * Math.max(0, defender.hp / defender.maxHp), 20, 6); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  const chunkW = barW * Math.min(defender.hp, fc.damage) / defender.maxHp;
  ctx.fillRect(x + barW * Math.max(0, defender.hp / defender.maxHp) - chunkW, y + 2, chunkW, 16);
  ctx.strokeStyle = '#6b4423'; ctx.lineWidth = 2;
  rr(ctx, x, y, barW, 20, 6); ctx.stroke();
  ctx.fillStyle = '#b8860b';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText(isSunlit(state.sun, state.grid, defender.x, defender.y)
    ? '☀ The target stands in sunlight — it scorches again at round end if it lives.'
    : 'The target is in shade. Prune a hedge or wait for the band to reach it.', x, y + 42);
  // Confirm/cancel buttons sit directly below (Enter / Esc work too).
}

function drawLog(ctx, state) {
  // Extra log lines only when the tool buttons are not occupying the panel.
  if (state.pending || state.phase === 'player') return;
  const x = PANEL_X + 16;
  let y = BY + 380;
  ctx.fillStyle = '#5a6b4a';
  ctx.font = '14.5px system-ui, sans-serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  for (const line of state.log.slice(1, 4)) {
    if (y > 560) break;
    y = wrap(ctx, `• ${line}`, x, y, PANEL_W - 32, 19) + 4;
  }
}

function drawControlsBar(ctx, state) {
  ctx.fillStyle = 'rgba(24,58,28,0.94)';
  rr(ctx, 8, 648, 1264, 64, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,210,62,0.7)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#eaffea';
  ctx.font = 'bold 13.5px system-ui, sans-serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('Click select·move·target | WASD+Enter | Tab next | 1-2 tools | E end | M mute', 718, 680);
}

function drawButton(ctx, b, state) {
  if (b.graft) return drawGraftCard(ctx, b);
  ctx.save();
  if (b.disabled) ctx.globalAlpha = 0.45;
  ctx.fillStyle = b.active ? '#ffd23e' : b.primary ? '#2e9e4f' : '#ffffff';
  rr(ctx, b.x, b.y, b.w, b.h, 12); ctx.fill();
  ctx.strokeStyle = b.primary ? '#1e6b34' : '#6b4423';
  ctx.lineWidth = 2.5; ctx.stroke();
  ctx.fillStyle = b.primary ? '#ffffff' : '#274d1e';
  ctx.font = `bold ${b.h > 52 ? 19 : 16.5}px system-ui, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 1);
  ctx.restore();
}

function drawPhaseBanner(ctx, text) {
  ctx.fillStyle = 'rgba(43,16,53,0.92)';
  rr(ctx, BX + 60, BY + 14, COLS * TILE - 120, 46, 12); ctx.fill();
  ctx.strokeStyle = '#ff9ecb'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.fillStyle = '#ffd9ec';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, BX + (COLS * TILE) / 2, BY + 38);
}

function drawGraftOverlay(ctx, state) {
  ctx.fillStyle = 'rgba(20,40,18,0.72)';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 38px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('🌿 TERRACE CLEARED — CHOOSE A GRAFT', 640, 190);
  ctx.fillStyle = '#eaffea';
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillText(`Round ${state.round} · ${living(state, 'garden').length}/6 gardeners standing · hedges pruned ${state.stats.pruned} · sunlight scorch dealt ${state.stats.scorched}`, 640, 232);
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillText('One graft, party-wide, for the rest of the campaign. Click a card (or press 1-3).', 640, 264);
  for (const b of layoutButtons(state)) drawGraftCard(ctx, b);
}

function drawGraftCard(ctx, b) {
  const g = b.graft;
  ctx.fillStyle = '#fffdf0';
  rr(ctx, b.x, b.y, b.w, b.h, 16); ctx.fill();
  ctx.strokeStyle = '#2e9e4f'; ctx.lineWidth = 4; ctx.stroke();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = '44px system-ui, sans-serif';
  ctx.fillText(g.icon, b.x + b.w / 2, b.y + 48);
  ctx.fillStyle = '#274d1e';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText(g.name, b.x + b.w / 2, b.y + 92);
  ctx.fillStyle = '#33402a';
  ctx.font = '16.5px system-ui, sans-serif';
  const words = g.blurb.split(' ');
  let line = '', y = b.y + 124;
  for (const word of words) {
    if (ctx.measureText(`${line} ${word}`).width > b.w - 36 && line) {
      ctx.fillText(line, b.x + b.w / 2, y); line = word; y += 22;
    } else line = line ? `${line} ${word}` : word;
  }
  if (line) ctx.fillText(line, b.x + b.w / 2, y);
}

function drawEndOverlay(ctx, state, won) {
  ctx.fillStyle = won ? 'rgba(30,70,25,0.55)' : 'rgba(43,16,53,0.66)';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.fillStyle = '#fffdf0';
  rr(ctx, 355, 140, 570, 350, 20); ctx.fill();
  ctx.strokeStyle = won ? '#ffd23e' : '#7d2a6e'; ctx.lineWidth = 5; ctx.stroke();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = won ? '#b8860b' : '#5b2a86';
  ctx.font = 'bold 29px system-ui, sans-serif';
  const title = !won ? 'THE BLIGHT PREVAILS'
    : state.mode === 'skirmish' ? `WAVE ${state.wave} CLEARED!`
    : '☀ THE ORCHARD IS SUNWARD AGAIN';
  ctx.fillText(title, 640, 205);
  ctx.fillStyle = '#33402a';
  ctx.font = 'bold 19px system-ui, sans-serif';
  const graftNames = Object.keys(state.grafts).filter((k) => state.grafts[k]);
  const lines = [
    state.mode === 'campaign' && won ? 'The Blight Queen has fallen. Every terrace drinks the light.' : won ? 'The wave breaks against your hedges and sunlight.' : 'The gardeners fall back to the potting shed to regroup.',
    '',
    `Rounds fought: ${state.round}      Gardeners standing: ${living(state, 'garden').length}/6`,
    `Blight felled: ${state.stats.felled}      Hedges pruned: ${state.stats.pruned}`,
    `Sunlight scorch dealt: ${state.stats.scorched}      Healing done: ${state.stats.healed}`,
    graftNames.length ? `Grafts taken: ${graftNames.join(', ')}` : 'Grafts taken: none',
  ];
  lines.forEach((line, i) => ctx.fillText(line, 640, 258 + i * 34));
}
