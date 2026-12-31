// ============================================================
// Procedural terrain tiles + wild scatter decoration
// ============================================================
import { WORLD, BIOMES, POIS, CAMP_DEFS, BOSSES, GRIMOIRES, ORE_NODES } from './data.js';
import { biomeBlend, biomeAt, fbm, hash2, mulberry32, seedFrom, TAU, clamp, lerp, rgba, hexToRgb, mixRgb } from './utils.js';

const TILE = WORLD.tile;
const COLS = Math.ceil(WORLD.w / TILE), ROWS = Math.ceil(WORLD.h / TILE);
const FCELL = 200; // low-res colour grid per tile (800px tile -> 4px cells)

function biomePalette(b) { return [hexToRgb(b.dark), hexToRgb(b.mid), hexToRgb(b.light), hexToRgb(b.accent)]; }
const PAL = Object.fromEntries(BIOMES.map(b => [b.id, biomePalette(b)]));

function evalBiomeColor(id, wx, wy) {
  const p = PAL[id];
  const n1 = fbm(wx * 0.0034, wy * 0.0034, 701, 3);
  const n2 = fbm(wx * 0.011 + 5.1, wy * 0.011 - 2.4, 913, 2);
  const n3 = fbm(wx * 0.045, wy * 0.045, 331, 1);
  const t1 = clamp((n1 - 0.3) / 0.4, 0, 1);
  const t2 = clamp((n2 - 0.54) / 0.3, 0, 1);
  let c = mixRgb(p[0], p[1], t1);
  c = mixRgb(c, p[2], t2 * 0.62);
  const acc = clamp((n2 - 0.76) / 0.16, 0, 1) * clamp((n3 - 0.52) / 0.3, 0, 1);
  c = mixRgb(c, p[3], acc * 0.2);
  return c;
}

function buildTileCanvas(tx, ty) {
  // 1) low-res colour field
  const field = document.createElement('canvas'); field.width = FCELL; field.height = FCELL;
  const fctx = field.getContext('2d');
  const img = fctx.createImageData(FCELL, FCELL);
  const data = img.data;
  const step = TILE / FCELL;
  let di = 0;
  for (let py = 0; py < FCELL; py++) {
    const wy = ty * TILE + (py + 0.5) * step;
    for (let px = 0; px < FCELL; px++) {
      const wx = tx * TILE + (px + 0.5) * step;
      const bl = biomeBlend(wx, wy);
      const c1 = evalBiomeColor(bl.a.id, wx, wy);
      const c2 = bl.b.id === bl.a.id ? c1 : evalBiomeColor(bl.b.id, wx, wy);
      const g = (hash2(px + tx * FCELL, py + ty * FCELL, 77) - 0.5) * 9;
      data[di++] = clamp(lerp(c1[0], c2[0], 1 - bl.mix) + g, 0, 255);
      data[di++] = clamp(lerp(c1[1], c2[1], 1 - bl.mix) + g, 0, 255);
      data[di++] = clamp(lerp(c1[2], c2[2], 1 - bl.mix) + g, 0, 255);
      data[di++] = 255;
    }
  }
  fctx.putImageData(img, 0, 0);

  const c = document.createElement('canvas'); c.width = TILE + 2; c.height = TILE + 2;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(field, 0, 0, TILE + 2, TILE + 2);

  // 2) painterly overlays per biome
  const rng = mulberry32(seedFrom('tile', tx, ty, 91));
  // soft blotches of neighbouring biome colour along edges
  for (let i = 0; i < 5; i++) {
    const wx = tx * TILE + rng() * TILE, wy = ty * TILE + rng() * TILE;
    const b = biomeAt(wx, wy);
    const r = 110 + rng() * 170;
    const g = ctx.createRadialGradient(rng() * TILE, rng() * TILE, 0, rng() * TILE, rng() * TILE, r); // randomized wash
    // use actual blotch position
    const bx = wx - tx * TILE, by = wy - ty * TILE;
    const gg = ctx.createRadialGradient(bx, by, 0, bx, by, r);
    gg.addColorStop(0, rgba(b.accent, 0.07)); gg.addColorStop(1, rgba(b.accent, 0));
    ctx.fillStyle = gg; ctx.fillRect(bx - r, by - r, r * 2, r * 2);
  }
  const dominant = biomeAt(tx * TILE + TILE / 2, ty * TILE + TILE / 2).id;
  // cracks, specks, small ground details by biome
  ctx.lineCap = 'round';
  if (dominant === 'steppe' || dominant === 'caldera') {
    for (let i = 0; i < 16; i++) {
      const x = rng() * TILE, y = rng() * TILE, len = 30 + rng() * 110, a = rng() * TAU;
      ctx.strokeStyle = dominant === 'caldera' ? (rng() < 0.45 ? 'rgba(255, 110, 42, 0.22)' : 'rgba(8, 6, 7, 0.5)') : 'rgba(10, 7, 6, 0.32)';
      ctx.lineWidth = 1 + rng() * 2.2;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * len * 0.5 + (rng() - 0.5) * 22, y + Math.sin(a) * len * 0.5 + (rng() - 0.5) * 22); ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len); ctx.stroke();
    }
    for (let i = 0; i < 70; i++) {
      ctx.fillStyle = dominant === 'caldera' ? (rng() < 0.5 ? 'rgba(255,150,70,0.35)' : 'rgba(200,190,180,0.12)') : (rng() < 0.35 ? 'rgba(190, 92, 62, 0.28)' : 'rgba(208, 190, 160, 0.12)');
      ctx.beginPath(); ctx.arc(rng() * TILE, rng() * TILE, 1 + rng() * 2.2, 0, TAU); ctx.fill();
    }
  } else if (dominant === 'crystal') {
    for (let i = 0; i < 70; i++) {
      const x = rng() * TILE, y = rng() * TILE, s = 1.5 + rng() * 3;
      ctx.fillStyle = rng() < 0.5 ? 'rgba(120, 232, 226, 0.3)' : 'rgba(190, 250, 255, 0.2)';
      ctx.beginPath(); ctx.moveTo(x, y - s); ctx.lineTo(x + s * 0.6, y); ctx.lineTo(x, y + s); ctx.lineTo(x - s * 0.6, y); ctx.closePath(); ctx.fill();
    }
    for (let i = 0; i < 12; i++) {
      const x = rng() * TILE, y = rng() * TILE, len = 40 + rng() * 100, a = rng() * TAU;
      const g = ctx.createLinearGradient(x, y, x + Math.cos(a) * len, y + Math.sin(a) * len); g.addColorStop(0, 'rgba(140, 240, 240, 0.16)'); g.addColorStop(1, 'rgba(140, 240, 240, 0)');
      ctx.strokeStyle = g; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len); ctx.stroke();
    }
  } else if (dominant === 'sakura') {
    for (let i = 0; i < 16; i++) {
      const x = rng() * TILE, y = rng() * TILE, r = 24 + rng() * 70;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(240, 150, 176, 0.14)'); g.addColorStop(1, 'rgba(240, 150, 176, 0)');
      ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (let i = 0; i < 110; i++) {
      ctx.fillStyle = rng() < 0.6 ? 'rgba(255, 190, 205, 0.3)' : 'rgba(60, 30, 38, 0.35)';
      const x = rng() * TILE, y = rng() * TILE; ctx.save(); ctx.translate(x, y); ctx.rotate(rng() * TAU); ctx.beginPath(); ctx.ellipse(0, 0, 2 + rng() * 2.4, 1 + rng() * 1.2, 0, 0, TAU); ctx.fill(); ctx.restore();
    }
  } else if (dominant === 'mire') {
    for (let i = 0; i < 9; i++) {
      const x = rng() * TILE, y = rng() * TILE, r = 34 + rng() * 80;
      ctx.fillStyle = 'rgba(10, 22, 14, 0.4)'; ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.55, rng() * TAU, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(160, 200, 90, 0.18)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x, y, r * 0.7, r * 0.36, 0, 0.2, 2.4); ctx.stroke();
    }
    for (let i = 0; i < 90; i++) { ctx.fillStyle = rng() < 0.5 ? 'rgba(160, 200, 80, 0.22)' : 'rgba(70, 95, 48, 0.4)'; ctx.beginPath(); ctx.arc(rng() * TILE, rng() * TILE, 1 + rng() * 2.4, 0, TAU); ctx.fill(); }
  } else if (dominant === 'void') {
    for (let i = 0; i < 130; i++) { ctx.fillStyle = rng() < 0.4 ? 'rgba(190, 170, 255, 0.5)' : 'rgba(120, 108, 200, 0.24)'; ctx.beginPath(); ctx.arc(rng() * TILE, rng() * TILE, 0.8 + rng() * 1.6, 0, TAU); ctx.fill(); }
    for (let i = 0; i < 9; i++) {
      const x = rng() * TILE, y = rng() * TILE, r = 70 + rng() * 100, a = rng() * TAU;
      ctx.strokeStyle = 'rgba(10, 8, 22, 0.4)'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.4, a, 0.2, 2.4); ctx.stroke();
    }
  }
  return c;
}

