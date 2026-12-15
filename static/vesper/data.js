import { length, originalDepth, path, forks, spur } from './trails.js';
export { length, path } from './trails.js';
import { roadLength } from './roads.js';

export const areas = ['Vesper', 'Briar Graves', 'Glass Cloister', 'Cinder Gaol', 'Tideglass Abbey'];
export const quests = [
  {
    name: 'The restless earth',
    giver: 'Aldous',
    job: 'Gravedigger',
    rig: 'farmer-aldous',
    x: -2,
    z: 3,
    goal: 'Slay the Barrow Lord',
    stages:
      'Read the disturbed graves, win a captain’s ward, then confront the remaining captains at the barrow.',
    boss: 'Barrow Lord',
    story:
      'I buried my brother twice this week. Cut down the three captains and their lord will rise from his barrow. Put him to rest. For all our sakes.',
    end: 'The soil has gone quiet. But without the Dawn Bell, it won’t stay that way. Speak to Rowan.',
    gold: 85,
    xp: 60,
  },
  {
    name: 'A silent dawn',
    giver: 'Rowan',
    job: 'Bellmaker',
    rig: 'town-guard-rowan',
    x: 2,
    z: -6,
    goal: 'Recover the Dawn Bell',
    stages:
      'Use the gallery mirrors and bell-tower golem to open the nave. Break both sanctuary seals and recover the Dawn Bell.',
    boss: 'The Glazier',
    story:
      'I cast the Dawn Bell from my mother’s silver. Break the two frozen seals in the cloister. When the Glazier falls, lift the bell from his altar.',
    end: 'Still whole, and sweet as ever. Now we need someone who knows the peal. Ask Bess about the keeper.',
    gold: 125,
    xp: 85,
  },
  {
    name: 'The last keeper',
    giver: 'Bess',
    job: 'Innkeeper',
    rig: 'innkeeper-bess',
    x: -2,
    z: 10,
    goal: 'Free the bell keeper',
    stages: 'Take the guardroom key, clear the furnace or yard, and defeat the Warden. Escort the keeper to the sally port.',
    boss: 'Ash Warden',
    story:
      'My son refused to ring the bell for the dead. Take the Warden’s key, open his cage and stand by him till he opens the way home. I’ve kept his supper warm.',
    end: 'He was at the door before I heard you coming. Listen. That’s his hand on the rope.',
    gold: 165,
    xp: 110,
  },
  {
    name: 'Lights in the Sound',
    giver: 'Ewa',
    job: 'Ferrymaster',
    rig: 'sailor-ewa',
    x: 3.4,
    z: -11,
    zone: 4,
    goal: 'Light the three beacons',
    stages: 'Raise the crossings, clear the beacon guards, and light the reef, cloister and choir lamps.',
    story:
      'Three lamps used to bring my boats home. Take this coal to the abbey. Clear the watchers from each beacon and light it. My sister is still out there.',
    end: 'Three lights through the fog. That little boat with the red sail is hers. Oren wants a word about what rose behind it.',
    gold: 220,
    xp: 140,
  },
  {
    name: 'The Ninth Stroke',
    giver: 'Oren',
    job: 'Cantor',
    rig: 'scholar-oren',
    x: -3.1,
    z: -7.7,
    zone: 4,
    goal: 'Recover the tide bell',
    stages: 'Follow the lit passage. Muffle either belfry to weaken the breaking tide, then recover the Prior’s bell for Oren.',
    boss: 'Drowned Prior',
    story:
      'Eight strokes sound the hours. The ninth calls the sea inland. Find the Prior in the flooded choir. Take his bell before he rings it again.',
    end: 'Feel that crack along the lip? The ninth note is gone. Tomorrow the children can play on the quay again.',
    gold: 310,
    xp: 210,
  },
];
export const questLand = (i) => quests[i].zone ?? i + 1;
export const landQuest = (s, zone = s.zone) => (zone === 4 && s.q[3] === 3 ? 4 : zone - 1);
export const shops = [
  ['Hilde', 'Weaponsmith', 'blacksmith-hilde', -5, -4, ['Weapon', 'Shield']],
  ['Osric', 'Armorsmith', 'medieval-captain', 5, -4, ['Armor', 'Helmet']],
  ['Seren', 'Apothecary', 'healer-seren', 5, 3, ['Potion']],
  ['Iven', 'Sorcerer', 'wizard', -5, -11, ['Spell', 'Aura']],
  ['Mara', 'Merchant', 'merchant-mara', -5, 3, []],
].map(([name, job, rig, x, z, wares]) => ({ name, job, rig, x, z, wares }));
export const items = {};
function item(id, name, slot, lv, icon, score, desc, mana = 0) {
  const [w, h] = slot === 'Weapon' ? [1, 2] : ['Armor', 'Shield'].includes(slot) ? [2, 2] : [1, 1];
  const price = slot === 'Potion' ? 12 : 36 + lv * (slot === 'Weapon' ? 35 : 24);
  items[id] = { id, name, slot, lv, icon, score, desc, mana, price, sell: Math.floor(price * 0.17), w, h };
}
[
  'Pilgrim blade',
  'Woodcutter',
  'Watch spear',
  'Vesper steel',
  'Moon cleaver',
  'Frost lance',
  'Keeper’s edge',
  'Cinder axe',
  'Star pike',
  'Dawnbreaker',
].forEach((n, i) => {
  const type = i % 3;
  item(
    'w' + i,
    n,
    'Weapon',
    i + 1,
    type,
    [14, 20, 21, 25, 34, 33, 38, 49, 47, 56][i],
    ['Sword · quick slash', 'Axe · broad, slow cleave', 'Spear · long, narrow thrust'][type],
  );
});
for (const [i, n] of ['Pilgrim', 'Sentinel', 'Moonsteel', 'Obsidian', 'Sunforged'].entries())
  for (const [k, s, icon, points] of [
    ['s', 'Shield', 3, 3],
    ['b', 'Armor', 4, 4],
    ['h', 'Helmet', 5, 2],
  ])
    item(
      k + i,
      n + ' ' + s.toLowerCase(),
      s,
      [1, 3, 5, 7, 9][i],
      icon,
      points * (i + 1),
      'Reduces incoming damage',
    );
