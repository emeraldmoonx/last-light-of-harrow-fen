// The one place that knows the order of the picture: ground, what stands on it, figures, then
// the dark, the light that cuts it, the weather, and finally the HUD. The world is drawn at
// ZOOM around the camera, so a figure is something you look at rather than a dot on a map.
import { FONT, VIEW, ZOOM } from '../config.js';
import { createTerrainPainter, drawBuildGhost, drawBuildings, drawNodes, drawTerrain, drawWaterGlints } from './terrain.js';
import { drawCreature, drawWicksmith } from './creatures.js';
import { drawDarkness, drawFloaters, drawLightBloom, drawMotes, drawParticles, drawStrikeArc, drawWeather } from './effects.js';
import { drawGameOver, drawHud, drawTitle } from './hud.js';
import { canPlaceAt } from '../crafting.js';

export function createPainter(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const viewW = VIEW.width / ZOOM;
  const viewH = VIEW.height / ZOOM;
  let terrainPainter = null;
  let terrainSeed = null;

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / VIEW.width, height / VIEW.height);
    view.x = (width - VIEW.width * view.scale) / 2;
    view.y = (height - VIEW.height * view.scale) / 2;
  }

  /** Canvas pixels to the game's fixed 1280x720 space. */
  function toLogical(px, py) {
    return { x: (px - view.x) / view.scale, y: (py - view.y) / view.scale };
  }

  /** Canvas pixels to a point in the world, through the zoomed camera. */
  function toWorld(game, px, py) {
    const logical = toLogical(px, py);
    return {
      x: game.camera.x + (logical.x - VIEW.width / 2) / ZOOM,
      y: game.camera.y + (logical.y - VIEW.height / 2) / ZOOM,
    };
  }

  /** Put the canvas into world space for the camera, with any screen shake folded in. */
  function enterWorld(game, shakeX, shakeY) {
    ctx.translate(VIEW.width / 2, VIEW.height / 2);
    ctx.scale(ZOOM, ZOOM);
    ctx.translate(-game.camera.x + shakeX, -game.camera.y + shakeY);
  }

  function draw(game) {
    const width = canvas.width;
    const height = canvas.height;
    if (game.seed !== terrainSeed) {
      terrainPainter = createTerrainPainter(game.terrain);
      terrainSeed = game.seed;
    }

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#070f12';
    ctx.fillRect(0, 0, width, height);
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);

    const shakeX = game.shake > 0 ? (Math.sin(game.time * 61) * game.shake * 4) / ZOOM : 0;
    const shakeY = game.shake > 0 ? (Math.cos(game.time * 47) * game.shake * 3) / ZOOM : 0;

    ctx.save();
    enterWorld(game, shakeX, shakeY);
    drawTerrain(ctx, terrainPainter);
    drawWaterGlints(ctx, game.terrain, game.camera, game.time, viewW, viewH);
    drawBuildings(ctx, game.buildings, game.time);
    drawNodes(ctx, game.nodes, game.time);
    if (game.ui.buildMode) drawBuildGhost(ctx, game.ui.buildMode, game.aim.x, game.aim.y, game.ui.aimValid !== false, game.time);
    // Figures by their feet, so one standing lower hides one standing behind it.
    const figures = game.creatures.map((creature) => ({ y: creature.y, draw: () => drawCreature(ctx, creature, game.time) }));
    figures.push({ y: game.player.y, draw: () => drawWicksmith(ctx, game.player, game.time) });
    figures.sort((a, b) => a.y - b.y);
    for (const figure of figures) figure.draw();
    drawStrikeArc(ctx, game.player);
    drawMotes(ctx, game);
    drawParticles(ctx, game);
    ctx.restore();

    drawDarkness(ctx, game, view, width, height, ZOOM);

    ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    ctx.save();
    enterWorld(game, shakeX, shakeY);
    drawLightBloom(ctx, game);
    drawFloaters(ctx, game, FONT);
    ctx.restore();

    drawWeather(ctx, game, game.time);
    drawHud(ctx, game);
    if (game.ui.over) drawGameOver(ctx, game);
    else if (!game.ui.started) drawTitle(ctx, game);
  }

  resize();
  window.addEventListener('resize', resize);

  return {
    draw,
    resize,
    toWorld,
    toLogical,
    /** Where a structure would land, and whether it may: kept here because the camera is. */
    aimAt(game, px, py) {
      const world = toWorld(game, px, py);
      game.aim = world;
      if (game.ui.buildMode) game.ui.aimValid = canPlaceAt(game, game.ui.buildMode, world.x, world.y) === null;
      return world;
    },
  };
}
