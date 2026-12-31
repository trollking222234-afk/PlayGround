import { BIOMES, WORLD } from './data.js';

// ------------------------------------------------------------
// Math
// ------------------------------------------------------------
export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const invLerp = (a, b, v) => clamp((v - a) / (b - a), 0, 1);
export const smoothstep = (a, b, x) => { const t = invLerp(a, b, x); return t * t * (3 - 2 * t); };
export const dist2 = (ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay; return dx * dx + dy * dy; };
export const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
export const angleTo = (ax, ay, bx, by) => Math.atan2(by - ay, bx - ax);
export const angleDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
export const randRange = (rng, a, b) => a + (b - a) * rng();
export const pick = (arr, rng = Math.random) => arr[Math.floor(rng() * arr.length) % arr.length];
export const fmt = (n) => Math.round(n).toLocaleString('en-US');

export function escapeHTML(str) {
  return String(str ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// ------------------------------------------------------------
// Deterministic RNG + noise
// ------------------------------------------------------------
export function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hash2(ix, iy, seed = 0) {
  let h = Math.imul(ix | 0, 374761393) + Math.imul(iy | 0, 668265263) + Math.imul(seed | 0, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

export function hashStr(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

function vnoise(x, y, seed) {
  const ix = Math.floor(x), iy = Math.floor(y);
  let fx = x - ix, fy = y - iy;
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy, seed), b = hash2(ix + 1, iy, seed);
  const c = hash2(ix, iy + 1, seed), d = hash2(ix + 1, iy + 1, seed);
  return lerp(lerp(a, b, fx), lerp(c, d, fx), fy);
}

// fractal Brownian motion, returns 0..1
export function fbm(x, y, seed = 0, oct = 3) {
  let sum = 0, amp = 0.5, norm = 0, fx = x, fy = y;
  for (let i = 0; i < oct; i++) {
    sum += vnoise(fx, fy, seed + i * 1013) * amp;
    norm += amp; amp *= 0.5; fx = fx * 2.03 + 11.7; fy = fy * 2.03 - 7.3;
  }
  return sum / norm;
}

export function noiseSigned(x, y, seed = 0, oct = 3) {
  return (fbm(x, y, seed, oct) - 0.5) * 2;
}

// ------------------------------------------------------------
// Biome fields
// ------------------------------------------------------------
export function biomeScores(x, y) {
  const n = noiseSigned(x * 0.00052 + 3.1, y * 0.00052 - 1.7, 733, 3) * 0.16
          + noiseSigned(x * 0.0018 - 2.2, y * 0.0018 + 4.4, 911, 2) * 0.055;
  const out = [];
  for (const b of BIOMES) {
    const dx = x - b.cx, dy = y - b.cy;
    const score = Math.sqrt(dx * dx + dy * dy) / b.radius + n;
    out.push({ b, score });
  }
  out.sort((p, q) => p.score - q.score);
  return out;
}

export function biomeAt(x, y) {
  return biomeScores(x, y)[0].b;
}

// Soft blend between the two closest biomes for terrain painting.
export function biomeBlend(x, y) {
  const s = biomeScores(x, y);
  const w1 = 1 / Math.pow(Math.max(0.06, s[0].score), 9);
  const w2 = 1 / Math.pow(Math.max(0.06, s[1].score), 9);
  return { a: s[0].b, b: s[1].b, mix: w1 / (w1 + w2) };
}

// ------------------------------------------------------------
// Color helpers
// ------------------------------------------------------------
export function hexToRgb(hex) {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map(c => c + c).join('') : h;
  const n = parseInt(full, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export function rgba(hex, a = 1) {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r},${g},${b},${a})`;
}
export function mixRgb(c1, c2, t) {
  return [Math.round(lerp(c1[0], c2[0], t)), Math.round(lerp(c1[1], c2[1], t)), Math.round(lerp(c1[2], c2[2], t))];
}

// ------------------------------------------------------------
// Formatting
// ------------------------------------------------------------
export function roman(n) {
  n = Math.max(1, Math.floor(n));
  const table = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
  let out = '';
  for (const [v, s] of table) { while (n >= v) { out += s; n -= v; } }
  return out;
}

export function romanLower(n) { return roman(n).toLowerCase(); }

// worldTime in seconds -> clock string + day number
export function clockInfo(worldTime) {
  const day = Math.floor(worldTime / 480) + 1;
  const hourF = (15.4 + ((worldTime % 480) / 480) * 24) % 24;
  const h = Math.floor(hourF), m = Math.floor((hourF - h) * 60);
  const phase = hourF >= 5 && hourF < 7.5 ? 'Dawn' : hourF >= 7.5 && hourF < 17 ? 'Day' : hourF >= 17 && hourF < 19.5 ? 'Dusk' : 'Night';
  return { day, hour: h, minute: m, hourF, phase, label: `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`, dayRoman: roman(day) };
}

// 0 = noon-ish, 1 = deep night; used for canvas tinting
export function nightFactor(worldTime) {
  const { hourF } = clockInfo(worldTime);
  if (hourF >= 20 || hourF < 5) return 1;
  if (hourF >= 18) return smoothstep(18, 20, hourF);
  if (hourF < 6.5) return 1 - smoothstep(5, 6.5, hourF);
  return 0.12 + 0.2 * smoothstep(17, 18, hourF) * (hourF < 18 ? 1 : 0);
}

// ------------------------------------------------------------
// Storage
// ------------------------------------------------------------
export const META_KEY = 'kurogane_meta_v2';
export const RUN_KEY = 'kurogane_run_v2';

export function defaultMeta() {
  return {
    version: 2, seed: WORLD.seed,
    deadIds: {}, harvested: {}, corpseTimes: {}, deadAt: {},
    consumedGrimoires: {}, discovered: { shrine_start: true }, claimedCamps: {}, claimedCampNames: {},
    remnants: [], carried: {}, extraCorpses: [],
    clanName: '', charactersLost: 0, cycles: 0,
    lastDeath: null, sound: true, bestLevel: 1,
    tombCount: 0,
  };
}

function safeParse(raw) { try { return raw ? JSON.parse(raw) : null; } catch { return null; } }

export function loadMeta() {
  const base = defaultMeta();
  const m = safeParse(localStorage.getItem(META_KEY));
  if (!m || typeof m !== 'object') return base;
  const merged = { ...base, ...m };
  for (const k of ['deadIds', 'harvested', 'corpseTimes', 'deadAt', 'consumedGrimoires', 'discovered', 'claimedCamps', 'claimedCampNames', 'carried']) {
    if (!merged[k] || typeof merged[k] !== 'object' || Array.isArray(merged[k])) merged[k] = {};
  }
  for (const k of ['remnants', 'extraCorpses']) if (!Array.isArray(merged[k])) merged[k] = [];
  return merged;
}
export function saveMeta(meta) {
  try { localStorage.setItem(META_KEY, JSON.stringify(meta)); } catch { /* quota / private mode */ }
}
export function loadRun() {
  const r = safeParse(localStorage.getItem(RUN_KEY));
  return r && typeof r === 'object' && (r.forge || r.build) && r.pos ? r : null;
}
export function saveRun(run) {
  if (!run) return;
  try { localStorage.setItem(RUN_KEY, JSON.stringify(run)); } catch { /* ignore */ }
}
export function clearRun() {
  try { localStorage.removeItem(RUN_KEY); } catch { /* ignore */ }
}

export function uid(prefix = 'u') {
  return `${prefix}_${Date.now().toString(36)}_${Math.floor(Math.random() * 1e8).toString(36)}`;
}

export function deepClone(obj) { return JSON.parse(JSON.stringify(obj)); }

export function formatCoins(n) { return fmt(n); }

// stable numeric seed from string + integer
export function seedFrom(...args) {
  let h = hashStr(args.map(String).join('|'));
  return h || 1;
}

// Rejection-free approximate bell distribution
export function bell(rng, mid = 0, spread = 1) {
  return mid + ((rng() + rng() + rng() + rng()) - 2) * 0.866 * spread;
}
