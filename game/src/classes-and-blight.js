// Sunward Orchard — the cast and the country: 6 gardener classes, 9 tools, 5 blight
// kinds plus the Blight Queen, 4 campaign terraces, terrain, and graft upgrades.
// Pure data; battle-state.js turns it into a live battle.

// Terrain codes used in the terrace maps below.
//   .  orchard grass   H  hedge (blocks move, sight and sunlight; can be pruned)
//   ~  irrigation channel (slow, splashing: shots at units in it often miss)
//   m  mud (very slow, shots at units in it often miss)
//   W  stone wall (blocks move, sight and sunlight; cannot be pruned)
export const TERRAIN = {
  '.': { name: 'Orchard grass', cost: 1, blocks: false, cover: 0 },
  H: { name: 'Hedge — prune it to open a sun lane', cost: 99, blocks: true, cover: 25, prunable: true },
  '~': { name: 'Irrigation channel — slow, splashing cover', cost: 2, blocks: false, cover: 15 },
  m: { name: 'Mud — very slow, low cover', cost: 3, blocks: false, cover: 10 },
  W: { name: 'Stone wall — blocks sight and sunlight', cost: 99, blocks: true, cover: 25 },
};

// The 9 tools. charge = sunlight charge spent; range is Manhattan distance.
// kind: damage | heal | prune | shield | snare | chorus. splash hits neighbours too.
export const TOOLS = {
  prune:   { name: 'Prune',        icon: '✂', charge: 0, range: 1, kind: 'prune',  blurb: 'Cut a hedge away. Opens movement, sight — and a lane for the sun.' },
  thorn:   { name: 'Thorn Toss',   icon: '➹', charge: 1, range: 3, kind: 'damage', power: 5, blurb: 'Hurl a fistful of thorns. Ignores hedge cover.' },
  flare:   { name: 'Sunflare',     icon: '☀', charge: 2, range: 3, kind: 'damage', power: 8, blurb: 'A lance of stored sunlight. +3 damage while you stand in the sun.' },
  chorus:  { name: 'Dawn Chorus',  icon: '♪', charge: 2, range: 0, kind: 'chorus', power: 5, blurb: 'Every gardener standing in sunlight heals 5 and gains charge.' },
  rain:    { name: 'Raincall',     icon: '☂', charge: 1, range: 3, kind: 'heal',   power: 9, blurb: 'Call a kind shower onto one gardener: heal 9.' },
  shield:  { name: 'Graft Shield', icon: '⬢', charge: 1, range: 2, kind: 'shield', power: 7, blurb: 'Graft bark armour onto a gardener: +7 shield that soaks damage.' },
  pollen:  { name: 'Pollen Burst', icon: '✿', charge: 2, range: 2, kind: 'damage', power: 4, splash: true, blurb: 'A sneezing cloud: 4 damage to a blight and everything beside it.' },
  snare:   { name: 'Root Snare',   icon: '⚓', charge: 1, range: 2, kind: 'snare',  power: 3, blurb: 'Roots pin a blight in place for a round (it can still attack).' },
  compost: { name: 'Compost Bomb', icon: '●', charge: 2, range: 3, kind: 'damage', power: 6, splash: true, blurb: 'A ripe, steaming lob: 6 damage and splash to neighbours.' },
};

// 6 gardener classes. hat/toolShape/colour give each a silhouette you can read at
// thumbnail size; move/atk/def/range/hp make them play differently.
export const GARDENERS = [
  { id: 'pruner',  name: 'Mama Prune',  role: 'Pruner',     hp: 24, move: 5, atk: 7, def: 2, range: 1, colour: '#e2543e', hat: 'scarf',  skin: '#7a4a2b', tools: ['prune', 'thorn'],
    blurb: 'Shears first, questions later. Opens sun lanes for everyone.' },
  { id: 'sun',     name: 'Solana',      role: 'Sunchanter', hp: 18, move: 4, atk: 6, def: 1, range: 3, colour: '#f2a516', hat: 'sunhat', skin: '#a0663a', tools: ['flare', 'chorus'],
    blurb: 'Bottles the morning. Devastating while the sun band holds her.' },
  { id: 'rain',    name: 'Baba Rain',   role: 'Rainkeeper', hp: 20, move: 4, atk: 5, def: 2, range: 2, colour: '#2e7fc2', hat: 'hood',   skin: '#5d3a22', tools: ['rain', 'shield'],
    blurb: 'Keeps the channels kind and the gardeners standing.' },
  { id: 'bee',     name: 'Kofi Bees',   role: 'Beekeeper',  hp: 19, move: 6, atk: 6, def: 1, range: 2, colour: '#f4c81e', hat: 'veil',   skin: '#8a5a33', tools: ['pollen', 'snare'],
    blurb: 'Fastest feet in the orchard, and the bees do the arguing.' },
  { id: 'knight',  name: 'Trellis Ada', role: 'Trellis Knight', hp: 30, move: 4, atk: 8, def: 4, range: 1, colour: '#3f9e57', hat: 'helm', skin: '#6e4526', tools: ['snare', 'shield'],
    blurb: 'A walking fence with opinions. Holds the lane you prune.' },
  { id: 'compost', name: 'Old Emeka',   role: 'Compostier', hp: 22, move: 4, atk: 7, def: 2, range: 3, colour: '#8a5a2e', hat: 'cap',    skin: '#4e3018', tools: ['compost', 'prune'],
    blurb: 'Everything rots, everything feeds. Lobs the proof.' },
];

