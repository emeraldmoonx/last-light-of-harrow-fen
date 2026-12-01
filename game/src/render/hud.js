// The HUD, in the world's own hand: peat-dark panels with a reed-green edge, amber for fire,
// rust for blood. Health and hunger are always on screen, the inventory always at the foot, and
// the day dial turns so the coming night can be seen before it arrives.
import { FONT, ITEMS, PALETTE, PHASE, PLAYER, RECIPES } from '../config.js';
import { CRAFT_PANEL, CLOCK, craftCardRect, inventoryOrigin, INVENTORY } from '../ui.js';
import { missingFor } from '../crafting.js';

// The canvas the current frame is being drawn to: set once at the top of each draw call, so the
// small icon and glyph helpers below can be written without threading it through every call.
let ctx = null;

function roundRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, radius);
}

function panel(ctx, x, y, width, height, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha ?? 0.82;
  ctx.fillStyle = PALETTE.hud;
  roundRect(ctx, x, y, width, height, 10);
  ctx.fill();
  ctx.globalAlpha = 0.9;
  ctx.strokeStyle = PALETTE.hudEdge;
  ctx.lineWidth = 1.4;
  roundRect(ctx, x + 0.5, y + 0.5, width - 1, height - 1, 10);
  ctx.stroke();
  ctx.restore();
}

