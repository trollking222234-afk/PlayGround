// ============================================================
// Top-down combat illustration for player, beasts and monsters.
// All functions draw at local origin (0,0); caller positions camera.
// ============================================================
import { TAU, rgba, hexToRgb, clamp, lerp } from './utils.js';

function shade(hex, f) {
  const [r, g, b] = hexToRgb(hex);
  return `rgb(${Math.min(255, Math.round(r * f))},${Math.min(255, Math.round(g * f))},${Math.min(255, Math.round(b * f))})`;
}
function ell(ctx, x, y, rx, ry, rot = 0) { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot, 0, TAU); }
function softGlow(ctx, x, y, r, color, a = 1) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(color, 0.55 * a)); g.addColorStop(0.5, rgba(color, 0.2 * a)); g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
}
function shadow(ctx, rx, ry, a = 0.45) {
  ctx.fillStyle = `rgba(0,0,0,${a})`; ell(ctx, 0, ry * 0.55, rx, ry); ctx.fill();
}

// Draws a weapon pointing along local +x from a hand at (0,0).
export function drawWeaponTop(ctx, type, color, accent, glow, glowAmt = 0, scale = 1) {
  ctx.save(); ctx.scale(scale, scale);
  if (glowAmt > 0) { ctx.shadowColor = glow; ctx.shadowBlur = 12 * glowAmt; }
  const steel = color || '#d9d2ca';
  switch (type) {
    case 'katana': {
      ctx.strokeStyle = '#23171a'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(5, 0); ctx.stroke();
      ctx.fillStyle = '#d2aa62'; ell(ctx, 7, 0, 2.8, 6.5); ctx.fill();
      const g = ctx.createLinearGradient(8, 0, 46, 0); g.addColorStop(0, shade(steel, 0.72)); g.addColorStop(0.6, steel); g.addColorStop(1, '#ffffff');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(9, -3.2); ctx.quadraticCurveTo(34, -4.2, 48, -1.2); ctx.quadraticCurveTo(34, 0.6, 9, 2.6); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = accent; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(10, -2.6); ctx.quadraticCurveTo(34, -3.6, 47, -1); ctx.stroke();
      break;
    }
    case 'staff': {
      ctx.strokeStyle = '#1e1a24'; ctx.lineWidth = 4.5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(42, 0); ctx.stroke();
      ctx.fillStyle = '#c9a15f'; ctx.fillRect(30, -3.5, 4, 7); ctx.fillRect(-4, -3.5, 4, 7);
      ctx.strokeStyle = '#d8b26d'; ctx.lineWidth = 3.2; ctx.beginPath(); ctx.arc(46, 0, 10, 0.7, TAU - 0.7); ctx.stroke();
      const g = ctx.createRadialGradient(45, -2, 1, 46, 0, 8); g.addColorStop(0, '#fff'); g.addColorStop(0.4, glow); g.addColorStop(1, rgba(glow, 0.5));
      ctx.fillStyle = g; ell(ctx, 46, 0, 9, 7); ctx.fill();
      break;
    }
    case 'fists': {
      const g = ctx.createLinearGradient(-2, 0, 15, 0); g.addColorStop(0, '#6b553b'); g.addColorStop(0.5, steel); g.addColorStop(1, '#fff3d8');
      ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(-3, -6.5, 17, 13, 5); ctx.fill();
      ctx.strokeStyle = accent; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(2, -5); ctx.lineTo(2, 5); ctx.moveTo(8, -5); ctx.lineTo(8, 5); ctx.stroke();
      ctx.fillStyle = rgba(glow, 0.55); ell(ctx, 14, 0, 6, 6); ctx.fill();
      break;
    }
    case 'chain': {
      for (let i = 0; i < 7; i++) {
        const px = 6 + i * 7.2, py = Math.sin(i * 1.3) * 4.5;
        ctx.strokeStyle = i % 2 ? '#d7bd8c' : '#39323c'; ctx.lineWidth = i % 2 ? 1.8 : 4.6;
        ell(ctx, px, py, 5.5, 2.8, i * 0.55); ctx.stroke();
      }
      ctx.fillStyle = shade(steel, 0.85);
      ctx.beginPath(); ctx.moveTo(54, 2); ctx.quadraticCurveTo(66, 12, 60, 24); ctx.quadraticCurveTo(56, 10, 48, 8); ctx.closePath(); ctx.fill();
      break;
    }
    case 'scythe': {
      ctx.strokeStyle = '#1d1922'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(46, 0); ctx.stroke();
      ctx.fillStyle = '#c9a15f'; ctx.fillRect(34, -4, 4, 8);
      const g = ctx.createLinearGradient(40, -30, 62, 10); g.addColorStop(0, '#f3ede6'); g.addColorStop(1, shade(steel, 0.55));
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(44, -2); ctx.quadraticCurveTo(66, -26, 70, 2); ctx.quadraticCurveTo(58, -10, 46, 6); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = accent; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(46, -4); ctx.quadraticCurveTo(64, -23, 69, 0); ctx.stroke();
      break;
    }
    case 'daggers': {
      ctx.strokeStyle = '#22161c'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(4, 0); ctx.stroke();
      const g = ctx.createLinearGradient(5, 0, 25, 0); g.addColorStop(0, shade(steel, 0.7)); g.addColorStop(1, '#fff');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(5, -3.2); ctx.quadraticCurveTo(16, -5, 26, -1.5); ctx.quadraticCurveTo(16, 1, 5, 3.2); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#d2aa62'; ell(ctx, 5, 0, 1.8, 4.5); ctx.fill();
      break;
    }
    default: { // cleaver / club
      ctx.strokeStyle = '#241a1a'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-8, 0); ctx.lineTo(8, 0); ctx.stroke();
      const g = ctx.createLinearGradient(8, -6, 42, 6); g.addColorStop(0, '#6d625c'); g.addColorStop(1, steel);
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(8, -5); ctx.lineTo(36, -8); ctx.lineTo(44, -1); ctx.lineTo(38, 8); ctx.lineTo(8, 5); ctx.closePath(); ctx.fill();
    }
  }
  ctx.restore();
}

function drawHornsTop(ctx, style, accent) {
  if (style === 'oni') {
    for (const s of [-1, 1]) {
      ctx.strokeStyle = '#e9c28d'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(4, s * 6); ctx.quadraticCurveTo(11, s * 14, 17, s * 11); ctx.stroke();
    }
  } else if (style === 'dragon') {
    for (const s of [-1, 1]) {
      ctx.strokeStyle = '#d9a361'; ctx.lineWidth = 3.8; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(2, s * 7); ctx.quadraticCurveTo(-10, s * 16, -18, s * 13); ctx.stroke();
    }
  } else if (style === 'abyss') {
    for (const s of [-1, 1]) {
      ctx.strokeStyle = '#2f2448'; ctx.lineWidth = 4.2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(2, s * 7); ctx.quadraticCurveTo(-5, s * 18, -17, s * 18); ctx.stroke();
      ctx.strokeStyle = rgba(accent, 0.6); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(1, s * 7); ctx.quadraticCurveTo(-5, s * 16, -14, s * 17); ctx.stroke();
    }
  }
}

