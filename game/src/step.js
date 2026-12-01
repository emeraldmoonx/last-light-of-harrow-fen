// The simulation: one fixed step of the fen at a time. The clock decides what is safe, the
// weather closes in on it, the light decides where the creatures may go, and every action the
// wicksmith takes — gather, strike, craft, build, eat, rest — is resolved here.
import {
  BUILD,
  CYCLE_SECONDS,
  NODE_INFO,
  PHASE,
  PLAYER,
  RECIPES,
  STEP,
  TILE,
} from './config.js';
import { createPlayer, eatGlowcap, hurtPlayer, inStrikeArc, movePlayer, stepSpeed, toggleTorch, updateNeeds, usePoultice } from './player.js';
import { createCreature, spawnDrowner, strikeCreature, updateCreature } from './creatures.js';
import { addBuilding, canCraft, canPlaceAt, feedWardfire, missingFor, payFor, recipeById, shelterAt, updateBuildings, wardfireAt } from './crafting.js';
import { createNodes, findGround, findSpawn, nearestNode, refreshNodes, takeNode, createTerrain } from './terrain.js';
import { TILE_TYPE } from './config.js';
import { createRandom } from './random.js';

const START_CYCLE = CYCLE_SECONDS * 0.2;

function mod(value, span) {
  return ((value % span) + span) % span;
}

export function phaseAt(cycleT) {
  const u = mod(cycleT, CYCLE_SECONDS) / CYCLE_SECONDS;
  if (u < 0.14) return PHASE.DAWN;
  if (u < 0.55) return PHASE.DAY;
  if (u < 0.68) return PHASE.DUSK;
  return PHASE.NIGHT;
}

/** How dark the fen is, 0 in full day and about 0.8 at the dead of night. */
export function darknessAt(cycleT) {
  const u = mod(cycleT, CYCLE_SECONDS) / CYCLE_SECONDS;
  const smooth = (x) => x * x * (3 - 2 * x);
  if (u < 0.14) return 0.82 + (0.06 - 0.82) * smooth(u / 0.14);
  if (u < 0.55) return 0.02;
  if (u < 0.68) return 0.02 + (0.8 - 0.02) * smooth((u - 0.55) / 0.13);
  if (u < 0.92) return 0.8;
  return 0.8 + (0.86 - 0.8) * smooth((u - 0.92) / 0.08);
}

export function isNight(cycleT) {
  return phaseAt(cycleT) === PHASE.NIGHT;
}

export function createGame(seed) {
  const terrain = createTerrain(seed);
  const spawn = findSpawn(terrain);
  const random = createRandom(seed);
  const game = {
    seed,
    terrain,
    random,
    nodes: createNodes(terrain, seed),
    player: createPlayer(spawn.x, spawn.y),
    inv: { wood: 2, fiber: 3, flint: 1, glowcap: 3, ember: 0, poultice: 0 },
    crafted: [],
    buildings: [],
    creatures: [],
    lights: [],
    particles: [],
    floaters: [],
    log: [],
    time: 0,
    cycleT: START_CYCLE,
    day: 1,
    night: 0,
    stats: { gathered: 0, built: 0, kills: 0 },
    ui: { craftOpen: false, buildMode: null, paused: false, over: false, started: false },
    weather: { rain: 0.12, fog: 0.34, wind: 0.45 },
    camera: { x: spawn.x, y: spawn.y },
    darkness: darknessAt(START_CYCLE),
    phase: phaseAt(START_CYCLE),
    nightTint: 0,
    spawnTimer: 4,
    shake: 0,
    hoveredNode: null,
    aim: { x: spawn.x, y: spawn.y + 40 },
    goalPrompt: '',
  };

  game.say = (text, colour) => {
    game.log.push({ text, colour: colour ?? '#e9f2ec', at: game.time });
    if (game.log.length > 5) game.log.shift();
  };
  game.hitPlayer = (damage) => {
    const hurt = hurtPlayer(game.player, damage);
    if (hurt) {
      game.shake = Math.min(1, game.shake + 0.55);
      game.say('The fen draws blood', '#d9584a');
      for (let i = 0; i < 8; i += 1) {
        game.particles.push({
          x: game.player.x,
          y: game.player.y - 10,
          vx: (game.random() - 0.5) * 120,
          vy: -40 - game.random() * 80,
          life: 0.5,
          maxLife: 0.5,
          size: 2 + game.random() * 2,
          colour: '#8e2f22',
          gravity: 220,
        });
      }
      if (game.player.health <= 0) game.ui.over = true;
    }
    return hurt;
  };
  game.onCreatureKilled = (creature) => {
    game.stats.kills += 1;
    game.shake = Math.min(1, game.shake + 0.3);
    game.floaters.push({ x: creature.x, y: creature.y - 18, text: 'driven off', life: 1.2, maxLife: 1.2, colour: '#bfe8d6' });
    const drops = creature.kind === 'warden' ? 2 : 1;
    game.inv.ember = Math.min(99, game.inv.ember + drops);
    for (let i = 0; i < 14; i += 1) {
      game.particles.push({
        x: creature.x,
        y: creature.y - 12,
        vx: (game.random() - 0.5) * 150,
        vy: -30 - game.random() * 120,
        life: 0.8,
        maxLife: 0.8,
        size: 1.6 + game.random() * 2.4,
        colour: i % 3 === 0 ? '#86d9c6' : '#3f5a52',
        gravity: 160,
      });
    }
  };
  return game;
}

