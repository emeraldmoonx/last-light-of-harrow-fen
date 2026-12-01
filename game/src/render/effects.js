// Atmosphere: the dark that comes at dusk and is cut away by every lantern and wardfire, the
// rain and fog that close the world in, and the small bright things — embers, glints, blood.
import { PALETTE } from '../config.js';

let darkCanvas = null;

function ensureDark(width, height) {
  if (!darkCanvas) darkCanvas = document.createElement('canvas');
  if (darkCanvas.width !== width || darkCanvas.height !== height) {
    darkCanvas.width = width;
    darkCanvas.height = height;
  }
  return darkCanvas;
}

/**
 * Night is a sheet of near-black laid over the world with each light punched out of it, so the
 * wardfire's ring is a hole the creatures genuinely cannot see into.
 */
export function drawDarkness(ctx, game, view, width, height, zoom) {
  const dark = game.darkness;
  if (dark <= 0.03) return;
  const canvas = ensureDark(width, height);
  const dctx = canvas.getContext('2d');
  dctx.setTransform(1, 0, 0, 1, 0, 0);
  dctx.clearRect(0, 0, width, height);
  dctx.fillStyle = `rgba(4,11,16,${dark.toFixed(3)})`;
  dctx.fillRect(0, 0, width, height);
  dctx.globalCompositeOperation = 'destination-out';
  dctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
  // Lights are in world pixels; the hole is punched where the zoomed camera puts them.
  for (const light of game.lights) {
    const x = 640 + (light.x - game.camera.x) * zoom;
    const y = 360 + (light.y - game.camera.y) * zoom;
    const radius = light.radius * (1 + Math.sin(light.flicker * 0.7) * 0.025);
    const gradient = dctx.createRadialGradient(x, y, radius * 0.12, x, y, radius);
    gradient.addColorStop(0, 'rgba(0,0,0,0.97)');
    gradient.addColorStop(0.55, 'rgba(0,0,0,0.78)');
    gradient.addColorStop(0.85, 'rgba(0,0,0,0.28)');
    gradient.addColorStop(1, 'rgba(0,0,0,0)');
    dctx.fillStyle = gradient;
    dctx.beginPath();
    dctx.arc(x, y, radius, 0, Math.PI * 2);
    dctx.fill();
  }
  dctx.globalCompositeOperation = 'source-over';
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(canvas, 0, 0);
  ctx.restore();
}

/** The warm side of light: fire and lanterns bloom over whatever the darkness left. */
export function drawLightBloom(ctx, game) {
  if (game.lights.length === 0) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const light of game.lights) {
    const x = light.x;
    const y = light.y;
    const radius = light.radius * 0.7;
    const flicker = 0.8 + Math.sin(light.flicker) * 0.14;
    const gradient = ctx.createRadialGradient(x, y, 2, x, y, radius);
    const warm = light.kind === 'wardfire' ? '255,178,96' : '255,216,156';
    gradient.addColorStop(0, `rgba(${warm},${(0.22 * flicker).toFixed(3)})`);
    gradient.addColorStop(0.5, `rgba(${warm},${(0.07 * flicker).toFixed(3)})`);
    gradient.addColorStop(1, `rgba(${warm},0)`);
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Rain, fog and the vignette that frames the fen. All of it in the fixed 1280x720 space. */
export function drawWeather(ctx, game, time) {
  const { rain, fog, wind } = game.weather;
  if (rain > 0.18) {
    const drops = Math.floor(160 * rain);
    ctx.save();
    ctx.strokeStyle = `rgba(190,220,225,${(0.10 + rain * 0.16).toFixed(3)})`;
    ctx.lineWidth = 1.1;
    for (let drop = 0; drop < drops; drop += 1) {
      const seed = (drop * 97.13 + time * 640) % 900;
      const x = (drop * 137.7 + time * 220 * (0.4 + wind)) % 1360 - 40;
      const y = seed;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - 5 - wind * 6, y + 16 + rain * 8);
      ctx.stroke();
    }
    ctx.restore();
  }

  if (fog > 0.2) {
    ctx.save();
    for (let band = 0; band < 3; band += 1) {
      const y = 150 + band * 210 + Math.sin(time * 0.18 + band) * 26;
      const drift = ((time * (10 + band * 6)) % 1600) - 160;
      const gradient = ctx.createLinearGradient(drift, y, drift + 900, y + 60);
      gradient.addColorStop(0, 'rgba(150,180,175,0)');
      gradient.addColorStop(0.5, `rgba(150,180,175,${(fog * 0.07).toFixed(3)})`);
      gradient.addColorStop(1, 'rgba(150,180,175,0)');
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.ellipse(drift + 450, y + 30, 560, 90, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  const vignette = ctx.createRadialGradient(640, 400, 300, 640, 400, 820);
  vignette.addColorStop(0, 'rgba(0,0,0,0)');
  vignette.addColorStop(1, 'rgba(2,8,10,0.5)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, 1280, 720);
}

export function drawParticles(ctx, game) {
  for (const particle of game.particles) {
    ctx.globalAlpha = Math.max(0, Math.min(1, particle.life / particle.maxLife));
    ctx.fillStyle = particle.colour;
    ctx.beginPath();
    ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** Floating words over the world: what was gathered, what was struck, what was built. */
export function drawFloaters(ctx, game, font) {
  ctx.textAlign = 'center';
  ctx.font = `600 13px ${font}`;
  for (const floater of game.floaters) {
    const alpha = Math.max(0, Math.min(1, floater.life / floater.maxLife));
    ctx.globalAlpha = alpha;
    ctx.fillStyle = 'rgba(4,12,14,0.55)';
    ctx.fillText(floater.text, floater.x + 1, floater.y + 1);
    ctx.fillStyle = floater.colour;
    ctx.fillText(floater.text, floater.x, floater.y);
  }
  ctx.globalAlpha = 1;
}

/** Motes in the air: seeds, midges and sparks of marsh gas, so the fen is never quite still. */
export function drawMotes(ctx, game) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let index = 0; index < 46; index += 1) {
    const seed = (index * 73.77) % 1000;
    const x = game.camera.x - 500 + ((seed * 1.37 + Math.sin(game.time * 0.4 + index) * 40) % 1000);
    const y = game.camera.y - 320 + ((seed * 0.91 + Math.cos(game.time * 0.33 + index * 1.7) * 26) % 640);
    const pulse = 0.35 + Math.sin(game.time * 1.6 + index) * 0.3;
    ctx.globalAlpha = Math.max(0, pulse) * 0.35;
    ctx.fillStyle = index % 5 === 0 ? '#ffd9a0' : '#b8e6c8';
    ctx.beginPath();
    ctx.arc(x, y, 1.3 + (index % 3) * 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** The strike's arc, drawn only for the moment it lands. */
export function drawStrikeArc(ctx, player) {
  if (player.strikeFade <= 0) return;
  ctx.save();
  ctx.globalAlpha = Math.max(0, player.strikeFade) * 0.5;
  ctx.strokeStyle = PALETTE.lantern;
  ctx.lineWidth = 3;
  const angle = Math.atan2(player.facing.y, player.facing.x);
  ctx.beginPath();
  ctx.arc(player.x, player.y - 12, 40, angle - 0.85, angle + 0.85);
  ctx.stroke();
  ctx.restore();
}
