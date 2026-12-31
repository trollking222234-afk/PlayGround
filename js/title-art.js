// ============================================================
// Procedural title scene — a living ukiyo-e of the Black-Iron Otherworld.
// ============================================================
import { mulberry32, clamp, lerp, TAU, fbm, smoothstep } from './utils.js';

export function prepCanvas(canvas, forceW, forceH) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = Math.max(1, forceW || canvas.clientWidth || canvas.parentElement?.clientWidth || 1);
  const h = Math.max(1, forceH || canvas.clientHeight || canvas.parentElement?.clientHeight || 1);
  const tw = Math.round(w * dpr), th = Math.round(h * dpr);
  if (canvas.width !== tw || canvas.height !== th) { canvas.width = tw; canvas.height = th; }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, w, h, dpr };
}

// ------------------------------------------------------------
// Scatter tables
// ------------------------------------------------------------
const TR = mulberry32(0x71a3f00d);
const T_STARS = Array.from({ length: 150 }, () => ({ x: TR() * 1700 - 100, y: 12 + TR() * 520, r: 0.5 + TR() * 1.5, p: TR() * TAU, s: 0.5 + TR() * 1.6 }));
const T_EMBERS = Array.from({ length: 95 }, () => ({ x: 560 + TR() * 1050, y: TR() * 960, s: 0.7 + TR() * 2.0, sp: 10 + TR() * 28, p: TR() * TAU, drift: 10 + TR() * 28, a: 0.25 + TR() * 0.65 }));
const T_PETALS = Array.from({ length: 38 }, () => ({ x: TR() * 1550, y: TR() * 900, s: 3 + TR() * 4, sp: 18 + TR() * 26, p: TR() * TAU, sway: 18 + TR() * 36, rot: TR() * TAU }));
const T_GRASS = Array.from({ length: 200 }, () => ({ x: TR() * 1540 - 50, y: 690 + TR() * 220, len: 8 + TR() * 20, p: TR() * TAU, lean: (TR() - 0.5) * 0.9 }));

const T_LILIES = (() => {
  const arr = [];
  for (let i = 0; i < 92; i++) {
    const x = 610 + TR() * 880;
    const y = 710 + TR() * 210;
    const depth = clamp((y - 700) / 200, 0, 1);
    arr.push({ x, y, size: 4 + depth * 8 + TR() * 2.6, p: TR() * TAU, lean: (TR() - 0.5) * 18, depth });
  }
  arr.sort((a, b) => a.y - b.y);
  return arr;
})();

const T_BLOSSOM_CLUSTERS = (() => {
  const arr = [];
  const seeds = [[1385, 78], [1348, 118], [1312, 102], [1290, 150], [1252, 138], [1220, 176], [1452, 34], [1408, 136], [1376, 162], [1328, 72], [1270, 96], [1186, 202], [1432, 100], [1352, 38], [1296, 50]];
  for (const [x, y] of seeds) {
    const n = 3 + Math.floor(TR() * 4);
    for (let i = 0; i < n; i++) {
      arr.push({ x: x + (TR() - 0.5) * 46, y: y + (TR() - 0.5) * 38, r: 3.4 + TR() * 3.4, p: TR() * TAU, tint: TR() });
    }
  }
  return arr;
})();

// ------------------------------------------------------------
// Small helpers
// ------------------------------------------------------------
function glow(ctx, x, y, r, inner, outer = 'rgba(0,0,0,0)') {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, inner); g.addColorStop(1, outer);
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
}

