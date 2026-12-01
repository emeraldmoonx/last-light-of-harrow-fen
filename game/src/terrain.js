// The fen itself: a drowned basin ringed by mire and moss, cut by two wet paths, with the
// reeds, bogwood, flint, glowcap and emberbloom the wicksmith lives on growing where they should.
import { TILE, TILE_TYPE, WORLD_COLS, WORLD_ROWS, NODE, NODE_GROWTH, NODE_INFO } from './config.js';
import { createRandom, fbm, hashNoise, between } from './random.js';

export function createTerrain(seed) {
  const tiles = new Uint8Array(WORLD_COLS * WORLD_ROWS);
  const tint = new Float32Array(WORLD_COLS * WORLD_ROWS);
  const cx = WORLD_COLS / 2;
  const cy = WORLD_ROWS / 2;
  for (let row = 0; row < WORLD_ROWS; row += 1) {
    for (let col = 0; col < WORLD_COLS; col += 1) {
      const index = row * WORLD_COLS + col;
      // A basin: the middle of the map sinks under water, the edges rise to moss and rock.
      const dx = (col - cx) / (WORLD_COLS * 0.46);
      const dy = (row - cy) / (WORLD_ROWS * 0.46);
      const basin = Math.sqrt(dx * dx + dy * dy);
      const shore = fbm(col * 0.13, row * 0.13, seed) - 0.5;
      // A mossy island at the heart of the map, so the wicksmith starts on land with water
      // reachable on every side; the ring beyond it drops into mire, then the open fen.
      const island = 1 - Math.min(1, Math.max(0, (basin - 0.16) / 0.26));
      const height = basin * 0.9 + shore * 0.38 - island * 0.34;
      let type;
      if (height < 0.4) type = TILE_TYPE.DEEP;
      else if (height < 0.55) type = TILE_TYPE.SHALLOW;
      else if (height < 0.7) type = TILE_TYPE.MIRE;
      else if (height < 0.92) type = TILE_TYPE.MOSS;
      else type = TILE_TYPE.ROCK;

      // Two causeways of wet peat cross the fen, so the far bank can be walked to.
      const onPathX = Math.abs(row - cy - Math.sin(col * 0.16) * 3) < 1.4 && col > 6 && col < WORLD_COLS - 6;
      const onPathY = Math.abs(col - cx - Math.sin(row * 0.14) * 2.5) < 1.4 && row > 5 && row < WORLD_ROWS - 5;
      if ((onPathX || onPathY) && type !== TILE_TYPE.DEEP) type = TILE_TYPE.PATH;
      tiles[index] = type;
      tint[index] = hashNoise(col, row, seed + 7);
    }
  }
  return { tiles, tint, cols: WORLD_COLS, rows: WORLD_ROWS, seed };
}

export function tileTypeAt(terrain, px, py) {
  const col = Math.floor(px / TILE);
  const row = Math.floor(py / TILE);
  if (col < 0 || row < 0 || col >= terrain.cols || row >= terrain.rows) return TILE_TYPE.DEEP;
  return terrain.tiles[row * terrain.cols + col];
}

/** Deep water is the one thing the wicksmith cannot wade; shallows slow them. */
export function walkableAt(terrain, px, py) {
  return tileTypeAt(terrain, px, py) !== TILE_TYPE.DEEP;
}

export function speedAt(terrain, px, py) {
  const type = tileTypeAt(terrain, px, py);
  if (type === TILE_TYPE.SHALLOW || type === TILE_TYPE.MIRE) return 0.72;
  if (type === TILE_TYPE.PATH) return 1.1;
  return 1;
}

export function findSpawn(terrain) {
  const cx = Math.floor(terrain.cols / 2) * TILE;
  const cy = Math.floor(terrain.rows / 2) * TILE;
  for (let radius = 0; radius < 40; radius += 1) {
    for (let angle = 0; angle < Math.PI * 2; angle += Math.PI / 8) {
      const x = cx + Math.cos(angle) * radius * TILE;
      const y = cy + Math.sin(angle) * radius * TILE;
      if (walkableAt(terrain, x, y) && tileTypeAt(terrain, x, y) !== TILE_TYPE.SHALLOW) return { x, y };
    }
  }
  return { x: cx, y: cy };
}

