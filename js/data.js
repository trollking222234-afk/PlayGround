// ============================================================
// KUROGANE NO IKAI — static world data & balance tables
// ============================================================

export const WORLD = { w: 6400, h: 4800, tile: 800, seed: 0x4b55524f };
export const DAY_LEN = 480; // real seconds per in-game day
export const START_HOUR = 15.4;

export const PART_INFO = {
  core:   { name: 'Monster Core',  plural: 'Monster Cores',  color: '#ff8264', desc: 'Crystallised hearts. Fuel for steel, curses and Secret Arts.' },
  bone:   { name: 'Bone',          plural: 'Bones',          color: '#e5dcc6', desc: 'Dense and stubborn. The spine of armour and heavy weapons.' },
  chitin: { name: 'Chitin',        plural: 'Chitin',         color: '#c8a66a', desc: 'Hard shell plates, prized by armourers and beast-handlers.' },
  blood:  { name: 'Cursed Blood',  plural: 'Cursed Blood',   color: '#c53a36', desc: 'Still warm. It carries the memory of whatever it belonged to.' },
  eye:    { name: 'Monster Eye',   plural: 'Monster Eyes',   color: '#9fb7ff', desc: 'It watches you even in the jar. Alchemy and divination.' },
  tendon: { name: 'Tendon',        plural: 'Tendons',        color: '#d2b7a2', desc: 'Sinew for bowstrings, bindings and the joints of living armour.' },
  ore:    { name: 'Black-Iron Ore',plural: 'Black-Iron Ore', color: '#a9b3bd', desc: 'The world\'s namesake metal, pried from veins that bleed heat.' },
};
export const PART_ORDER = ['core', 'bone', 'chitin', 'blood', 'eye', 'tendon', 'ore'];
export const RELIC_INFO = {
  abbess_tear:      { name: "Abbess's Tear",   color: '#ffb3c2', desc: 'A warm petal that has never stopped weeping. It hums when held to steel.' },
  leviathan_skull:  { name: "Leviathan's Skull",color: '#b5d96a', desc: 'Large enough to become a fortress gate. Still warm. Still hungry.' },
  colossus_heart:   { name: 'Colossus Heart',  color: '#ff9a4d', desc: 'A furnace-core torn from the chest of the Kurogane Colossus. It beats once a minute.' },
};

// ============================================================
// BIOMES
// ============================================================
export const BIOMES = [
  {
    id: 'steppe', name: 'Ashen Steppe', jp: '灰燼ヶ原', cx: 1400, cy: 2800, radius: 1900,
    dark: '#17130f', mid: '#2a2119', light: '#453322', accent: '#b24a2d',
    map: '#4a382a', ambient: 'rgba(54,25,16,0.18)', weather: 'ember',
    sub: 'The wind tastes of iron.', desc: 'A field of ash, old battle flags and red spider lilies. The cycle always begins here.',
  },
  {
    id: 'crystal', name: 'Crystal Vale', jp: '水晶の谷', cx: 1050, cy: 1050, radius: 1550,
    dark: '#0b161f', mid: '#122c39', light: '#234c5b', accent: '#63e4dd',
    map: '#27505c', ambient: 'rgba(18,58,74,0.16)', weather: 'mote',
    sub: 'Every shard remembers a sky.', desc: 'Glowing crystal terraces where ethereal stags graze beneath hanging light.',
  },
  {
    id: 'sakura', name: 'Weeping Sakura', jp: '哭桜の廃都', cx: 5000, cy: 1150, radius: 1750,
    dark: '#1b1015', mid: '#321b24', light: '#522b37', accent: '#f3a6b8',
    map: '#613641', ambient: 'rgba(72,25,40,0.15)', weather: 'petal',
    sub: 'Even the trees are in mourning.', desc: 'Petals fall upward here. Ruined shrines and a weeping abbess keep the old capital.',
  },
  {
    id: 'mire', name: 'Rotflesh Mire', jp: '腐肉の沼', cx: 5250, cy: 3750, radius: 1780,
    dark: '#0e150f', mid: '#1b2a18', light: '#303d20', accent: '#a8c94a',
    map: '#3d4b28', ambient: 'rgba(28,42,18,0.18)', weather: 'spore',
    sub: 'The mud is breathing.', desc: 'A warm swamp of drowned shrines, living reeds and things that were once pilgrims.',
  },
  {
    id: 'void', name: 'Silent Void-Desert', jp: '無音の虚漠', cx: 2950, cy: 4300, radius: 1400,
    dark: '#0a0a12', mid: '#141326', light: '#262245', accent: '#9a86ff',
    map: '#28254a', ambient: 'rgba(20,16,50,0.2)', weather: 'star',
    sub: 'Here, even your footsteps are borrowed.', desc: 'Black dunes beneath a sky with too many stars. Sound dies three paces from your mouth.',
  },
  {
    id: 'caldera', name: 'Obsidian Caldera', jp: '黒曜火口', cx: 3500, cy: 2300, radius: 1480,
    dark: '#110c0c', mid: '#221313', light: '#3c1c15', accent: '#ff6a2b',
    map: '#48221a', ambient: 'rgba(62,20,8,0.2)', weather: 'ash',
    sub: 'The mountain forges without cease.', desc: 'Lava-lit crags and the burned bones of a citadel. A colossus of black iron kneels at its heart.',
  },
];

// ============================================================
// LINEAGES
// ============================================================
export const LINEAGES = [
  {
    id: 'oni', name: 'Oni-Blooded', short: 'Oni', jp: '鬼人', glyph: '鬼', epithet: 'The Horned', color: '#e5573f', accent: '#ffb266',
    desc: 'Descendants of mountain ogres. Too stubborn to kneel, too proud to die quietly.',
    attrs: { mig: 3, agi: 0, spi: 0, res: 2 }, mods: { hp: 14, dmgPct: 0.04 },
    boon: 'Horned Vitality — +14 Life · +4% damage.', burden: 'Cursed Blood — flasks restore 15% less.',
    visual: { horns: 'oni', skin: '#d58a6a', hair: '#1d1210', glow: '#ff8c5a', aura: '#e5573f' },
  },
  {
    id: 'dragon', name: 'Dragonkin', short: 'Dragon', jp: '龍裔', glyph: '龍', epithet: 'The Ember-Scaled', color: '#f08a3c', accent: '#ffd27a',
    desc: 'The last whelps of a sky that burned itself out. Their scales drink flame.',
    attrs: { mig: 2, agi: 0, spi: 0, res: 2 }, mods: { hp: 8, armorPct: 0.06, movePct: -0.04 },
    boon: 'Ember Scales — +8 Life · 6% damage reduction.', burden: 'Heavy Bones — −4% movement speed.',
    visual: { horns: 'dragon', skin: '#b86a44', hair: '#2a1410', glow: '#ffb347', aura: '#f08a3c' },
  },
  {
    id: 'abyss', name: 'Abyssal Half-Fiend', short: 'Abyssal', jp: '深淵混血', glyph: '淵', epithet: 'The Half-Drowned', color: '#8a6cf0', accent: '#ff7d9c',
    desc: 'One parent was mortal. The other was a hunger from beneath the world.',
    attrs: { mig: 2, agi: 1, spi: 2, res: 0 }, mods: { hp: -6, lifesteal: 0.05, flaskPct: -0.15 },
    boon: 'Maw Pact — 5% of damage dealt returns as Life.', burden: 'Salt Hunger — flasks heal 15% less.',
    visual: { horns: 'abyss', skin: '#8b78b8', hair: '#1b1428', glow: '#ff5c8c', aura: '#8a6cf0' },
  },
  {
    id: 'construct', name: 'Celestial Construct', short: 'Construct', jp: '天巧人形', glyph: '機', epithet: 'The Porcelain Saint', color: '#e6d9c4', accent: '#ffe7a8',
    desc: 'A relic-automaton that woke with a soul. Porcelain skin, clockwork ribs, borrowed grace.',
    attrs: { mig: 0, agi: 0, spi: 2, res: 2 }, mods: { hp: 4, mana: 24, armorPct: 0.04, flaskPct: -0.1 },
    boon: 'Porcelain Frame — +24 Mana · 4% damage reduction.', burden: 'Hollow Chest — flasks heal 10% less.',
    visual: { horns: 'halo', skin: '#e8e0d2', hair: '#d8c8a8', glow: '#ffe9a8', aura: '#d8c79c' },
  },
  {
    id: 'plague', name: 'Plague-Touched', short: 'Plagueborn', jp: '疫病変異体', glyph: '疫', epithet: 'The Blooming Rot', color: '#9fbf4a', accent: '#e6e36b',
    desc: 'The Rotflesh Mire did not kill them. It adopted them, and grew flowers where veins should be.',
    attrs: { mig: 0, agi: 2, spi: 0, res: 2 }, mods: { hp: 6, statusOnHit: 'poison', sanityRegen: -0.2 },
    boon: 'Living Rot — strikes infect for 6 damage over 3s.', burden: 'Fevered Mind — Sanity regenerates 20% slower.',
    visual: { horns: 'plague', skin: '#a9b086', hair: '#2a3018', glow: '#c9e35a', aura: '#9fbf4a' },
  },
  {
    id: 'void', name: 'Void-Touched', short: 'Voidborn', jp: '虚無の器', glyph: '虚', epithet: 'The Empty Vessel', color: '#a48cff', accent: '#8fe7ff',
    desc: 'Something from the Silent Desert looked at them for too long. Now they are a little less here than others.',
    attrs: { mig: 0, agi: 2, spi: 3, res: 0 }, mods: { hp: -8, mana: 10, secretPct: 0.2 },
    boon: 'Empty Vessel — Secret Arts deal +20% damage.', burden: 'Unmoored — maximum Life reduced by 8.',
    visual: { horns: 'void', skin: '#9089b9', hair: '#18142e', glow: '#a48cff', aura: '#7f6ce0' },
  },
];