function ridge(ctx, baseY, amp, seed, step, bottom = 940) {
  ctx.beginPath();
  ctx.moveTo(-60, bottom); ctx.lineTo(-60, baseY);
  for (let x = -60; x <= 1520; x += step) {
    const n = fbm(x * 0.0021 + seed * 0.31, seed * 1.17, seed, 4);
    const sp = Math.pow(Math.abs(fbm(x * 0.009 + 3.3, seed * 0.77, seed + 9, 2) - 0.5) * 2, 1.4);
    const y = baseY - (Math.pow(n, 1.55) * 1.2 + sp * 0.38) * amp;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(1520, bottom); ctx.closePath();
}

function drawPagoda(ctx, x, baseY, height, tiers, color = '#0b070c') {
  ctx.save(); ctx.translate(x, baseY);
  const totalW = height * 0.5;
  // spire
  ctx.fillStyle = color;
  ctx.fillRect(-1.5, -height - 34, 3, 40);
  ctx.beginPath(); ctx.arc(0, -height - 36, 5, 0, TAU); ctx.fill();
  for (let i = 0; i < tiers; i++) {
    const t = i / Math.max(1, tiers - 1);
    const w = lerp(totalW, totalW * 0.36, t);
    const y = -t * height;
    const th = height / tiers * 0.62;
    ctx.fillStyle = color;
    // body
    ctx.fillRect(-w * 0.36, y - th, w * 0.72, th + 1);
    // curved roof
    ctx.beginPath();
    ctx.moveTo(-w * 0.64, y - th - 2);
    ctx.quadraticCurveTo(-w * 0.42, y - th + 7, -w * 0.3, y - th - 9);
    ctx.lineTo(w * 0.3, y - th - 9);
    ctx.quadraticCurveTo(w * 0.42, y - th + 7, w * 0.64, y - th - 2);
    ctx.quadraticCurveTo(w * 0.44, y - th - 6, w * 0.4, y - th - 15);
    ctx.lineTo(-w * 0.4, y - th - 15);
    ctx.quadraticCurveTo(-w * 0.44, y - th - 6, -w * 0.64, y - th - 2);
    ctx.closePath(); ctx.fill();
    // lit windows
    const nWin = i === 0 ? 3 : 2;
    for (let k = 0; k < nWin; k++) {
      const wx = lerp(-w * 0.26, w * 0.26, (k + 0.5) / nWin);
      ctx.fillStyle = `rgba(255, ${120 + k * 18}, 58, ${0.55 + 0.25 * Math.sin(i + k)})`;
      ctx.fillRect(wx - 1.6, y - th * 0.67, 3.2, 5.2);
    }
  }
  ctx.restore();
}

function drawTorii(ctx, x, baseY, w, h, t) {
  ctx.save(); ctx.translate(x, baseY);
  const dark = '#09060a';
  const rim = 'rgba(224, 92, 66, 0.72)';
  const pillarW = w * 0.085;
  // glow gap behind gate
  glow(ctx, 0, -h * 0.45, w * 0.78, 'rgba(210, 70, 45, 0.2)');
  // pillars, slightly leaning inward
  for (const s of [-1, 1]) {
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.moveTo(s * w * 0.34 - pillarW * 0.55, 0);
    ctx.lineTo(s * w * 0.34 + pillarW * 0.55, 0);
    ctx.lineTo(s * w * 0.29 + pillarW * 0.46, -h * 0.88);
    ctx.lineTo(s * w * 0.29 - pillarW * 0.46, -h * 0.88);
    ctx.closePath(); ctx.fill();
    // rim light (inner edge towards moon)
    ctx.strokeStyle = rim; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(s * w * 0.34 - s * pillarW * 0.45, -2); ctx.lineTo(s * w * 0.29 - s * pillarW * 0.4, -h * 0.88); ctx.stroke();
    // base stone
    ctx.fillStyle = '#0b080c'; ctx.fillRect(s * w * 0.34 - pillarW * 0.9, -7, pillarW * 1.8, 10);
  }
  // lower beam (nuki)
  ctx.fillStyle = dark;
  ctx.beginPath(); ctx.moveTo(-w * 0.46, -h * 0.68); ctx.lineTo(w * 0.46, -h * 0.68); ctx.lineTo(w * 0.45, -h * 0.76); ctx.lineTo(-w * 0.45, -h * 0.76); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(200, 82, 58, 0.45)'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(-w * 0.44, -h * 0.755); ctx.lineTo(w * 0.44, -h * 0.755); ctx.stroke();
  // upper curved lintel (kasagi), broken on the left
  ctx.fillStyle = dark;
  ctx.beginPath();
  ctx.moveTo(-w * 0.58, -h * 0.9);
  ctx.quadraticCurveTo(0, -h * 1.02, w * 0.6, -h * 0.93);
  ctx.lineTo(w * 0.64, -h * 1.0);
  ctx.quadraticCurveTo(0, -h * 1.13, -w * 0.34, -h * 1.05);
  ctx.lineTo(-w * 0.4, -h * 0.97);
  ctx.quadraticCurveTo(-w * 0.5, -h * 0.97, -w * 0.58, -h * 0.9);
  ctx.closePath(); ctx.fill();
  // roof rim light
  ctx.strokeStyle = rim; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(-w * 0.3, -h * 1.05); ctx.quadraticCurveTo(w * 0.2, -h * 1.1, w * 0.62, -h * 0.985); ctx.stroke();
  // shimenawa rope + paper streamers
  ctx.strokeStyle = '#1e1318'; ctx.lineWidth = 3.2;
  ctx.beginPath(); ctx.moveTo(-w * 0.3, -h * 0.66); ctx.quadraticCurveTo(0, -h * 0.6 + Math.sin(t * 1.3) * 2, w * 0.3, -h * 0.66); ctx.stroke();
  for (let i = -2; i <= 2; i++) {
    const px = i * w * 0.1, py = -h * 0.63 + (1 - Math.abs(i) / 4) * 10;
    ctx.save(); ctx.translate(px, py); ctx.rotate(Math.sin(t * 1.6 + i) * 0.12);
    ctx.fillStyle = '#d8cfc0'; ctx.fillRect(-3.2, 0, 2.4, 15); ctx.fillRect(0.8, 0, 2.4, 15);
    ctx.restore();
  }
  // hanging lantern
  ctx.strokeStyle = '#0b070b'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(w * 0.13, -h * 0.61); ctx.lineTo(w * 0.13, -h * 0.52); ctx.stroke();
  const flick = 0.78 + Math.sin(t * 7.3) * 0.1 + Math.sin(t * 3.1) * 0.08;
  glow(ctx, w * 0.13, -h * 0.48, 42, `rgba(255, 128, 70, ${0.36 * flick})`);
  ctx.fillStyle = '#2a0f0e'; ctx.fillRect(w * 0.13 - 6, -h * 0.52, 12, 17);
  ctx.fillStyle = `rgba(255, 164, 92, ${0.85 * flick})`; ctx.fillRect(w * 0.13 - 3.5, -h * 0.505, 7, 11);
  ctx.restore();
}

function drawLily(ctx, x, y, size, phase, lean, t) {
  const sway = Math.sin(t * 1.15 + phase) * size * 0.45 + lean * 0.25;
  const topX = x + sway, topY = y - size * 2.55;
  ctx.save();
  ctx.strokeStyle = '#18130e'; ctx.lineWidth = Math.max(1.1, size * 0.17); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + lean * 0.3, y - size * 1.3, topX, topY); ctx.stroke();
  // petals
  const red = ['#c22b2b', '#e04336', '#a81f26', '#f06346'];
  for (let i = 0; i < 8; i++) {
    const a = -Math.PI / 2 + (i - 3.5) * 0.36 + Math.sin(t * 0.9 + phase) * 0.04;
    const len = size * (1.5 + 0.35 * Math.sin(i * 2.2 + phase));
    const ex = topX - Math.cos(a) * len, ey = topY - Math.sin(a) * len * 1.15;
    const mx = topX - Math.cos(a) * len * 0.55 - Math.sin(a) * size * 0.55;
    const my = topY - Math.sin(a) * len * 0.55 + Math.cos(a) * size * 0.3;
    ctx.strokeStyle = red[i % 4]; ctx.lineWidth = Math.max(1, size * 0.24);
    ctx.beginPath(); ctx.moveTo(topX, topY);
    ctx.quadraticCurveTo(mx, my, ex + Math.sin(a) * size * 0.6, ey - size * 0.35);
    ctx.stroke();
  }
  // stamens
  ctx.lineWidth = Math.max(0.7, size * 0.08);
  for (let i = 0; i < 6; i++) {
    const a = -Math.PI / 2 - 0.85 + i * 0.34 + Math.sin(t * 1.3 + i + phase) * 0.07;
    const len = size * 1.95;
    ctx.strokeStyle = '#ff8060';
    ctx.beginPath(); ctx.moveTo(topX, topY);
    ctx.quadraticCurveTo(topX + Math.cos(a) * len * 0.5, topY + Math.sin(a) * len * 0.75, topX + Math.cos(a) * len, topY + Math.sin(a) * len * 0.62);
    ctx.stroke();
    ctx.fillStyle = '#ffd0a6'; ctx.beginPath(); ctx.arc(topX + Math.cos(a) * len, topY + Math.sin(a) * len * 0.62, Math.max(0.7, size * 0.11), 0, TAU); ctx.fill();
  }
  ctx.restore();
}