export class WorldTerrain {
  constructor() { this.tiles = new Map(); this.order = []; this.scenery = new Map(); }
  getTile(tx, ty) {
    const key = `${tx},${ty}`;
    let c = this.tiles.get(key);
    if (!c) {
      c = buildTileCanvas(tx, ty);
      this.tiles.set(key, c); this.order.push(key);
      if (this.order.length > 20) { const old = this.order.shift(); this.tiles.delete(old); }
    }
    return c;
  }
  drawTiles(ctx, cam, view, zoom) {
    const x0 = Math.max(0, Math.floor((cam.x - view.halfW) / TILE));
    const x1 = Math.min(COLS - 1, Math.floor((cam.x + view.halfW) / TILE));
    const y0 = Math.max(0, Math.floor((cam.y - view.halfH) / TILE));
    const y1 = Math.min(ROWS - 1, Math.floor((cam.y + view.halfH) / TILE));
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
      ctx.drawImage(this.getTile(tx, ty), tx * TILE, ty * TILE, TILE + 1.5, TILE + 1.5);
    }
  }
  preloadAround(x, y, radius = 1) {
    const cx = Math.floor(x / TILE), cy = Math.floor(y / TILE);
    for (let dy = -radius; dy <= radius; dy++) for (let dx = -radius; dx <= radius; dx++) {
      const tx = cx + dx, ty = cy + dy;
      if (tx >= 0 && ty >= 0 && tx < COLS && ty < ROWS) this.getTile(tx, ty);
    }
  }
}

// ------------------------------------------------------------
// Wild scatter — deterministic per 210px cell, cached as descriptors
// ------------------------------------------------------------
const SCATTER = {
  steppe: [['deadtree', 0.15], ['grasstall', 0.27], ['lilyclump', 0.15], ['rocks', 0.14], ['grave', 0.11], ['ashpile', 0.18]],
  crystal: [['crystalcluster', 0.29], ['crystalgrass', 0.25], ['geode', 0.14], ['rocks', 0.15], ['glowsprout', 0.17]],
  sakura: [['sakuratree', 0.33], ['lanternbroken', 0.1], ['shrinechunk', 0.1], ['petalgrass', 0.24], ['rocks', 0.12], ['lilyclump', 0.11]],
  mire: [['mangrovetree', 0.21], ['reeds', 0.27], ['pod', 0.13], ['pool', 0.12], ['bones', 0.1], ['glowsprout', 0.08], ['rocks', 0.09]],
  void: [['monolith', 0.22], ['starcluster', 0.22], ['voidrift', 0.07], ['bones', 0.12], ['rocks', 0.19], ['deadshrub', 0.18]],
  caldera: [['obsidian', 0.3], ['burnttree', 0.18], ['lavacrack', 0.14], ['rocks', 0.18], ['bones', 0.08], ['ashpile', 0.12]],
};
const FLAT_DECOR = new Set(['pool', 'lavacrack', 'starcluster']);
const CELL_D = 210;