['Firebolt', 'Winterglass', 'Chain lightning', 'Flame bomb', 'Judgment'].forEach((n, i) =>
  item(
    'p' + i,
    n,
    'Spell',
    [1, 2, 4, 6, 8][i],
    8 + i,
    0,
    [
      'Launch a burning orb',
      'Freeze for 3s · 1s against bosses',
      'Strike up to 4 nearby foes',
      'Blast every foe within 5m of you',
      'Smite a distant group and heal 15 life',
    ][i],
    [10, 12, 19, 23, 28][i],
  ),
);
['Renewal', 'Sanctuary', 'Consecration', 'Zeal', 'Wrath'].forEach((n, i) =>
  item(
    'a' + i,
    n,
    'Aura',
    [1, 2, 4, 6, 8][i],
    [13, 14, 12, 15, 11][i],
    0,
    [
      'Restore 5 life each second',
      'Halve incoming damage',
      'Burn nearby foes each second',
      'Strike 50% faster',
      'Deal 65% more melee damage',
    ][i],
    [4, 3, 5, 4, 5][i],
  ),
);
for (const [id, name, lv, type, damage] of [
  ['w10', 'Ferryman’s Glaive', 7, 2, 41],
  ['w11', 'Harbour Falchion', 8, 0, 44],
  ['w12', 'Breakwater Axe', 10, 1, 63],
  ['w13', 'Cantor’s Brand', 10, 0, 59],
])
  item(
    id,
    name,
    'Weapon',
    lv,
    type,
    damage,
    ['Quick sweeping blade', 'Heavy boarding cleave', 'Hooked thrusting blade'][type],
  );
