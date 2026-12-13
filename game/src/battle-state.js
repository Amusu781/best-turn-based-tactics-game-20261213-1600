// Sunward Orchard — battle state and the rules that change it: who stands where,
// who can move where (terrain costs, bodies block), damage, healing, pruning,
// the sun's end-of-round gift and scorch, grafts, victory and defeat.

import { GARDENERS, BLIGHT, TERRACES, TERRAIN, TOOLS, GRAFTS } from './classes-and-blight.js';
import { COLS, ROWS, makeSun, isSunlit, advanceSun } from './sun-band.js';
import { dist } from './damage-forecast.js';

let nextId = 1;
export function makeUnit(kind, x, y) {
  if (kind.side === 'garden') {
    const g = kind.def;
    return { id: nextId++, side: 'garden', defId: g.id, name: g.name, role: g.role, x, y,
      hp: g.hp, maxHp: g.hp, move: g.move, atk: g.atk, def: g.def, range: g.range,
      colour: g.colour, hat: g.hat, skin: g.skin, tools: g.tools, charge: 1, shield: 0,
      moved: false, acted: false, snared: false, blurb: g.blurb };
  }
  const b = BLIGHT[kind.def];
  return { id: nextId++, side: 'blight', defId: kind.def, name: b.name, role: b.name, x, y,
    hp: b.hp, maxHp: b.hp, move: b.move, atk: b.atk, def: b.def, range: b.range,
    colour: b.colour, shape: b.shape, intent: b.intent, boss: !!b.boss, charge: 0, shield: 0,
    moved: false, acted: false, snared: false };
}

export function newBattle(mapIndex, grafts, mode = 'campaign', wave = 1) {
  const terrace = TERRACES[mapIndex];
  const state = {
    mode, wave, mapIndex, terrace,
    grid: terrace.rows.map((r) => r.split('')),
    sun: makeSun(terrace),
    units: [], round: 1, phase: 'player', // player | enemy | graft | victory | defeat
    selectedId: null, cursor: { x: 0, y: 2 }, pending: null, // pending forecast {attackerId, defenderId, toolId}
    toolMode: null, callouts: [], log: [], grafts: { ...grafts },
    graftChoices: [], stats: { pruned: 0, scorched: 0, healed: 0, felled: 0 },
    enemyQueue: [], banner: '', bannerUntil: 0, time: 0, shotMode: false,
  };
  terrace.gardeners.forEach(([x, y], i) => state.units.push(makeUnit({ side: 'garden', def: GARDENERS[i] }, x, y)));
  terrace.blight.forEach(([kind, x, y]) => state.units.push(makeUnit({ side: 'blight', def: kind }, x, y)));
  if (mode === 'skirmish') seedWave(state, wave);
  applyGraftStats(state);
  state.selectedId = state.units[0].id;
  say(state, `${terrace.name} — ${terrace.objective}.`);
  return state;
}

// Skirmish: endless waves on Terrace 2's crossings, growing each wave.
export function seedWave(state, wave) {
  state.units = state.units.filter((u) => u.side === 'garden');
  const kinds = ['mite', 'thorn', 'skitter', 'mender', 'husk'];
  const spots = [[10, 1], [11, 3], [9, 5], [11, 6], [10, 8], [8, 4], [11, 1], [9, 8], [8, 7], [11, 4]];
  const count = Math.min(4 + wave, spots.length);
  for (let i = 0; i < count; i++) {
    const kind = wave >= 3 && i === 0 ? 'queen' : kinds[(i + wave) % kinds.length];
    const u = makeUnit({ side: 'blight', def: kind }, spots[i][0], spots[i][1]);
    u.hp = u.maxHp += wave - 1;
    state.units.push(u);
  }
  state.terrace = { ...state.terrace, name: `Skirmish — Wave ${wave}`, objective: 'Survive the wave. The sun is your ally.' };
}

function applyGraftStats(state) {
  for (const u of state.units) {
    if (u.side !== 'garden') continue;
    if (state.grafts.bark) { u.maxHp += 6; u.hp += 6; }
    if (state.grafts.swift) u.move += 1;
  }
}

