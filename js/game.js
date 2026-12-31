// ============================================================
// KUROGANE NO IKAI — game orchestration, systems & UI
// ============================================================
import {
  WORLD, PART_INFO, PART_ORDER, RELIC_INFO, BIOMES, LINEAGES, GRAFTS, MUTATIONS, CALLINGS, BREATHS,
  CUSTOM_CADENCES, CUSTOM_ELEMENTS, CUSTOM_FORMS, makeForgeBreath, GRIMOIRES, SMITHS, RECIPES,
  ENEMY_TYPES, ELITES, BOSSES, PETS, POIS, CAMP_DEFS, ORE_NODES, CODEX, RUMORS, NAME_PARTS, TIPS,
} from './data.js';
import {
  TAU, clamp, lerp, dist, dist2, angleTo, angleDiff, pick, fmt, escapeHTML, mulberry32, hash2, hashStr,
  seedFrom, roman, clockInfo, nightFactor, loadMeta, saveMeta, loadRun, saveRun, clearRun, uid, biomeAt, rgba,
} from './utils.js';
import { sound } from './audio.js';
import { drawTitleScene } from './title-art.js';
import { drawVesselPreview } from './preview-art.js';
import { drawPlayerTop, drawPetTop, drawEnemyTop } from './combat-art.js';
import { WorldTerrain, collectScenery, drawDecor } from './terrain.js';

// ------------------------------------------------------------
// Shorthands & DOM
// ------------------------------------------------------------
const $ = (id) => document.getElementById(id);
const PI = Math.PI;
const CELL = 520;           // wander-spawn cell size
const SPAWN_RADIUS = 2;     // cells around the player (5x5)
const XP_NEED = (lv) => 55 + (lv - 1) * 48;

const SCREENS = {
  title: $('titleScreen'),
  create: $('createScreen'),
  game: $('gameLayer'),
  death: $('deathScreen'),
};

// ------------------------------------------------------------
// Global state
// ------------------------------------------------------------
let meta = loadMeta();
let savedRun = loadRun();
let lastRunInfo = null;
let run = null;           // serialisable run state
let build = null;         // resolved build objects
let stats = null;         // derived stats
let screenName = 'title';
let animT = 0;

const G = {
  player: {
    x: 1500, y: 3090, aim: -PI / 2, moving: false, walkT: 0, swing: null, dodgeTimer: 0, dodgeDx: 0, dodgeDy: 0,
    castGlow: 0, statuses: {}, lastDir: 1, lastHitBy: null, build: null, invuln: 0,
  },
  cam: { x: 1500, y: 3090, zoom: 1, shake: 0 },
  view: { w: 1280, h: 720, dpr: 1 },
  world: new WorldTerrain(),
  enemies: [], projectiles: [], waves: [], effects: [], texts: [], telegraphs: [], timers: [], pets: [],
  keys: {}, mouse: { x: 0, y: 0, down: false, active: false },
  cd: { attack: 0, secret: 0, magic: 0, breath: 0, flask: 0, dodge: 0, beast: 0, potion: 0 },
  cells: new Map(),          // cellKey -> array of enemy refs
  seenCells: new Map(),
  interact: null, holdT: 0, holdKey: '',
  modal: null,
  paused: false,
  state: 'title',
  biomeId: null,
  areaTimer: 0,
  hurtT: 0,
  levelFlash: 0,
  events: { next: 120, active: null, timer: 0, count: 0 },
  whispers: new Set(),
  discoveredThisRun: new Set(),
  hintTimer: 0,
  faintedToast: false,
  aimFromMouse: 0,
  flashMsg: '',
  lastTile: '',
  boss: null,
  bloodMoon: false,
  flags: { lastLevel: 1 },
  touch: { mx: 0, my: 0, attack: false, interact: false, enabled: false, lastMouse: -999 },
  gameTime: 0,
  statTick: 0,
  lastFrame: 0,
  tooltip: null,
  smithTab: null,
  pet: null, petSpawned: false,
  counters: {}, combatTimer: 0, lastCell: '',
  hudGhost: 1, hudSlow: 0, saveT: 0, lastWhisper: -99, weather: [],
  discoveredCells: 0, bossWarned: null, touchJoy: null,
};

const DEFAULT_FORGE = {
  name: 'Rin Kurosawa', lineageId: 'oni', graftId: 'none', mutationId: 'none', callingId: 'ronin',
  breathId: 'crimson', custom: { cadence: 'flowing', element: 'ember', form: 'katana' }, step: 0,
};
let forge = { ...DEFAULT_FORGE, custom: { ...DEFAULT_FORGE.custom } };

const BIOME_ENEMIES = {
  steppe: ['ronin', 'marauder'], crystal: ['stagl', 'seraph'], sakura: ['wraith', 'ronin'],
  mire: ['priest', 'amalgam'], void: ['witness', 'wraith'], caldera: ['drake', 'seraph'],
};
const BIOME_TIER = { steppe: 0, crystal: 1, sakura: 1, mire: 2, void: 2, caldera: 3 };

// ------------------------------------------------------------
// Small helpers
// ------------------------------------------------------------
function icon(name, cls = 'ico') { return `<svg class="${cls}"><use href="#i-${name}"/></svg>`; }
function fmtTime(sec) {
  sec = Math.max(0, Math.floor(sec));
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  return h > 0 ? `${h}h ${String(m).padStart(2, '0')}m` : `${m}m ${String(s).padStart(2, '0')}s`;
}
function toast(msg, kind = '') {
  const root = $('toastRoot');
  const el = document.createElement('div');
  el.className = `toast ${kind}`;
  el.innerHTML = msg;
  root.appendChild(el);
  while (root.children.length > 4) root.removeChild(root.firstChild);
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 420); }, 2600);
}
function feed(msg, kind = '') {
  const root = $('hudFeed');
  if (!root) return;
  const el = document.createElement('div');
  el.className = `feed-item ${kind}`;
  el.innerHTML = msg;
  root.appendChild(el);
  while (root.children.length > 5) root.removeChild(root.firstChild);
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 500); }, 4600);
}
function floatText(x, y, text, color = '#f4e8d6', big = false) {
  G.texts.push({ x, y, text, color, big, t: 0, dur: big ? 1.1 : 0.85, ox: (Math.random() - 0.5) * 22 });
  if (G.texts.length > 70) G.texts.shift();
}
function shake(amount) { G.cam.shake = Math.min(26, Math.max(G.cam.shake, amount)); }
function nowSec() { return animT; }

function setSoundUI() {
  const btn = document.querySelector('[data-action="toggle-sound"]');
  if (!btn) return;
  const on = sound.enabled;
  btn.innerHTML = `<svg class="ico"><use href="#i-${on ? 'sound' : 'mute'}"/></svg>`;
  btn.classList.toggle('off', !on);
}

function toggleSound() {
  sound.init();
  sound.setEnabled(!sound.enabled);
  meta.sound = sound.enabled;
  saveMeta(meta);
  setSoundUI();
  toast(sound.enabled ? 'Sound resumed.' : 'Sound muted.', 'quiet');
}

// ============================================================
// TITLE SCREEN
// ============================================================
function updateTitleMeta() {
  const cycle = meta.cycles + 1;
  $('cycleCount').textContent = roman(cycle);
  $('createCycle').textContent = roman(cycle);
  const note = $('cycleNote'), statsEl = $('cycleStats');
  const remains = meta.extraCorpses.filter(c => !meta.harvested[c.uid]).length;
  if (meta.lastDeath) {
    const ld = meta.lastDeath;
    note.innerHTML = `Cycle <b>${roman(ld.cycle + 1)}</b> opens. <b>${escapeHTML(ld.name)}</b> fell to <b>${escapeHTML(ld.killer || ld.cause || 'the Ikai')}</b>${ld.level ? ` at Lv. ${ld.level}` : ''}. ${remains} ${remains === 1 ? 'remains wait' : 'remains wait'} in the ash.`;
  } else {
    note.textContent = 'No remains yet. The soil is patient.';
  }
  const chips = [];
  chips.push(`<span><b>${meta.charactersLost}</b> vessels lost</span>`);
  chips.push(`<span><b>${remains}</b> unharvested remains</span>`);
  chips.push(`<span><b>${meta.bestLevel || 1}</b> highest level</span>`);
  if (meta.clanName) chips.push(`<span class="clan-chip">Banner: <b>${escapeHTML(meta.clanName)}</b></span>`);
  statsEl.innerHTML = chips.join('');

  const cont = $('btnContinue');
  if (savedRun) {
    cont.hidden = false;
    const c = CALLINGS.find(x => x.id === savedRun.forge?.callingId);
    $('continueSub').textContent = `Lv. ${savedRun.level || 1} · ${c ? c.name : 'Vessel'}`;
  } else cont.hidden = true;
}

function showScreen(name) {
  screenName = name;
  for (const k of Object.keys(SCREENS)) SCREENS[k].classList.toggle('hidden', k !== name);
  document.body.dataset.screen = name;
  if (name === 'title') {
    G.state = 'title';
    sound.setMood('title');
    updateTitleMeta();
  } else if (name === 'create') {
    G.state = 'create';
    sound.setMood('create');
    $('createCycle').textContent = roman(meta.cycles + 1);
    forge.step = 0;
    renderForgeStep();
  } else if (name === 'game') {
    G.state = 'playing';
    sound.setMood('game');
  } else if (name === 'death') {
    G.state = 'dead';
    sound.setMood('death');
  }
}

// ============================================================
// MODAL SYSTEM
// ============================================================
function openModal(html, type, cls = '') {
  const root = $('modalRoot');
  root.innerHTML = `<div class="modal-backdrop" data-backdrop="${type}"><div class="modal ${cls}" role="dialog" aria-modal="true">${html}</div></div>`;
  root.classList.add('open');
  G.modal = { type };
  if (screenName === 'game') G.paused = true;
  document.body.classList.add('modal-open');
}
function closeModal() {
  const root = $('modalRoot');
  root.innerHTML = '';
  root.classList.remove('open');
  G.modal = null;
  if (screenName === 'game') G.paused = false;
  document.body.classList.remove('modal-open');
  if (G.state === 'playing') sound.sfx('ui');
}
function modalHeader(kicker, title, jp = '') {
  return `<div class="modal-head"><div><span class="modal-kicker">${kicker}</span><h3 class="modal-title">${title}</h3></div>${jp ? `<span class="modal-jp">${jp}</span>` : ''}<button class="modal-close" data-action="close-modal" aria-label="Close">×</button></div>`;
}

function openBible() {
  const tabs = CODEX.map((c, i) => `<button class="bible-tab ${i === 0 ? 'active' : ''}" data-action="bible-tab" data-idx="${i}"><span>${c.kicker}</span>${c.title}</button>`).join('');
  const panes = CODEX.map((c, i) => `
    <article class="bible-pane ${i === 0 ? 'active' : ''}" data-pane="${i}">
      <div class="bible-pane-head"><span class="kicker">${c.kicker}</span><h4>${c.title}</h4><span class="bible-jp">${c.jp}</span></div>
      ${c.body.map(p => `<p>${p}</p>`).join('')}
      <ul class="bible-bullets">${c.bullets.map(b => `<li>${b}</li>`).join('')}</ul>
    </article>`).join('');
  openModal(`${modalHeader('THE IKAI ARCHIVE', 'World Bible', '世界聖典')}
    <div class="bible-layout"><nav class="bible-tabs">${tabs}</nav><div class="bible-content">${panes}</div></div>`, 'bible', 'modal-bible');
}
function openControls() {
  const rows = [
    ['Move', 'W A S D', 'Arrow keys work too.'],
    ['Strike', 'LMB', 'Hold to keep swinging. Builds Lung Rhythm on hit.'],
    ['Breathing Art', 'RMB', 'Spends Lung Rhythm. Martial, wide, reliable.'],
    ['Dodge', 'Space', 'Invulnerable mid-step. Costs Stamina.'],
    ['Secret Art', 'Q', 'Spends Life and Sanity. Ruinous.'],
    ['Magic', 'F', 'Spends Mana. Ranged and repeatable.'],
    ['Flask', 'R', 'Restores Life. Refill at shrines and lanterns.'],
    ['Interact / Harvest', 'E', 'Tap to interact. Hold beside corpses, remains and ore.'],
    ['Command Beast', 'G', 'Unleash your bonded beast’s ability.'],
    ['Mount / Dismount', 'H', 'Available with the Dusk Strider.'],
    ['Map', 'M', 'Only places you have walked are marked.'],
    ['Vessel Sheet', 'Tab', 'Attributes, gear and oaths.'],
    ['Menu', 'Esc', 'Pause, save or abandon the cycle.'],
  ];
  openModal(`${modalHeader('THE RULES OF SURVIVAL', 'Controls', '操作')}
    <div class="controls-grid">${rows.map(([k, key, d]) => `<div class="control-row"><div class="control-key"><kbd>${key}</kbd></div><div><b>${k}</b><p>${d}</p></div></div>`).join('')}</div>
    <div class="modal-note">No quest markers. No respawns. Follow smoke, lanterns and whispers. On a touch screen, use the joystick and the action buttons.</div>`, 'controls', 'modal-controls');
}
function openPause() {
  const c = CALLINGS.find(x => x.id === run?.forge?.callingId);
  const bm = G.bloodMoon ? ' · <b class="red">Blood Moon</b>' : '';
  openModal(`${modalHeader('THE CYCLE WAITS', 'Paused', '休止')}
    <div class="pause-summary"><div><b>${escapeHTML(run?.forge?.name || 'Vessel')}</b><span>Lv. ${run?.level || 1} ${c ? c.name : ''}${bm}</span></div><div class="pause-meta"><span>${fmt(meta.worldTime)} in the Ikai</span><span>${fmtTime(run?.playTime || 0)} this life</span></div></div>
    <div class="pause-grid">
      <button class="menu-btn" data-action="resume"><b>Resume</b><small>Return to the ash</small></button>
      <button class="menu-btn" data-action="open-vessel"><b>Vessel Sheet</b><small>Attributes & gear</small></button>
      <button class="menu-btn" data-action="open-map"><b>Map</b><small>What you have walked</small></button>
      <button class="menu-btn" data-action="open-bible"><b>World Bible</b><small>The laws of the Ikai</small></button>
      <button class="menu-btn" data-action="open-controls"><b>Controls</b><small>Keys & survival</small></button>
      <button class="menu-btn" data-action="toggle-sound"><b>${sound.enabled ? 'Mute Sound' : 'Unmute Sound'}</b><small>Drone & steel</small></button>
      <button class="menu-btn" data-action="save-title"><b>Save & Return to Title</b><small>Your vessel endures</small></button>
      <button class="menu-btn danger" data-action="abandon-run"><b>Abandon This Vessel</b><small>Surrender to the cycle — permanent</small></button>
    </div>
    <div class="modal-note">The world is saved continuously. Returning to the title does not end your run.</div>`, 'pause', 'modal-pause');
}

// ============================================================
// CHARACTER FORGE — build resolution
// ============================================================
function forgeBuild(f) {
  const lineage = LINEAGES.find(l => l.id === f.lineageId) || LINEAGES[0];
  const graft = GRAFTS.find(g => g.id === f.graftId) || null;
  const mutation = MUTATIONS.find(m => m.id === f.mutationId) || null;
  const calling = CALLINGS.find(c => c.id === f.callingId) || CALLINGS[0];
  let breath;
  if (f.breathId === 'custom') breath = makeForgeBreath(f.custom.cadence, f.custom.element, f.custom.form);
  else breath = BREATHS.find(b => b.id === f.breathId) || BREATHS[0];
  return { lineage, graft, mutation, calling, breath };
}

function forgeWeapon(b) {
  const call = b.calling;
  if (b.breath.id === 'custom') {
    const formId = b.breath.forge?.form || 'katana';
    const base = {
      katana: { name: 'Forge-Folded Katana', type: 'katana', dmg: 17, interval: 0.44, range: 100, arc: 1.95, passive: 'none' },
      fists: { name: 'Forge-Bound Knuckles', type: 'fists', dmg: 9.5, interval: 0.25, range: 76, arc: 1.5, passive: 'none' },
      chain: { name: 'Forge-Linked Chain', type: 'chain', dmg: 20, interval: 0.56, range: 142, arc: 0.82, passive: 'none' },
      twin: { name: 'Forge-Ground Twin Fangs', type: 'daggers', dmg: 8.5, interval: 0.22, range: 84, arc: 1.6, passive: 'none' },
    }[formId] || null;
    if (base) return { uid: 'start', id: 'start', ...base, color: call.weapon.color, rarity: 'common', passiveDesc: '', hone: 0 };
  }
  const w = call.weapon;
  return {
    uid: 'start', id: 'start', name: w.name, type: w.type, dmg: w.dmg, interval: w.interval, range: w.range, arc: w.arc,
    color: w.color, passive: w.passive || 'none', passiveDesc: '', rarity: 'common', hone: 0,
  };
}

function baseAttrs(b) {
  const a = { mig: 6, agi: 6, spi: 6, res: 6 };
  for (const src of [b.lineage, b.graft, b.mutation, b.calling]) {
    if (src?.attrs) for (const k of ['mig', 'agi', 'spi', 'res']) a[k] += src.attrs[k] || 0;
  }
  return a;
}

function computeStats(b, r) {
  const attrs = baseAttrs(b);
  const mods = {
    hp: 0, mana: 0, stamina: 0, dmgPct: 0, armorPct: 0, movePct: 0, crit: 0, lifesteal: 0, flaskPct: 0,
    secretPct: 0, dodgeCost: 1, thorns: 0, statusOnHit: null, sanityRegen: 0, staminaRegen: 0, everyFifth: false, dodgeNova: 0,
  };
  const addMods = (m) => {
    if (!m) return;
    for (const k of ['hp', 'mana', 'stamina', 'dmgPct', 'armorPct', 'movePct', 'crit', 'lifesteal', 'flaskPct', 'secretPct', 'thorns', 'sanityRegen', 'staminaRegen', 'dodgeNova']) {
      if (typeof m[k] === 'number') mods[k] += m[k];
    }
    if (m.dodgeCost) mods.dodgeCost *= m.dodgeCost;
    if (m.statusOnHit) mods.statusOnHit = m.statusOnHit;
    if (m.everyFifth) mods.everyFifth = true;
  };
  addMods(b.lineage.mods); addMods(b.graft?.mods); addMods(b.mutation?.mods); addMods(b.calling.mods); addMods(b.breath.mods);
  let grimoire = null, secret = b.calling.secret, secretClass = null, classGlyph = b.calling.glyph;
  let armor = null;
  if (r) {
    if (r.grimoire) {
      grimoire = GRIMOIRES.find(g => g.id === r.grimoire) || null;
      if (grimoire) { addMods(grimoire.effects); secret = grimoire.secret; secretClass = grimoire.secretClass; classGlyph = grimoire.classGlyph; }
    }
    armor = getArmor(r);
    if (armor) { addMods(armor.mods); mods.armorPct += (armor.hone || 0) * 0.015; }
    for (const k of Object.keys(r.attuned || {})) if (r.attuned[k]) mods.mana += 8;
    if (r.pet?.barding) mods.armorPct += 0.02;
  }
  const maxHp = Math.max(40, Math.round(68 + attrs.res * 3 + attrs.mig * 2 + mods.hp));
  const maxMana = Math.max(20, Math.round(58 + attrs.spi * 6 + mods.mana));
  const maxStamina = Math.max(40, Math.round(78 + attrs.agi * 3 + mods.stamina));
  const maxSanity = 100;
  const crit = clamp(0.05 + attrs.agi * 0.004 + mods.crit, 0, 0.6);
  mods.armorPct = clamp(mods.armorPct, 0, 0.62);
  return {
    attrs, mods, maxHp, maxMana, maxStamina, maxSanity, crit, grimoire, secret, secretClass, classGlyph,
    moveSpeed: 236 * (1 + mods.movePct),
    flaskHealPct: 0.42 * (1 + mods.flaskPct),
    secretDmg: 1 + mods.secretPct + (r ? 0.04 * ((r.level || 1) - 1) : 0),
    artDmg: 1 + (r ? 0.04 * ((r.level || 1) - 1) : 0),
    weaponDamage(w, level = 1) {
      if (!w) return 0;
      return w.dmg * (1 + 0.1 * (w.hone || 0)) * (1 + mods.dmgPct) * (1 + 0.04 * (level - 1));
    },
  };
}

function getWeapon(r = run) {
  if (!r || !r.armory?.length) return null;
  return r.armory.find(w => w.uid === r.weaponUid) || r.armory[0];
}
function getArmor(r = run) {
  if (!r || !r.armorUid || !r.armors) return null;
  return r.armors.find(a => a.uid === r.armorUid) || null;
}

// ------------------------------------------------------------
// Forge UI
// ------------------------------------------------------------
function choiceCard(group, item, selected, cls, body, glyphColor) {
  return `<button class="choice-card ${cls} ${selected ? 'selected' : ''}" data-pick="${group}" data-id="${item.id}" style="--accent:${glyphColor || '#d7b26a'}">
    ${body}
  </button>`;
}

function renderForgeStep() {
  const step = forge.step;
  document.querySelectorAll('.step-tab').forEach(t => t.classList.toggle('active', Number(t.dataset.step) === step));
  const title = $('createStepTitle'), desc = $('createStepDesc'), kicker = $('createKicker'), tip = $('createTip'), body = $('createStepBody');
  let html = '';
  if (step === 0) {
    kicker.textContent = `THE RITE OF ENTRY · ${roman(meta.cycles + 1)}`;
    title.textContent = 'Choose your blood.';
    desc.textContent = 'Six lineages endure in the Ikai. Splice a graft and a mutation to forge a lineage that has never existed.';
    tip.textContent = '222 lineages are possible: 6 purebloods and 216 spliced grafts. Every boon carries a burden.';
    html += `<div class="forge-section-label"><span>PUREBLOOD OR GRAFTED LINEAGE</span><em>6 base · 6 grafts · 6 mutations</em></div>`;
    html += `<div class="lineage-grid">` + LINEAGES.map(l => choiceCard('lineage', l, forge.lineageId === l.id, 'line-card', `
      <span class="choice-glyph">${l.glyph}</span>
      <span class="choice-body"><span class="choice-top"><b>${l.name}</b><em>${l.jp}</em></span><span class="choice-desc">${l.desc}</span>
      <span class="choice-boons"><i class="boon">${l.boon}</i><i class="burden">${l.burden}</i></span></span>`, l.color)).join('') + `</div>`;
    html += `<div class="forge-splice">
      <div class="splice-row"><div class="splice-label"><span>GRAFT</span><small>Borrowed ancestry from a dead house.</small></div>
        <div class="pill-row">
          <button class="pill ${forge.graftId === 'none' ? 'selected' : ''}" data-pick="graft" data-id="none">No Graft<small>Pure blood</small></button>
          ${GRAFTS.map(g => `<button class="pill ${forge.graftId === g.id ? 'selected' : ''}" data-pick="graft" data-id="${g.id}" style="--accent:${g.color}"><b>${g.glyph}</b> ${g.name}<small>${g.boon}</small></button>`).join('')}
        </div>
      </div>
      <div class="splice-row"><div class="splice-label"><span>MUTATION</span><small>What the Ikai grew inside you.</small></div>
        <div class="pill-row">
          <button class="pill ${forge.mutationId === 'none' ? 'selected' : ''}" data-pick="mutation" data-id="none">Unmarked<small>Flesh unchanged</small></button>
          ${MUTATIONS.map(m => `<button class="pill ${forge.mutationId === m.id ? 'selected' : ''}" data-pick="mutation" data-id="${m.id}" style="--accent:${m.color}"><b>${m.glyph}</b> ${m.name}<small>${m.boon}</small></button>`).join('')}
        </div>
      </div>
    </div>`;
  } else if (step === 1) {
    kicker.textContent = `THE RITE OF ENTRY · ${roman(meta.cycles + 1)}`;
    title.textContent = 'Name your calling.';
    desc.textContent = 'Six paths of violence. Each carries a Weapon, a Secret Art and a Scripture of Magic.';
    tip.textContent = 'Weapon type changes your reach, rhythm and arc. Read the burden before you fall in love.';
    html += `<div class="calling-grid">` + CALLINGS.map(c => choiceCard('calling', c, forge.callingId === c.id, 'call-card', `
      <span class="choice-glyph">${c.glyph}</span>
      <span class="choice-body">
        <span class="choice-top"><b>${c.name}</b><em>${c.jp}</em></span>
        <span class="choice-role">${c.role.toUpperCase()} · ${c.weapon.name.toUpperCase()}</span>
        <span class="choice-desc">${c.desc}</span>
        <span class="call-stats">
          <i>MIG <b>${c.attrs.mig}</b></i><i>AGI <b>${c.attrs.agi}</b></i><i>SPI <b>${c.attrs.spi}</b></i><i>RES <b>${c.attrs.res}</b></i>
        </span>
        <span class="call-kit"><i>${c.secret.glyph} ${c.secret.name}</i><i>${c.magic.glyph} ${c.magic.name}</i></span>
      </span>`, c.color)).join('') + `</div>`;
  } else {
    kicker.textContent = `THE RITE OF ENTRY · ${roman(meta.cycles + 1)}`;
    title.textContent = 'Take your first breath.';
    desc.textContent = 'Choose one of four breathing styles, or forge a never-before-seen cadence, element and form.';
    tip.textContent = 'Lung Rhythm is built by striking and moving. Your Breathing Art spends it.';
    html += `<div class="breath-grid">` + BREATHS.map(b => choiceCard('breath', b, forge.breathId === b.id, 'breath-card', `
      <span class="choice-glyph">${b.glyph}</span>
      <span class="choice-body"><span class="choice-top"><b>${b.name}</b><em>${b.jp}</em></span>
      <span class="choice-role">${b.cadence.toUpperCase()} · ${b.element.toUpperCase()}</span>
      <span class="choice-desc">${b.desc}</span>
      <span class="choice-boons"><i class="boon">${b.passive}</i><i class="art">${b.art.name} — ${b.art.desc}</i></span></span>`, b.color)).join('');
    html += choiceCard('breath', { id: 'custom' }, forge.breathId === 'custom', 'breath-card custom', `
      <span class="choice-glyph">創</span>
      <span class="choice-body"><span class="choice-top"><b>Forge a New Breath</b><em>創流</em></span>
      <span class="choice-role">CUSTOM CADENCE · ELEMENT · FORM</span>
      <span class="choice-desc">Splice a cadence, an element and a weapon form into a breathing style that has never existed.</span>
      <span class="choice-boons"><i class="boon">Forge the 37th style</i><i class="art">Any cadence · any element · any form</i></span></span>`, '#f1d7a2');
    html += `</div>`;
    if (forge.breathId === 'custom') {
      const fb = forgeBuild(forge);
      html += `<div class="custom-builder">
        <div class="custom-builder-head"><span class="kicker">THE FORGE BREATH</span><b style="color:${fb.breath.color}">${fb.breath.name}</b><em>${fb.breath.style}</em></div>
        <div class="custom-group"><label>CADENCE <small>shape of the art</small></label><div class="pill-row small">
          ${CUSTOM_CADENCES.map(c => `<button class="pill ${forge.custom.cadence === c.id ? 'selected' : ''}" data-pick="cadence" data-id="${c.id}"><b>${c.name}</b><small>${c.word} · ${c.dmg} dmg · ${c.kind} · ${c.cost} LR</small></button>`).join('')}
        </div></div>
        <div class="custom-group"><label>ELEMENT <small>what it leaves behind</small></label><div class="pill-row small">
          ${CUSTOM_ELEMENTS.map(e => `<button class="pill ${forge.custom.element === e.id ? 'selected' : ''}" data-pick="element" data-id="${e.id}" style="--accent:${e.color}"><b>${e.name}</b><small>${e.desc}</small></button>`).join('')}
        </div></div>
        <div class="custom-group"><label>FORM <small>the body that wields it</small></label><div class="pill-row small">
          ${CUSTOM_FORMS.map(f => `<button class="pill ${forge.custom.form === f.id ? 'selected' : ''}" data-pick="form" data-id="${f.id}"><b>${f.glyph} ${f.name}</b><small>${f.passive}</small></button>`).join('')}
        </div></div>
      </div>`;
    }
  }
  body.innerHTML = html;
  updateForgeUI();
}

function updateForgeUI() {
  const b = forgeBuild(forge);
  const st = computeStats(b, null);
  const name = (forge.name || '').trim() || 'Unnamed Vessel';
  $('previewName').textContent = name;
  if (document.activeElement !== $('charName')) $('charName').value = forge.name;
  $('previewEpithet').textContent = b.lineage.epithet + (b.graft ? ` · ${b.graft.adj}` : '');
  $('previewVesselNo').textContent = `VESSEL ${roman(216 + ((hashStr(b.lineage.id + b.graft?.id + b.mutation?.id + b.calling.id) % 216) + 1))}`;
  $('previewType').textContent = `${b.lineage.short.toUpperCase()}-BLOODED · ${b.calling.name.toUpperCase()}${b.breath.id === 'custom' ? ' · FORGED BREATH' : ''}`;
  const attrs = [['MIG', 'Might', st.attrs.mig], ['AGI', 'Agility', st.attrs.agi], ['SPI', 'Spirit', st.attrs.spi], ['RES', 'Resolve', st.attrs.res]];
  $('previewAttrs').innerHTML = attrs.map(([k, n, v]) => `<div class="attr-row"><span class="attr-key">${k}</span><span class="attr-name">${n}</span><b>${v}</b><span class="attr-bar"><i style="width:${clamp(v / 22 * 100, 6, 100)}%"></i></span></div>`).join('')
    + `<div class="attr-derived"><span>Life <b>${st.maxHp}</b></span><span>Mana <b>${st.maxMana}</b></span><span>Stamina <b>${st.maxStamina}</b></span><span>Crit <b>${Math.round(st.crit * 100)}%</b></span></div>`;
  const w = forgeWeapon(b);
  const art = b.breath.art, secret = b.calling.secret, magic = b.calling.magic;
  $('previewKit').innerHTML = `
    <div class="kit-row"><span>ARMAMENT</span><b>${w.name}</b><small>${Math.round(w.dmg)} dmg · ${w.interval}s · reach ${w.range}</small></div>
    <div class="kit-row" style="--accent:${b.breath.color}"><span>BREATHING ART</span><b>${art.name} <em>${art.jp}</em></b><small>${art.dmg} dmg · ${art.cost} Lung Rhythm · ${art.cd}s</small></div>
    <div class="kit-row" style="--accent:${secret.color}"><span>SECRET ART</span><b>${secret.name} <em>${secret.jp}</em></b><small>${secret.dmg} dmg · costs ${Math.round((secret.cost.hpPct || 0) * 100)}% Life${secret.cost.sanity ? ` & ${secret.cost.sanity} Sanity` : ''}</small></div>
    <div class="kit-row" style="--accent:${magic.color}"><span>MAGIC</span><b>${magic.name} <em>${magic.jp}</em></b><small>${magic.dmg} dmg · ${magic.cost.mana} Mana · ${magic.cd}s</small></div>`;
  const last = forge.step === 2;
  const labels = ['Next: Calling', 'Next: Breath', 'Enter the Ikai'];
  $('btnNextStep').innerHTML = `${labels[forge.step]} ${last ? '<svg class="ico"><use href="#i-check"/></svg>' : '<svg class="ico"><use href="#i-arrow"/></svg>'}`;
  $('btnNextStepM').textContent = labels[forge.step];
  $('btnPrevStep').style.visibility = forge.step === 0 ? 'hidden' : 'visible';
  $('btnPrevStepM').style.visibility = forge.step === 0 ? 'hidden' : 'visible';
}

function forgeChangeStep(dir) {
  if (dir > 0 && forge.step === 2) { beginRunFromForge(); return; }
  forge.step = clamp(forge.step + dir, 0, 2);
  sound.sfx('ui');
  renderForgeStep();
  $('createStepBody').scrollTop = 0;
}

function randomVesselName() {
  const r = Math.random;
  return `${pick(NAME_PARTS.first, r)} ${pick(NAME_PARTS.last, r)}`;
}
function randomClanName() {
  const r = Math.random;
  return `${pick(NAME_PARTS.clanPrefix, r)} ${pick(NAME_PARTS.clanSuffix, r)}`;
}

// ============================================================
// RUN STATE & BUILD HYDRATION
// ============================================================
function cloneForge(f) {
  return {
    name: f.name || 'Nameless Vessel', lineageId: f.lineageId, graftId: f.graftId || 'none', mutationId: f.mutationId || 'none',
    callingId: f.callingId, breathId: f.breathId, custom: { cadence: f.custom?.cadence || 'flowing', element: f.custom?.element || 'ember', form: f.custom?.form || 'katana' },
    step: 0,
  };
}

function createRun(f) {
  const clean = cloneForge(f);
  const fb = forgeBuild(clean);
  const weapon = forgeWeapon(fb);
  const r = {
    version: 2, forge: clean, hp: 1, mana: 1, stamina: 1, sanity: 100, level: 1, xp: 0, coins: 25,
    flasks: 3, flasksMax: 3, lung: 0, fifth: 0, visited: {},
    parts: { core: 0, bone: 0, chitin: 0, blood: 0, eye: 0, tendon: 0, ore: 0 }, relics: {},
    grimoire: null, forged: {}, pet: null,
    armory: [weapon], weaponUid: weapon.uid, armors: [], armorUid: null,
    attuned: {}, clan: '', pos: { x: 1500, y: 3092 },
    kills: 0, bossKills: 0, harvests: 0, tamed: 0, campsClaimed: 0, playTime: 0,
  };
  const st = computeStats(fb, r);
  r.hp = st.maxHp; r.mana = st.maxMana; r.stamina = st.maxStamina; r.sanity = st.maxSanity;
  return r;
}

function hydrateRun(r) {
  const base = createRun(r.forge || cloneForge(DEFAULT_FORGE));
  const out = Object.assign(base, r);
  out.forge = cloneForge(r.forge || cloneForge(DEFAULT_FORGE));
  out.parts = Object.assign({ core: 0, bone: 0, chitin: 0, blood: 0, eye: 0, tendon: 0, ore: 0 }, r.parts || {});
  out.relics = Object.assign({}, r.relics || {});
  out.forged = Object.assign({}, r.forged || {});
  out.attuned = Object.assign({}, r.attuned || {});
  out.armory = Array.isArray(r.armory) && r.armory.length ? r.armory : base.armory;
  out.armors = Array.isArray(r.armors) ? r.armors : [];
  if (!out.armory.some(w => w.uid === out.weaponUid)) out.weaponUid = out.armory[0].uid;
  if (out.armorUid && !out.armors.some(a => a.uid === out.armorUid)) out.armorUid = null;
  out.pos = out.pos && Number.isFinite(out.pos.x) ? out.pos : { x: 1500, y: 3092 };
  const fb = forgeBuild(out.forge);
  const st = computeStats(fb, out);
  out.hp = clamp(Number(out.hp) || st.maxHp, 1, st.maxHp);
  out.mana = clamp(Number(out.mana) ?? st.maxMana, 0, st.maxMana);
  out.stamina = clamp(Number(out.stamina) ?? st.maxStamina, 0, st.maxStamina);
  out.sanity = clamp(Number(out.sanity) ?? st.maxSanity, 0, st.maxSanity);
  out.lung = clamp(Number(out.lung) || 0, 0, 100);
  out.visited = out.visited && typeof out.visited === 'object' && !Array.isArray(out.visited) ? out.visited : {};
  out.pet = out.pet && out.pet.kind ? out.pet : null;
  if (out.pet) { out.pet.fainted = Number(out.pet.fainted) || 0; out.pet.xp = Number(out.pet.xp) || 0; out.pet.level = Math.max(1, Number(out.pet.level) || 1); }
  return out;
}

