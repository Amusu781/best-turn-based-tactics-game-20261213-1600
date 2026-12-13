// Sunward Orchard — blight brains, worn on the outside.
// Every blight shows its intent (HUNT / SHOOT / HEAL / FLEE) above its head, and
// this file is what it actually does: hunters close and bite, spitters keep their
// distance and shoot, menders seek the most wounded ally, skitters flee when hurt,
// and the Queen shoots the gardener she can hurt most. Blight also prefers shade:
// a tile in the sun band costs it dearly in its own judgement.

import { moveRange, living, unitAt, hurt, heal, say, callout } from './battle-state.js';
import { forecast, rollHit, mainMissReason, dist } from './damage-forecast.js';
import { isSunlit } from './sun-band.js';

export const INTENT_LABEL = {
  hunt: '⚔ HUNT', shoot: '◎ SHOOT', heal: '✚ HEAL', flee: '➤ FLEE',
};

// What this blight will try to do this phase (drives the label over its head).
export function currentIntent(state, unit) {
  if (unit.defId === 'skitter') return unit.hp <= unit.maxHp / 2 ? 'flee' : 'hunt';
  if (unit.intent === 'heal') {
    const wounded = living(state, 'blight').some((u) => u !== unit && u.hp < u.maxHp);
    return wounded ? 'heal' : 'hunt';
  }
  return unit.intent;
}

function nearest(state, unit, side) {
  let best = null, bestD = 999;
  for (const u of living(state, side)) {
    const d = dist(unit, u);
    if (d < bestD) { bestD = d; best = u; }
  }
  return best;
}

// Pick the reachable tile that best serves a goal point, shunning sunlight.
function stepToward(state, unit, goal, wantRange) {
  const options = [[unit.x, unit.y], ...moveRange(state, unit)];
  let best = [unit.x, unit.y], bestScore = -Infinity;
  for (const [x, y] of options) {
    const d = Math.abs(x - goal.x) + Math.abs(y - goal.y);
    let score = -Math.abs(d - wantRange) * 10;
    if (d <= wantRange) score += 25;                       // can act from here
    if (isSunlit(state.sun, state.grid, x, y)) score -= 18; // shade-seeking
    if (state.grid[y][x] === '~' || state.grid[y][x] === 'm') score += 3; // cover
    if (score > bestScore) { bestScore = score; best = [x, y]; }
  }
  return best;
}

function fleeTile(state, unit) {
  const threat = nearest(state, unit, 'garden');
  const options = [[unit.x, unit.y], ...moveRange(state, unit)];
  let best = [unit.x, unit.y], bestScore = -Infinity;
  for (const [x, y] of options) {
    let score = threat ? (Math.abs(x - threat.x) + Math.abs(y - threat.y)) * 10 : 0;
    if (isSunlit(state.sun, state.grid, x, y)) score -= 18;
    if (score > bestScore) { bestScore = score; best = [x, y]; }
  }
  return best;
}

// One blight's whole turn. Returns a short narration for the log.
export function enemyAct(state, unit, rng) {
  if (unit.hp <= 0) return '';
  const intent = currentIntent(state, unit);
  const canMove = !unit.snared;
  unit.snared = false;

  if (intent === 'flee') {
    if (canMove) { const [x, y] = fleeTile(state, unit); unit.x = x; unit.y = y; }
    callout(state, unit.x, unit.y, 'FLEES!', '#ffb3d9');
    return `${unit.name} fled toward the shade.`;
  }

  if (intent === 'heal') {
    const wounded = living(state, 'blight')
      .filter((u) => u !== unit && u.hp < u.maxHp)
      .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
    if (wounded) {
      if (canMove && dist(unit, wounded) > unit.range) {
        const [x, y] = stepToward(state, unit, wounded, unit.range);
        unit.x = x; unit.y = y;
      }
      if (dist(unit, wounded) <= unit.range) {
        heal(state, wounded, 8, `✚ +${Math.min(8, wounded.maxHp - wounded.hp)}`);
        return `${unit.name} mended ${wounded.name}.`;
      }
      return `${unit.name} scuttled toward ${wounded.name}.`;
    }
  }

  // Hunt / shoot: choose the gardener it can hurt most (killable first).
  const gardeners = living(state, 'garden');
  if (!gardeners.length) return '';
  let target = nearest(state, unit, 'garden');
  if (intent === 'shoot' || unit.boss) {
    let bestScore = -Infinity;
    for (const g of gardeners) {
      const fc = forecast(state, unit, g);
      const score = fc.damage * (fc.hit / 100) + (fc.kills ? 20 : 0) - dist(unit, g);
      if (score > bestScore) { bestScore = score; target = g; }
    }
  }

  if (canMove && dist(unit, target) > unit.range) {
    const [x, y] = stepToward(state, unit, target, unit.range);
    unit.x = x; unit.y = y;
  } else if (canMove && intent === 'shoot' && dist(unit, target) < 2) {
    const [x, y] = stepToward(state, unit, target, unit.range);
    if (!unitAt(state, x, y)) { unit.x = x; unit.y = y; }
  }

  if (dist(unit, target) <= unit.range) {
    const fc = forecast(state, unit, target);
    if (rollHit(fc, rng)) {
      hurt(state, target, fc.damage);
      return `${unit.name} hit ${target.name} for ${fc.damage}.`;
    }
    callout(state, target.x, target.y, `MISSED — ${mainMissReason(fc)}`, '#cfe8ff', true);
    return `${unit.name} missed ${target.name} (${mainMissReason(fc)}).`;
  }
  return `${unit.name} advanced on ${target.name}.`;
}