export const GRAFTS = [
  { id: 'drowned_star', name: 'of the Drowned Star', adj: 'Drowned-Star', glyph: '星', color: '#6fd7e6', attrs: { spi: 2, agi: 1, mig: 0, res: 0 }, mods: { hp: -6, mana: 12 }, boon: '+2 Spirit · +1 Agility · +12 Mana', burden: '−6 Life' },
  { id: 'hollow_crown', name: 'of the Hollow Crown', adj: 'Hollow-Crowned', glyph: '冠', color: '#e6c36a', attrs: { res: 2, spi: 1, mig: 0, agi: 0 }, mods: { hp: 6 }, boon: '+2 Resolve · +1 Spirit · +6 Life', burden: '−3% damage' },
  { id: 'red_eclipse', name: 'of the Red Eclipse', adj: 'Eclipse-Born', glyph: '蝕', color: '#ff6a4a', attrs: { mig: 3, res: 0, agi: 0, spi: 0 }, mods: { dmgPct: 0.05, mana: -8 }, boon: '+3 Might · +5% damage', burden: '−8 Mana' },
  { id: 'pale_root', name: 'of the Pale Root', adj: 'Pale-Rooted', glyph: '根', color: '#c7d39a', attrs: { agi: 2, res: 1, mig: 0, spi: 0 }, mods: { stamina: 12, movePct: 0.03 }, boon: '+2 Agility · +1 Resolve · +12 Stamina', burden: '−4% damage' },
  { id: 'iron_saint', name: 'of the Iron Saint', adj: 'Iron-Sainted', glyph: '鉄', color: '#b8c2cc', attrs: { res: 3, mig: 0, agi: 0, spi: 0 }, mods: { armorPct: 0.05, movePct: -0.04 }, boon: '+3 Resolve · 5% damage reduction', burden: '−4% movement speed' },
  { id: 'nine_tails', name: 'of the Nine-Tailed Ash', adj: 'Nine-Tailed', glyph: '尾', color: '#f0a6bd', attrs: { agi: 3, spi: 0, mig: 0, res: 0 }, mods: { crit: 0.06, hp: -4 }, boon: '+3 Agility · +6% critical chance', burden: '−4 Life' },
];

export const MUTATIONS = [
  { id: 'carapace', name: 'Gilded Carapace', glyph: '甲', color: '#d9b25c', attrs: { res: 1, mig: 0, agi: 0, spi: 0 }, mods: { hp: 8, armorPct: 0.06, movePct: -0.03 }, boon: '+1 Resolve · +8 Life · 6% damage reduction', burden: '−3% movement speed' },
  { id: 'thorns', name: 'Thorned Spine', glyph: '棘', color: '#b7c65a', attrs: { res: 1, mig: 0, agi: 0, spi: 0 }, mods: { thorns: 5, hp: 4 }, boon: '+1 Resolve · attackers take 5 damage', burden: '−6 Mana' },
  { id: 'glassbones', name: 'Glass Bones', glyph: '玻', color: '#bfe9ee', attrs: { mig: 1, agi: 1, spi: 0, res: 0 }, mods: { dmgPct: 0.09, hp: -10 }, boon: '+1 Might · +1 Agility · +9% damage', burden: '−10 Life' },
  { id: 'secondheart', name: 'Second Heart', glyph: '心', color: '#e05c50', attrs: { res: 1, mig: 0, agi: 0, spi: 0 }, mods: { hp: 6, flaskPct: 0.25 }, boon: '+1 Resolve · flasks heal 25% more', burden: '−10 Stamina' },
  { id: 'luminous', name: 'Luminous Eyes', glyph: '瞳', color: '#ffd77a', attrs: { spi: 1, agi: 1, mig: 0, res: 0 }, mods: { mana: 14, crit: 0.06 }, boon: '+1 Spirit · +1 Agility · +6% critical chance', burden: '−8 Life' },
  { id: 'ravenlungs', name: 'Raven Lungs', glyph: '羽', color: '#9d8fe0', attrs: { agi: 1, res: 1, mig: 0, spi: 0 }, mods: { stamina: 16, dodgeCost: 0.85 }, boon: '+1 Agility · +1 Resolve · +16 Stamina', burden: '−5% damage' },
];

