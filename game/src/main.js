// Boot and the one loop. Input is read every frame, the fen advances in fixed 1/60 s steps
// (several after a slow frame, none after a fast one), and the painter draws what is there.
//
// ?seed=N fixes the fen. ?shot=cover|night|craft|dawn (&seed=N) stages that moment instead of
// running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { STEP, PLAYER } from './config.js';
import { createGame, stepGame, craftRecipe, placeBuilding, gather, strike } from './step.js';
import { createInput, ACTION_CONFIRM, ACTION_GATHER, ACTION_STRIKE, ACTION_CRAFT, ACTION_BUILD, ACTION_PAUSE, ACTION_USE_1, ACTION_USE_2, ACTION_REST } from './input.js';
import { createPainter } from './render/painter.js';
import { hitRecipe } from './ui.js';
import { stageShot } from './shots.js';
import { toggleTorch } from './player.js';
import { eatGlowcap, usePoultice } from './player.js';
import { feedWardfire, wardfireAt } from './crafting.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('fen');
const spoken = document.getElementById('spoken');
const game = createGame(seed);
const painter = createPainter(canvas);

function announce(message) {
  spoken.textContent = message;
}

/** Mouse: a recipe card when the panel is open, a structure in build mode, otherwise a strike. */
function handleClick() {
  const logical = painter.toLogical(input.pointer.x, input.pointer.y);
  if (game.ui.craftOpen && hitRecipe(logical.x, logical.y)) {
    craftRecipe(game, hitRecipe(logical.x, logical.y));
    return;
  }
  if (game.ui.buildMode) {
    placeBuilding(game, game.ui.buildMode, game.aim.x, game.aim.y);
    return;
  }
  strike(game);
}

function runShot(name) {
  stageShot(name, game);
  let painted = 0;
  function paint() {
    painter.draw(game);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let accumulator = 0;
  let last = performance.now();

  function reset() {
    game.ui.over = false;
    game.ui.started = true;
    game.ui.craftOpen = false;
    game.ui.buildMode = null;
    game.player.health = PLAYER.health;
    game.player.hunger = PLAYER.hunger;
    game.player.torchFuel = PLAYER.torchFuelMax;
    game.creatures = [];
    game.buildings = [];
    game.inv = { wood: 2, fiber: 3, flint: 1, glowcap: 3, ember: 0, poultice: 0 };
    game.crafted = [];
    game.log = [];
    game.spawnTimer = 5;
    announce('A new wicksmith steps onto the fen.');
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;

    // Aim follows the mouse whenever the pointer has been placed on the canvas.
    const world = painter.aimAt(game, input.pointer.x, input.pointer.y);

    let actions = input.takeActions();
    if (input.takeClick()) {
      if (!game.ui.started || game.ui.over) {
        if (game.ui.over) reset();
        else game.ui.started = true;
      } else {
        handleClick();
      }
      actions &= ~ACTION_CONFIRM;
    }
    if (actions & ACTION_CONFIRM) {
      if (game.ui.over) reset();
      else if (!game.ui.started) game.ui.started = true;
    }
    if (actions & ACTION_PAUSE) {
      if (game.ui.started && !game.ui.over) {
        game.ui.paused = !game.ui.paused;
        announce(game.ui.paused ? 'Paused.' : 'Playing.');
      }
    }

    if (game.ui.started && !game.ui.paused && !game.ui.over) {
      // Keys the step does not own are handled here, because they touch the pack directly.
      if (actions & ACTION_USE_1) game.say(toggleTorch(game.player), '#ffcf7a');
      if (actions & ACTION_USE_2) {
        if (game.inv.poultice > 0) game.say(usePoultice(game.player, game.inv), '#7fd6a6');
        else {
          const fire = wardfireAt(game, game.player.x, game.player.y);
          game.say(fire ? feedWardfire(game, fire) : eatGlowcap(game.player, game.inv), '#ffcf7a');
        }
      }
      // The step gets everything else, several times in a slow frame and never twice in a fast one.
      let steps = 0;
      while (accumulator >= STEP && steps < 5) {
        stepGame(game, STEP, {
          dir: input.axis(),
          sprint: input.held.sprint,
          actions: steps === 0 ? actions & (ACTION_GATHER | ACTION_STRIKE | ACTION_CRAFT | ACTION_BUILD) : 0,
          aim: world,
        });
        accumulator -= STEP;
        steps += 1;
      }
      if (steps === 0) accumulator = Math.max(accumulator, 0);
    } else {
      accumulator = 0;
      // Even paused, the light and the HUD should reflect where the mouse is.
      if (game.ui.buildMode) game.ui.aimValid = game.ui.aimValid ?? false;
    }

    painter.draw(game);
  }

  announce('Last Light of Harrow Fen. Press Enter or click to begin.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