function drawBlossom(ctx, x, y, r, phase, tint, t) {
  ctx.save(); ctx.translate(x + Math.sin(t * 0.5 + phase) * 1.2, y + Math.cos(t * 0.6 + phase) * 1.0); ctx.rotate(phase + Math.sin(t * 0.4 + phase) * 0.08);
  const cols = [['#f7c6d0', '#ffe3e8'], ['#efa6b8', '#ffd5de'], ['#ffd9df', '#fff2f4']][Math.floor(tint * 3) % 3];
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * TAU - Math.PI / 2;
    ctx.fillStyle = i % 2 ? cols[0] : cols[1];
    ctx.beginPath();
    ctx.ellipse(Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.8, r * 0.72, r * 0.48, a, 0, TAU);
    ctx.fill();
  }
  ctx.fillStyle = '#a63a54'; ctx.beginPath(); ctx.arc(0, 0, r * 0.24, 0, TAU); ctx.fill();
  ctx.fillStyle = '#ffd87a'; ctx.beginPath(); ctx.arc(0, 0, r * 0.11, 0, TAU); ctx.fill();
  ctx.restore();
}

function drawBranch(ctx, pts, widths) {
  ctx.strokeStyle = '#0c080b'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (let i = 0; i < pts.length - 1; i++) {
    ctx.lineWidth = widths[i];
    ctx.beginPath(); ctx.moveTo(pts[i][0], pts[i][1]);
    const mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2;
    ctx.quadraticCurveTo(mx + 10, my - 14, pts[i + 1][0], pts[i + 1][1]); ctx.stroke();
  }
}