export function rebuildLights(game) {
  const lights = [];
  const player = game.player;
  if (player.torchOn && player.torchFuel > 0) {
    lights.push({ x: player.x, y: player.y - 14, radius: 168, strength: 1, kind: 'torch', flicker: game.time * 9 });
  }
  for (const building of game.buildings) {
    if (building.kind !== 'wardfire' || !building.lit) continue;
    const fed = Math.max(0.45, Math.min(1, building.fuel / 70));
    lights.push({
      x: building.x,
      y: building.y,
      radius: building.radius * fed,
      strength: fed,
      kind: 'wardfire',
      flicker: game.time * 6 + building.flicker,
    });
  }
  game.lights = lights;
}

function updateClock(game, dt) {
  game.cycleT += dt;
  const phase = phaseAt(game.cycleT);
  if (phase !== game.phase) {
    if (phase === PHASE.NIGHT) {
      game.night += 1;
      game.say(`Night ${game.night}: the fen is awake`, '#e8a445');
    } else if (phase === PHASE.DUSK) {
      game.say('Dusk. Light the torch, or reach a wardfire', '#e8a445');
    } else if (phase === PHASE.DAWN) {
      game.say('Dawn. The drowners sink back', '#7fd6a6');
      for (const creature of game.creatures) {
        if (creature.kind !== 'adder') creature.fading = 1.2;
      }
    } else if (phase === PHASE.DAY) {
      game.day = Math.max(game.day, Math.floor(game.cycleT / CYCLE_SECONDS) + 1);
      game.say(`Day ${game.day} on the fen`, '#7fd6a6');
    }
    game.phase = phase;
  }
  game.darkness = darknessAt(game.cycleT);
}

function updateWeather(game, dt) {
  const weather = game.weather;
  const nightPull = isNight(game.cycleT) ? 1 : 0;
  weather.rain = Math.max(0, Math.min(1, weather.rain + (Math.sin(game.time * 0.07 + 1.2) * 0.5 + 0.5 - weather.rain) * dt * 0.3 + nightPull * dt * 0.01));
  weather.fog = Math.max(0.18, Math.min(0.72, weather.fog + (Math.sin(game.time * 0.05 + 2.4) * 0.5 + 0.5 - weather.fog) * dt * 0.22));
  weather.wind = Math.max(0.1, Math.min(1, 0.35 + Math.sin(game.time * 0.13) * 0.3 + weather.rain * 0.4));
}

function spawnCreatures(game, dt) {
  const night = isNight(game.cycleT);
  const cap = night ? 5 + Math.min(6, game.night * 2) : 2;
  const living = game.creatures.filter((creature) => !creature.dead).length;
  game.spawnTimer -= dt;
  if (game.spawnTimer > 0) return;
  game.spawnTimer = night ? Math.max(1.6, 5.2 - game.night * 0.55) : 7.5;
  if (living >= cap) return;
  if (night) {
    const drowner = spawnDrowner(game);
    if (drowner) game.creatures.push(drowner);
    return;
  }
  if (game.random() < 0.55) {
    const spot = findGround(game.terrain, [TILE_TYPE.MOSS, TILE_TYPE.MIRE], game.random);
    if (spot && Math.hypot(spot.x - game.player.x, spot.y - game.player.y) > 200) {
      game.creatures.push(createCreature('adder', spot.x, spot.y, game.random));
    }
  }
}