function refreshDerived(keepRatio = true) {
  if (!run) return;
  const oldHp = stats?.maxHp || 1, oldMana = stats?.maxMana || 1, oldSta = stats?.maxStamina || 1;
  build = forgeBuild(run.forge);
  stats = computeStats(build, run);
  run.hp = Math.min(run.hp, stats.maxHp);
  run.mana = Math.min(run.mana, stats.maxMana);
  run.stamina = Math.min(run.stamina, stats.maxStamina);
  run.sanity = Math.min(run.sanity, stats.maxSanity);
  if (G.player) { G.player.build = build; G.player.weaponType = getWeapon()?.type || build.calling.weapon.type; }
}

function syncRun() {
  if (!run) return;
  run.pos.x = Math.round(G.player.x); run.pos.y = Math.round(G.player.y);
}
function persist(saveRunNow = true) {
  saveMeta(meta);
  if (run && saveRunNow) { syncRun(); saveRun(run); }
}

function beginRunFromForge() {
  sound.init();
  run = createRun(forge);
  lastRunInfo = null;
  startRun();
}

function continueSavedRun() {
  if (!savedRun) return;
  sound.init();
  run = hydrateRun(savedRun);
  startRun();
}

function startRun() {
  refreshDerived();
  const p = G.player;
  p.x = run.pos.x; p.y = run.pos.y;
  p.aim = -PI / 2; p.moving = false; p.walkT = 0; p.swing = null; p.dodgeTimer = 0; p.castGlow = 0;
  p.statuses = {}; p.lastDir = 1; p.lastHitBy = null; p.build = build; p.invuln = 0.8; p.mounted = false;
  G.cam.x = p.x; G.cam.y = p.y; G.cam.shake = 0;
  G.boss = null; G.bloodMoon = false;
  G.timers = []; G.telegraphs = []; G.effects = []; G.projectiles = []; G.waves = []; G.texts = [];
  G.keys = {}; G.mouse.down = false; G.touch.attack = false; G.touch.interact = false; G.touch.mx = 0; G.touch.my = 0;
  for (const k of Object.keys(G.cd)) G.cd[k] = 0;
  G.events = { next: 110, active: null, timer: 0, count: 0 };
  G.biomeId = null; G.areaTimer = 0; G.hurtT = 0; G.interact = null; G.holdT = 0; G.holdKey = '';
  G.whispers = new Set(); G.discoveredThisRun = new Set(); G.paused = false;
  G.pet = null; G.petSpawned = false;
  G.hintTimer = (meta.charactersLost === 0 || !meta.hintSeen) ? 16 : 0;
  if (meta.charactersLost === 0) $('controlsHint').hidden = false; else $('controlsHint').hidden = true;
  G.gameTime = 0; GstatReset();
  $('areaTitle').hidden = true; $('eventBanner').hidden = true; $('bossBar').hidden = true; $('petCard').hidden = true;
  $('hudFeed').innerHTML = ''; $('hurtFlash').style.opacity = 0;
  initRunWorld();
  buildActionBar();
  showScreen('game');
  screenName = 'game';
  resizeGame();
  updateHUD(true);
  persist();
  setTimeout(() => { if (G.state === 'playing') { showAreaTitle(biomeAt(p.x, p.y)); } }, 700);
  setTimeout(() => {
    if (G.state !== 'playing' || !run) return;
    feed(`<b>${escapeHTML(run.forge.name)}</b> wakes at the Shrine of First Breath. One life. No return.`, 'gold');
  }, 1400);
}
function GstatReset() { G.boss = null; }

function returnToTitle(save = true) {
  if (G.state === 'playing' || G.state === 'dead') {
    if (run && save) persist(true);
    savedRun = loadRun();
    G.paused = false;
    closeModalSilent();
    showScreen('title');
  }
}

// ============================================================
// WORLD INITIALISATION & ENEMY FACTORY
// ============================================================
function copyParts() { return { core: 0, bone: 0, chitin: 0, blood: 0, eye: 0, tendon: 0, ore: 0 }; }

function makeEnemy(tpl, x, y, id, opts = {}) {
  const level = clamp(Math.round(opts.level ?? tpl.level), 1, 18);
  const lv = level - tpl.level;
  const hpMul = Math.pow(1.16, lv) * (opts.hpScale ?? 1);
  const dmgMul = Math.pow(1.1, lv) * (opts.dmgScale ?? 1);
  const maxHp = Math.max(8, Math.round(tpl.hp * hpMul));
  const e = {
    id, uid: id, tpl, name: opts.name || tpl.name, glyph: tpl.glyph, level,
    x, y, homeX: opts.homeX ?? x, homeY: opts.homeY ?? y, wanderR: opts.wanderR ?? 70,
    radius: opts.radius ?? tpl.radius, shape: opts.shape ?? tpl.shape, color: opts.color ?? tpl.color, accent: opts.accent ?? tpl.accent,
    behavior: opts.behavior ?? tpl.behavior, attackRange: opts.attackRange ?? tpl.attackRange, attackCd: opts.attackCd ?? tpl.attackCd,
    windup: opts.windup ?? tpl.windup, proj: tpl.proj || null, aoe: opts.aoe ?? tpl.aoe ?? 0,
    skills: opts.skills || tpl.skills || null, unique: opts.unique !== undefined ? opts.unique : (tpl.unique || null),
    elite: !!tpl.elite, boss: !!(opts.boss ?? tpl.boss), isClan: !!(opts.isClan ?? tpl.clan),
    clanColor: opts.clanColor || tpl.accent || tpl.color, carrying: opts.carrying || null,
    hp: maxHp, maxHp, dmg: Math.max(1, Math.round(tpl.dmg * dmgMul)),
    speed: (opts.speed ?? tpl.speed) * (opts.speedScale ?? 1),
    xp: Math.round(tpl.xp * hpMul * (opts.xpScale ?? 1)),
    coinMin: Math.round(tpl.coins[0] * Math.pow(1.08, lv) * (opts.coinScale ?? 1)),
    coinMax: Math.round(tpl.coins[1] * Math.pow(1.08, lv) * (opts.coinScale ?? 1)),
    aggro: opts.aggro ?? tpl.aggro, parts: tpl.parts, desc: tpl.desc, title: opts.title || tpl.title || '',
    state: 'idle', attackT: 0, attackTimer: 0.5 + Math.random() * 1.1, facing: Math.random() * TAU,
    animT: Math.random() * 10, moving: false, seed: Math.floor(Math.random() * 1000), flashT: 0,
    statuses: {}, aggroed: false, wanderT: Math.random() * 4, wanderA: Math.random() * TAU,
    skillCd: 1.8, skillIdx: 0, pendingSkill: null, stunT: 0, slowT: 0, markT: 0, charge: null,
    alive: true, static: !!opts.static, cellKey: opts.cellKey || null, campId: opts.campId || null,
    summoned: !!opts.summoned, isWanderColossus: !!opts.isWanderColossus, bossSkill: opts.bossSkill || false,
    kindTag: opts.kindTag || '',
  };
  if (!e.carrying && meta.carried[id]) e.carrying = { ...meta.carried[id] };
  return e;
}

function addEnemy(e) {
  G.enemies.push(e);
  if (e.boss && !e.isWanderColossus) G.boss = e;
  return e;
}

const ALL_POI_AVOID = [
  ...POIS.map(p => ({ x: p.x, y: p.y, r: p.type === 'shrine' || p.type === 'smith' ? 230 : 150 })),
  ...CAMP_DEFS.map(c => ({ x: c.x, y: c.y, r: 240 })),
  ...BOSSES.map(b => ({ x: b.x, y: b.y, r: 320 })),
  ...GRIMOIRES.map(g => ({ x: g.x, y: g.y, r: 220 })),
  ...ORE_NODES.map(o => ({ x: o.x, y: o.y, r: 60 })),
];
function nearLandmark(x, y, extra = 0) {
  for (const a of ALL_POI_AVOID) { const dx = x - a.x, dy = y - a.y; const rr = a.r + extra; if (dx * dx + dy * dy < rr * rr) return true; }
  return false;
}

function initRunWorld() {
  G.enemies = []; G.projectiles = []; G.waves = []; G.effects = []; G.texts = []; G.telegraphs = []; G.timers = [];
  G.cells = new Map(); G.pet = null; G.petSpawned = false;
  const px = G.player.x, py = G.player.y;

  // World bosses
  for (const tpl of BOSSES) {
    if (meta.deadIds[tpl.uid]) continue;
    addEnemy(makeEnemy(tpl, tpl.x, tpl.y, tpl.uid, { static: true, homeX: tpl.x, homeY: tpl.y, wanderR: 55, carryFromMeta: true }));
  }
  // Grimoire guardians
  for (const tpl of Object.values(ELITES)) {
    if (meta.deadIds[tpl.uid]) continue;
    addEnemy(makeEnemy(tpl, tpl.x, tpl.y, tpl.uid, { static: true, homeX: tpl.x, homeY: tpl.y, wanderR: tpl.wanderR || 90 }));
  }
  // Camps
  for (const c of CAMP_DEFS) {
    if (meta.claimedCamps[c.id]) continue;
    for (let i = 0; i < c.members; i++) {
      const eid = `${c.id}_m${i}`;
      if (meta.deadIds[eid]) continue;
      const a = (i / c.members) * TAU + 0.5;
      const hx = c.x + Math.cos(a) * 58, hy = c.y + Math.sin(a) * 46;
      const tpl = ENEMY_TYPES.marauder;
      const e = makeEnemy(tpl, hx, hy, eid, {
        level: c.level, static: true, homeX: hx, homeY: hy, wanderR: 74, isClan: true, clanColor: c.color, accent: c.accent,
        name: `${c.clan} Marauder`, campId: c.id,
      });
      addEnemy(e);
    }
  }
  // Pet waiting at its POI is drawn from POIS; spawn entity for the bonded one
  if (run.pet && run.pet.kind) spawnPetEntity(px + 46, py + 20);

  // Ensure spawn cells around current position immediately
  G.lastCell = '';
  ensureSpawnCells(true);
}

function ensureSpawnCells(force = false) {
  const pcx = Math.floor(G.player.x / CELL), pcy = Math.floor(G.player.y / CELL);
  const key = `${pcx},${pcy}`;
  if (!force && key === G.lastCell) return;
  G.lastCell = key;
  // Unload far cells
  for (const [ck, list] of G.cells) {
    const [cx, cy] = ck.split(',').map(Number);
    if (Math.abs(cx - pcx) > SPAWN_RADIUS + 1 || Math.abs(cy - pcy) > SPAWN_RADIUS + 1) {
      for (const e of list) { const idx = G.enemies.indexOf(e); if (idx >= 0) G.enemies.splice(idx, 1); }
      G.cells.delete(ck);
    }
  }
  for (let dy = -SPAWN_RADIUS; dy <= SPAWN_RADIUS; dy++) for (let dx = -SPAWN_RADIUS; dx <= SPAWN_RADIUS; dx++) {
    const cx = pcx + dx, cy = pcy + dy;
    if (cx < 0 || cy < 0 || cx * CELL >= WORLD.w || cy * CELL >= WORLD.h) continue;
    const ck = `${cx},${cy}`;
    if (G.cells.has(ck)) continue;
    const list = []; G.cells.set(ck, list);
    const h = hash2(cx, cy, 90210);
    if (h > 0.66) continue;
    const rng = mulberry32(seedFrom('wander', cx, cy, 4411));
    const count = h < 0.13 ? 2 : 1;
    for (let i = 0; i < count; i++) {
      const wx = clamp(cx * CELL + 90 + rng() * (CELL - 180), 80, WORLD.w - 80);
      const wy = clamp(cy * CELL + 90 + rng() * (CELL - 180), 80, WORLD.h - 80);
      const eid = `w_${cx}_${cy}_${i}`;
      const extraRoll = rng();
      if (meta.deadIds[eid]) continue;
      if (nearLandmark(wx, wy)) continue;
      const b = biomeAt(wx, wy);
      const types = BIOME_ENEMIES[b.id] || BIOME_ENEMIES.steppe;
      const tpl = ENEMY_TYPES[types[Math.floor(rng() * types.length) % types.length]];
      const level = clamp(tpl.level + BIOME_TIER[b.id] + (extraRoll < 0.25 ? 1 : 0), 1, 15);
      const e = makeEnemy(tpl, wx, wy, eid, { level, cellKey: ck, static: false, homeX: wx, homeY: wy, wanderR: 150 });
      G.enemies.push(e); list.push(e);
    }
  }
}

function spawnPetEntity(x, y) {
  if (!run.pet) { G.pet = null; return; }
  const kind = run.pet.kind, def = PETS[kind];
  const maxHp = Math.round(def.maxHp + (run.pet.level - 1) * 14 + (run.pet.barding ? 40 : 0));
  const dmg = def.dmg + (run.pet.level - 1) * 2 + (run.pet.barding ? 5 : 0);
  G.pet = {
    kind, def, x, y, facing: 0, moving: false, walkT: 0, seed: Math.floor(Math.random() * 100), hp: clamp(run.pet.hp ?? maxHp, 0, maxHp), maxHp, dmg,
    alive: true, attackCd: 0.6, abilityCd: 0, speed: def.speed, xp: run.pet.xp || 0,
  };
  G.petSpawned = true;
  run.pet.hp = G.pet.hp; run.pet.maxHp = maxHp;
}

function removeEnemy(e) {
  const idx = G.enemies.indexOf(e);
  if (idx >= 0) G.enemies.splice(idx, 1);
  if (e.cellKey && G.cells.has(e.cellKey)) {
    const list = G.cells.get(e.cellKey); const i = list.indexOf(e); if (i >= 0) list.splice(i, 1);
  }
  if (G.boss === e) G.boss = null;
}

// Path helper: keeps a point inside the world edges
function clampWorld(x, y, pad = 36) { return [clamp(x, pad, WORLD.w - pad), clamp(y, pad, WORLD.h - pad)]; }

// ============================================================
// PET / BEAST SYSTEM
// ============================================================
function petAbilityDef(kind) { return PETS[kind]?.ability; }

function tryBeastAbility() {
  if (G.state !== 'playing' || G.paused || !run?.pet || !G.pet) return;
  const pet = G.pet, def = pet.def;
  if (run.pet.fainted > 0) { toast(`${def.name} is unconscious and recovering.`, 'warn'); return; }
  if (pet.abilityCd > 0) { sound.sfx('error'); return; }
  pet.abilityCd = def.ability.cd;
  G.cd.beast = def.ability.cd;
  sound.sfx(pet.kind === 'raven' ? 'magic' : pet.kind === 'strider' ? 'heavy' : 'tame');
  const ab = def.ability;
  if (pet.kind === 'fawn') {
    const heal = Math.round(stats.maxHp * 0.14);
    run.hp = Math.min(stats.maxHp, run.hp + heal);
    floatText(G.player.x, G.player.y - 30, `+${heal}`, '#bff4ff', true);
    G.effects.push({ kind: 'nova', x: G.player.x, y: G.player.y, r: 0, maxR: 250, t: 0, dur: 0.7, color: '#bfe9ff' });
    for (const e of G.enemies) if (e.alive && dist(e.x, e.y, G.player.x, G.player.y) < 260) { e.stunT = Math.max(e.stunT, 1.8); e.aggroed = true; }
    feed(`<b>${def.name}</b> — Starfall Blessing restores ${heal} Life and blinds nearby foes.`, 'blue');
    pet.xp = (pet.xp || 0) + 12;
  } else if (pet.kind === 'strider') {
    const cx = pet.x, cy = pet.y;
    G.effects.push({ kind: 'nova', x: cx, y: cy, r: 0, maxR: 210, t: 0, dur: 0.55, color: '#ff8ba8' });
    shake(9);
    for (const e of G.enemies) {
      if (!e.alive) continue;
      const d = dist(e.x, e.y, cx, cy);
      if (d < 210 + e.radius) {
        const ang = Math.atan2(e.y - cy, e.x - cx);
        e.x += Math.cos(ang) * 70; e.y += Math.sin(ang) * 70;
        dealDamageToEnemy(e, 22 + (run.pet.level - 1) * 3, { color: '#ffb0c4', knock: 0 });
      }
    }
    feed(`<b>${def.name}</b> — Dusk Charge tramples everything nearby.`, 'pink');
    pet.xp = (pet.xp || 0) + 14;
  } else if (pet.kind === 'raven') {
    const targets = G.enemies.filter(e => e.alive && dist(e.x, e.y, pet.x, pet.y) < 520).sort((a, b) => dist(a.x, a.y, pet.x, pet.y) - dist(b.x, b.y, pet.x, pet.y)).slice(0, 5);
    for (let i = 0; i < 5; i++) {
      const tg = targets[i % Math.max(1, targets.length)];
      const ang = tg ? Math.atan2(tg.y - pet.y, tg.x - pet.x) + (i - 2) * 0.08 : Math.random() * TAU;
      G.projectiles.push({
        x: pet.x, y: pet.y, vx: Math.cos(ang) * 540, vy: Math.sin(ang) * 540, dmg: 13 + (run.pet.level - 1) * 2, from: 'p', color: '#b9a4ff',
        radius: 10, life: 1.35, kind: 'feather', pierce: false, homing: tg ? 2.4 : 0, hit: new Set(), targetUid: tg?.uid || null, status: null, glow: '#ffcf73',
      });
    }
    feed(`<b>${def.name}</b> — Murder's Mark looses five spectral feathers.`, 'blue');
    pet.xp = (pet.xp || 0) + 14;
  }
}

function toggleMount() {
  if (!run?.pet || run.pet.kind !== 'strider' || !G.pet || run.pet.fainted > 0) {
    if (run?.pet && run.pet.kind !== 'strider') toast('Only the Dusk Strider can be ridden.', 'quiet');
    return;
  }
  G.player.mounted = !G.player.mounted;
  sound.sfx('tame');
  if (G.player.mounted) { feed('<b>Dusk Strider</b> — mounted. Press H to dismount.', 'pink'); }
  else feed('Dismounted.', 'quiet');
}

function updatePet(dt) {
  if (!run?.pet || !G.pet) return;
  const pet = G.pet, def = pet.def, p = G.player;
  pet.abilityCd = Math.max(0, pet.abilityCd - dt);
  if (run.pet.fainted > 0) {
    run.pet.fainted -= dt;
    if (run.pet.fainted <= 0) {
      run.pet.fainted = 0; pet.hp = pet.maxHp; run.pet.hp = pet.hp;
      feed(`<b>${def.name}</b> rises again.`, 'pink'); sound.sfx('tame');
    }
    return;
  }
  const mounted = p.mounted && pet.kind === 'strider';
  const followDist = mounted ? 0 : (pet.kind === 'raven' ? 74 : 62);
  const tx = p.x + Math.cos(p.aim + PI) * followDist + Math.cos(animT * 0.8 + pet.seed) * (mounted ? 0 : 14);
  const ty = p.y + Math.sin(p.aim + PI) * followDist + Math.sin(animT * 0.8 + pet.seed) * (mounted ? 0 : 14);
  const d = dist(pet.x, pet.y, tx, ty);
  if (mounted) { pet.x = p.x; pet.y = p.y; pet.moving = p.moving; pet.facing = p.aim; }
  else if (d > 26) {
    const sp = Math.min(def.speed + 130, d * 6 + 60);
    pet.facing = Math.atan2(ty - pet.y, tx - pet.x);
    pet.x += Math.cos(pet.facing) * sp * dt; pet.y += Math.sin(pet.facing) * sp * dt;
    pet.moving = true;
  } else pet.moving = false;
  if (pet.moving) pet.walkT += dt;
  // teleport if left far behind
  if (dist(pet.x, pet.y, p.x, p.y) > 900) { pet.x = p.x + 40; pet.y = p.y + 40; }

  // automatic attacks
  pet.attackCd -= dt;
  if (pet.attackCd <= 0) {
    const reach = def.range + 20;
    let best = null, bd = reach;
    for (const e of G.enemies) {
      if (!e.alive) continue;
      const de = dist(e.x, e.y, pet.x, pet.y);
      if (de < reach + e.radius && de < bd) { bd = de; best = e; }
    }
    if (best) {
      pet.attackCd = def.cd;
      if (pet.kind === 'fawn') {
        const ang = Math.atan2(best.y - pet.y, best.x - pet.x);
        G.projectiles.push({ x: pet.x, y: pet.y, vx: Math.cos(ang) * 480, vy: Math.sin(ang) * 480, dmg: pet.dmg, from: 'p', color: '#c8f0ff', radius: 9, life: 0.9, kind: 'star', pierce: false, homing: 1.2, hit: new Set(), targetUid: best.uid, status: null, glow: '#9fd9ff' });
      } else if (pet.kind === 'raven') {
        const ang = Math.atan2(best.y - pet.y, best.x - pet.x);
        G.projectiles.push({ x: pet.x, y: pet.y, vx: Math.cos(ang) * 460, vy: Math.sin(ang) * 460, dmg: pet.dmg, from: 'p', color: '#b3a2ff', radius: 9, life: 0.9, kind: 'feather', pierce: false, homing: 1.4, hit: new Set(), targetUid: best.uid, status: null, glow: '#ffcf73' });
      } else {
        pet.facing = Math.atan2(best.y - pet.y, best.x - pet.x);
        dealDamageToEnemy(best, pet.dmg, { color: '#ffc6dd' });
        G.effects.push({ kind: 'claw', x: best.x, y: best.y, t: 0, dur: 0.22, color: '#ff9ac3', ang: pet.facing });
      }
    }
  }
  // pet leveling
  if ((pet.xp || 0) >= 40 + run.pet.level * 30) {
    pet.xp -= 40 + run.pet.level * 30; run.pet.level++;
    const nMax = Math.round(def.maxHp + (run.pet.level - 1) * 14 + (run.pet.barding ? 40 : 0));
    pet.maxHp = nMax; pet.hp = nMax; pet.dmg = def.dmg + (run.pet.level - 1) * 2 + (run.pet.barding ? 5 : 0);
    feed(`<b>${def.name}</b> reaches Lv. ${run.pet.level}.`, 'pink'); sound.sfx('tame');
  }
  run.pet.xp = pet.xp || 0; run.pet.hp = Math.max(0, Math.round(pet.hp)); run.pet.maxHp = pet.maxHp;
}

function damagePet(amount) {
  if (!run?.pet || !G.pet || run.pet.fainted > 0) return;
  const pet = G.pet;
  pet.hp -= amount;
  if (pet.hp <= 0) {
    pet.hp = 0; run.pet.fainted = 28; run.pet.hp = 0;
    if (G.player.mounted) G.player.mounted = false;
    feed(`<b>${pet.def.name}</b> falls. It will rise again in a breath.`, 'red');
    sound.sfx('hurt');
  }
  run.pet.hp = Math.round(pet.hp);
}

// ============================================================
// COMBAT — damage, death, progression
// ============================================================
function gainXp(n) {
  if (!run || !n) return;
  run.xp += Math.round(n);
  let need = XP_NEED(run.level);
  while (run.xp >= need) {
    run.xp -= need; run.level++;
    const oldStats = stats;
    refreshDerived();
    const heal = Math.round(stats.maxHp * 0.34);
    run.hp = Math.min(stats.maxHp, run.hp + heal);
    run.mana = Math.min(stats.maxMana, run.mana + (stats.maxMana - oldStats.maxMana));
    run.stamina = stats.maxStamina;
    run.sanity = Math.min(stats.maxSanity, run.sanity + 10);
    meta.bestLevel = Math.max(meta.bestLevel || 1, run.level);
    G.levelFlash = 1;
    sound.sfx('levelup');
    G.effects.push({ kind: 'nova', x: G.player.x, y: G.player.y, r: 0, maxR: 190, t: 0, dur: 0.85, color: '#ffd98a' });
    floatText(G.player.x, G.player.y - 44, `LEVEL ${run.level}`, '#ffe4a8', true);
    feed(`<b>Level ${run.level}.</b> Life ${stats.maxHp} · Mana ${stats.maxMana} · Stamina ${stats.maxStamina}`, 'gold');
    need = XP_NEED(run.level);
  }
}

function applyLifesteal(dealt) {
  const ls = stats.mods.lifesteal || 0;
  if (ls > 0 && dealt > 0) {
    run.hp = Math.min(stats.maxHp, run.hp + dealt * ls);
  }
}

function applyEnemyStatus(e, status, opts = {}) {
  if (!e || !e.alive || !status) return;
  if (status === 'burn') e.statuses.burn = { t: opts.dur ?? 3, dps: opts.dps ?? 3.5 };
  else if (status === 'poison') e.statuses.poison = { t: opts.dur ?? 4, dps: opts.dps ?? 3 };
  else if (status === 'slow') e.slowT = Math.max(e.slowT, opts.dur ?? 3);
  else if (status === 'stun' || status === 'shock') e.stunT = Math.max(e.stunT, opts.dur ?? 0.8);
  else if (status === 'mark') e.markT = Math.max(e.markT, opts.dur ?? 4);
}

function spawnMotes(x, y, n, color, speed = 120, life = 0.45, size = 2.2) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * TAU, sp = speed * (0.3 + Math.random() * 0.8);
    G.effects.push({ kind: 'mote', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 20, t: 0, dur: life * (0.6 + Math.random() * 0.8), color, size: size * (0.6 + Math.random() * 0.8) });
  }
  if (G.effects.length > 320) G.effects.splice(0, G.effects.length - 320);
}

function dealDamageToEnemy(e, amount, opts = {}) {
  if (!e || !e.alive || e.hp <= 0) return 0;
  let dmg = amount;
  if (e.markT > 0) dmg *= 1.15;
  const rounded = Math.max(1, Math.round(dmg));
  e.hp -= rounded; e.flashT = 0.14; e.aggroed = true;
  if (e.campId && !e._campWarned) { e._campWarned = true; for (const o of G.enemies) if (o.campId === e.campId) o.aggroed = true; }
  const crit = !!opts.crit;
  floatText(e.x + (Math.random() - 0.5) * 22, e.y - e.radius - 6, `${rounded}${crit ? '!' : ''}`, opts.color || (crit ? '#ffe08a' : '#fff1dc'), crit || !!opts.big);
  spawnMotes(e.x, e.y - 4, crit ? 9 : 5, opts.color || '#ffd9c4', crit ? 190 : 120, 0.35, 2.1);
  if (opts.knock) {
    const ang = opts.knockAngle ?? Math.atan2(e.y - G.player.y, e.x - G.player.x);
    const kn = e.boss ? opts.knock * 0.12 : e.elite ? opts.knock * 0.4 : opts.knock;
    e.x = clamp(e.x + Math.cos(ang) * kn, 30, WORLD.w - 30); e.y = clamp(e.y + Math.sin(ang) * kn, 30, WORLD.h - 30);
  }
  if (opts.status) applyEnemyStatus(e, opts.status, opts.statusOpts);
  if (e.hp <= 0) { killEnemy(e, opts); return rounded; }
  return rounded;
}

function rollYield(parts, mul = 1) {
  const out = {};
  if (!parts) return out;
  for (const k of ['core', 'bone', 'chitin', 'blood', 'eye', 'tendon']) {
    const arr = parts[k];
    if (!Array.isArray(arr)) continue;
    const [a, b] = arr;
    const n = Math.round((a + Math.floor(Math.random() * Math.max(1, b - a + 1))) * mul);
    if (n > 0) out[k] = (out[k] || 0) + n;
  }
  return out;
}

function killEnemy(e, opts = {}) {
  if (!e.alive) return;
  e.alive = false; e.hp = 0; e.state = 'dead';
  meta.deadIds[e.id] = true;
  G.combatTimer = 2.5;
  const p = G.player;
  const bloodMoonMul = G.bloodMoon ? 1.3 : 1;
  run.kills++;
  gainXp(Math.round(e.xp * bloodMoonMul));
  const coins = Math.round((e.coinMin + Math.floor(Math.random() * (e.coinMax - e.coinMin + 1))) * bloodMoonMul);
  if (coins > 0) { run.coins += coins; floatText(e.x + 10, e.y - e.radius - 24, `+${coins} ryo`, '#f2c76b'); }
  sound.sfx(e.boss ? 'bossdeath' : e.elite ? 'heavy' : 'hit', { pitch: e.radius > 28 ? 0.7 : 1.05 });
  shake(e.boss ? 22 : e.elite ? 9 : 6);
  spawnMotes(e.x, e.y, e.boss ? 34 : e.elite ? 18 : 10, e.accent || '#ff9a6a', e.boss ? 260 : 170, 0.7, 2.6);
  G.effects.push({ kind: 'nova', x: e.x, y: e.y, r: 0, maxR: e.boss ? 260 : e.elite ? 150 : 74, t: 0, dur: e.boss ? 0.9 : 0.5, color: e.accent || e.color });
  if (e.uid !== e.id) { /* wander colossus uses own uid */ }

  // Inferno explosion on burning foes
  if (opts.passive === 'inferno' && !e.boss) {
    G.effects.push({ kind: 'nova', x: e.x, y: e.y, r: 0, maxR: 118, t: 0, dur: 0.45, color: '#ff7a35' });
    for (const o of G.enemies) if (o.alive && o !== e && dist(o.x, o.y, e.x, e.y) < 126) dealDamageToEnemy(o, 22, { color: '#ff9a4a' });
  }

  // Corpse record
  const corpse = {
    uid: e.uid, enemyId: e.id, source: 'enemy', name: e.name, level: e.level, x: Math.round(e.x), y: Math.round(e.y),
    killedAt: meta.worldTime, plot: rollYield(e.parts, e.boss ? 1.35 : e.elite ? 1.15 : 1), coins: 0,
    relic: e.unique || null, weapons: e.carrying ? [{ ...e.carrying }] : [], shape: e.shape, color: e.color, accent: e.accent,
    elite: e.elite, boss: e.boss, callingId: null, killerCarry: false,
  };
  if (e.carrying) {
    corpse.killerCarry = true;
    if (meta.carried[e.id]) delete meta.carried[e.id];
    feed(`<b>${escapeHTML(e.carrying.name)}</b> falls from the corpse of <b>${escapeHTML(e.name)}</b>. It can be recovered.`, 'gold');
  }
  meta.extraCorpses.push(corpse);
  if (corpse.boss || corpse.elite) {
    meta.remnants.push({ x: corpse.x, y: corpse.y, name: corpse.name, boss: !!corpse.boss, at: meta.worldTime });
  }
  run.lastKill = { name: e.name, t: 2 };
  if (e.boss) {
    run.bossKills++;
    sound.sfx('bossdeath');
    showEventBanner('WORLD BOSS SLAIN', `${e.name} has fallen. Its remains are a landmark now.`);
    feed(`<b>${escapeHTML(e.name)}</b> is slain. Harvest the remains for ${RELIC_INFO[e.unique]?.name || 'relics'}.`, 'gold');
  } else if (e.elite) {
    feed(`<b>${escapeHTML(e.name)}</b> falls.`, 'gold');
  }
  if (e.campId) {
    const camp = CAMP_DEFS.find(c => c.id === e.campId);
    if (camp) {
      const remaining = G.enemies.some(o => o.alive && o.campId === camp.id) || CAMP_DEFS.some(() => false);
      const others = camp.members ? [...Array(camp.members).keys()].some(i => !meta.deadIds[`${camp.id}_m${i}`]) : false;
      if (!others && !meta.claimedCamps[camp.id]) {
        feed(`<b>${escapeHTML(camp.name)}</b> stands silent. Claim its banner with [E].`, 'red');
      }
    }
  }
  if (G.boss === e) G.boss = null;
  if (e.aggroed) for (const o of G.enemies) if (o.alive && o.campId && o.campId === e.campId) o.aggroed = true;

  const idx = G.enemies.indexOf(e);
  if (idx >= 0) G.enemies.splice(idx, 1);
  if (e.cellKey && G.cells.has(e.cellKey)) {
    const list = G.cells.get(e.cellKey); const i = list.indexOf(e); if (i >= 0) list.splice(i, 1);
  }
  meta._dirty = true;
  G.statTick = 999;
}

let deathInfo = null;
function damagePlayer(amount, cause, source, opts = {}) {
  if (G.state !== 'playing' || G.paused || !run || run.hp <= 0) return;
  const p = G.player;
  if (p.dodgeTimer > 0 && !opts.unavoidable) return;
  if (p.invuln > 0 && !opts.unavoidable) return;
  const raw = Math.max(1, amount * (1 - clamp(stats.mods.armorPct || 0, 0, 0.62)) * (G.bloodMoon ? 1.12 : 1));
  const dmg = Math.max(1, Math.round(raw));
  run.hp -= dmg;
  p.lastHitBy = source || null;
  G.hurtT = 0.5; G.combatTimer = 2.6;
  shake(Math.min(22, 6 + dmg * 0.35));
  $('hurtFlash').style.opacity = Math.min(0.85, 0.22 + (dmg / stats.maxHp) * 2.2);
  floatText(p.x + (Math.random() - 0.5) * 18, p.y - 26, `-${dmg}`, '#ff6a5a', dmg > stats.maxHp * 0.14);
  sound.sfx('hurt', { pitch: 0.86 + Math.random() * 0.25 });
  run.lung = Math.min(100, run.lung + 4);
  spawnMotes(p.x, p.y - 6, 6, '#c53a36', 130, 0.42, 2.4);
  if (stats.mods.thorns && source && source.alive && !opts.noThorns) {
    dealDamageToEnemy(source, stats.mods.thorns, { color: '#e8d5ff' });
  }
  if (run.hp <= 0) { run.hp = 0; killPlayer(cause || 'the Ikai', source); }
}

const DEATH_QUOTES = [
  '“The blade remembers the hand that failed it.”',
  '“The Ikai does not mourn. It makes room.”',
  '“One life. One ending. The ash keeps the rest.”',
  '“What falls here stays here — and waits.”',
  '“The cycle does not break. It only changes hands.”',
  '“No shrine calls you back. Nothing does.”',
];

