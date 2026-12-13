// Sunward Orchard — the conductor: owns the current battle, turns clicks and keys
// into moves, attacks, tools and end-turns, runs the blight phase one readable
// step at a time, carries grafts and wounds between terraces, and stages the
// four screenshot states (?shot=1..4) through this same renderer.

import { TOOLS } from './classes-and-blight.js';
import {
  newBattle, unitAt, byId, living, selected, moveRange, hurt, useTool,
  resolveSun, checkEnd, freshRound, say, callout,
} from './battle-state.js';
import { forecast, rollHit, mainMissReason, dist } from './damage-forecast.js';
import { enemyAct } from './enemy-intent-ai.js';
import { drawBoard, drawCallouts } from './render-terraces.js';
import { drawHud, drawOverlays } from './render-hud.js';
import { attachInput } from './input.js';
import { sfx, toggleMute } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

// Small seeded RNG so a battle is reproducible; screenshots never roll dice.
let seed = 20261213;
function rng() {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
}

let grafts = {};
let state = newBattle(0, grafts);
let enemyTimer = 0;

function announce() {
  statusEl.textContent = `${state.terrace.name}. Round ${state.round}. ${state.log[0] || ''}`;
}

function carryWounds(next) {
  const before = new Map(state.units.filter((u) => u.side === 'garden').map((u) => [u.defId, u]));
  for (const u of next.units) {
    if (u.side !== 'garden') continue;
    const old = before.get(u.defId);
    if (old) {
      u.hp = Math.max(1, Math.min(u.maxHp, old.hp + (grafts.bark ? 6 : 0)));
      u.charge = old.charge;
    }
  }
  return next;
}

function startBattle(mapIndex, mode = 'campaign', wave = 1, keepWounds = false) {
  const next = newBattle(mapIndex, grafts, mode, wave);
  state = keepWounds ? carryWounds(next) : next;
  enemyTimer = 0;
  announce();
}

function afterAction() {
  const ended = checkEnd(state);
  if (ended === 'victory') sfx.victory();
  if (ended === 'defeat') sfx.defeat();
  if (ended === 'graft') sfx.victory();
  announce();
  return ended;
}

function selectNextGardener() {
  const gardeners = living(state, 'garden');
  if (!gardeners.length) return;
  const ready = gardeners.filter((u) => !(u.moved && u.acted));
  const pool = ready.length ? ready : gardeners;
  const idx = pool.findIndex((u) => u.id === state.selectedId);
  const next = pool[(idx + 1) % pool.length];
  state.selectedId = next.id;
  state.cursor = { x: next.x, y: next.y };
  state.toolMode = null;
  sfx.select();
}

function resolveAttack(attacker, defender) {
  const fc = forecast(state, attacker, defender);
  attacker.acted = true;
  state.pending = null;
  if (rollHit(fc, rng)) {
    sfx.hit();
    const fell = hurt(state, defender, fc.damage);
    say(state, `${attacker.name} hit ${defender.name} for ${fc.damage}${fell ? ' — down it goes' : ''}.`);
    if (fell) sfx.fall();
    if (!fell && fc.counter && defender.hp > 0) {
      if (rollHit(fc.counter, rng)) {
        hurt(state, attacker, fc.counter.damage, `COUNTER -${fc.counter.damage}`);
        say(state, `${defender.name} countered for ${fc.counter.damage}.`);
      } else {
        callout(state, attacker.x, attacker.y, `COUNTER MISSED — ${mainMissReason(forecast(state, defender, attacker))}`, '#cfe8ff');
      }
    }
  } else {
    sfx.miss();
    callout(state, defender.x, defender.y, `MISSED — ${mainMissReason(fc)}`, '#cfe8ff', true);
    say(state, `${attacker.name} missed ${defender.name}: ${mainMissReason(fc)} (${fc.hit}% to hit).`);
  }
  afterAction();
}

