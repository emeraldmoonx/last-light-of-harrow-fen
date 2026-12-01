// Crafting and building: what each recipe costs, whether the wicksmith can pay for it, and
// where a wardfire or a shelter may stand. Both are placed by hand, with a ghost to show where.
import { BUILD, RECIPES, TILE_TYPE } from './config.js';
import { tileTypeAt } from './terrain.js';

export function recipeById(id) {
  return RECIPES.find((recipe) => recipe.id === id) ?? null;
}

/** What is missing from the pack for a recipe, as readable lines; empty means craftable. */
export function missingFor(recipe, inv) {
  const missing = [];
  for (const [key, amount] of Object.entries(recipe.cost)) {
    const have = inv[key] ?? 0;
    if (have < amount) missing.push(`${amount - have} ${key}`);
  }
  return missing;
}

export function canCraft(recipe, inv, crafted) {
  if (recipe.once && crafted.includes(recipe.id)) return false;
  return missingFor(recipe, inv).length === 0;
}

export function payFor(recipe, inv) {
  for (const [key, amount] of Object.entries(recipe.cost)) inv[key] = Math.max(0, (inv[key] ?? 0) - amount);
}

/** Ground a structure may stand on: not deep water, and not on top of another structure. */
export function canPlaceAt(game, kind, x, y) {
  const type = tileTypeAt(game.terrain, x, y);
  if (type === TILE_TYPE.DEEP) return 'The fen will not hold it there';
  const radius = kind === 'wardfire' ? 46 : 40;
  for (const building of game.buildings) {
    if (Math.hypot(building.x - x, building.y - y) < radius) return 'Too close to what stands there';
  }
  return null;
}

export function addBuilding(game, kind, x, y) {
  const spec = BUILD[kind];
  const building = {
    kind,
    x,
    y,
    fuel: kind === 'wardfire' ? spec.fuel : 0,
    radius: spec.radius,
    lit: true,
    flicker: game.random() * Math.PI * 2,
    builtAt: game.time,
  };
  game.buildings.push(building);
  game.stats.built += 1;
  return building;
}

/** Wardfires burn down on their own emberbloom, and can be fed from the pack. */
export function feedWardfire(game, building) {
  if (game.inv.ember < 1) return 'No emberbloom to feed it';
  game.inv.ember -= 1;
  building.fuel = Math.min(BUILD.wardfire.fuel, building.fuel + 55);
  building.lit = true;
  return 'Fed the wardfire';
}

export function updateBuildings(game, dt) {
  for (const building of game.buildings) {
    if (building.kind !== 'wardfire') continue;
    building.fuel = Math.max(0, building.fuel - BUILD.wardfire.burn * dt);
    building.lit = building.fuel > 0;
  }
}

/** The shelter around a point, if the wicksmith is standing inside one. */
export function shelterAt(game, x, y) {
  return game.buildings.find((building) => building.kind === 'shelter' && Math.hypot(building.x - x, building.y - y) < BUILD.shelter.radius) ?? null;
}

/** The wardfire nearest a point, inside its ring, so it can be fed by hand. */
export function wardfireAt(game, x, y) {
  return game.buildings.find((building) => building.kind === 'wardfire' && Math.hypot(building.x - x, building.y - y) < 52) ?? null;
}
