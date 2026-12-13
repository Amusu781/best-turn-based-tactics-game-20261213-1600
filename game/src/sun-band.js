// Sunward Orchard — the moving band of sunlight, the heart of the game.
// A band 2-3 columns (or rows) wide sweeps one step each round, bouncing at the
// terrace edge. Gardeners ending the round in it heal and gain charge; blight
// standing in it scorches. Hedges and stone walls are never sunlit and throw a
// one-tile shadow behind them — prune the hedge and the lane lights up.

export const COLS = 12;
export const ROWS = 10;

export function makeSun(terrace) {
  return {
    axis: terrace.sunAxis,          // 'col' sweeps left-right, 'row' top-bottom
    pos: terrace.sunStart,          // first lit column/row of the band
    width: terrace.sunWidth,
    dir: 1,
  };
}

function bandLimit(sun) {
  return (sun.axis === 'col' ? COLS : ROWS) - sun.width;
}

// Where the band will sit next round (for the dashed preview + arrow).
export function nextSunPos(sun) {
  let pos = sun.pos + sun.dir;
  if (pos < 0 || pos > bandLimit(sun)) pos = sun.pos - sun.dir;
  return Math.max(0, Math.min(bandLimit(sun), pos));
}

export function advanceSun(sun) {
  const next = nextSunPos(sun);
  if (next !== sun.pos + sun.dir) sun.dir = -sun.dir;
  sun.pos = next;
}

function inBand(sun, pos, x, y) {
  const v = sun.axis === 'col' ? x : y;
  return v >= pos && v < pos + sun.width;
}

// Is tile (x,y) actually sunlit? grid[y][x] is a terrain code. A hedge/wall tile
// itself is dark, and it shadows the tile directly behind it (away from the
// morning side: +x for a column band, +y for a row band).
export function isSunlit(sun, grid, x, y) {
  if (!inBand(sun, sun.pos, x, y)) return false;
  const here = grid[y][x];
  if (here === 'H' || here === 'W') return false;
  const bx = sun.axis === 'col' ? x - 1 : x;
  const by = sun.axis === 'col' ? y : y - 1;
  if (bx >= 0 && by >= 0) {
    const behind = grid[by][bx];
    if ((behind === 'H' || behind === 'W') && inBand(sun, sun.pos, bx, by)) return false;
  }
  return true;
}

// Tiles that will be lit next round (preview outline), ignoring shadows so the
// player reads the sweep, not the fine print.
export function nextBandTiles(sun) {
  const pos = nextSunPos(sun);
  const tiles = [];
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    if (inBand(sun, pos, x, y) && !inBand(sun, sun.pos, x, y)) tiles.push([x, y]);
  }
  return tiles;
}

export function sunLabel(sun) {
  const next = nextSunPos(sun);
  const arrow = sun.axis === 'col' ? (next > sun.pos ? '▶' : '◀') : (next > sun.pos ? '▼' : '▲');
  return `☀ SUN BAND ${arrow} next round`;
}
