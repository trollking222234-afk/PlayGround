// ============================================================
// Vessel showcase — animated full-figure character portrait
// drawn for the character forge and other UI moments.
// ============================================================
import { prepCanvas } from './title-art.js';
import { mulberry32, TAU, clamp, lerp, rgba, hexToRgb } from './utils.js';

const PR = mulberry32(0x51a7e);
const PV_PARTS = Array.from({ length: 34 }, () => ({ a: PR() * TAU, r: 105 + PR() * 130, y: 40 + PR() * 260, s: 1 + PR() * 2.4, sp: 0.25 + PR() * 0.7, p: PR() * TAU }));

function shade(hex, f) {
  const [r, g, b] = hexToRgb(hex);
  return `rgb(${Math.min(255, Math.round(r * f))},${Math.min(255, Math.round(g * f))},${Math.min(255, Math.round(b * f))})`;
}

function limb(ctx, pts, width, color, rim) {
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.strokeStyle = color; ctx.lineWidth = width;
  ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.stroke();
  if (rim) {
    ctx.strokeStyle = rim; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(pts[0][0] + width * 0.35, pts[0][1] - 2);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0] + width * 0.35, pts[i][1] - 2);
    ctx.stroke();
  }
}

function blade(ctx, x1, y1, x2, y2, w, bend, c1, c2, edge, glowColor, glowAmt = 0) {
  const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len, ny = dx / len;
  const mx = (x1 + x2) / 2 + nx * bend, my = (y1 + y2) / 2 + ny * bend;
  ctx.save();
  if (glowAmt > 0) { ctx.shadowColor = glowColor; ctx.shadowBlur = 18 * glowAmt; }
  const g = ctx.createLinearGradient(x1, y1, x2, y2);
  g.addColorStop(0, c1); g.addColorStop(0.55, c2); g.addColorStop(1, '#ffffff');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x1 + nx * w, y1 + ny * w);
  ctx.quadraticCurveTo(mx + nx * w * 0.9, my + ny * w * 0.9, x2, y2);
  ctx.quadraticCurveTo(mx - nx * w * 0.7, my - ny * w * 0.7, x1 - nx * w * 0.8, y1 - ny * w * 0.8);
  ctx.closePath(); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = edge; ctx.lineWidth = Math.max(1, w * 0.35);
  ctx.beginPath(); ctx.moveTo(x1 + nx * w * 0.85, y1 + ny * w * 0.85); ctx.quadraticCurveTo(mx + nx * w * 0.8, my + ny * w * 0.8, x2, y2); ctx.stroke();
  ctx.restore();
}