// ============================================================
// CALLINGS
// ============================================================
export const CALLINGS = [
  {
    id: 'ronin', name: 'Ironbound Ronin', short: 'Ronin', jp: '鉄侍', glyph: '侍', role: 'Duelist', color: '#d0b489', cloak: '#3d342c', accent: '#ffd9a0',
    desc: 'A masterless blade who swore an oath to the road itself. Even, patient, lethal at every range.',
    lore: 'The Ironbound do not serve lords. They serve the weight of the sword and the silence after a cut.',
    attrs: { mig: 5, agi: 4, spi: 2, res: 4 }, mods: { hp: 12, stamina: 10 },
    weapon: { name: 'Chipped Iron Katana', type: 'katana', dmg: 17, interval: 0.44, range: 98, arc: 1.95, color: '#d8c3a0', passive: 'none' },
    secret: { name: 'Crimson Reversal', jp: '紅返', glyph: '紅', kind: 'nova', dmg: 54, cd: 9, cost: { hpPct: 0.14, sanity: 22 }, color: '#ff513b', desc: 'A forbidden counter-flash. Tear every soul within a blade\'s reach. Costs 14% of your Life and 22 Sanity.' },
    magic: { name: 'Cinder Scripture', jp: '熾典', glyph: '火', kind: 'bolt', dmg: 22, cd: 0.85, cost: { mana: 14 }, color: '#ff9b4a', count: 1, desc: 'Hurl a homing cinder that ignites its target.' },
  },
  {
    id: 'weaver', name: 'Leyline Weaver', short: 'Weaver', jp: '結界術師', glyph: '術', role: 'Sorcerer', color: '#7bd8f0', cloak: '#1f3442', accent: '#bfefff',
    desc: 'Reads the blue veins beneath the world. Frail in the body, ruinous at a distance.',
    lore: 'Leylines are not rivers. They are scars left by whatever dreamed the world, and they still itch.',
    attrs: { mig: 2, agi: 3, spi: 7, res: 2 }, mods: { mana: 34, hp: -4 },
    weapon: { name: 'Leyline Focus', type: 'staff', dmg: 12, interval: 0.50, range: 110, arc: 1.15, color: '#86dff5', passive: 'manahit' },
    secret: { name: 'Third Eye Opening', jp: '開眼', glyph: '眼', kind: 'nova', dmg: 44, cd: 11, cost: { hpPct: 0.08, sanity: 18 }, color: '#74d8ff', status: 'slow', manaRestore: 32, desc: 'Tear open the brow. A leyline pulse staggers nearby foes, slows them, and restores 32 Mana. Costs 8% Life and 18 Sanity.' },
    magic: { name: 'Leyline Lance', jp: '霊槍', glyph: '槍', kind: 'pierce', dmg: 30, cd: 0.68, cost: { mana: 18 }, color: '#70d9ff', count: 1, desc: 'A piercing spear of raw ley-energy. Passes through every enemy in a line.' },
  },
  {
    id: 'fist', name: 'Hollow Fist', short: 'Fist', jp: '空拳', glyph: '拳', role: 'Martial Artist', color: '#f0c26b', cloak: '#3e2b1d', accent: '#ffe2a6',
    desc: 'No blade, no grimoire, no god. Only the body, honed until it rings like a struck bell.',
    lore: 'The Hollow School teaches that every weapon can be taken from you. Knuckles cannot.',
    attrs: { mig: 5, agi: 6, spi: 2, res: 3 }, mods: { stamina: 18 },
    weapon: { name: 'Cracked Knuckles', type: 'fists', dmg: 9, interval: 0.25, range: 74, arc: 1.5, color: '#ffd48c', passive: 'none' },
    secret: { name: 'Marrow Ruin', jp: '骨砕', glyph: '砕', kind: 'line', dmg: 62, cd: 8, cost: { hpPct: 0.10, sanity: 20, stamina: 20 }, color: '#ffc36a', status: 'stun', desc: 'Drive a palm through the air and shatter the ground in a line ahead. Stuns. Costs 10% Life, 20 Sanity and 20 Stamina.' },
    magic: { name: 'Wind Scripture', jp: '風典', glyph: '風', kind: 'fan', dmg: 17, cd: 0.88, cost: { mana: 12 }, color: '#bfe6ff', count: 3, desc: 'Three blades of compressed wind fan out before you.' },
  },
  {
    id: 'chain', name: 'Chain Inquisitor', short: 'Inquisitor', jp: '鎖問', glyph: '鎖', role: 'Executioner', color: '#e8c27a', cloak: '#332a2f', accent: '#ffe8b0',
    desc: 'A jailer of heretics whose chain has outlived every court that forged it.',
    lore: 'The Penitent Chain measures distance in sins. It has never needed to measure twice.',
    attrs: { mig: 4, agi: 3, spi: 4, res: 5 }, mods: { hp: 8, mana: 8 },
    weapon: { name: 'Penitent Chain', type: 'chain', dmg: 20, interval: 0.58, range: 140, arc: 0.78, color: '#e2c690', passive: 'none' },
    secret: { name: 'Penance of Nails', jp: '鎖罰', glyph: '罰', kind: 'chain', dmg: 32, cd: 9, cost: { hpPct: 0.1, sanity: 24 }, color: '#ff7b6b', hits: 2, desc: 'Spectral chains lash up to five foes twice. Costs 10% Life and 24 Sanity.' },
    magic: { name: 'Iron Litany', jp: '鉄誦', glyph: '誦', kind: 'fan', dmg: 16, cd: 0.8, cost: { mana: 14 }, color: '#e8c27a', count: 3, desc: 'Three consecrated iron nails fly in a narrow fan.' },
  },
  {
    id: 'warden', name: 'Gravewarden', short: 'Warden', jp: '墓守', glyph: '墓', role: 'Reaper', color: '#b7a6ff', cloak: '#25223a', accent: '#ded3ff',
    desc: 'One who buried the world\'s dead and kept a little of each for company. Slow, wide, inexorable.',
    lore: 'A Gravewarden\'s scythe is forged from the ribs of the first thing that ever refused to stay buried.',
    attrs: { mig: 6, agi: 2, spi: 3, res: 6 }, mods: { hp: 18, armorPct: 0.03 },
    weapon: { name: 'Grave-Scythe', type: 'scythe', dmg: 24, interval: 0.72, range: 128, arc: 2.7, color: '#c7bbff', passive: 'none' },
    secret: { name: "Reaper's Debt", jp: '死神の債', glyph: '債', kind: 'nova', dmg: 50, cd: 10, cost: { hpPct: 0.12, sanity: 22 }, color: '#b59cff', leech: 0.35, desc: 'Reap all nearby lives and collect their debt. Heals for 35% of damage dealt. Costs 12% Life and 22 Sanity.' },
    magic: { name: 'Grave Lantern', jp: '墓灯', glyph: '灯', kind: 'homing', dmg: 28, cd: 1.05, cost: { mana: 16 }, color: '#9bd8b0', count: 1, desc: 'A slow lantern-flame that hunts the living and bursts on contact.' },
  },
  {
    id: 'shinobi', name: 'Shinobi', short: 'Shinobi', jp: '影忍', glyph: '影', role: 'Assassin', color: '#ff7f9e', cloak: '#241d2c', accent: '#ffc1d1',
    desc: 'A shadow that learned to hold two knives. Hits first, hits often, apologises never.',
    lore: 'The Silent Step do not vanish. They simply make certain that you were never looking.',
    attrs: { mig: 3, agi: 7, spi: 2, res: 3 }, mods: { stamina: 16, crit: 0.05 },
    weapon: { name: 'Twin Hollow Fangs', type: 'daggers', dmg: 8.5, interval: 0.22, range: 82, arc: 1.6, color: '#ffd0dc', passive: 'none' },
    secret: { name: 'Thousand Cuts', jp: '千斬', glyph: '斬', kind: 'nova', dmg: 13, cd: 8, cost: { hpPct: 0.08, sanity: 20, stamina: 18 }, color: '#ff5d7a', hits: 4, dashRange: 115, desc: 'Phase through the air and deliver four cuts in a blink. Costs 8% Life, 20 Sanity and 18 Stamina.' },
    magic: { name: 'Hollow Dart', jp: '虚針', glyph: '針', kind: 'fan', dmg: 15, cd: 0.55, cost: { mana: 11 }, color: '#ff9dc0', count: 2, desc: 'Two soundless needles of intent.' },
  },
];

// ============================================================
// BREATHING STYLES
// ============================================================
export const BREATHS = [
  {
    id: 'crimson', name: 'Crimson Fang', jp: '紅牙', glyph: '紅', style: 'Crimson Fang Kenjutsu', cadence: 'Relentless', element: 'Blood',
    color: '#ff513b', accent: '#ffb199', desc: 'Forward pressure and tearing arcs. The first cut is an invitation; the second is the answer.',
    passive: 'Momentum — +6% damage. Strikes build extra Lung Rhythm.',
    mods: { dmgPct: 0.06 },
    art: { name: 'Riven Arc', jp: '裂弧', kind: 'wave', dmg: 34, cost: 30, cd: 2.15, range: 240, color: '#ff513b', desc: 'A crescent of blood-light tears forward, cutting everything in its path.' },
  },
  {
    id: 'silent', name: 'Silent Flow', jp: '静流', glyph: '静', style: 'Silent Flow Kenjutsu', cadence: 'Fluid', element: 'Mist',
    color: '#7bd9e8', accent: '#c9f5fb', desc: 'No wasted motion. Step through the enemy, let the cut arrive after you have already left.',
    passive: 'Drift — +5% movement speed. Dodging costs 15% less Stamina.',
    mods: { movePct: 0.05, dodgeCost: 0.85 },
    art: { name: 'Mirror Step', jp: '鏡歩', kind: 'dash', dmg: 28, cost: 25, cd: 2.0, range: 220, color: '#7bd9e8', desc: 'Glide through your foes in a line of mist, cutting each as you pass.' },
  },
  {
    id: 'iron', name: 'Iron Bone', jp: '鉄骨', glyph: '鉄', style: 'Iron Bone Kenjutsu', cadence: 'Immovable', element: 'Stone',
    color: '#d7b26a', accent: '#f6e1b0', desc: 'Root the feet, stack the breath, and let the mountain answer through the blade.',
    passive: 'Rooted — 5% damage reduction, −3% movement speed.',
    mods: { armorPct: 0.05, movePct: -0.03 },
    art: { name: 'Mountain Bell', jp: '山鳴', kind: 'nova', dmg: 30, cost: 34, cd: 3.0, range: 138, color: '#d7b26a', status: 'stun', desc: 'Slam the earth. Stone teeth erupt in a ring, staggering everything nearby.' },
  },
  {
    id: 'ashen', name: 'Ashen Sun', jp: '灰陽', glyph: '灰', style: 'Ashen Sun Kenjutsu', cadence: 'Blazing', element: 'Ember',
    color: '#ff9a3c', accent: '#ffd6a1', desc: 'Short, sharp breaths. Each exhale is a furnace; each step, a spreading pyre.',
    passive: 'Kindling — +5% Secret Art potency.',
    mods: { secretPct: 0.05 },
    art: { name: 'Pyre Arc', jp: '焔弧', kind: 'cone', dmg: 20, cost: 30, cd: 2.5, range: 235, color: '#ff9a3c', status: 'burn', count: 5, desc: 'Exhale five cinders in a roaring cone. Each clings and burns.' },
  },
];