function killPlayer(cause, source) {
  if (G.state !== 'playing' || !run) return;
  G.state = 'dying';
  const p = G.player;
  if (p.mounted) p.mounted = false;
  run.hp = 0;
  sound.sfx('death');
  shake(22);
  const biome = biomeAt(p.x, p.y);
  const clock = clockInfo(meta.worldTime);
  const killerName = source?.name || null, killerId = source?.id || null;
  meta.charactersLost = (meta.charactersLost || 0) + 1;
  meta.cycles = (meta.cycles || 0) + 1;
  meta.bestLevel = Math.max(meta.bestLevel || 1, run.level);
  meta.lastDeath = {
    name: run.forge.name, level: run.level, callingId: run.forge.callingId, cause, killer: killerName || cause,
    cycle: meta.cycles - 1, at: Date.now(), weapon: getWeapon()?.name || '', x: Math.round(p.x), y: Math.round(p.y),
    biome: biome.name, day: clock.day, cycles: meta.cycles,
  };
  const lvl = run.level;
  const plot = {
    core: 1 + Math.floor(lvl / 3), bone: 2 + Math.floor(lvl / 2), blood: 1 + Math.floor(lvl / 3),
    eye: lvl >= 3 ? 1 : 0, tendon: lvl >= 2 ? 1 : 0, chitin: lvl >= 4 ? 1 : 0,
  };
  const pcUid = `pc_${Date.now().toString(36)}_${Math.floor(Math.random() * 999)}`;
  let carriedByKiller = false;
  if (source && killerId && source.alive !== false) {
    meta.carried[killerId] = { ...getWeapon(), killerOf: run.forge.name };
    carriedByKiller = true;
    if (source.carrying !== undefined) source.carrying = { ...getWeapon() };
  }
  meta.extraCorpses.push({
    uid: pcUid, source: 'player', name: run.forge.name, level: run.level, x: Math.round(p.x), y: Math.round(p.y),
    killedAt: meta.worldTime, plot, coins: run.coins, relic: null, weapons: carriedByKiller ? [] : run.armory.map(w => ({ ...w })),
    callingId: run.forge.callingId, shape: 'player', color: build.lineage.color, accent: build.breath.color,
    killer: killerName, carriesWeaponOnKiller: carriedByKiller, grimoire: run.grimoire || null,
  });
  const remainsLeft = meta.extraCorpses.filter(c => !meta.harvested[c.uid]).length;
  deathInfo = {
    causeText: source ? `Slain by ${killerName} in the ${biome.name}.` : (cause || 'The Ikai claimed you.'),
    name: run.forge.name, sub: `Lv. ${run.level} ${build.calling.name} · ${build.lineage.name}${build.graft ? ` · ${build.graft.adj} Graft` : ''}${run.grimoire ? ` · ${stats.secretClass}` : ''}`,
    level: run.level, kills: run.kills, bosses: run.bossKills, harvests: run.harvests, time: run.playTime,
    coins: run.coins, day: clock.day, biome: biome.name, cycle: meta.cycles, remains: remainsLeft,
    weapon: carriedByKiller ? getWeapon()?.name : null, killer: killerName, killerId, pos: { x: Math.round(p.x), y: Math.round(p.y) },
    clan: run.clan || meta.clanName || '', camps: run.campsClaimed, pcUid, quotes: DEATH_QUOTES[Math.floor(Math.random() * DEATH_QUOTES.length)],
  };
  G.deadRun = run;
  run = null; build = null; stats = null;
  savedRun = null;
  clearRun();
  saveMeta(meta);
  G.player.swing = null;
  setTimeout(() => { if (G.state === 'dying') { showDeathScreen(deathInfo); } }, 850);
}

function showDeathScreen(info) {
  if (!info) return;
  $('deathCause').textContent = info.causeText;
  $('deathName').textContent = info.name;
  $('deathSub').textContent = info.sub;
  $('deathQuote').textContent = info.quotes;
  $('deathStats').innerHTML = `
    <span><small>CYCLE</small><b>${roman(info.cycle)}</b></span>
    <span><small>KILLS</small><b>${info.kills}</b></span>
    <span><small>BOSSES</small><b>${info.bosses}</b></span>
    <span><small>HARVESTED</small><b>${info.harvests}</b></span>
    <span><small>SURVIVED</small><b>${fmtTime(info.time)}</b></span>
    <span><small>RYO LOST</small><b>${fmt(info.coins)}</b></span>`;
  const worldLines = [];
  worldLines.push(`<div class="world-line"><b>Your remains</b><span>Lie in the ${escapeHTML(info.biome)} — Day ${info.day}, ${fmt(info.pos.x)}, ${fmt(info.pos.y)}. Your coin and parts remain on the corpse.</span></div>`);
  if (info.weapon) worldLines.push(`<div class="world-line gold"><b>${escapeHTML(info.weapon)}</b><span>${escapeHTML(info.killer || 'Your killer')} has taken up your weapon. Slay it to take the blade back.</span></div>`);
  else worldLines.push(`<div class="world-line"><b>Your armory</b><span>Remains on your corpse, waiting for the next vessel.</span></div>`);
  if (info.clan || info.camps) worldLines.push(`<div class="world-line"><b>Your banner</b><span>${escapeHTML(info.clan || 'Your clan')} still holds ${info.camps} ${info.camps === 1 ? 'camp' : 'camps'}. Banners persist across vessels.</span></div>`);
  worldLines.push(`<div class="world-line"><b>The world remembers</b><span>${info.remains} unharvested ${info.remains === 1 ? 'remains remain' : 'remains remain'} in the Ikai. Nothing despawns.</span></div>`);
  $('deathWorld').innerHTML = worldLines.join('');
  const flash = $('fatalFlash');
  flash.classList.add('go');
  setTimeout(() => flash.classList.remove('go'), 1100);
  showScreen('death');
  updateTitleMeta();
}

// ------------------------------------------------------------
// Player actions
// ------------------------------------------------------------
function tryStrike() {
  if (G.state !== 'playing' || G.paused || !run) return;
  const p = G.player, w = getWeapon();
  if (!w || p.swing || G.cd.attack > 0 || p.dodgeTimer > 0) return;
  const dur = clamp(w.interval * 0.8, 0.16, 0.36);
  p.swing = { t: 0, dur, dir: p.lastDir, arc: w.arc, range: w.range, hit: new Set(), silent: false };
  p.lastDir *= -1;
  G.cd.attack = w.interval;
  G.combatTimer = 2.2;
  sound.sfx('swing', { pitch: w.type === 'fists' ? 1.25 : w.type === 'scythe' ? 0.72 : w.type === 'daggers' ? 1.22 : 0.94 });
  run.lung = Math.min(100, run.lung + 3);
}

function updateSwing(dt) {
  const p = G.player, sw = p.swing;
  if (!sw) return;
  sw.t += dt / sw.dur;
  if (!sw.silent && sw.t >= 0.2 && sw.t <= 0.88) {
    const w = getWeapon();
    if (w) {
      for (const e of [...G.enemies]) {
        if (!e.alive || sw.hit.has(e.uid)) continue;
        const d = dist(p.x, p.y, e.x, e.y);
        if (d > sw.range + e.radius + 8) continue;
        const a = Math.abs(angleDiff(p.aim, angleTo(p.x, p.y, e.x, e.y)));
        if (a <= sw.arc / 2 + 0.14 || d < e.radius + 28) {
          sw.hit.add(e.uid);
          weaponHit(e, w);
          if (!sw || !p.swing) break;
        }
      }
    }
  }
  if (sw.t >= 1) p.swing = null;
}

function launchHomingPetal(target, dmg, color = '#ffb3c8', kind = 'petal') {
  const p = G.player;
  G.projectiles.push({
    x: p.x + Math.cos(p.aim) * 24, y: p.y + Math.sin(p.aim) * 24, vx: Math.cos(p.aim) * 420, vy: Math.sin(p.aim) * 420,
    dmg, from: 'p', color, radius: 9, life: 1.6, kind, pierce: false, homing: 3.2, hit: new Set(), targetUid: target?.uid || null, status: null, glow: color,
  });
}

function weaponHit(e, w) {
  const p = G.player;
  let dmg = stats.weaponDamage(w, run.level);
  const crit = Math.random() < stats.crit;
  if (crit) dmg *= 1.75;
  const passive = w.passive || 'none';
  // apply on-hit statuses before damage so mark/burn apply immediately
  if (passive === 'burn') applyEnemyStatus(e, 'burn', { dps: 3, dur: 3 });
  else if (passive === 'inferno') applyEnemyStatus(e, 'burn', { dps: 5.4, dur: 3 });
  else if (passive === 'poison') applyEnemyStatus(e, 'poison', { dps: 2.6, dur: 4 });
  if (stats.mods.statusOnHit) { const st = stats.mods.statusOnHit; applyEnemyStatus(e, st, { dps: st === 'poison' ? 2 : 3.5, dur: 3 }); }
  if (build.breath.id === 'crimson') run.lung = Math.min(100, run.lung + 2);
  let dealt = dealDamageToEnemy(e, dmg, { crit, color: w.color, knock: 9, passive });
  if (dealt > 0) {
    applyLifesteal(dealt);
    run.lung = Math.min(100, run.lung + 8);
    if (passive === 'manahit') run.mana = Math.min(stats.maxMana, run.mana + 3);
    if (passive === 'leech') run.hp = Math.min(stats.maxHp, run.hp + 1.5);
    if (passive === 'petal') { G.counters.petal = (G.counters.petal || 0) + 1; if (G.counters.petal % 3 === 0 && e.alive) launchHomingPetal(e, 18 * (1 + 0.04 * (run.level - 1)), '#ffb3c8'); }
    if (passive === 'stagger') { G.counters.stagger = (G.counters.stagger || 0) + 1; if (G.counters.stagger % 3 === 0 && e.alive) { e.stunT = Math.max(e.stunT, 0.7); floatText(e.x, e.y - e.radius - 20, 'STAGGER', '#ffe1a6'); } }
    if (passive === 'shockwave') {
      G.waves.push({ x: p.x, y: p.y, ang: p.aim, speed: 880, life: 0.24, maxLife: 0.24, dmg: 20 * stats.artDmg, width: 46, color: w.color, status: null, hit: new Set([e.uid]), source: 'weapon' });
    }
    if (passive === 'plague') {
      G.counters.plague = (G.counters.plague || 0) + 1;
      if (G.counters.plague % 3 === 0) {
        G.effects.push({ kind: 'nova', x: e.x, y: e.y, r: 0, maxR: 118, t: 0, dur: 0.45, color: '#a8d857' });
        for (const o of G.enemies) if (o.alive && o !== e && dist(o.x, o.y, e.x, e.y) < 124) { dealDamageToEnemy(o, 22 * stats.artDmg, { color: '#b8e35a' }); applyEnemyStatus(o, 'poison', { dps: 3, dur: 4 }); }
      }
    }
    if (stats.mods.everyFifth) {
      G.counters.fifth = (G.counters.fifth || 0) + 1;
      if (G.counters.fifth % 5 === 0) {
        G.waves.push({ x: p.x, y: p.y, ang: p.aim, speed: 760, life: 0.42, maxLife: 0.42, dmg: 30 * stats.artDmg, width: 60, color: '#ffc66d', status: 'burn', hit: new Set(), source: 'weapon' });
        sound.sfx('magic', { pitch: 0.8 });
      }
    }
  }
}

function tryDodge() {
  if (G.state !== 'playing' || G.paused || !run) return;
  const p = G.player;
  if (G.cd.dodge > 0 || p.dodgeTimer > 0) return;
  const cost = 22 * (stats.mods.dodgeCost || 1);
  if (run.stamina < cost) { sound.sfx('error'); return; }
  run.stamina -= cost;
  G.cd.dodge = 0.42;
  let ax = 0, ay = 0;
  const mv = moveVector();
  if (mv.mag > 0.2) { ax = mv.x; ay = mv.y; } else { ax = Math.cos(p.aim); ay = Math.sin(p.aim); }
  p.dodgeTimer = 0.24; p.dodgeDx = ax; p.dodgeDy = ay;
  p.swing = null;
  sound.sfx('dodge');
  G.effects.push({ kind: 'ghost', x: p.x, y: p.y, ang: p.aim, t: 0, dur: 0.3, color: build.breath.color });
  if (stats.mods.dodgeNova) {
    G.effects.push({ kind: 'nova', x: p.x, y: p.y, r: 0, maxR: 150, t: 0, dur: 0.45, color: '#b79cff' });
    for (const e of G.enemies) if (e.alive && dist(e.x, e.y, p.x, p.y) < 158) dealDamageToEnemy(e, stats.mods.dodgeNova * stats.artDmg, { color: '#c2a8ff' });
  }
}

function useFlask() {
  if (G.state !== 'playing' || G.paused || !run) return;
  if (G.cd.flask > 0) return;
  if (run.flasks <= 0) { toast('Your flask is empty. Rest at a shrine or lantern to refill it.', 'warn'); sound.sfx('error'); return; }
  if (run.hp >= stats.maxHp - 1 && run.sanity >= stats.maxSanity - 1) { toast('You are already whole.', 'quiet'); return; }
  const heal = Math.round(stats.maxHp * stats.flaskHealPct);
  run.flasks--;
  run.hp = Math.min(stats.maxHp, run.hp + heal);
  run.sanity = Math.min(stats.maxSanity, run.sanity + 8);
  G.cd.flask = 0.7;
  sound.sfx('flask');
  floatText(G.player.x, G.player.y - 34, `+${heal}`, '#8fe6a8', true);
  spawnMotes(G.player.x, G.player.y - 8, 12, '#9fe6b0', 90, 0.7, 2.2);
  G.effects.push({ kind: 'nova', x: G.player.x, y: G.player.y, r: 0, maxR: 90, t: 0, dur: 0.5, color: '#9fe6b0' });
}

function tryBreathArt() {
  if (G.state !== 'playing' || G.paused || !run) return;
  if (G.cd.breath > 0) return;
  const art = build.breath.art;
  if (run.lung < art.cost) { toast('Lung Rhythm too thin. Strike and move to fill it.', 'warn'); sound.sfx('error'); return; }
  run.lung -= art.cost;
  G.cd.breath = art.cd;
  G.combatTimer = 2.6;
  G.player.castGlow = 0.4;
  sound.sfx('breath', { pitch: 0.9 + Math.random() * 0.2 });
  performArt({ ...art, dmg: art.dmg * stats.artDmg }, 'breath');
}

function trySecret() {
  if (G.state !== 'playing' || G.paused || !run) return;
  if (G.cd.secret > 0) return;
  const s = stats.secret, p = G.player;
  const hpCost = Math.round(stats.maxHp * (s.cost.hpPct || 0));
  if (run.hp <= hpCost + 1) { toast('Too little Life remains to pay the Secret Art\'s price.', 'warn'); sound.sfx('error'); return; }
  if ((s.cost.sanity || 0) > run.sanity) { toast('Your mind is too frayed. Sanity must mend before you can invoke it.', 'warn'); sound.sfx('error'); return; }
  if ((s.cost.stamina || 0) > run.stamina) { toast('Not enough Stamina.', 'warn'); sound.sfx('error'); return; }
  run.hp -= hpCost;
  run.sanity -= s.cost.sanity || 0;
  run.stamina -= s.cost.stamina || 0;
  if (hpCost > 0) floatText(p.x, p.y - 36, `-${hpCost}`, '#ff5a6a');
  G.cd.secret = s.cd;
  G.combatTimer = 3;
  p.castGlow = 0.55;
  sound.sfx('secret');
  shake(8);
  G.effects.push({ kind: 'nova', x: p.x, y: p.y, r: 0, maxR: 120, t: 0, dur: 0.4, color: s.color });
  performArt({ ...s, dmg: s.dmg * stats.secretDmg }, 'secret');
}

function tryMagic() {
  if (G.state !== 'playing' || G.paused || !run) return;
  if (G.cd.magic > 0) return;
  const m = build.calling.magic, p = G.player;
  if (run.mana < m.cost.mana) { toast('Not enough Mana.', 'warn'); sound.sfx('error'); return; }
  run.mana -= m.cost.mana;
  G.cd.magic = m.cd;
  G.combatTimer = 2.2;
  p.castGlow = 0.4;
  sound.sfx('magic', { pitch: m.kind === 'pierce' ? 1.2 : m.kind === 'fan' ? 1.35 : 0.95 });
  const mult = 1 + 0.04 * (run.level - 1) + (build.calling.id === 'weaver' ? 0.08 : 0);
  const dmg = m.dmg * mult;
  const ang = p.aim;
  const sx = p.x + Math.cos(ang) * 28, sy = p.y + Math.sin(ang) * 28;
  if (m.kind === 'pierce') {
    G.projectiles.push({ x: sx, y: sy, vx: Math.cos(ang) * 860, vy: Math.sin(ang) * 860, dmg, from: 'p', color: m.color, radius: 11, life: 1.3, kind: 'lance', pierce: true, homing: 0, hit: new Set(), status: null, glow: m.color, width: 16 });
  } else if (m.kind === 'fan') {
    const n = m.count || 3, step = 0.17;
    for (let i = 0; i < n; i++) {
      const a = ang + (i - (n - 1) / 2) * step;
      G.projectiles.push({ x: sx, y: sy, vx: Math.cos(a) * 610, vy: Math.sin(a) * 610, dmg, from: 'p', color: m.color, radius: 9, life: 1.0, kind: 'fan', pierce: false, homing: 0, hit: new Set(), status: null, glow: m.color });
    }
  } else if (m.kind === 'homing') {
    G.projectiles.push({ x: sx, y: sy, vx: Math.cos(ang) * 360, vy: Math.sin(ang) * 360, dmg, from: 'p', color: m.color, radius: 12, life: 2.0, kind: 'lantern', pierce: false, homing: 2.4, hit: new Set(), status: null, glow: m.color, explodeRadius: 70, targetUid: null });
  } else if (m.kind === 'bolt') {
    G.projectiles.push({ x: sx, y: sy, vx: Math.cos(ang) * 560, vy: Math.sin(ang) * 560, dmg, from: 'p', color: m.color, radius: 11, life: 1.55, kind: 'bolt', pierce: false, homing: 1.5, hit: new Set(), status: 'burn', statusOpts: { dps: 3.5, dur: 3 }, glow: m.color, explodeRadius: 46, targetUid: null });
  } else {
    G.projectiles.push({ x: sx, y: sy, vx: Math.cos(ang) * 560, vy: Math.sin(ang) * 560, dmg, from: 'p', color: m.color, radius: 11, life: 1.4, kind: 'orb', pierce: false, homing: 0.6, hit: new Set(), status: null, glow: m.color });
  }
}

// ------------------------------------------------------------
// Breathing Art / Secret Art resolution
// ------------------------------------------------------------
function enemiesInRadius(x, y, r) {
  return G.enemies.filter(e => e.alive && dist(e.x, e.y, x, y) <= r + e.radius);
}
function damageEnemyList(list, dmg, opts = {}) {
  let total = 0;
  for (const e of list) {
    if (!e.alive) continue;
    const dealt = dealDamageToEnemy(e, dmg, opts);
    total += dealt;
  }
  return total;
}
function damageAlongSegment(x1, y1, x2, y2, width, dmg, opts = {}) {
  const list = [];
  const dx = x2 - x1, dy = y2 - y1, len2 = dx * dx + dy * dy || 1;
  for (const e of G.enemies) {
    if (!e.alive) continue;
    let t = ((e.x - x1) * dx + (e.y - y1) * dy) / len2; t = clamp(t, 0, 1);
    const px = x1 + dx * t, py = y1 + dy * t;
    if (dist(e.x, e.y, px, py) <= width / 2 + e.radius) list.push(e);
  }
  return damageEnemyList(list, dmg, opts);
}

function performArt(art, source) {
  const p = G.player, ang = p.aim, isSecret = source === 'secret';
  const dmg = art.dmg, color = art.color || '#ffb066';
  const status = art.status || null;
  const statusOpts = { dps: status === 'poison' ? 3.2 : 4, dur: status === 'poison' ? 4 : 3 };
  const baseOpts = { color, knock: isSecret ? 26 : 14 };
  if (status) baseOpts.status = status;
  baseOpts.statusOpts = statusOpts;
  const kind = art.kind || 'nova';

  if (kind === 'nova' || kind === 'maw') {
    const range = art.range || 140;
    const list = enemiesInRadius(p.x, p.y, range);
    if (art.hits && art.hits > 1) {
      for (let h = 0; h < art.hits; h++) {
        G.timers.push({ t: h * 0.085, fn: () => {
          if (!run) return;
          if (h === 0 && art.dashRange) {
            const [nx, ny] = clampWorld(p.x + Math.cos(ang) * art.dashRange, p.y + Math.sin(ang) * art.dashRange);
            G.effects.push({ kind: 'ghost', x: p.x, y: p.y, ang: p.aim, t: 0, dur: 0.3, color });
            p.x = nx; p.y = ny;
          }
          const l = enemiesInRadius(p.x, p.y, range + 26);
          const tot = damageEnemyList(l, dmg, { ...baseOpts, knock: 8 });
          applyLifesteal(tot);
          G.effects.push({ kind: 'slashfx', x: p.x + Math.cos(ang) * 46, y: p.y + Math.sin(ang) * 46, ang: ang + (h % 2 ? 0.9 : -0.9), r: 74, arc: 2.2, t: 0, dur: 0.24, color });
        } });
      }
    } else {
      const tot = damageEnemyList(list, dmg, baseOpts);
      if (art.leech) { const heal = Math.round(tot * art.leech); if (heal > 0) { run.hp = Math.min(stats.maxHp, run.hp + heal); floatText(p.x, p.y - 34, `+${heal}`, '#8fe6a8', true); } }
      if (art.manaRestore) { run.mana = Math.min(stats.maxMana, run.mana + art.manaRestore); floatText(p.x, p.y - 46, `+${art.manaRestore} Mana`, '#8fd7ff'); }
      G.effects.push({ kind: 'nova', x: p.x, y: p.y, r: 0, maxR: range + 12, t: 0, dur: 0.42, color });
      G.effects.push({ kind: 'ring', x: p.x, y: p.y, r: 0, maxR: range * 1.05, t: 0, dur: 0.55, color });
      if (kind === 'maw') { G.effects.push({ kind: 'ring', x: p.x, y: p.y, r: 0, maxR: range * 0.7, t: 0, dur: 0.4, color: '#ffffff' }); shake(11); }
    }
  } else if (kind === 'wave') {
    const range = art.range || 240;
    G.waves.push({ x: p.x + Math.cos(ang) * 34, y: p.y + Math.sin(ang) * 34, ang, speed: 720, life: range / 720, maxLife: range / 720, dmg, width: 74, color, status, statusOpts, hit: new Set(), source: 'art' });
    G.effects.push({ kind: 'slashfx', x: p.x + Math.cos(ang) * 40, y: p.y + Math.sin(ang) * 40, ang, r: 70, arc: 1.9, t: 0, dur: 0.22, color });
  } else if (kind === 'dash') {
    const range = art.range || 220;
    const [nx, ny] = clampWorld(p.x + Math.cos(ang) * range, p.y + Math.sin(ang) * range);
    const tot = damageAlongSegment(p.x, p.y, nx, ny, 86, dmg, { ...baseOpts, knock: 10 });
    applyLifesteal(tot);
    for (let i = 1; i <= 4; i++) {
      const k = i / 4;
      G.effects.push({ kind: 'ghost', x: lerp(p.x, nx, k), y: lerp(p.y, ny, k), ang, t: -i * 0.03, dur: 0.34, color });
    }
    G.effects.push({ kind: 'line', x1: p.x, y1: p.y, x2: nx, y2: ny, t: 0, dur: 0.3, color, width: 26 });
    p.x = nx; p.y = ny;
  } else if (kind === 'cone') {
    const n = art.count || 5, range = art.range || 235;
    for (let i = 0; i < n; i++) {
      const a = ang + (i - (n - 1) / 2) * 0.19;
      const speed = 530;
      G.projectiles.push({
        x: p.x + Math.cos(a) * 22, y: p.y + Math.sin(a) * 22, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, dmg, from: 'p', color,
        radius: 12, life: range / speed, kind: 'cinder', pierce: true, homing: 0, hit: new Set(), status, statusOpts, glow: color,
      });
    }
    G.effects.push({ kind: 'cone', x: p.x, y: p.y, ang, spread: 0.55, r: range, t: 0, dur: 0.32, color });
  } else if (kind === 'line') {
    const len = (art.range || 200) * 0.95;
    const ex = p.x + Math.cos(ang) * len, ey = p.y + Math.sin(ang) * len;
    const tot = damageAlongSegment(p.x, p.y, ex, ey, 82, dmg, { ...baseOpts, knock: 24, status: art.status || 'stun' });
    applyLifesteal(tot);
    G.effects.push({ kind: 'line', x1: p.x, y1: p.y, x2: ex, y2: ey, t: 0, dur: 0.42, color, width: 54 });
    for (let i = 0; i < 5; i++) { const k = (i + 0.5) / 5; G.effects.push({ kind: 'slashfx', x: lerp(p.x, ex, k), y: lerp(p.y, ey, k), ang: ang + PI / 2, r: 42, arc: 2.4, t: 0, dur: 0.3 + i * 0.03, color }); }
    shake(13);
  } else if (kind === 'chain') {
    const targets = G.enemies.filter(e => e.alive && dist(e.x, e.y, p.x, p.y) < 480).sort((a, b) => dist(a.x, a.y, p.x, p.y) - dist(b.x, b.y, p.x, p.y)).slice(0, 5);
    const hits = art.hits || 1;
    targets.forEach((tg, ti) => {
      for (let h = 0; h < hits; h++) {
        G.timers.push({ t: ti * 0.04 + h * 0.11, fn: () => {
          if (!run || !tg.alive) return;
          const dealt = dealDamageToEnemy(tg, dmg, { ...baseOpts, knock: 4, color });
          applyLifesteal(dealt);
          G.effects.push({ kind: 'chain', x1: G.player.x, y1: G.player.y, x2: tg.x, y2: tg.y, t: 0, dur: 0.22, color });
          spawnMotes(tg.x, tg.y, 5, color, 150, 0.4, 2.2);
        } });
      }
    });
    if (!targets.length) G.effects.push({ kind: 'nova', x: p.x, y: p.y, r: 0, maxR: 90, t: 0, dur: 0.35, color });
  } else if (kind === 'cross') {
    const tx = p.x + Math.cos(ang) * 300, ty = p.y + Math.sin(ang) * 300;
    G.effects.push({ kind: 'cross', x: tx, y: ty, t: 0, dur: 0.75, color });
    G.timers.push({ t: 0.75, fn: () => {
      if (!run) return;
      G.effects.push({ kind: 'nova', x: tx, y: ty, r: 0, maxR: 155, t: 0, dur: 0.5, color });
      G.effects.push({ kind: 'ring', x: tx, y: ty, r: 0, maxR: 165, t: 0, dur: 0.6, color: '#fff3d6' });
      shake(14); sound.sfx('heavy');
      damageEnemyList(enemiesInRadius(tx, ty, 150), dmg, { color, status: 'burn', statusOpts: { dps: 4, dur: 3 }, knock: 20 });
    } });
  } else if (kind === 'meteor') {
    const mw = screenToWorld(G.mouse.x, G.mouse.y);
    let dx = mw.x - p.x, dy = mw.y - p.y; const dl = Math.hypot(dx, dy) || 1;
    const reach = Math.min(dl, 390);
    const tx = p.x + (dx / dl) * reach, ty = p.y + (dy / dl) * reach;
    G.effects.push({ kind: 'meteor', x: tx, y: ty, t: 0, dur: 0.7, color });
    G.timers.push({ t: 0.7, fn: () => {
      if (!run) return;
      G.effects.push({ kind: 'nova', x: tx, y: ty, r: 0, maxR: 150, t: 0, dur: 0.55, color });
      G.effects.push({ kind: 'ring', x: tx, y: ty, r: 0, maxR: 160, t: 0, dur: 0.65, color: '#ffffff' });
      shake(18); sound.sfx('heavy'); sound.sfx('bossdeath', { pitch: 2 });
      damageEnemyList(enemiesInRadius(tx, ty, 140), dmg, { color, status: 'stun', statusOpts: { dur: 0.9 }, knock: 30 });
    } });
  } else {
    // fallback: nova
    G.effects.push({ kind: 'nova', x: p.x, y: p.y, r: 0, maxR: 130, t: 0, dur: 0.4, color });
    damageEnemyList(enemiesInRadius(p.x, p.y, 130), dmg, baseOpts);
  }
}

// ------------------------------------------------------------
// Enemy statuses & shared tick
// ------------------------------------------------------------
function tickEnemyStatuses(e, dt) {
  if (e.statuses.burn) {
    const b = e.statuses.burn; b.t -= dt; e._burnAcc = (e._burnAcc || 0) + b.dps * dt;
    if (e._burnAcc >= 1) {
      const d = Math.floor(e._burnAcc); e._burnAcc -= d; e.hp -= d;
      floatText(e.x + (Math.random() - 0.5) * 16, e.y - e.radius - 12, `${d}`, '#ff9a4a');
      if (e.hp <= 0) { killEnemy(e, { color: '#ff9a4a', passive: e._inferno ? 'inferno' : undefined }); return false; }
    }
    if (b.t <= 0) delete e.statuses.burn;
  }
  if (e.statuses.poison) {
    const b = e.statuses.poison; b.t -= dt; e._poisonAcc = (e._poisonAcc || 0) + b.dps * dt;
    if (e._poisonAcc >= 1) {
      const d = Math.floor(e._poisonAcc); e._poisonAcc -= d; e.hp -= d;
      floatText(e.x + (Math.random() - 0.5) * 16, e.y - e.radius - 12, `${d}`, '#b8e35a');
      if (e.hp <= 0) { killEnemy(e, { color: '#b8e35a' }); return false; }
    }
    if (b.t <= 0) delete e.statuses.poison;
  }
  if (e.slowT > 0) e.slowT -= dt;
  if (e.markT > 0) e.markT -= dt;
  if (e.stunT > 0) { e.stunT -= dt; return 'stunned'; }
  return true;
}

// ============================================================
// ENEMY AI & BOSS SKILLS
// ============================================================
function enemyProjDamage(e, base) {
  const ratio = e.dmg / Math.max(1, e.tpl.dmg);
  return (base ?? e.tpl.proj?.dmg ?? e.dmg) * ratio;
}

function pushVisualTelegraph(x, y, r, dur, color) {
  G.telegraphs.push({ x, y, r, t: 0, dur, dmg: 0, visual: true, color, owner: null, cause: '' });
}
function pushDamageTelegraph(x, y, r, dur, dmg, owner, color, cause, petMul = 0.6) {
  G.telegraphs.push({ x, y, r, t: 0, dur, dmg, visual: false, color, owner, cause, petMul });
}

function beginEnemyWindup(e) {
  e.state = 'windup'; e.attackT = e.windup; e.moving = false;
  e.attackTimer = e.attackCd + e.windup;
  if (e.behavior === 'slam') pushVisualTelegraph(e.x, e.y, e.aoe || 108, e.windup, e.accent);
  else if (e.elite) pushVisualTelegraph(e.x, e.y, 58, e.windup, e.accent);
}

function enemyAttackArcFx(e, range, color, arc = 1.6) {
  G.effects.push({ kind: 'slashfx', x: e.x, y: e.y, ang: e.facing, r: range, arc, t: 0, dur: 0.26, color });
}

function resolveEnemyAttack(e) {
  const p = G.player, pl = dist(p.x, p.y, e.x, e.y);
  if (e.pendingSkill) { resolveBossSkill(e); return; }
  if (e.behavior === 'melee') {
    if (pl <= e.attackRange + 30) damagePlayer(e.dmg, e.name, e);
    enemyAttackArcFx(e, e.attackRange + 8, e.accent, 1.7);
    sound.sfx('swing', { pitch: 0.75 });
  } else if (e.behavior === 'slam') {
    const r = e.aoe || 108;
    G.effects.push({ kind: 'nova', x: e.x, y: e.y, r: 0, maxR: r + 8, t: 0, dur: 0.42, color: e.accent });
    G.effects.push({ kind: 'ring', x: e.x, y: e.y, r: 0, maxR: r + 16, t: 0, dur: 0.55, color: '#ffe0b0' });
    shake(11); sound.sfx('heavy', { pitch: 0.8 });
    if (pl <= r + 16) damagePlayer(e.dmg * 1.1, e.name, e);
    if (G.pet && run?.pet && run.pet.fainted <= 0 && dist(G.pet.x, G.pet.y, e.x, e.y) <= r + 14) damagePet(e.dmg * 0.7);
  } else {
    const pr = e.proj || { kind: 'shard', speed: 320, dmg: e.dmg, count: 1, spread: 0.16, color: e.accent };
    const n = pr.count || 1, base = Math.atan2(p.y - e.y, p.x - e.x);
    for (let i = 0; i < n; i++) {
      const a = base + (n === 1 ? 0 : (i - (n - 1) / 2) * (pr.spread || 0.2) * 1.6);
      G.projectiles.push({
        x: e.x + Math.cos(a) * (e.radius + 8), y: e.y + Math.sin(a) * (e.radius + 8), vx: Math.cos(a) * pr.speed, vy: Math.sin(a) * pr.speed,
        dmg: enemyProjDamage(e, pr.dmg), from: 'e', owner: e, cause: e.name, color: pr.color || e.accent, radius: pr.kind === 'acid' ? 10 : 8,
        life: 3.0, kind: pr.kind || 'shard', pierce: false, homing: pr.homing || 0, hit: new Set(), splash: pr.splash || 0, glow: pr.color || e.accent,
      });
    }
    sound.sfx('magic', { pitch: 0.7 + Math.random() * 0.2 });
  }
}

function bossBoltLine(e, color, count, spread, dmg, speed, kind = 'petal', splash = 0) {
  const p = G.player, base = Math.atan2(p.y - e.y, p.x - e.x);
  for (let i = 0; i < count; i++) {
    const a = base + (count === 1 ? 0 : (i - (count - 1) / 2) * spread);
    G.projectiles.push({
      x: e.x + Math.cos(a) * (e.radius + 6), y: e.y + Math.sin(a) * (e.radius + 6), vx: Math.cos(a) * speed, vy: Math.sin(a) * speed,
      dmg, from: 'e', owner: e, cause: e.name, color, radius: 10, life: 3.4, kind, pierce: false, homing: 0, hit: new Set(), splash, glow: color,
    });
  }
}
function bossRadial(e, color, count, dmg, speed, kind = 'shard', offset = 0) {
  for (let i = 0; i < count; i++) {
    const a = offset + (i / count) * TAU;
    G.projectiles.push({
      x: e.x + Math.cos(a) * (e.radius + 6), y: e.y + Math.sin(a) * (e.radius + 6), vx: Math.cos(a) * speed, vy: Math.sin(a) * speed,
      dmg, from: 'e', owner: e, cause: e.name, color, radius: 9, life: 3.2, kind, pierce: false, homing: 0, hit: new Set(), splash: 0, glow: color,
    });
  }
}