function updateCreatures(game, dt) {
  for (const creature of game.creatures) {
    if (creature.fading !== undefined) {
      creature.fading -= dt;
      creature.rising = Math.min(1, (creature.rising ?? 0) + dt);
      if (creature.fading <= 0) creature.dead = true;
      continue;
    }
    updateCreature(game, creature, dt);
  }
  game.creatures = game.creatures.filter((creature) => !creature.dead);
}

function spawnParticles(game, dt) {
  for (const particle of game.particles) {
    particle.life -= dt;
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    if (particle.gravity) particle.vy += particle.gravity * dt;
    particle.vx *= 0.99;
  }
  game.particles = game.particles.filter((particle) => particle.life > 0);
  for (const floater of game.floaters) {
    floater.life -= dt;
    floater.y -= 22 * dt;
  }
  game.floaters = game.floaters.filter((floater) => floater.life > 0);
}

/** E: take what the fen offers at arm's length, and see it leave the bank. */
export function gather(game) {
  const node = nearestNode(game.nodes, game.player.x, game.player.y, NODE_INFO.reed.reach + 12);
  if (!node) {
    game.say('Nothing within reach to gather', '#8fa6a0');
    return false;
  }
  const info = NODE_INFO[node.kind];
  takeNode(node, game.time);
  game.inv[info.item] = Math.min(999, (game.inv[info.item] ?? 0) + info.yield);
  game.stats.gathered += 1;
  game.floaters.push({ x: node.x, y: node.y - 20, text: `+${info.yield} ${info.label}`, life: 1.3, maxLife: 1.3, colour: info.colour });
  for (let i = 0; i < 9; i += 1) {
    game.particles.push({
      x: node.x,
      y: node.y - 8,
      vx: (game.random() - 0.5) * 90,
      vy: -30 - game.random() * 70,
      life: 0.6,
      maxLife: 0.6,
      size: 1.5 + game.random() * 2,
      colour: info.colour,
      gravity: 120,
    });
  }
  return true;
}

/** Space: a swing in front of the wicksmith; everything in the arc takes it. */
export function strike(game) {
  const player = game.player;
  if (player.strikeTimer > 0) return;
  player.strikeTimer = PLAYER.strikeCooldown;
  player.strikeFade = 1;
  const damage = game.crafted.includes('spear') ? 2 : 1;
  let hit = false;
  for (const creature of game.creatures) {
    if (creature.dead || creature.rising > 0.4) continue;
    if (!inStrikeArc(player, creature.x, creature.y)) continue;
    strikeCreature(game, creature, damage, player.x, player.y);
    hit = true;
  }
  game.shake = Math.min(1, game.shake + (hit ? 0.18 : 0.06));
  if (hit) game.floaters.push({ x: player.x, y: player.y - 34, text: 'struck', life: 0.5, maxLife: 0.5, colour: '#ffd9c8' });
}

export function craftRecipe(game, id) {
  const recipe = recipeById(id);
  if (!recipe) return false;
  if (recipe.once && game.crafted.includes(recipe.id)) {
    game.say('Already made', '#8fa6a0');
    return false;
  }
  const missing = missingFor(recipe, game.inv);
  if (missing.length > 0) {
    game.say(`Need ${missing.join(', ')}`, '#d9584a');
    return false;
  }
  if (recipe.build) {
    game.ui.buildMode = recipe.build;
    game.ui.craftOpen = false;
    game.say(`Place the ${recipe.build} with a click`, '#86d9c6');
    return true;
  }
  payFor(recipe, game.inv);
  if (recipe.id === 'spear') {
    game.crafted.push('spear');
    game.say('Spear in hand: longer reach, harder hits', '#7fd6a6');
  } else if (recipe.id === 'poultice') {
    game.inv.poultice = (game.inv.poultice ?? 0) + 1;
    game.say('Poultice made: press G to use it', '#7fd6a6');
  }
  return true;
}

export function placeBuilding(game, kind, x, y) {
  const spec = BUILD[kind];
  if (!spec) return false;
  for (const [key, amount] of Object.entries(spec.cost)) {
    if ((game.inv[key] ?? 0) < amount) {
      game.say(`Need ${amount - (game.inv[key] ?? 0)} more ${key}`, '#d9584a');
      return false;
    }
  }
  const refusal = canPlaceAt(game, kind, x, y);
  if (refusal) {
    game.say(refusal, '#d9584a');
    return false;
  }
  for (const [key, amount] of Object.entries(spec.cost)) game.inv[key] = Math.max(0, game.inv[key] - amount);
  addBuilding(game, kind, x, y);
  game.ui.buildMode = null;
  game.floaters.push({ x, y: y - 26, text: kind === 'wardfire' ? 'wardfire lit' : 'shelter raised', life: 1.6, maxLife: 1.6, colour: '#ffcf7a' });
  game.say(kind === 'wardfire' ? 'A wardfire: the fen keeps its distance' : 'A shelter: rest heals, and the night passes', '#ffcf7a');
  return true;
}