export const unitAt = (state, x, y) => state.units.find((u) => u.hp > 0 && u.x === x && u.y === y);
export const byId = (state, id) => state.units.find((u) => u.id === id);
export const living = (state, side) => state.units.filter((u) => u.hp > 0 && u.side === side);
export const selected = (state) => byId(state, state.selectedId);

export function say(state, text) {
  state.log.unshift(text);
  state.log = state.log.slice(0, 4);
}

export function callout(state, x, y, text, colour = '#ffffff', big = false) {
  state.callouts.push({ x, y, text, colour, big, born: state.time, life: state.shotMode ? 999 : 2.4 });
  if (state.callouts.length > 7) state.callouts.shift();
}

// Reachable tiles for a unit: Dijkstra over terrain costs; bodies block passing
// through enemies and stopping on anyone; hedges/walls block entirely.
export function moveRange(state, unit) {
  const best = new Map([[`${unit.x},${unit.y}`, 0]]);
  const queue = [[unit.x, unit.y, 0]];
  while (queue.length) {
    const [x, y, cost] = queue.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue;
      const terrain = TERRAIN[state.grid[ny][nx]];
      if (terrain.blocks) continue;
      const occupant = unitAt(state, nx, ny);
      if (occupant && occupant.side !== unit.side) continue;
      const next = cost + terrain.cost;
      if (next > unit.move) continue;
      const key = `${nx},${ny}`;
      if (best.has(key) && best.get(key) <= next) continue;
      best.set(key, next);
      queue.push([nx, ny, next]);
    }
  }
  const tiles = [];
  for (const key of best.keys()) {
    const [x, y] = key.split(',').map(Number);
    if (!unitAt(state, x, y)) tiles.push([x, y]);
  }
  return tiles;
}

// Tiles a unit could attack from where it stands (Manhattan range ring).
export function attackTiles(state, unit, range = unit.range) {
  const tiles = [];
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const d = Math.abs(x - unit.x) + Math.abs(y - unit.y);
    if (d >= 1 && d <= range) tiles.push([x, y]);
  }
  return tiles;
}

export function targetsInRange(state, unit, range, side) {
  return living(state, side).filter((u) => dist(unit, u) >= 1 && dist(unit, u) <= range);
}

// Apply damage through shield first. Returns true if the unit fell.
export function hurt(state, unit, amount, label) {
  let left = amount;
  if (unit.shield > 0) {
    const soaked = Math.min(unit.shield, left);
    unit.shield -= soaked; left -= soaked;
  }
  unit.hp -= left;
  callout(state, unit.x, unit.y, label || `-${amount}`, unit.side === 'blight' ? '#ffd23e' : '#ff6b5e', amount >= 8);
  if (unit.hp <= 0) {
    unit.hp = 0;
    if (unit.side === 'blight') state.stats.felled++;
    callout(state, unit.x, unit.y - 0.6, unit.boss ? 'THE QUEEN FALLS!' : `${unit.name} falls`, '#ffffff', true);
    say(state, `${unit.name} has fallen.`);
    return true;
  }
  return false;
}

export function heal(state, unit, amount, label) {
  const gained = Math.min(amount, unit.maxHp - unit.hp);
  unit.hp += gained;
  state.stats.healed += gained;
  callout(state, unit.x, unit.y, label || `+${gained} HP`, '#7be382');
  return gained;
}