const AVOID = [];
for (const p of POIS) AVOID.push({ x: p.x, y: p.y, r: p.type === 'smith' ? 155 : p.type === 'shrine' || p.type === 'leyline' ? 130 : p.type === 'tame' ? 60 : 95 });
for (const c of CAMP_DEFS) AVOID.push({ x: c.x, y: c.y, r: 150 });
for (const b of BOSSES) AVOID.push({ x: b.x, y: b.y, r: 190 });
for (const g of GRIMOIRES) AVOID.push({ x: g.x, y: g.y, r: 120 });
for (const o of ORE_NODES) AVOID.push({ x: o.x, y: o.y, r: 46 });

export function collectScenery(x0, y0, x1, y1) {
  const cx0 = Math.floor(x0 / CELL_D), cx1 = Math.floor(x1 / CELL_D);
  const cy0 = Math.floor(y0 / CELL_D), cy1 = Math.floor(y1 / CELL_D);
  const tall = [], flat = [];
  for (let cy = cy0; cy <= cy1; cy++) for (let cx = cx0; cx <= cx1; cx++) {
    const r = mulberry32(seedFrom('scatter', cx, cy, 1337));
    if (r() > 0.72) continue;
    const x = cx * CELL_D + 20 + r() * (CELL_D - 40), y = cy * CELL_D + 20 + r() * (CELL_D - 40);
    if (x < 30 || y < 30 || x > WORLD.w - 30 || y > WORLD.h - 30) continue;
    let skip = false;
    for (const a of AVOID) { const dx = x - a.x, dy = y - a.y; if (dx * dx + dy * dy < a.r * a.r) { skip = true; break; } }
    if (skip) continue;
    const b = biomeAt(x, y);
    const table = SCATTER[b.id] || SCATTER.steppe;
    let roll = r(), pickKind = table[0][0];
    for (const [k, w] of table) { if (roll < w) { pickKind = k; break; } roll -= w; }
    const item = { kind: pickKind, x, y, size: 0.75 + r() * 0.6, seed: Math.floor(r() * 10000), biome: b.id, sway: r() * TAU };
    // large tree kinds a little bigger and rarer
    if (pickKind === 'sakuratree' || pickKind === 'mangrovetree' || pickKind === 'deadtree' || pickKind === 'burnttree') item.size = 0.85 + r() * 0.45;
    if (FLAT_DECOR.has(pickKind)) flat.push(item); else tall.push(item);
  }
  return { tall, flat };
}

function lilyMini(ctx, x, y, s, col, t, ph) {
  ctx.strokeStyle = '#1c1a12'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + 2, y - s, x + Math.sin(t + ph) * 1.2, y - s * 2); ctx.stroke();
  const cx = x + Math.sin(t + ph) * 1.2, cy = y - s * 2;
  ctx.strokeStyle = col; ctx.lineWidth = Math.max(1.2, s * 0.22); ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) { const a = -Math.PI / 2 + (i - 2.5) * 0.48; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.quadraticCurveTo(cx + Math.cos(a) * s * 0.6, cy + Math.sin(a) * s * 0.6, cx + Math.cos(a) * s * 1.25, cy + Math.sin(a) * s * 0.8 - s * 0.1); ctx.stroke(); }
  ctx.fillStyle = '#ffb27a'; ctx.beginPath(); ctx.arc(cx, cy, 1.3, 0, TAU); ctx.fill();
}