export const CUSTOM_CADENCES = [
  { id: 'flowing', name: 'Flowing', word: 'Flow', kind: 'dash', cost: 27, cd: 2.0, dmg: 28, desc: 'A gliding cut through everything in a line. Leaves pale mist behind.' },
  { id: 'explosive', name: 'Explosive', word: 'Bloom', kind: 'nova', cost: 35, cd: 3.0, dmg: 32, desc: 'A detonation centred on your own body. Throws foes back.' },
  { id: 'precise', name: 'Precise', word: 'Edge', kind: 'wave', cost: 30, cd: 2.1, dmg: 38, desc: 'One immaculate crescent, launched forward with killing speed.' },
  { id: 'withering', name: 'Withering', word: 'Dirge', kind: 'cone', cost: 30, cd: 2.5, dmg: 19, count: 5, desc: 'A fan of hooded whispers that cling to whatever they touch.' },
];
export const CUSTOM_ELEMENTS = [
  { id: 'ember', name: 'Ember', status: 'burn', color: '#ff8a3d', desc: 'Sets foes burning for 9 over 3s.' },
  { id: 'frost', name: 'Frost', status: 'slow', color: '#9be7ff', desc: 'Chills foes, slowing them for 3s.' },
  { id: 'storm', name: 'Storm', status: 'shock', color: '#c9b8ff', desc: 'Shocks foes, briefly stunning them.' },
  { id: 'venom', name: 'Venom', status: 'poison', color: '#b8e35a', desc: 'Infects foes for 12 over 4s.' },
  { id: 'void', name: 'Void', status: 'mark', color: '#b388ff', desc: 'Unravels foes, making them take +15% damage for 4s.' },
];
export const CUSTOM_FORMS = [
  { id: 'katana', name: 'Katana', suffix: 'Kenjutsu', glyph: '刀', mods: { dmgPct: 0.03 }, passive: 'Edge — +3% damage. Balanced reach and recovery.', desc: 'The classical long blade.' },
  { id: 'fists', name: 'Fists', suffix: 'Kempo', glyph: '拳', mods: { stamina: 12, dmgPct: -0.02 }, passive: 'Root — +12 Stamina, −2% damage. Breath costs less when it matters.', desc: 'Weaponless rhythm. Close, fast, unbroken.' },
  { id: 'chain', name: 'Chain-Scythe', suffix: 'Kusarigama', glyph: '鎖', mods: { armorPct: 0.02, artDmg: 0.08 }, passive: 'Reach — +8% Breathing Art damage, 2% damage reduction.', desc: 'A sickle and weighted chain. Wide, awkward, deadly.' },
  { id: 'twin', name: 'Twin Fangs', suffix: 'Sōtō', glyph: '双', mods: { crit: 0.04 }, passive: 'Fang — +4% critical chance.', desc: 'Two short blades. A duel fought twice at once.' },
];

export function makeForgeBreath(cadenceId, elementId, formId) {
  const cadence = CUSTOM_CADENCES.find(c => c.id === cadenceId) || CUSTOM_CADENCES[0];
  const element = CUSTOM_ELEMENTS.find(e => e.id === elementId) || CUSTOM_ELEMENTS[0];
  const form = CUSTOM_FORMS.find(f => f.id === formId) || CUSTOM_FORMS[0];
  const scale = Math.pow(cadence.dmg * (1 + (form.mods.artDmg || 0)) / 32, 0.5);
  return {
    id: 'custom', custom: true, name: `${element.name} ${cadence.word}`, shortName: `${element.name} ${cadence.word}`,
    jp: '創', glyph: '創', style: `${element.name} ${cadence.word} ${form.suffix}`, cadence: cadence.name, element: element.name,
    color: element.color, accent: '#fff1df',
    desc: `A forged style. ${cadence.desc} ${element.desc}`,
    passive: form.passive, mods: { ...form.mods },
    art: {
      name: `${element.name} ${cadence.word}`, jp: '創', kind: cadence.kind, dmg: Math.round(cadence.dmg * (1 + (form.mods.artDmg || 0))), cost: cadence.cost, cd: cadence.cd,
      range: cadence.kind === 'wave' || cadence.kind === 'dash' || cadence.kind === 'cone' ? 235 : 138,
      color: element.color, status: element.status, count: cadence.count || 1,
      desc: `${cadence.desc} ${element.desc}`,
    },
    forge: { cadence: cadence.id, element: element.id, form: form.id, label: `${cadence.name} cadence · ${element.name} element · ${form.name}` },
    _scale: scale,
  };
}

// ============================================================
// TRAITS, GRIMOIRES & SECRET CLASSES
// ============================================================
export const GRIMOIRES = [
  {
    id: 'dawn', name: 'Grimoire of the Severed Dawn', jp: '暁断の呪典', glyph: '呪', x: 4560, y: 1180, color: '#ffbf6a',
    guardian: 'elite_petal', secretClass: 'Dawn-Cleaver', classJp: '暁断', classGlyph: '断',
    lore: 'Bound in the skin of a sunrise that was murdered before it could finish. It reads you back as you read it.',
    boon: 'First Light — every fifth strike looses a searing solar crescent (30 damage). +10% damage to burning foes.',
    curse: 'Hollow Noon — maximum Life is reduced by 20.',
    effects: { hp: -20, everyFifth: true, dmgPct: 0.04 },
    secret: { name: 'Rising Severance', jp: '暁断', glyph: '断', kind: 'cross', dmg: 70, cd: 8.5, cost: { hpPct: 0.12, sanity: 20 }, color: '#ffc66d', desc: 'Carve a burning cross into the world. After a breath, it detonates. Costs 12% Life and 20 Sanity.' },
  },
  {
    id: 'maw', name: 'Grimoire of the Endless Maw', jp: '深淵の呪典', glyph: '呪', x: 5210, y: 4020, color: '#b8e35a',
    guardian: 'elite_inquisitor', secretClass: 'Maw-Sworn', classJp: '呪喰', classGlyph: '呪',
    lore: 'It has no pages. Only teeth arranged like writing. When you turn a leaf, it chews.',
    boon: 'Devouring — 12% of all damage dealt returns as Life. +10 maximum Life.',
    curse: 'Salt Hunger — flasks restore 30% less.',
    effects: { hp: 10, lifesteal: 0.12, flaskPct: -0.3 },
    secret: { name: 'Devouring Eucharist', jp: '呪喰', glyph: '呪', kind: 'maw', dmg: 46, cd: 9, cost: { hpPct: 0.1, sanity: 22 }, color: '#b8e35a', leech: 0.6, desc: 'Open your ribs like a mouth. Devour the life around you and keep 60% of it. Costs 10% Life and 22 Sanity.' },
  },
  {
    id: 'zero', name: 'Tome of the Iron Zero', jp: '零鉄の呪典', glyph: '零', x: 3330, y: 1350, color: '#d7dce5',
    guardian: 'elite_sentinel', secretClass: 'Zero-Smith', classJp: '零鉄', classGlyph: '零',
    lore: 'A manual for forging nothing. The first page is blank. The second page is also blank. You cannot stop reading.',
    boon: 'Absolute Frame — 14% damage reduction. +10 maximum Life.',
    curse: 'Deadened Nerves — Stamina regenerates 30% slower.',
    effects: { hp: 10, armorPct: 0.14, staminaRegen: -0.3 },
    secret: { name: 'Zero Silence', jp: '零黙', glyph: '零', kind: 'nova', dmg: 66, cd: 10, cost: { hpPct: 0.12, sanity: 28 }, color: '#d7dce5', status: 'stun', desc: 'Erase every sound around you. Everything nearby is struck dumb and staggered. Costs 12% Life and 28 Sanity.' },
  },
  {
    id: 'star', name: 'Psalter of the Silent Star', jp: '虚星の呪典', glyph: '星', x: 2560, y: 4410, color: '#b79cff',
    guardian: 'elite_star', secretClass: 'Star-Eaten', classJp: '虚星', classGlyph: '虚',
    lore: 'It fell upward from the desert floor. Its hymns are written in the shape of missing constellations.',
    boon: 'Unmoored Step — dodging detonates a void ripple (26 damage). +8% movement speed.',
    curse: 'Star-Eaten — maximum Mana is reduced by 25.',
    effects: { mana: -25, movePct: 0.08, dodgeNova: 26 },
    secret: { name: 'Starfall Collapse', jp: '星落', glyph: '星', kind: 'meteor', dmg: 84, cd: 11, cost: { hpPct: 0.1, sanity: 26 }, color: '#b79cff', desc: 'Call down a dead star where you aim. It lands after a breath and bursts. Costs 10% Life and 26 Sanity.' },
  },
];

// ============================================================
// SMITHS & RECIPES
// ============================================================
export const SMITHS = {
  hagane: {
    id: 'hagane', name: 'Hagane the Emberbound', title: 'Legendary Smith of the Ashen Steppe', glyph: '鍛',
    greeting: '“Bring me hearts that still twitch and bones that still remember standing. I will make them regret it.”',
    color: '#ff8b4d',
  },
  kijin: {
    id: 'kijin', name: 'Mute Kijin', title: 'The Anvil That Does Not Speak', glyph: '鍛',
    greeting: 'He does not look up. He points at the glowing cost-lines carved into the anvil, then at you.',
    color: '#ff6a35',
  },
  needle: {
    id: 'needle', name: 'The Blind Needle', title: 'Flensing Smith of the Rotflesh Mire', glyph: '針',
    greeting: '“Hush, lamb. Everything screams while it is being made. The trick is to make it scream beautifully.”',
    color: '#b8d95a',
  },
};