function resolveBossSkill(e) {
  const p = G.player, skill = e.pendingSkill || 'melee';
  const pl = dist(p.x, p.y, e.x, e.y);
  e.pendingSkill = null;
  if (skill === 'melee') {
    if (pl <= 190) damagePlayer(e.dmg * 1.05, e.name, e);
    enemyAttackArcFx(e, 160, e.accent, 2.2);
    shake(6); sound.sfx('swing', { pitch: 0.55 });
  } else if (skill === 'fan') {
    bossBoltLine(e, e.accent, 7, 0.22, e.dmg * 0.68, 335, 'petal');
    G.effects.push({ kind: 'slashfx', x: e.x, y: e.y, ang: e.facing, r: 120, arc: 2.6, t: 0, dur: 0.35, color: e.accent });
    sound.sfx('magic', { pitch: 0.6 });
  } else if (skill === 'blink') {
    G.effects.push({ kind: 'nova', x: e.x, y: e.y, r: 0, maxR: 150, t: 0, dur: 0.5, color: e.accent });
    G.effects.push({ kind: 'ghost', x: e.x, y: e.y, ang: e.facing, t: 0, dur: 0.45, color: e.color });
    const a = Math.random() * TAU, dd = 150 + Math.random() * 50;
    const [nx, ny] = clampWorld(p.x + Math.cos(a) * dd, p.y + Math.sin(a) * dd);
    e.x = nx; e.y = ny; e.facing = Math.atan2(p.y - ny, p.x - nx);
    G.effects.push({ kind: 'bloom', x: nx, y: ny, t: 0, dur: 0.6, color: e.accent });
    bossBoltLine(e, e.accent, 4, 0.3, e.dmg * 0.55, 310, 'petal');
    sound.sfx('dodge', { pitch: 0.55 });
    e.attackTimer = 0.15; e.attackCd = 0.9;
  } else if (skill === 'storm') {
    // schedule waves of falling petals around the vessel
    for (let i = 0; i < 6; i++) {
      G.timers.push({ t: i * 0.16, fn: () => {
        if (!run || !e.alive) return;
        const a = Math.random() * TAU, r = i === 0 ? 0 : 40 + Math.random() * 150;
        const tx = clamp(p.x + Math.cos(a) * r, 40, WORLD.w - 40), ty = clamp(p.y + Math.sin(a) * r, 40, WORLD.h - 40);
        pushDamageTelegraph(tx, ty, 82, 0.85, e.dmg * 0.7, e, e.accent, e.name);
      } });
    }
    sound.sfx('event');
  } else if (skill === 'charge') {
    const a = Math.atan2(p.y - e.y, p.x - e.x);
    e.charge = { dx: Math.cos(a), dy: Math.sin(a), time: 0.46, hit: false, dust: 0 };
    e.state = 'recover'; e.attackT = 0.34;
    sound.sfx('roar', { pitch: 1.2 });
  } else if (skill === 'acid') {
    bossBoltLine(e, '#b3dd54', 3, 0.26, e.dmg * 0.66, 300, 'acid', 64);
    sound.sfx('breath', { pitch: 0.6 });
  } else if (skill === 'slam') {
    const r = 205;
    G.effects.push({ kind: 'nova', x: e.x, y: e.y, r: 0, maxR: r + 10, t: 0, dur: 0.55, color: e.accent });
    G.effects.push({ kind: 'ring', x: e.x, y: e.y, r: 0, maxR: r + 30, t: 0, dur: 0.7, color: '#fff0d0' });
    shake(18); sound.sfx('heavy', { pitch: 0.55 });
    if (pl <= r + 18) damagePlayer(e.dmg * 1.12, e.name, e);
    if (G.pet && run?.pet && run.pet.fainted <= 0 && dist(G.pet.x, G.pet.y, e.x, e.y) <= r + 16) damagePet(e.dmg * 0.7);
    bossRadial(e, e.accent, 8, e.dmg * 0.45, 250, 'shard', e.animT);
  } else if (skill === 'shards') {
    bossRadial(e, e.accent, 12, e.dmg * 0.56, 280, 'shard', e.animT);
    bossBoltLine(e, '#ffd27a', 3, 0.26, e.dmg * 0.6, 330, 'ember');
    shake(8); sound.sfx('magic', { pitch: 0.55 });
  }
}

function updateBossAt(e, dt, d, slowMul) {
  const p = G.player;
  e.skillCd -= dt; e.attackTimer -= dt;
  if (e.charge) {
    const c = e.charge;
    e.x += c.dx * 560 * dt; e.y += c.dy * 560 * dt;
    const [cx, cy] = clampWorld(e.x, e.y); e.x = cx; e.y = cy;
    c.time -= dt; c.dust += dt;
    if (c.dust > 0.045) { c.dust = 0; spawnMotes(e.x, e.y + 10, 2, e.accent, 60, 0.45, 3); }
    if (!c.hit && dist(p.x, p.y, e.x, e.y) < e.radius + 30) { c.hit = true; damagePlayer(e.dmg * 1.1, e.name, e); }
    if (G.pet && run?.pet && run.pet.fainted <= 0 && !c.hitPet && dist(G.pet.x, G.pet.y, e.x, e.y) < e.radius + 24) { c.hitPet = true; damagePet(e.dmg * 0.7); }
    if (c.time <= 0) { e.charge = null; e.state = 'recover'; e.attackT = 0.38; }
    return;
  }
  if (e.skillCd <= 0 && d < 820) {
    e.pendingSkill = e.skills[e.skillIdx % e.skills.length]; e.skillIdx++;
    e.state = 'windup'; e.moving = false;
    e.attackT = ['storm', 'shards'].includes(e.pendingSkill) ? 0.85 : e.pendingSkill === 'charge' ? 0.7 : 0.62;
    e.skillCd = 4.0 + Math.random() * 1.3;
    if (e.pendingSkill === 'slam') pushVisualTelegraph(e.x, e.y, 205, e.attackT, e.accent);
    // small windup cue
    G.effects.push({ kind: 'ring', x: e.x, y: e.y, r: 0, maxR: e.radius * 2.2, t: 0, dur: e.attackT, color: e.accent });
    return;
  }
  if (d > 168) {
    e.x += ((p.x - e.x) / d) * e.speed * slowMul * dt; e.y += ((p.y - e.y) / d) * e.speed * slowMul * dt; e.moving = true;
  } else e.moving = false;
  if (e.attackTimer <= 0 && d < 172) {
    e.state = 'windup'; e.pendingSkill = 'melee'; e.attackT = 0.48; e.attackTimer = 1.25; e.moving = false;
    pushVisualTelegraph(e.x, e.y, 160, e.attackT, e.accent);
  }
}

function updateEnemies(dt) {
  const p = G.player;
  for (const e of [...G.enemies]) {
    if (!e.alive) continue;
    e.animT += dt; if (e.flashT > 0) e.flashT = Math.max(0, e.flashT - dt);
    const st = tickEnemyStatuses(e, dt);
    if (st === false || !e.alive) continue;
    if (st === 'stunned') { e.moving = false; continue; }
    const dx = p.x - e.x, dy = p.y - e.y; const d = Math.hypot(dx, dy) || 1;
    if (!e.aggroed) {
      if (run && d < e.aggro && G.state === 'playing' && p.dodgeTimer <= 0) {
        e.aggroed = true; e.attackTimer = Math.min(e.attackTimer, 0.45); e.state = 'chase';
      } else {
        // idle drift around home
        e.wanderT -= dt;
        if (e.wanderT <= 0) { e.wanderT = 2 + Math.random() * 3.5; e.wanderA = Math.random() * TAU; }
        const hd = dist(e.x, e.y, e.homeX, e.homeY);
        let ax = Math.cos(e.wanderA), ay = Math.sin(e.wanderA);
        if (hd > e.wanderR) { ax = (e.homeX - e.x) / hd; ay = (e.homeY - e.y) / hd; }
        const sp = (e.boss ? 26 : 34);
        const nx = e.x + ax * sp * dt, ny = e.y + ay * sp * dt;
        if (!nearLandmark(nx, ny, -80) || hd <= e.wanderR + 20) { e.x = clamp(nx, 30, WORLD.w - 30); e.y = clamp(ny, 30, WORLD.h - 30); }
        e.facing = Math.atan2(ay, ax); e.moving = true;
        continue;
      }
    }
    if (e.aggroed && run && d > Math.max(1500, e.aggro * 3.2) && !e.boss && !e.elite && !e.campId) {
      e.aggroed = false; e.state = 'idle'; e.attackTimer = 0.6; e.skillCd = 2; continue;
    }
    const slowMul = e.slowT > 0 ? 0.54 : 1;
    if (e.charge) { if (e.boss) updateBossAt(e, dt, d, slowMul); continue; }
    if (e.state === 'windup') {
      e.moving = false; e.attackT -= dt;
      if (e.attackT <= 0) {
        resolveEnemyAttack(e);
        if (e.alive && e.state === 'windup') { e.state = 'recover'; e.attackT = 0.4; }
      }
      continue;
    }
    if (e.state === 'recover') { e.moving = false; e.attackT -= dt; if (e.attackT <= 0) e.state = 'chase'; continue; }
    e.facing = Math.atan2(dy, dx);
    if (e.boss) { updateBossAt(e, dt, d, slowMul); continue; }
    const ranged = e.behavior === 'ranged';
    const desired = e.attackRange * (ranged ? 0.72 : 0.8);
    if (d > desired + 8) {
      e.x += (dx / d) * e.speed * slowMul * dt; e.y += (dy / d) * e.speed * slowMul * dt; e.moving = true;
    } else if (ranged && d < desired * 0.5) {
      e.x -= (dx / d) * e.speed * 0.45 * slowMul * dt; e.y -= (dy / d) * e.speed * 0.45 * slowMul * dt; e.moving = true;
    } else e.moving = false;
    e.x = clamp(e.x, 28, WORLD.w - 28); e.y = clamp(e.y, 28, WORLD.h - 28);
    e.attackTimer -= dt;
    const reach = e.attackRange + (ranged ? 20 : e.behavior === 'slam' ? 10 : 16);
    if (e.attackTimer <= 0 && d <= reach) beginEnemyWindup(e);
  }
  // soft separation so packs don't stack into one body
  const list = G.enemies;
  for (let i = 0; i < list.length; i++) {
    const a = list[i]; if (!a.alive || a.charge) continue;
    for (let j = i + 1; j < list.length; j++) {
      const b = list[j]; if (!b.alive || b.charge) continue;
      const dx = b.x - a.x, dy = b.y - a.y; const min = (a.radius + b.radius) * 0.82;
      const d2 = dx * dx + dy * dy;
      if (d2 > 0.01 && d2 < min * min) {
        const dd = Math.sqrt(d2), push = (min - dd) * 0.5;
        const nx = dx / dd, ny = dy / dd;
        const aw = a.boss ? 0.1 : 1, bw = b.boss ? 0.1 : 1;
        a.x -= nx * push * aw; a.y -= ny * push * aw; b.x += nx * push * bw; b.y += ny * push * bw;
      }
    }
  }
  // track active boss for the HUD bar
  if (!G.boss || !G.boss.alive || !G.boss.aggroed) {
    let found = null;
    for (const e of G.enemies) if (e.alive && e.boss && e.aggroed && !e.isWanderColossus && dist(e.x, e.y, p.x, p.y) < 1500) { found = e; break; }
    G.boss = found;
  }
}

// ============================================================
// PROJECTILES, WAVES, TELEGRAPHS, TIMERS, EFFECTS
// ============================================================
function steer(proj, tx, ty, rate, dt) {
  const cur = Math.atan2(proj.vy, proj.vx), want = Math.atan2(ty - proj.y, tx - proj.x);
  const diff = angleDiff(cur, want);
  const na = cur + clamp(diff, -rate * dt, rate * dt);
  const sp = Math.hypot(proj.vx, proj.vy);
  proj.vx = Math.cos(na) * sp; proj.vy = Math.sin(na) * sp;
}

function projectileExplode(x, y, radius, dmg, color) {
  G.effects.push({ kind: 'nova', x, y, r: 0, maxR: radius, t: 0, dur: 0.34, color });
  spawnMotes(x, y, 8, color, 170, 0.45, 2.2);
}

function updateProjectiles(dt) {
  const p = G.player, pl = G.player;
  for (let i = G.projectiles.length - 1; i >= 0; i--) {
    const pr = G.projectiles[i];
    if (pr.homing) {
      if (pr.from === 'p') {
        let tg = null;
        if (pr.targetUid) tg = G.enemies.find(e => e.uid === pr.targetUid && e.alive) || null;
        if (!tg) {
          let bd = 460 * 460;
          for (const e of G.enemies) { if (!e.alive) continue; const d2 = dist2(pr.x, pr.y, e.x, e.y); if (d2 < bd) { bd = d2; tg = e; } }
        }
        if (tg) steer(pr, tg.x, tg.y, 2.6 * pr.homing, dt);
      } else if (pr.owner && pr.owner.alive) {
        steer(pr, pl.x, pl.y, 1.9 * pr.homing, dt);
      }
    }
    pr.x += pr.vx * dt; pr.y += pr.vy * dt; pr.life -= dt;
    if (pr.from === 'p') {
      if (pr.kind === 'cinder' && Math.random() < dt * 26) spawnMotes(pr.x, pr.y, 1, pr.color, 26, 0.3, 1.8);
      for (const e of G.enemies) {
        if (!e.alive || pr.hit.has(e.uid)) continue;
        if (dist(pr.x, pr.y, e.x, e.y) <= e.radius + pr.radius + 4) {
          pr.hit.add(e.uid);
          const opts = { color: pr.color, knock: 12 };
          if (pr.status) { opts.status = pr.status; opts.statusOpts = pr.statusOpts || { dps: 3.5, dur: 3 }; }
          const dealt = dealDamageToEnemy(e, pr.dmg, opts);
          applyLifesteal(dealt);
          if (pr.explodeRadius) {
            const ex = pr.x, ey = pr.y;
            projectileExplode(ex, ey, pr.explodeRadius, 0, pr.color); sound.sfx('hit', { pitch: 1.2 });
            for (const o of G.enemies) if (o.alive && o !== e && dist(o.x, o.y, ex, ey) <= pr.explodeRadius + o.radius) dealDamageToEnemy(o, pr.dmg * 0.55, { color: pr.color, knock: 10 });
          }
          if (!pr.pierce) { G.projectiles.splice(i, 1); break; }
        }
      }
      if (!pr.pierce && pr.life > 0 && pr.hit.size > 0 && G.projectiles[i] !== pr) continue;
    } else {
      // enemy projectile
      if (pr.owner && !pr.owner.alive && !pr.splash) { /* let lingering shots fly */ }
      const hitPlayer = pl.dodgeTimer <= 0 && dist(pr.x, pr.y, pl.x, pl.y) <= 22 + pr.radius;
      if (hitPlayer) {
        if (pr.splash) {
          G.effects.push({ kind: 'nova', x: pr.x, y: pr.y, r: 0, maxR: pr.splash, t: 0, dur: 0.38, color: pr.color });
          spawnMotes(pr.x, pr.y, 10, pr.color, 150, 0.5, 2.6);
          sound.sfx('hit', { pitch: 0.75 });
          if (dist(pr.x, pr.y, pl.x, pl.y) <= pr.splash + 10) damagePlayer(pr.dmg, pr.cause, pr.owner);
          if (G.pet && run?.pet && run.pet.fainted <= 0 && dist(pr.x, pr.y, G.pet.x, G.pet.y) <= pr.splash + 8) damagePet(pr.dmg * 0.7);
        } else {
          damagePlayer(pr.dmg, pr.cause, pr.owner);
          spawnMotes(pr.x, pr.y, 6, pr.color, 130, 0.4, 2.2);
        }
        G.projectiles.splice(i, 1); continue;
      }
      // enemy splash shots can clip the pet directly
      if (pr.splash && G.pet && run?.pet && run.pet.fainted <= 0 && dist(pr.x, pr.y, G.pet.x, G.pet.y) <= 22 + pr.radius) {
        damagePet(pr.dmg * 0.6); G.effects.push({ kind: 'nova', x: pr.x, y: pr.y, r: 0, maxR: pr.splash, t: 0, dur: 0.34, color: pr.color });
        G.projectiles.splice(i, 1); continue;
      }
    }
    if (pr.life <= 0 || pr.x < 0 || pr.y < 0 || pr.x > WORLD.w || pr.y > WORLD.h) {
      const idx = G.projectiles.indexOf(pr);
      if (idx >= 0) G.projectiles.splice(idx, 1);
    }
  }
}

function updateWaves(dt) {
  for (let i = G.waves.length - 1; i >= 0; i--) {
    const w = G.waves[i];
    w.x += Math.cos(w.ang) * w.speed * dt; w.y += Math.sin(w.ang) * w.speed * dt; w.life -= dt;
    w.t = (w.t || 0) + dt;
    for (const e of G.enemies) {
      if (!e.alive || w.hit.has(e.uid)) continue;
      if (dist(w.x, w.y, e.x, e.y) <= (w.width || 60) * 0.5 + e.radius + 6) {
        w.hit.add(e.uid);
        const opts = { color: w.color, knock: 16 };
        if (w.status) { opts.status = w.status; opts.statusOpts = { dps: 4, dur: 3 }; }
        const dealt = dealDamageToEnemy(e, w.dmg, opts);
        applyLifesteal(dealt);
      }
    }
    if (w.life <= 0) G.waves.splice(i, 1);
  }
}

function updateTelegraphs(dt) {
  const p = G.player;
  for (let i = G.telegraphs.length - 1; i >= 0; i--) {
    const tg = G.telegraphs[i];
    tg.t += dt;
    if (tg.t >= tg.dur) {
      G.telegraphs.splice(i, 1);
      if (tg.visual) continue;
      G.effects.push({ kind: 'nova', x: tg.x, y: tg.y, r: 0, maxR: tg.r + 8, t: 0, dur: 0.42, color: tg.color });
      G.effects.push({ kind: 'ring', x: tg.x, y: tg.y, r: 0, maxR: tg.r + 14, t: 0, dur: 0.5, color: '#ffffff' });
      spawnMotes(tg.x, tg.y, 8, tg.color, 180, 0.5, 2.6);
      sound.sfx('heavy', { pitch: 0.9 + Math.random() * 0.25 });
      shake(8);
      if (run && dist(p.x, p.y, tg.x, tg.y) <= tg.r + 12) damagePlayer(tg.dmg, tg.cause || 'a telegraphed strike', tg.owner);
      if (run?.pet && G.pet && run.pet.fainted <= 0 && dist(G.pet.x, G.pet.y, tg.x, tg.y) <= tg.r + 10) damagePet(tg.dmg * (tg.petMul || 0.6));
    }
  }
}

function updateTimers(dt) {
  for (let i = G.timers.length - 1; i >= 0; i--) {
    const tm = G.timers[i];
    tm.t -= dt;
    if (tm.t <= 0) {
      G.timers.splice(i, 1);
      try { tm.fn(); } catch (err) { console.error(err); }
    }
  }
}

function updateEffects(dt) {
  for (let i = G.effects.length - 1; i >= 0; i--) {
    const fx = G.effects[i];
    fx.t += dt;
    if (fx.kind === 'mote') { fx.x += fx.vx * dt; fx.y += fx.vy * dt; fx.vx *= (1 - dt * 2.2); fx.vy = fx.vy * (1 - dt * 2.2) + 40 * dt; }
    if (fx.t >= fx.dur) G.effects.splice(i, 1);
  }
  for (let i = G.texts.length - 1; i >= 0; i--) {
    const tx = G.texts[i]; tx.t += dt;
    if (tx.t >= tx.dur) G.texts.splice(i, 1);
  }
}

// ============================================================
// WORLD EVENTS
// ============================================================
function showAreaTitle(b) {
  if (!b) return;
  const el = $('areaTitle');
  el.querySelector('.area-kicker').textContent = `DAY ${roman(clockInfo(meta.worldTime).day)} · THE IKAI OPENS`;
  $('areaTitleJp').textContent = b.jp;
  $('areaTitleName').textContent = b.name.toUpperCase();
  $('areaTitleSub').textContent = b.sub;
  el.hidden = false; el.classList.remove('show');
  void el.offsetWidth; el.classList.add('show');
  G.areaTimer = 3.6;
}
function showEventBanner(title, text) {
  const el = $('eventBanner');
  el.innerHTML = `<b>${escapeHTML(title)}</b><span>${escapeHTML(text)}</span>`;
  el.hidden = false; el.classList.remove('show');
  void el.offsetWidth; el.classList.add('show');
  clearTimeout(showEventBanner._to);
  showEventBanner._to = setTimeout(() => { el.classList.remove('show'); setTimeout(() => { if (!el.classList.contains('show')) el.hidden = true; }, 500); }, 4200);
}

function spawnRaid(count, label) {
  const p = G.player;
  const base = Math.floor(meta.worldTime * 10);
  const type = ENEMY_TYPES.marauder;
  for (let i = 0; i < count; i++) {
    const a = Math.random() * TAU, r = 360 + Math.random() * 120;
    const [x, y] = clampWorld(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r, 70);
    // find a free-ish angle
    const e = makeEnemy(type, x, y, `raid_${base}_${i}`, { level: clamp(3 + Math.floor(run.level * 0.7), 3, 12), name: label, isClan: true, clanColor: '#ff5a3c', accent: '#ff9a6a', aggro: 900, xpScale: 1.2, summoned: true });
    e.aggroed = true; e.state = 'chase'; e.homeX = x; e.homeY = y;
    addEnemy(e);
  }
}

function updateEvents(dt) {
  // active temp event
  if (G.events.active) {
    G.events.timer -= dt;
    if (G.events.timer <= 0) {
      if (G.events.active === 'blood_moon') { G.bloodMoon = false; feed('The blood moon sets. The dead forget your name — for now.', 'quiet'); }
      G.events.active = null;
    }
  }
  G.events.next -= dt;
  if (G.events.next > 0) return;
  G.events.next = 130 + Math.random() * 70;
  G.events.count++;
  const roll = Math.random();
  const p = G.player;
  if (roll < 0.34) {
    G.events.active = 'blood_moon'; G.events.timer = 46; G.bloodMoon = true;
    showEventBanner('BLOOD MOON RISES', 'Every monster remembers your name. Foes hit harder and yield more.');
    feed('<b>A blood moon rises.</b> Foes deal +12% damage and yield +30% experience and ryo.', 'red');
    sound.sfx('event');
  } else if (roll < 0.7) {
    spawnRaid(4, 'Clan Raider');
    showEventBanner('CLAN RAID', 'A warband has caught your scent. They are already close.');
    feed('<b>Clan raiders</b> have found your trail.', 'red');
    sound.sfx('roar', { pitch: 1.3 });
  } else {
    // herd / wandering colossus
    if (Math.random() < 0.45) {
      const tpl = BOSSES[2];
      const a = Math.random() * TAU;
      const [x, y] = clampWorld(p.x + Math.cos(a) * 520, p.y + Math.sin(a) * 520, 80);
      const e = makeEnemy(tpl, x, y, `wander_colossus_${G.events.count}`, {
        boss: true, bossSkill: true, isWanderColossus: true, level: clamp(run.level + 2, 5, 12), hpScale: 0.24, dmgScale: 0.62, aggro: 900,
        name: 'Wandering Colossus', radius: 42, xpScale: 0.55, coinScale: 0.5, skills: ['slam', 'charge', 'shards'], speedScale: 0.9, unique: null, aggroOverride: true,
      });
      e.aggroed = true; e.state = 'chase'; e.homeX = x; e.homeY = y; e.skillCd = 2.2; e.carrying = null;
      addEnemy(e);
      showEventBanner('THE EARTH SHUDDERS', 'A wandering Colossus has risen nearby. It has noticed you.');
      feed('<b>A Wandering Colossus</b> walks the ash. It is not the true Colossus — but it is enough.', 'red');
      sound.sfx('roar');
    } else {
      const a = Math.random() * TAU;
      const types = ['stagl', 'wraith', 'drake'];
      const tpl = ENEMY_TYPES[types[Math.floor(Math.random() * types.length)]];
      for (let i = 0; i < 4; i++) {
        const aa = a + i * 0.5 + Math.random() * 0.2;
        const [x, y] = clampWorld(p.x + Math.cos(aa) * (430 + Math.random() * 100), p.y + Math.sin(aa) * (430 + Math.random() * 100), 70);
        const e = makeEnemy(tpl, x, y, `herd_${G.events.count}_${i}`, { level: clamp(tpl.level + 1 + Math.floor(run.level * 0.35), 2, 13), aggro: 900 });
        e.aggroed = false; e.homeX = x; e.homeY = y; e.wanderR = 120;
        addEnemy(e);
      }
      showEventBanner('A RESTLESS HERD', 'Something has been driven out of its territory. It is close.');
      feed('A restless herd of beasts crosses the land nearby.', 'gold');
      sound.sfx('event');
    }
  }
}

// ============================================================
// CAMERA, INPUT HELPERS, ACTION BAR & HUD
// ============================================================
function resizeGame() {
  const cv = $('gameCanvas');
  const w = Math.max(320, window.innerWidth), h = Math.max(320, window.innerHeight);
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  G.view.w = w; G.view.h = h; G.view.dpr = dpr;
  const tw = Math.round(w * dpr), th = Math.round(h * dpr);
  if (cv.width !== tw || cv.height !== th) { cv.width = tw; cv.height = th; }
  const base = clamp(Math.min(w / 1180, h / 690), 0.62, 1.28);
  G.cam.zoom = base * (w < 720 ? 0.94 : 1);
}

function screenToWorld(sx, sy) {
  return { x: (sx - G.view.w / 2) / G.cam.zoom + G.cam.x, y: (sy - G.view.h / 2) / G.cam.zoom + G.cam.y };
}
function worldToScreen(wx, wy) {
  return { x: (wx - G.cam.x) * G.cam.zoom + G.view.w / 2, y: (wy - G.cam.y) * G.cam.zoom + G.view.h / 2 };
}
function pointerWorld(ev) {
  const rect = $('gameCanvas').getBoundingClientRect();
  return { x: (ev.clientX - rect.left - G.view.w / 2) / G.cam.zoom + G.cam.x, y: (ev.clientY - rect.top - G.view.h / 2) / G.cam.zoom + G.cam.y };
}

function moveVector() {
  const k = G.keys;
  let x = 0, y = 0;
  if (k.a || k.arrowleft) x -= 1;
  if (k.d || k.arrowright) x += 1;
  if (k.w || k.arrowup) y -= 1;
  if (k.s || k.arrowdown) y += 1;
  x += G.touch.mx; y += G.touch.my;
  const mag = Math.hypot(x, y);
  if (mag > 1) { x /= mag; y /= mag; }
  return { x, y, mag: Math.min(1, mag) };
}

function slotDefs() {
  const w = getWeapon();
  const br = build.breath, sec = stats.secret, mag = build.calling.magic;
  const list = [
    { id: 'strike', key: 'LMB', glyph: w ? (w.type === 'fists' ? '拳' : w.type === 'staff' ? '杖' : w.type === 'scythe' ? '鎌' : w.type === 'chain' ? '鎖' : w.type === 'daggers' ? '双' : '斬') : '斬', name: 'Strike', color: w?.color || '#d7b26a' },
    { id: 'breath', key: 'RMB', glyph: br.glyph, name: br.art.name, color: br.color },
    { id: 'secret', key: 'Q', glyph: sec.glyph, name: sec.name, color: sec.color },
    { id: 'magic', key: 'F', glyph: mag.glyph, name: mag.name, color: mag.color },
    { id: 'flask', key: 'R', glyph: '薬', name: 'Flask', color: '#8fe6a8' },
    { id: 'dodge', key: 'SPC', glyph: '疾', name: 'Dodge', color: '#c9d4e2' },
  ];
  if (run?.pet) list.push({ id: 'beast', key: 'G', glyph: run.pet.kind === 'fawn' ? '星' : run.pet.kind === 'raven' ? '烏' : '駆', name: petAbilityDef(run.pet.kind)?.name || 'Beast', color: '#f3a6b8' });
  if (run?.pet?.kind === 'strider') list.push({ id: 'mount', key: 'H', glyph: '鞍', name: 'Mount', color: '#d9c7ff' });
  return list;
}

function buildActionBar() {
  const bar = $('actionBar');
  if (!bar) return;
  bar.innerHTML = slotDefs().map(s => `
    <button class="action-slot" data-action="hotbar" data-slot="${s.id}" title="${escapeHTML(s.name)}" style="--accent:${s.color}">
      <span class="slot-cool"></span>
      <span class="slot-key">${s.key}</span>
      <span class="slot-glyph">${s.glyph}</span>
      <span class="slot-name">${escapeHTML(s.name)}</span>
      <span class="slot-cost"></span>
    </button>`).join('');
  G._slotEls = {};
  bar.querySelectorAll('.action-slot').forEach(el => { G._slotEls[el.dataset.slot] = el; });
}

function updateHUD(force = false, dt = 0.016) {
  if (!run || !stats) return;
  const hc = G._hud || (G._hud = {});
  const txt = (id, v) => { if (force || hc[id] !== v) { hc[id] = v; const el = $(id); if (el) el.textContent = v; } };
  const styleV = (key, el, prop, v) => { if (force || hc[key] !== v) { hc[key] = v; if (el) el.style[prop] = v; } };
  const cls = (key, el, name, on) => { if (force || hc[key] !== on) { hc[key] = on; if (el) el.classList.toggle(name, !!on); } };

  const p = G.player, st = stats, b = build;
  const hpR = clamp(run.hp / st.maxHp, 0, 1);
  G.hudGhost = Math.max(hpR, G.hudGhost - dt * 0.22);
  const hpFill = $('hpFill'), hpGhost = $('hpGhost');
  if (hpFill) hpFill.style.width = (hpR * 100).toFixed(2) + '%';
  if (hpGhost) hpGhost.style.width = (G.hudGhost * 100).toFixed(2) + '%';
  const hpWrap = $('hpBar');
  if (hpWrap) hpWrap.classList.toggle('low', hpR < 0.28);
  txt('hpText', `${Math.max(0, Math.ceil(run.hp))} / ${st.maxHp}`);
  styleV('staW', $('staminaFill'), 'width', (clamp(run.stamina / st.maxStamina, 0, 1) * 100).toFixed(1) + '%');
  styleV('manaW', $('manaFill'), 'width', (clamp(run.mana / st.maxMana, 0, 1) * 100).toFixed(1) + '%');
  styleV('sanW', $('sanityFill'), 'width', (clamp(run.sanity / st.maxSanity, 0, 1) * 100).toFixed(1) + '%');

  const lung = clamp(run.lung, 0, 100);
  txt('lungText', `${Math.floor(lung)}%`);
  const pips = $('lungPips');
  if (pips) {
    const lit = Math.floor((lung + 0.01) / 20);
    if (hc.pips !== lit || force) {
      hc.pips = lit;
      for (let i = 0; i < pips.children.length; i++) pips.children[i].classList.toggle('on', i < lit);
    }
  }

  txt('hudName', run.forge.name);
  txt('hudTitle', b.lineage.epithet + (b.graft ? ` · ${b.graft.adj}` : ''));
  txt('hudSub', `${b.calling.name.toUpperCase()} · ${b.lineage.short.toUpperCase()}-BLOODED${run.grimoire ? ` · ${st.secretClass.toUpperCase()}` : ''}`);
  txt('hudGlyph', st.classGlyph || b.calling.glyph);
  txt('hudLevel', String(run.level));
  txt('hudCoins', fmt(run.coins));

  const bi = biomeAt(p.x, p.y);
  const clock = clockInfo(meta.worldTime || 0);
  txt('locJp', bi.jp);
  txt('locName', bi.name.toUpperCase());
  txt('locTime', `Day ${roman(clock.day)} · ${clock.label} · ${clock.phase}`);

  // status chips
  const chips = [];
  if (G.bloodMoon) chips.push('<span class="chip red">BLOOD MOON</span>');
  if (run.sanity < 30) chips.push('<span class="chip violet">FRAYED MIND</span>');
  if (hpR < 0.25) chips.push('<span class="chip red">NEAR DEATH</span>');
  if (run.pet && G.pet && run.pet.fainted > 0) chips.push('<span class="chip gray">BEAST FALLEN</span>');
  if (G.events.active && G.events.active !== 'blood_moon') chips.push('<span class="chip gold">EVENT</span>');
  const chipHTML = chips.join('');
  if (hc.chips !== chipHTML) { hc.chips = chipHTML; const sr = $('statusRow'); if (sr) sr.innerHTML = chipHTML; }

  // boss bar
  const bossBar = $('bossBar');
  const boss = G.boss && G.boss.alive && G.boss.aggroed ? G.boss : null;
  if (bossBar) {
    if (boss) {
      if (bossBar.hidden) bossBar.hidden = false;
      txt('bossName', boss.name.toUpperCase());
      txt('bossSub', `${boss.boss ? 'WORLD BOSS' : boss.elite ? 'ELITE' : 'CHAMPION'} · LV. ${boss.level}`);
      const bf = $('bossFill'); if (bf) bf.style.width = (clamp(boss.hp / boss.maxHp, 0, 1) * 100).toFixed(1) + '%';
    } else if (!bossBar.hidden) bossBar.hidden = true;
  }

  // pet card
  const petCard = $('petCard');
  if (petCard) {
    if (run.pet && G.pet) {
      if (petCard.hidden) petCard.hidden = false;
      txt('petName', G.pet.def.name);
      const ps = $('petHpFill'); if (ps) ps.style.width = (clamp(G.pet.hp / G.pet.maxHp, 0, 1) * 100).toFixed(1) + '%';
      const fallen = run.pet.fainted > 0 ? ` · FALLEN ${Math.ceil(run.pet.fainted)}s` : '';
      txt('petSub', `Lv. ${run.pet.level} · [G] ${G.pet.def.ability.name}${fallen}`);
    } else if (!petCard.hidden) petCard.hidden = true;
  }

  // action bar
  if (G._slotEls) {
    const w = getWeapon(), br = b.breath.art, sec = st.secret, mag = b.calling.magic;
    const cdMax = { strike: w?.interval || 0.4, breath: br.cd, secret: sec.cd, magic: mag.cd, flask: 0.7, dodge: 0.42, beast: run.pet ? (petAbilityDef(run.pet.kind)?.cd || 1) : 1, mount: 1 };
    const dims = {
      strike: !w,
      breath: run.lung < br.cost,
      secret: run.hp <= Math.round(st.maxHp * (sec.cost.hpPct || 0)) + 1 || (sec.cost.sanity || 0) > run.sanity || (sec.cost.stamina || 0) > run.stamina,
      magic: run.mana < mag.cost.mana,
      flask: run.flasks <= 0,
      dodge: run.stamina < 22 * (st.mods.dodgeCost || 1),
      beast: !run.pet || run.pet.fainted > 0,
      mount: !run.pet || run.pet.kind !== 'strider' || run.pet.fainted > 0,
    };
    for (const id of Object.keys(G._slotEls)) {
      const el = G._slotEls[id];
      const ratio = clamp((G.cd[id] || 0) / Math.max(0.05, cdMax[id]), 0, 1);
      const cool = el.querySelector('.slot-cool');
      if (cool) cool.style.height = (ratio * 100).toFixed(1) + '%';
      cls('slotDim_' + id, el, 'dim', dims[id]);
      if (id === 'flask') { const c = el.querySelector('.slot-cost'); if (c) c.textContent = `${run.flasks}`; }
      if (id === 'mount') cls('slotOn_mount', el, 'active', !!p.mounted);
    }
  }
}

// ============================================================
// WORLD RENDERING — landmarks, remains, scenery & effects
// ============================================================
function wLabel(ctx, x, y, title, sub, color = '#f0e2c8', alpha = 1) {
  if (alpha <= 0.02) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 13px "Barlow Condensed", "Arial Narrow", sans-serif';
  const tw = ctx.measureText(title).width;
  let sw = 0;
  if (sub) { ctx.font = '500 11px "Barlow Condensed", "Arial Narrow", sans-serif'; sw = ctx.measureText(sub).width; }
  const bw = Math.max(tw, sw) + 22;
  const bh = sub ? 34 : 22;
  ctx.fillStyle = 'rgba(7,6,8,0.72)';
  ctx.beginPath(); ctx.roundRect(x - bw / 2, y - bh / 2, bw, bh, 3); ctx.fill();
  ctx.strokeStyle = rgba(color, 0.45); ctx.lineWidth = 1; ctx.stroke();
  ctx.fillStyle = color; ctx.font = '700 13px "Barlow Condensed", "Arial Narrow", sans-serif';
  ctx.fillText(title, x, sub ? y - 6 : y + 0.5);
  if (sub) { ctx.fillStyle = 'rgba(228,214,192,0.72)'; ctx.font = '500 11px "Barlow Condensed", "Arial Narrow", sans-serif'; ctx.fillText(sub, x, y + 8); }
  ctx.restore();
}

function glowBlob(ctx, x, y, r, color, a = 0.5) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(color, a)); g.addColorStop(0.5, rgba(color, a * 0.35)); g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
}