function drawTitleSamurai(ctx, x, baseY, t) {
  const sway = Math.sin(t * 1.45) * 6, sway2 = Math.sin(t * 1.45 + 1.1) * 8;
  ctx.save(); ctx.translate(x, baseY);
  // ground shadow stretching to viewer
  const sh = ctx.createLinearGradient(0, 0, -150, 130);
  sh.addColorStop(0, 'rgba(0,0,0,0.58)'); sh.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = sh;
  ctx.beginPath(); ctx.moveTo(-42, -2); ctx.lineTo(46, -2); ctx.lineTo(-78, 132); ctx.lineTo(-190, 136); ctx.closePath(); ctx.fill();

  // ---- legs / hakama
  ctx.fillStyle = '#070609';
  ctx.beginPath();
  ctx.moveTo(-34, -86); ctx.lineTo(-46, -6); ctx.lineTo(-16, -2); ctx.lineTo(0, -58); ctx.lineTo(14, -2); ctx.lineTo(42, -6); ctx.lineTo(32, -86); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(212, 104, 78, 0.22)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(30, -84); ctx.lineTo(40, -10); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-4, -58); ctx.lineTo(2, -28); ctx.lineTo(-10, -5); ctx.stroke();
  // boots
  ctx.fillStyle = '#050407'; ctx.beginPath(); ctx.ellipse(-30, -3, 21, 7, -0.08, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.ellipse(29, -3, 21, 7, 0.08, 0, TAU); ctx.fill();

  // ---- cloak (tattered, wind to the left)
  const cg = ctx.createLinearGradient(-70, -160, 40, -30);
  cg.addColorStop(0, '#100c11'); cg.addColorStop(0.55, '#0a070b'); cg.addColorStop(1, '#1b0e12');
  ctx.fillStyle = cg;
  ctx.beginPath();
  ctx.moveTo(-27, -163);
  ctx.bezierCurveTo(-48, -146, -62 + sway * 0.4, -108, -82 + sway, -52);
  ctx.lineTo(-92 + sway2, -10);
  ctx.lineTo(-72 + sway, -30);
  ctx.lineTo(-64 + sway2, -4);
  ctx.lineTo(-45 + sway, -36);
  ctx.lineTo(-34 + sway2 * 0.5, -18);
  ctx.lineTo(-17 + sway * 0.4, -48);
  ctx.lineTo(-2, -24);
  ctx.lineTo(11, -52);
  ctx.lineTo(27, -32);
  ctx.lineTo(38, -64);
  ctx.lineTo(48, -106);
  ctx.bezierCurveTo(44, -138, 34, -154, 24, -164);
  ctx.closePath(); ctx.fill();
  // cloak folds
  ctx.strokeStyle = 'rgba(190, 92, 72, 0.17)'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(-20, -140); ctx.quadraticCurveTo(-42 + sway * 0.5, -96, -60 + sway, -46); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(6, -136); ctx.quadraticCurveTo(-10, -96, -18 + sway * 0.4, -52); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(28, -130); ctx.quadraticCurveTo(22, -96, 13, -62); ctx.stroke();
  // rim light on right cloak edge
  ctx.strokeStyle = 'rgba(240, 106, 76, 0.55)'; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.moveTo(24, -164); ctx.bezierCurveTo(35, -152, 45, -137, 48, -106); ctx.lineTo(38, -64); ctx.stroke();

  // ---- sash tails (red, flowing left)
  ctx.strokeStyle = '#a52722'; ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    const off = Math.sin(t * 1.9 + i * 1.3) * 9;
    ctx.lineWidth = 7 - i * 1.5;
    ctx.beginPath(); ctx.moveTo(-14, -105);
    ctx.bezierCurveTo(-48, -112 + off, -72, -82 - off, -116 - i * 8, -74 + off * 1.4);
    ctx.stroke();
    ctx.strokeStyle = i === 0 ? '#c9352b' : '#92201e';
  }

  // ---- shoulder armour (sode)
  for (const s of [-1, 1]) {
    ctx.save(); ctx.translate(s * 37, -156); ctx.rotate(s * 0.16);
    const g = ctx.createLinearGradient(0, -16, 0, 30);
    g.addColorStop(0, s > 0 ? '#2b1c1d' : '#191016'); g.addColorStop(1, '#0a070a');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(-15, -13); ctx.lineTo(17, -10); ctx.lineTo(21, 22); ctx.lineTo(8, 30); ctx.lineTo(-12, 22); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(236, 112, 82, 0.5)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(s * -2, -12); ctx.lineTo(17, -10); ctx.lineTo(21, 22); ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 140, 100, 0.18)'; ctx.lineWidth = 1;
    for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.moveTo(-12, -4 + k * 9); ctx.lineTo(18, 2 + k * 9); ctx.stroke(); }
    ctx.restore();
  }

  // ---- neck + head (back view) + topknot
  ctx.fillStyle = '#0b080b'; ctx.fillRect(-10, -180, 20, 22);
  ctx.fillStyle = '#09070a';
  ctx.beginPath(); ctx.ellipse(0, -193, 17, 19, 0, 0, TAU); ctx.fill();
  // hair details
  ctx.strokeStyle = 'rgba(255, 138, 100, 0.35)'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.arc(0, -193, 16, -0.9, 0.85); ctx.stroke();
  ctx.fillStyle = '#080609'; ctx.beginPath(); ctx.ellipse(0, -216, 12, 8, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#8f2420'; ctx.fillRect(-10, -211, 20, 3);
  // headband tails
  ctx.strokeStyle = '#b32f27'; ctx.lineWidth = 3.2; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-14, -198); ctx.quadraticCurveTo(-38, -192 + sway * 0.5, -62, -202 + sway); ctx.stroke();
  ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(-15, -196); ctx.quadraticCurveTo(-34, -184 - sway * 0.3, -52, -184 + sway2); ctx.stroke();

  // ---- scabbard at left hip
  ctx.save(); ctx.translate(-22, -94); ctx.rotate(-0.42);
  ctx.fillStyle = '#0a0709'; ctx.fillRect(-30, -4, 78, 9);
  ctx.fillStyle = '#5d3f2a'; ctx.fillRect(36, -4, 12, 9);
  ctx.fillStyle = '#c9a15f'; ctx.fillRect(-12, -5, 4, 11); ctx.fillRect(28, -5, 3, 11);
  ctx.restore();

  // ---- right arm holding drawn blade, catching moonlight
  ctx.strokeStyle = '#0c090c'; ctx.lineCap = 'round'; ctx.lineWidth = 16;
  ctx.beginPath(); ctx.moveTo(40, -148); ctx.lineTo(52, -118); ctx.lineTo(50, -88); ctx.stroke();
  // forearm guard rim
  ctx.strokeStyle = 'rgba(240, 116, 86, 0.5)'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(59, -116); ctx.lineTo(57, -92); ctx.stroke();
  // blade
  ctx.save(); ctx.translate(50, -88); ctx.rotate(0.52);
  const bg = ctx.createLinearGradient(0, -2, 128, -8);
  bg.addColorStop(0, '#5c5559'); bg.addColorStop(0.55, '#e2d9d2'); bg.addColorStop(1, '#beb0b4');
  ctx.fillStyle = bg;
  ctx.beginPath(); ctx.moveTo(8, -3.2); ctx.lineTo(118, -8.5); ctx.lineTo(134, -3.4); ctx.lineTo(116, 0.4); ctx.lineTo(8, 2.4); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255, 225, 205, 0.85)'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(12, -3); ctx.lineTo(117, -8.2); ctx.stroke();
  // glint sweep
  const gl = ((t * 0.35) % 1) * 118 + 8;
  ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.fillRect(gl, -7.8, 6, 7.5);
  // guard + grip
  ctx.fillStyle = '#b78d4e'; ctx.beginPath(); ctx.ellipse(7, 0, 3.4, 8.5, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#1a1112'; ctx.fillRect(-14, -3.2, 20, 6.4);
  ctx.restore();

  // ---- katana in the ground (left foreground marker)
  ctx.save(); ctx.translate(-92, 18); ctx.rotate(-0.28);
  ctx.fillStyle = '#0a080b'; ctx.fillRect(-2, -60, 4, 66);
  ctx.fillStyle = '#b9aa9f'; ctx.beginPath(); ctx.moveTo(-2.5, -60); ctx.lineTo(0, -118); ctx.lineTo(2.5, -60); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#b78d4e'; ctx.fillRect(-9, -62, 18, 4);
  ctx.restore();
  ctx.restore();
}