export const RECIPES = [
  // --- Hagane ---
  { id: 'emberfang', smith: 'hagane', kind: 'weapon', name: 'Ember-Fang', rarity: 'rare', type: 'katana', dmg: 28, interval: 0.40, range: 102, arc: 1.95, color: '#ff8a4a', passive: 'burn', passiveDesc: 'Strikes ignite foes for 9 damage over 3s.', desc: 'A katana folded around a still-warm core. The edge never quite cools.', cost: { core: 2, bone: 3, tendon: 1, coins: 70 } },
  { id: 'lantern_eater', smith: 'hagane', kind: 'weapon', name: 'Lantern-Eater', rarity: 'rare', type: 'staff', dmg: 23, interval: 0.48, range: 114, arc: 1.2, color: '#7cdcf5', passive: 'manahit', passiveDesc: 'Restores 3 Mana with every strike.', desc: 'A caged spirit-lantern on a blackened rod. It sips magic from whatever it touches.', cost: { core: 2, bone: 2, tendon: 1, coins: 75 } },
  { id: 'ashen_harness', smith: 'hagane', kind: 'armor', name: 'Ashen Harness', rarity: 'rare', mods: { armorPct: 0.06, hp: 14 }, desc: 'Lacquered bone plates bound in tendon. Smells faintly of rain on old battlefields.', cost: { chitin: 2, tendon: 2, ore: 1, coins: 55 } },
  { id: 'tear_abbess', smith: 'hagane', kind: 'weapon', name: 'Tear of the Abbess', rarity: 'mythic', type: 'staff', dmg: 36, interval: 0.44, range: 126, arc: 1.4, color: '#ffb3c8', passive: 'petal', passiveDesc: 'Every third strike looses a homing petal (18 damage).', desc: 'The Abbess wept for a thousand years. Her tear now weeps for you.', cost: { relic: 'abbess_tear', core: 2, tendon: 2, coins: 120 } },
  // --- Kijin ---
  { id: 'cinder_edge', smith: 'kijin', kind: 'weapon', name: 'Cinder-Edge', rarity: 'cursed', type: 'katana', dmg: 39, interval: 0.41, range: 104, arc: 2.0, color: '#ff6a35', passive: 'inferno', passiveDesc: 'Ignites foes for 16 over 3s. Slain burning foes explode.', desc: 'Forged in the throat of the caldera. It hums when the wind changes.', cost: { core: 4, ore: 3, bone: 4, coins: 180 } },
  { id: 'colossus_breaker', smith: 'kijin', kind: 'weapon', name: 'Colossus Breaker', rarity: 'cursed', type: 'scythe', dmg: 46, interval: 0.72, range: 140, arc: 2.75, color: '#ffb052', passive: 'stagger', passiveDesc: 'Every third hit stuns for 0.7s and carves away armour.', desc: 'Too heavy for a mortal. Fortunately, the Ikai has very few mortals left.', cost: { core: 4, ore: 3, bone: 5, chitin: 2, coins: 190 } },
  { id: 'cinder_plate', smith: 'kijin', kind: 'armor', name: 'Cinder Plate', rarity: 'cursed', mods: { armorPct: 0.10, hp: 26 }, desc: 'A suit of overlapping scale annealed in colossus-ash. The heat never leaves your shoulders.', cost: { ore: 4, chitin: 3, core: 2, coins: 160 } },
  { id: 'worldsplitter', smith: 'kijin', kind: 'weapon', name: 'Worldsplitter', rarity: 'mythic', type: 'scythe', dmg: 58, interval: 0.78, range: 150, arc: 2.5, color: '#ffcf73', passive: 'shockwave', passiveDesc: 'Strikes loose a shockwave that deals 20 damage in a line.', desc: 'The Colossus Heart still beats inside the haft. Each swing answers it.', cost: { relic: 'colossus_heart', core: 5, ore: 5, coins: 300 } },
  // --- Blind Needle ---
  { id: 'needle_fangs', smith: 'needle', kind: 'weapon', name: "Needle's Twin Fangs", rarity: 'rare', type: 'daggers', dmg: 20, interval: 0.22, range: 86, arc: 1.6, color: '#c5e66a', passive: 'poison', passiveDesc: 'Poisons foes for 10 damage over 4s.', desc: 'Two curved ribs ground to a shine. They find the soft places by instinct.', cost: { tendon: 3, eye: 2, core: 2, coins: 140 } },
  { id: 'widows_chain', smith: 'needle', kind: 'weapon', name: "Widow's Chain", rarity: 'rare', type: 'chain', dmg: 32, interval: 0.50, range: 152, arc: 0.85, color: '#e2c690', passive: 'leech', passiveDesc: 'Heals 1.5 Life with every enemy struck.', desc: 'Each link was once a wedding band. The marriages did not last; the chain did.', cost: { blood: 3, tendon: 2, core: 2, coins: 150 } },
  { id: 'flayed_mantle', smith: 'needle', kind: 'armor', name: 'Flayed Mantle', rarity: 'rare', mods: { armorPct: 0.07, hp: 14, stamina: 18 }, desc: 'It fits perfectly. That is the unsettling part.', cost: { blood: 2, tendon: 3, chitin: 1, coins: 130 } },
  { id: 'leviathan_maw', smith: 'needle', kind: 'weapon', name: "Leviathan's Maw", rarity: 'mythic', type: 'scythe', dmg: 50, interval: 0.68, range: 142, arc: 2.5, color: '#a8d857', passive: 'plague', passiveDesc: 'Every third strike bursts into a poisonous nova (22 damage).', desc: 'The Leviathan\'s jaw, hinged on living tendon. It still tries to swallow.', cost: { relic: 'leviathan_skull', blood: 4, tendon: 4, coins: 220 } },
  // --- universal at every smith ---
  { id: 'barding', smith: 'any', kind: 'barding', name: 'Bone-Weave Barding', rarity: 'rare', desc: 'Armour for your bonded beast. One forging equips your current companion: +40 Life and +5 damage.', cost: { bone: 2, chitin: 2, tendon: 1, coins: 40 } },
];

// ============================================================
// ENEMIES
// ============================================================
const P = (core, bone, chitin, blood, eye, tendon) => ({ core, bone, chitin, blood, eye, tendon });