// ------------------------------------------------------------
// PLAYER
// ------------------------------------------------------------
export function drawPlayerTop(ctx, p, t) {
  const b = p.build, vis = b.lineage.visual, call = b.calling, br = b.breath, type = p.weaponType || call.weapon.type;
  const accent = br.color;
  const moving = p.moving;
  const bob = moving ? Math.sin(p.walkT * 13) * 1.1 : Math.sin(t * 2.1) * 0.5;
  const dodge = p.dodgeTimer > 0;

  ctx.save();
  // shadow
  ctx.save(); ctx.translate(0, 7); ctx.rotate(0); ctx.scale(1, 0.42); ctx.fillStyle = 'rgba(0,0,0,0.48)'; ctx.beginPath(); ctx.arc(0, 0, 23, 0, TAU); ctx.fill(); ctx.restore();

  // status halo under feet
  if (p.statuses?.burn) softGlow(ctx, 0, 8, 30, '#ff7a3a', 0.5);
  if (p.statuses?.slow) softGlow(ctx, 0, 8, 28, '#9be7ff', 0.4);

  ctx.translate(0, -bob); ctx.rotate(p.aim);
  if (dodge) { ctx.globalAlpha = 0.72; ctx.fillStyle = rgba(accent, 0.3); ell(ctx, -16, 0, 22, 15); ctx.fill(); }

  // cloak trailing behind
  const wave = Math.sin(p.walkT * 9 + t * 2) * (moving ? 4 : 1.8);
  const trail = p.moving ? 1.2 : 1;
  const cg = ctx.createLinearGradient(8, 0, -44 * trail, 0); cg.addColorStop(0, shade(call.cloak, 1.35)); cg.addColorStop(1, shade(call.cloak, 0.58));
  ctx.fillStyle = cg;
  ctx.beginPath();
  ctx.moveTo(4, -15); ctx.bezierCurveTo(-10, -22, -26 * trail, -17 + wave, -44 * trail, -6 + wave * 1.4);
  ctx.lineTo(-36 * trail, 1); ctx.lineTo(-50 * trail, 10 + wave); ctx.bezierCurveTo(-26 * trail, 16 + wave, -8, 19, 5, 14); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = rgba(accent, 0.4); ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(-4, -17); ctx.bezierCurveTo(-18, -21, -30, -13, -41, -5 + wave); ctx.stroke();

  // torso
  const tg = ctx.createLinearGradient(0, -17, 0, 17); tg.addColorStop(0, shade(call.color, 0.88)); tg.addColorStop(0.55, shade(call.cloak, 1.2)); tg.addColorStop(1, shade(call.color, 0.42));
  ctx.fillStyle = tg; ell(ctx, 0, 0, 14.5, 16); ctx.fill();
  ctx.strokeStyle = rgba(accent, 0.5); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(0, 0, 14, 0, TAU); ctx.stroke();
  // chest plate emblem
  ctx.fillStyle = rgba(accent, 0.75); ctx.beginPath(); ctx.moveTo(6, 0); ctx.lineTo(1, -4); ctx.lineTo(-3, 0); ctx.lineTo(1, 4); ctx.closePath(); ctx.fill();
  // pauldrons
  for (const s of [-1, 1]) {
    const sg = ctx.createLinearGradient(-8, s * 12, 8, s * 20); sg.addColorStop(0, shade(call.color, 1.15)); sg.addColorStop(1, shade(call.color, 0.4));
    ctx.fillStyle = sg; ell(ctx, 0, s * 14, 8.5, 6.5, s * 0.25); ctx.fill();
    ctx.strokeStyle = rgba(accent, 0.7); ctx.lineWidth = 1.1; ell(ctx, 0, s * 14, 8.5, 6.5, s * 0.25); ctx.stroke();
  }
  // belt / sash tails
  ctx.strokeStyle = accent; ctx.lineWidth = 3.4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-7, 7); ctx.quadraticCurveTo(-22, 11 + wave, -34 * trail, 7 + wave * 1.5); ctx.stroke();
  ctx.strokeStyle = shade(accent, 0.75); ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(-7, -7); ctx.quadraticCurveTo(-20, -12 - wave, -30 * trail, -10 + wave); ctx.stroke();

  // head
  ctx.fillStyle = '#1a1214'; ell(ctx, 3, 0, 11, 11); ctx.fill(); // hair back
  if (vis.horns === 'halo') { ctx.save(); ctx.shadowColor = '#ffe6a6'; ctx.shadowBlur = 10; ctx.strokeStyle = '#ffe0a0'; ctx.lineWidth = 2.2; ell(ctx, 4, 0, 15, 13.5); ctx.stroke(); ctx.restore(); }
  drawHornsTop(ctx, vis.horns, accent);
  if (vis.horns === 'void') {
    ctx.fillStyle = '#241c3a'; ell(ctx, 6, 0, 11, 11.5); ctx.fill();
    ctx.fillStyle = accent; ell(ctx, 12, -3.5, 2.3, 1.4); ctx.fill(); ell(ctx, 12, 3.5, 2.3, 1.4); ctx.fill();
  } else {
    const hg = ctx.createRadialGradient(3, -3, 1, 6, 0, 11); hg.addColorStop(0, shade(vis.skin, 1.1)); hg.addColorStop(1, shade(vis.skin, 0.65));
    ctx.fillStyle = hg; ell(ctx, 6, 0, 9.5, 9.5); ctx.fill();
    // hair top
    ctx.fillStyle = vis.hair; ctx.beginPath(); ctx.arc(4.5, 0, 9.5, Math.PI * 0.55, Math.PI * 1.45); ctx.quadraticCurveTo(4, -9, 6, -5); ctx.quadraticCurveTo(1, 0, 6, 5); ctx.quadraticCurveTo(4, 9, 4.5, 6); ctx.closePath(); ctx.fill();
    // eyes
    ctx.fillStyle = vis.glow; ell(ctx, 12.5, -3.7, 1.6, 1); ctx.fill(); ell(ctx, 12.5, 3.7, 1.6, 1); ctx.fill();
    if (vis.horns === 'plague') { ctx.fillStyle = '#b9d952'; ctx.beginPath(); ctx.arc(-2, -15, 3, 0, TAU); ctx.arc(2, 15, 2.4, 0, TAU); ctx.fill(); }
  }

  // weapon arm + blade
  const swing = p.swing;
  let weaponRot = type === 'staff' ? 0.25 : 0.62;
  if (swing) {
    const e = swing.t < 0.5 ? 2 * swing.t * swing.t : 1 - Math.pow(-2 * swing.t + 2, 2) / 2;
    weaponRot = swing.dir * (e - 0.5) * swing.arc * 0.88;
  }
  const handX = 8, handY = 10;
  ctx.save(); ctx.translate(handX, handY); ctx.rotate(weaponRot);
  const glowOn = swing ? 1 : (p.castGlow > 0 ? 1 : 0.35);
  drawWeaponTop(ctx, type, call.weapon.color, accent, accent, glowOn, 1);
  ctx.restore();
  if (type === 'daggers') {
    ctx.save(); ctx.translate(handX, -handY + 1); ctx.rotate(-weaponRot - 0.12); drawWeaponTop(ctx, 'daggers', call.weapon.color, accent, accent, glowOn, 0.95); ctx.restore();
  }
  if (type === 'fists') {
    ctx.save(); ctx.translate(handX, -handY + 2); ctx.rotate(-weaponRot * 0.8 - 0.1); drawWeaponTop(ctx, 'fists', call.weapon.color, accent, accent, glowOn, 0.95); ctx.restore();
  }

  // slash arc
  if (swing) {
    const e = swing.t < 0.5 ? 2 * swing.t * swing.t : 1 - Math.pow(-2 * swing.t + 2, 2) / 2;
    const cur = swing.dir * (e - 0.5) * swing.arc;
    const start = -swing.dir * swing.arc * 0.5;
    const a0 = Math.min(start, cur), a1 = Math.max(start, cur);
    const R = swing.range * 0.92;
    const alpha = (1 - swing.t) * 0.85 + 0.1;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    ctx.strokeStyle = rgba(accent, 0.25 * alpha); ctx.lineWidth = 22 * (1 - swing.t * 0.45);
    ctx.beginPath(); ctx.arc(0, 0, R, a0, a1); ctx.stroke();
    ctx.strokeStyle = rgba('#ffffff', 0.58 * alpha); ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.arc(0, 0, R, a0, a1); ctx.stroke();
    ctx.strokeStyle = rgba(accent, 0.8 * alpha); ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(0, 0, R + 3, a0, a1); ctx.stroke();
    ctx.restore();
  }

  // carrying glow / cast motes
  if (p.castGlow > 0) softGlow(ctx, 14, 10, 20, accent, 0.7);
  ctx.restore();
}