function drawHead(ctx, t, build) {
  const vis = build.lineage.visual, style = vis.horns, accent = build.breath.color;

  // ---------- horns / halo / crown (behind hair)
  if (style === 'oni') {
    for (const s of [-1, 1]) {
      const g = ctx.createLinearGradient(s * 10, -222, s * 32, -276);
      g.addColorStop(0, '#e0a66a'); g.addColorStop(1, '#7a3a24');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(s * 9, -220); ctx.quadraticCurveTo(s * 26, -238, s * 22, -278); ctx.quadraticCurveTo(s * 36, -244, s * 24, -216); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(255, 224, 178, 0.5)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(s * 15, -230); ctx.quadraticCurveTo(s * 25, -244, s * 22, -268); ctx.stroke();
      ctx.strokeStyle = 'rgba(90, 40, 25, 0.55)'; ctx.lineWidth = 1.2;
      for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.moveTo(s * (13 + k * 2), -232 - k * 9); ctx.lineTo(s * (22 + k * 2), -236 - k * 9); ctx.stroke(); }
    }
  } else if (style === 'dragon') {
    for (const s of [-1, 1]) {
      const g = ctx.createLinearGradient(s * 14, -226, s * 58, -268);
      g.addColorStop(0, '#d9a361'); g.addColorStop(1, '#6d3a22');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(s * 12, -224); ctx.quadraticCurveTo(s * 42, -232, s * 66, -268); ctx.quadraticCurveTo(s * 40, -252, s * 22, -234); ctx.quadraticCurveTo(s * 34, -230, s * 46, -218); ctx.quadraticCurveTo(s * 28, -224, s * 16, -214); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(255, 210, 140, 0.55)'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(s * 18, -226); ctx.quadraticCurveTo(s * 42, -242, s * 60, -262); ctx.stroke();
      // cheek fins
      ctx.fillStyle = shade(vis.skin, 0.72);
      ctx.beginPath(); ctx.moveTo(s * 19, -203); ctx.lineTo(s * 33, -198); ctx.lineTo(s * 21, -193); ctx.closePath(); ctx.fill();
    }
  } else if (style === 'abyss') {
    for (const s of [-1, 1]) {
      const g = ctx.createLinearGradient(s * 12, -222, s * 52, -272);
      g.addColorStop(0, '#382a55'); g.addColorStop(1, '#140e24');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(s * 12, -222); ctx.quadraticCurveTo(s * 44, -238, s * 56, -276); ctx.quadraticCurveTo(s * 32, -250, s * 18, -214); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(255, 110, 150, 0.55)'; ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.moveTo(s * 18, -222); ctx.quadraticCurveTo(s * 38, -240, s * 52, -268); ctx.stroke();
      // pointed ear
      ctx.fillStyle = vis.skin;
      ctx.beginPath(); ctx.moveTo(s * 22, -206); ctx.lineTo(s * 38, -222); ctx.lineTo(s * 24, -192); ctx.closePath(); ctx.fill();
    }
  } else if (style === 'halo') {
    ctx.save(); ctx.shadowColor = '#ffe6a6'; ctx.shadowBlur = 22;
    ctx.strokeStyle = '#f4d491'; ctx.lineWidth = 6.5;
    ctx.beginPath(); ctx.ellipse(0, -262, 38, 9, Math.sin(t * 0.4) * 0.04, 0, TAU); ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 246, 214, 0.85)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.ellipse(0, -262, 31, 6, 0, 0, TAU); ctx.stroke();
    for (let i = 0; i < 4; i++) { const a = t * 0.5 + i * TAU / 4; ctx.fillStyle = '#fff0c2'; ctx.beginPath(); ctx.arc(Math.cos(a) * 38, -262 + Math.sin(a) * 8, 2.6, 0, TAU); ctx.fill(); }
    ctx.restore();
  } else if (style === 'plague') {
    for (const s of [-1, 1]) {
      ctx.strokeStyle = '#646d3c'; ctx.lineCap = 'round';
      ctx.lineWidth = 6.5;
      ctx.beginPath(); ctx.moveTo(s * 12, -224); ctx.quadraticCurveTo(s * 28, -242, s * 32, -266); ctx.stroke();
      ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(s * 24, -248); ctx.quadraticCurveTo(s * 38, -252, s * 48, -264); ctx.stroke();
      ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(s * 29, -258); ctx.lineTo(s * 20, -274); ctx.stroke();
      for (const [bx, by, br] of [[s * 48, -264, 4.5], [s * 20, -274, 4], [s * 32, -266, 4.5]]) {
        ctx.fillStyle = '#c9e05d'; ctx.beginPath(); ctx.arc(bx, by, br, 0, TAU); ctx.fill();
        ctx.fillStyle = 'rgba(255, 255, 200, 0.5)'; ctx.beginPath(); ctx.arc(bx - 1, by - 1, br * 0.4, 0, TAU); ctx.fill();
      }
    }
  } else if (style === 'void') {
    // floating crown shards
    ctx.save(); ctx.shadowColor = '#a48cff'; ctx.shadowBlur = 14;
    for (const [sx, sy, r, sc] of [[-26, -248, -0.3, 0.8], [0, -270, 0, 1.1], [27, -250, 0.28, 0.85]]) {
      const bob = Math.sin(t * 1.2 + sx) * 3;
      ctx.save(); ctx.translate(sx, sy + bob); ctx.rotate(r); ctx.scale(sc, sc);
      ctx.fillStyle = '#2a2148'; ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(7, 0); ctx.lineTo(0, 12); ctx.lineTo(-7, 0); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#b9a4ff'; ctx.lineWidth = 1.6; ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  // ---------- neck
  ctx.fillStyle = shade(vis.skin, 0.72); ctx.fillRect(-8, -188, 16, 18);

  // ---------- back hair / hood
  if (style === 'void') {
    const hg = ctx.createLinearGradient(-38, -238, 38, -176); hg.addColorStop(0, '#221a35'); hg.addColorStop(1, '#0f0b1c');
    ctx.fillStyle = hg;
    ctx.beginPath(); ctx.moveTo(-34, -190); ctx.quadraticCurveTo(-42, -228, -8, -242); ctx.quadraticCurveTo(28, -248, 38, -210); ctx.quadraticCurveTo(44, -188, 32, -176); ctx.lineTo(20, -188); ctx.lineTo(-20, -186); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(180, 152, 255, 0.4)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(-30, -204); ctx.quadraticCurveTo(-22, -234, 8, -238); ctx.stroke();
  } else if (style === 'plague') {
    ctx.fillStyle = '#2e331d';
    ctx.beginPath(); ctx.moveTo(-26, -214); ctx.quadraticCurveTo(-46, -188, -38, -150); ctx.lineTo(-26, -168); ctx.lineTo(-20, -144); ctx.lineTo(-14, -186); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(26, -214); ctx.quadraticCurveTo(44, -190, 38, -156); ctx.lineTo(28, -172); ctx.lineTo(22, -150); ctx.lineTo(16, -186); ctx.closePath(); ctx.fill();
  } else if (style === 'abyss') {
    ctx.fillStyle = '#181226';
    ctx.beginPath(); ctx.moveTo(-24, -218); ctx.quadraticCurveTo(-52, -184, -42, -140); ctx.lineTo(-30, -158); ctx.lineTo(-26, -132); ctx.lineTo(-18, -176); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(24, -218); ctx.quadraticCurveTo(48, -190, 40, -148); ctx.lineTo(30, -162); ctx.lineTo(24, -142); ctx.lineTo(16, -178); ctx.closePath(); ctx.fill();
  }

  // ---------- face
  const fg = ctx.createRadialGradient(-8, -214, 4, 0, -200, 34);
  fg.addColorStop(0, shade(vis.skin, 1.08) || vis.skin); fg.addColorStop(1, shade(vis.skin, 0.62));
  ctx.fillStyle = fg;
  ctx.beginPath(); ctx.ellipse(0, -200, 22, 27, 0, 0, TAU); ctx.fill();
  // ears
  ctx.fillStyle = shade(vis.skin, 0.82);
  ctx.beginPath(); ctx.ellipse(-21, -199, 4.5, 7, 0, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.ellipse(21, -199, 4.5, 7, 0, 0, TAU); ctx.fill();

  if (style === 'void') {
    // shadowed hood opening over lower face
    const vg = ctx.createLinearGradient(0, -224, 0, -176); vg.addColorStop(0, 'rgba(12,8,24,0)'); vg.addColorStop(1, 'rgba(12,8,24,0.9)');
    ctx.fillStyle = vg; ctx.beginPath(); ctx.ellipse(0, -200, 22, 27, 0, 0, TAU); ctx.fill();
    // hood rim
    ctx.strokeStyle = '#2c2345'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-30, -188); ctx.quadraticCurveTo(-34, -232, 0, -238); ctx.quadraticCurveTo(34, -232, 30, -188); ctx.stroke();
    ctx.strokeStyle = 'rgba(186, 160, 255, 0.5)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(-28, -192); ctx.quadraticCurveTo(-29, -228, 0, -235); ctx.stroke();
  } else if (style === 'halo') {
    // porcelain: no hair, gold seams
    ctx.strokeStyle = 'rgba(190, 148, 84, 0.55)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(-16, -221); ctx.lineTo(-8, -207); ctx.lineTo(-14, -196); ctx.lineTo(-6, -182); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(17, -224); ctx.lineTo(10, -210); ctx.lineTo(15, -202); ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 240, 210, 0.55)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(-14, -184, 5, 0.2, 1.5); ctx.stroke();
    ctx.beginPath(); ctx.arc(14, -184, 5, Math.PI - 1.5, Math.PI - 0.2); ctx.stroke();
  } else {
    // hair cap + side locks
    const hair = vis.hair;
    ctx.fillStyle = hair;
    ctx.beginPath(); ctx.moveTo(-23, -204);
    ctx.quadraticCurveTo(-27, -232, 0, -234); ctx.quadraticCurveTo(27, -232, 23, -204);
    ctx.quadraticCurveTo(18, -220, 8, -222); ctx.quadraticCurveTo(-2, -214, -10, -223); ctx.quadraticCurveTo(-18, -218, -23, -204); ctx.closePath(); ctx.fill();
    // side locks
    ctx.beginPath(); ctx.moveTo(-22, -211); ctx.quadraticCurveTo(-29, -196, -24, -180); ctx.lineTo(-18, -194); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(22, -211); ctx.quadraticCurveTo(29, -197, 25, -181); ctx.lineTo(19, -194); ctx.closePath(); ctx.fill();
    if (style === 'oni') {
      ctx.fillStyle = hair; ctx.beginPath(); ctx.ellipse(0, -238, 11, 8, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#9a2b25'; ctx.fillRect(-10, -234, 20, 3);
    } else if (style === 'dragon') {
      ctx.fillStyle = shade(hair, 0.9);
      for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.moveTo(-18 + k * 14, -228); ctx.lineTo(-26 + k * 17, -246); ctx.lineTo(-9 + k * 14, -232); ctx.closePath(); ctx.fill(); }
    }
  }

  // ---------- eyes & features
  const eyeCol = style === 'plague' ? '#d9f26a' : style === 'halo' ? '#ffd88a' : style === 'void' ? '#c5a9ff' : style === 'abyss' ? '#ff7c9d' : style === 'dragon' ? '#ffb347' : '#ffe2a8';
  ctx.save(); ctx.shadowColor = eyeCol; ctx.shadowBlur = 9;
  ctx.fillStyle = eyeCol;
  ctx.beginPath(); ctx.ellipse(-9, -204, 4.3, 2.3, 0.12, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.ellipse(9, -204, 4.3, 2.3, -0.12, 0, TAU); ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#120b10';
  ctx.beginPath(); ctx.arc(-9, -204, 1.3, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.arc(9, -204, 1.3, 0, TAU); ctx.fill();
  // brows
  ctx.strokeStyle = style === 'halo' || style === 'void' ? 'rgba(30,20,25,0.45)' : vis.hair; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-14, -211); ctx.lineTo(-5, -209); ctx.moveTo(14, -211); ctx.lineTo(5, -209); ctx.stroke();
  // nose + mouth
  ctx.strokeStyle = 'rgba(40, 20, 24, 0.5)'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(0, -200); ctx.lineTo(-2, -194); ctx.lineTo(1, -193); ctx.stroke();
  ctx.strokeStyle = 'rgba(60, 24, 28, 0.7)'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(-5, -187); ctx.quadraticCurveTo(0, -185, 5, -187); ctx.stroke();
  // cheek marks for some lineages
  if (style === 'oni' || style === 'abyss') {
    ctx.strokeStyle = style === 'oni' ? 'rgba(170, 45, 38, 0.7)' : 'rgba(255, 110, 150, 0.55)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(-15, -197); ctx.lineTo(-11, -193); ctx.moveTo(15, -197); ctx.lineTo(11, -193); ctx.stroke();
  }
}

export function drawVesselFigure(ctx, x, baseY, t, build, scale = 1) {
  const call = build.calling, lin = build.lineage, vis = lin.visual, br = build.breath;
  const accent = br.color, callCol = call.color, cloth = call.cloak;
  const style = vis.horns, wtype = call.weapon.type;
  const sway = Math.sin(t * 1.25) * 6, sway2 = Math.sin(t * 1.25 + 1.2) * 7, breathBob = Math.sin(t * 1.7) * 2.2;
  ctx.save(); ctx.translate(x, baseY); ctx.scale(scale, scale);

  // floor shadow
  const fg = ctx.createRadialGradient(0, 4, 2, 0, 4, 86);
  fg.addColorStop(0, 'rgba(0,0,0,0.72)'); fg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.save(); ctx.translate(0, 4); ctx.scale(1, 0.24); ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(0, 0, 86, 0, TAU); ctx.fill(); ctx.restore();

  ctx.translate(0, breathBob * 0.35);

  // ---------- back aura
  const ag = ctx.createRadialGradient(0, -128, 10, 0, -128, 130);
  ag.addColorStop(0, rgba(accent, 0.18)); ag.addColorStop(1, rgba(accent, 0));
  ctx.fillStyle = ag; ctx.beginPath(); ctx.arc(0, -128, 138, 0, TAU); ctx.fill();

  // ---------- back cloak
  const cg = ctx.createLinearGradient(-75, -170, 55, -10);
  cg.addColorStop(0, shade(cloth, 1.25)); cg.addColorStop(0.5, shade(cloth, 0.78)); cg.addColorStop(1, '#070609');
  ctx.fillStyle = cg;
  ctx.beginPath();
  ctx.moveTo(-36, -168); ctx.bezierCurveTo(-58, -146, -70 + sway * 0.5, -98, -94 + sway, -38);
  ctx.lineTo(-76 + sway2, -22); ctx.lineTo(-66 + sway, -42); ctx.lineTo(-52 + sway2, -12); ctx.lineTo(-36 + sway, -42);
  ctx.lineTo(-18, -16); ctx.lineTo(0, -44); ctx.lineTo(18, -20); ctx.lineTo(34, -46); ctx.lineTo(48 + sway * 0.3, -22);
  ctx.lineTo(58, -72); ctx.bezierCurveTo(56, -118, 48, -152, 34, -168);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = rgba(accent, 0.35); ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(34, -168); ctx.bezierCurveTo(48, -152, 56, -118, 58, -72); ctx.lineTo(48 + sway * 0.3, -22); ctx.stroke();
  ctx.strokeStyle = rgba(callCol, 0.16); ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(-24, -150); ctx.quadraticCurveTo(-48 + sway * 0.4, -100, -70 + sway, -40); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(20, -148); ctx.quadraticCurveTo(28, -100, 22, -46); ctx.stroke();

  // ---------- back weapon: scythe pole / staff
  if (wtype === 'staff') {
    ctx.save(); ctx.translate(53, -118);
    ctx.strokeStyle = '#17141a'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(3, 122); ctx.lineTo(-2, -142); ctx.stroke();
    ctx.strokeStyle = 'rgba(190, 210, 230, 0.32)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(4.5, 96); ctx.lineTo(0, -138); ctx.stroke();
    for (const yy of [-92, -40, 42]) { ctx.fillStyle = callCol; ctx.fillRect(-5, yy, 11, 5); }
    ctx.restore();
  }

  // ---------- legs / footwear
  const legCol = shade(cloth, 0.82);
  limb(ctx, [[-17, -96], [-24, -52], [-25, -10]], 24, legCol, rgba(accent, 0.22));
  limb(ctx, [[17, -96], [23, -52], [25, -10]], 24, legCol, rgba(accent, 0.22));
  // shin guards
  for (const s of [-1, 1]) {
    const g = ctx.createLinearGradient(s * 14, -66, s * 34, -14); g.addColorStop(0, shade(callCol, 0.95)); g.addColorStop(1, shade(callCol, 0.36));
    ctx.fillStyle = g; ctx.beginPath();
    ctx.moveTo(s * 12, -64); ctx.lineTo(s * 38, -62); ctx.lineTo(s * 36, -14); ctx.lineTo(s * 15, -16); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = rgba(callCol, 0.6); ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(s * 14, -58); ctx.lineTo(s * 36, -56); ctx.moveTo(s * 15, -44); ctx.lineTo(s * 36, -42); ctx.stroke();
    ctx.fillStyle = '#0a080c'; ctx.beginPath(); ctx.ellipse(s * 27, -7, 20, 9, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = rgba(callCol, 0.8); ctx.beginPath(); ctx.ellipse(s * 30, -11, 9, 4, 0.1 * s, 0, TAU); ctx.fill();
  }

  // ---------- sash ribbons behind torso waist
  for (let i = 0; i < 2; i++) {
    ctx.strokeStyle = i === 0 ? accent : shade(accent, 0.75);
    ctx.lineWidth = 7 - i * 2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-20, -104);
    ctx.bezierCurveTo(-42, -104 + Math.sin(t * 1.7 + i) * 6, -58 + sway * 0.4, -84, -84 - i * 8 + sway2, -70 + Math.sin(t * 1.9 + i * 2) * 8);
    ctx.stroke();
  }

  // ---------- torso
  const tg = ctx.createLinearGradient(-34, -170, 36, -92);
  tg.addColorStop(0, shade(callCol, 0.95)); tg.addColorStop(0.55, shade(cloth, 1.15)); tg.addColorStop(1, shade(cloth, 0.65));
  ctx.fillStyle = tg;
  ctx.beginPath();
  ctx.moveTo(-35, -170); ctx.quadraticCurveTo(0, -180, 35, -170);
  ctx.lineTo(29, -132); ctx.lineTo(25, -96); ctx.lineTo(-25, -96); ctx.lineTo(-29, -132); ctx.closePath(); ctx.fill();
  // chest plate
  const cpg = ctx.createLinearGradient(-28, -166, 28, -120);
  cpg.addColorStop(0, shade(callCol, 0.72)); cpg.addColorStop(0.5, shade(callCol, 0.46)); cpg.addColorStop(1, shade(callCol, 0.3));
  ctx.fillStyle = cpg;
  ctx.beginPath(); ctx.moveTo(-28, -164); ctx.lineTo(28, -164); ctx.lineTo(24, -130); ctx.lineTo(0, -114); ctx.lineTo(-24, -130); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = shade(callCol, 1.15); ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(-27, -163); ctx.lineTo(27, -163); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-23, -130); ctx.lineTo(0, -115); ctx.lineTo(23, -130); ctx.stroke();
  // harness straps
  ctx.strokeStyle = 'rgba(15, 11, 12, 0.75)'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(-25, -161); ctx.lineTo(16, -111); ctx.stroke();
  ctx.strokeStyle = rgba(accent, 0.5); ctx.lineWidth = 1.3;
  ctx.beginPath(); ctx.moveTo(-22, -159); ctx.lineTo(18, -111); ctx.stroke();
  // emblem ring
  ctx.save(); ctx.translate(0, -142);
  ctx.fillStyle = 'rgba(8, 7, 9, 0.72)'; ctx.beginPath(); ctx.arc(0, 0, 15, 0, TAU); ctx.fill();
  ctx.strokeStyle = accent; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 15, 0, TAU); ctx.stroke();
  ctx.strokeStyle = rgba(accent, 0.35); ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(0, 0, 11.5, 0, TAU); ctx.stroke();
  ctx.fillStyle = accent; ctx.font = '700 17px "Noto Serif JP", serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(call.glyph, 0, 1);
  ctx.restore();

  // waist sash
  ctx.fillStyle = shade(accent, 0.8); ctx.fillRect(-27, -107, 54, 12);
  ctx.fillStyle = 'rgba(9, 7, 9, 0.55)'; ctx.fillRect(-27, -102, 54, 3);
  ctx.fillStyle = shade(accent, 1.25); ctx.beginPath(); ctx.ellipse(0, -101, 9, 7, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(10, 8, 10, 0.65)'; ctx.beginPath(); ctx.arc(0, -101, 3.5, 0, TAU); ctx.fill();

  // hip tassets / skirt plates
  for (const s of [-1, 1]) {
    ctx.fillStyle = shade(cloth, 1.05);
    ctx.beginPath(); ctx.moveTo(s * 14, -96); ctx.lineTo(s * 36, -94); ctx.lineTo(s * 41, -64); ctx.lineTo(s * 20, -60); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = rgba(callCol, 0.75); ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(s * 19, -82); ctx.lineTo(s * 37, -80); ctx.stroke();
    ctx.fillStyle = shade(callCol, 0.85); ctx.beginPath(); ctx.arc(s * 20, -95, 3, 0, TAU); ctx.fill();
  }

  // ---------- shoulder plates
  for (const s of [-1, 1]) {
    ctx.save(); ctx.translate(s * 38, -164); ctx.rotate(s * 0.1);
    const sg = ctx.createLinearGradient(0, -16, 0, 30);
    sg.addColorStop(0, shade(callCol, 1.12)); sg.addColorStop(0.5, shade(callCol, 0.6)); sg.addColorStop(1, shade(callCol, 0.3));
    ctx.fillStyle = sg;
    ctx.beginPath(); ctx.moveTo(-17, -12); ctx.quadraticCurveTo(0, -22, 19, -10); ctx.lineTo(23, 20); ctx.lineTo(11, 31); ctx.lineTo(-11, 25); ctx.lineTo(-19, 6); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = rgba(accent, 0.65); ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(-17, -10); ctx.quadraticCurveTo(0, -19, 18, -9); ctx.stroke();
    ctx.strokeStyle = 'rgba(190, 174, 150, 0.28)'; ctx.lineWidth = 1.1;
    for (let k = 0; k < 2; k++) { ctx.beginPath(); ctx.moveTo(-12, 2 + k * 9); ctx.quadraticCurveTo(2, -2 + k * 9, 18, 4 + k * 9); ctx.stroke(); }
    ctx.fillStyle = rgba(accent, 0.9); ctx.beginPath(); ctx.arc(s * -2, 20, 3, 0, TAU); ctx.fill();
    ctx.restore();
  }
  // small shoulder flowers / wisps for plague & void
  if (style === 'plague') {
    for (const [fx, fy, fr] of [[42, -174, 7], [52, -160, 5], [-46, -170, 5]]) {
      ctx.fillStyle = '#9fbf4a'; ctx.beginPath(); ctx.arc(fx, fy, fr, 0, TAU); ctx.fill();
      ctx.fillStyle = '#e4f07a'; ctx.beginPath(); ctx.arc(fx - 2, fy - 2, fr * 0.45, 0, TAU); ctx.fill();
    }
  }

  // ---------- arms
  const skin = vis.skin, glove = '#17131a';
  const armRim = rgba(accent, 0.35);
  if (wtype === 'fists') {
    // fighting guard
    limb(ctx, [[-40, -158], [-62, -138], [-44, -148]], 19, shade(cloth, 1.05), armRim);
    limb(ctx, [[40, -158], [64, -138], [48, -150]], 19, shade(cloth, 1.05), armRim);
    for (const [hx, hy] of [[-43, -150], [47, -152]]) {
      ctx.fillStyle = '#d9c5a4'; ctx.beginPath(); ctx.arc(hx, hy, 12, 0, TAU); ctx.fill();
      ctx.strokeStyle = accent; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(hx, hy, 12, 0.3, 2.1); ctx.stroke();
      ctx.save(); ctx.shadowColor = accent; ctx.shadowBlur = 16; ctx.fillStyle = rgba(accent, 0.5); ctx.beginPath(); ctx.arc(hx, hy, 15, 0, TAU); ctx.fill(); ctx.restore();
    }
  } else {
    // left arm (weapon hand for katana/daggers/chain) and right arm
    const leftHand = wtype === 'katana' || wtype === 'daggers' || wtype === 'chain' ? [-58, -102] : [-52, -112];
    const rightHand = wtype === 'staff' || wtype === 'scythe' ? [46, -112] : [46, -104];
    limb(ctx, [[-40, -158], [-60, -134], leftHand], 18, shade(cloth, 1.08), armRim);
    limb(ctx, [[40, -158], [58, -136], rightHand], 18, shade(cloth, 1.08), armRim);
    // bracers
    for (const [ex, ey, hx, hy] of [[-60, -134, leftHand[0], leftHand[1]], [58, -136, rightHand[0], rightHand[1]]]) {
      ctx.strokeStyle = shade(callCol, 0.72); ctx.lineWidth = 15; ctx.lineCap = 'butt';
      ctx.beginPath(); ctx.moveTo(lerp(ex, hx, 0.45), lerp(ey, hy, 0.45)); ctx.lineTo(hx, hy); ctx.stroke();
      ctx.strokeStyle = rgba(accent, 0.55); ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(lerp(ex, hx, 0.45) + 6, lerp(ey, hy, 0.45)); ctx.lineTo(hx + 6, hy); ctx.stroke();
    }
    // hands
    for (const [hx, hy] of [leftHand, rightHand]) {
      ctx.fillStyle = glove; ctx.beginPath(); ctx.arc(hx, hy, 8.5, 0, TAU); ctx.fill();
      ctx.strokeStyle = rgba(accent, 0.35); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(hx, hy, 8.5, Math.PI * 0.9, Math.PI * 1.7); ctx.stroke();
    }
  }

  // ---------- head
  ctx.save(); ctx.translate(0, breathBob * 0.25);
  drawHead(ctx, t, build);
  ctx.restore();

  // ---------- front weapons
  const glint = 0.5 + 0.5 * Math.sin(t * 2.3);
  if (wtype === 'katana' || wtype === 'staff' || wtype === 'daggers') {
    // (staff front ornaments drawn later for glow)
  }
  if (wtype === 'katana') {
    const hx = -58, hy = -102, dx = -0.5, dy = -0.866;
    const tx = hx + dx * 142, ty = hy + dy * 142;
    // handle
    ctx.strokeStyle = '#1b1014'; ctx.lineWidth = 8; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(hx - dx * 24, hy - dy * 24); ctx.lineTo(hx + dx * 8, hy + dy * 8); ctx.stroke();
    ctx.strokeStyle = '#c9a15f'; ctx.lineWidth = 1.6;
    for (let k = 0; k < 4; k++) { const t0 = 0.15 + k * 0.2; ctx.beginPath(); ctx.moveTo(hx - dx * 24 + dx * 32 * t0 - dy * 4, hy - dy * 24 + dy * 32 * t0 + dx * 4); ctx.lineTo(hx - dx * 24 + dx * 32 * t0 + dy * 4, hy - dy * 24 + dy * 32 * t0 - dx * 4); ctx.stroke(); }
    // guard
    ctx.save(); ctx.translate(hx + dx * 12, hy + dy * 12); ctx.rotate(Math.atan2(dy, dx));
    ctx.fillStyle = '#c7a05c'; ctx.beginPath(); ctx.ellipse(0, 0, 4.5, 14, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#5d4327'; ctx.beginPath(); ctx.ellipse(0, 0, 2, 7, 0, 0, TAU); ctx.fill();
    ctx.restore();
    blade(ctx, hx + dx * 16, hy + dy * 16, tx, ty, 7.5, -5, '#9a929a', '#e9e3df', '#fff4e4', accent, 0.9);
    // glint
    const gt = (t * 0.55) % 1; const gx = lerp(hx + dx * 20, tx, gt), gy = lerp(hy + dy * 20, ty, gt);
    ctx.save(); ctx.globalAlpha = 0.85 * Math.sin(gt * Math.PI); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(gx, gy, 2.2, 0, TAU); ctx.fill(); ctx.restore();
    // tassel
    ctx.strokeStyle = accent; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(hx - dx * 24, hy - dy * 24); ctx.quadraticCurveTo(hx - 34, hy - 66 + sway, hx - 46 + sway, hy - 42 + sway2); ctx.stroke();
  } else if (wtype === 'staff') {
    const tx = 53, topY = -268 + Math.sin(t * 1.5) * 2;
    // shaft (front half)
    ctx.strokeStyle = '#1c1820'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(56, 2); ctx.lineTo(tx, topY + 24); ctx.stroke();
    ctx.strokeStyle = 'rgba(205, 220, 235, 0.35)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(58.5, -8); ctx.lineTo(tx + 2.5, topY + 28); ctx.stroke();
    for (const yy of [-88, -36, 34]) { ctx.fillStyle = callCol; ctx.fillRect(50, yy, 12, 5); }
    // lantern head
    ctx.save(); ctx.translate(tx, topY + 14);
    ctx.shadowColor = accent; ctx.shadowBlur = 26;
    // outer crescent ring
    ctx.strokeStyle = '#d9b36a'; ctx.lineWidth = 4.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, 0, 24, 0.55, TAU - 0.55); ctx.stroke();
    ctx.strokeStyle = '#f3d391'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(0, 0, 18, 0.9, TAU - 0.9); ctx.stroke();
    // orb
    const og = ctx.createRadialGradient(-5, -6, 2, 0, 0, 15);
    og.addColorStop(0, '#ffffff'); og.addColorStop(0.35, accent); og.addColorStop(1, shade(accent, 0.35));
    ctx.fillStyle = og; ctx.beginPath(); ctx.arc(0, 0, 13.5, 0, TAU); ctx.fill();
    ctx.restore();
    // motes
    for (let i = 0; i < 3; i++) { const a = t * 0.9 + i * 2.1; ctx.fillStyle = rgba(accent, 0.65); ctx.beginPath(); ctx.arc(tx + Math.cos(a) * 32, topY + 14 + Math.sin(a * 1.3) * 16, 2.2, 0, TAU); ctx.fill(); }
    // hand over shaft
    ctx.fillStyle = glove; ctx.beginPath(); ctx.arc(46, -112, 9, 0, TAU); ctx.fill();
  } else if (wtype === 'scythe') {
    const tx = 76, ty = -252;
    // pole
    ctx.strokeStyle = '#151218'; ctx.lineWidth = 7.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-10, 10); ctx.lineTo(tx, ty); ctx.stroke();
    ctx.strokeStyle = 'rgba(170, 150, 200, 0.35)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-5, 5); ctx.lineTo(tx + 2, ty + 2); ctx.stroke();
    for (const tt of [0.28, 0.52, 0.76]) { const px = lerp(-10, tx, tt), py = lerp(10, ty, tt); const g = ctx.createLinearGradient(px - 8, py, px + 8, py); g.addColorStop(0, '#5b5068'); g.addColorStop(1, '#d9cfb8'); ctx.fillStyle = g; ctx.fillRect(px - 8, py - 6, 16, 6); }
    // crescent blade
    ctx.save(); ctx.shadowColor = accent; ctx.shadowBlur = 20;
    const bg = ctx.createLinearGradient(70, -258, 180, -200); bg.addColorStop(0, '#8a8494'); bg.addColorStop(0.5, '#ece6e2'); bg.addColorStop(1, '#b6a8c0');
    ctx.fillStyle = bg;
    ctx.beginPath(); ctx.moveTo(68, -258);
    ctx.quadraticCurveTo(140, -292, 186, -252); ctx.quadraticCurveTo(158, -260, 138, -234); ctx.quadraticCurveTo(118, -196, 84, -196); ctx.quadraticCurveTo(110, -216, 112, -242); ctx.quadraticCurveTo(96, -252, 68, -258); ctx.closePath(); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = rgba(accent, 0.9); ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(72, -259); ctx.quadraticCurveTo(140, -288, 182, -252); ctx.stroke();
    ctx.restore();
    // rune on blade
    ctx.fillStyle = 'rgba(20, 14, 26, 0.5)'; ctx.beginPath(); ctx.arc(120, -244, 4, 0, TAU); ctx.fill();
    ctx.fillStyle = glove; ctx.beginPath(); ctx.arc(46, -112, 9.5, 0, TAU); ctx.fill();
  } else if (wtype === 'chain') {
    const pts = [];
    for (let i = 0; i <= 14; i++) {
      const tt = i / 14;
      const px = 46 + tt * 52 + Math.sin(tt * Math.PI) * 10;
      const py = -106 + tt * 96 - Math.pow(tt, 2.2) * 100 + Math.sin(t * 1.6 + tt * 4) * 3;
      pts.push([px, py]);
    }
    // chain arc droops then rises into sickle
    ctx.lineCap = 'round';
    for (let i = 0; i < pts.length; i++) {
      const [px, py] = pts[i];
      ctx.strokeStyle = i % 2 ? '#cbb68d' : '#3b323a'; ctx.lineWidth = i % 2 ? 2.2 : 6;
      ctx.beginPath(); ctx.ellipse(px, py, 6, 3.1, 0.7 + i * 0.3, 0, TAU); ctx.stroke();
    }
    const [ex, ey] = pts[pts.length - 1];
    blade(ctx, ex, ey, ex - 30, ey - 62, 6, 10, '#a29a9a', '#f0e8de', '#fff4e0', accent, 0.8);
    ctx.fillStyle = glove; ctx.beginPath(); ctx.arc(46, -104, 9.5, 0, TAU); ctx.fill();
  } else if (wtype === 'daggers') {
    blade(ctx, -60, -100, -108, -38, 5.2, -5, '#99909a', '#f0e9e2', '#fff4e6', accent, 0.9);
    blade(ctx, 48, -106, 94, -44, 5.2, 5, '#99909a', '#f0e9e2', '#fff4e6', accent, 0.9);
    for (const [hx, hy, sgn] of [[-58, -102, -1], [46, -106, 1]]) {
      ctx.strokeStyle = '#22161c'; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(hx - sgn * 10, hy + 14); ctx.lineTo(hx, hy); ctx.stroke();
      ctx.fillStyle = '#c7a05c'; ctx.beginPath(); ctx.arc(hx + sgn * 5, hy - 5, 3.4, 0, TAU); ctx.fill();
    }
  }

  // ---------- floating breath motes around figure
  for (let i = 0; i < 5; i++) {
    const p = t * (0.35 + i * 0.05) + i * 1.7;
    const px = Math.sin(p * 1.3 + i) * (58 + i * 8), py = -70 - i * 28 + Math.sin(p * 1.9) * 14;
    ctx.save(); ctx.globalAlpha = 0.28 + 0.3 * Math.sin(p * 2) ** 2;
    ctx.fillStyle = accent; ctx.beginPath(); ctx.ellipse(px, py, 4.5, 2, p, 0, TAU); ctx.fill(); ctx.restore();
  }

  ctx.restore();
}

