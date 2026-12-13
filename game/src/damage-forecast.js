// Sunward Orchard — honest numbers before you commit: the damage forecast.
// Every attack (yours and the blight's) is priced here so the panel the player
// reads and the blow that lands can never disagree. Misses always have a named
// reason — hedge cover, splashing channel, mud — shown in the forecast and again
// in the callout when a shot actually misses.

import { TERRAIN } from './classes-and-blight.js';
import { isSunlit } from './sun-band.js';

export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

// Does a hedge or wall sit on the straight-ish line between two tiles?
// Sampled along the line; endpoints never count (standing in mud is cover,
// standing behind a hedge is more cover).
export function lineBlocked(grid, a, b) {
  const steps = Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y)) * 2;
  for (let i = 1; i < steps; i++) {
    const x = Math.round(a.x + ((b.x - a.x) * i) / steps);
    const y = Math.round(a.y + ((b.y - a.y) * i) / steps);
    if ((x === a.x && y === a.y) || (x === b.x && y === b.y)) continue;
    const t = grid[y]?.[x];
    if (t === 'H' || t === 'W') return t;
  }
  return null;
}

// Why a shot at this target might miss, as [penalty, reason] pairs.
export function missReasons(state, attacker, defender, tool) {
  const reasons = [];
  const blockedBy = lineBlocked(state.grid, attacker, defender);
  if (blockedBy && !(tool && tool.name === 'Thorn Toss')) {
    reasons.push([25, blockedBy === 'H' ? 'hedge cover' : 'stone wall cover']);
  }
  const ground = TERRAIN[state.grid[defender.y][defender.x]];
  if (ground.cover && state.grid[defender.y][defender.x] !== 'H' && state.grid[defender.y][defender.x] !== 'W') {
    reasons.push([ground.cover, state.grid[defender.y][defender.x] === '~' ? 'splashing channel' : 'low in the mud']);
  }
  const d = dist(attacker, defender);
  if (d >= 3) reasons.push([5 * (d - 2), 'long shot']);
  if (isSunlit(state.sun, state.grid, attacker.x, attacker.y) && attacker.side === 'garden') {
    reasons.push([-10, 'attacker in sunlight']);
  }
  return reasons;
}

// The full forecast for attacker -> defender, with an optional tool.
// Returns damage, hit chance, kill flag, the miss reasons, and the counterattack
// the defender would make if it survives and can reach the attacker.
export function forecast(state, attacker, defender, tool = null) {
  let power = tool && tool.power ? tool.power : attacker.atk;
  if (tool && tool.name === 'Sunflare' && isSunlit(state.sun, state.grid, attacker.x, attacker.y)) power += 3;
  if (attacker.side === 'garden') power += state.grafts.thorn ? 2 : 0;
  const damage = Math.max(1, power - defender.def);
  const reasons = missReasons(state, attacker, defender, tool);
  const penalty = reasons.reduce((sum, [p]) => sum + p, 0);
  const hit = Math.max(35, Math.min(100, 95 - penalty));
  const effectiveHp = defender.hp + (defender.shield || 0);
  const kills = damage >= effectiveHp;

  let counter = null;
  if (!kills && defender.hp > 0 && dist(attacker, defender) <= defender.range && !defender.snared) {
    const cDamage = Math.max(1, defender.atk - attacker.def);
    const cReasons = missReasons(state, defender, attacker, null);
    const cHit = Math.max(35, Math.min(100, 95 - cReasons.reduce((s, [p]) => s + p, 0)));
    counter = { damage: cDamage, hit: cHit, kills: cDamage >= attacker.hp + (attacker.shield || 0) };
  }
  return { damage, hit, kills, reasons, counter, power };
}

// Roll one forecast. rng is injected so staged screenshots stay deterministic.
export function rollHit(fc, rng) {
  return rng() * 100 < fc.hit;
}

// The plain-words reason attached to a miss callout: the biggest penalty wins.
export function mainMissReason(fc) {
  const worst = fc.reasons.filter(([p]) => p > 0).sort((a, b) => b[0] - a[0])[0];
  return worst ? worst[1] : 'a clean dodge';
}
