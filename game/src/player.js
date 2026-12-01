// The wicksmith: walking that respects the water, the two needs that keep them alive, the
// strike that answers a threat, and what the five gathered things are spent on.
import { PLAYER, TILE_TYPE } from './config.js';
import { speedAt, tileTypeAt, walkableAt } from './terrain.js';

export function createPlayer(x, y) {
  return {
    x,
    y,
    facing: { x: 0, y: 1 },
    health: PLAYER.health,
    hunger: PLAYER.hunger,
    invulnerable: 0,
    strikeTimer: 0,
    strikeFade: 0,
    walkPhase: 0,
    moving: false,
    torchOn: false,
    torchFuel: PLAYER.torchFuelMax,
    resting: 0,
    wading: false,
  };
}

/** How lit the wicksmith is: a lit torch, and any wardfire they are standing inside. */
export function playerLight(player) {
  if (player.torchOn && player.torchFuel > 0) return 160;
  return 0;
}

/**
 * Move by `dx, dy` pixels, sliding along water rather than stopping dead at it, and slower in
 * the shallows. Each axis is tried alone so a shoreline is walked along, not stuck against.
 */
export function movePlayer(player, terrain, dx, dy) {
  const before = { x: player.x, y: player.y };
  if (dx !== 0 && walkableAt(terrain, player.x + dx, player.y)) player.x += dx;
  if (dy !== 0 && walkableAt(terrain, player.x, player.y + dy)) player.y += dy;
  player.x = Math.max(16, Math.min(terrain.cols * 32 - 16, player.x));
  player.y = Math.max(16, Math.min(terrain.rows * 32 - 16, player.y));
  const moved = Math.hypot(player.x - before.x, player.y - before.y);
  player.moving = moved > 0.1;
  if (player.moving) {
    player.walkPhase += moved * 0.06;
    player.facing = { x: player.x - before.x, y: player.y - before.y };
    const length = Math.hypot(player.facing.x, player.facing.y) || 1;
    player.facing = { x: player.facing.x / length, y: player.facing.y / length };
  }
  player.wading = tileTypeAt(terrain, player.x, player.y) === TILE_TYPE.SHALLOW;
  return moved;
}

export function stepSpeed(terrain, player, sprinting) {
  return PLAYER.speed * speedAt(terrain, player.x, player.y) * (sprinting ? PLAYER.sprint : 1) * (player.wading ? 0.82 : 1);
}

/** Hunger falls with time; an empty belly eats health, and rest closes a wound slowly. */
export function updateNeeds(player, dt, sheltered) {
  player.hunger = Math.max(0, player.hunger - PLAYER.hungerDrain * dt);
  if (player.invulnerable > 0) player.invulnerable -= dt;
  if (player.strikeTimer > 0) player.strikeTimer -= dt;
  if (player.strikeFade > 0) player.strikeFade -= dt * 3;
  if (player.torchOn) {
    player.torchFuel = Math.max(0, player.torchFuel - PLAYER.torchBurn * dt);
    if (player.torchFuel <= 0) player.torchOn = false;
  }
  if (player.hunger <= 0) player.health -= PLAYER.healthDrainStarving * dt;
  else if (player.health < PLAYER.healBelow || sheltered) {
    player.health = Math.min(PLAYER.health, player.health + PLAYER.regen * (sheltered ? 2.4 : 1) * dt);
  }
}

export function hurtPlayer(player, amount) {
  if (player.invulnerable > 0) return false;
  player.health = Math.max(0, player.health - amount);
  player.invulnerable = PLAYER.invulnerable;
  return true;
}

export function eatGlowcap(player, inv) {
  if (inv.glowcap <= 0) return 'No glowcap left';
  if (player.hunger > 92) return 'Not hungry yet';
  inv.glowcap -= 1;
  player.hunger = Math.min(100, player.hunger + 26);
  player.health = Math.min(PLAYER.health, player.health + 4);
  return 'Ate a glowcap: hunger up';
}

export function usePoultice(player, inv) {
  if (inv.poultice <= 0) return 'No poultice left';
  if (player.health > 96) return 'Wounds are closed already';
  inv.poultice -= 1;
  player.health = Math.min(PLAYER.health, player.health + 34);
  return 'Poultice dressed: health up';
}

export function toggleTorch(player) {
  if (player.torchFuel <= 0) {
    player.torchOn = false;
    return 'The torch is spent';
  }
  player.torchOn = !player.torchOn;
  return player.torchOn ? 'Torch lit: the dark backs off' : 'Torch snuffed';
}

/** Whether a point lies inside the wicksmith's strike arc, in front of them. */
export function inStrikeArc(player, x, y) {
  const dx = x - player.x;
  const dy = y - player.y;
  const distance = Math.hypot(dx, dy);
  if (distance > PLAYER.strikeReach) return false;
  const length = Math.hypot(player.facing.x, player.facing.y) || 1;
  const dot = (dx * player.facing.x + dy * player.facing.y) / (length * Math.max(distance, 0.001));
  return dot > Math.cos(PLAYER.strikeArc / 2) || distance < 16;
}