for (const [tier, name, lv, shield, armor, helmet] of [
  [5, 'Saltworn', 7, 13, 17, 9],
  [6, 'Admiralty', 10, 19, 24, 13],
]) {
  item('s' + tier, name + ' shield', 'Shield', lv, 3, shield, 'Reinforced coastal shield');
  item('b' + tier, name + ' cuirass', 'Armor', lv, 4, armor, 'Salt-resistant plate and mail');
  item('h' + tier, name + ' helm', 'Helmet', lv, 5, helmet, 'Riveted harbour steel');
}
item('a5', 'Undertow', 'Aura', 7, 10, 0, 'Slow nearby foes and their windups by 35% within 4m', 5);
item('a6', 'Tithe of Mercy', 'Aura', 9, 13, 0, 'Melee hits return 6 life, once per swing', 5);
item('p5', 'Sounding Bolt', 'Spell', 7, 9, 0, 'Interrupt and stagger the target and foes within 2.6m', 20);
item('p6', 'Salt Lance', 'Spell', 9, 10, 0, 'Drive a piercing ray through foes in a 9m line', 24);
item('red', 'Life draught', 'Potion', 1, 6, 0, 'Restore 60% life');
item('blue', 'Mana draught', 'Potion', 1, 7, 0, 'Restore 65% mana');
export const finishers = ['Sweep', 'Sunder', 'Pierce'];
export const finisherTips = ['Sweep around you', 'Interrupt and stagger', 'Pierce a line up to 5m'];
export const relics = ['graveguard', 'glass', 'cinder', 'tideward'];
item('graveguard', 'Graveguard Shield', 'Shield', 3, 3, 10, 'A perfect parry restores 8 mana');
item(
  'glass',
  'Glass Spear',
  'Weapon',
  6,
  2,
  39,
  'Hit a frozen foe to shatter the ice for 24 damage within 3m',
);
item('cinder', 'Ashfall Axe', 'Weapon', 9, 1, 51, 'Sunder erupts for 22 fire damage within 3m');
item('tideward', 'Tideward Aegis', 'Shield', 10, 3, 21, 'A perfect parry restores 12 life');
for (const id of relics) items[id].rare = true;

export function newVisit() {
  return { seals: 0, chest: false };
}
export const captains = [2, 8, 12];
export const bossIds = [15, 20, 25, 32];
const extraFoes = [6, 8, 10, 12];
const extraId = 40;
export function regularIds(zone) {
  const i = zone - 1;
  return [...Array.from({ length: bossIds[i] }, (_, n) => n),
    ...Array.from({ length: extraFoes[i] }, (_, n) => extraId + n)];
}
export const bossDead = (s) => s.kills[s.zone - 1].includes(bossIds[s.zone - 1]);
export function bossReady(s) {
  if (s.zone === 1) return captains.every((id) => s.kills[0].includes(id));
  return s.zone !== 2 || s.visit.seals === 3;
}
export function initHunts(s) {
  s.visit ??= newVisit();
  s.treasures ??= relics.map(() => ({ found: false, misses: 0, pending: 0 }));
  while (s.q.length < quests.length) s.q.push(0);
  while (s.kills.length < bossIds.length) s.kills.push([]);
  while (s.runs.length < bossIds.length) s.runs.push(0);
  while (s.treasures.length < relics.length) s.treasures.push({ found: false, misses: 0, pending: 0 });
  if (!s.huntLayout && s.zone) {
    const i = s.zone - 1, offset = s.x - path(s.zone, s.z);
    s.z *= length(s.zone) / originalDepth(s.zone);
    s.x = path(s.zone, s.z) + offset;
    // A chest already earned in the shorter layout stays available on resume.
    if (regularIds(s.zone).slice(0, bossIds[i]).every((id) => s.kills[i].includes(id)))
      s.kills[i] = [...new Set([...s.kills[i], ...regularIds(s.zone)])];
  }
  s.huntLayout = 2;
  // The abbey lamps are a campaign objective. Returning for supplies resets its guards.
  s.abbeyLights ??= s.q[3] >= 2 ? 7 : (s.visit.beacons ?? 0);
  if (s.zone && questActive(s) && bossDead(s)) {
    if (s.zone === 1) s.q[0] = 2;
    if (s.zone === 2) s.visit.seals = 3;
  }
}