/** What the wicksmith could do from where they stand: the one line the HUD offers. */
export function currentPrompt(game) {
  const player = game.player;
  const node = nearestNode(game.nodes, player.x, player.y, NODE_INFO.reed.reach + 12);
  if (node) return `E  gather ${NODE_INFO[node.kind].label}`;
  const fire = wardfireAt(game, player.x, player.y);
  if (fire) return 'G  feed the wardfire with emberbloom';
  const shelter = shelterAt(game, player.x, player.y);
  if (shelter) return 'R  rest in the shelter';
  if (game.player.torchFuel > 0) return 'F  torch   ·   B  build   ·   C  craft';
  return 'B  build   ·   C  craft';
}

/**
 * One step. `intent` carries what the input layer saw: the axis held, whether sprint is down,
 * the one-shot action bits, and the aim point in world pixels.
 */
export function stepGame(game, dt, intent) {
  if (game.ui.paused || game.ui.over) return;
  game.time += dt;
  game.ui.started = true;
  const player = game.player;

  updateClock(game, dt);
  updateWeather(game, dt);

  const axis = intent.dir;
  if (axis.x !== 0 || axis.y !== 0) {
    const length = Math.hypot(axis.x, axis.y) || 1;
    const speed = stepSpeed(game.terrain, player, intent.sprint) * Math.min(1, player.resting > 0 ? 0.4 : 1);
    movePlayer(player, game.terrain, (axis.x / length) * speed * dt, (axis.y / length) * speed * dt);
  } else {
    player.moving = false;
  }
  if (intent.aim) game.aim = intent.aim;
  if (!player.moving && intent.aim) {
    const dx = intent.aim.x - player.x;
    const dy = intent.aim.y - player.y;
    const length = Math.hypot(dx, dy) || 1;
    player.facing = { x: dx / length, y: dy / length };
  }

  const actions = intent.actions ?? 0;
  if (actions & 2) gather(game);
  if (actions & 4) strike(game);
  if (actions & 8) game.ui.craftOpen = !game.ui.craftOpen;
  if (actions & 16) {
    game.ui.buildMode = game.ui.buildMode === 'wardfire' ? 'shelter' : game.ui.buildMode === 'shelter' ? null : 'wardfire';
    if (game.ui.buildMode) game.say(`Placing a ${game.ui.buildMode}: click to set it down`, '#86d9c6');
  }
  if (actions & 64) {
    if (player.torchFuel <= 0) game.say(toggleTorch(player), '#d9584a');
    else game.say(toggleTorch(player), '#ffcf7a');
  }
  if (actions & 128) game.say(eatGlowcap(player, game.inv), '#d9a03c');
  if (actions & 256) {
    if (game.inv.poultice > 0) game.say(usePoultice(player, game.inv), '#7fd6a6');
    else {
      const fire = wardfireAt(game, player.x, player.y);
      if (fire) game.say(feedWardfire(game, fire), '#ffcf7a');
      else game.say('Nothing to use or feed here', '#8fa6a0');
    }
  }

  const sheltered = shelterAt(game, player.x, player.y) !== null;
  player.resting = sheltered ? 1 : 0;
  updateNeeds(player, dt, sheltered);
  updateBuildings(game, dt);
  rebuildLights(game);
  spawnCreatures(game, dt);
  updateCreatures(game, dt);
  spawnParticles(game, dt);
  refreshNodes(game.nodes, game.time);

  const targetX = player.x;
  const targetY = player.y - 26;
  game.camera.x += (targetX - game.camera.x) * Math.min(1, dt * 6.5);
  game.camera.y += (targetY - game.camera.y) * Math.min(1, dt * 6.5);
  game.shake = Math.max(0, game.shake - dt * 2.4);
  game.goalPrompt = currentPrompt(game);
  game.hoveredNode = nearestNode(game.nodes, player.x, player.y, NODE_INFO.reed.reach + 12);
  if (player.health <= 0) game.ui.over = true;
}

export { BUILD, RECIPES, STEP, TILE };
export const VISIBLE_TILES = 46;
export { canCraft };
