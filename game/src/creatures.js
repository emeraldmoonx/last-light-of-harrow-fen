// The fen's inhabitants: a drowner that will not step into a wardfire's ring, an adder that
// lunges out of the moss, and the warden that only comes out on the third night and later.
import { CREATURE } from './config.js';
import { between } from './random.js';
import { nearestWater, walkableAt } from './terrain.js';

const KIND_LOOK = {
  drowner: { bob: 2.2, wobble: 0.5 },
  adder: { bob: 1.4, wobble: 0.9 },
  warden: { bob: 1.1, wobble: 0.3 },
};

export function createCreature(kind, x, y, random) {
  const stats = CREATURE[kind];
  const look = KIND_LOOK[kind];
  return {
    kind,
    x,
    y,
    hp: stats.hp,
    maxHp: stats.hp,
    cooldown: 0,
    rising: kind === 'drowner' ? 1.1 : 0,
    phase: random() * Math.PI * 2,
    bob: look.bob,
    wobble: look.wobble,
    hurt: 0,
    pushing: { x: 0, y: 0 },
    dead: false,
    age: 0,
  };
}

export function spawnDrowner(game) {
  const player = game.player;
  const ring = between(game.random, 240, 460);
  const angle = between(game.random, 0, Math.PI * 2);
  const target = {
    x: player.x + Math.cos(angle) * ring,
    y: player.y + Math.sin(angle) * ring,
  };
  const water = nearestWater(game.terrain, target.x, target.y);
  if (water) return createCreature(game.night > 2 ? 'warden' : 'drowner', water.x, water.y, game.random);
  return null;
}

/** The nearest light that is currently reaching this point, with the radius it reaches by. */
function lightOn(game, x, y) {
  let nearest = null;
  for (const source of game.lights) {
    const distance = Math.hypot(x - source.x, y - source.y);
    if (distance < source.radius) {
      if (!nearest || distance / source.radius < nearest.exposure) {
        nearest = { x: source.x, y: source.y, radius: source.radius, exposure: distance / source.radius };
      }
    }
  }
  return nearest;
}

function moveToward(creature, terrain, x, y, speed, dt) {
  const dx = x - creature.x;
  const dy = y - creature.y;
  const length = Math.hypot(dx, dy) || 1;
  const stepX = (dx / length) * speed * dt;
  const stepY = (dy / length) * speed * dt;
  if (walkableAt(terrain, creature.x + stepX, creature.y)) creature.x += stepX;
  if (walkableAt(terrain, creature.x, creature.y + stepY)) creature.y += stepY;
}

/**
 * One creature's turn: rise out of the water, feel the light, close in or recoil, and land a
 * blow when it is near enough. A drowner pushed back by a lit wardfire still circles it.
 */
export function updateCreature(game, creature, dt) {
  const stats = CREATURE[creature.kind];
  const player = game.player;
  creature.age += dt;
  creature.phase += dt * 2.6;
  if (creature.hurt > 0) creature.hurt -= dt;
  if (creature.cooldown > 0) creature.cooldown -= dt;
  if (creature.rising > 0) {
    creature.rising -= dt * 0.9;
    return;
  }
  if (creature.dead) return;

  const dx = player.x - creature.x;
  const dy = player.y - creature.y;
  const distance = Math.hypot(dx, dy) || 1;
  const lit = lightOn(game, creature.x, creature.y);
  const fearThreshold = stats.fear;

  if (lit && lit.exposure < fearThreshold && creature.kind !== 'adder') {
    // Recoil: back away from the light's heart, and never strike from inside it.
    const away = Math.atan2(creature.y - lit.y, creature.x - lit.x);
    moveToward(creature, game.terrain, creature.x + Math.cos(away) * 60, creature.y + Math.sin(away) * 60, stats.speed * 1.05, dt);
    creature.recoiling = true;
    return;
  }
  creature.recoiling = false;

  if (creature.kind === 'adder') {
    if (distance < 210) moveToward(creature, game.terrain, player.x, player.y, stats.speed, dt);
    else if (creature.age % 6 < 3) moveToward(creature, game.terrain, creature.x + Math.cos(creature.phase * 0.3) * 40, creature.y + Math.sin(creature.phase * 0.2) * 40, stats.speed * 0.3, dt);
    if (distance < stats.reach && creature.cooldown <= 0) {
      if (game.hitPlayer(stats.damage, creature)) creature.cooldown = 1.3;
    }
    return;
  }

  // Drowners and wardens come straight for the wicksmith.
  if (distance > stats.reach) moveToward(creature, game.terrain, player.x, player.y, stats.speed, dt);
  if (distance < stats.reach && creature.cooldown <= 0) {
    if (game.hitPlayer(stats.damage, creature)) creature.cooldown = 1.15;
  }
}

/** A blow lands: the creature loses a point of hp, recoils, and at zero it comes apart. */
export function strikeCreature(game, creature, damage, fromX, fromY) {
  creature.hp -= damage;
  creature.hurt = 0.32;
  const angle = Math.atan2(creature.y - fromY, creature.x - fromX);
  creature.x += Math.cos(angle) * 12;
  creature.y += Math.sin(angle) * 12;
  if (creature.hp <= 0) {
    creature.dead = true;
    game.onCreatureKilled(creature);
  }
}