// Use a tool. Target may be a unit, a tile {x,y} (prune), or null (chorus).
export function useTool(state, unit, toolId, target, rng) {
  const tool = TOOLS[toolId];
  if (unit.charge < tool.charge) return false;
  unit.charge -= tool.charge;
  unit.acted = true;
  if (tool.kind === 'prune') {
    state.grid[target.y][target.x] = '.';
    state.stats.pruned++;
    callout(state, target.x, target.y, 'PRUNED! Sun lane open', '#b6ff7a', true);
    say(state, `${unit.name} pruned a hedge — sunlight pours through the gap.`);
  } else if (tool.kind === 'heal') {
    heal(state, target, tool.power);
    say(state, `${unit.name} called rain onto ${target.name}.`);
  } else if (tool.kind === 'shield') {
    target.shield += tool.power;
    callout(state, target.x, target.y, `+${tool.power} SHIELD`, '#9fd8ff');
    say(state, `${unit.name} grafted bark armour onto ${target.name}.`);
  } else if (tool.kind === 'chorus') {
    let count = 0;
    for (const g of living(state, 'garden')) {
      if (isSunlit(state.sun, state.grid, g.x, g.y)) { heal(state, g, tool.power); g.charge = Math.min(3, g.charge + 1); count++; }
    }
    callout(state, unit.x, unit.y - 0.6, `DAWN CHORUS ♪ ${count} in the sun`, '#ffe98a', true);
    say(state, `Dawn Chorus: ${count} gardener(s) in sunlight healed and charged.`);
  } else if (tool.kind === 'snare') {
    target.snared = true;
    hurt(state, target, Math.max(1, tool.power - target.def), `SNARED -${Math.max(1, tool.power - target.def)}`);
    say(state, `${unit.name} root-snared ${target.name} — it cannot move next phase.`);
  } else if (tool.kind === 'damage') {
    const victims = [target];
    if (tool.splash) {
      for (const u of living(state, 'blight')) if (u !== target && dist(u, target) === 1) victims.push(u);
    }
    for (const v of victims) {
      let power = tool.power + (state.grafts.thorn ? 2 : 0);
      if (toolId === 'flare' && isSunlit(state.sun, state.grid, unit.x, unit.y)) power += 3;
      hurt(state, v, Math.max(1, power - v.def));
    }
    say(state, `${unit.name} used ${tool.name} on ${target.name}.`);
  }
  return true;
}

// End of round: the sun pays its friends, scorches the blight, then sweeps on.
export function resolveSun(state) {
  const healAmt = state.grafts.solar ? 8 : 4;
  const scorchAmt = state.grafts.ember ? 6 : 3;
  for (const u of living(state, 'garden')) {
    if (isSunlit(state.sun, state.grid, u.x, u.y)) {
      if (u.hp < u.maxHp) heal(state, u, healAmt, `☀ +${Math.min(healAmt, u.maxHp - u.hp)}`);
      u.charge = Math.min(3, u.charge + 1);
    }
  }
  for (const u of living(state, 'blight')) {
    if (isSunlit(state.sun, state.grid, u.x, u.y)) {
      state.stats.scorched += scorchAmt;
      hurt(state, u, scorchAmt, `☀ SCORCH -${scorchAmt}`);
    }
  }
  advanceSun(state.sun);
}

// After any action: has the terrace ended?
export function checkEnd(state) {
  if (state.phase === 'victory' || state.phase === 'defeat' || state.phase === 'graft') return state.phase;
  const queen = state.units.find((u) => u.boss);
  const blightLeft = living(state, 'blight').length;
  const gardenLeft = living(state, 'garden').length;
  if (gardenLeft === 0) { state.phase = 'defeat'; return 'defeat'; }
  const objectiveDone = state.mode === 'campaign' && state.mapIndex === 3
    ? queen && queen.hp <= 0
    : blightLeft === 0;
  if (objectiveDone) {
    if (state.mode === 'skirmish') { state.phase = 'victory'; }
    else if (state.mapIndex >= 3) { state.phase = 'victory'; }
    else {
      state.phase = 'graft';
      const pool = GRAFTS.filter((g) => !state.grafts[g.id]);
      state.graftChoices = [pool[0], pool[2 % pool.length], pool[4 % pool.length]]
        .filter((g, i, arr) => g && arr.indexOf(g) === i);
      while (state.graftChoices.length < 3 && pool.length > state.graftChoices.length) {
        const next = pool.find((g) => !state.graftChoices.includes(g));
        if (!next) break;
        state.graftChoices.push(next);
      }
    }
    return state.phase;
  }
  return null;
}

export function freshRound(state) {
  state.round++;
  state.phase = 'player';
  for (const u of state.units) { u.moved = false; u.acted = false; }
  const first = living(state, 'garden')[0];
  if (first) state.selectedId = first.id;
  say(state, `Round ${state.round}. The sun band has swept on — gardeners in it healed and charged; blight in it scorched.`);
}