function drawFlickerFlame(ctx, x, y, s, color, t, seed = 0) {
  const f = 0.86 + Math.sin(t * 8.7 + seed) * 0.09 + Math.sin(t * 13.1 + seed * 2) * 0.05;
  glowBlob(ctx, x, y - 6 * s, 58 * s, color, 0.4 * f);
  ctx.fillStyle = rgba(color, 0.85);
  ctx.beginPath(); ctx.moveTo(x - 5 * s, y); ctx.quadraticCurveTo(x - 8 * s, y - 10 * s * f, x + Math.sin(t * 6 + seed) * 2 * s, y - 22 * s * f);
  ctx.quadraticCurveTo(x + 8 * s, y - 10 * s * f, x + 5 * s, y); ctx.closePath(); ctx.fill();
  ctx.fillStyle = `rgba(255,244,214,${0.8 * f})`;
  ctx.beginPath(); ctx.moveTo(x - 2.2 * s, y - 1); ctx.quadraticCurveTo(x - 3 * s, y - 8 * s * f, x + Math.sin(t * 9 + seed) * 1.2 * s, y - 14 * s * f);
  ctx.quadraticCurveTo(x + 3 * s, y - 7 * s, x + 2.2 * s, y - 1); ctx.closePath(); ctx.fill();
}

function drawShrine(ctx, p, t, near) {
  const { x, y } = p;
  glowBlob(ctx, x, y - 24, 150, '#ff9a52', 0.16 + Math.sin(t * 2.1) * 0.03);
  // stone dais
  ctx.fillStyle = '#16131a'; ctx.beginPath(); ctx.ellipse(x, y + 10, 74, 28, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#221d24'; ctx.beginPath(); ctx.ellipse(x, y + 4, 64, 23, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(215,178,106,0.32)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(x, y + 4, 64, 23, 0, 0, TAU); ctx.stroke();
  ctx.strokeStyle = 'rgba(215,178,106,0.18)'; ctx.beginPath(); ctx.ellipse(x, y + 4, 50, 17, 0, 0, TAU); ctx.stroke();
  // torii pillars
  for (const s of [-1, 1]) {
    const px = x + s * 36;
    ctx.fillStyle = '#3b1412'; ctx.fillRect(px - 5, y - 108, 10, 108);
    ctx.fillStyle = '#5a201b'; ctx.fillRect(px - 5, y - 108, 3.5, 108);
    ctx.fillStyle = '#1a0c0d'; ctx.fillRect(px - 9, y - 6, 18, 7);
  }
  // beams
  ctx.fillStyle = '#2b1010'; ctx.fillRect(x - 56, y - 100, 112, 9);
  ctx.fillStyle = '#401715'; ctx.beginPath(); ctx.moveTo(x - 70, y - 116); ctx.quadraticCurveTo(x, y - 128, x + 70, y - 116); ctx.lineTo(x + 64, y - 105); ctx.quadraticCurveTo(x, y - 115, x - 64, y - 105); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(232,116,74,0.55)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(x - 58, y - 121); ctx.quadraticCurveTo(x, y - 131, x + 58, y - 121); ctx.stroke();
  // plaque
  ctx.fillStyle = '#0e0c10'; ctx.fillRect(x - 8, y - 99, 16, 19); ctx.strokeStyle = 'rgba(215,178,106,0.55)'; ctx.lineWidth = 1; ctx.strokeRect(x - 8, y - 99, 16, 19);
  ctx.fillStyle = '#d7b26a'; ctx.font = '700 12px "Noto Serif JP", serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('社', x, y - 88);
  // brazier in front
  const bx = x, by = y + 8;
  ctx.fillStyle = '#151116'; ctx.beginPath(); ctx.moveTo(bx - 15, by - 24); ctx.lineTo(bx + 15, by - 24); ctx.lineTo(bx + 10, by - 8); ctx.lineTo(bx - 10, by - 8); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#2a2027'; ctx.fillRect(bx - 4, by - 8, 8, 12); ctx.fillRect(bx - 13, by + 3, 26, 5);
  ctx.strokeStyle = 'rgba(215,178,106,0.45)'; ctx.lineWidth = 1.2; ctx.strokeRect(bx - 15, by - 24, 30, 4);
  drawFlickerFlame(ctx, bx, by - 24, 1.0, '#ff9a52', t, 3);
  // embers
  for (let i = 0; i < 4; i++) {
    const a = ((t * 0.32 + i * 0.27) % 1);
    ctx.fillStyle = `rgba(255,170,90,${(1 - a) * 0.7})`;
    ctx.beginPath(); ctx.arc(bx + Math.sin(t * 1.6 + i * 2.3) * 16, by - 34 - a * 62, 1.6 - a * 0.8, 0, TAU); ctx.fill();
  }
  if (near) wLabel(ctx, x, y - 158, p.name.toUpperCase(), 'SHRINE · REST TO RESTORE LIFE & FLASKS', '#ffbd7a', near);
}

function drawLantern(ctx, p, t, near) {
  const { x, y } = p;
  const col = p.color || '#ffd9a1';
  glowBlob(ctx, x, y - 62, 120, col, 0.24 + Math.sin(t * 2.4 + x) * 0.04);
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(x, y + 4, 24, 9, 0, 0, TAU); ctx.fill();
  // plinth
  ctx.fillStyle = '#1a1820'; ctx.beginPath(); ctx.moveTo(x - 20, y); ctx.lineTo(x + 20, y); ctx.lineTo(x + 14, y - 12); ctx.lineTo(x - 14, y - 12); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#2a2832'; ctx.fillRect(x - 6, y - 58, 12, 46);
  ctx.fillStyle = '#3a3742'; ctx.fillRect(x - 6, y - 58, 4, 46);
  // lamp housing
  ctx.fillStyle = '#16151b'; ctx.beginPath(); ctx.roundRect(x - 13, y - 86, 26, 30, 4); ctx.fill();
  const flick = 0.82 + Math.sin(t * 7.4 + x) * 0.1 + Math.sin(t * 3.1) * 0.06;
  const lg = ctx.createLinearGradient(x, y - 84, x, y - 60); lg.addColorStop(0, `rgba(255,244,214,${0.92 * flick})`); lg.addColorStop(1, rgba(col, 0.85 * flick));
  ctx.fillStyle = lg; ctx.fillRect(x - 8, y - 82, 16, 22);
  ctx.strokeStyle = 'rgba(20,16,20,0.8)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(x - 8, y - 71); ctx.lineTo(x + 8, y - 71); ctx.moveTo(x, y - 82); ctx.lineTo(x, y - 60); ctx.stroke();
  // roof
  ctx.fillStyle = '#26232c'; ctx.beginPath(); ctx.moveTo(x - 20, y - 86); ctx.lineTo(x, y - 100); ctx.lineTo(x + 20, y - 86); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = rgba(col, 0.5); ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(x - 19, y - 86); ctx.lineTo(x, y - 99); ctx.lineTo(x + 19, y - 86); ctx.stroke();
  // light pool
  const pool = ctx.createRadialGradient(x, y + 6, 0, x, y + 6, 78); pool.addColorStop(0, rgba(col, 0.18)); pool.addColorStop(1, rgba(col, 0));
  ctx.fillStyle = pool; ctx.beginPath(); ctx.ellipse(x, y + 6, 78, 30, 0, 0, TAU); ctx.fill();
  if (near) wLabel(ctx, x, y - 124, p.name.toUpperCase(), 'LANTERN · REST TO RESTORE LIFE & FLASKS', col, near);
}

function drawForge(ctx, p, t, near) {
  const { x, y } = p, smith = SMITHS[p.smith] || SMITHS.hagane;
  const col = smith.color;
  glowBlob(ctx, x, y - 28, 170, col, 0.2 + Math.sin(t * 3.1) * 0.04);
  // gaping furnace mouth
  ctx.fillStyle = '#0c0a0d'; ctx.beginPath(); ctx.ellipse(x + 4, y - 22, 62, 44, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(215,178,106,0.25)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x + 4, y - 22, 62, 44, 0, 0, TAU); ctx.stroke();
  // roof / arch
  ctx.fillStyle = '#151117'; ctx.beginPath(); ctx.moveTo(x - 66, y - 38); ctx.quadraticCurveTo(x - 56, y - 112, x + 6, y - 120); ctx.quadraticCurveTo(x + 64, y - 112, x + 70, y - 38); ctx.lineTo(x + 54, y - 24); ctx.lineTo(x + 50, y - 66); ctx.quadraticCurveTo(x + 4, y - 92, x - 46, y - 64); ctx.lineTo(x - 50, y - 22); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,120,60,0.35)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(x - 60, y - 48); ctx.quadraticCurveTo(x - 48, y - 108, x + 6, y - 116); ctx.quadraticCurveTo(x + 58, y - 108, x + 64, y - 48); ctx.stroke();
  // forge mouth glow
  const fg = ctx.createRadialGradient(x, y - 16, 2, x, y - 16, 44); fg.addColorStop(0, '#ffd9a0'); fg.addColorStop(0.35, col); fg.addColorStop(0.85, 'rgba(60,14,8,0.85)'); fg.addColorStop(1, 'rgba(10,6,8,0.9)');
  ctx.fillStyle = fg; ctx.beginPath(); ctx.ellipse(x, y - 14, 34, 25, 0, 0, TAU); ctx.fill();
  // anvil
  ctx.fillStyle = '#24222a'; ctx.beginPath(); ctx.moveTo(x + 44, y + 8); ctx.lineTo(x + 82, y + 8); ctx.lineTo(x + 82, y - 4); ctx.lineTo(x + 98, y - 4); ctx.lineTo(x + 92, y - 14); ctx.lineTo(x + 52, y - 14); ctx.lineTo(x + 42, y - 8); ctx.lineTo(x + 54, y - 4); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#17151b'; ctx.fillRect(x + 58, y + 8, 12, 10);
  // hammer
  ctx.save(); ctx.translate(x + 76, y - 34 + Math.sin(t * 5.4) * 3); ctx.rotate(0.5 + Math.sin(t * 5.4) * 0.15);
  ctx.fillStyle = '#6e4a2c'; ctx.fillRect(-3, 0, 6, 32); ctx.fillStyle = '#3d3b44'; ctx.fillRect(-11, -8, 22, 10); ctx.restore();
  // sparks
  for (let i = 0; i < 5; i++) {
    const a = (t * 0.9 + i * 0.2) % 1;
    ctx.fillStyle = `rgba(255,${150 + i * 12},70,${(1 - a) * 0.85})`;
    ctx.beginPath(); ctx.arc(x + 66 + Math.sin(i * 7 + t * 2) * 18 * a, y - 8 - a * 38, 1.8 * (1 - a) + 0.5, 0, TAU); ctx.fill();
  }
  // smoke
  for (let i = 0; i < 5; i++) {
    const a = ((t * 0.14 + i * 0.2) % 1);
    ctx.fillStyle = `rgba(120,112,116,${0.22 * (1 - a)})`;
    ctx.beginPath(); ctx.arc(x - 22 + Math.sin(t * 0.7 + i * 2) * 14 + a * 16, y - 112 - a * 96, 9 + a * 20, 0, TAU); ctx.fill();
  }
  if (near) wLabel(ctx, x, y - 146, p.name.toUpperCase(), `${smith.name.toUpperCase()} · LEGENDARY FORGE [E]`, col, near);
}

function drawLeyline(ctx, p, t, near) {
  const { x, y } = p, col = p.color || '#8fd7ff';
  const pulse = 0.7 + Math.sin(t * 1.7 + x) * 0.3;
  // beam
  const bg = ctx.createLinearGradient(x, y, x, y - 250); bg.addColorStop(0, rgba(col, 0.34)); bg.addColorStop(0.6, rgba(col, 0.1)); bg.addColorStop(1, rgba(col, 0));
  ctx.fillStyle = bg; ctx.beginPath(); ctx.moveTo(x - 22, y); ctx.lineTo(x - 6, y - 250); ctx.lineTo(x + 6, y - 250); ctx.lineTo(x + 22, y); ctx.closePath(); ctx.fill();
  glowBlob(ctx, x, y - 36, 92, col, 0.32 * pulse);
  // ground rune
  ctx.save(); ctx.translate(x, y); ctx.scale(1, 0.42); ctx.rotate(t * 0.4);
  ctx.strokeStyle = rgba(col, 0.6); ctx.lineWidth = 2; ctx.setLineDash([10, 8]); ctx.beginPath(); ctx.arc(0, 0, 52, 0, TAU); ctx.stroke();
  ctx.setLineDash([]); ctx.strokeStyle = rgba(col, 0.35); ctx.beginPath(); ctx.arc(0, 0, 36, 0, TAU); ctx.stroke();
  for (let i = 0; i < 6; i++) { const a = i * TAU / 6; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 38, Math.sin(a) * 38); ctx.lineTo(Math.cos(a) * 52, Math.sin(a) * 52); ctx.stroke(); }
  ctx.restore();
  // floating shards
  const shards = [[-16, -54, 13, 34, -0.18], [4, -72, 16, 46, 0.05], [20, -50, 11, 28, 0.24]];
  for (const [sx, sy, w, h, rot] of shards) {
    ctx.save(); ctx.translate(x + sx, y + sy + Math.sin(t * 1.5 + sx) * 5); ctx.rotate(rot + Math.sin(t + sx) * 0.05);
    const g = ctx.createLinearGradient(-w, h / 2, w, -h / 2); g.addColorStop(0, rgba(col, 0.35)); g.addColorStop(0.6, col); g.addColorStop(1, '#ffffff');
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, -h / 2); ctx.lineTo(w, 0); ctx.lineTo(0, h / 2); ctx.lineTo(-w, 0); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, -h / 2); ctx.lineTo(0, h / 2); ctx.stroke();
    ctx.restore();
  }
  for (let i = 0; i < 7; i++) {
    const a = (t * 0.22 + i * 0.143) % 1;
    ctx.fillStyle = rgba(col, (1 - a) * 0.75);
    ctx.beginPath(); ctx.arc(x + Math.sin(i * 9 + t) * 28, y - a * 120, 2.2 * (1 - a) + 0.6, 0, TAU); ctx.fill();
  }
  if (near) wLabel(ctx, x, y - 128, p.name.toUpperCase(), run?.attuned?.[p.id] ? 'ATTUNED' : 'LEYLINE · ATTUNE [+8 MAX MANA]', col, near);
}