function tryToolTarget(unit, toolId, x, y) {
  const tool = TOOLS[toolId];
  const range = toolId === 'prune' && grafts.shears ? 2 : tool.range;
  const d = Math.abs(x - unit.x) + Math.abs(y - unit.y);
  if (d < 1 || d > range) { say(state, `${tool.name} reaches ${range} tile(s) — that target is too far.`); return; }
  const target = unitAt(state, x, y);
  if (tool.kind === 'prune') {
    if (state.grid[y][x] !== 'H') { say(state, 'Prune needs a hedge tile.'); return; }
    useTool(state, unit, toolId, { x, y }, rng);
    sfx.prune();
  } else if (tool.kind === 'heal' || tool.kind === 'shield') {
    if (!target || target.side !== 'garden') { say(state, `${tool.name} needs a gardener target.`); return; }
    useTool(state, unit, toolId, target, rng);
    sfx.heal();
  } else {
    if (!target || target.side !== 'blight') { say(state, `${tool.name} needs a blight target.`); return; }
    useTool(state, unit, toolId, target, rng);
    sfx.hit();
    if (target.hp <= 0) sfx.fall();
  }
  state.toolMode = null;
  afterAction();
}

const actions = {
  hover(x, y) { state.cursor = { x, y }; },
  cancel() {
    state.pending = null;
    state.toolMode = null;
    sfx.cancel();
  },
  numberKey(n) {
    if (state.phase === 'graft') {
      const choice = state.graftChoices[n - 1];
      if (choice) actions.button(`graft:${choice.id}`);
      return;
    }
    const unit = selected(state);
    if (unit && unit.side === 'garden' && unit.tools[n - 1]) actions.button(`tool:${unit.tools[n - 1]}`);
  },
  tile(x, y) {
    if (state.phase !== 'player') return;
    state.cursor = { x, y };
    const unit = selected(state);
    const clicked = unitAt(state, x, y);
    if (state.pending) {
      if (clicked && clicked.id === state.pending.defenderId) actions.button('confirm');
      else actions.cancel();
      return;
    }
    if (unit && unit.side === 'garden' && state.toolMode) {
      tryToolTarget(unit, state.toolMode, x, y);
      return;
    }
    if (clicked && clicked.side === 'garden') {
      state.selectedId = clicked.id;
      sfx.select();
      return;
    }
    if (clicked && clicked.side === 'blight') {
      if (unit && unit.side === 'garden' && !unit.acted && dist(unit, clicked) <= unit.range) {
        state.pending = { attackerId: unit.id, defenderId: clicked.id };
        sfx.select();
      } else {
        state.selectedId = clicked.id;
        say(state, `${clicked.name}: HP ${clicked.hp}/${clicked.maxHp}. Its intent label shows its plan.`);
      }
      return;
    }
    if (unit && unit.side === 'garden' && !unit.moved) {
      if (moveRange(state, unit).some(([mx, my]) => mx === x && my === y)) {
        unit.x = x; unit.y = y; unit.moved = true;
        sfx.move();
        say(state, `${unit.name} moved. ${unit.acted ? '' : 'Now attack, use a tool, or Wait.'}`);
        announce();
      }
    }
  },
  button(id) {
    if (id === 'mute') { toggleMute(); return; }
    if (id === 'campaign') { grafts = {}; seed = 20261213; startBattle(0); sfx.confirm(); return; }
    if (id === 'skirmish') { grafts = {}; startBattle(1, 'skirmish', 1); sfx.confirm(); return; }
    if (id === 'restart') { startBattle(state.mapIndex, state.mode, state.wave); sfx.confirm(); return; }
    if (id.startsWith('graft:')) {
      const graftId = id.slice(6);
      grafts = { ...grafts, [graftId]: true };
      sfx.heal();
      startBattle(state.mapIndex + 1, 'campaign', 1, true);
      say(state, `Graft taken. Onward to ${state.terrace.name}.`);
      return;
    }
    if (id === 'next') {
      if (state.phase === 'defeat') startBattle(state.mapIndex, state.mode, state.wave);
      else if (state.mode === 'skirmish') startBattle(1, 'skirmish', state.wave + 1, true);
      else { grafts = {}; startBattle(0); }
      sfx.confirm();
      return;
    }
    if (state.phase !== 'player') return;
    const unit = selected(state);
    if (id === 'nextunit') { selectNextGardener(); return; }
    if (id === 'confirm' && state.pending) {
      resolveAttack(byId(state, state.pending.attackerId), byId(state, state.pending.defenderId));
      return;
    }
    if (id === 'cancel') { actions.cancel(); return; }
    if (id === 'wait' && unit && unit.side === 'garden') {
      unit.moved = true; unit.acted = true;
      say(state, `${unit.name} waits in the ${'sunshine'}.`);
      selectNextGardener();
      return;
    }
    if (id.startsWith('tool:') && unit && unit.side === 'garden') {
      const toolId = id.slice(5);
      const tool = TOOLS[toolId];
      if (unit.acted || unit.charge < tool.charge) return;
      if (tool.kind === 'chorus') {
        useTool(state, unit, toolId, null, rng);
        sfx.heal();
        afterAction();
      } else {
        state.toolMode = state.toolMode === toolId ? null : toolId;
        say(state, `${tool.name}: ${tool.blurb} Click a target in the gold tiles.`);
        sfx.select();
      }
      announce();
      return;
    }
    if (id === 'endturn') {
      state.pending = null;
      state.toolMode = null;
      // The sun settles accounts first: gardeners heal and charge, blight scorches,
      // then the band sweeps one step and the blight takes its phase.
      const before = living(state, 'blight').length;
      resolveSun(state);
      sfx.sun();
      if (living(state, 'blight').length < before) sfx.scorch();
      if (afterAction()) return;
      state.phase = 'enemy';
      state.enemyQueue = living(state, 'blight').map((u) => u.id);
      enemyTimer = 0.55;
      sfx.enemy();
      say(state, 'Blight phase — their intent labels show each plan.');
      announce();
    }
  },
};