// ------------------------------------------------------------
// PETS / MOUNTS
// ------------------------------------------------------------
export function drawPetTop(ctx, pet, t) {
  const kind = pet.kind;
  const bob = Math.sin(t * 3 + pet.seed) * 1.5;
  const legSwing = Math.sin(pet.walkT * 12) * (pet.moving ? 3.5 : 0.4);
  ctx.save();
  ctx.save(); ctx.translate(0, kind === 'strider' ? 11 : 7); ctx.scale(1, 0.4); ctx.fillStyle = 'rgba(0,0,0,0.42)'; ctx.beginPath(); ctx.arc(0, 0, kind === 'strider' ? 30 : kind === 'raven' ? 19 : 22, 0, TAU); ctx.fill(); ctx.restore();
  ctx.translate(0, -bob); ctx.rotate(pet.facing || 0);

  if (kind === 'fawn') {
    softGlow(ctx, 0, 0, 46, '#8fd7ff', 0.32);
    // legs
    ctx.strokeStyle = '#7d8cd8'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    for (const [lx, ly] of [[-10, -7], [8, -7], [-10, 7], [8, 7]]) { ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(lx + legSwing * (lx > 0 ? 1 : -1), ly * 1.45); ctx.stroke(); }
    // body
    const bg = ctx.createLinearGradient(-18, -10, 16, 10); bg.addColorStop(0, '#e9f8ff'); bg.addColorStop(0.6, '#a4c7f4'); bg.addColorStop(1, '#6876c8');
    ctx.fillStyle = bg; ell(ctx, -2, 0, 19, 10.5); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.6)'; for (const [sx, sy] of [[-8, -3], [-1, 4], [5, -4], [-12, 3]]) { ctx.beginPath(); ctx.arc(sx, sy, 1.5, 0, TAU); ctx.fill(); }
    // tail
    ctx.fillStyle = '#e9f8ff'; ctx.beginPath(); ctx.moveTo(-19, -2); ctx.lineTo(-27, -6 + Math.sin(t * 5) * 2); ctx.lineTo(-18, 3); ctx.closePath(); ctx.fill();
    // neck + head
    ctx.fillStyle = '#bcd9f7'; ell(ctx, 15, 0, 12, 7.5); ctx.fill();
    ctx.fillStyle = '#e3f4ff'; ell(ctx, 23, 0, 8.5, 6.2); ctx.fill();
    ctx.fillStyle = '#6f7ed4'; ell(ctx, 30, 0, 3.4, 3.1); ctx.fill();
    // ears
    ctx.fillStyle = '#c7e4fb'; for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(19, s * 5); ctx.lineTo(14, s * 12); ctx.lineTo(24, s * 7); ctx.closePath(); ctx.fill(); }
    // antlers
    ctx.save(); ctx.shadowColor = '#aee6ff'; ctx.shadowBlur = 9; ctx.strokeStyle = '#eafaff'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(20, s * 5); ctx.quadraticCurveTo(26, s * 13, 34, s * 16); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(25, s * 10); ctx.lineTo(20, s * 16); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(29, s * 13); ctx.lineTo(29, s * 20); ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = '#17325c'; ell(ctx, 25.5, -3.2, 1.6, 1.1); ctx.fill(); ell(ctx, 25.5, 3.2, 1.6, 1.1); ctx.fill();
    // drifting star
    const sp = t * 1.3;
    ctx.fillStyle = 'rgba(230,248,255,0.9)'; ctx.beginPath(); ctx.arc(-14 + Math.cos(sp) * 8, 16 + Math.sin(sp) * 5, 2, 0, TAU); ctx.fill();
  } else if (kind === 'strider') {
    softGlow(ctx, 0, 0, 58, '#b49cff', 0.3);
    // legs: long slim
    ctx.strokeStyle = '#5b4d8e'; ctx.lineWidth = 4.2; ctx.lineCap = 'round';
    for (const [lx, ly] of [[-16, -9], [12, -9], [-16, 9], [12, 9]]) { ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(lx + legSwing * (lx > 0 ? 1.2 : -1.2), ly * 1.6); ctx.stroke(); ctx.fillStyle = '#d9c7ff'; ctx.beginPath(); ctx.arc(lx + legSwing * (lx > 0 ? 1.2 : -1.2), ly * 1.6, 2.3, 0, TAU); ctx.fill(); }
    // tail / flowing ribbons
    for (let i = 0; i < 3; i++) {
      ctx.strokeStyle = i === 0 ? '#ff8ba8' : '#c9b6ff'; ctx.lineWidth = 4 - i * 0.8; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-22, 0); ctx.bezierCurveTo(-38, (i - 1) * 9 + Math.sin(t * 4 + i) * 5, -50, (i - 1) * 15 + Math.sin(t * 5 + i * 2) * 7, -64, (i - 1) * 12 + Math.sin(t * 4.5 + i) * 5); ctx.stroke();
    }
    // body
    const bg = ctx.createLinearGradient(-26, -12, 20, 12); bg.addColorStop(0, '#40366f'); bg.addColorStop(0.55, '#7667b7'); bg.addColorStop(1, '#c8b8f4');
    ctx.fillStyle = bg; ell(ctx, -2, 0, 26, 12.5); ctx.fill();
    // saddle cloth
    ctx.fillStyle = '#2a214c'; ell(ctx, -3, 0, 13, 10.5); ctx.fill();
    ctx.strokeStyle = '#ff9fb8'; ctx.lineWidth = 1.6; ell(ctx, -3, 0, 13, 10.5); ctx.stroke();
    ctx.fillStyle = '#ffcf73'; ctx.beginPath(); ctx.arc(-3, 0, 3.2, 0, TAU); ctx.fill();
    // neck + head
    ctx.fillStyle = '#8776c8'; ell(ctx, 22, 0, 12, 7); ctx.fill();
    ctx.fillStyle = '#c7b7f3'; ell(ctx, 33, 0, 9, 5.8); ctx.fill();
    ctx.fillStyle = '#4b3c82'; ell(ctx, 41, 0, 3.8, 3.4); ctx.fill();
    // mane
    ctx.strokeStyle = '#ff8ba8'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(16 + i * 3, 0); ctx.quadraticCurveTo(4 + i * 2, (i - 1.5) * 5 + Math.sin(t * 5 + i) * 2, -6, (i - 1.5) * 6); ctx.stroke(); }
    // ears
    ctx.fillStyle = '#b6a4ed'; for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(29, s * 4); ctx.lineTo(24, s * 11); ctx.lineTo(35, s * 6); ctx.closePath(); ctx.fill(); }
    ctx.fillStyle = '#fff1b8'; ell(ctx, 35.5, -3.3, 1.9, 1.3); ctx.fill(); ell(ctx, 35.5, 3.3, 1.9, 1.3); ctx.fill();
  } else { // raven
    softGlow(ctx, 0, 0, 34, '#9c8aff', 0.3);
    const flap = Math.sin(t * 11 + pet.seed) * 0.5;
    // wings
    for (const s of [-1, 1]) {
      ctx.save(); ctx.translate(-2, s * 6); ctx.rotate(s * (0.45 + flap));
      const wg = ctx.createLinearGradient(0, 0, -10, s * 34); wg.addColorStop(0, '#3a2f63'); wg.addColorStop(1, '#141021');
      ctx.fillStyle = wg; ctx.beginPath(); ctx.moveTo(6, 0); ctx.quadraticCurveTo(-4, s * 26, -18, s * 36); ctx.quadraticCurveTo(-10, s * 18, -16, s * 4); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(179, 156, 255, 0.5)'; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.moveTo(0, s * 6); ctx.lineTo(-15, s * 32); ctx.stroke();
      ctx.restore();
    }
    // tail feathers
    ctx.fillStyle = '#1b1533'; for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(-10, i * 3); ctx.lineTo(-34, i * 8); ctx.lineTo(-28, i * 4.5); ctx.lineTo(-10, i * 1); ctx.closePath(); ctx.fill(); }
    // body + head
    const bg = ctx.createLinearGradient(-16, -8, 18, 8); bg.addColorStop(0, '#2a2248'); bg.addColorStop(1, '#6960a0');
    ctx.fillStyle = bg; ell(ctx, -2, 0, 16, 9); ctx.fill();
    ctx.fillStyle = '#3a3260'; ell(ctx, 13, 0, 8.5, 7); ctx.fill();
    ctx.fillStyle = '#131018'; ctx.beginPath(); ctx.moveTo(20, -3); ctx.lineTo(31, 0); ctx.lineTo(20, 3); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd073'; ell(ctx, 16, -3.6, 2, 1.4); ctx.fill(); ell(ctx, 16, 3.6, 2, 1.4); ctx.fill();
  }
  ctx.restore();
}

