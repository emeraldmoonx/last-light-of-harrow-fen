// Every number the fen is tuned by: the tile size, the length of a day, the palette, what the
// wicksmith can carry and what each recipe costs. The rest of the code reads as behaviour.

export const TILE = 32;
export const WORLD_COLS = 78;
export const WORLD_ROWS = 54;
export const VIEW = { width: 1280, height: 720 };

/** The world is drawn closer than the window: a figure you can read, not a map you look down on. */
export const ZOOM = 1.35;
export const STEP = 1 / 60;

/** One full day from dawn to the next dawn, in seconds. Night is the longest stretch of it. */
export const CYCLE_SECONDS = 300;

export const PHASE = { DAWN: 'dawn', DAY: 'day', DUSK: 'dusk', NIGHT: 'night' };

export const TILE_TYPE = { DEEP: 0, SHALLOW: 1, MIRE: 2, MOSS: 3, PATH: 4, ROCK: 5 };

/** The five things the fen gives up, and what each one is for. */
export const NODE = {
  REED: 'reed',
  BOGWOOD: 'bogwood',
  FLINT: 'flint',
  GLOWCAP: 'glowcap',
  EMBER: 'ember',
};

export const NODE_INFO = {
  reed: { label: 'Reed fibre', item: 'fiber', yield: 1, reach: 44, colour: '#7d8f52' },
  bogwood: { label: 'Bogwood', item: 'wood', yield: 1, reach: 46, colour: '#5a4330' },
  flint: { label: 'Flint', item: 'flint', yield: 1, reach: 44, colour: '#8b919a' },
  glowcap: { label: 'Glowcap', item: 'glowcap', yield: 1, reach: 42, colour: '#86d9c6' },
  ember: { label: 'Emberbloom', item: 'ember', yield: 1, reach: 44, colour: '#e8a445' },
};

export const PALETTE = {
  deep: '#0d2228',
  shallow: '#1c4148',
  mire: '#33402c',
  moss: '#45552f',
  path: '#564b36',
  rock: '#464a52',
  reed: '#7d8f52',
  bogwood: '#4a3627',
  flint: '#7b8189',
  glowcap: '#86d9c6',
  ember: '#e8a445',
  waterGlint: '#2f5f66',
  cloak: '#59697a',
  cloakDark: '#333d49',
  hood: '#3f4a58',
  skin: '#c8a687',
  staff: '#4a3a2c',
  lantern: '#ffcf7a',
  drownerBody: '#3f5a52',
  drownerDark: '#1e2c27',
  drownerEye: '#c6f4e4',
  adderBody: '#8a5b3a',
  adderBelly: '#c39a63',
  wardenBody: '#2a3b41',
  wardenAntler: '#9aa69b',
  blood: '#8e2f22',
  hud: '#0b1518',
  hudEdge: '#2b4a45',
  hudGlow: '#6fd3bb',
  text: '#e9f2ec',
  muted: '#8fa6a0',
  health: '#c0513f',
  hunger: '#d99a3c',
  good: '#7fd6a6',
  warn: '#e8a445',
  danger: '#d9584a',
};

export const PLAYER = {
  radius: 11,
  speed: 190,
  sprint: 1.45,
  health: 100,
  hunger: 100,
  hungerDrain: 0.55,
  healthDrainStarving: 1.6,
  healBelow: 45,
  regen: 0.25,
  strikeCooldown: 0.42,
  strikeReach: 46,
  strikeArc: Math.PI * 0.75,
  torchFuelMax: 100,
  torchBurn: 0.85,
  invulnerable: 1.1,
};

export const CREATURE = {
  drowner: { hp: 3, speed: 74, damage: 9, reach: 22, fear: 1, spawnNight: 1, label: 'Fen drowner' },
  adder: { hp: 2, speed: 96, damage: 6, reach: 18, fear: 0, spawnNight: 0, label: 'Bog adder' },
  warden: { hp: 9, speed: 58, damage: 16, reach: 30, fear: 0.35, spawnNight: 1, label: 'Drowned warden' },
};

export const BUILD = {
  wardfire: { radius: 232, fuel: 100, burn: 1.5, cost: { wood: 4, flint: 3, ember: 2 } },
  shelter: { radius: 78, restHeal: 22, cost: { wood: 6, fiber: 8 } },
};

/** What a node gives back, how long it needs to come back, and which ground it grows on. */
export const NODE_GROWTH = {
  reed: { respawn: 26, tiles: [TILE_TYPE.SHALLOW, TILE_TYPE.MIRE] },
  bogwood: { respawn: 40, tiles: [TILE_TYPE.MOSS, TILE_TYPE.MIRE] },
  flint: { respawn: 52, tiles: [TILE_TYPE.ROCK, TILE_TYPE.MOSS] },
  glowcap: { respawn: 34, tiles: [TILE_TYPE.MIRE, TILE_TYPE.MOSS] },
  ember: { respawn: 58, tiles: [TILE_TYPE.MOSS, TILE_TYPE.ROCK] },
};

/** Inventory order, labels and the glyph drawn in each HUD slot. */
export const ITEMS = [
  { key: 'wood', label: 'Bogwood', glyph: 'log' },
  { key: 'fiber', label: 'Reed fibre', glyph: 'reed' },
  { key: 'flint', label: 'Flint', glyph: 'flint' },
  { key: 'glowcap', label: 'Glowcap', glyph: 'cap' },
  { key: 'ember', label: 'Emberbloom', glyph: 'ember' },
];

export const RECIPES = [
  {
    id: 'spear',
    name: 'Bogwood spear',
    cost: { wood: 3, flint: 2 },
    once: true,
    hint: 'Longer reach, more damage to what comes out of the water',
  },
  {
    id: 'poultice',
    name: 'Glowcap poultice',
    cost: { fiber: 2, glowcap: 1 },
    hint: 'Eat with 5 to close a wound',
  },
  {
    id: 'wardfire',
    name: 'Wardfire',
    cost: BUILD.wardfire.cost,
    build: 'wardfire',
    hint: 'A ring of light the fen will not cross, fed on emberbloom',
  },
  {
    id: 'shelter',
    name: 'Reed shelter',
    cost: BUILD.shelter.cost,
    build: 'shelter',
    hint: 'Rest inside to recover, and to shorten a night',
  },
];

export const FONT = 'system-ui, "Segoe UI", sans-serif';