export function drawVesselPreview(canvas, t, build) {
  const { ctx, w, h } = prepCanvas(canvas);
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#0a090c'); bg.addColorStop(1, '#151016');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);

  const s = Math.max(w / 480, h / 330);
  ctx.save(); ctx.translate((w - 480 * s) / 2, (h - 330 * s) / 2 + (330 * s - h) * -0.05); ctx.scale(s, s);

  const br = build.breath, call = build.calling, lin = build.lineage;
  const accent = br.color;
  // halo
  const g = ctx.createRadialGradient(240, 158, 10, 240, 158, 232);
  g.addColorStop(0, rgba(accent, 0.28)); g.addColorStop(0.48, rgba(call.color, 0.1)); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 480, 330);

  // ghost kanji behind
  ctx.save(); ctx.font = '900 196px "Noto Serif JP", serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = rgba(accent, 0.055); ctx.fillText(br.glyph, 240, 160);
  ctx.strokeStyle = rgba(accent, 0.1); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(240, 160, 124, 0, TAU); ctx.stroke();
  ctx.restore();

  // rotating rune rings
  ctx.save(); ctx.translate(240, 164); ctx.rotate(t * 0.08);
  ctx.strokeStyle = rgba(accent, 0.34); ctx.lineWidth = 1.2; ctx.setLineDash([3, 9]); ctx.beginPath(); ctx.arc(0, 0, 134, 0, TAU); ctx.stroke();
  ctx.setLineDash([]); ctx.strokeStyle = rgba(accent, 0.18); ctx.lineWidth = 1;
  for (let i = 0; i < 6; i++) { const a = i * TAU / 6; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 136, Math.sin(a) * 136); ctx.lineTo(Math.cos(a) * 146, Math.sin(a) * 146); ctx.stroke(); }
  ctx.rotate(-t * 0.17 * 2);
  ctx.strokeStyle = rgba(call.color, 0.2); ctx.setLineDash([20, 14]); ctx.beginPath(); ctx.arc(0, 0, 158, 0, TAU); ctx.stroke();
  ctx.restore();

  // stage floor glow
  ctx.save(); ctx.translate(240, 318); ctx.scale(1, 0.22);
  const fl = ctx.createRadialGradient(0, 0, 4, 0, 0, 150); fl.addColorStop(0, rgba(accent, 0.3)); fl.addColorStop(0.55, rgba(call.color, 0.08)); fl.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = fl; ctx.beginPath(); ctx.arc(0, 0, 150, 0, TAU); ctx.fill(); ctx.restore();

  // drifting particles (behind)
  for (const p of PV_PARTS) {
    const yy = p.y - ((t * (12 + p.s * 8)) % 330);
    const xx = p.a; // unused
    const px = 240 + Math.cos(p.a + t * 0.25) * p.r, py = ((p.y + t * 14 + Math.sin(p.sp + t) * 12) % 310) + 10;
    ctx.fillStyle = rgba(accent, 0.14 + 0.3 * (0.5 + 0.5 * Math.sin(t * p.sp + p.p)));
    ctx.beginPath(); ctx.arc(px, py, p.s, 0, TAU); ctx.fill();
  }

  // the figure
  drawVesselFigure(ctx, 240, 318, t, build, 0.98);

  // foreground vignette inside preview
  const vg = ctx.createRadialGradient(240, 160, 110, 240, 165, 300);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(0.8, 'rgba(0,0,0,0.28)'); vg.addColorStop(1, 'rgba(0,0,0,0.72)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, 480, 330);
  ctx.restore();
}