// ------------------------------------------------------------
// ENEMIES
// ------------------------------------------------------------
function humanoid(ctx, e, t, opts = {}) {
  const col = e.color || '#6f6352', acc = e.accent || '#ff7a55';
  const moving = e.moving;
  const bob = moving ? Math.sin(e.animT * 12) * 1.2 : Math.sin(e.animT * 2 + (e.seed || 0)) * 0.4;
  const wind = e.state === 'windup';
  // cloak
  const wave = Math.sin(e.animT * 8 + (e.seed || 0)) * 2.4;
  ctx.fillStyle = opts.dark || '#151015';
  ctx.beginPath(); ctx.moveTo(3, -13); ctx.bezierCurveTo(-10, -18, -25, -12 + wave, -38, -3 + wave * 1.3); ctx.lineTo(-28, 3); ctx.lineTo(-40, 11 + wave); ctx.bezierCurveTo(-22, 15, -7, 16, 4, 12); ctx.closePath(); ctx.fill();
  if (e.isClan) { ctx.strokeStyle = rgba(e.clanColor || acc, 0.8); ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(-10, -15); ctx.quadraticCurveTo(-25, -9 + wave, -38, 2 + wave); ctx.stroke(); }
  // body
  const bg = ctx.createLinearGradient(0, -15, 0, 15); bg.addColorStop(0, shade(col, 1.15)); bg.addColorStop(0.5, shade(col, 0.8)); bg.addColorStop(1, shade(col, 0.4));
  ctx.fillStyle = bg; ell(ctx, 0, 0, 13, 14.5); ctx.fill();
  ctx.strokeStyle = rgba(acc, 0.55); ctx.lineWidth = 1.2; ell(ctx, 0, 0, 12.5, 14); ctx.stroke();
  // shoulder flags / spikes
  for (const s of [-1, 1]) { ctx.fillStyle = shade(col, 0.55); ell(ctx, 0, s * 13, 7, 5.5, s * 0.3); ctx.fill(); ctx.strokeStyle = rgba(acc, 0.5); ctx.lineWidth = 1; ell(ctx, 0, s * 13, 7, 5.5, s * 0.3); ctx.stroke(); }
  if (opts.elite) { // horned crest & trophy chain
    ctx.strokeStyle = '#e7d6b5'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(3, s * 6); ctx.quadraticCurveTo(-6, s * 14, -12, s * 12); ctx.stroke(); }
  }
  // head
  ctx.fillStyle = '#171217'; ell(ctx, 3, 0, 10.5, 10); ctx.fill();
  ctx.fillStyle = opts.mask || '#b9a58c'; ell(ctx, 6, 0, 8.2, 8); ctx.fill();
  ctx.fillStyle = acc; ell(ctx, 12, -3.1, 2.2, 1.3); ctx.fill(); ell(ctx, 12, 3.1, 2.2, 1.3); ctx.fill();
  if (opts.mask) { ctx.strokeStyle = 'rgba(30,15,20,0.55)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(8, -3.8); ctx.lineTo(15, -2.4); ctx.moveTo(8, 3.8); ctx.lineTo(15, 2.4); ctx.stroke(); }
  // weapon
  const baseRot = opts.elite ? -0.4 : 0.55;
  let rot = baseRot;
  if (wind) rot = opts.elite ? -1.5 : -1.1; else if (e.state === 'recover') rot = 1.15;
  if (e.carrying) {
    ctx.save(); ctx.translate(-7, 0); ctx.rotate(0.55); ctx.shadowColor = '#ffd27a'; ctx.shadowBlur = 12; drawWeaponTop(ctx, e.carrying.type || 'katana', e.carrying.color || '#ffd27a', '#ffcf73', '#ffcf73', 1, 0.95); ctx.restore();
  }
  ctx.save(); ctx.translate(7, 9); ctx.rotate(rot); drawWeaponTop(ctx, e.weaponType || (opts.elite ? 'katana' : 'cleaver'), opts.steel || '#cfc5bb', acc, acc, wind ? 1 : 0.25, opts.elite ? 1.12 : 1); ctx.restore();
  if (e.flashT > 0) { ctx.fillStyle = `rgba(255,255,255,${clamp(e.flashT * 5, 0, 0.7)})`; ell(ctx, 0, 0, 22, 20); ctx.fill(); }
}

function beastQuad(ctx, e, t, kind) {
  const acc = e.accent; const s = e.radius / (kind === 'stag' ? 24 : 30);
  // legs
  ctx.lineCap = 'round';
  const stride = e.moving ? Math.sin(e.animT * 12) * 3 : 0;
  ctx.strokeStyle = kind === 'stag' ? '#6fa5bf' : '#4d2a24'; ctx.lineWidth = kind === 'stag' ? 2.8 : 4.5;
  for (const [lx, ly, ph] of [[-12, -9, 1], [11, -9, -1], [-12, 9, -1], [11, 9, 1]]) { ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(lx + stride * ph, ly * 1.7); ctx.stroke(); }
  if (kind === 'stag') {
    softGlow(ctx, 0, 0, 48, '#89e4ff', 0.3);
    // body
    const bg = ctx.createLinearGradient(-22, -12, 18, 12); bg.addColorStop(0, '#4d879f'); bg.addColorStop(0.5, '#a6e1ef'); bg.addColorStop(1, '#e8fbff');
    ctx.fillStyle = bg; ell(ctx, -2, 0, 21, 10.5); ctx.fill();
    // crystal spine
    ctx.fillStyle = 'rgba(210, 247, 255, 0.9)'; ctx.strokeStyle = 'rgba(110, 200, 235, 0.8)'; ctx.lineWidth = 1;
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(-16 + i * 8, -2); ctx.lineTo(-12 + i * 8, -16 - (i % 2) * 4); ctx.lineTo(-6 + i * 8, -2); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    // neck & head
    ctx.fillStyle = '#b6e8f3'; ell(ctx, 15, 0, 13, 7); ctx.fill();
    ctx.fillStyle = '#e2f9ff'; ell(ctx, 26, 0, 9, 6); ctx.fill();
    ctx.fillStyle = '#88c8dd'; for (const sd of [-1, 1]) { ctx.beginPath(); ctx.moveTo(21, sd * 5); ctx.lineTo(16, sd * 12); ctx.lineTo(27, sd * 6); ctx.closePath(); ctx.fill(); }
    ctx.fillStyle = '#163c4d'; ell(ctx, 29, -3.2, 1.8, 1.2); ctx.fill(); ell(ctx, 29, 3.2, 1.8, 1.2); ctx.fill();
    // antlers of light
    ctx.save(); ctx.shadowColor = '#aeefff'; ctx.shadowBlur = 10; ctx.strokeStyle = '#eafcff'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
    for (const sd of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(22, sd * 5); ctx.quadraticCurveTo(28, sd * 16, 42, sd * 22); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(29, sd * 13); ctx.lineTo(24, sd * 24); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(35, sd * 18); ctx.lineTo(38, sd * 29); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(39, sd * 21); ctx.lineTo(47, sd * 19); ctx.stroke();
    }
    ctx.restore();
  } else { // drake
    softGlow(ctx, 0, 0, 56, '#ff7a35', 0.32);
    // tail
    ctx.strokeStyle = '#5c251e'; ctx.lineCap = 'round';
    for (let i = 0; i < 5; i++) { ctx.lineWidth = 13 - i * 2.2; ctx.beginPath(); ctx.moveTo(-22 - i * 7, Math.sin(e.animT * 5 + i) * (3 + i * 2)); ctx.lineTo(-30 - i * 7, Math.sin(e.animT * 5 + i + 1) * (4 + i * 2)); ctx.stroke(); }
    // wings
    for (const sd of [-1, 1]) {
      const flap = Math.sin(e.animT * 3.2) * 2.5;
      const wg = ctx.createLinearGradient(0, sd * 8, -16, sd * 36); wg.addColorStop(0, '#7d2e24'); wg.addColorStop(1, '#36141a');
      ctx.fillStyle = wg; ctx.beginPath(); ctx.moveTo(6, sd * 9); ctx.quadraticCurveTo(-8, sd * (30 + flap), -30, sd * (24 + flap)); ctx.lineTo(-20, sd * 12); ctx.lineTo(-28, sd * 6); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(255, 150, 70, 0.45)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(2, sd * 10); ctx.lineTo(-26, sd * 22); ctx.stroke();
    }
    // body
    const bg = ctx.createLinearGradient(-26, -14, 20, 14); bg.addColorStop(0, '#4b1c1c'); bg.addColorStop(0.55, '#933a29'); bg.addColorStop(1, '#d06535');
    ctx.fillStyle = bg; ell(ctx, -2, 0, 26, 14.5); ctx.fill();
    // magma cracks
    ctx.strokeStyle = 'rgba(255, 170, 62, 0.9)'; ctx.lineWidth = 1.8; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-14, -3); ctx.lineTo(-6, 2); ctx.lineTo(-9, 8); ctx.moveTo(-2, -2); ctx.lineTo(6, 4); ctx.lineTo(4, 10); ctx.moveTo(8, -3); ctx.lineTo(15, 1); ctx.stroke();
    // spine plates
    ctx.fillStyle = '#f0a04a'; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(-18 + i * 8, -3); ctx.lineTo(-14 + i * 8, -18); ctx.lineTo(-9 + i * 8, -3); ctx.closePath(); ctx.fill(); }
    // head
    ctx.fillStyle = '#a5432b'; ell(ctx, 23, 0, 12, 8); ctx.fill();
    ctx.fillStyle = '#d7723e'; ell(ctx, 33, 0, 9, 5.5); ctx.fill();
    ctx.fillStyle = '#391417'; ctx.beginPath(); ctx.moveTo(38, -4); ctx.lineTo(48, 0); ctx.lineTo(38, 4); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#f6c07d'; ctx.lineWidth = 2; ctx.lineCap = 'round';
    for (const sd of [-1, 1]) { ctx.beginPath(); ctx.moveTo(24, sd * 6); ctx.quadraticCurveTo(18, sd * 16, 10, sd * 16); ctx.stroke(); }
    ctx.fillStyle = '#ffe27a'; ell(ctx, 32, -3.5, 2, 1.3); ctx.fill(); ell(ctx, 32, 3.5, 2, 1.3); ctx.fill();
    // embers
    for (let i = 0; i < 4; i++) { const p = (e.animT * 0.8 + i * 0.27) % 1; ctx.fillStyle = `rgba(255, 170, 70, ${(1 - p) * 0.7})`; ctx.beginPath(); ctx.arc(-8 + i * 7 + Math.sin(i * 5 + e.animT) * 4, -p * 26, 1.6, 0, TAU); ctx.fill(); }
  }
}

