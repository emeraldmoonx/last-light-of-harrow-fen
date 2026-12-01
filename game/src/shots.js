// The four moments the entry is photographed at, staged from the game's own state so each is a
// real render of real play: an afternoon with a wardfire standing, a night with the fen pressing
// in, the craft panel open at dusk, and a foggy dawn of foraging.
import { CYCLE_SECONDS } from './config.js';
import { createCreature } from './creatures.js';
import { addBuilding } from './crafting.js';
import { darknessAt, phaseAt, rebuildLights } from './step.js';

function clearWorld(game) {
  game.buildings = [];
  game.creatures = [];
  game.particles = [];
  game.floaters = [];
  game.log = [];
  game.spawnTimer = 999;
}

function settle(game) {
  game.phase = phaseAt(game.cycleT);
  game.darkness = darknessAt(game.cycleT);
  rebuildLights(game);
  const player = game.player;
  game.camera.x = player.x;
  game.camera.y = player.y - 26;
  game.ui.started = true;
  game.ui.over = false;
  game.ui.paused = false;
  game.goalPrompt = '';
  game.shake = 0;
}

function near(game, dx, dy) {
  return { x: game.player.x + dx, y: game.player.y + dy };
}

const SCENES = {
  /** Late afternoon: the fen at its most workable, with the night already on the horizon. */
  cover(game) {
    clearWorld(game);
    game.cycleT = CYCLE_SECONDS * 0.47;
    game.day = 2;
    game.night = 1;
    game.weather = { rain: 0.2, fog: 0.3, wind: 0.5 };
    game.inv = { wood: 7, fiber: 11, flint: 5, glowcap: 4, ember: 3, poultice: 1 };
    game.crafted = ['spear'];
    game.player.health = 71;
    game.player.hunger = 78;
    game.player.torchOn = true;
    game.player.torchFuel = 62;
    game.player.facing = { x: 1, y: 0.1 };

    addBuilding(game, 'wardfire', near(game, 128, 26).x, near(game, 128, 26).y);
    addBuilding(game, 'shelter', near(game, -112, -34).x, near(game, -112, -34).y);
    game.buildings[0].fuel = 78;

    game.creatures.push(createCreature('drowner', near(game, 248, -54).x, near(game, 248, -54).y, game.random));
    game.creatures.push(createCreature('adder', near(game, -168, 54).x, near(game, -168, 54).y, game.random));
    game.creatures[0].rising = 0;
    game.creatures[0].phase = 1.1;

    game.nodes.push({ kind: 'ember', x: game.player.x - 46, y: game.player.y + 62, amount: 1, phase: 1, taken: false, respawnAt: 0 });
    game.nodes.push({ kind: 'glowcap', x: game.player.x + 44, y: game.player.y + 58, amount: 1, phase: 2, taken: false, respawnAt: 0 });
    game.floaters.push({ x: game.player.x + 118, y: game.player.y - 46, text: '+1 Emberbloom', life: 1.4, maxLife: 1.4, colour: '#e8a445' });

    game.say('Day 2 on the fen', '#7fd6a6');
    game.say('A wardfire: the fen keeps its distance', '#ffcf7a');
    game.say('Dusk in a few minutes. Gather emberbloom', '#e8a445');
    settle(game);
  },

  /** Night: wardfire and torch are the only safe ground, and the water is standing up. */
  night(game) {
    clearWorld(game);
    game.cycleT = CYCLE_SECONDS * 0.8;
    game.day = 2;
    game.night = 2;
    game.weather = { rain: 0.58, fog: 0.46, wind: 0.7 };
    game.inv = { wood: 4, fiber: 6, flint: 2, glowcap: 2, ember: 1, poultice: 0 };
    game.crafted = ['spear'];
    game.player.health = 54;
    game.player.hunger = 63;
    game.player.torchOn = true;
    game.player.torchFuel = 44;
    game.player.facing = { x: -0.4, y: 1 };

    addBuilding(game, 'wardfire', near(game, 96, 18).x, near(game, 96, 18).y);
    game.buildings[0].fuel = 68;
    addBuilding(game, 'shelter', near(game, -126, -28).x, near(game, -126, -28).y);

    const spots = [[210, -80], [180, 96], [-150, 120], [-124, -104]];
    for (const [dx, dy] of spots) {
      const creature = createCreature(game.creatures.length === 3 ? 'warden' : 'drowner', near(game, dx, dy).x, near(game, dx, dy).y, game.random);
      creature.rising = 0;
      creature.phase = game.random() * 6;
      game.creatures.push(creature);
    }
    game.floaters.push({ x: game.player.x + 88, y: game.player.y - 40, text: 'wardfire holds', life: 1.6, maxLife: 1.6, colour: '#ffcf7a' });
    game.say('Night 2: the fen is awake', '#e8a445');
    game.say('Two drainers at the edge of the light', '#d9584a');
    settle(game);
  },

  /** Dusk: what the pack holds, and what it can become before the dark arrives. */
  craft(game) {
    clearWorld(game);
    game.cycleT = CYCLE_SECONDS * 0.61;
    game.day = 2;
    game.night = 1;
    game.weather = { rain: 0.34, fog: 0.4, wind: 0.55 };
    game.inv = { wood: 8, fiber: 12, flint: 6, glowcap: 3, ember: 2, poultice: 0 };
    game.crafted = [];
    game.player.health = 84;
    game.player.hunger = 57;
    game.player.torchOn = true;
    game.player.torchFuel = 71;
    game.player.facing = { x: 0.6, y: 0.4 };
    game.ui.craftOpen = true;

    addBuilding(game, 'shelter', near(game, -150, -52).x, near(game, -150, -52).y);
    const creature = createCreature('drowner', near(game, 268, -110).x, near(game, 268, -110).y, game.random);
    creature.rising = 0;
    game.creatures.push(creature);
    game.say('Dusk. Light the torch, or reach a wardfire', '#e8a445');
    settle(game);
  },

  /** Dawn: fog, a low belly, and glowcap to be picked before the water wakes again. */
  dawn(game) {
    clearWorld(game);
    game.cycleT = CYCLE_SECONDS * 0.115;
    game.day = 3;
    game.night = 2;
    game.weather = { rain: 0.08, fog: 0.64, wind: 0.3 };
    game.inv = { wood: 5, fiber: 4, flint: 3, glowcap: 1, ember: 2, poultice: 0 };
    game.crafted = ['spear'];
    game.player.health = 63;
    game.player.hunger = 27;
    game.player.torchOn = true;
    game.player.torchFuel = 22;
    game.player.facing = { x: -1, y: 0.2 };

    addBuilding(game, 'wardfire', near(game, -118, 42).x, near(game, -118, 42).y);
    game.buildings[0].fuel = 26;

    for (const [dx, dy, phase] of [[-58, 44, 0.4], [-30, 74, 1.6], [52, 66, 2.7], [86, 34, 3.6]]) {
      game.nodes.push({ kind: 'glowcap', x: near(game, dx, dy).x, y: near(game, dx, dy).y, amount: 1, phase, taken: false, respawnAt: 0 });
    }
    const adder = createCreature('adder', near(game, 96, -46).x, near(game, 96, -46).y, game.random);
    game.creatures.push(adder);
    game.floaters.push({ x: near(game, -58, 30).x, y: near(game, -58, 30).y, text: '+1 Glowcap', life: 1.5, maxLife: 1.5, colour: '#86d9c6' });
    game.say('Dawn. The drowners sink back', '#7fd6a6');
    game.say('Hungry: eat a glowcap before the walk', '#d9a03c');
    settle(game);
  },
};

export function stageShot(name, game) {
  const scene = SCENES[name] ?? SCENES.cover;
  scene(game);
  return game;
}