attachInput(canvas, () => state, actions);

// ---- Screenshot staging: real states through the real renderer (?shot=1..4) ----
function place(defId, x, y, hp, charge) {
  const u = state.units.find((unit) => unit.defId === defId && unit.hp > 0) || state.units.find((unit) => unit.defId === defId);
  if (!u) return null;
  u.x = x; u.y = y;
  if (hp !== undefined) u.hp = hp;
  if (charge !== undefined) u.charge = charge;
  return u;
}

function stageShot(n) {
  state.shotMode = true;
  state.time = 10;
  if (n === 1) {
    grafts = { thorn: true, solar: true };
    state = newBattle(3, grafts);
    state.shotMode = true; state.time = 10; state.round = 5;
    state.sun.pos = 5; state.sun.dir = 1;
    state.stats = { pruned: 3, scorched: 12, healed: 18, felled: 2 };
    place('pruner', 3, 4, 19, 2); place('sun', 5, 4, 14, 3); place('rain', 4, 6, 20, 2);
    place('bee', 6, 7, 11, 1); place('knight', 6, 3, 24, 1); place('compost', 3, 5, 17, 2);
    const queen = place('queen', 8, 4, 5);
    place('husk', 8, 2, 18); place('mender', 10, 7, 14); place('mite', 7, 6, 6); place('skitter', 9, 7, 8);
    const thorns = state.units.filter((u) => u.defId === 'thorn');
    thorns[0].x = 10; thorns[0].y = 8; thorns[0].hp = 9;
    thorns[1].x = 11; thorns[1].y = 1;
    const solana = state.units.find((u) => u.defId === 'sun');
    state.selectedId = solana.id;
    state.cursor = { x: 8, y: 4 };
    state.pending = { attackerId: solana.id, defenderId: queen.id };
    callout(state, 7, 6, '☀ SCORCH -3', '#ffd23e', true);
    callout(state, 9, 3, '-9', '#ffd23e', true);
    say(state, 'Solana lines up the Queen — forecast open, kill on the table.');
  } else if (n === 2) {
    grafts = { shears: true };
    state = newBattle(2, grafts);
    state.shotMode = true; state.time = 10; state.round = 3;
    state.sun.pos = 3; state.sun.width = 3; state.sun.dir = 1;
    state.stats.pruned = 2;
    state.grid[3][4] = '.'; // the hedge Mama Prune just cut: the lane lights up
    place('pruner', 3, 3, 21, 2); place('sun', 4, 4, 18, 3); place('rain', 2, 6, 16, 1);
    place('bee', 5, 6, 19, 2); place('knight', 3, 2, 27, 1); place('compost', 1, 5, 22, 2);
    place('husk', 7, 3, 22); place('mender', 10, 6, 14); place('skitter', 11, 8, 8);
    const mites = state.units.filter((u) => u.defId === 'mite');
    mites[0].x = 8; mites[0].y = 1; mites[1].x = 9; mites[1].y = 8;
    const thorns = state.units.filter((u) => u.defId === 'thorn');
    thorns[0].x = 10; thorns[0].y = 4; thorns[1].x = 5; thorns[1].y = 4; thorns[1].hp = 7;
    const mama = state.units.find((u) => u.defId === 'pruner');
    state.selectedId = mama.id;
    state.toolMode = 'prune';
    state.cursor = { x: 5, y: 3 };
    callout(state, 4, 3, 'PRUNED! Sun lane open', '#b6ff7a', true);
    callout(state, 5, 5, '☀ SCORCH -3', '#ffd23e');
    say(state, 'Mama Prune cut the hedge — sunlight pours down the lane onto the blight.');
  } else if (n === 3) {
    grafts = { bark: true };
    state = newBattle(2, grafts);
    state.shotMode = true; state.time = 10; state.round = 4;
    state.phase = 'enemy';
    state.sun.pos = 6; state.sun.width = 2; state.sun.dir = -1;
    state.stats = { pruned: 4, scorched: 9, healed: 11, felled: 1 };
    place('pruner', 3, 5, 15, 1); place('sun', 5, 4, 12, 2); place('rain', 2, 7, 20, 2);
    place('bee', 5, 8, 9, 1); place('knight', 3, 3, 21, 0); place('compost', 4, 7, 18, 2);
    place('husk', 8, 3, 19); place('mender', 9, 6, 11); place('skitter', 10, 8, 3);
    const mites = state.units.filter((u) => u.defId === 'mite');
    mites[0].x = 7; mites[0].y = 1; mites[1].x = 8; mites[1].y = 8;
    const thorns = state.units.filter((u) => u.defId === 'thorn');
    thorns[0].x = 9; thorns[0].y = 4; thorns[1].x = 7; thorns[1].y = 6;
    state.selectedId = state.units.find((u) => u.defId === 'knight').id;
    callout(state, 3, 3, 'MISSED — hedge cover', '#cfe8ff', true);
    callout(state, 5, 8, '-6', '#ff6b5e', true);
    callout(state, 8, 3, '✚ +8', '#7be382');
    say(state, 'The spitter’s shot broke on the hedge — cover works both ways.');
  } else if (n === 4) {
    grafts = { bark: true, thorn: true, solar: true };
    state = newBattle(3, grafts);
    state.shotMode = true; state.time = 10; state.round = 6;
    state.phase = 'victory';
    state.sun.pos = 7; state.sun.dir = 1;
    state.stats = { pruned: 5, scorched: 21, healed: 26, felled: 7 };
    place('pruner', 6, 4, 16, 2); place('sun', 7, 5, 13, 3); place('rain', 5, 6, 20, 2);
    place('bee', 8, 7, 0, 0); place('knight', 8, 4, 19, 1); place('compost', 6, 7, 15, 2);
    place('queen', 10, 4, 0);
    for (const u of state.units) if (u.side === 'blight' && !u.boss) u.hp = 0;
    state.selectedId = state.units.find((u) => u.defId === 'sun').id;
    callout(state, 10, 3, 'THE QUEEN FALLS!', '#ffd23e', true);
    say(state, 'The Queen fell in full sunlight.');
  }
  announce();
}

const shotParam = new URLSearchParams(location.search).get('shot');
if (shotParam) stageShot(Math.max(1, Math.min(4, Number(shotParam) || 1)));

// ---- Main loop ----
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!state.shotMode) {
    state.time += dt;
    state.callouts = state.callouts.filter((c) => state.time - c.born < c.life);
    if (state.phase === 'enemy') {
      enemyTimer -= dt;
      if (enemyTimer <= 0) {
        enemyTimer = 0.72;
        const nextId = state.enemyQueue.shift();
        const unit = nextId ? byId(state, nextId) : null;
        if (unit && unit.hp > 0) {
          const narration = enemyAct(state, unit, rng);
          if (narration) say(state, narration);
          sfx.hit();
          if (afterAction()) { /* battle ended mid-phase */ }
        }
        if (state.phase === 'enemy' && state.enemyQueue.length === 0) {
          freshRound(state);
          sfx.sun();
          announce();
        }
      }
    }
  }
  drawHud(ctx, state);
  drawBoard(ctx, state);
  drawCallouts(ctx, state);
  drawOverlays(ctx, state);
  requestAnimationFrame(frame);
}
announce();
requestAnimationFrame(frame);