export function drawDecor(ctx, d, t) {
  const s = d.size, x = d.x, y = d.y, sw = Math.sin(t * 1.2 + d.sway);
  ctx.save();
  switch (d.kind) {
    case 'sakuratree': {
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(x + 8, y + 4, 40 * s, 16 * s, 0, 0, TAU); ctx.fill();
      // gnarled trunk
      ctx.strokeStyle = '#1a1115'; ctx.lineCap = 'round';
      ctx.lineWidth = 11 * s; ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x - 7 * s, y - 30 * s, x - 2 * s, y - 58 * s); ctx.stroke();
      ctx.lineWidth = 6 * s; ctx.beginPath(); ctx.moveTo(x - 3 * s, y - 42 * s); ctx.quadraticCurveTo(x + 16 * s, y - 56 * s, x + 28 * s, y - 72 * s); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x - 4 * s, y - 48 * s); ctx.quadraticCurveTo(x - 22 * s, y - 62 * s, x - 32 * s, y - 78 * s); ctx.stroke();
      // canopy clouds
      const blobs = [[0, -88, 33], [-25, -80, 25], [27, -80, 26], [-8, -106, 25], [16, -101, 22]];
      for (const [bx, by, br] of blobs) {
        const px = x + (bx + sw * 2) * s, py = y + by * s;
        const g = ctx.createRadialGradient(px - br * 0.3 * s, py - br * 0.35 * s, 2, px, py, br * s);
        g.addColorStop(0, '#ffe3ea'); g.addColorStop(0.45, '#efa3b8'); g.addColorStop(0.82, '#a95770'); g.addColorStop(1, 'rgba(70, 30, 46, 0.25)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(px, py, br * s, 0, TAU); ctx.fill();
      }
      // highlights/petals
      ctx.fillStyle = 'rgba(255, 230, 236, 0.7)';
      for (let i = 0; i < 7; i++) { const a = i * 2.3 + d.seed; ctx.beginPath(); ctx.arc(x + Math.cos(a) * 28 * s + sw * 2, y - 88 * s + Math.sin(a) * 16 * s, 1.7 * s, 0, TAU); ctx.fill(); }
      // fallen petals / moss at base
      ctx.fillStyle = 'rgba(240, 160, 182, 0.45)'; ctx.beginPath(); ctx.ellipse(x - 10 * s, y + 4, 24 * s, 7 * s, 0.1, 0, TAU); ctx.fill();
      break;
    }
    case 'deadtree': {
      ctx.fillStyle = 'rgba(0,0,0,0.32)'; ctx.beginPath(); ctx.ellipse(x + 6, y + 3, 26 * s, 9 * s, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#0d0a0b'; ctx.lineCap = 'round';
      const trunk = (x0, y0, cx, cy, x1, y1, w) => { ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(cx, cy, x1, y1); ctx.stroke(); };
      trunk(x, y, x - 5 * s, y - 34 * s, x + 2 * s, y - 64 * s, 9 * s);
      trunk(x - 2 * s, y - 38 * s, x - 18 * s, y - 54 * s, x - 30 * s + sw * 2, y - 74 * s, 4.5 * s);
      trunk(x + 1 * s, y - 48 * s, x + 18 * s, y - 62 * s, x + 26 * s + sw * 2, y - 86 * s, 4.2 * s);
      trunk(x + 2 * s, y - 62 * s, x - 4 * s, y - 80 * s, x + 4 * s + sw * 3, y - 98 * s, 3.4 * s);
      trunk(x - 20 * s, y - 58 * s, x - 26 * s, y - 68 * s, x - 38 * s + sw * 3, y - 68 * s, 2.2 * s);
      trunk(x + 18 * s, y - 66 * s, x + 26 * s, y - 78 * s, x + 34 * s + sw * 2, y - 80 * s, 2.1 * s);
      // red ribbon
      ctx.strokeStyle = '#b5322a'; ctx.lineWidth = 2.2 * s; ctx.beginPath(); ctx.moveTo(x - 2 * s, y - 46 * s); ctx.quadraticCurveTo(x - 14 * s, y - 40 * s + sw * 2, x - 20 * s, y - 32 * s + sw * 3); ctx.stroke();
      break;
    }
    case 'mangrovetree': {
      ctx.fillStyle = 'rgba(0,0,0,0.36)'; ctx.beginPath(); ctx.ellipse(x + 5, y + 4, 34 * s, 12 * s, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#12180f'; ctx.lineCap = 'round';
      // roots
      ctx.lineWidth = 4 * s;
      for (const [dx, dy] of [[-22, 9], [-12, 14], [14, 13], [23, 8]]) { ctx.beginPath(); ctx.moveTo(x, y - 8 * s); ctx.quadraticCurveTo(x + dx * 0.5 * s, y - 2 * s, x + dx * s, y + dy * s); ctx.stroke(); }
      ctx.lineWidth = 10 * s; ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + 8 * s, y - 32 * s, x - 2 * s, y - 60 * s); ctx.stroke();
      // canopy
      for (const [bx, by, br] of [[0, -80, 30], [-22, -72, 23], [22, -74, 22]]) {
        const g = ctx.createRadialGradient(x + bx * s - 6, y + by * s - 8, 2, x + bx * s, y + by * s, br * s);
        g.addColorStop(0, '#75884a'); g.addColorStop(0.55, '#3c4a2b'); g.addColorStop(1, 'rgba(15, 24, 14, 0.35)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x + (bx + sw * 1.5) * s, y + by * s, br * s, 0, TAU); ctx.fill();
      }
      // hanging moss
      ctx.strokeStyle = 'rgba(150, 175, 90, 0.55)'; ctx.lineWidth = 1.6 * s;
      for (let i = -2; i <= 2; i++) { const mx = x + i * 11 * s, my = y - 58 * s; ctx.beginPath(); ctx.moveTo(mx, my); ctx.quadraticCurveTo(mx + sw * 2 + 3, my + 16 * s, mx + sw * 3, my + 26 * s + (i % 2) * 6 * s); ctx.stroke(); }
      break;
    }
    case 'crystalcluster': {
      ctx.fillStyle = 'rgba(0,0,0,0.26)'; ctx.beginPath(); ctx.ellipse(x + 2, y + 2, 26 * s, 9 * s, 0, 0, TAU); ctx.fill();
      const gg = ctx.createRadialGradient(x, y - 26 * s, 0, x, y - 26 * s, 62 * s); gg.addColorStop(0, 'rgba(110, 232, 226, 0.34)'); gg.addColorStop(1, 'rgba(80, 200, 220, 0)');
      ctx.fillStyle = gg; ctx.fillRect(x - 70 * s, y - 90 * s, 140 * s, 100 * s);
      const shards = [[-15, 0, -21, -40, 8, 12], [-2, 2, 1, -62, 11, 16], [12, 1, 20, -46, 9, 13], [22, 1, 34, -26, 7, 10], [-24, 1, -36, -20, 6, 9]];
      for (const [bx, by, tx, ty, w, w2] of shards) {
        const X = x + bx * s, Y = y + by * s, TX = x + (tx + sw * 0.8) * s, TY = y + ty * s;
        const g = ctx.createLinearGradient(X - w, Y, TX, TY); g.addColorStop(0, '#163f52'); g.addColorStop(0.55, '#4fbfcf'); g.addColorStop(1, '#c8fbff');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.moveTo(X - w * 0.7 * s, Y); ctx.lineTo(TX, TY); ctx.lineTo(X + w2 * s, Y); ctx.lineTo(X + w * 0.2 * s, Y + 4 * s); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(220, 252, 255, 0.65)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(X - w * 0.7 * s, Y); ctx.lineTo(TX, TY); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.3)'; ctx.beginPath(); ctx.moveTo(X - w * 0.1 * s, Y - 2); ctx.lineTo(TX, TY); ctx.lineTo(X + w2 * 0.5 * s, Y); ctx.closePath(); ctx.fill();
      }
      break;
    }
    case 'geode': {
      ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.beginPath(); ctx.ellipse(x + 2, y + 3, 22 * s, 8 * s, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#1f3540'; ctx.beginPath(); ctx.ellipse(x, y - 8 * s, 21 * s, 15 * s, -0.1, 0, TAU); ctx.fill();
      ctx.fillStyle = '#0d1c25'; ctx.beginPath(); ctx.ellipse(x + 2 * s, y - 11 * s, 13 * s, 8 * s, -0.1, 0, TAU); ctx.fill();
      const g = ctx.createLinearGradient(x - 10 * s, y - 18 * s, x + 12 * s, y - 6 * s); g.addColorStop(0, '#8aeef0'); g.addColorStop(1, '#2e8fa8');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x - 9 * s, y - 10 * s); ctx.lineTo(x - 4 * s, y - 20 * s); ctx.lineTo(x + 2 * s, y - 12 * s); ctx.lineTo(x + 8 * s, y - 19 * s); ctx.lineTo(x + 11 * s, y - 9 * s); ctx.lineTo(x + 1 * s, y - 5 * s); ctx.closePath(); ctx.fill();
      break;
    }
    case 'obsidian': {
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(x + 3, y + 3, 24 * s, 8 * s, 0, 0, TAU); ctx.fill();
      for (const [bx, hh, ww] of [[-12, 34, 9], [0, 52, 11], [14, 28, 8]]) {
        const g = ctx.createLinearGradient(x + bx * s - ww * s, y, x + bx * s + ww * s, y - hh * s); g.addColorStop(0, '#0a0a0e'); g.addColorStop(0.7, '#26242c'); g.addColorStop(1, '#4b3a3c');
        ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x + (bx - ww) * s, y); ctx.lineTo(x + (bx - ww * 0.3) * s, y - hh * 0.8 * s); ctx.lineTo(x + (bx + 2) * s, y - hh * s); ctx.lineTo(x + (bx + ww) * s, y - hh * 0.34 * s); ctx.lineTo(x + (bx + ww * 0.8) * s, y); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(255, 128, 62, 0.5)'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(x + (bx + 2) * s, y - hh * s); ctx.lineTo(x + (bx + ww * 0.6) * s, y - hh * 0.2 * s); ctx.stroke();
      }
      break;
    }
    case 'monolith': {
      const hover = Math.sin(t * 0.9 + d.seed) * 2.5;
      ctx.fillStyle = 'rgba(0,0,0,0.38)'; ctx.beginPath(); ctx.ellipse(x, y + 4, 24 * s, 8 * s, 0, 0, TAU); ctx.fill();
      const gg = ctx.createRadialGradient(x, y - 36 * s, 2, x, y - 36 * s, 44 * s); gg.addColorStop(0, 'rgba(150, 125, 255, 0.28)'); gg.addColorStop(1, 'rgba(120, 100, 255, 0)');
      ctx.fillStyle = gg; ctx.fillRect(x - 50 * s, y - 90 * s, 100 * s, 100 * s);
      ctx.save(); ctx.translate(x, y - 30 * s + hover); ctx.rotate(0.08);
      const g = ctx.createLinearGradient(-14 * s, 0, 14 * s, 0); g.addColorStop(0, '#0b0a16'); g.addColorStop(0.5, '#24203f'); g.addColorStop(1, '#15122a');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-14 * s, 0); ctx.lineTo(-10 * s, -34 * s); ctx.lineTo(0, -46 * s); ctx.lineTo(12 * s, -36 * s); ctx.lineTo(15 * s, 0); ctx.lineTo(3 * s, 5 * s); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(170, 148, 255, 0.75)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-2 * s, -34 * s); ctx.lineTo(3 * s, -24 * s); ctx.lineTo(-3 * s, -14 * s); ctx.lineTo(2 * s, -6 * s); ctx.stroke(); ctx.beginPath(); ctx.arc(3 * s, -21 * s, 3.2 * s, 0, TAU); ctx.stroke();
      ctx.restore();
      break;
    }
    case 'voidrift': {
      const gg = ctx.createRadialGradient(x, y - 26 * s, 2, x, y - 26 * s, 46 * s); gg.addColorStop(0, 'rgba(150, 115, 255, 0.5)'); gg.addColorStop(0.5, 'rgba(100, 70, 200, 0.18)'); gg.addColorStop(1, 'rgba(80, 60, 180, 0)');
      ctx.fillStyle = gg; ctx.fillRect(x - 50 * s, y - 76 * s, 100 * s, 90 * s);
      ctx.save(); ctx.translate(x, y - 28 * s); ctx.rotate(0.2 + Math.sin(t + d.seed) * 0.08);
      ctx.fillStyle = '#07060e'; ctx.beginPath(); ctx.ellipse(0, 0, 6 * s, 22 * s, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(190, 165, 255, 0.85)'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.ellipse(0, 0, 9 * s, 25 * s, 0, 0, TAU); ctx.stroke();
      ctx.restore();
      for (let i = 0; i < 3; i++) { const a = t * 0.8 + i * 2.1; ctx.fillStyle = 'rgba(200, 180, 255, 0.7)'; ctx.beginPath(); ctx.arc(x + Math.cos(a) * 18 * s, y - 28 * s + Math.sin(a * 1.2) * 14 * s, 1.5 * s, 0, TAU); ctx.fill(); }
      break;
    }
    case 'grasstall': {
      ctx.strokeStyle = '#8a7253'; ctx.lineWidth = 1.4; ctx.lineCap = 'round';
      for (let i = -3; i <= 3; i++) { const h = (22 + (i * 7 + d.seed) % 16) * s, a = i * 0.16 + sw * 0.1; ctx.beginPath(); ctx.moveTo(x + i * 2.5, y); ctx.quadraticCurveTo(x + i * 4 + a * 6, y - h * 0.6, x + i * 5 + a * 18, y - h); ctx.stroke(); }
      ctx.fillStyle = '#b99b6e'; for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.arc(x + i * 5 + sw * 3, y - (26 + Math.abs(i) * 3) * s, 1.6 * s, 0, TAU); ctx.fill(); }
      break;
    }
    case 'lilyclump': {
      for (let i = 0; i < 4; i++) lilyMini(ctx, x + (i - 1.5) * 9 * s + (d.seed + i) % 5, y + (i % 2) * 4, (9 + (i * 3 + d.seed) % 6) * s, i % 2 ? '#d3342f' : '#b62228', t, d.sway + i);
      break;
    }
    case 'petalgrass': {
      ctx.strokeStyle = 'rgba(150, 110, 120, 0.85)'; ctx.lineWidth = 1.3; ctx.lineCap = 'round';
      for (let i = -3; i <= 3; i++) { const h = (16 + (i * 5 + d.seed) % 13) * s; ctx.beginPath(); ctx.moveTo(x + i * 2, y); ctx.quadraticCurveTo(x + i * 3 + sw * 2, y - h * 0.5, x + i * 4 + sw * 3, y - h); ctx.stroke(); ctx.fillStyle = 'rgba(255, 186, 202, 0.85)'; ctx.beginPath(); ctx.arc(x + i * 4 + sw * 3, y - h, 1.7 * s, 0, TAU); ctx.fill(); }
      break;
    }
    case 'crystalgrass': {
      ctx.strokeStyle = '#3d7c8a'; ctx.lineWidth = 1.4; ctx.lineCap = 'round';
      for (let i = -3; i <= 3; i++) { const h = (15 + (i * 4 + d.seed) % 12) * s; ctx.beginPath(); ctx.moveTo(x + i * 2, y); ctx.lineTo(x + i * 4 + sw * 2, y - h); ctx.stroke(); ctx.fillStyle = 'rgba(180, 250, 255, 0.9)'; ctx.beginPath(); ctx.arc(x + i * 4 + sw * 2, y - h, 1.5 * s, 0, TAU); ctx.fill(); }
      break;
    }
    case 'reeds': {
      ctx.strokeStyle = '#4e5e2d'; ctx.lineWidth = 1.8; ctx.lineCap = 'round';
      for (let i = -3; i <= 3; i++) {
        const h = (30 + (i * 11 + d.seed) % 26) * s, sway = sw * 4;
        ctx.beginPath(); ctx.moveTo(x + i * 3 * s, y); ctx.quadraticCurveTo(x + i * 4 * s + sway * 0.4, y - h * 0.6, x + i * 5 * s + sway, y - h); ctx.stroke();
        if (i % 2 === 0) { ctx.fillStyle = '#8d7a42'; ctx.beginPath(); ctx.ellipse(x + i * 5 * s + sway, y - h + 2, 2.4 * s, 6 * s, 0.15, 0, TAU); ctx.fill(); }
      }
      break;
    }
    case 'glowsprout': {
      const gg = ctx.createRadialGradient(x, y - 8 * s, 1, x, y - 8 * s, 26 * s); gg.addColorStop(0, 'rgba(180, 240, 160, 0.32)'); gg.addColorStop(1, 'rgba(140, 220, 120, 0)');
      ctx.fillStyle = gg; ctx.fillRect(x - 28 * s, y - 36 * s, 56 * s, 44 * s);
      for (let i = 0; i < 3; i++) { const mx = x + (i - 1) * 9 * s, h = (5 + ((d.seed + i * 7) % 5)) * s; ctx.strokeStyle = '#a8bf86'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(mx, y); ctx.lineTo(mx + (i - 1) * 2, y - h - 4 * s); ctx.stroke(); ctx.fillStyle = d.biome === 'mire' ? '#c8e76a' : '#9fe9ff'; ctx.beginPath(); ctx.ellipse(mx + (i - 1) * 2, y - h - 5 * s, 5 * s, 3.2 * s, 0, 0, TAU); ctx.fill(); }
      break;
    }
    case 'pod': {
      const pulse = 1 + Math.sin(t * 1.8 + d.seed) * 0.035;
      ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(x, y + 3, 24 * s, 8 * s, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#3e4a26'; ctx.lineWidth = 2.6 * s; ctx.lineCap = 'round';
      for (const dx of [-14, 13, -5]) { ctx.beginPath(); ctx.moveTo(x, y - 8 * s); ctx.quadraticCurveTo(x + dx * 1.5 * s, y - 4 * s, x + dx * 2 * s + sw * 2, y + 4 * s); ctx.stroke(); }
      const g = ctx.createRadialGradient(x - 6 * s, y - 24 * s, 2, x, y - 14 * s, 26 * s); g.addColorStop(0, '#c1cf6a'); g.addColorStop(0.45, '#7f8f3f'); g.addColorStop(1, '#343d22');
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y - 15 * s, 18 * s * pulse, 20 * s * pulse, 0.1, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(30, 36, 18, 0.55)';
      for (const [px, py, pr] of [[-6, -14, 4], [5, -20, 3], [2, -8, 3.4]]) { ctx.beginPath(); ctx.ellipse(x + px * s, y + py * s, pr * s, pr * 0.6 * s, 0.4, 0, TAU); ctx.fill(); }
      break;
    }
    case 'bones': {
      ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.beginPath(); ctx.ellipse(x, y + 3, 26 * s, 8 * s, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#d8ceb8'; ctx.lineWidth = 3 * s; ctx.lineCap = 'round';
      for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(x - 12 * s + i * 7 * s, y, 17 * s, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); }
      ctx.strokeStyle = '#b8ad96'; ctx.lineWidth = 5 * s; ctx.beginPath(); ctx.moveTo(x - 30 * s, y); ctx.lineTo(x + 18 * s, y - 2 * s); ctx.stroke();
      ctx.fillStyle = '#e1d7c2'; ctx.beginPath(); ctx.ellipse(x + 22 * s, y - 5 * s, 8 * s, 7 * s, 0.2, 0, TAU); ctx.fill();
      ctx.fillStyle = '#2b2118'; ctx.beginPath(); ctx.arc(x + 23 * s, y - 7 * s, 1.6 * s, 0, TAU); ctx.arc(x + 26 * s, y - 3 * s, 1.4 * s, 0, TAU); ctx.fill();
      break;
    }
    case 'rocks': {
      ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(x + 2, y + 3, 20 * s, 7 * s, 0, 0, TAU); ctx.fill();
      for (const [dx, dy, rw, rh, sh] of [[-8, -7, 15, 11, 0.42], [8, -5, 12, 9, 0.52], [0, -13, 9, 8, 0.68]]) {
        const b = biomeAt(x, y);
        ctx.fillStyle = rgba(b.light, sh + 0.15); ctx.beginPath(); ctx.ellipse(x + dx * s, y + dy * s, rw * s, rh * s, -0.15, 0, TAU); ctx.fill();
        ctx.strokeStyle = rgba(b.dark, 0.65); ctx.lineWidth = 1.4; ctx.beginPath(); ctx.ellipse(x + dx * s, y + dy * s, rw * s, rh * s, -0.15, 0.2, 2.3); ctx.stroke();
      }
      break;
    }
    case 'grave': {
      ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(x, y + 2, 16 * s, 6 * s, 0, 0, TAU); ctx.fill();
      ctx.save(); ctx.translate(x, y); ctx.rotate(-0.12 + (d.seed % 5) * 0.03);
      ctx.fillStyle = '#3a332e'; ctx.beginPath(); ctx.moveTo(-11 * s, 0); ctx.lineTo(-9 * s, -34 * s); ctx.quadraticCurveTo(0, -44 * s, 9 * s, -34 * s); ctx.lineTo(11 * s, 0); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(190, 168, 140, 0.3)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(-9 * s, -33 * s); ctx.quadraticCurveTo(0, -42 * s, 9 * s, -33 * s); ctx.stroke();
      ctx.fillStyle = 'rgba(15, 11, 10, 0.6)'; ctx.fillRect(-4 * s, -30 * s, 8 * s, 2.5 * s); ctx.fillRect(-1.5 * s, -34 * s, 3 * s, 11 * s); ctx.beginPath(); ctx.arc(0, -19 * s, 2.4 * s, 0, TAU); ctx.fill();
      ctx.restore();
      ctx.fillStyle = 'rgba(198, 162, 92, 0.7)'; ctx.beginPath(); ctx.arc(x + 11 * s, y - 5 * s, 2.2 * s, 0, TAU); ctx.fill();
      break;
    }
    case 'ashpile': {
      ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.beginPath(); ctx.ellipse(x, y + 2, 22 * s, 7 * s, 0, 0, TAU); ctx.fill();
      const g = ctx.createRadialGradient(x, y - 5 * s, 2, x, y - 2 * s, 22 * s); g.addColorStop(0, '#6b5b51'); g.addColorStop(1, 'rgba(45, 38, 35, 0.1)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y - 2 * s, 20 * s, 8 * s, 0, 0, TAU); ctx.fill();
      for (let i = 0; i < 4; i++) { const px = x + ((i * 9 + d.seed) % 22 - 11) * s, py = y - (3 + (i % 2) * 3) * s; const a = 0.5 + 0.5 * Math.sin(t * 3 + i + d.seed); ctx.fillStyle = `rgba(255, 130, 62, ${0.35 + a * 0.55})`; ctx.beginPath(); ctx.arc(px, py, 1.7 * s, 0, TAU); ctx.fill(); }
      break;
    }
    case 'lanternbroken': {
      ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(x, y + 2, 16 * s, 6 * s, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#35302c'; ctx.fillRect(x - 8 * s, y - 8 * s, 16 * s, 9 * s); ctx.fillRect(x - 4 * s, y - 34 * s, 8 * s, 27 * s);
      ctx.save(); ctx.translate(x, y - 34 * s); ctx.rotate(0.24);
      ctx.fillStyle = '#2e2926'; ctx.beginPath(); ctx.moveTo(-14 * s, 0); ctx.lineTo(14 * s, 0); ctx.lineTo(8 * s, -8 * s); ctx.lineTo(-8 * s, -8 * s); ctx.closePath(); ctx.fill();
      ctx.restore();
      ctx.fillStyle = 'rgba(255, 180, 100, 0.4)'; ctx.beginPath(); ctx.ellipse(x, y - 14 * s, 6 * s, 9 * s, 0, 0, TAU); ctx.fill();
      break;
    }
    case 'shrinechunk': {
      ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(x, y + 2, 30 * s, 8 * s, 0, 0, TAU); ctx.fill();
      ctx.save(); ctx.translate(x, y); ctx.rotate(-0.22);
      ctx.fillStyle = '#5e1f22'; ctx.fillRect(-32 * s, -12 * s, 64 * s, 9 * s); ctx.fillStyle = '#3b1216'; ctx.fillRect(-28 * s, -3 * s, 56 * s, 4 * s);
      ctx.strokeStyle = 'rgba(230, 120, 92, 0.55)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-31 * s, -11 * s); ctx.lineTo(31 * s, -11 * s); ctx.stroke();
      ctx.restore();
      ctx.fillStyle = 'rgba(90, 120, 60, 0.55)'; ctx.beginPath(); ctx.ellipse(x - 18 * s, y - 2 * s, 10 * s, 4 * s, 0.2, 0, TAU); ctx.fill();
      break;
    }
    case 'burnttree': {
      ctx.strokeStyle = '#0d0a0b'; ctx.lineCap = 'round'; ctx.lineWidth = 8 * s;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + 6 * s, y - 30 * s, x - 2 * s, y - 56 * s); ctx.stroke();
      ctx.lineWidth = 4 * s;
      ctx.beginPath(); ctx.moveTo(x, y - 30 * s); ctx.quadraticCurveTo(x - 16 * s, y - 42 * s, x - 28 * s, y - 50 * s); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x - 1 * s, y - 44 * s); ctx.quadraticCurveTo(x + 14 * s, y - 58 * s, x + 24 * s + sw * 2, y - 72 * s); ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 120, 50, 0.65)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(x + 4 * s, y - 8 * s); ctx.lineTo(x + 3 * s, y - 24 * s); ctx.lineTo(x + 6 * s, y - 38 * s); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x + 16 * s, y - 60 * s); ctx.lineTo(x + 22 * s, y - 68 * s); ctx.stroke();
      break;
    }
    case 'deadshrub': {
      ctx.strokeStyle = '#443c58'; ctx.lineWidth = 1.8; ctx.lineCap = 'round';
      for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + i * 6 * s, y - 10 * s, x + i * 10 * s + sw * 2, y - (16 + Math.abs(i) * 3) * s); ctx.stroke(); }
      for (const i of [-1, 1]) { ctx.beginPath(); ctx.moveTo(x + i * 5 * s, y - 10 * s); ctx.lineTo(x + i * 13 * s + sw * 2, y - 10 * s); ctx.stroke(); }
      break;
    }
    // ----- flat decorations (drawn before actors)
    case 'pool': {
      const g = ctx.createRadialGradient(x, y, 2, x, y, 44 * s); g.addColorStop(0, 'rgba(70, 98, 42, 0.7)'); g.addColorStop(0.7, 'rgba(30, 48, 26, 0.6)'); g.addColorStop(1, 'rgba(20, 32, 18, 0)');
      ctx.save(); ctx.translate(x, y); ctx.scale(1, 0.54); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 44 * s, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(170, 210, 96, 0.24)'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(0, 0, 34 * s, 0.3 + Math.sin(t + d.seed) * 0.2, 2.4); ctx.stroke();
      ctx.fillStyle = 'rgba(190, 235, 108, 0.35)'; ctx.beginPath(); ctx.arc(10 * s, -4 * s, 3.4 * s, 0, TAU); ctx.arc(-8 * s, 6 * s, 2.2 * s, 0, TAU); ctx.fill();
      ctx.restore();
      break;
    }
    case 'lavacrack': {
      ctx.save(); ctx.translate(x, y);
      const glowG = ctx.createRadialGradient(0, 0, 2, 0, 0, 42 * s); glowG.addColorStop(0, 'rgba(255, 110, 40, 0.3)'); glowG.addColorStop(1, 'rgba(255, 80, 20, 0)');
      ctx.save(); ctx.scale(1, 0.5); ctx.fillStyle = glowG; ctx.fillRect(-46 * s, -46 * s, 92 * s, 92 * s); ctx.restore();
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(10, 7, 8, 0.9)'; ctx.lineWidth = 11 * s; ctx.beginPath(); ctx.moveTo(-34 * s, -4 * s); ctx.lineTo(-16 * s, 4 * s); ctx.lineTo(0, -8 * s); ctx.lineTo(14 * s, 6 * s); ctx.lineTo(36 * s, 0); ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 132, 48, 0.85)'; ctx.lineWidth = 3.2 * s; ctx.beginPath(); ctx.moveTo(-30 * s, -4 * s); ctx.lineTo(-16 * s, 4 * s); ctx.lineTo(0, -8 * s); ctx.lineTo(14 * s, 6 * s); ctx.lineTo(32 * s, 0); ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 222, 150, 0.8)'; ctx.lineWidth = 1.2 * s; ctx.beginPath(); ctx.moveTo(-24 * s, -2 * s); ctx.lineTo(-16 * s, 4 * s); ctx.lineTo(0, -8 * s); ctx.lineTo(12 * s, 4 * s); ctx.stroke();
      ctx.restore();
      break;
    }
    case 'starcluster': {
      const a = 0.45 + 0.35 * Math.sin(t * 1.7 + d.seed);
      for (let i = 0; i < 5; i++) { const px = x + Math.cos(i * 2.4 + d.seed) * 18 * s, py = y + Math.sin(i * 2.4 + d.seed) * 8 * s; const g = ctx.createRadialGradient(px, py, 0, px, py, 7 * s); g.addColorStop(0, `rgba(214, 196, 255, ${a * 0.8})`); g.addColorStop(1, 'rgba(160, 140, 255, 0)'); ctx.fillStyle = g; ctx.fillRect(px - 8 * s, py - 8 * s, 16 * s, 16 * s); ctx.fillStyle = `rgba(240, 232, 255, ${a})`; ctx.beginPath(); ctx.arc(px, py, 1.5 * s, 0, TAU); ctx.fill(); }
      break;
    }
  }
  ctx.restore();
}
