// The shape of every on-screen panel, in the game's 1280x720 logical space, and the hit tests
// the mouse uses against them. Drawn by render/hud.js, read by the simulation's clicks.
import { RECIPES } from './config.js';

export const CRAFT_PANEL = { x: 878, y: 96, width: 366, height: 470 };
export const CRAFT_CARD = { height: 96, gap: 10, top: 74 };

export function craftCardRect(index) {
  return {
    x: CRAFT_PANEL.x + 14,
    y: CRAFT_PANEL.y + CRAFT_CARD.top + index * (CRAFT_CARD.height + CRAFT_CARD.gap),
    width: CRAFT_PANEL.width - 28,
    height: CRAFT_CARD.height,
  };
}

/** Which recipe card the mouse is over, or null. */
export function hitRecipe(x, y) {
  for (let index = 0; index < RECIPES.length; index += 1) {
    const rect = craftCardRect(index);
    if (x >= rect.x && x <= rect.x + rect.width && y >= rect.y && y <= rect.y + rect.height) return RECIPES[index].id;
  }
  return null;
}

export const INVENTORY = { slot: 78, gap: 10, bottom: 40 };

export function inventoryOrigin(width) {
  const total = 5 * INVENTORY.slot + 4 * INVENTORY.gap;
  return { x: (width - total) / 2, y: 720 - INVENTORY.bottom - INVENTORY.slot };
}

export const CLOCK = { x: 1216, y: 88, radius: 46 };