export const ENEMY_TYPES = {
  ronin: {
    id: 'ronin', name: 'Ashbound Rōnin', jp: '灰侍', glyph: '侍', level: 2, hp: 62, dmg: 9, speed: 108, radius: 19, aggro: 440, xp: 28, coins: [14, 24],
    shape: 'ronin', color: '#7d6b58', accent: '#ff7a55', behavior: 'melee', attackRange: 78, attackCd: 1.45, windup: 0.42,
    parts: P([1, 1], [1, 2], [0, 0], [0, 1], [0, 1], [1, 1]),
    desc: 'A soldier who never received the order to stop fighting. His armour has grown into him.',
  },
  stagl: {
    id: 'stagl', name: 'Starlight Stag', jp: '星鹿', glyph: '鹿', level: 3, hp: 82, dmg: 11, speed: 120, radius: 22, aggro: 500, xp: 40, coins: [18, 30],
    shape: 'stag', color: '#8fdff2', accent: '#e7fbff', behavior: 'ranged', attackRange: 390, attackCd: 2.1, windup: 0.55,
    proj: { kind: 'shard', speed: 430, dmg: 11, count: 1, spread: 0.16, color: '#9fe9ff' },
    parts: P([1, 1], [1, 2], [0, 0], [0, 0], [1, 1], [0, 1]),
    desc: 'Beautiful beyond words. Its antlers are shears for cutting light, and it resents yours.',
  },
  wraith: {
    id: 'wraith', name: 'Blossom Wraith', jp: '花霊', glyph: '霊', level: 4, hp: 84, dmg: 12, speed: 118, radius: 19, aggro: 480, xp: 50, coins: [22, 36],
    shape: 'wraith', color: '#f0a2ba', accent: '#fff0f4', behavior: 'ranged', attackRange: 360, attackCd: 2.2, windup: 0.5, blink: true,
    proj: { kind: 'petal', speed: 330, dmg: 11, count: 3, spread: 0.32, color: '#ff9db6' },
    parts: P([1, 1], [0, 0], [0, 0], [0, 1], [1, 1], [1, 2]),
    desc: 'A mourner who wept so long that the petals kept her shape after the rest of her left.',
  },
  seraph: {
    id: 'seraph', name: 'Porcelain Seraph', jp: '陶天使', glyph: '翼', level: 5, hp: 106, dmg: 14, speed: 88, radius: 23, aggro: 520, xp: 70, coins: [28, 46],
    shape: 'seraph', color: '#efe2d3', accent: '#ffd9a1', behavior: 'ranged', attackRange: 420, attackCd: 2.5, windup: 0.68,
    proj: { kind: 'feather', speed: 470, dmg: 13, count: 3, spread: 0.22, color: '#f7ecdf' },
    parts: P([1, 1], [0, 0], [1, 2], [0, 0], [1, 2], [1, 1]),
    desc: 'A clockwork angel of glazed porcelain. Something behind its face is trying very hard to get out.',
  },
  priest: {
    id: 'priest', name: 'Centipede-Mouthed Priest', jp: '百足司祭', glyph: '祭', level: 5, hp: 120, dmg: 14, speed: 96, radius: 24, aggro: 470, xp: 74, coins: [30, 50],
    shape: 'priest', color: '#8a9a55', accent: '#c8e65a', behavior: 'ranged', attackRange: 330, attackCd: 2.35, windup: 0.65,
    proj: { kind: 'acid', speed: 300, dmg: 14, count: 1, spread: 0.1, color: '#b3dd54', splash: 58 },
    parts: P([1, 1], [0, 0], [1, 2], [2, 3], [1, 1], [1, 1]),
    desc: 'It preached through one mouth. Then the others opened, and the sermon became something else.',
  },
  amalgam: {
    id: 'amalgam', name: 'Corpse Amalgamation', jp: '屍塊', glyph: '塊', level: 6, hp: 176, dmg: 19, speed: 62, radius: 32, aggro: 410, xp: 104, coins: [36, 58],
    shape: 'amalgam', color: '#8a7a62', accent: '#d7c15c', behavior: 'slam', attackRange: 88, attackCd: 2.4, windup: 0.8, aoe: 108,
    parts: P([1, 2], [2, 3], [0, 1], [2, 4], [0, 1], [2, 3]),
    desc: 'A family, a patrol, a funeral party. The Mire did not care to sort them out.',
  },
  witness: {
    id: 'witness', name: 'Void Witness', jp: '虚の証人', glyph: '証', level: 6, hp: 116, dmg: 16, speed: 104, radius: 21, aggro: 540, xp: 108, coins: [38, 62],
    shape: 'witness', color: '#7668bd', accent: '#d9c8ff', behavior: 'ranged', attackRange: 440, attackCd: 2.3, windup: 0.6, blink: true,
    proj: { kind: 'void', speed: 255, dmg: 15, count: 2, spread: 0.35, color: '#b18cff', homing: 0.5 },
    parts: P([1, 2], [0, 0], [0, 0], [1, 1], [1, 2], [1, 2]),
    desc: 'It has no face, only the memory of one watching you from a great distance.',
  },
  drake: {
    id: 'drake', name: 'Magma Drake', jp: '熔竜', glyph: '竜', level: 7, hp: 192, dmg: 20, speed: 118, radius: 30, aggro: 490, xp: 134, coins: [44, 70],
    shape: 'drake', color: '#a33f2a', accent: '#ffb33e', behavior: 'ranged', attackRange: 300, attackCd: 2.6, windup: 0.76,
    proj: { kind: 'ember', speed: 360, dmg: 15, count: 4, spread: 0.5, color: '#ff7a35' },
    parts: P([1, 2], [1, 2], [2, 3], [1, 2], [1, 1], [1, 1]),
    desc: 'A lesser cousin of true dragons, all appetite and molten scales. It nests in the caldera\'s ribs.',
  },
  marauder: {
    id: 'marauder', name: 'Clan Marauder', jp: '族兵', glyph: '兵', level: 4, hp: 94, dmg: 13, speed: 116, radius: 20, aggro: 470, xp: 62, coins: [32, 64],
    shape: 'ronin', color: '#8f6a5a', accent: '#ff6a4a', behavior: 'melee', attackRange: 80, attackCd: 1.3, windup: 0.4,
    parts: P([1, 1], [1, 2], [0, 1], [1, 1], [0, 1], [1, 1]), clan: true,
    desc: 'A soldier of one of the ten thousand clans. Loyal, superstitious, and very far from home.',
  },
};

export const ELITES = {
  elite_petal: {
    uid: 'elite_petal', id: 'elite_petal', template: 'ronin', name: 'Blade of the Fallen Petal', jp: '花刃', glyph: '刃', elite: true, level: 6, hp: 245, dmg: 19, speed: 124, radius: 25, aggro: 480, xp: 210, coins: [90, 130],
    shape: 'ronin', color: '#5a2633', accent: '#ff9db6', behavior: 'melee', attackRange: 92, attackCd: 1.15, windup: 0.36, windupCd: 2.2,
    parts: P([2, 3], [2, 3], [0, 1], [1, 2], [1, 2], [2, 3]), x: 4640, y: 1240, restY: 1240, wanderR: 110,
    desc: 'The Abbess\'s favourite blade. It has been sharpening itself on pilgrims for ninety years.',
  },
  elite_inquisitor: {
    uid: 'elite_inquisitor', id: 'elite_inquisitor', template: 'priest', name: 'Centipede-Mouthed Inquisitor', jp: '百足異端', glyph: '祭', elite: true, level: 6, hp: 265, dmg: 19, speed: 100, radius: 26, aggro: 470, xp: 220, coins: [95, 140],
    shape: 'priest', color: '#5e6b3a', accent: '#d3f05e', behavior: 'ranged', attackRange: 360, attackCd: 2.0, windup: 0.6,
    proj: { kind: 'acid', speed: 310, dmg: 17, count: 3, spread: 0.32, color: '#c3e858', splash: 62 },
    parts: P([2, 3], [0, 1], [2, 3], [3, 4], [1, 2], [2, 3]), x: 5120, y: 4090, restY: 4090, wanderR: 100,
    desc: 'It guards the tooth-bound book with the patience of something that has already eaten your name.',
  },
  elite_sentinel: {
    uid: 'elite_sentinel', id: 'elite_sentinel', template: 'amalgam', name: 'Zero-Point Sentinel', jp: '零番兵', glyph: '零', elite: true, level: 8, hp: 365, dmg: 25, speed: 76, radius: 35, aggro: 450, xp: 300, coins: [130, 190],
    shape: 'iron', color: '#5f646b', accent: '#ff874a', behavior: 'slam', attackRange: 98, attackCd: 2.2, windup: 0.75, aoe: 128,
    parts: P([2, 4], [2, 3], [1, 2], [0, 0], [1, 1], [2, 3]), x: 3390, y: 1450, restY: 1450, wanderR: 95,
    desc: 'An iron guardian that was ancient when the citadel still had a roof.',
  },
  elite_star: {
    uid: 'elite_star', id: 'elite_star', template: 'witness', name: 'Star-Eaten Witness', jp: '星喰', glyph: '星', elite: true, level: 7, hp: 255, dmg: 21, speed: 110, radius: 23, aggro: 500, xp: 250, coins: [110, 160],
    shape: 'witness', color: '#4c417f', accent: '#e0d0ff', behavior: 'ranged', attackRange: 440, attackCd: 2.0, windup: 0.55, blink: true,
    proj: { kind: 'void', speed: 280, dmg: 18, count: 3, spread: 0.4, color: '#c4a8ff', homing: 0.45 },
    parts: P([2, 3], [0, 1], [0, 0], [1, 2], [2, 3], [2, 3]), x: 2475, y: 4320, restY: 4320, wanderR: 100,
    desc: 'The psalter\'s last reader. It has been trying to finish the same sentence for a very long time.',
  },
};

export const BOSSES = [
  {
    uid: 'boss_abbess', id: 'abbess', name: 'The Weeping Abbess', jp: '哭きの尼', glyph: '哭', boss: true, level: 8, hp: 820, dmg: 23, speed: 86, radius: 39, aggro: 540, xp: 620, coins: [260, 360],
    shape: 'abbess', color: '#f2b6c2', accent: '#c02842', behavior: 'boss', skills: ['fan', 'blink', 'storm'], x: 5300, y: 1050,
    parts: P([3, 4], [2, 3], [1, 2], [2, 3], [2, 3], [3, 4]),
    unique: 'abbess_tear', desc: 'She mourns a dawn that never came. Her tears fall upward and cut like glass.',
  },
  {
    uid: 'boss_leviathan', id: 'leviathan', name: 'Leviathan of the Rot', jp: '腐海の巨鱗', glyph: '鱗', boss: true, level: 9, hp: 1080, dmg: 26, speed: 76, radius: 48, aggro: 500, xp: 820, coins: [340, 470],
    shape: 'leviathan', color: '#728a46', accent: '#c4e85a', behavior: 'boss', skills: ['charge', 'acid', 'slam'], x: 5740, y: 4340,
    parts: P([4, 5], [2, 4], [3, 4], [4, 5], [2, 3], [3, 4]),
    unique: 'leviathan_skull', desc: 'The swamp is its stomach. The sunken shrines are only the most recent thing it swallowed.',
  },
  {
    uid: 'boss_colossus', id: 'colossus', name: 'Kurogane Colossus', jp: '黒鉄巨神', glyph: '巨', boss: true, level: 12, hp: 1500, dmg: 30, speed: 66, radius: 54, aggro: 560, xp: 1200, coins: [480, 680],
    shape: 'colossus', color: '#4d4e55', accent: '#ff833d', behavior: 'boss', skills: ['shards', 'slam', 'charge'], x: 3400, y: 2050,
    parts: P([5, 7], [4, 5], [3, 5], [0, 1], [2, 4], [4, 5]),
    unique: 'colossus_heart', desc: 'The last guardian of the Black Iron Citadel. Its heart still powers the forge-furnaces below.',
  },
];

