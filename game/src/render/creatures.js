// The figures of the fen, drawn from paths so the wicksmith and each creature keep a silhouette
// you can name at a glance: a hooded cloak with a lantern, a hunched waterlogged thing, a low
// snake in the moss, and something tall with antlers that only comes late.
import { PALETTE } from '../config.js';

export function drawWicksmith(ctx, player, time) {
  const bob = Math.sin(player.walkPhase) * 1.6;
  const lean = player.moving ? Math.sin(player.walkPhase) * 0.06 : 0;
  ctx.save();
  ctx.translate(player.x, player.y);
  // Shadow and the ripple a wading step leaves.
  ctx.fillStyle = 'rgba(3,10,12,0.4)';
  ctx.beginPath();
  ctx.ellipse(0, 6, 13, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  if (player.wading) {
    ctx.strokeStyle = 'rgba(150,220,210,0.3)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(0, 6, 18 + Math.sin(time * 3) * 2, 7, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (player.invulnerable > 0 && Math.floor(time * 14) % 2 === 0) ctx.globalAlpha = 0.55;

  ctx.rotate(lean);
  ctx.scale(1.12, 1.12);
  ctx.translate(0, bob - 14);

  // Lantern staff, held out to the facing side.
  const side = player.facing.x >= 0 ? 1 : -1;
  ctx.strokeStyle = PALETTE.staff;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(side * 8, 10);
  ctx.lineTo(side * 15, -26);
  ctx.stroke();
  ctx.fillStyle = '#c9a04a';
  ctx.beginPath();
  ctx.arc(side * 15, -28, 5.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = player.torchOn ? '#fff2c8' : '#5d5442';
  ctx.beginPath();
  ctx.arc(side * 15, -28, 3.2, 0, Math.PI * 2);
  ctx.fill();

  // Cloak: a hem that widens at the feet, shoulders above it.
  ctx.fillStyle = PALETTE.cloak;
  ctx.beginPath();
  ctx.moveTo(-9, 12);
  ctx.quadraticCurveTo(-13, -4, -7, -14);
  ctx.lineTo(7, -14);
  ctx.quadraticCurveTo(13, -4, 9, 12);
  ctx.quadraticCurveTo(0, 15, -9, 12);
  ctx.fill();
  ctx.fillStyle = PALETTE.cloakDark;
  ctx.beginPath();
  ctx.moveTo(-2, -12);
  ctx.quadraticCurveTo(-6, 0, -4, 13);
  ctx.lineTo(2, 13);
  ctx.quadraticCurveTo(2, 0, 3, -12);
  ctx.fill();

  // Hood and the dark under it.
  ctx.fillStyle = PALETTE.hood;
  ctx.beginPath();
  ctx.moveTo(-8, -13);
  ctx.quadraticCurveTo(-9, -24, 0, -26);
  ctx.quadraticCurveTo(9, -24, 8, -13);
  ctx.quadraticCurveTo(0, -9, -8, -13);
  ctx.fill();
  ctx.fillStyle = '#141c20';
  ctx.beginPath();
  ctx.ellipse(0, -17, 5.4, 5.8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.skin;
  ctx.beginPath();
  ctx.ellipse(0, -15.4, 3.2, 3.4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2a2320';
  ctx.beginPath();
  ctx.arc(side * 1.2, -15.6, 0.9, 0, Math.PI * 2);
  ctx.fill();

  // A gathering hand, only while they are reaching for something.
  ctx.strokeStyle = PALETTE.skin;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-side * 6, 0);
  ctx.lineTo(-side * 12, 4 + Math.sin(time * 2) * 1.2);
  ctx.stroke();
  ctx.restore();
}

export function drawCreature(ctx, creature, time) {
  ctx.save();
  ctx.translate(creature.x, creature.y);
  if (creature.fading !== undefined) ctx.globalAlpha = Math.max(0, Math.min(1, creature.fading / 1.2));
  ctx.fillStyle = 'rgba(3,10,12,0.42)';
  ctx.beginPath();
  ctx.ellipse(0, 5, creature.kind === 'warden' ? 22 : 12, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  if (creature.kind === 'adder') drawAdder(ctx, creature, time);
  else if (creature.kind === 'warden') drawWarden(ctx, creature, time);
  else drawDrowner(ctx, creature, time);

  if (creature.hurt > 0) {
    ctx.globalAlpha = Math.min(1, creature.hurt * 2.4);
    ctx.fillStyle = 'rgba(255,240,220,0.75)';
    ctx.beginPath();
    ctx.ellipse(0, -14, 14, 18, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawDrowner(ctx, creature, time) {
  // Rising out of the water: the body is clipped to whatever has cleared the surface.
  const rise = Math.max(0, Math.min(1, 1 - creature.rising / 1.1));
  ctx.save();
  if (rise < 1) {
    ctx.beginPath();
    ctx.rect(-40, -70 * rise, 80, 70 * rise + 8);
    ctx.clip();
    ctx.strokeStyle = 'rgba(150,220,210,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 4, 17, 6, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  const sway = Math.sin(time * 2.2 + creature.phase) * 1.6;
  ctx.fillStyle = PALETTE.drownerDark;
  ctx.beginPath();
  ctx.moveTo(-9, 6);
  ctx.quadraticCurveTo(-12, -18, -6 + sway, -34);
  ctx.quadraticCurveTo(0, -40 + sway, 6 + sway, -34);
  ctx.quadraticCurveTo(12, -18, 9, 6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.drownerBody;
  ctx.beginPath();
  ctx.ellipse(sway * 0.6, -30, 7.5, 8.5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Long arms, reaching.
  ctx.strokeStyle = PALETTE.drownerBody;
  ctx.lineWidth = 3.4;
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 5, -24);
    ctx.quadraticCurveTo(side * 14, -14 + sway, side * 11 + sway, 0);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(side * 11 + sway, 0);
    ctx.lineTo(side * 13, 5);
    ctx.stroke();
  }
  // Pale eyes and the weed hanging off the shoulders.
  ctx.fillStyle = PALETTE.drownerEye;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(side * 3 + sway * 0.6, -31, 1.7, 1.4, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(90,130,90,0.65)';
  ctx.lineWidth = 1.2;
  for (let weed = -2; weed <= 2; weed += 1) {
    ctx.beginPath();
    ctx.moveTo(weed * 3 + sway, -26);
    ctx.quadraticCurveTo(weed * 4 + Math.sin(time * 3 + weed) * 2, -18, weed * 4, -11);
    ctx.stroke();
  }
  ctx.restore();
}

function drawAdder(ctx, creature, time) {
  const wave = Math.sin(time * 6 + creature.phase);
  ctx.strokeStyle = PALETTE.adderBody;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-14, 4);
  ctx.quadraticCurveTo(-8, -4 + wave * 2, -1, 1);
  ctx.quadraticCurveTo(5, 6, 9, -1);
  ctx.stroke();
  ctx.fillStyle = PALETTE.adderBody;
  ctx.beginPath();
  ctx.ellipse(11, -3, 5.4, 4, -0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.adderBelly;
  ctx.beginPath();
  ctx.ellipse(12, -1, 3.4, 2, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2d98a';
  ctx.beginPath();
  ctx.arc(13, -4.4, 1.1, 0, Math.PI * 2);
  ctx.fill();
}

function drawWarden(ctx, creature, time) {
  const sway = Math.sin(time * 1.3 + creature.phase) * 2;
  ctx.fillStyle = PALETTE.wardenBody;
  ctx.beginPath();
  ctx.moveTo(-16, 8);
  ctx.quadraticCurveTo(-20, -26, -8 + sway, -50);
  ctx.quadraticCurveTo(0, -58 + sway, 8 + sway, -50);
  ctx.quadraticCurveTo(20, -26, 16, 8);
  ctx.closePath();
  ctx.fill();
  // Ribs of pale weed across the chest.
  ctx.strokeStyle = 'rgba(160,180,170,0.35)';
  ctx.lineWidth = 1.4;
  for (let rib = 0; rib < 4; rib += 1) {
    ctx.beginPath();
    ctx.moveTo(-9, -40 + rib * 8);
    ctx.quadraticCurveTo(0, -36 + rib * 8, 9, -40 + rib * 8);
    ctx.stroke();
  }
  // Antlers.
  ctx.strokeStyle = PALETTE.wardenAntler;
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 5 + sway, -54);
    ctx.quadraticCurveTo(side * 14, -66, side * 11, -74);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(side * 10, -64);
    ctx.lineTo(side * 18, -66);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(side * 7, -58);
    ctx.lineTo(side * 15, -56);
    ctx.stroke();
  }
  ctx.fillStyle = '#bff2e2';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(side * 3.4 + sway, -47, 2.4, 1.8, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}