function bar(ctx, x, y, width, height, value, max, colour, label, icon) {
  ctx.fillStyle = 'rgba(255,255,255,0.07)';
  roundRect(ctx, x, y, width, height, height / 2);
  ctx.fill();
  const ratio = Math.max(0, Math.min(1, value / max));
  if (ratio > 0.001) {
    const gradient = ctx.createLinearGradient(x, y, x + width, y);
    gradient.addColorStop(0, colour);
    gradient.addColorStop(1, ratio < 0.25 ? '#e06a52' : colour);
    ctx.fillStyle = gradient;
    roundRect(ctx, x, y, Math.max(height, width * ratio), height, height / 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 1;
  roundRect(ctx, x, y, width, height, height / 2);
  ctx.stroke();
  icon(x - 15, y + height / 2);
  ctx.font = `700 11px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(4,10,12,0.72)';
  ctx.fillText(label, x + 8, y + height / 2 + 0.5);
  ctx.fillStyle = PALETTE.text;
  ctx.fillText(label, x + 8, y + height / 2);
}

function heartIcon(x, y) {
  ctx.fillStyle = PALETTE.health;
  ctx.beginPath();
  ctx.moveTo(x, y + 4);
  ctx.bezierCurveTo(x - 7, y - 2, x - 1, y - 8, x, y - 4);
  ctx.bezierCurveTo(x + 1, y - 8, x + 7, y - 2, x, y + 4);
  ctx.fill();
}

function capIcon(x, y) {
  ctx.fillStyle = PALETTE.hunger;
  ctx.beginPath();
  ctx.ellipse(x, y - 1, 6.4, 4.4, 0, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#d8e6d8';
  ctx.fillRect(x - 1, y - 1, 2, 5);
}

function flameIcon(x, y) {
  ctx.fillStyle = '#ffb35c';
  ctx.beginPath();
  ctx.moveTo(x, y - 7);
  ctx.quadraticCurveTo(x + 5, y - 1, x, y + 5);
  ctx.quadraticCurveTo(x - 5, y - 1, x, y - 7);
  ctx.fill();
}

function drawVitals(ctx, game) {
  const player = game.player;
  panel(ctx, 24, 22, 300, 120);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `700 10px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.letterSpacing = '1.5px';
  ctx.fillText('WICKSMITH', 46, 42);
  ctx.letterSpacing = '0px';
  bar(ctx, 46, 48, 190, 18, player.health, PLAYER.health, PALETTE.health, `Health ${Math.round(player.health)}`, heartIcon);
  bar(ctx, 46, 71, 190, 18, player.hunger, PLAYER.hunger, PALETTE.hunger, `Hunger ${Math.round(player.hunger)}`, capIcon);
  ctx.font = `600 10px ${FONT}`;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('Torch', 46, 101);
  ctx.fillStyle = 'rgba(255,255,255,0.07)';
  roundRect(ctx, 78, 97, 158, 8, 4);
  ctx.fill();
  const fuel = player.torchFuel / PLAYER.torchFuelMax;
  if (fuel > 0) {
    ctx.fillStyle = player.torchOn ? '#ffcf7a' : 'rgba(255,207,122,0.4)';
    roundRect(ctx, 78, 97, Math.max(2, 158 * fuel), 8, 4);
    ctx.fill();
  }
  flameIcon(70, 101);
  // Day and the creatures out there, as two small counters beside the bars.
  ctx.textAlign = 'right';
  ctx.textBaseline = 'alphabetic';
  ctx.font = `700 11px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText(`Day ${game.day}`, 302, 42);
  ctx.fillStyle = game.creatures.length > 0 ? PALETTE.warn : PALETTE.muted;
  ctx.fillText(`${game.creatures.length} abroad`, 302, 101);
}

function drawClock(ctx, game) {
  const { x, y, radius } = CLOCK;
  const phase = game.phase;
  const night = phase === PHASE.NIGHT || phase === PHASE.DUSK;
  ctx.save();
  ctx.globalAlpha = 0.82;
  ctx.fillStyle = PALETTE.hud;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = PALETTE.hudEdge;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.stroke();

  // The day's ring: the part already lived in cold green, the rest in darkness.
  const progress = ((game.cycleT % 300) / 300) * Math.PI * 2 - Math.PI / 2;
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(x, y, radius - 9, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = night ? '#9d7f4a' : PALETTE.hudGlow;
  ctx.beginPath();
  ctx.arc(x, y, radius - 9, -Math.PI / 2, progress);
  ctx.stroke();

  const markerX = x + Math.cos(progress) * (radius - 9);
  const markerY = y + Math.sin(progress) * (radius - 9);
  ctx.fillStyle = night ? '#f4e6c8' : '#ffd98a';
  ctx.beginPath();
  ctx.arc(markerX, markerY, 4.6, 0, Math.PI * 2);
  ctx.fill();
  if (night) {
    ctx.fillStyle = PALETTE.hud;
    ctx.beginPath();
    ctx.arc(markerX + 1.8, markerY - 1, 4.2, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.textAlign = 'center';
  ctx.font = `700 12px ${FONT}`;
  ctx.fillStyle = PALETTE.text;
  ctx.fillText(phase.toUpperCase(), x, y + 2);
  ctx.font = `600 9px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText(`NIGHT ${game.night}`, x, y + 16);
  ctx.restore();
}

const GLYPHS = {
  log(x, y, s) {
    ctx.fillStyle = PALETTE.bogwood;
    roundRect(ctx, x - s, y - 5, s * 2, 10, 4);
    ctx.fill();
    ctx.fillStyle = 'rgba(160,120,80,0.5)';
    roundRect(ctx, x - 3, y - 5, 6, 10, 2);
    ctx.fill();
  },
  reed(x, y, s) {
    ctx.strokeStyle = PALETTE.reed;
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    for (let blade = -1; blade <= 1; blade += 1) {
      ctx.beginPath();
      ctx.moveTo(x + blade * 4, y + 7);
      ctx.quadraticCurveTo(x + blade * 5, y - 2, x + blade * 6, y - 8);
      ctx.stroke();
    }
  },
  flint(x, y, s) {
    ctx.fillStyle = PALETTE.flint;
    ctx.beginPath();
    ctx.moveTo(x - 7, y + 4);
    ctx.lineTo(x - 3, y - 6);
    ctx.lineTo(x + 6, y - 4);
    ctx.lineTo(x + 7, y + 4);
    ctx.closePath();
    ctx.fill();
  },
  cap(x, y, s) {
    ctx.fillStyle = PALETTE.glowcap;
    ctx.beginPath();
    ctx.ellipse(x, y - 1, 9, 6, 0, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#d6e8e0';
    ctx.fillRect(x - 1.4, y - 1, 2.8, 7);
  },
  ember(x, y, s) {
    ctx.fillStyle = PALETTE.ember;
    for (let petal = 0; petal < 5; petal += 1) {
      const angle = (petal / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.ellipse(x + Math.cos(angle) * 4, y + Math.sin(angle) * 4, 3.2, 2, angle, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#ffe6b0';
    ctx.beginPath();
    ctx.arc(x, y, 2.2, 0, Math.PI * 2);
    ctx.fill();
  },
};

function drawInventory(ctx, game) {
  const origin = inventoryOrigin(1280);
  for (let index = 0; index < ITEMS.length; index += 1) {
    const item = ITEMS[index];
    const x = origin.x + index * (INVENTORY.slot + INVENTORY.gap);
    const y = origin.y;
    const count = game.inv[item.key] ?? 0;
    ctx.save();
    ctx.globalAlpha = 0.86;
    ctx.fillStyle = PALETTE.hud;
    roundRect(ctx, x, y, INVENTORY.slot, INVENTORY.slot, 9);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = count > 0 ? 'rgba(111,211,187,0.45)' : 'rgba(43,74,69,0.7)';
    ctx.lineWidth = 1.4;
    roundRect(ctx, x + 0.5, y + 0.5, INVENTORY.slot - 1, INVENTORY.slot - 1, 9);
    ctx.stroke();
    ctx.globalAlpha = count > 0 ? 1 : 0.35;
    GLYPHS[item.glyph](x + INVENTORY.slot / 2, y + INVENTORY.slot / 2 - 4, 12);
    ctx.globalAlpha = 1;
    ctx.font = `700 14px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.fillStyle = count > 0 ? PALETTE.text : PALETTE.muted;
    ctx.fillText(String(count), x + INVENTORY.slot - 8, y + INVENTORY.slot - 8);
    ctx.font = `600 9px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(item.label.split(' ')[0], x + INVENTORY.slot / 2, y + INVENTORY.slot + 12);
    ctx.restore();
  }

  // What has been made already sits beside the gathered goods.
  const chips = [];
  if (game.crafted.includes('spear')) chips.push('Spear');
  if ((game.inv.poultice ?? 0) > 0) chips.push(`Poultice ×${game.inv.poultice}`);
  let chipX = origin.x + ITEMS.length * (INVENTORY.slot + INVENTORY.gap) + 6;
  for (const chip of chips) {
    ctx.font = `600 11px ${FONT}`;
    const width = ctx.measureText(chip).width + 20;
    ctx.fillStyle = 'rgba(111,211,187,0.16)';
    roundRect(ctx, chipX, origin.y + 22, width, 26, 13);
    ctx.fill();
    ctx.strokeStyle = 'rgba(111,211,187,0.5)';
    ctx.lineWidth = 1;
    roundRect(ctx, chipX + 0.5, origin.y + 22.5, width - 1, 25, 13);
    ctx.stroke();
    ctx.fillStyle = PALETTE.hudGlow;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(chip, chipX + width / 2, origin.y + 36);
    chipX += width + 8;
  }
}

function drawPrompt(ctx, game) {
  if (!game.goalPrompt) return;
  ctx.font = `600 12px ${FONT}`;
  const width = ctx.measureText(game.goalPrompt).width + 28;
  const x = 640 - width / 2;
  const y = 720 - INVENTORY.bottom - INVENTORY.slot - 44;
  ctx.fillStyle = 'rgba(8,18,20,0.78)';
  roundRect(ctx, x, y, width, 28, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(111,211,187,0.35)';
  ctx.lineWidth = 1;
  roundRect(ctx, x + 0.5, y + 0.5, width - 1, 27, 14);
  ctx.stroke();
  ctx.fillStyle = PALETTE.text;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(game.goalPrompt, 640, y + 15);
}

function drawLog(ctx, game) {
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  for (let index = 0; index < game.log.length; index += 1) {
    const line = game.log[index];
    const age = game.time - line.at;
    const alpha = Math.max(0, Math.min(1, 1 - age / 9));
    if (alpha <= 0.02) continue;
    ctx.globalAlpha = alpha * 0.95;
    ctx.font = `600 12px ${FONT}`;
    ctx.fillStyle = 'rgba(4,12,14,0.6)';
    ctx.fillText(line.text, 47, 156 + index * 19);
    ctx.fillStyle = line.colour;
    ctx.fillText(line.text, 46, 155 + index * 19);
  }
  ctx.globalAlpha = 1;
}

function drawCraftPanel(ctx, game) {
  panel(ctx, CRAFT_PANEL.x, CRAFT_PANEL.y, CRAFT_PANEL.width, CRAFT_PANEL.height, 0.92);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.font = `700 15px ${FONT}`;
  ctx.fillStyle = PALETTE.text;
  ctx.fillText('Craft and build', CRAFT_PANEL.x + 18, CRAFT_PANEL.y + 30);
  ctx.font = `500 10px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('Click a card. Structures are placed with a click.', CRAFT_PANEL.x + 18, CRAFT_PANEL.y + 48);

  RECIPES.forEach((recipe, index) => {
    const rect = craftCardRect(index);
    const missing = missingFor(recipe, game.inv);
    const made = recipe.once && game.crafted.includes(recipe.id);
    const ready = missing.length === 0 && !made;
    ctx.fillStyle = ready ? 'rgba(111,211,187,0.12)' : 'rgba(255,255,255,0.035)';
    roundRect(ctx, rect.x, rect.y, rect.width, rect.height, 8);
    ctx.fill();
    ctx.strokeStyle = ready ? 'rgba(111,211,187,0.55)' : 'rgba(43,74,69,0.65)';
    ctx.lineWidth = 1.2;
    roundRect(ctx, rect.x + 0.5, rect.y + 0.5, rect.width - 1, rect.height - 1, 8);
    ctx.stroke();

    ctx.font = `700 13px ${FONT}`;
    ctx.fillStyle = made ? PALETTE.muted : PALETTE.text;
    ctx.fillText(recipe.name, rect.x + 12, rect.y + 22);
    ctx.font = `500 10px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(recipe.hint, rect.x + 12, rect.y + 38);

    let costX = rect.x + 12;
    for (const [key, amount] of Object.entries(recipe.cost)) {
      const have = game.inv[key] ?? 0;
      const enough = have >= amount;
      ctx.font = `600 11px ${FONT}`;
      const text = `${amount} ${key}`;
      const width = ctx.measureText(text).width + 14;
      ctx.fillStyle = enough ? 'rgba(111,211,187,0.18)' : 'rgba(217,88,74,0.18)';
      roundRect(ctx, costX, rect.y + 50, width, 20, 10);
      ctx.fill();
      ctx.fillStyle = enough ? PALETTE.hudGlow : PALETTE.danger;
      ctx.fillText(text, costX + 7, rect.y + 64);
      costX += width + 6;
    }
    if (made) {
      ctx.font = `700 10px ${FONT}`;
      ctx.fillStyle = PALETTE.muted;
      ctx.textAlign = 'right';
      ctx.fillText('made', rect.x + rect.width - 12, rect.y + 22);
      ctx.textAlign = 'left';
    }
  });
}

/** A band across the top when night falls and the wicksmith stands in the dark. */
function drawNightWarning(ctx, game) {
  const inLight = game.lights.some((light) => Math.hypot(light.x - game.player.x, light.y - game.player.y) < light.radius);
  if (!game.ui.started || game.darkness < 0.5 || inLight) return;
  ctx.save();
  ctx.globalAlpha = 0.55 + Math.sin(game.time * 3) * 0.15;
  ctx.font = `700 13px ${FONT}`;
  const text = 'Dark, and no light: press F for the torch';
  const width = ctx.measureText(text).width + 34;
  ctx.fillStyle = 'rgba(120,40,30,0.55)';
  roundRect(ctx, 640 - width / 2, 92, width, 30, 15);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#ffd7c4';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 640, 108);
  ctx.restore();
}

export function drawHud(context, game) {
  ctx = context;
  ctx.textBaseline = 'alphabetic';
  drawVitals(ctx, game);
  drawClock(ctx, game);
  drawInventory(ctx, game);
  drawPrompt(ctx, game);
  drawLog(ctx, game);
  drawNightWarning(ctx, game);
  if (game.ui.craftOpen) drawCraftPanel(ctx, game);
  if (game.ui.buildMode) {
    ctx.font = `700 12px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    ctx.textAlign = 'center';
    ctx.fillText(`Placing: ${game.ui.buildMode} — click the ground, B to change, Esc to cancel`, 640, 118);
  }
}

export function drawTitle(context, game) {
  ctx = context;
  ctx.fillStyle = 'rgba(3,10,12,0.62)';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f0e6cf';
  ctx.font = `700 54px ${FONT}`;
  ctx.fillText('Last Light of Harrow Fen', 640, 250);
  ctx.font = `500 17px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('A wicksmith, a drowned fen, and the things that walk it after dusk.', 640, 288);
  const lines = [
    'WASD / arrows  walk        Shift  run',
    'E  gather       Space  strike        F  torch',
    'C  craft        B  build           R  rest',
    'F  eat glowcap  G  poultice / feed a wardfire',
  ];
  ctx.font = `500 15px ${FONT}`;
  lines.forEach((line, index) => {
    ctx.fillStyle = index === 3 ? PALETTE.muted : PALETTE.text;
    ctx.fillText(line, 640, 366 + index * 26);
  });
  ctx.font = `700 16px ${FONT}`;
  ctx.fillStyle = PALETTE.lantern;
  ctx.fillText('Press Enter or click to carry the light out', 640, 520);
}

export function drawGameOver(context, game) {
  ctx = context;
  ctx.fillStyle = 'rgba(6,4,6,0.72)';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e8b6a2';
  ctx.font = `700 46px ${FONT}`;
  ctx.fillText('The fen keeps its light', 640, 296);
  ctx.font = `500 16px ${FONT}`;
  ctx.fillStyle = PALETTE.text;
  ctx.fillText(`Nights survived ${game.night - 1}  ·  gathered ${game.stats.gathered}  ·  built ${game.stats.built}  ·  driven off ${game.stats.kills}`, 640, 340);
  ctx.fillStyle = PALETTE.lantern;
  ctx.font = `700 15px ${FONT}`;
  ctx.fillText('Press Enter to take up the lantern again', 640, 400);
}