function ghostBody(ctx, e, t, palette, shape) {
  const [c1, c2, c3] = palette;
  const bob = Math.sin(e.animT * 2.2 + (e.seed || 0)) * 2.4;
  const wave = Math.sin(e.animT * 3.1 + (e.seed || 0)) * 4;
  softGlow(ctx, 0, 0, 42, c3, 0.3);
  // wisps trailing behind (top-down: -x)
  ctx.fillStyle = rgba(c2, 0.55);
  for (let i = 0; i < 3; i++) {
    ctx.beginPath(); ctx.moveTo(-4, (i - 1) * 7);
    ctx.quadraticCurveTo(-24, (i - 1) * 10 + Math.sin(e.animT * 4 + i) * 7, -42 - i * 5, (i - 1) * 12 + Math.sin(e.animT * 3 + i * 2) * 9);
    ctx.quadraticCurveTo(-22, (i - 1) * 6 + 5, -4, (i - 1) * 7 + 6); ctx.fill();
  }
  // robe / body
  const bg = ctx.createRadialGradient(4, 0, 2, 0, 0, 24); bg.addColorStop(0, c1); bg.addColorStop(0.65, c2); bg.addColorStop(1, 'rgba(10,8,18,0.15)');
  ctx.fillStyle = bg; ell(ctx, 0, 0, 17, 16); ctx.fill();
  // sleeves
  for (const s of [-1, 1]) {
    ctx.fillStyle = rgba(c1, 0.9);
    ctx.beginPath(); ctx.moveTo(2, s * 11); ctx.quadraticCurveTo(-4 - wave * 0.4, s * 28, -18 - wave, s * 24 + Math.sin(t * 3 + s) * 3); ctx.quadraticCurveTo(-10, s * 14, -4, s * 10); ctx.closePath(); ctx.fill();
  }
  // hood/head at front
  ctx.fillStyle = shade(c2, 0.72); ell(ctx, 6, 0, 12, 12); ctx.fill();
}