/** Scatter the fen's giving: each kind on the ground it grows on, denser than a walker needs. */
export function createNodes(terrain, seed) {
  const random = createRandom(seed ^ 0x5f1b);
  const nodes = [];
  const wanted = { reed: 130, bogwood: 92, flint: 68, glowcap: 74, ember: 42 };
  const spawn = findSpawn(terrain);
  for (const kind of Object.keys(wanted)) {
    const growth = NODE_GROWTH[kind];
    let placed = 0;
    let attempts = 0;
    while (placed < wanted[kind] && attempts < wanted[kind] * 60) {
      attempts += 1;
      const col = Math.floor(between(random, 2, terrain.cols - 2));
      const row = Math.floor(between(random, 2, terrain.rows - 2));
      const type = terrain.tiles[row * terrain.cols + col];
      if (!growth.tiles.includes(type)) continue;
      const x = col * TILE + TILE / 2 + between(random, -8, 8);
      const y = row * TILE + TILE / 2 + between(random, -8, 8);
      // Keep the spawn clearing open so the first minute is not a wall of reeds.
      if (Math.hypot(x - spawn.x, y - spawn.y) < 70) continue;
      if (nodes.some((node) => Math.hypot(node.x - x, node.y - y) < 34)) continue;
      nodes.push({
        kind,
        x,
        y,
        amount: kind === 'bogwood' ? 2 : 1,
        phase: random() * Math.PI * 2,
        taken: false,
        respawnAt: 0,
      });
      placed += 1;
    }
  }
  return nodes;
}

export function nearestNode(nodes, x, y, reach) {
  let best = null;
  let bestDistance = reach;
  for (const node of nodes) {
    if (node.taken) continue;
    const distance = Math.hypot(node.x - x, node.y - y);
    if (distance < bestDistance) {
      best = node;
      bestDistance = distance;
    }
  }
  return best;
}

/** A gathered node comes back after its own while, so a clearing is never emptied for good. */
export function refreshNodes(nodes, now) {
  for (const node of nodes) {
    if (node.taken && now >= node.respawnAt) {
      node.taken = false;
      node.amount = NODE_INFO[node.kind].yield;
    }
  }
}

export function takeNode(node, now) {
  node.taken = true;
  node.respawnAt = now + NODE_GROWTH[node.kind].respawn;
}

/** A random spot on a kind of ground, used to bring creatures out of the water. */
export function findGround(terrain, types, random) {
  for (let tries = 0; tries < 200; tries += 1) {
    const col = Math.floor(between(random, 1, terrain.cols - 1));
    const row = Math.floor(between(random, 1, terrain.rows - 1));
    const type = terrain.tiles[row * terrain.cols + col];
    if (types.includes(type)) return { x: col * TILE + TILE / 2, y: row * TILE + TILE / 2 };
  }
  return null;
}

/** The water nearest a point, for a drowner to rise out of. */
export function nearestWater(terrain, x, y) {
  const col = Math.floor(x / TILE);
  const row = Math.floor(y / TILE);
  for (let radius = 1; radius < 12; radius += 1) {
    for (let step = 0; step < 14; step += 1) {
      const angle = (step / 14) * Math.PI * 2;
      const c = Math.round(col + Math.cos(angle) * radius);
      const r = Math.round(row + Math.sin(angle) * radius);
      if (c < 0 || r < 0 || c >= terrain.cols || r >= terrain.rows) continue;
      const type = terrain.tiles[r * terrain.cols + c];
      if (type === TILE_TYPE.DEEP || type === TILE_TYPE.SHALLOW) {
        return { x: c * TILE + TILE / 2, y: r * TILE + TILE / 2 };
      }
    }
  }
  return null;
}

export const NODE_KINDS = [NODE.REED, NODE.BOGWOOD, NODE.FLINT, NODE.GLOWCAP, NODE.EMBER];