function drawTameSpot(ctx, p, t, near) {
  const { x, y } = p, def = PETS[p.pet];
  const col = def?.color || '#d9c7ff';
  const pulse = 0.6 + Math.sin(t * 2 + x * 0.1) * 0.4;
  glowBlob(ctx, x, y - 12, 58, col, 0.2 * pulse);
  ctx.save(); ctx.translate(x, y); ctx.scale(1, 0.42);
  ctx.strokeStyle = rgba(col, 0.5); ctx.lineWidth = 1.8; ctx.setLineDash([5, 6]); ctx.beginPath(); ctx.arc(0, 0, 38, 0, TAU); ctx.stroke(); ctx.restore();
  ctx.save(); ctx.translate(x, y - 4); ctx.scale(0.9, 0.9);
  const bounce = Math.sin(t * 2.2 + x) * 1.5;
  ctx.translate(0, bounce);
  if (p.pet === 'fawn') {
    glowBlob(ctx, 0, -16, 36, col, 0.3);
    ctx.fillStyle = '#8893d8'; ctx.beginPath(); ctx.ellipse(-2, -18, 16, 9, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#6c77be'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
    for (const lx of [-12, 10, -6, 12]) { ctx.beginPath(); ctx.moveTo(lx, -12); ctx.lineTo(lx + 1, 2); ctx.stroke(); }
    ctx.fillStyle = '#c8d2ff'; ctx.beginPath(); ctx.ellipse(13, -28, 7, 5.5, 0.25, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#e8f6ff'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(11, -33); ctx.lineTo(6, -46); ctx.moveTo(9, -38); ctx.lineTo(2, -42); ctx.moveTo(15, -33); ctx.lineTo(19, -47); ctx.moveTo(17, -39); ctx.lineTo(24, -43); ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(15, -29, 1.3, 0, TAU); ctx.fill();
  } else if (p.pet === 'strider') {
    glowBlob(ctx, 0, -22, 42, col, 0.3);
    ctx.fillStyle = '#4b3f68'; ctx.beginPath(); ctx.ellipse(0, -24, 20, 10, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#3a3052'; ctx.lineWidth = 3.2; ctx.lineCap = 'round';
    for (const lx of [-14, -8, 8, 14]) { ctx.beginPath(); ctx.moveTo(lx, -18); ctx.lineTo(lx + (lx < 0 ? -2 : 2), 2); ctx.stroke(); }
    ctx.fillStyle = '#5d4f82'; ctx.beginPath(); ctx.moveTo(14, -28); ctx.lineTo(26, -40); ctx.lineTo(31, -34); ctx.lineTo(20, -22); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#ff9dbb'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(18, -32); ctx.quadraticCurveTo(8, -40 + Math.sin(t * 3) * 2, -2, -34); ctx.stroke();
    ctx.fillStyle = '#ffd9e6'; ctx.beginPath(); ctx.arc(25, -36, 1.4, 0, TAU); ctx.fill();
  } else {
    glowBlob(ctx, 0, -22, 38, col, 0.32);
    ctx.fillStyle = '#181420'; ctx.beginPath(); ctx.ellipse(0, -20, 15, 9, -0.15, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(12, -29, 6.5, 0, TAU); ctx.fill();
    ctx.fillStyle = '#2a2238'; ctx.beginPath(); ctx.moveTo(-10, -22); ctx.quadraticCurveTo(-28, -40, -18, -42); ctx.quadraticCurveTo(-18, -30, -6, -24); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-2, -20); ctx.quadraticCurveTo(-22, -6, -8, -2); ctx.quadraticCurveTo(-2, -10, 4, -17); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffcf73'; ctx.beginPath(); ctx.arc(14, -30.5, 1.5, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#c9a15f'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(19, -28); ctx.lineTo(25, -26); ctx.stroke();
  }
  ctx.restore();
  if (near) wLabel(ctx, x, y - 94, (near === true ? 'BOND WITH ' : '') + def.name.toUpperCase(), p.pet === 'strider' ? 'BEAST · MOUNTABLE [E]' : 'BEAST · BOND [E]', col, near);
}

function drawCamp(ctx, c, t, near) {
  const claimed = !!meta.claimedCamps[c.id];
  const col = c.accent, main = c.color;
  // ground ring
  ctx.save(); ctx.translate(c.x, c.y); ctx.scale(1, 0.46);
  ctx.fillStyle = 'rgba(8,6,8,0.38)'; ctx.beginPath(); ctx.arc(0, 0, c.r, 0, TAU); ctx.fill();
  ctx.strokeStyle = rgba(main, 0.42); ctx.lineWidth = 2.5; ctx.setLineDash([12, 9]); ctx.beginPath(); ctx.arc(0, 0, c.r, 0, TAU); ctx.stroke(); ctx.restore();
  // tents
  for (const [dx, dy, s] of [[-56, -22, 1], [52, -16, 0.9], [-14, -56, 0.75]]) {
    const tx = c.x + dx, ty = c.y + dy;
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(tx, ty + 4, 26 * s, 9 * s, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = claimed ? '#2a2420' : '#2d1a1a'; ctx.beginPath(); ctx.moveTo(tx - 26 * s, ty + 2); ctx.lineTo(tx, ty - 34 * s); ctx.lineTo(tx + 26 * s, ty + 2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = rgba(main, 0.35); ctx.beginPath(); ctx.moveTo(tx, ty - 34 * s); ctx.lineTo(tx + 26 * s, ty + 2); ctx.lineTo(tx + 8 * s, ty + 2); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = rgba(col, 0.5); ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(tx, ty - 34 * s); ctx.lineTo(tx, ty + 2); ctx.stroke();
  }
  // banner pole
  const bx = c.x, by = c.y;
  const sway = Math.sin(t * 2.6 + c.x) * 6;
  ctx.fillStyle = '#241c18'; ctx.fillRect(bx - 2.5, by - 118, 5, 120);
  ctx.fillStyle = '#c9a15f'; ctx.fillRect(bx - 5, by - 124, 10, 7);
  const flagCol = claimed ? '#d7b26a' : main;
  ctx.fillStyle = flagCol; ctx.beginPath(); ctx.moveTo(bx + 2, by - 116); ctx.quadraticCurveTo(bx + 32, by - 110 + sway * 0.4, bx + 58, by - 100 + sway); ctx.lineTo(bx + 44, by - 82 + sway * 0.7); ctx.quadraticCurveTo(bx + 22, by - 90, bx + 2, by - 84); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(10,8,10,0.55)'; ctx.font = '700 15px "Noto Serif JP", serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(claimed ? '旗' : '族', bx + 24, by - 99 + sway * 0.6);
  // campfire in center
  if (!claimed) drawFlickerFlame(ctx, bx, by + 12, 0.72, '#ff8b4a', t, c.x);
  else glowBlob(ctx, bx, by, 70, '#ffcf73', 0.14);
  const alive = CAMP_DEFS.some(() => false);
  const cleared = [...Array(c.members).keys()].every(i => meta.deadIds[`${c.id}_m${i}`]);
  if (near) {
    const sub = claimed ? `HELD BY ${escapeHTML(meta.clanName || 'YOUR BANNER').toUpperCase()}` : cleared ? 'SILENT · CLAIM THE BANNER [E]' : `${c.clan.toUpperCase()} WARBAND`;
    wLabel(ctx, bx, by - 144, claimed ? (meta.claimedCampNames?.[c.id] || c.name).toUpperCase() : c.name.toUpperCase(), sub, claimed ? '#ffd98a' : col, near);
  } else {
    ctx.fillStyle = rgba(flagCol, 0.8); ctx.font = '700 15px "Noto Serif JP", serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('旗', bx + 26, by - 100 + sway * 0.6);
  }
}

function drawOreNode(ctx, o, t, near) {
  const mined = !!meta.harvested[o.id];
  const x = o.x, y = o.y;
  ctx.fillStyle = 'rgba(0,0,0,0.34)'; ctx.beginPath(); ctx.ellipse(x + 3, y + 4, 26, 9, 0, 0, TAU); ctx.fill();
  const rocks = [[-12, -4, 14, 20, -0.2], [4, -8, 17, 28, 0.1], [16, -3, 11, 16, 0.3]];
  for (let i = 0; i < rocks.length; i++) {
    const [dx, dy, w, h, rot] = rocks[i];
    ctx.save(); ctx.translate(x + dx, y + dy); ctx.rotate(rot);
    const g = ctx.createLinearGradient(-w, 0, w, -h); g.addColorStop(0, '#17171d'); g.addColorStop(0.6, mined ? '#2c2c34' : '#3c4049'); g.addColorStop(1, '#777d88');
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-w, 0); ctx.lineTo(-w * 0.6, -h * 0.72); ctx.lineTo(-w * 0.1, -h); ctx.lineTo(w * 0.7, -h * 0.6); ctx.lineTo(w, 0); ctx.closePath(); ctx.fill();
    if (!mined && i !== 0) {
      ctx.strokeStyle = `rgba(140,214,255,${0.55 + Math.sin(t * 2 + i) * 0.2})`; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(-w * 0.4, -h * 0.3); ctx.lineTo(-w * 0.1, -h * 0.62); ctx.lineTo(w * 0.3, -h * 0.45); ctx.stroke();
    }
    ctx.restore();
  }
  if (!mined) {
    glowBlob(ctx, x, y - 14, 44, '#9fd6ff', 0.16 + Math.sin(t * 2.4 + x) * 0.04);
    for (let i = 0; i < 3; i++) { const a = (t * 0.4 + i * 0.33) % 1; ctx.fillStyle = `rgba(170,225,255,${(1 - a) * 0.6})`; ctx.beginPath(); ctx.arc(x + Math.sin(i * 7 + t) * 14, y - 14 - a * 30, 1.5, 0, TAU); ctx.fill(); }
  }
  if (near) wLabel(ctx, x, y - 54, 'BLACK-IRON VEIN', mined ? 'DEPLETED' : `ORE ×${o.n} · HOLD E TO MINE`, '#b7d8f2', near);
}

function drawGrimoire(ctx, g, t, near) {
  const x = g.x, y = g.y;
  const consumed = !!meta.consumedGrimoires[g.id];
  const guardianAlive = !!G.enemies.find(e => e.uid === g.guardian && e.alive);
  glowBlob(ctx, x, y - 44, 110, g.color, consumed ? 0.08 : 0.28 + Math.sin(t * 2 + x) * 0.06);
  // pedestal
  ctx.fillStyle = '#121016'; ctx.beginPath(); ctx.ellipse(x, y + 4, 34, 12, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#1e1b24'; ctx.beginPath(); ctx.moveTo(x - 24, y + 2); ctx.lineTo(x - 16, y - 22); ctx.lineTo(x + 16, y - 22); ctx.lineTo(x + 24, y + 2); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = rgba(g.color, 0.45); ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(x - 16, y - 22); ctx.lineTo(x + 16, y - 22); ctx.stroke();
  if (!consumed) {
    const bob = Math.sin(t * 1.8 + g.x) * 5;
    const by = y - 54 + bob;
    ctx.save(); ctx.translate(x, by); ctx.rotate(Math.sin(t * 1.1) * 0.08);
    // chains if guarded
    if (guardianAlive) {
      ctx.strokeStyle = 'rgba(190,180,170,0.55)'; ctx.lineWidth = 2; ctx.setLineDash([5, 4]);
      ctx.beginPath(); ctx.moveTo(-40, -26); ctx.quadraticCurveTo(-8, 10, 0, 20); ctx.moveTo(40, -26); ctx.quadraticCurveTo(8, 10, 0, 20); ctx.moveTo(-44, 8); ctx.quadraticCurveTo(-10, -6, 0, 16); ctx.moveTo(44, 8); ctx.quadraticCurveTo(10, -6, 0, 16); ctx.stroke(); ctx.setLineDash([]);
    }
    // book
    ctx.fillStyle = '#2a1c24'; ctx.beginPath(); ctx.moveTo(-22, -14); ctx.quadraticCurveTo(-10, -20, 0, -13); ctx.quadraticCurveTo(10, -20, 22, -14); ctx.lineTo(20, 14); ctx.quadraticCurveTo(10, 9, 0, 15); ctx.quadraticCurveTo(-10, 9, -20, 14); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e9dcc5'; ctx.beginPath(); ctx.moveTo(-19, -12); ctx.quadraticCurveTo(-9, -17, -1, -11); ctx.lineTo(-1, 12); ctx.quadraticCurveTo(-9, 7, -18, 12); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(19, -12); ctx.quadraticCurveTo(9, -17, 1, -11); ctx.lineTo(1, 12); ctx.quadraticCurveTo(9, 7, 18, 12); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = rgba(g.color, 0.9); ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(0, 12); ctx.stroke();
    ctx.fillStyle = g.color; ctx.font = '700 12px "Noto Serif JP", serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('呪', -9, -1); ctx.fillText('文', 9, -1);
    ctx.strokeStyle = g.color; ctx.lineWidth = 1.2; ctx.strokeRect(-23, -15, 46, 31);
    // orbiting pages/motes
    for (let i = 0; i < 4; i++) { const a = t * 1.2 + i * TAU / 4; ctx.fillStyle = rgba(g.color, 0.75); ctx.beginPath(); ctx.arc(Math.cos(a) * 34, Math.sin(a) * 18 - 4, 2, 0, TAU); ctx.fill(); }
    ctx.restore();
  }
  if (near) {
    const sub = consumed ? 'ALREADY BOUND' : guardianAlive ? `GUARDED BY ITS ELITE · READ [HOLD E]` : 'UNBOUND GRIMOIRE · READ [HOLD E]';
    wLabel(ctx, x, y - 112, g.name.toUpperCase(), sub, g.color, near);
  }
}

function drawCorpse(ctx, c, t, near) {
  if (meta.harvested[c.uid]) return;
  const x = c.x, y = c.y;
  const age = Math.max(0, ((meta.worldTime || 0) - (c.killedAt || 0)) / 480);
  const fresh = age < 1 ? 1 : age < 3 ? 0.62 : 0.34;
  const big = c.boss ? 1.9 : c.elite ? 1.28 : 1;
  const isPlayer = c.source === 'player';
  const col = c.accent || '#d7b26a';
  // shadow and remains
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.beginPath(); ctx.ellipse(3 * big, 6 * big, 30 * big, 12 * big, 0, 0, TAU); ctx.fill();
  if (isPlayer) {
    // fallen vessel: cloak mound + planted blade
    ctx.fillStyle = '#221c24'; ctx.beginPath(); ctx.ellipse(-6, 2, 30, 13, -0.2, 0, TAU); ctx.fill();
    ctx.fillStyle = rgba(c.color || '#7d6b58', 0.55); ctx.beginPath(); ctx.ellipse(-10, 0, 23, 10, -0.3, 0, TAU); ctx.fill();
    ctx.save(); ctx.translate(16, -10); ctx.rotate(0.24); ctx.fillStyle = '#e5ddd0'; ctx.beginPath(); ctx.moveTo(-3, 6); ctx.lineTo(-2.4, -54); ctx.lineTo(0, -66); ctx.lineTo(2.4, -54); ctx.lineTo(3, 6); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#c9a15f'; ctx.fillRect(-9, 4, 18, 4); ctx.fillStyle = '#3a2a22'; ctx.fillRect(-2.4, 8, 4.8, 18); ctx.restore();
    glowBlob(ctx, 0, -8, 66, '#ffd27a', 0.16 + Math.sin(t * 2.6) * 0.04);
  } else {
    const bodyCol = c.color || '#5f5248';
    ctx.fillStyle = rgba('#0c0a0d', 0.55 * fresh + 0.2); ctx.beginPath(); ctx.ellipse(0, 2, 28 * big, 12 * big, 0.1, 0, TAU); ctx.fill();
    ctx.fillStyle = rgba(bodyCol, 0.8 * fresh + 0.15); ctx.beginPath(); ctx.ellipse(-4, -2, 22 * big, 10 * big, -0.22, 0, TAU); ctx.fill();
    ctx.fillStyle = rgba(col, 0.65 * fresh + 0.12); ctx.beginPath(); ctx.ellipse(9 * big, -6, 12 * big, 5 * big, 0.35, 0, TAU); ctx.fill();
    if (c.boss) {
      ctx.fillStyle = 'rgba(190,180,170,0.45)';
      for (let i = -3; i <= 3; i++) { ctx.beginPath(); ctx.moveTo(i * 9 - 4, 3); ctx.lineTo(i * 9 + 2, -20 - Math.abs(i) * 3); ctx.lineTo(i * 9 + 5, 2); ctx.closePath(); ctx.fill(); }
    }
    glowBlob(ctx, 0, -10, 52 * big, col, (0.14 + Math.sin(t * 2.2 + x) * 0.04) * fresh + 0.04);
  }
  // rising loot wisps
  if (fresh > 0.5) {
    for (let i = 0; i < 3; i++) { const a = (t * 0.35 + i * 0.33 + (x % 7) * 0.1) % 1; ctx.fillStyle = rgba(isPlayer ? '#ffd98a' : col, (1 - a) * 0.65); ctx.beginPath(); ctx.arc(-8 + Math.sin(i * 8 + t * 1.4) * 10, -a * 46, 1.8 * (1 - a) + 0.5, 0, TAU); ctx.fill(); }
  }
  ctx.restore();
  if (near) {
    const label = isPlayer ? `REMAINS OF ${c.name}` : c.name;
    const sub = c.boss ? 'WORLD BOSS REMAINS · HOLD E TO FIELD-DRESS' : isPlayer ? 'FALLEN VESSEL · HOLD E TO RECOVER' : 'HOLD E TO FIELD-DRESS';
    const decayTxt = age >= 1 ? ` · ${Math.floor(age)}d ROT` : '';
    wLabel(ctx, x, y - 58 * big - 10, String(label).toUpperCase(), sub + decayTxt, isPlayer ? '#ffd98a' : col, near);
  }
}

function drawRemnant(ctx, r, t) {
  const nearCorpse = meta.extraCorpses.some(c => Math.hypot(c.x - r.x, c.y - r.y) < 30);
  if (nearCorpse) return;
  const col = r.boss ? '#ffb36a' : '#c7b8ff';
  ctx.save(); ctx.translate(r.x, r.y);
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(2, 5, 26, 9, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#211d26'; ctx.beginPath(); ctx.moveTo(-16, 4); ctx.lineTo(-12, -36); ctx.lineTo(0, -52); ctx.lineTo(13, -36); ctx.lineTo(16, 4); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = rgba(col, 0.5); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-11, -34); ctx.lineTo(0, -50); ctx.lineTo(12, -34); ctx.stroke();
  ctx.fillStyle = rgba(col, 0.6); ctx.font = '700 12px "Noto Serif JP", serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('墓', 0, -22);
  glowBlob(ctx, 0, -20, 38, col, 0.12 + Math.sin(t * 1.8 + r.x) * 0.03);
  ctx.restore();
}

function drawEnemyEntity(ctx, e, ts) {
  ctx.save();
  ctx.translate(e.x, e.y);
  drawEnemyTop(ctx, e, ts);
  // status auras
  if (e.statuses.burn) glowBlob(ctx, 0, 0, e.radius * 1.7, '#ff8a3d', 0.24 + Math.sin(ts * 9) * 0.06);
  if (e.statuses.poison) glowBlob(ctx, 0, 0, e.radius * 1.6, '#a8e35a', 0.2 + Math.sin(ts * 5) * 0.05);
  if (e.markT > 0) glowBlob(ctx, 0, 0, e.radius * 1.9, '#b388ff', 0.22);
  if (e.stunT > 0) {
    for (let i = 0; i < 3; i++) { const a = ts * 4 + i * TAU / 3; ctx.fillStyle = '#ffe4a8'; ctx.beginPath(); ctx.arc(Math.cos(a) * 14, -e.radius - 26 + Math.sin(a) * 4, 2.3, 0, TAU); ctx.fill(); }
  }
  // weapon taken from a dead vessel
  if (e.carrying) {
    const bob = Math.sin(ts * 2.6 + e.seed) * 3;
    ctx.save(); ctx.translate(e.radius * 0.9, -e.radius - 34 + bob); ctx.rotate(-0.5);
    glowBlob(ctx, 0, 4, 26, '#ffd27a', 0.35);
    ctx.fillStyle = '#e8e0d2'; ctx.beginPath(); ctx.moveTo(-2, 8); ctx.lineTo(-2.2, -18); ctx.lineTo(0, -25); ctx.lineTo(2.2, -18); ctx.lineTo(2, 8); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#c9a15f'; ctx.fillRect(-6, 7, 12, 3); ctx.fillStyle = '#3a2a22'; ctx.fillRect(-2, 10, 4, 9);
    ctx.restore();
  }
  // health / nameplate
  const showBar = e.aggroed || e.hp < e.maxHp || e.boss || e.elite;
  if (showBar) {
    const bw = e.boss ? 84 : e.elite ? 58 : 40;
    const by = -e.radius - (e.boss ? 34 : e.elite ? 28 : 22);
    ctx.fillStyle = 'rgba(6,5,7,0.72)'; ctx.fillRect(-bw / 2 - 1, by - 1, bw + 2, 6);
    ctx.fillStyle = e.boss ? '#d4473a' : e.elite ? '#e0a54a' : '#c34a3c';
    ctx.fillRect(-bw / 2, by, bw * clamp(e.hp / e.maxHp, 0, 1), 4);
    if (e.boss || e.elite) {
      ctx.font = '700 12px "Barlow Condensed", "Arial Narrow", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
      ctx.fillStyle = 'rgba(6,5,7,0.7)'; const tw = ctx.measureText(e.name).width; ctx.fillRect(-tw / 2 - 5, by - 18, tw + 10, 15);
      ctx.fillStyle = e.boss ? '#ffd2b8' : '#ffe0a8'; ctx.fillText(e.name.toUpperCase(), 0, by - 5);
    }
  }
  ctx.restore();
}

function drawPlayerEntity(ctx, p, ts) {
  ctx.save();
  ctx.translate(p.x, p.y);
  if (p.invuln > 0 && G.state === 'playing') {
    glowBlob(ctx, 0, 0, 42, build?.breath.color || '#ffd9a0', 0.14);
  }
  if (p.mounted && G.pet) {
    ctx.save(); ctx.globalAlpha = 0.96; drawPetTop(ctx, { ...G.pet, facing: p.aim, moving: p.moving, walkT: p.walkT }, ts); ctx.restore();
    ctx.save(); ctx.translate(0, -10); drawPlayerTop(ctx, p, ts); ctx.restore();
  } else {
    drawPlayerTop(ctx, p, ts);
  }
  if (p.mounted) { /* rider already drawn above mount */ }
  ctx.restore();
}

function drawPetEntity(ctx, pet, ts) {
  ctx.save(); ctx.translate(pet.x, pet.y);
  if (run?.pet?.fainted > 0) ctx.globalAlpha = 0.35;
  drawPetTop(ctx, pet, ts);
  ctx.restore();
}

function drawTelegraph(ctx, tg) {
  const prog = clamp(tg.t / tg.dur, 0, 1);
  const col = tg.color || '#ff6a4a';
  ctx.save();
  ctx.translate(tg.x, tg.y);
  if (tg.visual) {
    // windup circle attached to an enemy
    const a = Math.sin(prog * Math.PI);
    ctx.strokeStyle = rgba(col, 0.35 + a * 0.45); ctx.lineWidth = 2.2; ctx.setLineDash([9, 7]);
    ctx.beginPath(); ctx.arc(0, 0, tg.r * (0.55 + prog * 0.45), 0, TAU); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = rgba(col, 0.05 + a * 0.09); ctx.beginPath(); ctx.arc(0, 0, tg.r * (0.55 + prog * 0.45), 0, TAU); ctx.fill();
  } else {
    // telegraphed ground impact
    if (tg.r > 100) glowBlob(ctx, 0, 0, tg.r, col, 0.08 + prog * 0.16);
    ctx.fillStyle = rgba(col, 0.09 + prog * 0.16);
    ctx.beginPath(); ctx.arc(0, 0, tg.r, 0, TAU); ctx.fill();
    ctx.strokeStyle = rgba(col, 0.55 + prog * 0.35); ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(0, 0, tg.r, 0, TAU); ctx.stroke();
    ctx.strokeStyle = rgba('#ffffff', 0.42);
    ctx.beginPath(); ctx.arc(0, 0, Math.max(2, tg.r * (1 - prog)), 0, TAU); ctx.stroke();
    ctx.strokeStyle = rgba(col, 0.5); ctx.lineWidth = 1.4; ctx.setLineDash([7, 9]); ctx.lineDashOffset = tg.t * 30;
    ctx.beginPath(); ctx.arc(0, 0, tg.r * 0.72, 0, TAU); ctx.stroke();
  }
  ctx.restore();
}

function drawEffects(ctx, ts) {
  for (const fx of G.effects) {
    const p = clamp(fx.t / fx.dur, 0, 1);
    const alpha = 1 - p;
    const col = fx.color || '#ffb066';
    ctx.save();
    switch (fx.kind) {
      case 'mote': {
        glowBlob(ctx, fx.x, fx.y, (fx.size || 2) * 3.5, col, 0.5 * alpha);
        ctx.fillStyle = rgba(col, alpha); ctx.beginPath(); ctx.arc(fx.x, fx.y, fx.size || 2, 0, TAU); ctx.fill();
        break;
      }
      case 'nova': {
        const ease = 1 - Math.pow(1 - p, 2.4);
        const r = Math.max(1, (fx.maxR || 100) * ease);
        const g = ctx.createRadialGradient(fx.x, fx.y, r * 0.2, fx.x, fx.y, r);
        g.addColorStop(0, rgba(col, 0.04 * alpha)); g.addColorStop(0.72, rgba(col, 0.28 * alpha)); g.addColorStop(1, rgba(col, 0));
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(fx.x, fx.y, r, 0, TAU); ctx.fill();
        ctx.strokeStyle = rgba(col, 0.75 * alpha); ctx.lineWidth = Math.max(1.2, 4 * alpha);
        ctx.beginPath(); ctx.arc(fx.x, fx.y, r, 0, TAU); ctx.stroke();
        break;
      }
      case 'ring': {
        const r = Math.max(1, (fx.maxR || 100) * (1 - Math.pow(1 - p, 2)));
        ctx.strokeStyle = rgba(col, 0.85 * alpha); ctx.lineWidth = Math.max(1, 3.4 * alpha);
        ctx.beginPath(); ctx.arc(fx.x, fx.y, r, 0, TAU); ctx.stroke();
        break;
      }
      case 'ghost': {
        ctx.globalAlpha = alpha * 0.65;
        ctx.translate(fx.x, fx.y); ctx.rotate(fx.ang || 0);
        glowBlob(ctx, -8, 0, 28, col, 0.3);
        ctx.fillStyle = rgba(col, 0.5); ctx.beginPath(); ctx.ellipse(-10, 0, 24, 12, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = rgba('#0c0a10', 0.55); ctx.beginPath(); ctx.ellipse(-2, 0, 12, 10, 0, 0, TAU); ctx.fill();
        break;
      }
      case 'slashfx': {
        ctx.translate(fx.x - Math.cos(fx.ang || 0) * 18, fx.y - Math.sin(fx.ang || 0) * 18);
        ctx.rotate(fx.ang || 0);
        const R = fx.r || 64, arc = fx.arc || 1.8;
        const sweep = arc * (0.35 + p * 0.65);
        ctx.strokeStyle = rgba(col, 0.24 * alpha); ctx.lineWidth = 24 * alpha + 4; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(0, 0, R, -sweep / 2, sweep / 2); ctx.stroke();
        ctx.strokeStyle = rgba('#ffffff', 0.72 * alpha); ctx.lineWidth = 3.2;
        ctx.beginPath(); ctx.arc(0, 0, R, -sweep / 2, sweep / 2); ctx.stroke();
        ctx.strokeStyle = rgba(col, 0.85 * alpha); ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(0, 0, R + 4, -sweep / 2, sweep / 2); ctx.stroke();
        break;
      }
      case 'line': {
        const w = (fx.width || 30) * (0.45 + 0.75 * alpha);
        ctx.lineCap = 'round';
        ctx.strokeStyle = rgba(col, 0.22 * alpha); ctx.lineWidth = w * 1.8;
        ctx.beginPath(); ctx.moveTo(fx.x1, fx.y1); ctx.lineTo(fx.x2, fx.y2); ctx.stroke();
        ctx.strokeStyle = rgba(col, 0.85 * alpha); ctx.lineWidth = w * 0.5;
        ctx.beginPath(); ctx.moveTo(fx.x1, fx.y1); ctx.lineTo(fx.x2, fx.y2); ctx.stroke();
        ctx.strokeStyle = rgba('#ffffff', 0.85 * alpha); ctx.lineWidth = Math.max(1.2, w * 0.16);
        ctx.beginPath(); ctx.moveTo(fx.x1, fx.y1); ctx.lineTo(fx.x2, fx.y2); ctx.stroke();
        break;
      }
      case 'cone': {
        const grow = 0.4 + p * 0.6, R = (fx.r || 200) * grow, sp = fx.spread || 0.5;
        const a0 = fx.ang - sp, a1 = fx.ang + sp;
        const g = ctx.createRadialGradient(fx.x, fx.y, 8, fx.x, fx.y, R);
        g.addColorStop(0, rgba(col, 0.4 * alpha)); g.addColorStop(0.75, rgba(col, 0.18 * alpha)); g.addColorStop(1, rgba(col, 0));
        ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(fx.x, fx.y); ctx.arc(fx.x, fx.y, R, a0, a1); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = rgba(col, 0.65 * alpha); ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(fx.x, fx.y); ctx.lineTo(fx.x + Math.cos(a0) * R, fx.y + Math.sin(a0) * R);
        ctx.moveTo(fx.x, fx.y); ctx.lineTo(fx.x + Math.cos(a1) * R, fx.y + Math.sin(a1) * R); ctx.stroke();
        break;
      }
      case 'chain': {
        ctx.strokeStyle = rgba(col, 0.3 * alpha); ctx.lineWidth = 9; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(fx.x1, fx.y1);
        const n = 6;
        for (let i = 1; i < n; i++) { const k = i / n; ctx.lineTo(lerp(fx.x1, fx.x2, k) + (Math.random() - 0.5) * 18, lerp(fx.y1, fx.y2, k) + (Math.random() - 0.5) * 18); }
        ctx.lineTo(fx.x2, fx.y2); ctx.stroke();
        ctx.strokeStyle = rgba('#ffffff', 0.75 * alpha); ctx.lineWidth = 1.8; ctx.stroke();
        break;
      }
      case 'cross': {
        const a = Math.min(1, p / 0.4);
        ctx.translate(fx.x, fx.y); ctx.rotate(p * 0.35);
        ctx.globalAlpha = a;
        glowBlob(ctx, 0, 0, 70, col, 0.35);
        for (const r of [0.7, -0.7]) {
          ctx.save(); ctx.rotate(r);
          ctx.strokeStyle = rgba(col, 0.35); ctx.lineWidth = 15 - p * 5; ctx.beginPath(); ctx.moveTo(-58 * a, 0); ctx.lineTo(58 * a, 0); ctx.stroke();
          ctx.strokeStyle = rgba('#fff3dc', 0.9); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-62 * a, 0); ctx.lineTo(62 * a, 0); ctx.stroke();
          ctx.restore();
        }
        ctx.strokeStyle = rgba(col, 0.6 * (1 - p * 0.4)); ctx.lineWidth = 2; ctx.setLineDash([8, 7]); ctx.beginPath(); ctx.arc(0, 0, 146, 0, TAU); ctx.stroke();
        break;
      }
      case 'claw': {
        ctx.translate(fx.x, fx.y); ctx.rotate(fx.ang || 0);
        ctx.strokeStyle = rgba(col, 0.85 * alpha); ctx.lineWidth = 3; ctx.lineCap = 'round';
        for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(-8, i * 7); ctx.lineTo(12, i * 7 + 4); ctx.stroke(); }
        break;
      }
      case 'meteor': {
        const ease = 1 - Math.pow(1 - p, 3);
        const startY = fx.y - 420;
        const cx = fx.x + Math.cos(ts * 2) * 8, cy = lerp(startY, fx.y, ease);
        // target marker
        ctx.strokeStyle = rgba(col, 0.5 + p * 0.4); ctx.lineWidth = 2; ctx.setLineDash([8, 8]);
        ctx.beginPath(); ctx.arc(fx.x, fx.y, 142, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
        // falling star
        ctx.strokeStyle = rgba(col, 0.4); ctx.lineWidth = 12; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + 18, cy - 160); ctx.stroke();
        glowBlob(ctx, cx, cy, 52, col, 0.8);
        ctx.fillStyle = '#fff4e2'; ctx.beginPath(); ctx.arc(cx, cy, 11, 0, TAU); ctx.fill();
        break;
      }
      case 'bloom': {
        const n = 10;
        for (let i = 0; i < n; i++) {
          const a = i / n * TAU + p * 1.4, r = 16 + p * 72;
          ctx.save(); ctx.translate(fx.x + Math.cos(a) * r, fx.y + Math.sin(a) * r); ctx.rotate(a + p * 2);
          ctx.fillStyle = rgba(col, 0.8 * alpha); ctx.beginPath(); ctx.ellipse(0, 0, 9, 4, 0, 0, TAU); ctx.fill(); ctx.restore();
        }
        break;
      }
      default: {
        const r = 20 + p * 80;
        ctx.strokeStyle = rgba(col, alpha); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(fx.x, fx.y, r, 0, TAU); ctx.stroke();
      }
    }
    ctx.restore();
  }
}

function drawWaves(ctx, ts) {
  for (const w of G.waves) {
    const alpha = clamp(w.life / (w.maxLife || 0.3), 0, 1);
    const col = w.color || '#ffb066';
    const R = (w.width || 60) * 1.05;
    ctx.save();
    ctx.translate(w.x, w.y); ctx.rotate(w.ang);
    const g = ctx.createLinearGradient(-24, 0, 18, 0);
    g.addColorStop(0, rgba(col, 0)); g.addColorStop(0.65, rgba(col, 0.4 * alpha)); g.addColorStop(1, rgba('#ffffff', 0.75 * alpha));
    ctx.strokeStyle = g; ctx.lineWidth = 14; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(-R * 0.28, 0, R, -0.58, 0.58); ctx.stroke();
    ctx.strokeStyle = rgba(col, 0.85 * alpha); ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(-R * 0.28, 0, R + 3, -0.55, 0.55); ctx.stroke();
    ctx.restore();
  }
}

function drawProjectile(ctx, pr, ts) {
  const col = pr.color || '#ffb066';
  const speed = Math.hypot(pr.vx, pr.vy) || 1;
  const ang = Math.atan2(pr.vy, pr.vx);
  const r = pr.radius || 8;
  ctx.save();
  // motion trail
  const trailLen = clamp(speed * 0.045, 14, 62);
  const tg = ctx.createLinearGradient(pr.x, pr.y, pr.x - Math.cos(ang) * trailLen, pr.y - Math.sin(ang) * trailLen);
  tg.addColorStop(0, rgba(col, 0.6)); tg.addColorStop(1, rgba(col, 0));
  ctx.strokeStyle = tg; ctx.lineWidth = r * 1.25; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(pr.x, pr.y); ctx.lineTo(pr.x - Math.cos(ang) * trailLen, pr.y - Math.sin(ang) * trailLen); ctx.stroke();
  glowBlob(ctx, pr.x, pr.y, r * 3.4, pr.glow || col, 0.55);
  ctx.translate(pr.x, pr.y); ctx.rotate(ang);
  switch (pr.kind) {
    case 'petal': case 'feather': {
      ctx.fillStyle = rgba(col, 0.95); ctx.beginPath(); ctx.ellipse(0, 0, r * 1.5, r * 0.7, Math.sin(ts * 9 + pr.x) * 0.5, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.beginPath(); ctx.ellipse(2, 0, r * 0.6, r * 0.25, 0, 0, TAU); ctx.fill();
      break;
    }
    case 'star': {
      ctx.fillStyle = '#f2fbff'; ctx.beginPath();
      for (let i = 0; i < 8; i++) { const rr = i % 2 ? r * 0.45 : r * 1.35, a = i / 8 * TAU; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
      ctx.closePath(); ctx.fill();
      break;
    }
    case 'lance': {
      ctx.fillStyle = 'rgba(255,255,255,0.95)'; ctx.beginPath(); ctx.moveTo(r * 3.4, 0); ctx.lineTo(-r * 1.6, -r * 0.55); ctx.lineTo(-r * 0.6, 0); ctx.lineTo(-r * 1.6, r * 0.55); ctx.closePath(); ctx.fill();
      ctx.fillStyle = rgba(col, 0.85); ctx.beginPath(); ctx.moveTo(r * 2.6, 0); ctx.lineTo(-r * 2.2, 0); ctx.lineTo(-r * 1.2, -r * 0.28); ctx.lineTo(-r * 1.2, r * 0.28); ctx.closePath(); ctx.fill();
      break;
    }
    case 'fan': {
      ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.beginPath(); ctx.moveTo(r * 2.2, 0); ctx.lineTo(-r * 0.9, -r * 0.5); ctx.lineTo(-r * 0.9, r * 0.5); ctx.closePath(); ctx.fill();
      ctx.fillStyle = rgba(col, 0.8); ctx.fillRect(-r * 0.2, -r * 0.5, r * 0.4, r);
      break;
    }
    case 'shard': case 'ember': case 'bolt': {
      ctx.fillStyle = rgba(col, 0.95); ctx.beginPath(); ctx.moveTo(r * 1.8, 0); ctx.lineTo(0, -r * 0.85); ctx.lineTo(-r * 1.5, 0); ctx.lineTo(0, r * 0.85); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,246,228,0.85)'; ctx.beginPath(); ctx.moveTo(r * 1.1, 0); ctx.lineTo(0, -r * 0.34); ctx.lineTo(-r * 0.7, 0); ctx.lineTo(0, r * 0.34); ctx.closePath(); ctx.fill();
      break;
    }
    case 'acid': {
      ctx.fillStyle = rgba(col, 0.9); ctx.beginPath(); ctx.arc(0, 0, r * 1.15 + Math.sin(ts * 16 + pr.x) * 1.4, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(240,255,200,0.75)'; ctx.beginPath(); ctx.arc(r * 0.25, -r * 0.25, r * 0.42, 0, TAU); ctx.fill();
      break;
    }
    case 'void': {
      ctx.fillStyle = '#140f26'; ctx.beginPath(); ctx.arc(0, 0, r * 1.25, 0, TAU); ctx.fill();
      ctx.strokeStyle = rgba(col, 0.95); ctx.lineWidth = 2.2; ctx.beginPath(); ctx.ellipse(0, 0, r * 1.5, r * 0.7, 0, 0, TAU); ctx.stroke();
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(0, 0, r * 0.36, 0, TAU); ctx.fill();
      break;
    }
    case 'lantern': case 'orb': {
      ctx.fillStyle = rgba(col, 0.9); ctx.beginPath(); ctx.arc(0, 0, r * 1.1, 0, TAU); ctx.fill();
      ctx.strokeStyle = rgba('#fff4e0', 0.8); ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(0, 0, r * 1.45, 0, TAU); ctx.stroke();
      break;
    }
    default: {
      ctx.fillStyle = rgba(col, 0.9); ctx.beginPath(); ctx.moveTo(r * 1.8, 0); ctx.lineTo(-r * 1.2, -r * 0.7); ctx.lineTo(-r * 0.7, 0); ctx.lineTo(-r * 1.2, r * 0.7); ctx.closePath(); ctx.fill();
    }
  }
  if (pr.splash) {
    ctx.rotate(-ang); ctx.strokeStyle = rgba(col, 0.35 + Math.sin(ts * 8) * 0.1); ctx.lineWidth = 1.4; ctx.setLineDash([4, 5]);
    ctx.beginPath(); ctx.arc(0, 0, pr.splash * 0.5, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
  }
  ctx.restore();
}

function drawGroundMarks(ctx, ts) {
  const p = G.player;
  // POI ground rings
  for (const poi of POIS) {
    if (Math.abs(poi.x - G.cam.x) > G.view.w / G.cam.zoom / 2 + 160 || Math.abs(poi.y - G.cam.y) > G.view.h / G.cam.zoom / 2 + 160) continue;
    const col = poi.type === 'smith' ? SMITHS[poi.smith]?.color || '#ff9a5a' : poi.type === 'leyline' ? poi.color : poi.type === 'lantern' ? '#ffd9a1' : poi.type === 'tame' ? PETS[poi.pet]?.color || '#d9c7ff' : '#ff9a52';
    ctx.save(); ctx.translate(poi.x, poi.y + 5); ctx.scale(1, 0.36);
    ctx.strokeStyle = rgba(col, 0.2 + Math.sin(ts * 1.3 + poi.x) * 0.05); ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(0, 0, poi.r * 0.86, 0, TAU); ctx.stroke();
    ctx.restore();
  }
  // telegraphs under everything else in the world
  for (const tg of G.telegraphs) drawTelegraph(ctx, tg);
  // interaction highlight
  if (G.interact) {
    const it = G.interact;
    const col = it.color || '#ffd27a';
    const pulse = 0.65 + Math.sin(ts * 4) * 0.25;
    ctx.save(); ctx.translate(it.x, it.y + 4); ctx.scale(1, 0.4);
    ctx.strokeStyle = rgba(col, 0.65 * pulse); ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(0, 0, it.ring || 44, 0, TAU); ctx.stroke();
    ctx.strokeStyle = rgba(col, 0.28); ctx.lineWidth = 1.4; ctx.setLineDash([7, 7]); ctx.lineDashOffset = -ts * 16;
    ctx.beginPath(); ctx.arc(0, 0, (it.ring || 44) + 9, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    if (G.holdT > 0 && it.hold > 0) {
      ctx.strokeStyle = rgba('#fff1d0', 0.9); ctx.lineWidth = 3.2;
      ctx.beginPath(); ctx.arc(0, 0, (it.ring || 44) + 4, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(G.holdT / it.hold, 0, 1)); ctx.stroke();
    }
    ctx.restore();
  }
  void p;
}

const _weatherCache = {};
function weatherParticles(kind) {
  if (_weatherCache[kind]) return _weatherCache[kind];
  const rng = mulberry32(seedFrom('weather', kind));
  const arr = Array.from({ length: kind === 'petal' ? 34 : kind === 'ember' ? 30 : kind === 'star' ? 40 : 36 }, () => ({
    x: rng(), y: rng(), s: 0.8 + rng() * 2.1, sp: 0.3 + rng() * 0.7, ph: rng() * TAU, drift: 0.4 + rng() * 1.2, rot: rng() * TAU,
  }));
  _weatherCache[kind] = arr;
  return arr;
}

function drawWeather(ctx, ts) {
  const w = G.view.w, h = G.view.h;
  const biome = biomeAt(G.player.x, G.player.y);
  // biome ambient tint
  ctx.fillStyle = biome.ambient || 'rgba(0,0,0,0)';
  ctx.fillRect(0, 0, w, h);
  // night tint
  const nf = nightFactor(meta.worldTime || 0);
  if (nf > 0.02) {
    ctx.fillStyle = `rgba(7, 9, 26, ${(nf * 0.34).toFixed(3)})`;
    ctx.fillRect(0, 0, w, h);
    const vg = ctx.createRadialGradient(w / 2, h * 0.46, Math.min(w, h) * 0.22, w / 2, h * 0.46, Math.max(w, h) * 0.74);
    vg.addColorStop(0, 'rgba(2,3,12,0)'); vg.addColorStop(1, `rgba(2,3,12,${(nf * 0.42).toFixed(3)})`);
    ctx.fillStyle = vg; ctx.fillRect(0, 0, w, h);
  }
  // blood moon
  if (G.bloodMoon) {
    const pulse = 0.14 + Math.sin(ts * 1.7) * 0.04;
    ctx.fillStyle = `rgba(150, 22, 18, ${pulse.toFixed(3)})`;
    ctx.fillRect(0, 0, w, h);
    const vg = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.28, w / 2, h / 2, Math.max(w, h) * 0.72);
    vg.addColorStop(0, 'rgba(120,10,8,0)'); vg.addColorStop(1, 'rgba(120,10,8,0.3)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, w, h);
  }
  // weather particles
  const kind = biome.weather || 'ash';
  const parts = weatherParticles(kind);
  ctx.save();
  for (const pt of parts) {
    let x, y, a, sz, extra = 0;
    if (kind === 'ember') {
      y = h - ((pt.y * h + ts * (18 + pt.sp * 46)) % (h + 60)); x = ((pt.x * w + Math.sin(ts * 0.8 + pt.ph) * 46 * pt.drift) % w + w) % w;
      a = 0.25 + 0.55 * Math.pow(0.5 + 0.5 * Math.sin(ts * 2.4 + pt.ph), 2); sz = pt.s * 0.9;
      glowBlob(ctx, x, y, sz * 4.5, '#ff9a52', a * 0.3);
      ctx.fillStyle = `rgba(255, ${150 + Math.floor(pt.s * 22)}, 84, ${a.toFixed(2)})`;
    } else if (kind === 'petal') {
      y = ((pt.y * h + ts * (14 + pt.sp * 26)) % (h + 40)) - 20; x = ((pt.x * w + Math.sin(ts * 0.9 + pt.ph) * 70 * pt.drift + ts * 12) % w + w) % w;
      a = 0.38 + 0.3 * Math.sin(ts * 1.6 + pt.ph); sz = pt.s * 1.5;
      ctx.save(); ctx.translate(x, y); ctx.rotate(pt.rot + ts * pt.sp * 1.6);
      ctx.fillStyle = `rgba(255, 190, 206, ${a.toFixed(2)})`; ctx.beginPath(); ctx.ellipse(0, 0, sz, sz * 0.48, 0, 0, TAU); ctx.fill(); ctx.restore();
      continue;
    } else if (kind === 'spore') {
      y = ((pt.y * h - ts * (8 + pt.sp * 18)) % (h + 40) + h + 40) % (h + 40) - 20; x = ((pt.x * w + Math.sin(ts * 0.6 + pt.ph) * 40 * pt.drift) % w + w) % w;
      a = 0.18 + 0.35 * Math.pow(0.5 + 0.5 * Math.sin(ts * 1.4 + pt.ph), 2); sz = pt.s * 0.7;
      glowBlob(ctx, x, y, sz * 5, '#c4e86a', a * 0.3);
      ctx.fillStyle = `rgba(205, 235, 120, ${a.toFixed(2)})`;
    } else if (kind === 'star') {
      x = pt.x * w; y = pt.y * h * 0.72; a = 0.15 + 0.6 * Math.pow(0.5 + 0.5 * Math.sin(ts * (0.7 + pt.sp) + pt.ph), 3); sz = pt.s * 0.65;
      glowBlob(ctx, x, y, sz * 5, '#b7a4ff', a * 0.3);
      ctx.fillStyle = `rgba(214, 202, 255, ${a.toFixed(2)})`;
    } else if (kind === 'mote') {
      y = ((pt.y * h - ts * (12 + pt.sp * 24)) % (h + 40) + h + 40) % (h + 40) - 20; x = ((pt.x * w + Math.sin(ts * 0.7 + pt.ph) * 34 * pt.drift) % w + w) % w;
      a = 0.18 + 0.42 * Math.pow(0.5 + 0.5 * Math.sin(ts * 1.8 + pt.ph), 2); sz = pt.s * 0.65;
      glowBlob(ctx, x, y, sz * 5, '#8fe9ff', a * 0.3);
      ctx.fillStyle = `rgba(165, 240, 255, ${a.toFixed(2)})`;
    } else { // ash
      x = ((pt.x * w + ts * 26 * pt.drift + Math.sin(ts * 0.5 + pt.ph) * 30) % w + w) % w;
      y = ((pt.y * h + ts * (16 + pt.sp * 26)) % (h + 20)) - 10;
      a = 0.2 + 0.25 * pt.sp; sz = pt.s * 0.72;
      ctx.fillStyle = `rgba(202, 195, 186, ${a.toFixed(2)})`;
    }
    ctx.beginPath(); ctx.arc(x, y, sz, 0, TAU); ctx.fill();
    void extra;
  }
  ctx.restore();
  // frayed mind edge
  if (run && run.sanity < 30 && G.state === 'playing') {
    const k = (1 - run.sanity / 30) * (0.22 + 0.08 * Math.sin(ts * 3.1));
    const vg = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.32, w / 2, h / 2, Math.max(w, h) * 0.72);
    vg.addColorStop(0, 'rgba(60,20,110,0)'); vg.addColorStop(1, `rgba(60,20,110,${k.toFixed(3)})`);
    ctx.fillStyle = vg; ctx.fillRect(0, 0, w, h);
  }
}

function renderGame(ts) {
  const cv = $('gameCanvas');
  const ctx = cv.getContext('2d');
  const { w, h, dpr } = G.view;
  const zoom = G.cam.zoom;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  const shake = G.cam.shake;
  const sx = shake > 0.2 ? (Math.random() - 0.5) * shake : 0, sy = shake > 0.2 ? (Math.random() - 0.5) * shake : 0;
  ctx.save();
  ctx.translate(w / 2 + sx, h / 2 + sy);
  ctx.scale(zoom, zoom);
  ctx.translate(-G.cam.x, -G.cam.y);

  const halfW = w / (2 * zoom), halfH = h / (2 * zoom);
  const view = { halfW, halfH };
  G.world.drawTiles(ctx, G.cam, view, zoom);

  const x0 = G.cam.x - halfW - 260, x1 = G.cam.x + halfW + 260, y0 = G.cam.y - halfH - 300, y1 = G.cam.y + halfH + 320;
  const sc = collectScenery(x0, y0, x1, y1);
  for (const d of sc.flat) { ctx.save(); drawDecor(ctx, d, ts); ctx.restore(); }

  drawGroundMarks(ctx, ts);

  const cx0 = G.cam.x - halfW - 200, cx1 = G.cam.x + halfW + 200, cy0 = G.cam.y - halfH - 220, cy1 = G.cam.y + halfH + 220;
  const p = G.player;
  const items = [];
  for (const d of sc.tall) items.push({ y: d.y + 8, draw: () => drawDecor(ctx, d, ts) });

  for (const poi of POIS) {
    if (poi.x < cx0 || poi.x > cx1 || poi.y < cy0 || poi.y > cy1) continue;
    const dp = dist(p.x, p.y, poi.x, poi.y);
    const near = clamp(1 - (dp - 170) / 160, 0, 1);
    if (poi.type === 'shrine') items.push({ y: poi.y + 12, draw: () => drawShrine(ctx, poi, ts, near) });
    else if (poi.type === 'lantern') items.push({ y: poi.y + 12, draw: () => drawLantern(ctx, poi, ts, near) });
    else if (poi.type === 'smith') items.push({ y: poi.y + 14, draw: () => drawForge(ctx, poi, ts, near) });
    else if (poi.type === 'leyline') items.push({ y: poi.y + 10, draw: () => drawLeyline(ctx, poi, ts, near) });
    else if (poi.type === 'tame') items.push({ y: poi.y + 8, draw: () => drawTameSpot(ctx, poi, ts, near) });
  }
  for (const c of CAMP_DEFS) {
    if (c.x < cx0 || c.x > cx1 || c.y < cy0 || c.y > cy1) continue;
    const dp = dist(p.x, p.y, c.x, c.y);
    const near = clamp(1 - (dp - 170) / 160, 0, 1);
    items.push({ y: c.y + 12, draw: () => drawCamp(ctx, c, ts, near) });
  }
  for (const g of GRIMOIRES) {
    if (g.x < cx0 || g.x > cx1 || g.y < cy0 || g.y > cy1) continue;
    const dp = dist(p.x, p.y, g.x, g.y);
    const near = clamp(1 - (dp - 170) / 150, 0, 1);
    items.push({ y: g.y + 10, draw: () => drawGrimoire(ctx, g, ts, near) });
  }
  for (const o of ORE_NODES) {
    if (o.x < cx0 || o.x > cx1 || o.y < cy0 || o.y > cy1) continue;
    const dp = dist(p.x, p.y, o.x, o.y);
    const near = clamp(1 - (dp - 150) / 120, 0, 1);
    items.push({ y: o.y + 8, draw: () => drawOreNode(ctx, o, ts, near) });
  }
  for (const c of meta.extraCorpses) {
    if (meta.harvested[c.uid]) continue;
    if (c.x < cx0 || c.x > cx1 || c.y < cy0 || c.y > cy1) continue;
    const dp = dist(p.x, p.y, c.x, c.y);
    const near = clamp(1 - (dp - 150) / 130, 0, 1);
    items.push({ y: c.y + 6, draw: () => drawCorpse(ctx, c, ts, near) });
  }
  for (const r of meta.remnants) {
    if (r.x < cx0 || r.x > cx1 || r.y < cy0 || r.y > cy1) continue;
    items.push({ y: r.y + 4, draw: () => drawRemnant(ctx, r, ts) });
  }
  for (const e of G.enemies) {
    if (!e.alive) continue;
    if (e.x < cx0 - 100 || e.x > cx1 + 100 || e.y < cy0 - 120 || e.y > cy1 + 120) continue;
    items.push({ y: e.y + e.radius * 0.55, draw: () => drawEnemyEntity(ctx, e, ts) });
  }
  if (G.pet && run?.pet) {
    if (G.pet.x >= cx0 && G.pet.x <= cx1 && G.pet.y >= cy0 && G.pet.y <= cy1) {
      items.push({ y: G.pet.y + 6, draw: () => drawPetEntity(ctx, G.pet, ts) });
    }
  }
  if (run && G.state !== 'title' && G.state !== 'dead') {
    items.push({ y: p.y + 8, draw: () => drawPlayerEntity(ctx, p, ts) });
  }
  items.sort((a, b) => a.y - b.y);
  for (const it of items) { ctx.save(); it.draw(); ctx.restore(); }

  drawWaves(ctx, ts);
  for (const pr of G.projectiles) drawProjectile(ctx, pr, ts);
  drawEffects(ctx, ts);

  // floating combat text
  for (const tx of G.texts) {
    const k = clamp(tx.t / tx.dur, 0, 1);
    const a = k < 0.72 ? 1 : (1 - k) / 0.28;
    const yy = tx.y - (tx.big ? 46 : 30) * (1 - Math.pow(1 - k, 2));
    const xx = tx.x + (tx.ox || 0) * k;
    ctx.save(); ctx.globalAlpha = clamp(a, 0, 1);
    ctx.font = `${tx.big ? '900 22px' : '700 15px'} "Barlow Condensed", "Arial Narrow", sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = tx.big ? 5 : 3.5; ctx.strokeStyle = 'rgba(6,5,7,0.85)'; ctx.strokeText(tx.text, xx, yy);
    ctx.fillStyle = tx.color || '#f4e8d6'; ctx.fillText(tx.text, xx, yy);
    ctx.restore();
  }

  ctx.restore();
  drawWeather(ctx, ts);
}

// ==== APPEND4 ====

// ============================================================
// APPEND 4 — SYSTEMS FINISH: interactions, crafting, sheets, input & loop
// ============================================================
const WEAPON_GLYPH = { katana: '刀', staff: '杖', fists: '拳', chain: '鎖', scythe: '鎌', daggers: '双' };
const PART_COLOR = { core: '#ff8264', bone: '#e5dcc6', chitin: '#c8a66a', blood: '#c53a36', eye: '#9fb7ff', tendon: '#d2b7a2', ore: '#a9b3bd' };
const RARITY_LABEL = { common: 'Common', rare: 'Rare', cursed: 'Cursed', mythic: 'Mythic' };

function closeModalSilent() {
  const root = $('modalRoot');
  if (root) { root.innerHTML = ''; root.classList.remove('open'); }
  G.modal = null; G.paused = false;
  document.body.classList.remove('modal-open');
}

function fmtPartList(obj, sep = ' · ') {
  const arr = [];
  for (const k of PART_ORDER) if (obj && obj[k] > 0) arr.push(`${obj[k]} ${PART_INFO[k].name}`);
  return arr.join(sep);
}

function allParts() {
  const out = [];
  for (const k of PART_ORDER) if (run.parts[k] > 0) out.push(`${run.parts[k]} ${PART_INFO[k].plural}`);
  return out.length ? out.join(' · ') : 'Nothing but dust.';
}

function addPartsToRun(plot, mul = 1) {
  const gained = [];
  let any = false;
  for (const k of PART_ORDER) {
    const raw = plot?.[k] || 0;
    if (raw <= 0) continue;
    const n = Math.max(0, Math.floor(raw * mul));
    if (n > 0) { run.parts[k] = (run.parts[k] || 0) + n; gained.push(`${n} ${PART_INFO[k].name}`); any = true; }
  }
  return { gained, any };
}

// ------------------------------------------------------------
// Interaction discovery helpers
// ------------------------------------------------------------
function campCleared(camp) {
  for (let i = 0; i < camp.members; i++) if (!meta.deadIds[`${camp.id}_m${i}`]) return false;
  return true;
}

function discoverNearby() {
  const p = G.player;
  for (const poi of POIS) {
    if (Math.hypot(poi.x - p.x, poi.y - p.y) < 360) {
      if (!meta.discovered[poi.id]) meta.discovered[poi.id] = true;
      if (!G.discoveredThisRun.has(poi.id)) {
        G.discoveredThisRun.add(poi.id);
        if (poi.whisper) feed(poi.whisper, 'quiet');
      }
    }
  }
  for (const g of GRIMOIRES) {
    const d = Math.hypot(g.x - p.x, g.y - p.y);
    if (d < 420) {
      if (!meta.discovered[g.id]) { meta.discovered[g.id] = true; feed(g.lore, 'quiet'); }
      if (!G.discoveredThisRun.has(g.id)) { G.discoveredThisRun.add(g.id); }
    }
  }
  for (const c of CAMP_DEFS) {
    const d = Math.hypot(c.x - p.x, c.y - p.y);
    if (d < 430) {
      if (!meta.discovered[c.id]) {
        meta.discovered[c.id] = true;
        feed(`<b>${escapeHTML(c.name)}</b> — ${meta.claimedCamps[c.id] ? 'your banner flies here.' : `${escapeHTML(c.clan)} warband ahead.`}`, 'quiet');
      }
    }
  }
}

function restAtShrine(poi) {
  run.hp = stats.maxHp; run.mana = stats.maxMana; run.stamina = stats.maxStamina; run.sanity = stats.maxSanity;
  run.flasks = run.flasksMax;
  meta.worldTime = (meta.worldTime || 0) + 18;
  sound.sfx('pickup');
  G.effects.push({ kind: 'nova', x: G.player.x, y: G.player.y, r: 0, maxR: 170, t: 0, dur: 0.85, color: '#ffd08a' });
  G.effects.push({ kind: 'ring', x: G.player.x, y: G.player.y, r: 0, maxR: 150, t: 0, dur: 0.9, color: '#fff1d6' });
  spawnMotes(G.player.x, G.player.y - 8, 16, '#ffd08a', 110, 0.8, 2.2);
  floatText(G.player.x, G.player.y - 40, 'RESTORED', '#ffe3ae', true);
  feed(`<b>${escapeHTML(poi.name)}</b> — Life, Mana, Stamina, Sanity and flasks restored.`, 'gold');
  if (poi.type === 'shrine') toast('The brazier drinks your weariness.', 'quiet'); else toast('The lantern burns a little brighter.', 'quiet');
  updateHUD(true);
  persist();
}

function attuneLeyline(poi) {
  run.attuned[poi.id] = true;
  refreshDerived();
  run.mana = stats.maxMana;
  sound.sfx('magic', { pitch: 0.7 });
  G.effects.push({ kind: 'nova', x: poi.x, y: poi.y - 30, r: 0, maxR: 180, t: 0, dur: 0.8, color: poi.color || '#8fd7ff' });
  G.effects.push({ kind: 'ring', x: poi.x, y: poi.y, r: 0, maxR: 170, t: 0, dur: 0.9, color: '#ffffff' });
  spawnMotes(poi.x, poi.y - 30, 18, poi.color || '#8fd7ff', 150, 0.8, 2.4);
  floatText(G.player.x, G.player.y - 42, '+8 MAX MANA', '#9fe2ff', true);
  feed(`<b>${escapeHTML(poi.name)}</b> attuned. Maximum Mana increased by 8.`, 'blue');
  toast('The leyline hums in your teeth.', 'quiet');
  updateHUD(true);
  persist();
}

function bondPet(kind) {
  const def = PETS[kind];
  if (!def) return;
  const replace = run.pet && run.pet.kind !== kind;
  run.pet = { kind, level: run.pet?.kind === kind ? run.pet.level : 1, xp: run.pet?.kind === kind ? run.pet.xp || 0 : 0, barding: run.pet?.kind === kind ? !!run.pet.barding : false, fainted: 0, hp: 0 };
  if (G.player.mounted) G.player.mounted = false;
  spawnPetEntity(G.player.x + 46, G.player.y + 24);
  // spawnPetEntity uses run.pet.hp ?? max; if hp 0, clamp gives 0, so fill fresh
  const freshMax = Math.round(def.maxHp + (run.pet.level - 1) * 14 + (run.pet.barding ? 40 : 0));
  G.pet.hp = freshMax; G.pet.maxHp = freshMax; G.pet.dmg = def.dmg + (run.pet.level - 1) * 2 + (run.pet.barding ? 5 : 0);
  run.pet.hp = freshMax; run.pet.maxHp = freshMax;
  refreshDerived();
  buildActionBar();
  sound.sfx('tame');
  G.effects.push({ kind: 'bloom', x: G.player.x + 40, y: G.player.y + 16, t: 0, dur: 0.7, color: def.color });
  G.effects.push({ kind: 'nova', x: G.player.x + 40, y: G.player.y + 16, r: 0, maxR: 120, t: 0, dur: 0.6, color: def.color });
  spawnMotes(G.player.x + 40, G.player.y + 16, 14, def.color, 120, 0.7, 2.2);
  feed(`<b>${escapeHTML(def.name)}</b> is bonded to you. Press [G] — ${escapeHTML(def.ability.name)}.${def.mount ? ' Press [H] to ride.' : ''}`, 'pink');
  if (replace) feed(`The bond to ${escapeHTML(PETS[replace]?.name || 'your old companion')} fades. One beast may follow a vessel.`, 'quiet');
  updateHUD(true);
  persist();
}

function harvestCorpse(c) {
  if (!c || meta.harvested[c.uid]) return;
  const ageDays = Math.max(0, ((meta.worldTime || 0) - (c.killedAt || 0)) / 480);
  const decay = ageDays < 0.25 ? 1 : clamp(1 - ageDays * 0.14, 0.35, 1);
  meta.harvested[c.uid] = true;
  const notes = [];
  const parts = addPartsToRun(c.plot, c.source === 'player' ? decay : decay);
  if (parts.any) notes.push(parts.gained.join(', '));

  if (c.source === 'player') {
    if (c.coins > 0) { run.coins += c.coins; notes.push(`${fmt(c.coins)} ryo`); }
    if (c.grimoire && !run.grimoire) {
      run.grimoire = c.grimoire;
      refreshDerived();
      const gr = GRIMOIRES.find(g => g.id === c.grimoire);
      notes.push(`${gr ? gr.name : 'a bound grimoire'}`);
    }
    if (Array.isArray(c.weapons)) {
      for (const w of c.weapons) {
        if (!w) continue;
        const nw = { ...w, uid: uid('rec'), recovered: true };
        run.armory.push(nw);
        notes.push(nw.name);
      }
    }
  }
  if (c.relic) {
    run.relics[c.relic] = (run.relics[c.relic] || 0) + 1;
    notes.push(RELIC_INFO[c.relic]?.name || c.relic);
  }
  if (Array.isArray(c.weapons)) {
    let alreadyListed = c.source === 'player';
    for (const w of c.weapons) {
      if (!w) continue;
      if (alreadyListed) break;
      const nw = { ...w, uid: uid('rec'), recovered: true };
      run.armory.push(nw);
      notes.push(nw.name);
    }
  }
  if (c.source === 'player') refreshDerived();
  run.harvests++;
  sound.sfx(c.boss ? 'heavy' : 'harvest');
  spawnMotes(c.x, c.y - 6, c.boss ? 20 : 10, c.source === 'player' ? '#ffd98a' : (c.accent || '#d7b26a'), 130, 0.65, 2.2);
  G.effects.push({ kind: 'nova', x: c.x, y: c.y, r: 0, maxR: c.boss ? 130 : 74, t: 0, dur: 0.5, color: c.source === 'player' ? '#ffd98a' : (c.accent || '#d7b26a') });
  floatText(c.x, c.y - 40, c.source === 'player' ? 'REMAINS RECOVERED' : 'FIELD-DRESSED', '#ffe0a6', true);
  const what = notes.length ? notes.join(' · ') : 'nothing but rot';
  feed(`${c.source === 'player' ? 'Recovered from the remains of' : 'Field-dressed'} <b>${escapeHTML(c.name)}</b>: ${escapeHTML(what)}.${ageDays >= 1 ? ` (${Math.floor(ageDays)}d rot)` : ''}`, c.source === 'player' ? 'gold' : '');
  updateHUD(true);
  meta._dirty = true;
  persist();
}

function mineOre(o) {
  if (!o || meta.harvested[o.id]) return;
  meta.harvested[o.id] = true;
  run.parts.ore = (run.parts.ore || 0) + o.n;
  run.harvests++;
  sound.sfx('pickup');
  spawnMotes(o.x, o.y - 12, 10, '#a9d8ff', 120, 0.6, 2.2);
  G.effects.push({ kind: 'nova', x: o.x, y: o.y - 8, r: 0, maxR: 70, t: 0, dur: 0.45, color: '#a9d8ff' });
  floatText(o.x, o.y - 40, `+${o.n} BLACK-IRON ORE`, '#c2e4ff', true);
  feed(`Mined <b>${o.n} Black-Iron Ore</b> from the vein.`, 'gold');
  toast('The vein cools and goes dark.', 'quiet');
  updateHUD(true);
  meta._dirty = true;
  persist();
}

// ------------------------------------------------------------
// Grimoire ritual
// ------------------------------------------------------------
function openGrimoire(g) {
  if (!g || meta.consumedGrimoires[g.id]) return;
  const guardianAlive = !!G.enemies.find(e => e.uid === g.guardian && e.alive);
  if (guardianAlive) { toast('Its guardian still draws breath. The pages will not open.', 'warn'); return; }
  const replacing = run.grimoire && run.grimoire !== g.id ? GRIMOIRES.find(x => x.id === run.grimoire) : null;
  openModal(`${modalHeader('A LIVING GRIMOIRE', g.name, g.jp)}
    <div class="choice-modal-body">
      <p class="quote">${g.lore}</p>
      <p>A second voice settles behind your teeth. A vessel may bear <b>one</b> bound text: reading this overwrites your secret class and Secret Art${replacing ? `, erasing <b>${escapeHTML(replacing.name)}</b>` : ''}.</p>
      <div class="effect-list">
        <span><b>${g.secretClass} · ${g.secret.name} ${g.secret.jp}</b> — ${g.secret.desc}</span>
        <span><b>Boon:</b> ${g.boon}</span>
        <span class="curse"><b>Curse:</b> ${g.curse}</span>
      </div>
    </div>
    <div class="modal-choice-actions">
      <button class="btn btn-ghost" data-action="close-modal">Leave it chained</button>
      <button class="btn btn-primary" data-action="read-grimoire" data-id="${g.id}">Read the pages</button>
    </div>`, 'grimoire', 'modal-choice');
}

function acceptGrimoire(id) {
  const g = GRIMOIRES.find(x => x.id === id);
  if (!g) return;
  const guardianAlive = !!G.enemies.find(e => e.uid === g.guardian && e.alive);
  if (guardianAlive) { toast('Its guardian still draws breath.', 'warn'); return; }
  const oldMax = stats.maxHp;
  run.grimoire = g.id;
  meta.consumedGrimoires[g.id] = true;
  refreshDerived();
  run.hp = clamp(Math.min(run.hp, stats.maxHp), 1, stats.maxHp);
  run.mana = Math.min(run.mana, stats.maxMana);
  run.stamina = Math.min(run.stamina, stats.maxStamina);
  buildActionBar();
  sound.sfx('grimoire');
  shake(10);
  G.effects.push({ kind: 'nova', x: G.player.x, y: G.player.y, r: 0, maxR: 220, t: 0, dur: 0.9, color: g.color });
  G.effects.push({ kind: 'ring', x: G.player.x, y: G.player.y, r: 0, maxR: 190, t: 0, dur: 1.0, color: '#fff3d6' });
  spawnMotes(G.player.x, G.player.y - 10, 24, g.color, 170, 0.9, 2.6);
  floatText(G.player.x, G.player.y - 44, g.secretClass.toUpperCase(), g.color, true);
  feed(`<b>${escapeHTML(g.secretClass)}</b> awakened. Your Secret Art is now <b>${escapeHTML(g.secret.name)}</b>.`, 'gold');
  if (stats.maxHp < oldMax) feed(`The curse bites deep: maximum Life is now ${stats.maxHp}.`, 'red');
  closeModal();
  updateHUD(true);
  persist();
}

// ------------------------------------------------------------
// Camp claim ritual
// ------------------------------------------------------------
function openClaimCamp(camp) {
  if (!camp || meta.claimedCamps[camp.id]) return;
  if (!campCleared(camp)) { toast('The warband still lives. Cut them all down first.', 'warn'); return; }
  const suggestion = randomClanName();
  openModal(`${modalHeader('CLAIM THE BANNER', camp.name, '旗揚げ')}
    <div class="choice-modal-body">
      <p class="quote">The fires are cold and the standard hangs limp. Plant your own name here and the Ikai will remember it beyond this vessel's death.</p>
      <p>${meta.clanName ? `Your existing banner, <b>${escapeHTML(meta.clanName)}</b>, will be raised here. You may rename it for every camp you take.` : 'You have no banner yet. Name your clan; it persists across every vessel that follows.'}</p>
      <label class="field-label" for="clanNameInput">Clan banner name</label>
      <input class="clan-input" id="clanNameInput" maxlength="28" autocomplete="off" spellcheck="false" value="${escapeHTML(meta.clanName || suggestion)}">
    </div>
    <div class="modal-choice-actions">
      <button class="btn btn-ghost" data-action="close-modal">Not yet</button>
      <button class="btn btn-primary" data-action="claim-camp" data-id="${camp.id}">Raise the banner</button>
    </div>`, 'camp', 'modal-choice');
  setTimeout(() => { const inp = $('clanNameInput'); if (inp) { inp.focus(); inp.select(); } }, 30);
}

function acceptClaimCamp(id) {
  const camp = CAMP_DEFS.find(c => c.id === id);
  if (!camp || meta.claimedCamps[id]) return;
  if (!campCleared(camp)) { toast('The warband still lives.', 'warn'); return; }
  const inp = $('clanNameInput');
  const name = ((inp?.value || '').trim() || meta.clanName || randomClanName()).slice(0, 28);
  meta.clanName = name;
  if (!run.clan) run.campsClaimed = (run.campsClaimed || 0) + 1;
  run.clan = name;
  meta.claimedCamps[id] = true;
  meta.claimedCampNames[id] = camp.name;
  meta.discovered[id] = true;
  sound.sfx('levelup');
  shake(8);
  G.effects.push({ kind: 'nova', x: camp.x, y: camp.y, r: 0, maxR: 240, t: 0, dur: 0.9, color: '#ffd98a' });
  G.effects.push({ kind: 'ring', x: camp.x, y: camp.y, r: 0, maxR: 200, t: 0, dur: 1.0, color: '#fff3d6' });
  spawnMotes(camp.x, camp.y - 30, 26, '#ffd98a', 180, 0.9, 2.6);
  floatText(G.player.x, G.player.y - 46, `BANNER RAISED · ${name}`, '#ffe4a8', true);
  feed(`<b>${escapeHTML(name)}</b> now flies over ${escapeHTML(camp.name)}. Banners persist across vessels.`, 'gold');
  closeModal();
  updateHUD(true);
  persist();
}

// ============================================================
// APPEND 5 — SMITHING, VESSEL SHEET, MAP, INPUT & MAIN LOOP
// ============================================================
function itemGlyph(item) {
  if (!item) return '—';
  if (item.kind === 'armor' || item.mods) return '鎧';
  return WEAPON_GLYPH[item.type] || '刀';
}

function hasCost(cost) {
  if (!run || !cost) return false;
  if ((cost.coins || 0) > run.coins) return false;
  for (const k of PART_ORDER) if ((cost[k] || 0) > (run.parts[k] || 0)) return false;
  if (cost.relic && !(run.relics[cost.relic] > 0)) return false;
  return true;
}

function payCost(cost) {
  if (!cost) return;
  run.coins = Math.max(0, run.coins - (cost.coins || 0));
  for (const k of PART_ORDER) if (cost[k]) run.parts[k] = Math.max(0, (run.parts[k] || 0) - cost[k]);
  if (cost.relic) { run.relics[cost.relic] = Math.max(0, (run.relics[cost.relic] || 0) - 1); if (!run.relics[cost.relic]) delete run.relics[cost.relic]; }
}

function costChips(cost) {
  if (!cost) return '';
  const chips = [];
  for (const k of PART_ORDER) {
    const n = cost[k] || 0;
    if (!n) continue;
    chips.push(`<span class="cost-chip ${((run.parts[k] || 0) >= n) ? 'ok' : 'lack'}">${n} ${escapeHTML(PART_INFO[k].name)}</span>`);
  }
  if (cost.relic) {
    const r = RELIC_INFO[cost.relic];
    const ok = (run.relics[cost.relic] || 0) > 0;
    chips.push(`<span class="cost-chip ${ok ? 'ok' : 'lack'}">${escapeHTML(r?.name || cost.relic)}</span>`);
  }
  if (cost.coins) chips.push(`<span class="cost-chip ${run.coins >= cost.coins ? 'ok' : 'lack'}">${fmt(cost.coins)} ryo</span>`);
  return chips.join('');
}

function recipeOwned(r) {
  if (!run) return false;
  if (r.kind === 'barding') return !!run.pet?.barding;
  return !!run.forged[r.id];
}

function recipeCanCraft(r) {
  if (recipeOwned(r) || !hasCost(r.cost)) return false;
  if (r.kind === 'barding' && !run.pet) return false;
  return true;
}

function recipeCard(r, smithId) {
  const owned = recipeOwned(r);
  const can = recipeCanCraft(r);
  const glyph = r.kind === 'armor' ? '鎧' : r.kind === 'barding' ? '獣' : (WEAPON_GLYPH[r.type] || '刀');
  const col = r.color || (r.kind === 'armor' ? '#d7b26a' : r.kind === 'barding' ? '#b9a4e8' : '#ff9a5a');
  const sub = r.kind === 'weapon' ? `${RARITY_LABEL[r.rarity] || r.rarity} ${r.type} · ${r.dmg} dmg · ${r.interval}s · reach ${r.range}`
    : r.kind === 'armor' ? `${RARITY_LABEL[r.rarity] || r.rarity} armour · ${Math.round((r.mods?.armorPct || 0) * 100)}% reduction${r.mods?.hp ? ` · +${r.mods.hp} Life` : ''}${r.mods?.stamina ? ` · +${r.mods.stamina} Stamina` : ''}`
    : `${RARITY_LABEL[r.rarity] || r.rarity} beast armour · +40 beast Life · +5 beast damage`;
  const footer = owned ? (r.kind === 'barding' ? 'Your companion is already armoured.' : 'Already forged and kept in your armory.')
    : r.kind === 'barding' && !run.pet ? 'Bond a beast before commissioning barding.'
    : can ? 'The smith is ready.' : 'You lack the materials.';
  return `<article class="recipe-card ${owned ? 'owned' : ''}">
    <div class="recipe-head"><span class="gear-glyph" style="--accent:${col}">${glyph}</span>
      <div><h4>${escapeHTML(r.name)}</h4><small>${escapeHTML(sub)}</small></div></div>
    <p class="recipe-desc">${escapeHTML(r.desc || '')}</p>
    ${r.passiveDesc ? `<div class="recipe-passive">${escapeHTML(r.passiveDesc)}</div>` : ''}
    <div class="recipe-cost">${costChips(r.cost)}</div>
    <div class="recipe-foot"><small>${footer}</small>
      <button class="recipe-btn" data-action="craft-recipe" data-id="${r.id}" data-smith="${smithId}" ${can ? '' : 'disabled'}>${owned ? 'Forged' : 'Forge'}</button>
    </div>
  </article>`;
}

function honeCostFor(item, armor) {
  const h = item.hone || 0;
  const cost = { coins: Math.round((armor ? 45 : 55) * Math.pow(1.55, h)), ore: 1 + Math.floor(h / 2) };
  if (h >= 2) cost.core = 1 + Math.floor((h - 2) / 2);
  return cost;
}

function honeCard(item, kind) {
  const armor = kind === 'armor';
  if (!item) return `<div class="hone-card"><h4>${armor ? 'No Armour Equipped' : 'No Weapon Equipped'}</h4><p>EMPTY HAND</p><div class="empty-note">Forge or recover ${armor ? 'armour' : 'a weapon'} first.</div></div>`;
  const h = item.hone || 0, max = 5;
  const pips = Array.from({ length: max }, (_, i) => `<i class="${i < h ? 'on' : ''}"></i>`).join('');
  const cost = h >= max ? null : honeCostFor(item, armor);
  const can = cost && hasCost(cost);
  const col = item.color || (armor ? '#d7b26a' : '#ff9a5a');
  const statLine = armor
    ? `Armour reduction ${Math.round(((item.mods?.armorPct || 0) + h * 0.015) * 100)}%`
    : `${Math.round(item.dmg * (1 + 0.1 * h))} base damage · ${item.interval}s · reach ${item.range}`;
  return `<div class="hone-card">
    <div class="recipe-head"><span class="gear-glyph" style="--accent:${col}">${armor ? '鎧' : (WEAPON_GLYPH[item.type] || '刀')}</span>
      <div><h4>${escapeHTML(item.name)} ${h > 0 ? `+${h}` : ''}</h4><small>${armor ? 'ARMOUR' : 'WEAPON'} · ${escapeHTML(RARITY_LABEL[item.rarity] || item.rarity || 'common')}</small></div></div>
    <p>${escapeHTML(statLine)}</p>
    <div class="hone-pips">${pips}</div>
    ${cost ? `<div class="recipe-cost">${costChips(cost)}</div>
      <button class="recipe-btn" data-action="hone-item" data-kind="${kind}" ${can ? '' : 'disabled'}>${h >= max ? 'Mastered' : `Temper to +${h + 1}`}</button>`
      : `<div class="empty-note">Tempered to its limit. Further fire would only ruin it.</div>`}
  </div>`;
}

function openSmith(smithId, tab = null) {
  if (!run) return;
  const smith = SMITHS[smithId];
  if (!smith) return;
  const activeTab = tab || (G.smithTab?.smithId === smithId ? G.smithTab?.tab : 'weapons') || 'weapons';
  G.smithTab = { smithId, tab: activeTab };
  const tabs = [['weapons', 'Weapons'], ['armor', 'Armour'], ['hone', 'Temper'], ['beast', 'Beast']];
  const wallet = [
    `<span>Ryo <b>${fmt(run.coins)}</b></span>`,
    ...PART_ORDER.map(k => `<span>${escapeHTML(PART_INFO[k].name)} <b>${run.parts[k] || 0}</b></span>`),
  ].join('');
  let body = '';
  if (activeTab === 'hone') {
    const w = getWeapon(), a = getArmor();
    body = `<div class="hone-box">${honeCard(w, 'weapon')}${honeCard(a, 'armor')}</div>`;
  } else {
    const kind = activeTab === 'weapons' ? 'weapon' : activeTab === 'armor' ? 'armor' : 'barding';
    const list = RECIPES.filter(r => r.kind === kind && (r.smith === smithId || r.smith === 'any'));
    body = list.length ? `<div class="recipe-grid">${list.map(r => recipeCard(r, smithId)).join('')}</div>`
      : `<div class="empty-note">Nothing on these coals for a ${kind}. Try another tab.</div>`;
  }
  openModal(`${modalHeader(smith.title.toUpperCase(), smith.name, smith.glyph)}
    <div class="smith-greet"><p>${smith.greeting}</p><div class="smith-wallet">${wallet}</div></div>
    <div class="smith-tabs">${tabs.map(([id, label]) => `<button class="smith-tab ${activeTab === id ? 'active' : ''}" data-action="smith-tab" data-smith="${smithId}" data-tab="${id}">${label}</button>`).join('')}</div>
    <div class="smith-body">${body}</div>`, 'smith', 'modal-smith');
}

function craftRecipe(id, smithId) {
  const r = RECIPES.find(x => x.id === id);
  if (!r || !run) return;
  if (recipeOwned(r)) { toast('That work is already done.', 'quiet'); return; }
  if (r.kind === 'barding' && !run.pet) { toast('You have no bonded beast to arm.', 'warn'); sound.sfx('error'); return; }
  if (!hasCost(r.cost)) { toast('The forge rejects you. Materials are lacking.', 'warn'); sound.sfx('error'); return; }
  payCost(r.cost);
  run.forged[r.id] = true;
  if (r.kind === 'weapon') {
    const nw = {
      uid: uid('w'), id: r.id, name: r.name, type: r.type, dmg: r.dmg, interval: r.interval, range: r.range, arc: r.arc,
      color: r.color, passive: r.passive || 'none', passiveDesc: r.passiveDesc || '', rarity: r.rarity, hone: 0,
    };
    run.armory.push(nw);
    run.weaponUid = nw.uid;
    refreshDerived();
    buildActionBar();
    feed(`<b>${escapeHTML(r.name)}</b> is forged and placed in your hand.`, 'gold');
    floatText(G.player.x, G.player.y - 44, r.name.toUpperCase(), r.color || '#ffd98a', true);
  } else if (r.kind === 'armor') {
    const na = { uid: uid('a'), id: r.id, kind: 'armor', name: r.name, rarity: r.rarity, mods: { ...(r.mods || {}) }, desc: r.desc || '', hone: 0 };
    run.armors.push(na);
    run.armorUid = na.uid;
    refreshDerived();
    feed(`<b>${escapeHTML(r.name)}</b> is fitted to your shoulders.`, 'gold');
  } else if (r.kind === 'barding') {
    run.pet.barding = true;
    if (G.pet) {
      G.pet.maxHp = Math.round((PETS[run.pet.kind]?.maxHp || 80) + (run.pet.level - 1) * 14 + 40);
      G.pet.hp = Math.min(G.pet.maxHp, G.pet.hp + 40);
      G.pet.dmg = (PETS[run.pet.kind]?.dmg || 9) + (run.pet.level - 1) * 2 + 5;
      run.pet.hp = G.pet.hp; run.pet.maxHp = G.pet.maxHp;
    }
    refreshDerived();
    feed(`<b>Bone-Weave Barding</b> settles over your companion.`, 'pink');
  }
  sound.sfx('heavy');
  shake(6);
  updateHUD(true);
  persist();
  openSmith(smithId, r.kind === 'armor' ? 'armor' : r.kind === 'barding' ? 'beast' : 'weapons');
}

function honeItem(kind) {
  if (!run) return;
  const item = kind === 'armor' ? getArmor() : getWeapon();
  if (!item) return;
  const armor = kind === 'armor';
  const h = item.hone || 0;
  if (h >= 5) { toast('Already tempered to its limit.', 'quiet'); return; }
  const cost = honeCostFor(item, armor);
  if (!hasCost(cost)) { toast('Not enough ore and ryo to temper it.', 'warn'); sound.sfx('error'); return; }
  payCost(cost);
  item.hone = h + 1;
  refreshDerived();
  sound.sfx('heavy');
  shake(4);
  toast(`${item.name} tempered to +${item.hone}.`, 'quiet');
  updateHUD(true);
  persist();
  openSmith(G.smithTab?.smithId || 'hagane', 'hone');
}

function openVesselSheet() {
  if (!run || !stats || !build) return;
  const w = getWeapon(), a = getArmor();
  const attrRows = [['MIG', 'Might', stats.attrs.mig], ['AGI', 'Agility', stats.attrs.agi], ['SPI', 'Spirit', stats.attrs.spi], ['RES', 'Resolve', stats.attrs.res]]
    .map(([k, n, v]) => `<div class="attr-row"><span class="attr-key">${k}</span><span class="attr-name">${n}</span><b>${v}</b><span class="attr-bar"><i style="width:${clamp(v / 22 * 100, 6, 100)}%"></i></span></div>`).join('');
  const weaponRow = (it) => {
    const eq = run.weaponUid === it.uid;
    return `<button class="gear-item ${eq ? 'equipped' : ''}" data-action="equip-weapon" data-uid="${escapeHTML(it.uid)}">
      <span class="gear-glyph" style="--accent:${it.color || '#d7b26a'}">${WEAPON_GLYPH[it.type] || '刀'}</span>
      <span class="gear-text"><b>${escapeHTML(it.name)}${it.hone ? ` +${it.hone}` : ''}</b><small>${Math.round(stats.weaponDamage(it, run.level))} dmg · ${it.interval}s · reach ${it.range}${it.passiveDesc ? ` · ${escapeHTML(it.passiveDesc)}` : ''}</small></span>
      <span class="gear-tag rarity-${it.rarity || 'common'}">${eq ? 'Equipped' : 'Equip'}</span></button>`;
  };
  const armorRow = (it) => {
    const eq = run.armorUid === it.uid;
    return `<button class="gear-item ${eq ? 'equipped' : ''}" data-action="equip-armor" data-uid="${escapeHTML(it.uid)}">
      <span class="gear-glyph" style="--accent:#d7b26a">鎧</span>
      <span class="gear-text"><b>${escapeHTML(it.name)}${it.hone ? ` +${it.hone}` : ''}</b><small>${Math.round(((it.mods?.armorPct || 0) + (it.hone || 0) * 0.015) * 100)}% reduction${it.mods?.hp ? ` · +${it.mods.hp} Life` : ''}${it.mods?.stamina ? ` · +${it.mods.stamina} Stamina` : ''}</small></span>
      <span class="gear-tag rarity-${it.rarity || 'common'}">${eq ? 'Equipped' : 'Equip'}</span></button>`;
  };
  const parts = PART_ORDER.map(k => `<div class="part-cell" style="--c:${PART_COLOR[k]}"><i></i><b>${run.parts[k] || 0}</b><small>${escapeHTML(PART_INFO[k].name)}</small></div>`).join('');
  const relics = Object.keys(run.relics || {}).filter(k => run.relics[k] > 0).map(k => {
    const info = RELIC_INFO[k];
    return `<div class="relic-item"><b>${escapeHTML(info?.name || k)} ×${run.relics[k]}</b><small>${escapeHTML(info?.desc || '')}</small></div>`;
  }).join('') || '<div class="empty-note">No relics yet. World bosses guard them.</div>';
  const gr = stats.grimoire;
  const grimoireBlock = gr ? `<div class="relic-item" style="border-left-color:${gr.color}"><b>${escapeHTML(gr.secretClass)} · ${escapeHTML(gr.secret.name)} ${gr.secret.jp}</b><small>${escapeHTML(gr.boon)} <em style="color:#ff9e8a">${escapeHTML(gr.curse)}</em></small></div>`
    : '<div class="empty-note">No living grimoire is bound to your soul.</div>';
  const pet = run.pet && G.pet ? `<div class="relic-item"><b>${escapeHTML(G.pet.def.name)} — Lv. ${run.pet.level}${run.pet.barding ? ' · Barded' : ''}</b><small>${G.pet.hp} / ${G.pet.maxHp} Life · ${G.pet.dmg} dmg · ${escapeHTML(G.pet.def.ability.name)} [G]${G.pet.def.mount ? ' · Mountable [H]' : ''}</small></div>`
    : '<div class="empty-note">No beast walks with you. Tame one at a wild bond-site.</div>';
  const html = `${modalHeader('THE LIVING LEDGER', run.forge.name, '帳')}
    <div class="vessel-layout">
      <div class="vessel-top">
        <div class="vessel-card">
          <div class="vessel-ident">
            <div class="vessel-glyph">${stats.classGlyph || build.calling.glyph}</div>
            <div><h4>${escapeHTML(run.forge.name)}</h4><p>Lv. ${run.level} ${escapeHTML(build.calling.name)} · ${escapeHTML(build.lineage.name)}${build.graft ? ` · ${escapeHTML(build.graft.name)}` : ''}${build.mutation ? ` · ${escapeHTML(build.mutation.name)}` : ''}</p></div>
          </div>
          <div class="vessel-vitals">
            <div class="vital-chip"><span>Life</span><b>${Math.ceil(run.hp)} / ${stats.maxHp}</b></div>
            <div class="vital-chip"><span>Mana</span><b>${Math.floor(run.mana)} / ${stats.maxMana}</b></div>
            <div class="vital-chip"><span>Stamina</span><b>${Math.floor(run.stamina)} / ${stats.maxStamina}</b></div>
            <div class="vital-chip"><span>Sanity</span><b>${Math.floor(run.sanity)} / ${stats.maxSanity}</b></div>
            <div class="vital-chip"><span>Critical</span><b>${Math.round(stats.crit * 100)}%</b></div>
            <div class="vital-chip"><span>Armour</span><b>${Math.round((stats.mods.armorPct || 0) * 100)}%</b></div>
          </div>
          <div class="vessel-misc">
            <span class="misc-chip">Breath <b>${escapeHTML(build.breath.name)}</b></span>
            <span class="misc-chip">Ryo <b>${fmt(run.coins)}</b></span>
            <span class="misc-chip">Flasks <b>${run.flasks}/${run.flasksMax}</b></span>
            <span class="misc-chip">Kills <b>${run.kills}</b></span>
            <span class="misc-chip">Bosses <b>${run.bossKills}</b></span>
            <span class="misc-chip">Harvests <b>${run.harvests}</b></span>
            <span class="misc-chip">Survived <b>${fmtTime(run.playTime)}</b></span>
            ${run.clan ? `<span class="misc-chip">Banner <b>${escapeHTML(run.clan)}</b></span>` : ''}
          </div>
        </div>
        <div class="vessel-card">
          <div class="vessel-attrs">${attrRows}</div>
          <div class="vessel-section" style="margin-top:12px">
            <div class="recipe-head"><span class="gear-glyph" style="--accent:${build.breath.color}">${build.breath.glyph}</span><div><h4 style="font-size:18px">${escapeHTML(build.breath.art.name)} ${build.breath.art.jp}</h4><small>BREATHING ART · ${escapeHTML(build.breath.name)}</small></div></div>
            <p class="recipe-desc" style="margin-top:6px">${escapeHTML(build.breath.art.desc || '')}</p>
          </div>
        </div>
      </div>
      <div class="vessel-cols">
        <div>
          <div class="vessel-section"><h4 style="font-family:var(--serif);font-size:21px;color:var(--cream);margin-bottom:6px">Armory</h4><div class="gear-list">${run.armory.map(weaponRow).join('')}</div></div>
          <div class="vessel-section"><h4 style="font-family:var(--serif);font-size:21px;color:var(--cream);margin-bottom:6px">Armour</h4><div class="gear-list">${run.armors.length ? run.armors.map(armorRow).join('') : '<div class="empty-note">No forged armour. Visit a legendary smith.</div>'}</div></div>
          <div class="vessel-section"><h4 style="font-family:var(--serif);font-size:21px;color:var(--cream);margin-bottom:6px">Harvested Parts</h4><div class="part-grid">${parts}</div></div>
        </div>
        <div>
          <div class="vessel-section"><h4 style="font-family:var(--serif);font-size:21px;color:var(--cream);margin-bottom:6px">Relics</h4><div class="relic-list">${relics}</div></div>
          <div class="vessel-section"><h4 style="font-family:var(--serif);font-size:21px;color:var(--cream);margin-bottom:6px">Bound Grimoire</h4><div class="relic-list">${grimoireBlock}</div></div>
          <div class="vessel-section"><h4 style="font-family:var(--serif);font-size:21px;color:var(--cream);margin-bottom:6px">Companion</h4><div class="relic-list">${pet}</div></div>
          <div class="vessel-section"><h4 style="font-family:var(--serif);font-size:21px;color:var(--cream);margin-bottom:6px">Secret Art &amp; Magic</h4>
            <div class="relic-item"><b>${escapeHTML(stats.secret.name)} ${stats.secret.jp}</b><small>${escapeHTML(stats.secret.desc || '')}</small></div>
            <div class="relic-item" style="margin-top:6px"><b>${escapeHTML(build.calling.magic.name)} ${build.calling.magic.jp}</b><small>${escapeHTML(build.calling.magic.desc || '')}</small></div>
          </div>
        </div>
      </div>
    </div>`;
  openModal(html, 'vessel', 'modal-vessel');
}

function equipWeapon(uid) {
  if (!run) return;
  if (!run.armory.some(w => w.uid === uid)) return;
  if (run.weaponUid === uid && run.armory.length > 1) {
    // selecting the equipped weapon keeps it; no unequip allowed for the only weapon
  }
  run.weaponUid = uid;
  refreshDerived();
  buildActionBar();
  sound.sfx('ui');
  updateHUD(true);
  persist();
  openVesselSheet();
}

function equipArmor(uid) {
  if (!run) return;
  if (!run.armors.some(a => a.uid === uid)) return;
  run.armorUid = run.armorUid === uid ? null : uid;
  refreshDefensiveStats();
  sound.sfx('ui');
  updateHUD(true);
  persist();
  openVesselSheet();
}

function refreshDefensiveStats() {
  if (!run) return;
  const oldMax = stats?.maxHp || 1;
  refreshDerived();
  run.hp = clamp(run.hp, 1, stats.maxHp);
  if (stats.maxHp > oldMax) run.hp = Math.min(stats.maxHp, run.hp + (stats.maxHp - oldMax));
}

function openMap() {
  if (!run) return;
  const explored = Object.keys(run.visited || {}).length;
  const found = POIS.filter(p => meta.discovered[p.id]).length + GRIMOIRES.filter(g => meta.discovered[g.id]).length;
  const legend = [
    ['#ffd27a', 'Shrines & Lanterns'], ['#ff8b4a', 'Legendary Forges'], ['#7fd4ff', 'Leyline Breaches'],
    ['#c4edff', 'Beast Bond-Sites'], ['#e06a5a', 'Warband Camps'], ['#b79cff', 'Living Grimoires'],
    ['#ffd98a', 'Fallen Vessels'], ['#fff3d6', 'Your Vessel'],
  ].map(([c, l]) => `<span><i style="--c:${c}"></i>${l}</span>`).join('');
  openModal(`${modalHeader('WHAT YOU HAVE WALKED', 'The Ikai', '地図')}
    <div class="map-wrap">
      <div class="map-canvas-box"><canvas id="mapCanvas" width="800" height="600"></canvas></div>
      <aside class="map-side">
        <h4>Field Map</h4>
        <p>No markers are given. Only the ground beneath your feet is inked onto the page. Walk to reveal the world.</p>
        <div class="map-legend">${legend}</div>
        <div class="map-stats">
          <span>Day<b>${roman(clockInfo(meta.worldTime || 0).day)}</b></span>
          <span>Regions Walked<b>${explored}</b></span>
          <span>Places Found<b>${found}</b></span>
          <span>Camps Held<b>${run.campsClaimed || 0}</b></span>
          <span>Beasts Slain<b>${run.kills}</b></span>
          <span>Bosses Slain<b>${run.bossKills}</b></span>
        </div>
      </aside>
    </div>`, 'map', 'modal-map');
  requestAnimationFrame(drawMapCanvas);
}

function drawMapCanvas() {
  const cv = $('mapCanvas');
  if (!cv || !run) return;
  const ctx = cv.getContext('2d');
  const W = cv.width, H = cv.height;
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#0b0a09'; ctx.fillRect(0, 0, W, H);

  // faint full-world silhouette
  const cols = 40, rows = 30, cw = W / cols, ch = H / rows;
  for (let gy = 0; gy < rows; gy++) for (let gx = 0; gx < cols; gx++) {
    const bi = biomeAt((gx + 0.5) / cols * WORLD.w, (gy + 0.5) / rows * WORLD.h);
    ctx.fillStyle = rgba(bi.map || '#2b2620', 0.17);
    ctx.fillRect(gx * cw, gy * ch, cw + 0.6, ch + 0.6);
  }

  // walked cells from run.visited (160 world-unit cells)
  const cellW = 160 / WORLD.w * W, cellH = 160 / WORLD.h * H;
  for (const key of Object.keys(run.visited || {})) {
    const [gx, gy] = key.split(',').map(Number);
    const wx = (gx + 0.5) * 160, wy = (gy + 0.5) * 160;
    const bi = biomeAt(wx, wy);
    ctx.fillStyle = rgba(bi.map || '#55483a', 0.68);
    ctx.fillRect(gx * cellW, gy * cellH, cellW + 0.7, cellH + 0.7);
    ctx.strokeStyle = rgba(bi.accent || '#d7b26a', 0.12);
    ctx.lineWidth = 0.6; ctx.strokeRect(gx * cellW, gy * cellH, cellW, cellH);
  }

  // world grid
  ctx.save(); ctx.strokeStyle = 'rgba(215,178,106,0.08)'; ctx.lineWidth = 1;
  for (let i = 1; i < 8; i++) { ctx.beginPath(); ctx.moveTo(W * i / 8, 0); ctx.lineTo(W * i / 8, H); ctx.stroke(); }
  for (let i = 1; i < 6; i++) { ctx.beginPath(); ctx.moveTo(0, H * i / 6); ctx.lineTo(W, H * i / 6); ctx.stroke(); }
  ctx.restore();

  const mx = (x) => x / WORLD.w * W, my = (y) => y / WORLD.h * H;
  const dot = (x, y, col, r = 4, shape = 'circle') => {
    const px = mx(x), py = my(y);
    ctx.save();
    ctx.shadowColor = col; ctx.shadowBlur = 10; ctx.fillStyle = col;
    ctx.beginPath();
    if (shape === 'diamond') { ctx.moveTo(px, py - r * 1.25); ctx.lineTo(px + r * 1.25, py); ctx.lineTo(px, py + r * 1.25); ctx.lineTo(px - r * 1.25, py); ctx.closePath(); }
    else if (shape === 'square') ctx.rect(px - r, py - r, r * 2, r * 2);
    else if (shape === 'tri') { ctx.moveTo(px, py - r * 1.3); ctx.lineTo(px + r * 1.2, py + r); ctx.lineTo(px - r * 1.2, py + r); ctx.closePath(); }
    else ctx.arc(px, py, r, 0, TAU);
    ctx.fill(); ctx.restore();
  };

  for (const poi of POIS) {
    if (!meta.discovered[poi.id]) continue;
    if (poi.type === 'shrine' || poi.type === 'lantern') dot(poi.x, poi.y, poi.color || '#ffd27a', 4.5, poi.type === 'shrine' ? 'square' : 'circle');
    else if (poi.type === 'smith') dot(poi.x, poi.y, SMITHS[poi.smith]?.color || '#ff8b4a', 5, 'diamond');
    else if (poi.type === 'leyline') dot(poi.x, poi.y, poi.color || '#7fd4ff', 4.5, 'diamond');
    else if (poi.type === 'tame') dot(poi.x, poi.y, PETS[poi.pet]?.color || '#c4edff', 4, 'circle');
  }
  for (const c of CAMP_DEFS) {
    if (!meta.discovered[c.id]) continue;
    dot(c.x, c.y, meta.claimedCamps[c.id] ? '#ffd98a' : '#e06a5a', 5, 'tri');
  }
  for (const g of GRIMOIRES) {
    if (!meta.discovered[g.id] || meta.consumedGrimoires[g.id]) continue;
    dot(g.x, g.y, g.color || '#b79cff', 4, 'square');
  }
  for (const c of meta.extraCorpses) {
    if (meta.harvested[c.uid]) continue;
    dot(c.x, c.y, c.source === 'player' ? '#ffd98a' : (c.accent || '#c9a15f'), c.boss ? 4 : 2.8, 'diamond');
  }
  for (const r of meta.remnants) {
    if (meta.extraCorpses.some(c => !meta.harvested[c.uid] && Math.hypot(c.x - r.x, c.y - r.y) < 30)) continue;
    dot(r.x, r.y, r.boss ? '#ffb36a' : '#c7b8ff', 3, 'diamond');
  }

  // player marker
  const px = mx(G.player.x), py = my(G.player.y);
  ctx.save();
  ctx.translate(px, py);
  ctx.strokeStyle = 'rgba(255,243,214,0.35)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, 0, 13, 0, TAU); ctx.stroke();
  ctx.rotate(G.player.aim);
  ctx.fillStyle = '#fff3d6'; ctx.shadowColor = '#fff3d6'; ctx.shadowBlur = 12;
  ctx.beginPath(); ctx.moveTo(11, 0); ctx.lineTo(-7, -6); ctx.lineTo(-3, 0); ctx.lineTo(-7, 6); ctx.closePath(); ctx.fill();
  ctx.restore();

  // labels
  ctx.save();
  ctx.font = '700 11px "Barlow Condensed", sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(244,232,214,0.34)';
  for (const b of BIOMES) ctx.fillText(b.name.toUpperCase(), mx(b.cx), my(b.cy));
  ctx.restore();
  ctx.save();
  ctx.font = 'italic 14px "Cormorant Garamond", serif'; ctx.fillStyle = 'rgba(215,178,106,0.7)'; ctx.textAlign = 'left';
  ctx.fillText('Only walked ground is inked.', 14, H - 14);
  ctx.restore();
}

// ------------------------------------------------------------
// INTERACTIONS & PROMPT
// ------------------------------------------------------------
function refreshInteraction() {
  if (!run || G.state !== 'playing' || G.paused) { G.interact = null; return; }
  const p = G.player;
  let best = null, bestScore = Infinity;
  const add = (score, x, y, obj) => { if (score < bestScore) { bestScore = score; best = { ...obj, x, y }; } };

  for (const poi of POIS) {
    const d = dist(p.x, p.y, poi.x, poi.y);
    if (poi.type === 'shrine' || poi.type === 'lantern') {
      if (d <= poi.r + 38) add(d - poi.r, poi.x, poi.y, {
        key: `poi_${poi.id}`, ring: 44, color: poi.type === 'lantern' ? (poi.color || '#ffd9a1') : '#ffbd7a', hold: 0,
        label: poi.name, sub: 'REST · RESTORE LIFE, FLASKS & SANITY', act: () => restAtShrine(poi),
      });
    } else if (poi.type === 'smith') {
      if (d <= poi.r + 46) add(d - poi.r, poi.x, poi.y, {
        key: `smith_${poi.id}`, ring: 48, color: SMITHS[poi.smith]?.color || '#ff8b4a', hold: 0,
        label: SMITHS[poi.smith]?.name || 'Legendary Smith', sub: 'OPEN THE FORGE', act: () => { sound.sfx('open'); openSmith(poi.smith, 'weapons'); },
      });
    } else if (poi.type === 'leyline') {
      if (!run.attuned[poi.id] && d <= poi.r + 34) add(d - poi.r, poi.x, poi.y, {
        key: `ley_${poi.id}`, ring: 42, color: poi.color || '#7fd4ff', hold: 0,
        label: poi.name, sub: 'ATTUNE · +8 MAXIMUM MANA', act: () => attuneLeyline(poi),
      });
    } else if (poi.type === 'tame') {
      if (run.pet?.kind !== poi.pet && d <= poi.r + 40) add(d - poi.r, poi.x, poi.y, {
        key: `tame_${poi.id}`, ring: 40, color: PETS[poi.pet]?.color || '#c4edff', hold: 0,
        label: PETS[poi.pet]?.name || poi.name, sub: PETS[poi.pet]?.mount ? 'BOND THE WAR-MOUNT' : 'BOND THIS BEAST', act: () => bondPet(poi.pet),
      });
    }
  }
  for (const camp of CAMP_DEFS) {
    if (meta.claimedCamps[camp.id] || !campCleared(camp)) continue;
    const d = dist(p.x, p.y, camp.x, camp.y);
    if (d <= camp.r + 44) add(d - camp.r, camp.x, camp.y, {
      key: `camp_${camp.id}`, ring: 50, color: camp.accent || '#ffd98a', hold: 0,
      label: camp.name, sub: 'CLAIM THE BANNER', act: () => { sound.sfx('open'); openClaimCamp(camp); },
    });
  }
  for (const g of GRIMOIRES) {
    if (meta.consumedGrimoires[g.id]) continue;
    const d = dist(p.x, p.y, g.x, g.y);
    if (d <= 92) {
      const guarded = !!G.enemies.find(e => e.uid === g.guardian && e.alive);
      add(d, g.x, g.y, {
        key: `grim_${g.id}`, ring: 42, color: g.color, hold: 0.9,
        label: g.name, sub: guarded ? 'HOLD E · GUARDED BY ITS ELITE' : 'HOLD E · READ THE LIVING PAGES',
        act: () => { if (!guarded) openGrimoire(g); },
      });
    }
  }
  for (const o of ORE_NODES) {
    if (meta.harvested[o.id]) continue;
    const d = dist(p.x, p.y, o.x, o.y);
    if (d <= 76) add(d, o.x, o.y, {
      key: `ore_${o.id}`, ring: 36, color: '#a9d8ff', hold: 0.8,
      label: 'Black-Iron Vein', sub: `HOLD E · MINE ORE ×${o.n}`, act: () => mineOre(o),
    });
  }
  for (const c of meta.extraCorpses) {
    if (meta.harvested[c.uid]) continue;
    const d = dist(p.x, p.y, c.x, c.y);
    const reach = c.boss ? 124 : c.elite ? 104 : 88;
    // Remains take priority over nearby shrines, lanterns and landmarks so a
    // fallen vessel can always be recovered even when it died on a POI.
    if (d <= reach) add(d - reach - 200, c.x, c.y, {
      key: `corpse_${c.uid}`, ring: c.boss ? 56 : 42, color: c.source === 'player' ? '#ffd98a' : (c.accent || '#c9a15f'), hold: 0.95,
      label: c.source === 'player' ? `Remains of ${c.name}` : c.name,
      sub: c.source === 'player' ? 'HOLD E · RECOVER THE FALLEN' : c.boss ? 'HOLD E · FIELD-DRESS WORLD BOSS' : 'HOLD E · FIELD-DRESS THE DEAD',
      act: () => harvestCorpse(c),
    });
  }
  G.interact = best;
}

function updateInteractPrompt() {
  const el = $('interactPrompt');
  if (!el) return;
  const it = (G.state === 'playing' && !G.paused && !G.modal) ? G.interact : null;
  if (!it) { if (!el.hidden) el.hidden = true; return; }
  if (el.hidden) el.hidden = false;
  const t = $('promptTitle'), s = $('promptSub'), pr = $('promptProgress');
  if (t && t.textContent !== it.label) t.textContent = it.label;
  if (s && s.textContent !== it.sub) s.textContent = it.sub;
  if (pr) pr.style.width = it.hold > 0 ? `${clamp(G.holdT / it.hold, 0, 1) * 100}%` : '0%';
}

function pressInteract() {
  if (G.state !== 'playing' || G.paused || !run || G.modal) return;
  refreshInteraction();
  const it = G.interact;
  if (!it) return;
  if ((it.hold || 0) <= 0) {
    G.keys.e = false; G.touch.interact = false;
    G.holdT = 0;
    it.act();
  }
}

function updateInteractions(dt) {
  refreshInteraction();
  const it = G.interact;
  if (!it) { G.holdT = 0; G.holdKey = ''; return; }
  if (G.holdKey !== it.key) { G.holdKey = it.key; G.holdT = 0; }
  const held = !!(G.keys.e || G.touch.interact);
  if ((it.hold || 0) > 0 && held) {
    G.holdT += dt;
    if (G.holdT >= it.hold) {
      G.holdT = 0; G.keys.e = false; G.touch.interact = false;
      it.act();
    }
  } else if (!held) G.holdT = 0;
}

// ------------------------------------------------------------
// GAMEPLAY UPDATE
// ------------------------------------------------------------
function updatePlayer(dt) {
  const p = G.player;
  for (const k of Object.keys(G.cd)) if (G.cd[k] > 0) G.cd[k] = Math.max(0, G.cd[k] - dt);
  p.invuln = Math.max(0, p.invuln - dt);
  if (p.dodgeTimer > 0) {
    p.dodgeTimer = Math.max(0, p.dodgeTimer - dt);
    const sp = 780 * (p.mounted ? 1.08 : 1);
    p.x = clamp(p.x + p.dodgeDx * sp * dt, 30, WORLD.w - 30);
    p.y = clamp(p.y + p.dodgeDy * sp * dt, 30, WORLD.h - 30);
    p.moving = true; p.walkT += dt * 1.5;
  } else {
    const mv = moveVector();
    const speed = stats.moveSpeed * (p.mounted && run.pet?.kind === 'strider' ? (PETS.strider?.mountSpeed || 1.35) : 1) * (run.sanity < 18 ? 0.9 : 1);
    if (mv.mag > 0.02) {
      p.x = clamp(p.x + mv.x * speed * dt, 30, WORLD.w - 30);
      p.y = clamp(p.y + mv.y * speed * dt, 30, WORLD.h - 30);
      p.moving = true;
      p.walkT += dt * (p.mounted ? 1.35 : 1);
      run.lung = Math.min(100, run.lung + 6 * dt);
    } else {
      p.moving = false;
    }
  }
  // Aim: pointer when the mouse has moved in-game, otherwise facing follows movement.
  const mvAim = moveVector();
  if (G.mouse.active) {
    const pw = pointerWorld({ clientX: G.mouse.x, clientY: G.mouse.y });
    p.aim = Math.atan2(pw.y - p.y, pw.x - p.x);
  } else if (mvAim.mag > 0.15) {
    p.aim = Math.atan2(mvAim.y, mvAim.x);
  }
  if (G.mouse.down || G.touch.attack) tryStrike();

  // Regeneration
  const combat = G.combatTimer > 0;
  run.stamina = Math.min(stats.maxStamina, run.stamina + 27 * (1 + (stats.mods.staminaRegen || 0)) * (combat ? 0.55 : 1) * dt);
  run.mana = Math.min(stats.maxMana, run.mana + (3.6 + stats.attrs.spi * 0.12) * (combat ? 0.6 : 1) * dt);
  if (!combat) run.sanity = Math.min(stats.maxSanity, run.sanity + (0.65 + (stats.mods.sanityRegen || 0)) * dt);
}

function updateGame(dt) {
  const p = G.player;
  G.gameTime += dt;
  meta.worldTime = (meta.worldTime || 0) + dt;
  run.playTime = (run.playTime || 0) + dt;
  run.hp = clamp(run.hp, 0, stats.maxHp);
  run.mana = clamp(run.mana, 0, stats.maxMana);
  run.stamina = clamp(run.stamina, 0, stats.maxStamina);
  run.sanity = clamp(run.sanity, 0, stats.maxSanity);
  G.combatTimer = Math.max(0, G.combatTimer - dt);
  if (G.hurtT > 0) {
    G.hurtT = Math.max(0, G.hurtT - dt);
    const hf = $('hurtFlash'); if (hf) hf.style.opacity = G.hurtT > 0 ? String(Math.min(0.85, G.hurtT * 1.5)) : '0';
  }
  if (G.cam.shake > 0) G.cam.shake = Math.max(0, G.cam.shake - dt * 46);

  updatePlayer(dt);
  updateSwing(dt);
  if (!run || G.state !== 'playing') return;
  updatePet(dt);
  updateEnemies(dt);
  if (!run || G.state !== 'playing') { updateEffects(dt); return; }
  updateProjectiles(dt);
  if (!run || G.state !== 'playing') { updateEffects(dt); return; }
  updateWaves(dt);
  if (!run || G.state !== 'playing') { updateEffects(dt); return; }
  updateTelegraphs(dt);
  if (!run || G.state !== 'playing') { updateEffects(dt); return; }
  updateTimers(dt);
  if (!run || G.state !== 'playing') return;
  updateEffects(dt);
  updateEvents(dt);
  updateInteractions(dt);
  if (!run || G.state !== 'playing') return;

  // Streaming world
  ensureSpawnCells();

  // Camera follow
  const halfW = G.view.w / (2 * G.cam.zoom), halfH = G.view.h / (2 * G.cam.zoom);
  const tx = p.x + Math.cos(p.aim) * 24, ty = p.y + Math.sin(p.aim) * 24 - 8;
  const k = 1 - Math.exp(-7 * dt);
  G.cam.x += (tx - G.cam.x) * k;
  G.cam.y += (ty - G.cam.y) * k;
  if (halfW * 2 < WORLD.w) G.cam.x = clamp(G.cam.x, halfW, WORLD.w - halfW); else G.cam.x = WORLD.w / 2;
  if (halfH * 2 < WORLD.h) G.cam.y = clamp(G.cam.y, halfH, WORLD.h - halfH); else G.cam.y = WORLD.h / 2;

  // Area / biome transition
  const bi = biomeAt(p.x, p.y);
  if (!G.biomeId) G.biomeId = bi.id;
  else if (G.biomeId !== bi.id) {
    G.biomeId = bi.id;
    showAreaTitle(bi);
    if (!G.discoveredThisRun.has('biome_' + bi.id)) {
      G.discoveredThisRun.add('biome_' + bi.id);
      feed(`<b>${escapeHTML(bi.name)}</b> — ${escapeHTML(bi.sub)}`, 'quiet');
    }
  }
  if (G.areaTimer > 0) {
    G.areaTimer -= dt;
    if (G.areaTimer <= 0) {
      const el = $('areaTitle');
      if (el) { el.classList.remove('show'); el.hidden = true; }
    }
  }

  // Wrinkle discovery & fog of the walk
  G._discT = (G._discT || 0) - dt;
  if (G._discT <= 0) { G._discT = 0.6; discoverNearby(); }
  const gx = Math.floor(p.x / 160), gy = Math.floor(p.y / 160);
  const cellKey = `${gx},${gy}`;
  if (!run.visited[cellKey]) { run.visited[cellKey] = 1; meta._dirty = true; }

  // Hints
  if (G.hintTimer > 0) {
    G.hintTimer -= dt;
    if (G.hintTimer <= 0) dismissHints();
  }

  // HUD (throttled cache inside updateHUD handles changes)
  updateHUD(false, dt);
  updateInteractPrompt();

  // Autosave
  G.saveT += dt;
  if (G.saveT >= 8) { G.saveT = 0; persist(true); }
  meta._dirty = false;
  G.statTick = 0;
  void G.levelFlash; void G.flashMsg;
}

function dismissHints() {
  const el = $('controlsHint');
  if (el) el.hidden = true;
  meta.hintSeen = true;
  saveMeta(meta);
}

// ------------------------------------------------------------
// INPUT
// ------------------------------------------------------------
function isTypingTarget(t) {
  if (!t) return false;
  const tag = t.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || t.isContentEditable;
}

function updateMouse(e) {
  G.mouse.x = e.clientX; G.mouse.y = e.clientY;
  if (screenName === 'game' && G.state === 'playing') G.mouse.active = true;
}

function setupInput() {
  const cv = $('gameCanvas');
  if (cv) {
    cv.addEventListener('mousedown', (e) => {
      if (screenName !== 'game' || G.state !== 'playing' || G.paused || !run) return;
      updateMouse(e);
      if (e.button === 0) { G.mouse.down = true; tryStrike(); }
      else if (e.button === 2) { tryBreathArt(); }
      e.preventDefault();
    });
    cv.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  window.addEventListener('mousemove', (e) => {
    if (e.pointerType === 'touch') return;
    updateMouse(e);
  });
  window.addEventListener('mouseup', (e) => {
    if (e.button === 0) G.mouse.down = false;
  });
  window.addEventListener('blur', () => {
    G.keys = {}; G.mouse.down = false; G.touch.attack = false; G.touch.interact = false;
    G.touch.mx = 0; G.touch.my = 0;
    const knob = $('joyKnob'); if (knob) knob.style.transform = 'translate(0,0)';
  });

  window.addEventListener('keydown', (e) => {
    const t = e.target;
    if (isTypingTarget(t)) return;
    const k = e.key.toLowerCase();
    if (k === 'escape') {
      if (G.modal) { e.preventDefault(); closeModal(); }
      else if (screenName === 'game' && G.state === 'playing' && !G.paused) { e.preventDefault(); openPause(); }
      else if (screenName === 'create') { e.preventDefault(); showScreen('title'); }
      return;
    }
    if (screenName === 'create' && !G.modal) {
      if (k === 'enter' && !e.repeat) { e.preventDefault(); forgeChangeStep(1); }
      return;
    }
    if (screenName !== 'game' || G.state !== 'playing') return;
    if (G.modal) return;
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ', 'tab'].includes(k)) e.preventDefault();
    if (e.repeat) return;
    G.keys[k] = true;
    if (k === ' ' || k === 'spacebar') tryDodge();
    else if (k === 'q') trySecret();
    else if (k === 'f') tryMagic();
    else if (k === 'r') useFlask();
    else if (k === 'g') tryBeastAbility();
    else if (k === 'h') toggleMount();
    else if (k === 'e') pressInteract();
    else if (k === 'm') { sound.sfx('open'); openMap(); }
    else if (k === 'tab') { sound.sfx('open'); openVesselSheet(); }
  });
  window.addEventListener('keyup', (e) => {
    G.keys[e.key.toLowerCase()] = false;
  });

  // Touch joystick
  const zone = $('joyZone'), knob = $('joyKnob');
  if (zone) {
    let joyPid = null;
    const moveJoy = (e) => {
      const r = zone.getBoundingClientRect();
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      let dx = e.clientX - cx, dy = e.clientY - cy;
      const max = r.width * 0.34, m = Math.hypot(dx, dy);
      if (m > max) { dx *= max / m; dy *= max / m; }
      if (knob) knob.style.transform = `translate(${dx}px, ${dy}px)`;
      G.touch.mx = clamp(dx / max, -1, 1); G.touch.my = clamp(dy / max, -1, 1);
    };
    const endJoy = (e) => {
      if (joyPid !== e.pointerId) return;
      joyPid = null; G.touch.mx = 0; G.touch.my = 0;
      if (knob) knob.style.transform = 'translate(0,0)';
    };
    zone.addEventListener('pointerdown', (e) => {
      if (screenName !== 'game' || G.state !== 'playing' || G.paused) return;
      joyPid = e.pointerId;
      try { zone.setPointerCapture(e.pointerId); } catch { /* ignore */ }
      moveJoy(e); e.preventDefault();
    });
    zone.addEventListener('pointermove', (e) => { if (joyPid === e.pointerId) moveJoy(e); });
    zone.addEventListener('pointerup', endJoy);
    zone.addEventListener('pointercancel', endJoy);
  }

  // Touch action buttons (pointerdown so holding works)
  const bindHoldTouch = (sel, down, up) => {
    const el = document.querySelector(sel);
    if (!el) return;
    el.addEventListener('pointerdown', (e) => {
      if (screenName !== 'game' || G.state !== 'playing' || G.paused) return;
      e.preventDefault();
      down();
    });
    const end = () => { if (up) up(); };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
    el.addEventListener('pointerleave', end);
  };
  bindHoldTouch('[data-action="touch-attack"]', () => { G.touch.attack = true; tryStrike(); }, () => { G.touch.attack = false; });
  bindHoldTouch('[data-action="touch-interact"]', () => { G.touch.interact = true; pressInteract(); }, () => { G.touch.interact = false; });
  bindHoldTouch('[data-action="touch-dodge"]', () => tryDodge());
  bindHoldTouch('[data-action="touch-breath"]', () => tryBreathArt());
  bindHoldTouch('[data-action="touch-secret"]', () => trySecret());
  bindHoldTouch('[data-action="touch-magic"]', () => tryMagic());
  bindHoldTouch('[data-action="touch-flask"]', () => useFlask());
}

// ------------------------------------------------------------
// EVENT DELEGATION
// ------------------------------------------------------------
function handleAction(action, el, e) {
  switch (action) {
    // Title & global
    case 'play': {
      sound.init();
      sound.sfx('open');
      showScreen('create');
      break;
    }
    case 'continue': {
      if (savedRun) { sound.init(); sound.sfx('open'); continueSavedRun(); }
      break;
    }
    case 'back-title': sound.sfx('ui'); showScreen('title'); break;
    case 'open-bible': sound.init(); sound.sfx('open'); openBible(); break;
    case 'open-controls': sound.init(); sound.sfx('open'); openControls(); break;
    case 'toggle-sound': toggleSound(); break;
    case 'close-modal': sound.sfx('ui'); closeModal(); break;
    case 'bible-tab': {
      const idx = Number(el.dataset.idx);
      document.querySelectorAll('.bible-tab').forEach((b, i) => b.classList.toggle('active', i === idx));
      document.querySelectorAll('.bible-pane').forEach((p, i) => p.classList.toggle('active', i === idx));
      sound.sfx('ui');
      break;
    }
    // Creation
    case 'random-name': forge.name = randomVesselName(); updateForgeUI(); sound.sfx('ui'); break;
    // Pause menu
    case 'open-pause': sound.sfx('open'); openPause(); break;
    case 'resume': closeModal(); break;
    case 'save-title': closeModalSilent(); sound.sfx('ui'); returnToTitle(true); break;
    case 'abandon-run': openAbandonConfirm(); break;
    case 'confirm-abandon': {
      closeModalSilent();
      sound.sfx('ui');
      if (G.state === 'playing' && run) killPlayer('You abandoned the cycle.', null);
      break;
    }
    case 'open-vessel': openVesselSheet(); break;
    case 'open-map': sound.sfx('open'); openMap(); break;
    case 'death-title': sound.sfx('ui'); showScreen('title'); break;
    case 'begin-anew': sound.sfx('open'); showScreen('create'); break;
    // Smith
    case 'smith-tab': sound.sfx('ui'); openSmith(el.dataset.smith || G.smithTab?.smithId || 'hagane', el.dataset.tab || 'weapons'); break;
    case 'craft-recipe': craftRecipe(el.dataset.id, el.dataset.smith || G.smithTab?.smithId || 'hagane'); break;
    case 'hone-item': honeItem(el.dataset.kind || 'weapon'); break;
    // Vessel
    case 'equip-weapon': equipWeapon(el.dataset.uid); break;
    case 'equip-armor': equipArmor(el.dataset.uid); break;
    // Choice modals
    case 'read-grimoire': acceptGrimoire(el.dataset.id); break;
    case 'claim-camp': acceptClaimCamp(el.dataset.id); break;
    // HUD
    case 'dismiss-hint': dismissHints(); sound.sfx('ui'); break;
    case 'hotbar': {
      const s = el.dataset.slot;
      if (s === 'strike') tryStrike();
      else if (s === 'breath') tryBreathArt();
      else if (s === 'secret') trySecret();
      else if (s === 'magic') tryMagic();
      else if (s === 'flask') useFlask();
      else if (s === 'dodge') tryDodge();
      else if (s === 'beast') tryBeastAbility();
      else if (s === 'mount') toggleMount();
      break;
    }
    default: break;
  }
}

function openAbandonConfirm() {
  openModal(`${modalHeader('ABANDON THE VESSEL', 'Surrender to the Cycle', '絶命')}
    <div class="choice-modal-body">
      <p class="quote">This vessel will not wake again. Its corpse will stay where it falls, and your blade will pass to whatever finds it.</p>
      <p>Abandoning counts as a true death: the run is erased, your remains are left in the world, and the cycle advances.</p>
    </div>
    <div class="modal-choice-actions">
      <button class="btn btn-ghost" data-action="close-modal">Keep fighting</button>
      <button class="btn btn-primary" data-action="confirm-abandon" style="border-color:#a43a2e;color:#ffb2a0">Abandon this vessel</button>
    </div>`, 'choice', 'modal-choice');
}

function setupDelegation() {
  document.addEventListener('click', (e) => {
    const backdrop = e.target.closest?.('.modal-backdrop');
    if (backdrop && e.target === backdrop) { closeModal(); return; }

    const pick = e.target.closest?.('[data-pick]');
    if (pick && screenName === 'create') {
      const group = pick.dataset.pick, id = pick.dataset.id;
      if (group === 'lineage') forge.lineageId = id;
      else if (group === 'graft') forge.graftId = id;
      else if (group === 'mutation') forge.mutationId = id;
      else if (group === 'calling') forge.callingId = id;
      else if (group === 'breath') forge.breathId = id;
      else if (group === 'cadence') forge.custom.cadence = id;
      else if (group === 'element') forge.custom.element = id;
      else if (group === 'form') forge.custom.form = id;
      sound.sfx('ui');
      const body = $('createStepBody');
      const top = body ? body.scrollTop : 0;
      renderForgeStep();
      if (body) body.scrollTop = top;
      return;
    }

    const stepTab = e.target.closest?.('.step-tab');
    if (stepTab && screenName === 'create') {
      forge.step = clamp(Number(stepTab.dataset.step) || 0, 0, 2);
      sound.sfx('ui');
      renderForgeStep();
      return;
    }

    const el = e.target.closest?.('[data-action]');
    if (!el) return;
    const action = el.dataset.action;
    if (action?.startsWith('touch-')) return; // handled by pointer events
    handleAction(action, el, e);
  });

  const prev = $('btnPrevStep'), next = $('btnNextStep'), prevM = $('btnPrevStepM'), nextM = $('btnNextStepM');
  if (prev) prev.addEventListener('click', () => { sound.sfx('ui'); forgeChangeStep(-1); });
  if (prevM) prevM.addEventListener('click', () => { sound.sfx('ui'); forgeChangeStep(-1); });
  if (next) next.addEventListener('click', () => { sound.sfx('ui'); forgeChangeStep(1); });
  if (nextM) nextM.addEventListener('click', () => { sound.sfx('ui'); forgeChangeStep(1); });

  const nameInput = $('charName');
  if (nameInput) {
    nameInput.addEventListener('input', () => {
      forge.name = nameInput.value.slice(0, 22);
      updateForgeUI();
    });
  }
}

// ------------------------------------------------------------
// MAIN LOOP & BOOT
// ------------------------------------------------------------
let _lastFrameTs = 0;
function frame(ts) {
  requestAnimationFrame(frame);
  if (!_lastFrameTs) _lastFrameTs = ts;
  let dt = (ts - _lastFrameTs) / 1000;
  _lastFrameTs = ts;
  if (!Number.isFinite(dt) || dt <= 0) dt = 0.016;
  dt = Math.min(dt, 0.05);
  animT += dt;

  if (screenName === 'title') {
    drawTitleScene($('titleCanvas'), animT, meta);
    return;
  }
  if (screenName === 'create') {
    drawVesselPreview($('previewCanvas'), animT, forgeBuild(forge));
    return;
  }
  if (screenName === 'game') {
    if (!G.paused && G.state === 'playing' && run) updateGame(dt);
    if (G.state === 'playing' || G.state === 'dying') renderGame(animT);
    updateInteractPrompt();
  }
}

function applyTouchMode() {
  const coarse = (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) || ('ontouchstart' in window && navigator.maxTouchPoints > 0);
  G.touch.enabled = coarse;
  document.body.classList.toggle('touch-on', coarse);
  const tc = $('touchControls');
  if (tc) tc.hidden = !coarse;
}

function boot() {
  sound.enabled = meta.sound !== false;
  setSoundUI();
  updateTitleMeta();

  window.addEventListener('resize', () => {
    resizeGame();
    if (G.modal?.type === 'map') drawMapCanvas();
  });
  window.addEventListener('orientationchange', () => {
    setTimeout(() => { resizeGame(); if (G.modal?.type === 'map') drawMapCanvas(); }, 120);
  });
  window.addEventListener('beforeunload', () => {
    if (run && G.state === 'playing') persist(true);
    else saveMeta(meta);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (run && G.state === 'playing') persist(true);
      else saveMeta(meta);
    }
  });

  setupInput();
  setupDelegation();
  applyTouchMode();
  if (window.matchMedia) {
    const mq = window.matchMedia('(pointer: coarse)');
    if (mq.addEventListener) mq.addEventListener('change', applyTouchMode);
  }
  showScreen('title');
  requestAnimationFrame(frame);
}

boot();