// 5 blight kinds + the Queen. intent tells the player what each will try to do:
// hunt (close and bite), shoot (ranged), heal (mend wounded blight), flee (run when hurt).
export const BLIGHT = {
  mite:   { name: 'Blight Mite',   hp: 10, move: 5, atk: 5, def: 0, range: 1, intent: 'hunt',  colour: '#5b2a86', shape: 'mite' },
  thorn:  { name: 'Thorn Spitter', hp: 12, move: 3, atk: 6, def: 1, range: 3, intent: 'shoot', colour: '#7d2a6e', shape: 'spitter' },
  husk:   { name: 'Husk Brute',    hp: 26, move: 3, atk: 9, def: 3, range: 1, intent: 'hunt',  colour: '#3d2050', shape: 'brute' },
  mender: { name: 'Rot Mender',    hp: 14, move: 4, atk: 3, def: 1, range: 2, intent: 'heal',  colour: '#2a6e5e', shape: 'mender' },
  skitter:{ name: 'Skitter',       hp: 8,  move: 7, atk: 4, def: 0, range: 1, intent: 'flee',  colour: '#93335f', shape: 'skitter' },
  queen:  { name: 'THE BLIGHT QUEEN', hp: 46, move: 3, atk: 10, def: 3, range: 2, intent: 'shoot', colour: '#2b1035', shape: 'queen', boss: true },
};

// 4 campaign terraces, 12 x 10. Gardeners start on the left, blight on the right.
// sunAxis: the band sweeps across columns ('col') or rows ('row'), one step a round.
export const TERRACES = [
  {
    name: 'Terrace 1 — The Lower Rows', objective: 'Defeat every blight on the terrace',
    sunAxis: 'col', sunStart: 1, sunWidth: 3,
    rows: [
      '............',
      '..HH....HH..',
      '..HH..~~....',
      '.....~~..H..',
      '.H...~~..H..',
      '.H......HH..',
      '....mm......',
      '..HH.mm..H..',
      '......~~....',
      '............',
    ],
    gardeners: [[0, 2], [0, 4], [1, 5], [0, 7], [1, 3], [0, 6]],
    blight: [['mite', 10, 2], ['mite', 11, 5], ['thorn', 10, 7], ['skitter', 9, 4]],
  },
  {
    name: 'Terrace 2 — Channel Crossings', objective: 'Defeat every blight — mind the crossings',
    sunAxis: 'row', sunStart: 1, sunWidth: 3,
    rows: [
      '....~~......',
      '.HH.~~..HH..',
      '....~~......',
      '..W.~~.HHH..',
      '....~~......',
      '.HH.~~..m...',
      '....~~.mm.H.',
      '....~~......',
      '..H.~~..HH..',
      '....~~......',
    ],
    gardeners: [[0, 1], [0, 3], [1, 5], [0, 6], [1, 4], [0, 8]],
    blight: [['mite', 9, 1], ['thorn', 10, 3], ['mender', 11, 5], ['husk', 9, 6], ['skitter', 10, 8], ['mite', 8, 4]],
  },
  {
    name: 'Terrace 3 — The Hedge Maze', objective: 'Defeat every blight — prune your own sun lanes',
    sunAxis: 'col', sunStart: 0, sunWidth: 2,
    rows: [
      '..H...H.....',
      '..H.H.H.HH..',
      '..H.H...H...',
      '....HHHH.H..',
      '.HH.....H...',
      '...~~.HHH...',
      '.H.~~...H.H.',
      '.H....W.H...',
      '...HH.W...m.',
      '......W..mm.',
    ],
    gardeners: [[0, 1], [0, 4], [1, 6], [0, 8], [1, 3], [0, 6]],
    blight: [['husk', 10, 2], ['thorn', 11, 4], ['mender', 10, 6], ['mite', 8, 1], ['mite', 9, 8], ['skitter', 11, 8], ['thorn', 8, 5]],
  },
  {
    name: 'Terrace 4 — The Queen’s Terrace', objective: 'Defeat THE BLIGHT QUEEN',
    sunAxis: 'col', sunStart: 2, sunWidth: 3,
    rows: [
      '.....HH.....',
      '..H..HH..H..',
      '..H......H..',
      '....W..W....',
      '.HH.W..W.HH.',
      '....~~......',
      '.H..~~..HH..',
      '.H......H...',
      '...mm..mm...',
      '............',
    ],
    gardeners: [[0, 2], [0, 4], [1, 6], [0, 7], [1, 3], [0, 5]],
    blight: [['queen', 10, 4], ['husk', 9, 2], ['mender', 11, 7], ['thorn', 10, 8], ['mite', 8, 5], ['skitter', 9, 7], ['thorn', 11, 1]],
  },
];

// Graft upgrades: between terraces, pick 1 of 3. Party-wide, they stack.
export const GRAFTS = [
  { id: 'bark',   name: 'Barkskin Graft',   icon: '⬢', blurb: 'Every gardener: +6 max HP and heal 6 now.' },
  { id: 'swift',  name: 'Swiftroot Graft',  icon: '➤', blurb: 'Every gardener: +1 movement, every round.' },
  { id: 'thorn',  name: 'Thornwood Graft',  icon: '➹', blurb: 'Every gardener: +2 attack damage.' },
  { id: 'solar',  name: 'Solar Leaf Graft', icon: '☀', blurb: 'Sunlight heals gardeners for 8 instead of 4.' },
  { id: 'shears', name: 'Long Shears',      icon: '✂', blurb: 'Prune reaches 2 tiles instead of 1.' },
  { id: 'ember',  name: 'Ember Sap',        icon: '✦', blurb: 'Blight scorches for 6 in sunlight instead of 3.' },
];