// ============================================================
// PETS / BEASTS
// ============================================================
export const PETS = {
  fawn: {
    id: 'fawn', name: 'Starlight Fawn', jp: '星鹿', glyph: '星', color: '#c4edff', accent: '#7599ff', x: 1790, y: 2800,
    maxHp: 86, dmg: 9, range: 270, cd: 1.3, speed: 212, mount: false,
    ability: { name: 'Starfall Blessing', desc: 'Restores 14% Life and blinds nearby foes with a pulse of starlight.', cd: 26 },
    desc: 'A gentle spirit of the crystal vales. It followed a dead star home and has been looking for another ever since.',
  },
  strider: {
    id: 'strider', name: 'Dusk Strider', jp: '暮駆', glyph: '駆', color: '#d9c7ff', accent: '#ff8ba8', x: 4660, y: 1700,
    maxHp: 118, dmg: 9, range: 82, cd: 0.95, speed: 226, mount: true, mountSpeed: 1.38,
    ability: { name: 'Dusk Charge', desc: 'A trampling shockwave (22 damage, knockback). Also usable while mounted.', cd: 15 },
    desc: 'A long-legged war-mount with a mane like evening cloud. Press H to ride. It bites first and asks nothing.',
  },
  raven: {
    id: 'raven', name: 'Grave Raven', jp: '墓烏', glyph: '烏', color: '#a79be6', accent: '#ffcf73', x: 5480, y: 3830,
    maxHp: 72, dmg: 13, range: 250, cd: 1.05, speed: 240, mount: false,
    ability: { name: "Murder's Mark", desc: 'Loose five spectral feathers (13 damage each) at nearby enemies.', cd: 18 },
    desc: 'It remembers every corpse it has ever eaten, and will lead you to a few of them if you ask nicely.',
  },
};

// ============================================================
// WORLD POINTS OF INTEREST
// ============================================================
export const POIS = [
  { id: 'shrine_start', type: 'shrine', name: 'Shrine of First Breath', jp: '初息の社', x: 1500, y: 3000, r: 105, rest: true, start: true, whisper: 'A cold brazier waits for a living hand.' },
  { id: 'forge_hagane', type: 'smith', smith: 'hagane', name: 'Ember-Heart Forge', jp: '鍛心の炉', x: 1990, y: 2915, r: 96, whisper: 'Hammer-song rides the smoke. A legendary smith works nearby.' },
  { id: 'forge_kijin', type: 'smith', smith: 'kijin', name: 'Anvil of Cinders', jp: '熾火の金床', x: 4100, y: 2440, r: 96, whisper: 'The anvil rings though no hammer falls. Someone — or something — is here.' },
  { id: 'forge_needle', type: 'smith', smith: 'needle', name: 'The Flensing Hut', jp: '剥ぎ屋', x: 5050, y: 3560, r: 96, whisper: 'Something hums a lullaby in the reeds. Steel whispers back.' },

  { id: 'ley_crystal', type: 'leyline', name: 'Leyline Breach: Sapphire', jp: '蒼の霊脈', x: 1080, y: 1550, r: 80, color: '#6fd7e6', whisper: 'The air hums in a key your teeth can hear.' },
  { id: 'ley_sakura', type: 'leyline', name: 'Leyline Breach: Petal', jp: '花の霊脈', x: 4880, y: 1460, r: 80, color: '#ff9fbd', whisper: 'The petals hang still around a wound in the world.' },
  { id: 'ley_void', type: 'leyline', name: 'Leyline Breach: Silence', jp: '無音の霊脈', x: 2920, y: 4110, r: 80, color: '#a48cff', whisper: 'A column of quiet rises from the black sand.' },
  { id: 'ley_caldera', type: 'leyline', name: 'Leyline Breach: Ember', jp: '熾火の霊脈', x: 3890, y: 2260, r: 80, color: '#ff8a4a', whisper: 'Fire bends toward a floating seam in the air.' },

  { id: 'lantern_crystal', type: 'lantern', name: 'Lantern of Shards', jp: '晶灯', x: 900, y: 1120, r: 85, color: '#9fe7f5', whisper: 'A lantern burns without oil. You may rest here.' },
  { id: 'lantern_sakura', type: 'lantern', name: 'Lantern of Petals', jp: '花灯', x: 4800, y: 1850, r: 85, color: '#ffd0dd', whisper: 'Warm light under a dead tree. You may rest here.' },
  { id: 'lantern_mire', type: 'lantern', name: 'Drowned Belfry', jp: '沈鐘楼', x: 4680, y: 3720, r: 85, color: '#cfe97a', whisper: 'A bell hangs beneath the water. Its silence is a kind of shelter.' },
  { id: 'lantern_void', type: 'lantern', name: 'Last Lantern', jp: '終灯', x: 2610, y: 3960, r: 85, color: '#c6b4ff', whisper: 'The only warm thing for a day\'s walk. You may rest here.' },

  { id: 'tame_fawn', type: 'tame', pet: 'fawn', name: 'Starlight Fawn', jp: '星鹿', x: 1790, y: 2800, r: 62, whisper: 'Something gentle watches you from the ash-grass.' },
  { id: 'tame_strider', type: 'tame', pet: 'strider', name: 'Dusk Strider', jp: '暮駆', x: 4660, y: 1700, r: 62, whisper: 'A war-mount with dusk in its mane regards you without fear.' },
  { id: 'tame_raven', type: 'tame', pet: 'raven', name: 'Grave Raven', jp: '墓烏', x: 5480, y: 3830, r: 62, whisper: 'A raven the size of a hound tilts its head. It has been waiting.' },
];

export const CAMP_DEFS = [
  { id: 'camp_ash', name: 'Crimson Lash Camp', clan: 'Crimson Lash', color: '#d24a36', accent: '#ffb18a', x: 2470, y: 3380, r: 100, members: 3, level: 3 },
  { id: 'camp_frost', name: 'Frost-Glass Camp', clan: 'Frost-Glass Reavers', color: '#5cc4e0', accent: '#d5f6ff', x: 680, y: 760, r: 100, members: 3, level: 4 },
  { id: 'camp_petal', name: 'Petal-Eater Camp', clan: 'Petal-Eaters', color: '#e88bb0', accent: '#ffe0ea', x: 5510, y: 1640, r: 100, members: 4, level: 5 },
  { id: 'camp_mire', name: 'Mire Choir Camp', clan: 'Mire Choir', color: '#9cbf4a', accent: '#e5f5a6', x: 4850, y: 4380, r: 100, members: 4, level: 5 },
];

export const ORE_NODES = [
  { id: 'ore_steppe_1', x: 1730, y: 3150, n: 2 }, { id: 'ore_steppe_2', x: 2320, y: 2760, n: 2 }, { id: 'ore_steppe_3', x: 1280, y: 2420, n: 2 },
  { id: 'ore_crystal_1', x: 840, y: 1300, n: 3 }, { id: 'ore_crystal_2', x: 1450, y: 880, n: 3 },
  { id: 'ore_sakura_1', x: 4880, y: 1650, n: 3 }, { id: 'ore_sakura_2', x: 5180, y: 1320, n: 3 },
  { id: 'ore_mire_1', x: 4810, y: 3950, n: 3 }, { id: 'ore_mire_2', x: 5460, y: 3480, n: 3 },
  { id: 'ore_void_1', x: 3010, y: 4480, n: 4 }, { id: 'ore_void_2', x: 3350, y: 4380, n: 4 },
  { id: 'ore_caldera_1', x: 3740, y: 2230, n: 4 }, { id: 'ore_caldera_2', x: 4230, y: 2650, n: 4 }, { id: 'ore_caldera_3', x: 3200, y: 1550, n: 4 },
];