// Call only when opening a chest. Save the payout and claimed flag together.
export function claimChest(s, roll = Math.random()) {
  const i = s.zone - 1;
  if (!s.zone || s.visit.chest || !regularIds(s.zone).every((id) => s.kills[i].includes(id))) return;
  s.visit.chest = true;
  const gold = [35, 55, 75, 100][i],
    record = s.treasures[i];
  s.gold += gold;
  if (++record.misses < 3 && roll >= 1 / 3) return { gold };
  record.misses = 0;
  record.found = true;
  const id = relics[i],
    stored = !add(s, id);
  if (stored) record.pending++;
  return { gold, id, stored };
}
export const ranks = [0, 45, 130, 225, 340, 480, 640, 830, 1040, 1280];
export const level = (s) => ranks.filter((n) => s.xp >= n).length;
export const life = (s) => 88 + 12 * level(s),
  mana = (s) => 52 + 8 * level(s);
export const rows = (s) => 3 + Math.floor((level(s) - 1) / 2);
export const defense = (s) => ['Armor', 'Helmet', 'Shield'].reduce((n, k) => n + items[s.gear[k]].score, 0);
export function fresh() {
  return {
    xp: 0,
    gold: 35,
    hp: 100,
    mp: 60,
    bag: [
      { id: 'red', n: 4 },
      { id: 'blue', n: 3 },
    ],
    gear: { Weapon: 'w0', Shield: 's0', Armor: 'b0', Helmet: 'h0', Spell: 'p0', Aura: 'a0' },
    q: quests.map(() => 0),
    kills: bossIds.map(() => []),
    runs: bossIds.map(() => 0),
    zone: 0,
    roadLength,
    huntLayout: 2,
    x: 0,
    z: 6,
  };
}
// Pack larger silhouettes first. Equipped gear lives outside the pack.
export function pack(s, bag = s.bag) {
  const cells = new Set(),
    positions = [];
  for (const obj of [...bag].sort((a, b) => items[b.id].w * items[b.id].h - items[a.id].w * items[a.id].h)) {
    let { w, h } = items[obj.id],
      placed = false;
    for (let y = 0; y <= rows(s) - h && !placed; y++)
      for (let x = 0; x <= 6 - w && !placed; x++) {
        const tiles = Array.from({ length: w * h }, (_, i) => x + (i % w) + 6 * (y + Math.floor(i / w)));
        if (tiles.some((t) => cells.has(t))) continue;
        tiles.forEach((t) => cells.add(t));
        positions.push({ obj, x, y, w, h });
        placed = true;
      }
    if (!placed) return null;
  }
  return { positions, cells };
}
// Resolve the same destination for a shop preview and a real pickup.
function destination(s, id) {
  const stack = s.bag.find((b) => b.id === id && items[id].slot === 'Potion' && b.n < 9);
  if (stack) return stack;
  const empty = { id, n: 0 };
  return pack(s, [...s.bag, empty]) ? empty : null;
}
export const canAdd = (s, id) => !!destination(s, id);
export function add(s, id) {
  const b = destination(s, id);
  if (!b) return false;
  if (!b.n) s.bag.push(b);
  b.n++;
  return true;
}
export function remove(s, b) {
  if (!--b.n) s.bag.splice(s.bag.indexOf(b), 1);
}
// A tell marks the exact impact point. Strike and leap attacks lock onto
// the paladin's position at windup. Slams are centered on the attacker.
const attacks = {
  slash: { name: 'Slash', reach: 1.34, radius: 0.99, time: 0.58, rest: 1.18, clip: 'attack' },
  bite: {
    name: 'Bite',
    reach: 1.24,
    radius: 0.84,
    time: 0.48,
    rest: 0.87,
    clip: 'bite',
    damage: 0.74,
    speed: 1.14,
  },
  slam: {
    name: 'Slam',
    reach: 1.85,
    radius: 2.12,
    time: 0.92,
    rest: 1.45,
    clip: 'ground_slam',
    heavy: true,
    speed: 0.85,
  },
  leap: { name: 'Pounce', reach: 4.25, radius: 1.16, time: 0.83, rest: 1.38, clip: 'pounce', speed: 1.15 },
  arrow: { name: 'Arrow', reach: 5.1, radius: 0.82, time: 0.84, rest: 1.32, clip: 'shoot', color: 0xffcf76 },
  web: {
    name: 'Silk snare',
    reach: 4.3,
    radius: 1.29,
    time: 1.03,
    rest: 1.8,
    clip: 'attack',
    color: 0xd3ffa6,
    damage: 0.64,
  },
  hex: {
    name: 'Mana leech',
    reach: 4.7,
    radius: 1.14,
    time: 0.99,
    rest: 1.75,
    clip: 'cast',
    color: 0xd37fff,
    damage: 0.79,
  },
  frost: {
    name: 'Ice shard',
    reach: 5.2,
    radius: 1.18,
    time: 1.04,
    rest: 1.8,
    clip: 'cast',
    color: 0x51dcff,
    damage: 0.82,
  },
  spark: {
    name: 'Lightning',
    reach: 4.9,
    radius: 0.98,
    time: 0.74,
    rest: 1.67,
    clip: 'cast',
    color: 0xabb3ff,
  },
  fire: {
    name: 'Fireburst',
    reach: 5.3,
    radius: 1.85,
    time: 1.24,
    rest: 1.9,
    clip: 'cast',
    color: 0xff7327,
    damage: 1.14,
  },
  boss: { name: 'Crush', reach: 2, radius: 2.9, time: 0.88, rest: 1, clip: 'ground_slam' },
};
// Rig, attack, relative vitality, and optional height in metres.
const families = [
  [
    ['crypt-guard', 'slash', 1],
    ['grave-walker', 'bite', 0.86],
    ['gloom-weaver', 'web', 0.79, 0.9],
    ['bone-archer', 'arrow', 0.85],
    ['tomb-wrapped', 'hex', 1.02],
    ['marsh-kobold', 'leap', 0.8],
    ['grave-lord', 'slam', 1.48, 2.3],
    ['barrow-lord', 'boss'],
  ],
  [
    ['rime-thrall', 'slash', 1],
    ['grey-wolf', 'leap', 0.83, 1.13],
    ['ivory-cave-stalker', 'web', 0.85, 0.92],
    ['frost-priest', 'frost', 0.92],
    ['snow-reaver', 'spark', 1.13, 2.1],
    ['moon-hunter', 'bite', 0.97, 2.12],
    ['cairn-golem', 'slam', 1.47, 2.44],
    ['ice-ogre', 'boss'],
  ],
  [
    ['ash-revenant', 'slash', 1],
    ['cinder-hound', 'leap', 0.83, 1.22],
    ['cave-imp', 'hex', 0.83],
    ['flame-adept', 'fire', 0.94],
    ['vesper-fiend', 'spark', 1.07, 2.18],
    ['horned-brute', 'slam', 1.31, 2.3],
    ['ember-ravager', 'slam', 1.45, 2.42],
    ['magma-brute', 'boss'],
  ],
  [
    ['bog-lurker', 'bite', 0.95, 1.55],
    ['fen-lizard', 'leap', 0.87, 1.3],
    ['mire-skimmer', 'web', 0.83, 1.06],
    // This low-slung serpent is already 3.6 m long at its natural height.
    ['grave-hood', 'hex', 0.94, 0.19],
    ['pale-bearer', 'spark', 1.07, 2.1],
    ['stone-watcher', 'slam', 1.39, 2.5],
    ['mire-ogre', 'slam', 1.48, 2.65],
    ['brine-titan', 'boss', 1, 3.3],
  ],
];
// Stable pack sizes and slot IDs preserve in-progress v1 saves.
const packs = [
  [
    [0, 1, 0],
    [1, 5, 3],
    [0, 1, 2],
    [5, 0, 4],
    [6, 1, 3],
  ],
  [
    [0, 1, 3, 0],
    [5, 1, 2, 0],
    [0, 6, 4],
    [1, 5, 3],
    [6, 0, 2],
    [5, 4, 3],
  ],
  [
    [0, 1, 2, 0],
    [1, 5, 3, 0],
    [0, 1, 4, 2],
    [0, 6, 3, 1],
    [1, 5, 2],
    [0, 4, 3],
    [6, 1, 3],
  ],
  [
    [0, 1, 2, 0],
    [3, 5, 1, 0],
    [0, 2, 4, 1],
    [5, 0, 3, 2],
    [6, 1, 4, 0],
    [3, 5, 1, 2],
    [4, 2, 6, 0],
    [5, 3, 6, 1],
  ],
];
// Unaccepted, awaiting turn-in and claimed quests all use the ordinary hunt.
export const questActive = (s, zone = s.zone) => s.q[landQuest(s, zone)] === 1;

