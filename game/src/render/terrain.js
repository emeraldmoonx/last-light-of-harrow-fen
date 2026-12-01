// Painting the fen once into an offscreen canvas, then cropping it to the camera every frame:
// soft overlapping blobs give the painterly shorelines, and small deterministic marks give
// moss, mud, rock and low water their texture without a single image file.
import { PALETTE, TILE, TILE_TYPE, NODE_INFO } from '../config.js';
import { hashNoise } from '../random.js';

const TILE_COLOUR = {
  [TILE_TYPE.DEEP]: PALETTE.deep,
  [TILE_TYPE.SHALLOW]: PALETTE.shallow,
  [TILE_TYPE.MIRE]: PALETTE.mire,
  [TILE_TYPE.MOSS]: PALETTE.moss,
  [TILE_TYPE.PATH]: PALETTE.path,
  [TILE_TYPE.ROCK]: PALETTE.rock,
};

export function createTerrainPainter(terrain) {
  const canvas = document.createElement('canvas');
  canvas.width = terrain.cols * TILE;
  canvas.height = terrain.rows * TILE;
  const ctx = canvas.getContext('2d');
  const random = (x, y, salt) => hashNoise(x, y, terrain.seed + salt);

  ctx.fillStyle = PALETTE.deep;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Body: three jittered discs a tile, so neighbours bleed into one another like wet ground.
  for (let row = 0; row < terrain.rows; row += 1) {
    for (let col = 0; col < terrain.cols; col += 1) {
      const type = terrain.tiles[row * terrain.cols + col];
      const base = TILE_COLOUR[type];
      const cx = col * TILE + TILE / 2;
      const cy = row * TILE + TILE / 2;
      for (let disc = 0; disc < 3; disc += 1) {
        const jx = cx + (random(col, row, disc * 13) - 0.5) * TILE * 1.15;
        const jy = cy + (random(row, col, disc * 29 + 5) - 0.5) * TILE * 1.15;
        ctx.fillStyle = base;
        ctx.globalAlpha = disc === 0 ? 1 : 0.65;
        ctx.beginPath();
        ctx.arc(jx, jy, TILE * (0.62 + random(col + disc, row, 3) * 0.3), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.globalAlpha = 1;

  // Texture: a handful of marks per tile, chosen by ground.
  for (let row = 0; row < terrain.rows; row += 1) {
    for (let col = 0; col < terrain.cols; col += 1) {
      const type = terrain.tiles[row * terrain.cols + col];
      const x = col * TILE;
      const y = row * TILE;
      const shade = random(col, row, 71);
      if (type === TILE_TYPE.DEEP || type === TILE_TYPE.SHALLOW) {
        ctx.strokeStyle = type === TILE_TYPE.DEEP ? 'rgba(60,120,124,0.10)' : 'rgba(110,170,166,0.14)';
        ctx.lineWidth = 1.4;
        for (let line = 0; line < 2; line += 1) {
          const ly = y + 6 + random(col, row + line * 31, 17) * 22;
          ctx.beginPath();
          ctx.moveTo(x + 2, ly);
          ctx.bezierCurveTo(x + 10, ly - 3, x + 20, ly + 3, x + 30, ly - 1);
          ctx.stroke();
        }
      } else if (type === TILE_TYPE.SHALLOW && shade > 0.72) {
        // Duckweed and lily pads where the water is shallow enough to see through.
        for (let pad = 0; pad < 3; pad += 1) {
          const px = x + 5 + random(col + pad, row, 89) * 22;
          const py = y + 6 + random(col, row + pad, 91) * 20;
          ctx.fillStyle = 'rgba(74,104,52,0.75)';
          ctx.beginPath();
          ctx.ellipse(px, py, 4 + random(pad, col, 93) * 3, 2.6, random(col, pad, 95) * 3, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (type === TILE_TYPE.MOSS) {
        for (let tuft = 0; tuft < 3; tuft += 1) {
          const tx = x + 4 + random(col + tuft, row, 41) * 24;
          const ty = y + 6 + random(col, row + tuft, 43) * 20;
          ctx.fillStyle = shade > 0.5 ? 'rgba(96,128,70,0.28)' : 'rgba(38,56,34,0.34)';
          ctx.beginPath();
          ctx.ellipse(tx, ty, 5 + random(tuft, col, 47) * 5, 2.4, random(col, tuft, 53) * 3, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (type === TILE_TYPE.MIRE) {
        for (let pool = 0; pool < 2; pool += 1) {
          ctx.fillStyle = 'rgba(20,40,40,0.35)';
          ctx.beginPath();
          ctx.ellipse(x + 6 + random(col, row + pool, 59) * 20, y + 8 + random(col + pool, row, 61) * 18, 7 + random(pool, row, 67) * 5, 3.6, 0.3, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (type === TILE_TYPE.ROCK) {
        ctx.fillStyle = 'rgba(20,22,26,0.5)';
        ctx.beginPath();
        ctx.moveTo(x + 4 + random(col, row, 73) * 6, y + 22);
        ctx.lineTo(x + 14, y + 6);
        ctx.lineTo(x + 26, y + 12);
        ctx.lineTo(x + 28, y + 24);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(140,150,158,0.16)';
        ctx.stroke();
      } else if (type === TILE_TYPE.PATH) {
        for (let print = 0; print < 2; print += 1) {
          ctx.fillStyle = 'rgba(24,22,16,0.22)';
          ctx.beginPath();
          ctx.arc(x + 8 + random(col, row + print, 79) * 18, y + 8 + random(col + print, row, 83) * 18, 2.6, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }
  return { canvas, width: canvas.width, height: canvas.height };
}

/** Crop the painted fen to the camera; only the visible columns and rows are touched. */
export function drawTerrain(ctx, painter) {
  // Drawn in world coordinates: the painter's zoom and camera transform do the cropping.
  ctx.drawImage(painter.canvas, 0, 0);
}

/** Water moves: a few drifting glints over the shallows and the deep, drawn for the view alone. */
export function drawWaterGlints(ctx, terrain, camera, time, viewW, viewH) {
  const left = Math.floor((camera.x - viewW / 2) / TILE);
  const top = Math.floor((camera.y - viewH / 2) / TILE);
  const across = Math.ceil(viewW / TILE) + 2;
  const down = Math.ceil(viewH / TILE) + 2;
  ctx.save();
  ctx.strokeStyle = 'rgba(170,230,220,0.22)';
  ctx.lineWidth = 1.2;
  for (let row = top; row < top + down; row += 1) {
    for (let col = left; col < left + across; col += 1) {
      if (col < 0 || row < 0 || col >= terrain.cols || row >= terrain.rows) continue;
      const type = terrain.tiles[row * terrain.cols + col];
      if (type !== TILE_TYPE.DEEP && type !== TILE_TYPE.SHALLOW) continue;
      const seed = hashNoise(col, row, 907);
      if (seed < 0.55) continue;
      const x = col * TILE + ((seed * 97 + time * 9) % TILE);
      const y = row * TILE + 10 + seed * 12;
      const wobble = Math.sin(time * 1.4 + col + row) * 2;
      ctx.beginPath();
      ctx.moveTo(x - 7, y + wobble);
      ctx.quadraticCurveTo(x, y - 3 + wobble, x + 7, y + wobble);
      ctx.stroke();
    }
  }
  ctx.restore();
}

const NODE_DRAW = {
  reed: drawReed,
  bogwood: drawBogwood,
  flint: drawFlint,
  glowcap: drawGlowcap,
  ember: drawEmber,
};

export function drawNodes(ctx, nodes, time) {
  for (const node of nodes) {
    if (node.taken) {
      ctx.save();
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = 'rgba(10,20,20,0.8)';
      ctx.beginPath();
      ctx.ellipse(node.x, node.y + 2, 11, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      continue;
    }
    const sway = Math.sin(time * 1.6 + node.phase) * 2.2;
    ctx.save();
    ctx.translate(node.x, node.y);
    NODE_DRAW[node.kind](ctx, sway, time, node.phase);
    ctx.restore();
  }
}

function shadow(ctx, rx, ry) {
  ctx.fillStyle = 'rgba(4,12,12,0.32)';
  ctx.beginPath();
  ctx.ellipse(0, 4, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawReed(ctx, sway) {
  shadow(ctx, 10, 3.4);
  ctx.strokeStyle = PALETTE.reed;
  ctx.lineWidth = 2;
  for (let blade = -2; blade <= 2; blade += 1) {
    ctx.beginPath();
    ctx.moveTo(blade * 3, 2);
    ctx.quadraticCurveTo(blade * 4 + sway, -14, blade * 5 + sway * 2, -26 - Math.abs(blade) * 2);
    ctx.stroke();
  }
  ctx.fillStyle = '#8b9a5b';
  ctx.beginPath();
  ctx.ellipse(sway * 1.4, -24, 2.6, 5, sway * 0.05, 0, Math.PI * 2);
  ctx.fill();
}

function drawBogwood(ctx, sway) {
  shadow(ctx, 13, 4);
  ctx.strokeStyle = PALETTE.bogwood;
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-7, 2);
  ctx.lineTo(4, -20 + sway * 0.4);
  ctx.stroke();
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(1, -12);
  ctx.lineTo(11, -22 + sway * 0.6);
  ctx.stroke();
  ctx.fillStyle = 'rgba(120,150,90,0.5)';
  ctx.beginPath();
  ctx.ellipse(-3, -6, 4, 2, 0.4, 0, Math.PI * 2);
  ctx.fill();
}

function drawFlint(ctx) {
  shadow(ctx, 9, 3);
  ctx.fillStyle = PALETTE.flint;
  ctx.beginPath();
  ctx.moveTo(-8, 2);
  ctx.lineTo(-4, -10);
  ctx.lineTo(4, -12);
  ctx.lineTo(9, -1);
  ctx.lineTo(2, 3);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(220,232,240,0.35)';
  ctx.beginPath();
  ctx.moveTo(-3, -9);
  ctx.lineTo(3, -11);
  ctx.lineTo(1, -3);
  ctx.closePath();
  ctx.fill();
}

function drawGlowcap(ctx, sway, time, phase) {
  shadow(ctx, 8, 3);
  const pulse = 0.55 + Math.sin(time * 2 + phase) * 0.25;
  ctx.strokeStyle = '#cfe9df';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(0, 2);
  ctx.lineTo(0, -9);
  ctx.stroke();
  ctx.fillStyle = PALETTE.glowcap;
  ctx.globalAlpha = 0.9;
  ctx.beginPath();
  ctx.ellipse(0, -10, 8.5, 5.5, 0, Math.PI, 0);
  ctx.fill();
  ctx.globalAlpha = 0.22 + pulse * 0.25;
  ctx.beginPath();
  ctx.arc(0, -10, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

function drawEmber(ctx, sway, time, phase) {
  shadow(ctx, 8, 3);
  ctx.strokeStyle = '#6b5a3a';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(0, 2);
  ctx.quadraticCurveTo(sway, -10, sway * 1.6, -18);
  ctx.stroke();
  ctx.fillStyle = PALETTE.ember;
  const glow = 0.6 + Math.sin(time * 3 + phase) * 0.2;
  ctx.globalAlpha = glow;
  for (let petal = 0; petal < 5; petal += 1) {
    const angle = (petal / 5) * Math.PI * 2;
    ctx.beginPath();
    ctx.ellipse(sway * 1.6 + Math.cos(angle) * 3, -19 + Math.sin(angle) * 3, 3.2, 2, angle, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 0.3 * glow;
  ctx.beginPath();
  ctx.arc(sway * 1.6, -19, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

/** What the wicksmith has built stands above the ground: huts of reed, rings of stone and fire. */
export function drawBuildings(ctx, buildings, time) {
  for (const building of buildings) {
    ctx.save();
    ctx.translate(building.x, building.y);
    if (building.kind === 'shelter') {
      ctx.fillStyle = 'rgba(4,12,12,0.34)';
      ctx.beginPath();
      ctx.ellipse(0, 10, 34, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#3a3324';
      ctx.beginPath();
      ctx.moveTo(-30, 8);
      ctx.lineTo(-20, -26);
      ctx.lineTo(22, -30);
      ctx.lineTo(31, 6);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#7d8f52';
      ctx.lineWidth = 2;
      for (let strand = -26; strand < 30; strand += 6) {
        ctx.beginPath();
        ctx.moveTo(strand, 6);
        ctx.lineTo(strand + 4, -24 - (strand % 5));
        ctx.stroke();
      }
      ctx.fillStyle = '#0d1417';
      ctx.beginPath();
      ctx.ellipse(1, 2, 13, 9, 0, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,207,122,0.55)';
      ctx.beginPath();
      ctx.arc(0, -4, 5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(4,12,12,0.4)';
      ctx.beginPath();
      ctx.ellipse(0, 8, 26, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      for (let stone = 0; stone < 9; stone += 1) {
        const angle = (stone / 9) * Math.PI * 2;
        ctx.fillStyle = stone % 2 === 0 ? '#5d646c' : '#474d55';
        ctx.beginPath();
        ctx.ellipse(Math.cos(angle) * 19, 4 + Math.sin(angle) * 8, 5.5, 4.2, angle, 0, Math.PI * 2);
        ctx.fill();
      }
      const burn = Math.max(0.25, Math.min(1, building.fuel / 80));
      const flicker = 1 + Math.sin(time * 11 + building.flicker) * 0.12;
      // The ring the fen will not cross, pressed into the ground as a warm line.
      ctx.strokeStyle = 'rgba(255,180,96,' + (0.22 * burn).toFixed(3) + ')';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 4, 40, 20, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,150,60,' + (0.35 * burn).toFixed(3) + ')';
      ctx.beginPath();
      ctx.ellipse(0, -6, 16 * flicker, 22 * burn * flicker, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffcf7a';
      ctx.beginPath();
      ctx.moveTo(-7, 0);
      ctx.quadraticCurveTo(-3, -14 * burn * flicker, 0, -22 * burn * flicker);
      ctx.quadraticCurveTo(4, -12 * burn * flicker, 7, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255,240,200,0.9)';
      ctx.beginPath();
      ctx.ellipse(0, -6 * burn, 3.4, 6 * burn, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

/** A ghost of the structure about to be placed: green where it may stand, red where it may not. */
export function drawBuildGhost(ctx, kind, x, y, valid, time) {
  ctx.save();
  ctx.globalAlpha = 0.42;
  ctx.translate(x, y);
  const colour = valid ? '#7fd6a6' : '#d9584a';
  ctx.strokeStyle = colour;
  ctx.lineWidth = 2.5;
  if (kind === 'wardfire') {
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.arc(0, 0, 205 * 0.6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(0, 2, 22, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = colour;
    ctx.globalAlpha = 0.2;
    ctx.beginPath();
    ctx.arc(0, 0, 205 * 0.6, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.moveTo(-30, 8);
    ctx.lineTo(-20, -26);
    ctx.lineTo(22, -30);
    ctx.lineTo(31, 6);
    ctx.closePath();
    ctx.stroke();
  }
  ctx.restore();
}

export function nodeLabel(kind) {
  return NODE_INFO[kind].label;
}