function drawEnemyShape(ctx, e, t) {
  const shape = e.shape || 'ronin';
  e.animT = e.animT || 0;
  // shadow outside rotation, scaled with radius
  const sr = e.radius;
  ctx.save(); ctx.translate(0, sr * 0.45); ctx.scale(1, 0.42); ctx.fillStyle = 'rgba(0,0,0,0.42)'; ctx.beginPath(); ctx.arc(0, 0, sr * 1.05, 0, TAU); ctx.fill(); ctx.restore();

  // ground aura for elites/bosses
  if (e.elite || e.boss) {
    const a = 0.32 + 0.1 * Math.sin(t * 2.6);
    ctx.save(); ctx.strokeStyle = e.boss ? rgba(e.accent, a + 0.2) : rgba('#ffd27a', a); ctx.lineWidth = e.boss ? 2.4 : 1.5; ctx.setLineDash(e.boss ? [10, 6] : [4, 5]);
    ctx.beginPath(); ctx.arc(0, 0, sr * 1.32 + Math.sin(t * 2 + (e.seed || 0)) * 2, 0, TAU); ctx.stroke(); ctx.restore();
  }

  ctx.save(); ctx.rotate(e.facing || 0);

  switch (shape) {
    case 'ronin': {
      const s = e.radius / 22; ctx.scale(s, s);
      humanoid(ctx, e, t, { elite: e.elite, mask: e.elite ? '#e8dccd' : null, steel: e.elite ? '#f4e7e8' : '#cfc5bb', dark: e.elite ? '#2a161d' : '#151015' });
      break;
    }
    case 'stag': { ctx.scale(e.radius / 24, e.radius / 24); beastQuad(ctx, e, t, 'stag'); break; }
    case 'drake': { ctx.scale(e.radius / 30, e.radius / 30); beastQuad(ctx, e, t, 'drake'); break; }
    case 'wraith': {
      const s = e.radius / 22; ctx.scale(s, s);
      ghostBody(ctx, e, t, ['#f3b7c8', '#a55270', '#ff9db6'], 'wraith');
      // trailing hair
      ctx.strokeStyle = '#2a1622'; ctx.lineWidth = 3; ctx.lineCap = 'round';
      for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(-4, i * 5); ctx.quadraticCurveTo(-22, i * 8 + Math.sin(e.animT * 4 + i) * 6, -36, i * 10 + Math.sin(e.animT * 3.4 + i * 2) * 7); ctx.stroke(); }
      // hannya mask
      ctx.fillStyle = '#f8edf0'; ell(ctx, 10, 0, 8.5, 7.2); ctx.fill();
      ctx.strokeStyle = '#b24660'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(10, -4); ctx.lineTo(16, -2.6); ctx.moveTo(10, 4); ctx.lineTo(16, 2.6); ctx.stroke();
      ctx.fillStyle = '#af203a'; ell(ctx, 14, -2.8, 1.7, 1); ctx.fill(); ell(ctx, 14, 2.8, 1.7, 1); ctx.fill();
      ctx.fillStyle = '#6f1e32'; ctx.beginPath(); ctx.moveTo(10, -5.5); ctx.lineTo(11, -10); ctx.lineTo(13, -5); ctx.closePath(); ctx.fill(); ctx.beginPath(); ctx.moveTo(10, 5.5); ctx.lineTo(11, 10); ctx.lineTo(13, 5); ctx.closePath(); ctx.fill();
      // petals
      for (let i = 0; i < 3; i++) { const p = e.animT * 0.9 + i * 2.1; ctx.fillStyle = 'rgba(255, 180, 200, 0.8)'; ctx.save(); ctx.translate(Math.cos(p) * 26 - 4, Math.sin(p * 1.3) * 20); ctx.rotate(p); ell(ctx, 0, 0, 3.6, 1.8); ctx.fill(); ctx.restore(); }
      break;
    }
    case 'seraph': {
      const s = e.radius / 24; ctx.scale(s, s);
      ghostBody(ctx, e, t, ['#f3e9db', '#bcae9a', '#ffd9a1'], 'seraph');
      // porcelain wings
      for (const sd of [-1, 1]) {
        for (let k = 0; k < 3; k++) {
          const a = sd * (0.32 + k * 0.36) + Math.sin(e.animT * 2.4 + k) * 0.08;
          ctx.save(); ctx.rotate(a); ctx.translate(-4, 0);
          const wg = ctx.createLinearGradient(8, 0, -34, 0); wg.addColorStop(0, '#fffaf1'); wg.addColorStop(1, '#bdb0a2');
          ctx.fillStyle = wg; ctx.beginPath(); ctx.moveTo(4, sd * 4); ctx.quadraticCurveTo(-10, sd * (22 - k * 3), -36 + k * 5, sd * (14 - k * 4)); ctx.quadraticCurveTo(-16, sd * (8 - k * 2), 4, sd * 1); ctx.closePath(); ctx.fill();
          ctx.strokeStyle = 'rgba(160, 130, 110, 0.55)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, sd * 3); ctx.lineTo(-30 + k * 5, sd * (12 - k * 4)); ctx.stroke();
          ctx.restore();
        }
      }
      // head + mask + halo
      ctx.fillStyle = '#f6efe4'; ell(ctx, 8, 0, 9.5, 8.5); ctx.fill();
      ctx.strokeStyle = 'rgba(190, 120, 70, 0.6)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(10, -5); ctx.lineTo(13, 0); ctx.lineTo(9, 4); ctx.stroke();
      ctx.fillStyle = '#d9954e'; ell(ctx, 13, -3, 1.6, 1.1); ctx.fill(); ell(ctx, 13, 3, 1.6, 1.1); ctx.fill();
      ctx.save(); ctx.shadowColor = '#ffdca0'; ctx.shadowBlur = 8; ctx.strokeStyle = '#ffe3ac'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(5, 0, 15, 12.5, 0, 0, TAU); ctx.stroke(); ctx.restore();
      break;
    }
    case 'priest': {
      const s = e.radius / 26; ctx.scale(s, s);
      softGlow(ctx, 0, 0, 44, '#b3dd54', 0.28);
      // centipede legs
      ctx.strokeStyle = '#3e4a27'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
      for (let i = 0; i < 6; i++) {
        const lx = -22 + i * 8, scuttle = Math.sin(e.animT * 9 + i * 1.1) * 3;
        for (const sd of [-1, 1]) { ctx.beginPath(); ctx.moveTo(lx, sd * 14); ctx.lineTo(lx + scuttle, sd * 26); ctx.stroke(); }
      }
      // robe body
      const bg = ctx.createRadialGradient(4, 0, 3, 0, 0, 30); bg.addColorStop(0, '#8a9a55'); bg.addColorStop(0.6, '#4f5c32'); bg.addColorStop(1, '#232a18');
      ctx.fillStyle = bg; ell(ctx, -2, 0, 25, 20); ctx.fill();
      // shoulders
      ctx.fillStyle = '#3b4529'; for (const sd of [-1, 1]) { ell(ctx, 2, sd * 17, 10, 7, sd * 0.3); ctx.fill(); }
      // head: lamprey mouth
      ctx.fillStyle = '#9ba867'; ell(ctx, 16, 0, 13, 12); ctx.fill();
      ctx.fillStyle = '#210c10'; ell(ctx, 22, 0, 8.5, 9); ctx.fill();
      // mandibles / teeth
      ctx.strokeStyle = '#e2d8b4'; ctx.lineWidth = 2; ctx.lineCap = 'round';
      for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; ctx.beginPath(); ctx.moveTo(22 + Math.cos(a) * 8.5, Math.sin(a) * 9); ctx.lineTo(22 + Math.cos(a) * (3.5 + Math.sin(e.animT * 5 + i) * 1.4), Math.sin(a) * 4); ctx.stroke(); }
      ctx.fillStyle = '#c6382f'; ell(ctx, 22, 0, 3.2, 3.8); ctx.fill();
      // small eyes on brow
      ctx.fillStyle = '#d8ee6a'; for (const sd of [-1, 1]) { ell(ctx, 15, sd * 8, 2, 1.3); ctx.fill(); ell(ctx, 11, sd * 10.5, 1.5, 1); ctx.fill(); }
      // censer
      const cp = e.animT * 1.6; ctx.fillStyle = '#d3e36a'; ctx.save(); ctx.shadowColor = '#c8e65a'; ctx.shadowBlur = 10; ctx.beginPath(); ctx.arc(10 + Math.cos(cp) * 14, 14 + Math.sin(cp) * 8, 3.4, 0, TAU); ctx.fill(); ctx.restore();
      break;
    }
    case 'amalgam': {
      const s = e.radius / 34; ctx.scale(s, s);
      const pulse = 1 + Math.sin(e.animT * 2.6) * 0.035;
      ctx.scale(pulse, pulse);
      softGlow(ctx, 0, 0, 58, '#c8b05a', 0.24);
      // legs/mass behind
      ctx.fillStyle = '#362d28';
      for (const [ox, oy, rr] of [[-18, -14, 14], [-22, 12, 16], [-4, 20, 13], [-6, -22, 12]]) { ell(ctx, ox, oy, rr, rr * 0.86); ctx.fill(); }
      // arms reaching
      ctx.strokeStyle = '#7a6655'; ctx.lineWidth = 6; ctx.lineCap = 'round';
      for (const [a0, a1, a2] of [[0.55, 1.25, 1.6], [-0.55, -1.25, -1.6]]) {
        const w = Math.sin(e.animT * 3 + a0 * 2) * 0.15;
        ctx.beginPath(); ctx.moveTo(-2, Math.sign(a0) * 16); ctx.quadraticCurveTo(12, Math.sign(a0) * 30, 26 + Math.cos(a1) * 6, Math.sign(a0) * (26 + Math.sin(e.animT * 3) * 4)); ctx.stroke();
      }
      // core mass
      const bg = ctx.createRadialGradient(0, -6, 4, 0, 0, 38); bg.addColorStop(0, '#a3896d'); bg.addColorStop(0.55, '#6a5748'); bg.addColorStop(1, '#2e2522');
      ctx.fillStyle = bg; ell(ctx, -2, 0, 31, 27); ctx.fill();
      // faces absorbed
      for (const [fx, fy, fr, rot] of [[10, -11, 8, -0.3], [14, 10, 7.5, 0.35], [-8, 14, 6.5, 0.5], [-15, -8, 6.5, -0.4], [23, 0, 5.5, 0]]) {
        ctx.save(); ctx.translate(fx, fy); ctx.rotate(rot);
        ctx.fillStyle = '#d8c7ac'; ell(ctx, 0, 0, fr, fr * 0.9); ctx.fill();
        ctx.fillStyle = '#2a1414'; ell(ctx, fr * 0.25, -fr * 0.28, fr * 0.22, fr * 0.16); ctx.fill(); ell(ctx, fr * 0.25, fr * 0.28, fr * 0.22, fr * 0.16); ctx.fill();
        ctx.strokeStyle = '#3a2020'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(fr * 0.1, fr * 0.5); ctx.quadraticCurveTo(fr * 0.4, fr * 0.42, fr * 0.6, fr * 0.52); ctx.stroke();
        ctx.restore();
      }
      // bone spikes
      ctx.fillStyle = '#e3d6bd'; ctx.strokeStyle = '#8f806b'; ctx.lineWidth = 1;
      for (const [bx, by, tx, ty] of [[-12, -24, -24, -44], [-26, 0, -44, -8], [-14, 26, -28, 44], [0, -28, 4, -46]]) { ctx.beginPath(); ctx.moveTo(bx - 3, by); ctx.lineTo(tx, ty); ctx.lineTo(bx + 3, by); ctx.closePath(); ctx.fill(); ctx.stroke(); }
      // jaw on front
      ctx.fillStyle = '#2a1010'; ell(ctx, 24, 0, 8, 11); ctx.fill();
      ctx.strokeStyle = '#e8d8b8'; ctx.lineWidth = 1.8; for (let k = 0; k < 5; k++) { const yy = -8 + k * 4; ctx.beginPath(); ctx.moveTo(24, yy); ctx.lineTo(32, yy + 1.5); ctx.stroke(); }
      break;
    }
    case 'iron': {
      const s = e.radius / 34; ctx.scale(s, s);
      softGlow(ctx, 0, 0, 56, '#ff874a', 0.28);
      // stubby legs
      ctx.fillStyle = '#2c2e34'; for (const [lx, ly] of [[-12, -16], [-12, 16], [8, -15], [8, 15]]) { ell(ctx, lx, ly, 11, 7, 0); ctx.fill(); }
      // torso plates
      const bg = ctx.createRadialGradient(-4, -6, 4, 0, 0, 34); bg.addColorStop(0, '#8d939c'); bg.addColorStop(0.5, '#555a63'); bg.addColorStop(1, '#24262c');
      ctx.fillStyle = bg; ctx.beginPath(); ctx.roundRect(-26, -26, 50, 52, 16); ctx.fill();
      ctx.strokeStyle = 'rgba(230, 232, 236, 0.35)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(-22, -22, 42, 44, 12); ctx.stroke();
      // glowing core cracks
      ctx.strokeStyle = '#ff8a4a'; ctx.lineWidth = 2.2; ctx.lineCap = 'round'; ctx.save(); ctx.shadowColor = '#ff7a35'; ctx.shadowBlur = 8;
      ctx.beginPath(); ctx.moveTo(-14, -12); ctx.lineTo(-4, -2); ctx.lineTo(-9, 9); ctx.moveTo(-4, -2); ctx.lineTo(8, -6); ctx.lineTo(13, 6); ctx.stroke(); ctx.restore();
      // head/visor
      ctx.fillStyle = '#33363e'; ell(ctx, 15, 0, 13, 12); ctx.fill();
      ctx.fillStyle = '#ff8a4a'; ctx.save(); ctx.shadowColor = '#ff7a35'; ctx.shadowBlur = 10; ctx.beginPath(); ctx.roundRect(20, -7, 5, 14, 2.5); ctx.fill(); ctx.restore();
      // fists
      for (const sd of [-1, 1]) { ctx.fillStyle = '#6b7079'; ell(ctx, 15, sd * 27, 11, 10); ctx.fill(); ctx.strokeStyle = '#ff9a55'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(15, sd * 27, 8, 0.2, 1.9); ctx.stroke(); }
      break;
    }
    case 'abbess': {
      const s = e.radius / 40; ctx.scale(s, s);
      const sway = Math.sin(e.animT * 2) * 5;
      softGlow(ctx, 0, 0, 92, '#ff9db6', 0.34);
      // great trailing veil / gown
      const vg = ctx.createLinearGradient(20, 0, -72, 0); vg.addColorStop(0, '#6e2739'); vg.addColorStop(0.45, '#331320'); vg.addColorStop(1, '#100913');
      ctx.fillStyle = vg;
      ctx.beginPath(); ctx.moveTo(4, -26); ctx.bezierCurveTo(-24, -48, -52, -36 + sway, -88, -20 + sway * 1.4);
      ctx.lineTo(-72, -6 + sway); ctx.lineTo(-96, 8 + sway); ctx.lineTo(-70, 18 + sway); ctx.lineTo(-86, 34 + sway); ctx.bezierCurveTo(-52, 42, -20, 36, 6, 24); ctx.closePath(); ctx.fill();
      // veil pattern — eyes / petals
      for (let i = 0; i < 7; i++) { const px = -20 - i * 9, py = Math.sin(i * 2.1 + e.animT) * 22; ctx.fillStyle = 'rgba(255, 170, 195, 0.35)'; ell(ctx, px, py, 4, 2.1, i * 0.4); ctx.fill(); }
      // halo of petals / eyes
      const hx = 2, hy = 0;
      for (let i = 0; i < 12; i++) {
        const a = i / 12 * TAU + e.animT * 0.35; const rr = 50 + Math.sin(e.animT * 2 + i) * 3;
        ctx.save(); ctx.translate(hx + Math.cos(a) * rr, hy + Math.sin(a) * rr); ctx.rotate(a + 0.8);
        ctx.fillStyle = i % 3 === 0 ? '#ffe2e8' : i % 3 === 1 ? '#f3a6b8' : '#c43a55'; ell(ctx, 0, 0, 10, 4.6); ctx.fill(); ctx.restore();
      }
      // torso
      const bg = ctx.createRadialGradient(6, 0, 3, 0, 0, 34); bg.addColorStop(0, '#f0cdd3'); bg.addColorStop(0.55, '#7e3446'); bg.addColorStop(1, '#2a101c');
      ctx.fillStyle = bg; ell(ctx, 0, 0, 30, 26); ctx.fill();
      // six arms
      for (const sd of [-1, 1]) {
        for (let k = 0; k < 3; k++) {
          const baseA = sd * (0.4 + k * 0.5), len = 42 + k * 6, wob = Math.sin(e.animT * 2.8 + k + sd) * 0.18;
          const ex = 4 + Math.cos(baseA + wob) * len, ey = Math.sin(baseA + wob) * len;
          ctx.strokeStyle = '#4e1c2c'; ctx.lineWidth = 8 - k; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(0, sd * 16); ctx.quadraticCurveTo(4 + Math.cos(baseA) * len * 0.6, sd * 26, ex, ey); ctx.stroke();
          ctx.strokeStyle = 'rgba(230, 190, 200, 0.4)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(0, sd * 16); ctx.quadraticCurveTo(4 + Math.cos(baseA) * len * 0.6, sd * 26, ex, ey); ctx.stroke();
          ctx.fillStyle = '#f1dadf'; ell(ctx, ex, ey, 5.5, 3.6, baseA); ctx.fill();
        }
      }
      // bowed head, veil, mask
      ctx.fillStyle = '#2a1220'; ell(ctx, 10, 0, 22, 20); ctx.fill();
      ctx.fillStyle = '#f2e2e4'; ell(ctx, 20, 0, 13.5, 11.5); ctx.fill();
      ctx.strokeStyle = '#a82b42'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(22, -5.5); ctx.lineTo(29, -4); ctx.moveTo(22, 5.5); ctx.lineTo(29, 4); ctx.stroke();
      // weeping blood tears
      ctx.save(); ctx.shadowColor = '#ff4a64'; ctx.shadowBlur = 8; ctx.fillStyle = '#e03a55';
      for (const sd of [-1, 1]) { ctx.beginPath(); ctx.moveTo(26, sd * 4.5); ctx.quadraticCurveTo(38, sd * 6 + Math.sin(e.animT * 4 + sd) * 3, 46 + Math.sin(e.animT * 3 + sd) * 2, sd * 9 + 4); ctx.quadraticCurveTo(36, sd * 9, 26, sd * 6); ctx.closePath(); ctx.fill(); }
      ctx.restore();
      // third eye
      ctx.fillStyle = '#ffd9df'; ell(ctx, 25, 0, 3.4, 4.6); ctx.fill(); ctx.fillStyle = '#a81f3d'; ell(ctx, 26, 0, 1.5, 2.6); ctx.fill();
      break;
    }
    case 'leviathan': {
      const s = e.radius / 50; ctx.scale(s, s);
      const wave = Math.sin(e.animT * 3.2);
      softGlow(ctx, 0, 0, 110, '#b4de5a', 0.28);
      // tail & coil segments behind
      for (let i = 7; i >= 1; i--) {
        const rx = -i * 17, ry = Math.sin(e.animT * 2.6 - i * 0.8) * (10 + i * 2.2);
        const rr = 25 - i * 2.1;
        const bg = ctx.createRadialGradient(rx + 5, ry - 5, 2, rx, ry, rr + 4); bg.addColorStop(0, '#9eb06b'); bg.addColorStop(0.55, '#4f5e37'); bg.addColorStop(1, '#202818');
        ctx.fillStyle = bg; ell(ctx, rx, ry, rr + 3, rr); ctx.fill();
        // dorsal spines
        ctx.fillStyle = '#d6e87e'; ctx.beginPath(); ctx.moveTo(rx - 5, ry - rr + 2); ctx.lineTo(rx, ry - rr - 12); ctx.lineTo(rx + 5, ry - rr + 2); ctx.closePath(); ctx.fill();
      }
      // body
      const bg = ctx.createRadialGradient(8, -8, 4, 0, 0, 48); bg.addColorStop(0, '#b3c57e'); bg.addColorStop(0.5, '#5f7041'); bg.addColorStop(1, '#28311c');
      ctx.fillStyle = bg; ell(ctx, 0, 0, 44, 36); ctx.fill();
      // belly ridges
      ctx.strokeStyle = 'rgba(210, 230, 150, 0.28)'; ctx.lineWidth = 2.5;
      for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(-24 + i * 12, 26 - Math.abs(i) * 3); ctx.quadraticCurveTo(-18 + i * 12, 34, -12 + i * 12, 27); ctx.stroke(); }
      // fins
      for (const sd of [-1, 1]) {
        ctx.fillStyle = '#3f5230'; ctx.beginPath(); ctx.moveTo(-12, sd * 30); ctx.quadraticCurveTo(-32, sd * 58, -44, sd * 44 + wave * 4); ctx.quadraticCurveTo(-26, sd * 38, -2, sd * 32); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(196, 232, 90, 0.5)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-12, sd * 32); ctx.lineTo(-40, sd * 48 + wave * 4); ctx.stroke();
      }
      // great head / jaws
      ctx.fillStyle = '#7c8f52'; ctx.beginPath(); ctx.moveTo(18, -28); ctx.quadraticCurveTo(60, -34, 74, -8); ctx.lineTo(74, 8); ctx.quadraticCurveTo(60, 34, 18, 28); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#1a1f12'; ctx.beginPath(); ctx.moveTo(70, -6); ctx.quadraticCurveTo(40, -19, 26, -12); ctx.lineTo(26, 12); ctx.quadraticCurveTo(40, 19, 70, 6); ctx.closePath(); ctx.fill();
      // teeth
      ctx.fillStyle = '#e9e3bf';
      for (let i = 0; i < 6; i++) { const tx = 32 + i * 6.4; ctx.beginPath(); ctx.moveTo(tx, -14 + i); ctx.lineTo(tx + 2, -4 + i * 0.8); ctx.lineTo(tx + 4.5, -14 + i); ctx.closePath(); ctx.fill(); ctx.beginPath(); ctx.moveTo(tx, 14 - i); ctx.lineTo(tx + 2, 4 - i * 0.8); ctx.lineTo(tx + 4.5, 14 - i); ctx.closePath(); ctx.fill(); }
      // glowing gullet
      const gg = ctx.createRadialGradient(48, 0, 1, 48, 0, 18); gg.addColorStop(0, '#e2ff8a'); gg.addColorStop(0.5, 'rgba(150, 200, 70, 0.6)'); gg.addColorStop(1, 'rgba(60, 80, 30, 0)');
      ctx.fillStyle = gg; ell(ctx, 48, 0, 18, 9); ctx.fill();
      // eyes
      for (const sd of [-1, 1]) { ctx.fillStyle = '#ffe66a'; ctx.save(); ctx.shadowColor = '#d8ff5a'; ctx.shadowBlur = 10; ell(ctx, 36, sd * 22, 5.5, 3.3, sd * 0.35); ctx.fill(); ctx.restore(); ctx.fillStyle = '#1f2412'; ell(ctx, 38, sd * 22, 1.4, 3, 0, 0, TAU); ctx.fill(); }
      // horn crowns
      ctx.fillStyle = '#d7e58b'; for (const sd of [-1, 1]) { ctx.beginPath(); ctx.moveTo(20, sd * 20); ctx.lineTo(2, sd * 38); ctx.lineTo(26, sd * 29); ctx.closePath(); ctx.fill(); }
      // acid bubbles
      for (let i = 0; i < 4; i++) { const p = (e.animT * 0.5 + i * 0.25) % 1; ctx.fillStyle = `rgba(202, 238, 100, ${(1 - p) * 0.55})`; ctx.beginPath(); ctx.arc(-8 + i * 12, -30 - p * 26, 2.6, 0, TAU); ctx.fill(); }
      break;
    }
    case 'colossus': {
      const s = e.radius / 56; ctx.scale(s, s);
      softGlow(ctx, 0, 0, 110, '#ff7a35', 0.36);
      // exhaust stacks at back
      for (const sd of [-1, 1]) {
        ctx.fillStyle = '#2c2b31'; ctx.beginPath(); ctx.roundRect(-52, sd * 22 - 9, 26, 18, 6); ctx.fill();
        ctx.fillStyle = '#ff8a3d'; ctx.save(); ctx.shadowColor = '#ff7a35'; ctx.shadowBlur = 10; ell(ctx, -50, sd * 22, 4, 6); ctx.fill(); ctx.restore();
      }
      // back furnace furnace glow
      ctx.fillStyle = '#1a181d'; ell(ctx, -24, 0, 24, 32); ctx.fill();
      // giant torso slab
      const bg = ctx.createRadialGradient(-6, -10, 6, 0, 0, 64); bg.addColorStop(0, '#868994'); bg.addColorStop(0.45, '#4a4c55'); bg.addColorStop(1, '#1c1c22');
      ctx.fillStyle = bg; ctx.beginPath(); ctx.roundRect(-42, -42, 78, 84, 22); ctx.fill();
      // armor plates
      ctx.strokeStyle = 'rgba(190, 195, 205, 0.28)'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.roundRect(-36, -36, 66, 72, 17); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-20, -36); ctx.lineTo(0, 0); ctx.lineTo(-20, 36); ctx.stroke();
      // heart core
      ctx.save(); ctx.shadowColor = '#ff7d35'; ctx.shadowBlur = 22; const hg = ctx.createRadialGradient(0, 0, 2, 0, 0, 20); hg.addColorStop(0, '#fff1c4'); hg.addColorStop(0.35, '#ffb14a'); hg.addColorStop(0.8, '#d64a20'); hg.addColorStop(1, '#5a1a12'); ctx.fillStyle = hg; ell(ctx, 0, 0, 18 + Math.sin(e.animT * 4) * 2, 18 + Math.sin(e.animT * 4) * 2); ctx.fill(); ctx.restore();
      // cracks
      ctx.strokeStyle = '#ff8a3d'; ctx.lineWidth = 2.6; ctx.lineCap = 'round'; ctx.save(); ctx.shadowColor = '#ff7a35'; ctx.shadowBlur = 9;
      ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(-8, -32); ctx.lineTo(-22, -34); ctx.moveTo(0, 18); ctx.lineTo(10, 32); ctx.lineTo(24, 34); ctx.moveTo(16, 0); ctx.lineTo(30, -8); ctx.stroke(); ctx.restore();
      // shoulder towers
      for (const sd of [-1, 1]) {
        const sg = ctx.createLinearGradient(-10, sd * 30, 20, sd * 52); sg.addColorStop(0, '#7d808c'); sg.addColorStop(1, '#25252c');
        ctx.fillStyle = sg; ctx.beginPath(); ctx.roundRect(-16, sd * 44 - 16, 38, 32, 12); ctx.fill();
        ctx.strokeStyle = '#ff9648'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-8, sd * 44 - 10); ctx.lineTo(12, sd * 44 + 6); ctx.stroke();
      }
      // head / helm
      ctx.fillStyle = '#33353d'; ell(ctx, 26, 0, 19, 17); ctx.fill();
      ctx.fillStyle = '#18181d'; ctx.beginPath(); ctx.roundRect(34, -12, 12, 24, 4); ctx.fill();
      ctx.save(); ctx.shadowColor = '#ff7a35'; ctx.shadowBlur = 12; ctx.fillStyle = '#ffc45c'; ell(ctx, 41, -5.5, 2.4, 4.2); ctx.fill(); ell(ctx, 41, 5.5, 2.4, 4.2); ctx.fill(); ctx.restore();
      // crown spikes
      ctx.fillStyle = '#5b5e69'; for (const [bx, by, tx, ty] of [[16, -12, 4, -30], [16, 12, 4, 30], [22, 0, 8, 0]]) { ctx.beginPath(); ctx.moveTo(bx - 4, by - 3); ctx.lineTo(tx, ty); ctx.lineTo(bx + 3, by + 4); ctx.closePath(); ctx.fill(); }
      // colossal fists
      for (const sd of [-1, 1]) {
        ctx.fillStyle = '#3a3c45'; ctx.beginPath(); ctx.roundRect(38, sd * 46 - 17, 40, 34, 13); ctx.fill();
        ctx.strokeStyle = 'rgba(255, 150, 78, 0.6)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(48, sd * 46 - 8); ctx.lineTo(68, sd * 46 - 6); ctx.moveTo(48, sd * 46 + 8); ctx.lineTo(68, sd * 46 + 6); ctx.stroke();
        ctx.fillStyle = '#ff8a3d'; ctx.fillRect(44, sd * 46 - 7, 4, 14);
      }
      // rising embers
      for (let i = 0; i < 6; i++) { const p = (e.animT * 0.55 + i * 0.17) % 1; ctx.fillStyle = `rgba(255, 156, 72, ${(1 - p) * 0.65})`; ctx.beginPath(); ctx.arc(-30 + Math.sin(i * 3.3 + e.animT) * 18, -20 - p * 58 + i * 4, 2.2, 0, TAU); ctx.fill(); }
      break;
    }
    default: {
      const s = e.radius / 22; ctx.scale(s, s);
      humanoid(ctx, e, t, { elite: e.elite });
    }
  }

  // hit flash overlay
  if (e.flashT > 0) {
    ctx.fillStyle = `rgba(255,255,255,${clamp(e.flashT * 6, 0, 0.55)})`;
    ctx.beginPath(); ctx.arc(4, 0, e.radius * 1.2, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

export function drawEnemyTop(ctx, e, t) {
  drawEnemyShape(ctx, e, t);
}

// small helpers for the renderer
export function drawWeaponAt(ctx, type, color, accent, glow, glowAmt, scale) {
  drawWeaponTop(ctx, type, color, accent, glow, glowAmt, scale);
}
export { shade as shadeTop, softGlow as softGlowAt, ell as ellipsePath };