function drawCrow(ctx, x, y, s, flap) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.strokeStyle = 'rgba(8, 6, 10, 0.85)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
  const wy = Math.sin(flap) * 6;
  ctx.beginPath(); ctx.moveTo(-14, -wy); ctx.quadraticCurveTo(-6, -4, 0, 0); ctx.quadraticCurveTo(6, -4, 14, -wy); ctx.stroke();
  ctx.fillStyle = 'rgba(8, 6, 10, 0.85)'; ctx.beginPath(); ctx.ellipse(0, 1, 4, 2.4, 0, 0, TAU); ctx.fill();
  ctx.restore();
}

// ------------------------------------------------------------
// TITLE SCENE
// ------------------------------------------------------------
export function drawTitleScene(canvas, t, meta) {
  const { ctx, w, h } = prepCanvas(canvas);
  const s = Math.max(w / 1440, h / 900);
  const focal = w / h < 0.95 ? 945 : 720;
  const ox = w / 2 - focal * s, oy = (h - 900 * s) / 2;
  ctx.clearRect(0, 0, w, h);

  ctx.save(); ctx.translate(ox, oy); ctx.scale(s, s);

  // ---------- sky
  const sky = ctx.createLinearGradient(0, 0, 0, 900);
  sky.addColorStop(0, '#06060b'); sky.addColorStop(0.26, '#0c0a14'); sky.addColorStop(0.5, '#21101a');
  sky.addColorStop(0.63, '#4a1418'); sky.addColorStop(0.69, '#7b241d'); sky.addColorStop(0.74, '#1a0a0d'); sky.addColorStop(1, '#060507');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, 1440, 900);

  // stars
  for (const st of T_STARS) {
    const a = 0.2 + 0.65 * (0.5 + 0.5 * Math.sin(t * st.s + st.p)) * clamp(1 - st.y / 560, 0, 1);
    ctx.fillStyle = `rgba(244, 224, 205, ${a})`;
    ctx.beginPath(); ctx.arc(st.x, st.y, st.r, 0, TAU); ctx.fill();
  }

  // moon halo + moon
  const mx = 1088, my = 208 + Math.sin(t * 0.25) * 3;
  glow(ctx, mx, my, 560, 'rgba(206, 62, 42, 0.36)', 'rgba(80, 14, 18, 0)');
  glow(ctx, mx, my, 250, 'rgba(246, 150, 108, 0.26)');
  const mg = ctx.createRadialGradient(mx - 48, my - 58, 12, mx, my, 148);
  mg.addColorStop(0, '#fbe0c8'); mg.addColorStop(0.42, '#e9a385'); mg.addColorStop(0.78, '#c26453'); mg.addColorStop(1, '#9a3c38');
  ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(mx, my, 144, 0, TAU); ctx.fill();
  ctx.save(); ctx.beginPath(); ctx.arc(mx, my, 144, 0, TAU); ctx.clip();
  const craters = [[-52, -38, 26, -0.2], [38, -58, 18, 0.1], [62, 22, 30, 0.25], [-24, 46, 22, -0.15], [-76, 34, 14, 0.05], [10, -8, 12, 0.2], [-10, 92, 28, 0.1], [88, -32, 11, 0]];
  for (const [cx, cy, cr, ca] of craters) {
    ctx.fillStyle = 'rgba(118, 44, 48, 0.2)'; ctx.beginPath(); ctx.ellipse(mx + cx, my + cy, cr, cr * 0.86, ca, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(255, 218, 190, 0.16)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(mx + cx, my + cy, cr, Math.PI * 0.95, Math.PI * 1.85); ctx.stroke();
  }
  // dark cloud wisps over the lower moon
  ctx.fillStyle = 'rgba(30, 10, 16, 0.42)';
  ctx.beginPath(); ctx.ellipse(mx - 40, my + 92, 190, 28, -0.1, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.ellipse(mx + 70, my + 122, 160, 20, 0.08, 0, TAU); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(255, 212, 184, 0.32)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(mx, my, 148, 0, TAU); ctx.stroke();

  // slow cloud bands
  for (let layer = 0; layer < 3; layer++) {
    const yy = 160 + layer * 120, speed = 7 + layer * 5, width = 380 + layer * 120;
    for (let k = 0; k < 3; k++) {
      const cx = ((k * 620 + layer * 230 + t * speed) % 1900) - 230;
      const cg = ctx.createRadialGradient(cx, yy, 0, cx, yy, width);
      cg.addColorStop(0, `rgba(${26 + layer * 6}, ${10 + layer * 3}, ${22 + layer * 5}, ${0.34 - layer * 0.05})`);
      cg.addColorStop(1, 'rgba(12, 8, 18, 0)');
      ctx.save(); ctx.translate(cx, yy); ctx.scale(1, 0.22); ctx.translate(-cx, -yy);
      ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(cx, yy, width, 0, TAU); ctx.fill(); ctx.restore();
    }
  }

  // crows
  for (let i = 0; i < 5; i++) {
    const x = ((t * (26 + i * 5) + i * 340) % 1650) - 80;
    const y = 180 + i * 38 + Math.sin(t * 0.7 + i * 2) * 18;
    drawCrow(ctx, x, y, 0.7 + (i % 3) * 0.18, t * (7 + i) + i);
  }

  // ---------- far mountains
  ctx.fillStyle = '#1b0d17'; ridge(ctx, 588, 78, 41, 26); ctx.fill();
  const haze1 = ctx.createLinearGradient(0, 520, 0, 650);
  haze1.addColorStop(0, 'rgba(190, 70, 50, 0)'); haze1.addColorStop(0.75, 'rgba(190, 70, 50, 0.22)'); haze1.addColorStop(1, 'rgba(190, 70, 50, 0)');
  ctx.fillStyle = haze1; ctx.fillRect(0, 520, 1440, 140);

  // floating citadel + distant pagoda on the right
  ctx.save();
  glow(ctx, 1248, 560, 150, 'rgba(255, 112, 56, 0.2)');
  // rock spur
  ctx.fillStyle = '#0d080d'; ctx.beginPath(); ctx.moveTo(1150, 640); ctx.lineTo(1208, 560); ctx.lineTo(1296, 545); ctx.lineTo(1378, 620); ctx.lineTo(1420, 650); ctx.lineTo(1140, 650); ctx.closePath(); ctx.fill();
  drawPagoda(ctx, 1266, 580, 112, 4);
  // side towers
  ctx.fillStyle = '#0b070c'; ctx.fillRect(1208, 548, 13, 42); ctx.fillRect(1322, 560, 11, 34);
  ctx.fillStyle = '#0b070c'; ctx.beginPath(); ctx.moveTo(1198, 548); ctx.lineTo(1214, 536); ctx.lineTo(1232, 548); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(1313, 560); ctx.lineTo(1328, 550); ctx.lineTo(1343, 560); ctx.closePath(); ctx.fill();
  // floating broken islands above
  for (const [fx, fy, fs] of [[1160, 365, 1], [1352, 320, 0.7], [1240, 280, 0.45]]) {
    ctx.save(); ctx.translate(fx + Math.sin(t * 0.3 + fx) * 6, fy + Math.sin(t * 0.5 + fy) * 5); ctx.scale(fs, fs);
    ctx.fillStyle = '#0c080d'; ctx.beginPath(); ctx.moveTo(-34, 0); ctx.lineTo(40, -4); ctx.lineTo(50, 8); ctx.lineTo(22, 36); ctx.lineTo(6, 60); ctx.lineTo(-8, 32); ctx.lineTo(-38, 14); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#09060a'; ctx.fillRect(-12, -30, 22, 28); ctx.beginPath(); ctx.moveTo(-24, -29); ctx.lineTo(-1, -42); ctx.lineTo(23, -29); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255, 126, 66, 0.75)'; ctx.fillRect(-4, -20, 4, 6);
    ctx.restore();
  }
  ctx.restore();

  // ---------- mid ridge
  ctx.fillStyle = '#100a10'; ridge(ctx, 626, 66, 9, 22); ctx.fill();
  // low horizon fog
  const fog1 = ctx.createLinearGradient(0, 560, 0, 700);
  fog1.addColorStop(0, 'rgba(160, 62, 48, 0)'); fog1.addColorStop(0.55, 'rgba(160, 66, 52, 0.2)'); fog1.addColorStop(1, 'rgba(20, 8, 12, 0)');
  ctx.fillStyle = fog1; ctx.fillRect(600, 560, 840, 150);

  // ---------- torii on the ridge
  drawTorii(ctx, 884, 690, 138, 150, t);

  // ---------- main ground mass
  ctx.fillStyle = '#070609';
  ctx.beginPath(); ctx.moveTo(-40, 900); ctx.lineTo(-40, 716);
  for (let x = -40; x <= 1500; x += 36) {
    const n = fbm(x * 0.0019 + 4.2, 0.7, 57, 3);
    ctx.lineTo(x, 706 + (n - 0.5) * 70 - smoothstep(600, 1150, x) * 26);
  }
  ctx.lineTo(1500, 900); ctx.closePath(); ctx.fill();
  // ground warm sheen
  const gg = ctx.createLinearGradient(800, 680, 1120, 900);
  gg.addColorStop(0, 'rgba(112, 34, 26, 0)'); gg.addColorStop(0.5, 'rgba(112, 34, 26, 0.34)'); gg.addColorStop(1, 'rgba(18, 8, 10, 0)');
  ctx.fillStyle = gg; ctx.fillRect(540, 640, 900, 260);

  // winding path to the torii / ridge
  ctx.save();
  ctx.strokeStyle = 'rgba(128, 70, 52, 0.2)'; ctx.lineCap = 'round';
  ctx.lineWidth = 46; ctx.beginPath(); ctx.moveTo(1150, 920); ctx.bezierCurveTo(1080, 852, 992, 820, 960, 770); ctx.bezierCurveTo(930, 730, 900, 706, 884, 694); ctx.stroke();
  ctx.strokeStyle = 'rgba(190, 108, 78, 0.12)'; ctx.lineWidth = 10; ctx.stroke();
  ctx.restore();

  // grass field
  for (const g of T_GRASS) {
    const sw = Math.sin(t * 1.6 + g.p) * 3;
    ctx.strokeStyle = g.y > 800 ? 'rgba(52, 30, 22, 0.85)' : 'rgba(56, 36, 28, 0.6)';
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(g.x, g.y); ctx.quadraticCurveTo(g.x + g.lean * 4 + sw, g.y - g.len * 0.6, g.x + g.lean * g.len * 0.5 + sw, g.y - g.len); ctx.stroke();
  }

  // far lilies (behind samurai)
  for (const l of T_LILIES) {
    if (l.y >= 792) continue;
    drawLily(ctx, l.x, l.y, l.size, l.p, l.lean, t);
  }

  // the lone vessel
  drawTitleSamurai(ctx, 1044, 790, t);

  // foreground lilies
  for (const l of T_LILIES) {
    if (l.y < 792) continue;
    drawLily(ctx, l.x, l.y, l.size, l.p, l.lean, t);
  }

  // swords in the ground at far right foreground
  for (const [sx, sy, rot, hh] of [[1268, 880, 0.22, 78], [1318, 868, -0.1, 60], [1202, 902, 0.3, 52]]) {
    ctx.save(); ctx.translate(sx, sy); ctx.rotate(rot);
    ctx.fillStyle = '#09070a'; ctx.fillRect(-2.2, -hh, 4.4, hh);
    ctx.fillStyle = '#8f8580'; ctx.beginPath(); ctx.moveTo(-2.6, -hh); ctx.lineTo(0, -hh - 40); ctx.lineTo(2.6, -hh); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#0a080b'; ctx.fillRect(-10, -hh - 2, 20, 4.5);
    ctx.fillStyle = '#9c2b25'; ctx.fillRect(-1.4, -hh - 16, 2.8, 18);
    ctx.restore();
  }

  // ---------- sakura branch, top right
  drawBranch(ctx, [[[1490, 26], [1420, 88], [1338, 104], [1276, 148], [1190, 184], [1136, 214]]], [17, 13, 10, 7, 4]);
  drawBranch(ctx, [[[1338, 104], [1300, 60], [1240, 38]]], [8, 5, 2.5]);
  drawBranch(ctx, [[[1388, 90], [1380, 140], [1350, 176]]], [7, 4.5, 2.5]);
  drawBranch(ctx, [[[1280, 146], [1320, 174], [1336, 196]]], [5, 3.5, 2]);
  drawBranch(ctx, [[[1224, 172], [1210, 148], [1178, 138]]], [4, 2.8, 1.6]);
  for (const b of T_BLOSSOM_CLUSTERS) drawBlossom(ctx, b.x, b.y, b.r, b.p, b.tint, t);

  // ---------- fog layers
  const fg = ctx.createLinearGradient(0, 620, 0, 780);
  fg.addColorStop(0, 'rgba(170, 70, 54, 0)'); fg.addColorStop(0.6, 'rgba(170, 70, 54, 0.16)'); fg.addColorStop(1, 'rgba(170, 70, 54, 0)');
  ctx.fillStyle = fg; ctx.fillRect(480, 600, 980, 220);
  for (let i = 0; i < 3; i++) {
    const fx = ((t * (10 + i * 4) + i * 380) % 1700) - 160;
    const fgr = ctx.createRadialGradient(fx, 760 + i * 26, 0, fx, 760 + i * 26, 320);
    fgr.addColorStop(0, 'rgba(174, 92, 76, 0.09)'); fgr.addColorStop(1, 'rgba(120, 50, 50, 0)');
    ctx.save(); ctx.translate(fx, 760 + i * 26); ctx.scale(1.9, 0.26); ctx.translate(-fx, -(760 + i * 26));
    ctx.fillStyle = fgr; ctx.beginPath(); ctx.arc(fx, 760 + i * 26, 320, 0, TAU); ctx.fill(); ctx.restore();
  }

  // ---------- falling petals
  for (const p of T_PETALS) {
    const x = ((p.x - t * p.sp) % 1560 + 1560) % 1560 - 40;
    const y = (p.y + t * p.sp * 0.55 + Math.sin(t * 0.8 + p.p) * p.sway) % 940;
    ctx.save(); ctx.translate(x, y); ctx.rotate(p.rot + t * 0.7);
    ctx.fillStyle = `rgba(255, 190, 204, ${0.4 + 0.3 * Math.sin(p.p + t)})`;
    ctx.beginPath(); ctx.ellipse(0, 0, p.s, p.s * 0.48, 0, 0, TAU); ctx.fill();
    ctx.restore();
  }

  // ---------- rising embers
  for (const e of T_EMBERS) {
    const y = 900 - ((e.y + t * e.sp) % 960);
    const x = e.x + Math.sin(t * 0.8 + e.p) * e.drift + (900 - y) * 0.03;
    const a = clamp((y / 900) * 1.4, 0, 1) * (0.55 + 0.45 * Math.sin(t * 3 + e.p)) * e.a;
    if (a <= 0.02) continue;
    glow(ctx, x, y, e.s * 5, `rgba(255, 120, 60, ${a * 0.35})`);
    ctx.fillStyle = `rgba(255, 196, 128, ${a})`; ctx.beginPath(); ctx.arc(x, y, e.s, 0, TAU); ctx.fill();
  }

  // left-side readability gradient, vignette, bottom fade
  const lg = ctx.createLinearGradient(0, 0, 850, 0);
  lg.addColorStop(0, 'rgba(5, 4, 6, 0.92)'); lg.addColorStop(0.45, 'rgba(5, 4, 6, 0.6)'); lg.addColorStop(1, 'rgba(5, 4, 6, 0)');
  ctx.fillStyle = lg; ctx.fillRect(0, 0, 900, 900);
  const vg = ctx.createRadialGradient(760, 460, 220, 720, 450, 880);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(0.72, 'rgba(0,0,0,0.22)'); vg.addColorStop(1, 'rgba(0,0,0,0.72)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, 1440, 900);
  const bg = ctx.createLinearGradient(0, 760, 0, 900);
  bg.addColorStop(0, 'rgba(4, 3, 5, 0)'); bg.addColorStop(1, 'rgba(4, 3, 5, 0.88)');
  ctx.fillStyle = bg; ctx.fillRect(0, 740, 1440, 160);

  ctx.restore();
}