export function roster(s) {
  const zone = s.zone;
  const i = zone - 1,
    list = [];
  function spawn(slot, x, z, id = list.length) {
    const [rig, kind, vitality, height] = families[i][slot],
      boss = kind === 'boss',
      move = rig === 'grave-hood' ? { ...attacks[kind], clip: 'strike' } : attacks[kind];
    const hp = boss ? [205, 420, 695, 1080][i] : Math.round([47, 85, 139, 177][i] * vitality);
    list.push({
      id,
      x,
      z,
      rig,
      kind,
      move,
      height,
      boss,
      ranged: !!move.color,
      heavy: !!move.heavy,
      name: boss
        ? quests[landQuest(s)].boss
        : zone === 4
          ? [
              'Bilge Lurker',
              'Reef Stalker',
              'Silt Weaver',
              'Toll Collector',
              'Lantern Wraith',
              'Salt Sentinel',
              'Breakwater Giant',
            ][slot]
          : rig.replaceAll('-', ' ').replace(/\b[a-z]/g, (c) => c.toUpperCase()),
      hp,
      max: hp,
      dmg: boss ? [26, 49, 78, 96][i] : [11, 21, 35, 43][i] * (move.damage ?? 1),
      xp: boss ? [30, 45, 70, 95][i] : [8, 14, 21, 26][i],
      wait: 0.25 + (id % 3) * 0.15,
      ice: 0,
    });
  }
  packs[i].forEach((pack, group) =>
    pack.forEach((slot, n) => {
      let depth = 8 + group * (length(zone) - 20) / (packs[i].length - 1);
      const captainFork = zone === 1 && (group === 2 || group === 4) ? forks[1][group / 2 - 1] : null;
      if (captainFork) depth = (captainFork[0] + captainFork[1]) / 2;
      const z = -depth + [0, 0, -2, 2][n];
      spawn(slot, path(zone, z) + (captainFork ? spur(zone, z) : 0) + [-1.7, 1.7, 0, 0.4][n], z);
    }),
  );
  for (let n = 0; n < extraFoes[i]; n++) {
    const fork = forks[zone][n % forks[zone].length];
    const rank = Math.floor(n / forks[zone].length);
    const z = -(fork[0] + (fork[1] - fork[0]) * [0.37, 0.64, 0.31, 0.70, 0.52][rank]);
    // The captains already hold the grave paths. Their sentries hold the main road.
    const offset = zone === 1 && rank !== 1 ? 0 : spur(zone, z);
    spawn([0, 3, 1, 5, 2, 0, 4][(n + i) % 7],
      path(zone, z) + offset + (rank % 2 ? -1.25 : 1.25), z, extraId + n);
  }
  const z = -length(zone) + 3;
  if (questActive(s) && (zone !== 4 || s.q[4] === 1)) spawn(7, path(zone, z), z, bossIds[i]);
  if (zone === 1 && questActive(s)) {
    captains.forEach((id, j) => {
      const e = list[id];
      e.captain = true;
      if (s.visit?.expedition?.ward && s.visit.expedition.district < 0) {
        e.z = -length(1) + 9 + j * 1.4;
        e.x = path(1, e.z) + [-2, 0, 2][j];
      }
      e.name = ['Captain of Bone', 'Captain of Silk', 'Captain of Dust'][j];
      e.max = e.hp = Math.ceil(e.hp * 1.23);
    });
  }
  return list;
}
// Reinforcements are separate from the ordinary pack IDs and give no farmable loot.
export function raiders(s) {
  if (s.zone !== 3 || !questActive(s)) return [];
  const base = roster(s)[0];
  return Array.from({ length: 4 }, (_, j) => {
    const z = -length(3) + 6 + (j % 2);
    return {
      ...base,
      id: 100 + j,
      raider: true,
      name: 'Gaoler',
      x: path(3, z) + (j % 2 ? 2 : -2),
      z,
      hp: 94,
      max: 94,
      dmg: 27,
      alert: true,
      xp: 0,
    };
  });
}