// ============================================================
// CODEX / WORLD BIBLE
// ============================================================
export const CODEX = [
  {
    id: 'cycle', kicker: 'CHAPTER I', title: 'The Permadeath Cycle', jp: '絶命輪廻',
    body: [
      'The Ikai is a black-iron otherworld that does not distinguish between hero and carrion. Every vessel that enters is given exactly one life. There are no respawns, no shrines that call you back, and no second draft of the same soul.',
      'When you die, the world does not reset. Your body remains where it fell, rotting over in-game days, marking the place forever as a landmark for whoever comes next. Whatever you carry can be taken. Your killer — if it still lives — may pluck your weapon from the ash and wield it against your successor.',
      'Begin again with a new vessel, a new lineage, and a new calling. The world persists. So do your mistakes.',
    ],
    bullets: ['One life per vessel. Death ends that character permanently.', 'Your corpse, your gear and your killer\'s new weapon all remain in the world.', 'A new vessel can hunt your remains — or the monster that wears your blade.'],
  },
  {
    id: 'powers', kicker: 'CHAPTER II', title: 'Three Powers, Never Confused', jp: '三つの力',
    body: [
      'Magic is borrowed from the world: ley lines, mana circuits and ancient runes. It spends Mana, regenerates on its own, and can be cast at range with [F].',
      'Secret Arts (Higi) are forbidden techniques that rewrite the body from the inside. They spend blood and Sanity. Sanity mends slowly; when it bottoms out, the mind frays. Each calling begins with one Secret Art, and a bound Grimoire replaces it with something worse.',
      'Breathing Styles are martial forms built on lung capacity, rhythm and weapon type. Striking and moving fill the Lung Rhythm bar. Spend it with [RMB] to unleash your Breathing Art. Magic, Secret Arts and Breathing are separate resources and separate systems.',
    ],
    bullets: ['Magic [F] — costs Mana. Ranged, repeatable, safe.', 'Breathing Art [RMB] — costs Lung Rhythm. Martial, mobile, reliable.', 'Secret Art [Q] — costs Life and Sanity. Forbidden, ruinous, decisive.'],
  },
  {
    id: 'harvest', kicker: 'CHAPTER III', title: 'Nothing Despawns', jp: '屍は残る',
    body: [
      'Every corpse stays. A dead World Boss does not politely fade: its bones remain where they fell, can be field-dressed for server-unique relics, and can be built into gates, weapons or worse. Corpse meat rots across in-game days, reducing what a late harvester can recover.',
      'Hold [E] beside a corpse to field-dress it. Monster Cores fuel weapons and stabilise curses. Bones, chitin, blood, eyes and tendons become armour, tonics, strings and siege ammunition.',
      'Legendary smiths are rare, hidden and obsessed. Find them in the Ember-Heart Forge, the Anvil of Cinders and the Flensing Hut. Bring them parts and relics; they will forge weapons, armour and beast barding that grow with you.',
    ],
    bullets: ['Hold [E] to harvest every corpse. Unharvested bodies decay over days.', 'World Boss relics unlock mythic recipes at each legendary smith.', 'Weapons and armour can be honed up to +5 at any smith.'],
  },
  {
    id: 'grimoires', kicker: 'CHAPTER IV', title: 'Living Grimoires & Secret Classes', jp: '禁書の秘職',
    body: [
      'Standard callings are only the beginning. Four living Grimoires are buried in the Ikai, each chained to a guardian and whispering to anyone close enough to listen.',
      'Reading a Grimoire rewrites the soul. It grants a Secret Class — a unique passive and a new Secret Art — and lays a permanent curse on your bloodline for this life. A vessel can bear only one bound text; choosing a second overwrites the first.',
      'The Grimoires are: the Grimoire of the Severed Dawn (Weeping Sakura), the Grimoire of the Endless Maw (Rotflesh Mire), the Tome of the Iron Zero (Obsidian Caldera), and the Psalter of the Silent Star (Silent Void-Desert).',
    ],
    bullets: ['Severed Dawn → Dawn-Cleaver: solar fifth strikes; reduced Life.', 'Endless Maw → Maw-Sworn: life-steal; weaker flasks.', 'Iron Zero → Zero-Smith: heavy damage reduction; slower stamina.', 'Silent Star → Star-Eaten: dodge detonations; reduced Mana.'],
  },
  {
    id: 'world', kicker: 'CHAPTER V', title: 'A World Without Markers', jp: '道標なき世界',
    body: [
      'No quest arrows. No yellow paint. No map pins telling you where to go. You have a compass, a map of what you have already walked, and the smoke, light and sound of things worth finding.',
      'Six biomes bleed into one another: the Ashen Steppe, Crystal Vale, Weeping Sakura, Rotflesh Mire, Silent Void-Desert and Obsidian Caldera. Each has its own monsters, harvests, wonders and World Boss.',
      'Ten thousand clans carve the land into war camps. Clear a camp, claim its banner with [E], and found your own clan. Tame the Starlight Fawn, Dusk Strider or Grave Raven, raise them through battle, and ride the Strider with [H].',
    ],
    bullets: ['Explore by sight and rumor. Smoke means a forge; singing reeds mean a smith or a mouth.', 'Claim clan camps after killing their warband. Your banner persists across vessels.', 'World events — Blood Moons, clan raids, wandering colossi — arrive without warning.'],
  },
  {
    id: 'controls', kicker: 'APPENDIX', title: 'Controls & Survival', jp: '操作',
    body: [
      'Movement is on [WASD] or arrow keys. Aim with the mouse. Strike with [LMB]; unleash your Breathing Art with [RMB]. Dodge with [Space] — you cannot be hurt mid-dodge, but it costs Stamina.',
      'Cast Magic with [F], invoke your Secret Art with [Q], drink a flask with [R], and interact or harvest (hold) with [E]. Command your beast with [G]; ride or dismount a Strider with [H].',
      'Open the Map with [M], the Vessel sheet with [Tab], and the menu with [Esc]. Rest at lanterns and the starting shrine to restore Life and flasks. You do not respawn. Ever.',
    ],
    bullets: ['LMB Strike · RMB Breathing Art · Space Dodge', 'Q Secret Art · F Magic · R Flask', 'E Interact / hold Harvest · G Beast · H Mount', 'M Map · Tab Vessel · Esc Menu'],
  },
];

export const RUMORS = [
  'They say the smith east of the first shrine still works an ember that will not die.',
  'A deer of starlight grazes north of the old road. It does not fear the clean of hand.',
  'The petals of the Weeping Sakura fall upward when the Abbess weeps.',
  'In the Mire, a blind smith hums while she works. Do not ask what she sees.',
  'The Colossus kneels in the caldera, facing the citadel it failed to save.',
  'Three lanterns burn in the Ikai. One bell hangs underwater.',
  'A book with teeth was buried in the Mire. It is still hungry.',
  'The Void-Desert is silent, except for the psalter. That is worse.',
  'When the moon turns the colour of an open wound, every monster remembers your name.',
  'Clan banners are cheap. Keeping one is expensive.',
];

// ============================================================
// NAME GENERATION
// ============================================================
export const NAME_PARTS = {
  first: ['Rin', 'Kaede', 'Kuro', 'Shion', 'Yomi', 'Tatsu', 'Aoi', 'Ren', 'Kage', 'Hana', 'Jin', 'Sora', 'Mio', 'Raiden', 'Yuki', 'Akane', 'Goro', 'Sayo', 'Toma', 'Ena', 'Kaito', 'Nagi', 'Rei', 'Hibiki', 'Ayame', 'Dai', 'Mikoto', 'Riku', 'Sena', 'Tsubaki'],
  last: ['Kurosawa', 'Ashikaga', 'Momonji', 'Takahara', 'Shirase', 'Kagami', 'Amagiri', 'Kurogane', 'Higanbana', 'Yatsurugi', 'Sakaki', 'Todoroki', 'Minamoto', 'Kuroda', 'Hozuki', 'Amano', 'Oribe', 'Shiba', 'Tachibana', 'Mori', 'Igarashi', 'Fuyuki', 'Daigo', 'Enma', 'Sumire', 'Genzō', 'Hiiragi', 'Kazama', 'Rokujō', 'Yamabuki'],
  clanPrefix: ['Black', 'Weeping', 'Iron', 'Hollow', 'Crimson', 'Pale', 'Drowned', 'Silent', 'Ashen', 'Nine', 'Broken', 'Last', 'Star-Eaten', 'Ember', 'Grave', 'Moon'],
  clanSuffix: ['Fangs', 'Lotus', 'Blades', 'Crows', 'Oath', 'Tide', 'Choir', 'Wardens', 'Reavers', 'Hands', 'Covenant', 'Rōnin', 'Crown', 'Tide', 'Pyre', 'Vigil'],
};

export const TIPS = [
  'Every path is lethal. None is wrong.',
  'No quest markers exist. Smoke and lanterns are honest guides.',
  'Your first Life is cheap to you and expensive to everyone else.',
  'Grimoires rewrite the soul. You can bear only one.',
  'Sanity returns slowly. Spend it like blood.',
  'A World Boss corpse is a landmark. So is yours.',
  'The dead do not respawn. Their killers do not forget.',
  'Bind a beast, then press G to command it.',
];
