import {
  startExpedition,
  expedition,
  inDistrict,
  districtName,
  fieldRoster,
  available,
} from './expeditions.js';
import { crossingAt, selectDistrict } from './trails.js';
import { roadRadius, trailRadius, spur, trailDistance } from './trails.js';
import {
  fork,
  roadLength,
  roadPoint,
  roadAt,
  distanceAlong,
  bearings,
  itinerary,
  restoreRoadPosition,
} from './roads.js';
import * as W from './world.js';
import {
  areas,
  quests,
  shops,
  items,
  ranks,
  level,
  life,
  mana,
  rows,
  defense,
  fresh,
  pack,
  canAdd,
  add,
  remove,
  length,
  path,
  roster,
  questActive,
  questLand,
  landQuest,
  finishers,
  finisherTips,
  newVisit,
  initHunts,
  bossDead,
  bossReady,
  raiders,
  claimChest,
  relics,
} from './data.js';
import { createSounds } from './sounds.js';
import { createGameMusic } from '../music/music-player.js';
import { createDialogue } from './dialogue.js';

const $ = (id) => document.getElementById(id),
  dist = W.dist,
  keys = new Set();
const suggestedRank = [0, 1, 4, 7, 9];
const tracks = [
  'vesper/vesper',
  'vesper/briar-graves',
  'vesper/glass-cloister',
  'vesper/cinder-gaol',
  'vesper/tideglass-abbey',
];
const sounds = createSounds(),
  music = createGameMusic({ track: tracks[0], volume: 0.25 });
const speech = createDialogue($('caption'), sounds, music.music);
const storage = 'vesper-oath.v1';
let s,
  hero,
  enemies = [],
  objects = [],
  panel = '',
  ready = false,
  route = [],
  target,
  selectedFoe,
  active = false;
let combo = 0,
  reserve = [],
  rescue = null,
  trackChest = false;
let cooldown = {},
  meleeResult = '',
  swing,
  dash,
  cast = 0,
  pulse = 0,
  elapsed = 0,
  saved = 0,
  lastToast,
  rangeWarning,
  rotation = -0.38;
let notices = [],
  automatic = false;
try {
  s = JSON.parse(localStorage.getItem(storage));
} catch {}
if (s) {
  $('begin').textContent = 'Continue oath';
  $('new').hidden = false;
}
// Compare only numeric equipment scores. Magic changes how an ability
// works, so a different spell or aura is never marked as an automatic gain.
function gainFor(it) {
  if (it.lv > level(s) || !it.score) return 0;
  return Math.max(0, it.score - items[s.gear[it.slot]].score);
}
function updatePackHint() {
  const improved = s.bag.some((b) => gainFor(items[b.id]) > 0);
  const pack = $('tools').querySelector('[data-key="i"]');
  pack.classList.toggle('hasUpgrade', improved);
  pack.title = improved ? 'Pack · Higher damage or defense available' : 'Pack';
}
function save() {
  if (!s) return;
  updatePackHint();
  try {
    localStorage.setItem(storage, JSON.stringify(s));
  } catch {
    toast('Save unavailable · check browser storage');
  }
  saved = elapsed;
}
function toast(message, foe) {
  rangeWarning = foe;
  $('toast').textContent = message;
  $('toast').style.opacity = 1;
  clearTimeout(lastToast);
  lastToast = setTimeout(() => ($('toast').style.opacity = 0), 2900);
}
function number(p, label, color = '#fff2c7') {
  const hit = typeof label === 'number',
    lootDrop = !hit && !!p.move;
  const node = document.createElement('span');
  node.className = hit ? 'float hit' : lootDrop ? 'float loot' : 'float';
  node.textContent = label;
  node.style.color = color;
  let parent = $('numbers');
  // Ordinary packs can drop several rewards on the same frame.
  // Attach each to its own lethal row so the payout and damage move together.
  const grouped = hit || (lootDrop && !p.boss);
  if (grouped) {
    if (!p.hitRow) {
      p.hitRow = document.createElement('div');
      p.hitRow.className = 'hitRow';
      p.hitRow.hidden = true;
      parent.append(p.hitRow);
    }
    parent = p.hitRow;
  }
  parent.append(node);
  notices.push({
    x: p.x,
    z: p.z,
    t: elapsed,
    victim: grouped ? p : null,
    lootDrop,
    dropSource: lootDrop && !grouped ? p : null,
    node,
    dx: 0,
    dy: 0,
  });
}
// One thumb steers on the battlefield. Other pointers remain free for
// attacks, dodges and draughts. A tap without a drag still picks a route.
let thumb, keyboardBasis;
function releaseThumb() {
  thumb = null;
  $('steer').hidden = true;
}
function stopInput() {
  releaseThumb();
  selectedFoe = null;
  keys.clear();
  keyboardBasis = null;
  route = [];
  target = null;
}
function dialog(type, title, sub, body, wide = false, locked = false) {
  if (type !== 'trade') speech.stop();
  panel = type;
  stopInput();
  $('toast').style.opacity = 0;
  $('modal').hidden = false;
  $('paper').className = wide ? 'wide' : '';
  $('paper').innerHTML =
    (locked ? '' : '<button class="close" aria-label="Close" id="close">×</button>') +
    '<small>' +
    sub +
    '</small><h2>' +
    title +
    '</h2>' +
    body;
  if (!locked) $('close').onclick = close;
}
function close() {
  speech.stop();
  panel = '';
  $('modal').hidden = true;
  $('paper').innerHTML = '';
  stopInput();
  if (ready) {
    save();
    belt();
    draw();
  }
}
function button(text, act, container = $('paper'), primary = true) {
  const b = document.createElement('button');
  b.textContent = text;
  if (primary) b.className = 'primary';
  b.onclick = act;
  container.append(b);
  return b;
}
function begin() {
  sounds.setVolume(s?.effectsVolume ?? 1);
  sounds.unlock();
  s ??= fresh();
  restoreRoadPosition(s);
  initHunts(s);
  // Migrate the one-time weapon grant independently of per-visit kills.
  s.weaponDrops ??= s.kills.map((kills, i) => kills.includes(5) || s.runs[i] > 0);
  if (!s.hp) {
    const camp = expedition(s)?.camp;
    if (camp && camp.district === expedition(s).district) {
      s.x = camp.x;
      s.z = camp.z;
    } else {
      s.zone = 0;
      s.x = 0;
      s.z = 6;
    }
    restore();
  }
  music.selectTrack(tracks[s.zone]);
  music.start();
  $('title').hidden = true;
  load(s.zone, true);
}
$('begin').onclick = begin;
$('new').onclick = () => {
  dialog('new', 'Start again?', 'New campaign', '<p>This replaces the campaign saved in this browser.</p>');
  button('Replace saved campaign', () => {
    s = fresh();
    begin();
  });
};
const chapter = () => s.q.findIndex((q) => q !== 3);
const alive = () => enemies.filter((e) => e.hp > 0);
function restore() {
  s.hp = life(s);
  s.mp = mana(s);
}
function addLabel(a) {
  a.label = document.createElement('div');
  a.label.hidden = true;
  $('labels').append(a.label);
  a.label.onpointerdown = (event) => {
    if (!ready || panel) return;
    if (event.button === 2 && a.hp > 0) spell(a);
    else if (event.button === 0) walkTo(a, a);
  };
  if (a.move) a.label.oncontextmenu = (event) => event.preventDefault();
}

async function load(zone, resume = false) {
  ready = false;
  s.zone = zone;
  document.body.classList.toggle('combat', !!zone);
  if (!resume) {
    s.x = 0;
    s.z = zone ? 0 : -18;
  }
  dialog('loading', areas[zone], 'Crossing the threshold', '<div class="line">✴</div>', false, true);
  $('hud').hidden = true;
  selectDistrict(zone);
  const regular = zone ? roster(s) : [];
  if (inDistrict(s)) selectDistrict(zone, expedition(s).district);
  enemies = inDistrict(s) ? [] : regular.filter((e) => !s.kills[zone - 1].includes(e.id));
  cooldown = {};
  combo = 0;
  rescue = null;
  trackChest = false;
  active = false;
  swing = dash = null;
  cast = 0;
  notices = [];
  $('numbers').replaceChildren();
  s.facing = resume && Number.isFinite(s.facing) ? s.facing : zone || s.z > 0 ? Math.PI : 0;
  try {
    reserve = inDistrict(s) ? fieldRoster(s, regular, questActive(s)) : raiders(s);
    if (zone && !bossReady(s) && enemies.at(-1)?.boss) reserve.push(enemies.pop());
    const result = await W.build(s, [...enemies, ...reserve], s.facing);
    hero = result.hero;
    objects = result.interact;
    $('labels').replaceChildren();
    $('links').replaceChildren();
    for (const a of reserve) {
      a.actor.dormant = true;
      a.actor.model.visible = a.actor.shadow.visible = false;
    }
    for (const a of [...objects, ...enemies]) addLabel(a);
    if (zone) refreshLand(false);
    music.selectTrack(tracks[zone]);
    W.tick(0.01, s, enemies, active, s.facing);
    $('area').textContent = inDistrict(s) ? districtName(s) : areas[zone];
    $('hud').hidden = false;
    ready = true;
    close();
    if (!s.intro) {
      help(true);
      s.intro = true;
      save();
    } else if (inDistrict(s)) toast(districtName(s) + ' · J to choose a trail');
    else if (zone && !resume)
      toast(s.dodgeOnly ? 'Dash on gold' : 'On gold · Stand to parry or move to dash');
  } catch (error) {
    console.error(error);
    dialog('error', 'Could not load ' + areas[zone], 'Asset error', '<p id="error"></p>', false, true);
    $('error').textContent = error.message;
    button('Reload save', () => location.reload());
  }
}
function help(intro = false) {
  dialog(
    'pause',
    intro ? 'Your oath begins' : 'Rest a moment',
    intro ? 'Town of Vesper' : 'Paused',
    `
 <div class="commands detail"><kbd>WASD</kbd> / arrows or tap ground to move<br>
 <kbd>E</kbd> or tap a person or gate to approach and use<br>
 Hold <kbd>Space</kbd> or Strike · tap a foe or bar to mark and pursue<br>
 <kbd>Shift</kbd> or tap Parry / Dash · scroll to zoom<br>
 <kbd>1</kbd> life · <kbd>2</kbd> mana · <kbd>I</kbd> pack · <kbd>J</kbd> quests<br>
 <kbd>3</kbd> ${s.gear.Spell === 'p3' ? 'Flame bomb · 5m around you' : 'cast at ◆ or nearest'} · <kbd>4</kbd> toggle aura</div>
 <p class="detail">${s.gear.Spell === 'p3' ? 'Right-click to blast around you. No mark needed.' : 'Right-click a foe or its bar to cast.'} Tap then release ground to move, aim Dash and clear ◆.<br>
 Tap any belt icon to use it. ${s.gear.Spell === 'p3' ? 'Drag to steer and tap Cast with your other thumb.' : 'Tap a foe to mark ◆, then drag to steer and tap Cast with your other thumb.'}</p>
 <p class="detail dodgeTip">⚠ Leave red rings or press <b>Shift on gold</b>.<br>
 ${s.dodgeOnly ? 'Dash even when standing still.' : 'Move to dash. Stand still to parry, then Strike within 3s to stagger.'}<br>
 Land three strikes for <b>${finishers[items[s.gear.Weapon].icon]}</b>. Miss or wait 3s to reset.</p>
 <p class="muted">Follow the gold diamond. Clear all regular foes for a chest. They return on every visit.</p>`,
  );
  button(intro ? 'Meet Aldous' : 'Resume', close);
  if (!intro) {
    const mix = document.createElement('label');
    mix.className = 'effectsMix';
    mix.innerHTML = 'Effects volume <input type="range" min="0" max="1" step=".01">';
    const slider = mix.querySelector('input');
    slider.value = sounds.volume;
    slider.oninput = () => sounds.setVolume((s.effectsVolume = +slider.value));
    slider.onchange = () => {
      save();
      sounds.play('hit', items[s.gear.Weapon].icon, { kind: 'slash' });
    };
    $('paper').append(mix);
    const setting = document.createElement('label');
    setting.className = 'detail';
    setting.innerHTML = '<input id="dodgeOnly" type="checkbox"> Always dash, even when standing still';
    $('paper').append(setting);
    $('dodgeOnly').checked = !!s.dodgeOnly;
    $('dodgeOnly').onchange = (e) => {
      s.dodgeOnly = e.target.checked;
      save();
      help();
    };
    const footer = document.createElement('p');
    $('paper').append(footer);
    button(
      sounds.muted ? 'Sound off' : 'Sound on',
      () => {
        mute();
        help();
      },
      footer,
      false,
    );
    if (s.zone) button('Recall to town', () => load(0), footer, false);
    button(
      'Title',
      () => {
        save();
        location.reload();
      },
      footer,
      false,
    );
  }
}
function mute() {
  music.setMuted(sounds.toggleMute());
  speech.mute();
}
function journal() {
  const current = chapter();
  function entry(q, i) {
    const status =
      s.q[i] === 3 ? 'Fulfilled' : i !== current ? 'Sealed' : ['Available', 'Active', 'Report back'][s.q[i]];
    return `<article class="oathEntry"><small>${areas[questLand(i)]} · ${status}</small>
      <strong>${q.name}</strong><span class="detail">${q.giver} · ${q.stages}</span></article>`;
  }
  dialog(
    'journal',
    'Book of oaths',
    'Quest journal',
    current >= 0 ? entry(quests[current], current) : '<p>All five oaths fulfilled.</p>',
  );
  const stage = objective().aim;
  if (inDistrict(s)) {
    const f = expedition(s);
    const detail = document.createElement('p');
    detail.className = 'detail';
    detail.textContent = districtName(s) + ' · ' + (f.ward ? f.ward + ' ward · ' : '') + 'Choose a trail';
    $('paper').append(detail);
    for (const a of objects.filter((o) => o.fieldSite != null && fieldOpen(o))) {
      button(a.name + ' · ' + a.action, () => {
        close();
        f.track = a.fieldSite;
        walkTo(a, a);
      }).classList.add('trailRoute');
      const hint = document.createElement('p');
      hint.className = 'detail trailHint';
      hint.textContent = a.hint;
      $('paper').append(hint);
    }
    if (f.seals[f.district] & 4)
      button('Walk to onward passage', () => {
        const a = objects.find((o) => o.passage);
        close();
        walkTo(a, a);
      });
    if (f.district === 0 && s.waystones?.[s.zone])
      button('Use discovered sanctuary waystone', () => travelDistrict(-1));
  }
  if (rescue?.refuge)
    button('Walk with the keeper', () => {
      close();
      walkTo(stage, stage.move ? stage : null);
    });
  if (!inDistrict(s) && s.zone && !rescue && stage && !stage.chest) {
    button(
      stage.beacon
        ? 'Walk to beacon'
        : stage.seal
          ? 'Walk to seal'
          : stage.move
            ? 'Approach ' + stage.name
            : 'Walk to far exit',
      () => {
        close();
        walkTo(stage, stage.move ? null : stage);
      },
    );
  }
  if (
    s.zone &&
    !s.visit.chest &&
    !inDistrict(s) &&
    !rescue &&
    (questActive(s) ||
      (s.q[landQuest(s)] === 2 && (bossDead(s) || (s.zone === 4 && s.abbeyLights === 7))) ||
      !regulars().length)
  ) {
    const remaining = regulars().length;
    button(
      remaining ? (trackChest ? 'Track oath' : 'Track chest · ' + remaining + ' foes') : 'Walk to chest',
      () => {
        const chest = objects.find((a) => a.chest);
        trackChest = !trackChest;
        close();
        if (chest) walkTo(chest, chest);
      },
    );
  }
  if (!s.zone) {
    const aim = objective().aim;
    if (aim)
      button('Walk to ' + aim.name, () => {
        close();
        walkTo(aim, aim);
      });
    const links = document.createElement('div');
    links.className = 'vendors';
    $('paper').append(links);
    for (const a of objects.filter((a) => a.shop != null))
      button(
        a.job,
        () => {
          close();
          walkTo(a, a);
        },
        links,
        false,
      );
  }
  const history = document.createElement('details');
  history.className = 'oathHistory';
  history.innerHTML =
    '<summary>Campaign oaths · ' +
    s.q.filter((q) => q === 3).length +
    ' / ' +
    quests.length +
    ' fulfilled</summary>' +
    quests.map((q, i) => (i === current ? '' : entry(q, i))).join('') +
    '<p class="detail">Every gate is open for hunting. Accept an oath to encounter its targets. Recall returns you to Vesper.</p>';
  $('paper').append(history);
  const page = document.createElement('section');
  page.className = 'treasures';
  page.innerHTML =
    '<small>Hunt treasures</small><p class="detail">Clear every regular foe for a chest near the far exit. Each chest has a 1 in 3 chance of a rare find, guaranteed after two misses in that land.</p>';
  $('paper').append(page);
  for (const [i, id] of relics.entries()) {
    const it = items[id],
      r = s.treasures[i];
    const row = document.createElement('div');
    row.innerHTML =
      icon(it) +
      `<div><small>${areas[i + 1]} · ${r.found ? 'Discovered' : 'Undiscovered'}</small>
    <strong>${it.name}</strong><span class="detail">${it.desc} · ${r.misses === 2 ? 'Next chest guaranteed' : 'Guaranteed within ' + (3 - r.misses) + ' chests'}</span></div>`;
    page.append(row);
    if (r.pending)
      button(
        'Collect ' + it.name + ' × ' + r.pending,
        () => {
          if (!add(s, id)) return toast('Make room in your pack first');
          r.pending--;
          save();
          journal();
        },
        page,
      );
  }
}
function gain(xp) {
  const before = level(s);
  s.xp += xp;
  if (level(s) > before) {
    s.hp = Math.min(life(s), s.hp + 32);
    s.mp = Math.min(mana(s), s.mp + 24);
    W.wave(s, 0xffdf62, 3);
    sounds.stinger();
    toast('Level ' + level(s) + ' · New gear unlocked' + (level(s) % 2 ? ' · Pack expanded' : ''));
  }
}
function quest(i) {
  const q = quests[i],
    status = s.q[i],
    locked = status === 0 && chapter() !== i;
  dialog(
    'talk',
    q.name,
    q.giver + ' · ' + q.job,
    `
 <div class="questArt ${i >= 3 ? 'tideArt' : ''}" style="--pos:${['0 19%', '100% 19%', '0 87%', '100% 19%', '100% 19%'][i]}"></div>
 <p id="quote"></p>
 <div class="detail">${areas[questLand(i)]} · ${q.stages}</div>
 <p class="reward">${q.gold} gold &nbsp; ◆ &nbsp; ${q.xp} XP</p>`,
  );
  speech.panel(q.giver.toLowerCase() + '_' + (locked ? 'locked' : ['offer', 'hunt', 'end', 'end'][status]));
  if (!status && !locked)
    button('Accept oath', () => {
      s.q[i] = 1;
      sounds.pickup();
      close();
      toast('Leave by the north gate');
    });
  else if (status === 2)
    button('Claim reward', () => {
      s.q[i] = 3;
      s.gold += q.gold;
      gain(q.xp);
      restore();
      sounds.stinger();
      close();
      if (i === 2 || i === 4) {
        dialog(
          'win',
          i === 4 ? 'The sea falls quiet' : 'The bell rings again',
          i === 4 ? 'All five oaths fulfilled' : 'Vesper’s bell restored',
          (i === 4
            ? '<p>On the quay, the tide slips below the harbour steps. The first fishing boat puts out under three steady lights.</p><p class="reward">Level '
            : '<p>At dawn, every door in Vesper opens to the sound of the bell. The living answer. The dead are still.</p><p class="reward">Level ') +
            level(s) +
            ' · ' +
            s.xp +
            ' XP</p><p class="muted">' +
            (i === 2
              ? 'Meet Ewa at the north market for the passage to Tideglass.'
              : 'Revisit the gates to hunt for more equipment.') +
            '</p>',
        );
        button('Stay in Vesper', close);
      } else toast('Oath fulfilled · Level ' + level(s) + ' · Life and mana restored');
    });
  else button(status === 3 ? 'Oath fulfilled' : 'Farewell', close);
}
function beaconGuards(a) {
  return alive().filter((e) => dist(a, e) < 5.8).length;
}
function fieldOpen(a) {
  return available(s, a.fieldSite, questActive(s));
}
function fieldGuards(a) {
  return alive().filter((e) => e.field === a.fieldSite);
}
function fieldAim() {
  const f = expedition(s);
  if (f.seals[f.district] & 4) return objects.find((o) => o.passage);
  const sites = objects.filter((a) => a.fieldSite != null && fieldOpen(a));
  const tideDoor =
    s.zone === 4 && s.q[4] === 1 && f.district === 1 && f.seals[1] & 8
      ? sites.find((a) => a.fieldSite === 2)
      : null;
  const litVestry = s.zone === 4 && s.q[4] === 1 && f.district === 0 && s.abbeyLights & 2;
  const mandatory = litVestry ? sites.filter((a) => a.fieldSite !== 1) : sites;
  const a = sites.find((a) => a.fieldSite === f.track) ?? tideDoor ?? nearest(s, mandatory);
  if (!a) return objects.find((o) => o.passage);
  const foe = nearest(s, fieldGuards(a));
  return foe && dist(s, a) < 13 ? foe : a;
}
function refreshField() {
  for (const e of reserve.filter((e) => e.patrol != null)) awaken(e);
  for (const a of objects.filter((a) => a.fieldSite != null)) {
    const done = expedition(s).seals[expedition(s).district] & a.bit;
    a.ring.visible = !done;
    if (!fieldOpen(a) || fieldGuards(a).length) continue;
    const next = reserve.filter((e) => e.field === a.fieldSite);
    if (!next.length) continue;
    const wave = Math.min(...next.map((e) => e.wave));
    for (const e of next.filter((e) => e.wave === wave)) awaken(e);
  }
}
function travelDistrict(index) {
  const f = expedition(s);
  f.district = index;
  f.camp = { district: index, x: 0, z: 0 };
  delete f.track;
  s.x = 0;
  s.z = 0;
  s.facing = Math.PI;
  if (index < 0) {
    if (questActive(s) && s.zone === 1 && f.ward) {
      const captain = f.ward === 'bone' ? 2 : 8;
      if (!s.kills[0].includes(captain)) s.kills[0].push(captain);
    }
    s.waystones ??= {};
    s.waystones[s.zone] = true;
  }
  save();
  return load(s.zone, true);
}
function takeDraughts(id, count) {
  for (let n = 0; n < count; n++) {
    if (!add(s, id)) {
      const key = id === 'red' ? 'hp' : 'mp';
      s[key] = key === 'hp' ? life(s) : mana(s);
      s.gold += items[id].sell;
    }
  }
}
function finishSite(a) {
  const f = expedition(s);
  f.seals[f.district] |= a.bit;
  f.camp = { district: f.district, x: a.x, z: a.z + 1 };
  delete f.track;
  if (s.zone === 3 && f.district === 1 && a.fieldSite < 2 && !f.escape) f.escape = a.rule;
  if (['west', 'east'].includes(a.rule)) f.bells |= a.bit;
  if (['reef', 'wraith', 'causeway'].includes(a.rule)) f.ferries |= a.bit;
  if (a.fieldSite < 2 && (s.zone === 2 || s.zone === 4)) W.openBridge(a.z);
  if (a.wall) a.wall.visible = false;
  s.hp = Math.min(life(s), s.hp + Math.ceil(life(s) * 0.34));
  s.mp = Math.min(mana(s), s.mp + Math.ceil(mana(s) * 0.55));
  W.wave(a, 0xffdf88, 4);
  sounds.stinger();
  refreshField();
  save();
  let result = a.name + ' secured · Life and mana restored';
  if (a.rule === f.ward)
    result = f.ward === 'bone' ? 'Bone ward · Arrow damage halved' : 'Silk ward · Immune to web slows';
  if (
    (a.rule === 'gallery' && s.zone === 2) ||
    a.rule === 'lure' ||
    a.rule === 'reef' ||
    a.rule === 'causeway'
  )
    result = 'Crossing opened · Use the lit marker to cross';
  if (a.rule === 'clue') result = 'Two trails · Open J to choose bone arrows or silk';
  if (a.rule === 'wraith') result = 'Lantern lit · Wraiths exposed to double damage';
  if (a.rule === 'west' || a.rule === 'east') result = 'Bell muffled · Fewer breaking waves';
  if (a.rule !== 'reward') return toast(result);
  chooseSupplies();
}
function chooseSupplies() {
  const f = expedition(s);
  dialog(
    'supplies',
    'Recovered supplies',
    districtName(s),
    '<p>Take three draughts for the final approach. Surplus supplies restore that reserve and sell for gold.</p>',
    false,
    true,
  );
  for (const [id, label] of [
    ['red', 'Take life draughts'],
    ['blue', 'Take mana draughts'],
  ])
    button(label, () => {
      takeDraughts(id, 3);
      f.reward = id;
      close();
    });
}
function fieldPassage() {
  const f = expedition(s);
  if (!(f.seals[f.district] & 4)) return toast('Secure the pass watch first · J for routes');
  if (f.district === 0) return travelDistrict(1);
  if (f.district === 2) {
    const cache = objects.find((o) => o.rule === 'reward');
    if (cache && !f.reward) return chooseSupplies();
    return travelDistrict(-1);
  }
  dialog(
    'passage',
    'At the fork',
    districtName(s),
    '<p>The main trail leads to the sanctuary. A side trail leads to a cache of life or mana draughts.</p>',
  );
  button('Enter the sanctuary', () => travelDistrict(-1));
  button('Follow the supply trail', () => travelDistrict(2));
}
function useFieldSite(a) {
  const f = expedition(s),
    done = f.seals[f.district] & a.bit;
  if (done) {
    if (s.zone === 2 || (s.zone === 4 && f.ferries)) {
      const other = objects.find((o) => o.fieldSite === (a.fieldSite === 0 ? 1 : 0));
      s.x = other.x;
      s.z = other.z + 1.3;
      W.bound(s);
      save();
      return toast('Crossed to ' + other.name);
    }
    return toast(a.name + ' secured');
  }
  if (!fieldOpen(a)) return toast('Choose an open route in the journal');
  f.track = a.fieldSite;
  const e = nearest(s, fieldGuards(a));
  if (e) {
    toast(a.hint);
    walkTo(e, e);
    return;
  }
  if (a.wall?.visible && !a.maul) {
    a.maul = true;
    a.action = 'Swing the fallen maul';
    W.flash(a, 0x8cecff);
    return toast('Golem’s maul taken · Use the ice wall to shatter it');
  }
  if (a.rule === 'mirror') {
    const dawn = f.district === 0;
    dialog('mirror', a.name, 'The silvering wheel', '<p>' + a.hint + '</p>');
    for (const [sun, label] of [
      [true, 'Dawn window · sunburst'],
      [false, 'Night window · crescent'],
    ])
      button(label, () => {
        close();
        W.lightning(a, { x: a.x + (sun ? 3 : -3), z: a.z - 3 }, 0xafffff);
        if (sun === dawn) finishSite(a);
        else toast('The beam misses the lock · Read the lens stand');
      });
    return;
  }
  finishSite(a);
}

function interact(a) {
  if (!a || dist(s, a) > 2.1) return;
  stopInput();
  if (!s.zone && a.actor) {
    s.facing = Math.atan2(a.x - s.x, a.z - s.z);
    hero.play('idle');
  }
  if (a.sign) {
    dialog(
      'roads',
      'The four roads',
      'Vesper · North gate',
      `<p>Each portal is ${roadLength} m from the fork. Choose a road to walk it. Steer to cancel.</p>`,
    );
    for (const gate of objects.filter((o) => o.dest > 0)) {
      const choice = button(bearings[gate.dest] + '  ·  ' + name(gate), () => {
        close();
        walkTo(gate, gate);
      });
      choice.classList.add('roadChoice');
      const rank = document.createElement('small');
      rank.textContent = 'Suggested level ' + suggestedRank[gate.dest];
      choice.append(rank);
    }
    return;
  }
  if (a.fieldSite != null) return useFieldSite(a);
  if (a.passage) return fieldPassage();
  if (a.keeper) {
    dialog('talk', 'The bell keeper', 'Vesper', '<p id="quote"></p>');
    speech.panel('keeper_home');
    button('Farewell', close);
    return;
  }
  if (a.quest != null) return quest(a.quest);
  if (a.shop != null) {
    speech.greet(a, elapsed);
    return trade(a.shop);
  }
  if (a.dest === 0) return load(0);
  if (a.dest) {
    const i = a.dest - 1;
    // Crossing a town gate starts a new hunt. Resume bypasses this block.
    if (s.kills[i].length) s.runs[i]++;
    s.kills[i] = [];
    s.visit = { ...newVisit(), expedition: startExpedition(s, a.dest) };
    return load(a.dest);
  }
  if (a.chest) {
    const reward = claimChest(s);
    if (!reward) return;
    removeProp(a);
    trackChest = false;
    W.flash(a, 0xffce76, 3);
    save();
    sounds.stinger();
    const prize = reward.id && items[reward.id];
    dialog(
      'chest',
      'Spoils of the hunt',
      areas[s.zone],
      `<p class="reward">+ ${reward.gold} gold</p>` +
        (prize
          ? `<p class="rarePrize">✦ ${prize.name} · Lv ${prize.lv}</p><p>${prize.desc}</p><p class="muted">${reward.stored ? 'Pack full. Collect this treasure in your journal.' : 'Added to your pack and journal.'}</p>`
          : `<p>${s.treasures[s.zone - 1].misses === 2 ? 'Next chest guaranteed.' : 'Rare find guaranteed within two more chests here.'}</p>`),
    );
    button('Continue', close);
    return;
  }
  if (a.beacon) {
    const guards = beaconGuards(a);
    if (guards)
      return toast('Clear the beacon · ' + guards + (guards === 1 ? ' guard nearby' : ' guards nearby'));
    s.abbeyLights |= a.beacon;
    W.openBridge(a.z);
    a.flame.visible = true;
    a.label.remove();
    objects.splice(objects.indexOf(a), 1);
    W.wave(a, 0xffca72, 3);
    sounds.play('beacon', Math.log2(a.beacon), a, s);
    if (s.abbeyLights === 7) {
      s.q[3] = 2;
      toast('Three lights burn · Return to Ewa');
    } else toast('Beacon lit · Follow the gold diamond');
    save();
    return;
  }
  if (a.seal) {
    s.visit.seals |= a.seal;
    W.openBridge(a.z);
    removeProp(a);
    sounds.play('spell', 1, a, s);
    W.wave(a, 0x7becff, 2.95);
    W.flash(a, 0xafffff, 3);
    toast('Seal broken · One remains');
    refreshLand();
    save();
    return;
  }
  if (a.goal) {
    if (!questActive(s)) return load(0);
    if (rescue) return;
    if (s.zone === 4 && s.q[3] === 1) return toast(quests[3].stages);
    if (!bossDead(s)) return toast(quests[landQuest(s)].stages);
    if (s.zone === 3) return startRescue(a);
    completeGoal(a);
  }
}

const regulars = () => alive().filter((e) => !e.boss && !e.raider);

function removeProp(a) {
  a.prop.removeFromParent();
  a.label.remove();
  objects.splice(objects.indexOf(a), 1);
}
function awaken(e) {
  reserve.splice(reserve.indexOf(e), 1);
  enemies.push(e);
  e.actor.dormant = false;
  addLabel(e);
  W.wave(e, 0xffc073, 2.2);
  W.flash(e, 0xffbd67, 3);
}
function refreshLand(announce = true) {
  if (inDistrict(s)) return refreshField();
  const boss = reserve.find((e) => e.boss);
  if (boss && bossReady(s)) {
    awaken(boss);
    if (announce) {
      toast(boss.name + ' awakens');
      sounds.play('warn', 'boss');
    }
  }
  if (!regulars().length && !s.visit.chest && !objects.some((a) => a.chest)) {
    const chest = W.treasurePoint();
    objects.push(chest);
    addLabel(chest);
    if (announce) toast('Bonus chest unlocked · Near the far exit');
  }
}
function completeGoal(a) {
  s.q[landQuest(s)] = 2;
  a.relic?.removeFromParent();
  a.actor?.model.removeFromParent();
  a.actor?.shadow.removeFromParent();
  delete a.relic;
  delete a.actor;
  a.name = 'Return to Vesper';
  sounds.stinger();
  W.wave(a, 0xffdd44, 4);
  save();
  dialog(
    'goal',
    s.zone === 4 ? 'Tide bell recovered' : s.zone === 2 ? 'Dawn Bell recovered' : 'Keeper freed',
    areas[s.zone],
    (s.zone === 4
      ? '<p>Seawater trickles from the cracked bronze. Take the bell home to Oren.</p>'
      : s.zone === 2
        ? '<p>The silver is cold, but the clapper still swings.</p>'
        : '<p id="quote"></p>') +
      (!s.visit.chest
        ? `<p class="muted">${regulars().length ? 'Stay and clear the remaining foes for a chest.' : 'Your bonus chest is near the far exit.'}</p>`
        : ''),
  );
  if (s.zone === 3) speech.panel('keeper_freed');
  button('Return to Vesper', () => load(0));
  button(
    'Stay in the land',
    () => {
      trackChest = !s.visit.chest;
      close();
    },
    $('paper'),
    false,
  );
}

function startRescue(goal) {
  rescue = { goal, hp: 100, time: 15, second: false };
  goal.relic.visible = false;
  goal.name = 'Defend the keeper';
  W.wave(goal, 0xffd356, 3);
  goal.actor.play(goal.actor.has('cast') ? 'cast' : 'idle');
  const escape = expedition(s)?.escape;
  if (escape) {
    const z = -length(3) + (escape === 'vent' ? 38 : 32);
    rescue.refuge = { x: path(3, z) + (escape === 'vent' ? spur(3, z) : 0), z, name: 'Reach the sally port' };
    rescue.steps = W.huntRoute(goal, rescue.refuge);
    rescue.shelters = W.keeperShelters(goal, rescue.refuge, escape === 'vent');
    W.escapePortal(rescue.refuge, 1);
    if (escape === 'caller' && reserve[0]) reserve[0].name = 'Gaol watchcaller';
    toast('Escort the keeper · Clear the path and stay within 7 m');
  } else toast('Defend for 15s · Strike gaolers to draw them away');
  for (const e of reserve.slice(0, escape === 'vent' ? 1 : 2)) awaken(e);
  sounds.play('warn', 'boss');
}
function rescueTick(dt) {
  if (!rescue) return;
  const r = rescue;
  if (r.hp <= 0) {
    dialog(
      'retry',
      'The portal collapsed',
      'The last keeper',
      '<p>The keeper took shelter. You still have the key. Reopen the cage and strike the gaolers to draw them away.</p>',
      false,
      true,
    );
    button('Try again', () => load(3, true));
    return;
  }
  if (r.refuge) {
    const keeper = r.goal;
    if (
      expedition(s).escape === 'caller' &&
      !r.second &&
      enemies.some((e) => e.name === 'Gaol watchcaller' && e.hp > 0)
    ) {
      r.time -= dt;
      if (r.time < 8) {
        r.second = true;
        for (const e of [...reserve]) awaken(e);
        toast('The watchcaller calls relief');
      }
    }
    if (expedition(s).escape === 'vent' && !(cooldown.vent > 0)) {
      const p = { x: s.x, z: s.z };
      W.meteor(
        p,
        1.45,
        0xff7925,
        () => dist(s, p) < 1.5,
        () => {
          if (dist(s, p) < 1.5) hurt({ dmg: 16 });
        },
      );
      cooldown.vent = 5.2;
    }
    const fighting = alive().some((e) => dist(e, keeper) < 5.5 && e.alert);
    let next;
    if (fighting) {
      const shelter = nearest(keeper, r.shelters);
      r.covered = dist(keeper, shelter) < 0.45;
      if (r.covered) {
        keeper.actor.play('idle');
        return;
      }
      next = shelter;
      r.retreating = true;
    } else {
      r.covered = false;
      if (dist(s, keeper) > 7) {
        keeper.actor.play('idle');
        return;
      }
      if (r.retreating) {
        r.steps = W.huntRoute(keeper, r.refuge);
        r.retreating = false;
      }
      next = r.steps[0];
    }
    if (!next) {
      keeper.ring.position.set(keeper.x, W.height(keeper.x, keeper.z) + 0.1, keeper.z);
      rescue = null;
      completeGoal(keeper);
      return;
    }
    const yaw = angle(keeper, next),
      pace = Math.min(dt * 2.65, dist(keeper, next));
    keeper.x += Math.sin(yaw) * pace;
    keeper.z += Math.cos(yaw) * pace;
    keeper.actor.model.position.set(keeper.x, W.height(keeper.x, keeper.z), keeper.z);
    keeper.actor.model.rotation.y = yaw;
    keeper.actor.shadow.position.set(keeper.x, W.height(keeper.x, keeper.z) + 0.04, keeper.z);
    keeper.actor.play('run', { speed: 0.72 });
    if (!fighting && dist(keeper, next) < 0.13) r.steps.shift();
    return;
  }
  const before = Math.ceil(r.time);
  if (dist(s, r.goal) < 11) r.time -= dt;
  W.escapePortal(r.goal, 1 - r.time / 15);
  if (Math.ceil(r.time) < before) W.wave(r.goal, 0x81daff, 2);
  if (!r.second && r.time <= 8) {
    r.second = true;
    for (const e of [...reserve]) awaken(e);
    toast('More gaolers · Protect the keeper');
  }
  if (r.time <= 0) {
    for (const e of alive().filter((e) => e.raider)) wound(e, e.hp);
    rescue = null;
    completeGoal(r.goal);
  }
}

// The original and coastal atlases share a 4-by-4 grid. Weapon family remains independent of its artwork.
const coastalIcons = {
  w10: 0,
  w11: 1,
  w12: 2,
  w13: 3,
  s5: 4,
  s6: 5,
  b5: 6,
  b6: 7,
  h5: 8,
  h6: 9,
  tideward: 10,
  p5: 12,
  p6: 13,
  a5: 14,
  a6: 15,
};
function icon(it) {
  const coastal = coastalIcons[it?.id];
  const n = coastal ?? it?.icon ?? 15;
  return `<i class="icon${coastal !== undefined ? ' coastal' : ''}" style="--x:${((n % 4) * 100) / 3}%;--y:${(Math.floor(n / 4) * 100) / 3}%"></i>`;
}
const count = (id) => s.bag.reduce((n, b) => n + (b.id === id ? b.n : 0), 0);
const wallet = () => s.gold + ' gold';
function spellDamage(k) {
  return [31, 18, 28, 34, 47, 31, 61][k] + level(s) * 5;
}
function gearStats(it) {
  if (it.slot === 'Spell') return { damage: spellDamage(+it.id[1]), mana: it.mana };
  if (it.slot === 'Aura') return { 'mana/s': it.mana };
  return it.slot === 'Weapon' ? { damage: it.score } : { defense: it.score };
}
function describeGear(it, equipped) {
  const current = equipped && gearStats(equipped);
  const stats = Object.entries(gearStats(it)).map(([unit, value]) => {
    let delta = '';
    if (current) {
      const diff = value - current[unit];
      const gain = unit.startsWith('mana') ? -diff : diff;
      delta = ` <b class="${gain > 0 ? 'gain' : gain < 0 ? 'loss' : 'same'}">${diff >= 0 ? '+' : ''}${diff}</b>`;
    }
    return `<div class="gearStat">${value} ${unit}${delta}</div>`;
  });
  const desc = it.id === 'a2' ? `Burn nearby foes · ${8 + 2 * level(s)} damage/s` : it.desc;
  return `<div class="gearItem">
    <small>${current ? 'Selected' : 'Equipped'} · Lv ${it.lv}</small>
    <strong>${it.name}</strong>${stats.join('')}<div class="detail">${desc}${it.slot === 'Weapon' ? '<br>Third hit · ' + finisherTips[it.icon] : ''}</div>
  </div>`;
}
function detail(b, it, label, doIt, disabled = false, note = '') {
  document.querySelector('.selected')?.classList.remove('selected');
  b.classList.add('selected');
  const box = $('info');
  const equipped = items[s.gear[it.slot]];
  box.classList.toggle('comparison', !!(equipped && label));
  box.innerHTML = equipped
    ? describeGear(equipped) + (label ? describeGear(it, equipped) : '')
    : `<strong>${it.name}</strong><span class="detail">Lv ${it.lv} · ${it.desc}</span>`;
  if (label) {
    const controls = document.createElement('div');
    controls.className = 'itemAction';
    if (equipped) box.append(controls);
    else box.prepend(controls);
    const action = button(label, doIt, controls);
    action.disabled = disabled;
    if (note) controls.insertAdjacentHTML('beforeend', `<span class="price">${note}</span>`);
  }
  // The sticky comparison can grow over the tile that opened it.
  const overlap = b.getBoundingClientRect().bottom + 5 - box.getBoundingClientRect().top;
  if (overlap > 0) $('paper').scrollTop += overlap;
}
function inventory() {
  const { positions, cells } = pack(s);
  dialog(
    'pack',
    'Arms & relics',
    'Paladin · Level ' + level(s) + ' · ' + wallet(),
    `
 <div class="columns"><section><small>Equipped · ${items[s.gear.Weapon].score} damage · ${defense(s)} defense</small>
 <div class="equipment"><div id="left"></div><canvas id="portrait" width="320" height="400" title="Tap to rotate"></canvas><div id="right"></div></div></section>
 <section><small>Pack · ${cells.size} / ${rows(s) * 6} spaces</small><div class="grid" id="grid" style="--rows:${rows(s)}"></div></section></div>
 <div class="info" id="info" aria-live="polite">${s.bag.some((b) => gainFor(items[b.id]) > 0) ? '<span class="readyGain">▲ Higher damage or defense</span> · Select to compare.' : 'Select an item to compare or equip it.'}<br><span class="muted">Tap the paladin to turn. Sell spare items to Mara.</span></div>`,
    true,
  );
  function tile(container, id, slot, n = 1) {
    const it = items[id],
      b = button('', null, container, false);
    b.className = it.rare ? 'tile rare' : 'tile';
    b.title = it.name;
    if (it.score)
      b.style.setProperty(
        '--tint',
        ['#69635b', '#ad7655', '#5a9bb9', '#9b77aa', '#ddb065'][Math.floor((it.lv - 1) / 2)],
      );
    b.innerHTML =
      icon(it) + '<small>' + (slot || 'L' + it.lv) + '</small>' + (n > 1 ? '<b>' + n + '</b>' : '');
    return b;
  }
  for (const [i, slot] of ['Weapon', 'Armor', 'Spell', 'Shield', 'Helmet', 'Aura'].entries()) {
    const id = s.gear[slot],
      b = tile($(i < 3 ? 'left' : 'right'), id, slot);
    b.onclick = () => detail(b, items[id]);
  }
  for (const { obj, x, y, w, h } of positions) {
    const it = items[obj.id],
      b = tile($('grid'), obj.id, '', obj.n);
    b.style.gridArea = [y + 1, x + 1, 'span ' + h, 'span ' + w].join('/');
    const locked = level(s) < it.lv;
    const gain = gainFor(it);
    const hint = gain ? '+' + gain + (it.slot === 'Weapon' ? ' damage' : ' defense') : '';
    b.classList.toggle('locked', locked);
    if (gain) b.dataset.gain = '▲' + gain;
    b.setAttribute(
      'aria-label',
      [it.name, locked ? 'Needs level ' + it.lv : hint].filter(Boolean).join(' · '),
    );
    b.onclick = () =>
      detail(
        b,
        it,
        locked ? 'Needs Lv ' + it.lv : it.slot === 'Potion' ? 'Drink' : 'Equip',
        async () => {
          if (it.slot === 'Potion') {
            if (drink(it.id)) inventory();
            return;
          }
          const old = s.gear[it.slot],
            gear = { ...s.gear, [it.slot]: it.id };
          panel = 'equipping';
          $('paper').inert = true;
          try {
            await W.equip(gear);
            obj.id = old;
            s.gear = gear;
            active = false;
            combo = 0;
            cooldown.counter = 0;
            cooldown.guard = 0;
            swing = null;
            cast = 0;
            hero.play('idle', { fade: 0 });
            hero.update(0.01);
            sounds.clang();
            save();
          } catch (error) {
            toast('Equipment could not load');
            console.error(error);
          }
          $('paper').inert = false;
          inventory();
        },
        locked,
      );
  }
  for (let k = cells.size; k < 6 * rows(s); k++)
    $('grid').insertAdjacentHTML('beforeend', '<div class="space"></div>');
  const preview = () => {
    W.portrait($('portrait'), rotation);
    W.render(s);
  };
  $('portrait').onclick = () => {
    rotation += Math.PI / 2;
    preview();
  };
  preview();
}
function showStockRange() {
  const list = $('stock');
  if (!list || list.scrollHeight <= list.clientHeight + 1) {
    if (list) $('stockRange').hidden = true;
    return;
  }
  const bounds = list.getBoundingClientRect();
  const rows = [...list.children].map((row) => row.getBoundingClientRect());
  const first = rows.findIndex((r) => r.bottom - r.height / 2 >= bounds.top);
  const last = rows.findLastIndex((r) => r.top + r.height / 2 <= bounds.bottom);
  $('stockRange').hidden = false;
  $('stockRange').textContent =
    first +
    1 +
    '–' +
    (last + 1) +
    ' of ' +
    rows.length +
    (last < rows.length - 1 ? '  ·  Scroll ↓' : '  ·  Scroll ↑');
}
function trade(i, position = 0, category = 'All') {
  const shop = shops[i],
    sell = i === 4;
  dialog(
    'trade',
    shop.job,
    shop.name + ' · ' + wallet(),
    `<div id="quote"></div>${shop.wares.length > 1 ? '<div class="wares" id="wares" role="group" aria-label="Item types"></div>' : ''}<div class="catalog" id="stock"></div><div id="stockRange"></div><div class="info" id="info" aria-live="polite">${sell ? 'Select a spare item to sell.' : 'Purchases go into your pack. Press I to equip.'}</div>`,
    true,
  );
  speech.panel(shop.name.toLowerCase(), false);
  if ($('wares')) {
    for (const slot of ['All', ...shop.wares]) {
      const filter = button(slot, () => trade(i, 0, slot), $('wares'), false);
      filter.setAttribute('aria-pressed', String(slot === category));
    }
  }
  const stock = sell
    ? s.bag
    : Object.values(items).filter(
        (it) => !it.rare && shop.wares.includes(it.slot) && (category === 'All' || it.slot === category),
      );
  for (const obj of stock) {
    const it = items[obj.id],
      price = sell ? it.sell : it.price;
    const b = button('', null, $('stock'), false);
    b.className = 'listing';
    b.classList.toggle('lockedWare', !sell && level(s) < it.lv);
    b.innerHTML =
      icon(it) +
      `<span>${it.name}${obj.n > 1 ? ' ×' + obj.n : ''}<br><small>Lv ${it.lv} · ${it.slot}</small></span><span class="price">${price} g</span>`;
    b.onclick = () => {
      const reasons = [];
      if (!sell) {
        if (level(s) < it.lv) reasons.push('Needs Lv ' + it.lv);
        if (s.gold < price)
          reasons.push(reasons.length ? `${price - s.gold} g short` : `Need ${price - s.gold} g`);
        if (!canAdd(s, it.id)) {
          reasons.push('Pack full');
          if (it.slot === 'Potion' && count(it.id)) reasons.push('Stack full · 9/9');
          else if (reasons.length === 1) reasons.push('Sell to Mara');
        }
      }
      detail(
        b,
        it,
        reasons[0] || (sell ? 'Sell' : 'Buy') + ' · ' + price + ' g',
        () => {
          if (sell) {
            remove(s, obj);
            s.gold += price;
          } else if (add(s, it.id)) s.gold -= price;
          else return toast('Pack full · Sell items to Mara');
          sounds.pickup();
          save();
          trade(i, $('stock').scrollTop, category);
          $('info').textContent = (sell ? 'Sold ' : 'Bought ') + it.name + (sell ? '' : ' · I to open pack');
        },
        reasons.length > 0,
        reasons.slice(1).join(' · '),
      );
    };
  }
  $('stock').scrollTop = position;
  $('stock').onscroll = showStockRange;
  showStockRange();
  if (!stock.length) $('info').textContent = 'Your pack is empty.';
  if (i === 2)
    button(
      'Rest · Restore life and mana for free',
      () => {
        restore();
        sounds.pickup();
        save();
        toast('Life and mana restored');
      },
      $('paper'),
      false,
    );
}

const nearest = (p, list) => list.reduce((best, e) => (!best || dist(p, e) < dist(p, best) ? e : best), null);
const angle = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
const boosted = (n) => active && s.gear.Aura === 'a' + n;
function drink(id) {
  const b = s.bag.find((b) => b.id === id),
    red = id === 'red',
    k = red ? 'hp' : 'mp',
    max = red ? life(s) : mana(s);
  if (!b) return toast('Out of draughts · Visit Seren');
  if (s[k] >= max) return toast(red ? 'Life is full' : 'Mana is full');
  if (cooldown[id] > 0) return toast('Draught recharging');
  remove(s, b);
  cooldown[id] = 2;
  s[k] = Math.min(max, s[k] + Math.ceil(max * (red ? 0.6 : 0.65)));
  number(s, red ? 'Life restored' : 'Mana restored', red ? '#ffadab' : '#90e1ff');
  sounds.play('drink');
  W.flash(s, red ? 0xff4233 : 0x479aff);
  save();
  return true;
}
function loot(e) {
  const i = s.zone - 1;
  s.kills[i].push(e.id);
  // Reserve the guaranteed upgrade for the active oath. Ordinary loot rotates.
  const index = e.id + s.runs[i] * 7;
  let id;
  if (questActive(s) && e.id === 5 && !s.weaponDrops[i]) {
    id = ['w1', 'w3', 'w6', 'w10'][i];
    s.weaponDrops[i] = true;
  } else if (e.boss) id = ['s1', 'b2', 'w9', 'w12'][i];
  else if (index % 4 === 1) {
    const pool = Object.values(items).filter(
      (it) => !it.rare && it.lv >= Math.max(1, level(s) - 1) && it.lv <= level(s) + 1 && it.slot !== 'Potion',
    );
    id = pool[(index * 13 + Math.floor(index / 4) * 7 + i) % pool.length].id;
  } else if (index % 6 === 0) id = index % 12 ? 'blue' : 'red';
  if (id && add(s, id)) {
    number(e, '+ ' + items[id].name, '#ffdd86');
    if (id.startsWith('w') || e.boss) toast('Found ' + items[id].name + ' · I to equip');
  } else {
    const gold = id ? items[id].sell : 3 + s.zone * 2 + (index % 3);
    s.gold += gold;
    number(e, '+ ' + gold + ' gold', '#ffdc74');
    if (id) toast('Pack full · ' + items[id].name + ' sold for ' + gold + ' gold');
  }
}
function wound(e, dmg, color = 0xffbe62) {
  if (e.hp <= 0 || !s.hp) return;
  const field = expedition(s);
  if ((field?.ferries & 2 || s.abbeyLights & 2) && e.rig === 'pale-bearer') dmg *= 2;
  dmg = Math.round(dmg);
  e.hp -= dmg;
  e.alert = true;
  if (e.raider) e.taunt = elapsed + 3.4;
  W.flash(e, color);
  number(e, dmg);
  if (e.hp <= 0) {
    e.dead = 0.01;
    e.attack = null;
    e.actor.play('death', { once: true, fade: 0.06 });
    sounds.play('fall', Number(e.boss), e, s);
    if (e.raider) return;
    if (e.field != null) {
      field.kills.push(e.id);
      if (!field.ward && e.leader && ['bone', 'silk'].includes(e.rule)) {
        field.ward = e.rule;
        for (const other of [...enemies, ...reserve])
          if (other !== e && other.leader && ['bone', 'silk'].includes(other.rule))
            other.name = 'Burial lieutenant';
        toast(
          field.ward === 'bone' ? 'Bone ward · Arrows deal half damage' : 'Silk ward · Webs cannot slow you',
        );
      }
      if (e.leader && e.rule === 'caller' && !e.called) {
        scatterReserve(e.field);
        toast('Whistle silenced · Reinforcements dispersed');
      }
      gain(e.xp);
      if (e.leader) {
        s.gold += 5;
        takeDraughts(e.id % 3 ? 'red' : 'blue', 1);
        if (e.field === 2) {
          const item = (field.district === 0 ? ['w1', 'w3', 'w6', 'w10'] : ['s1', 'h2', 's3', 's5'])[
            s.zone - 1
          ];
          if (add(s, item)) toast('Recovered ' + items[item].name + ' · I to equip');
          else s.gold += items[item].sell;
        }
      } else s.gold += 1;
      refreshField();
      save();
      return;
    }
    gain(e.xp);
    loot(e);
    if (e.boss && questActive(s)) {
      if (s.zone === 1) s.q[0] = 2;
      toast(
        [
          'Barrow Lord slain · Report to Aldous',
          'Lift the Dawn Bell',
          'Warden’s key taken · Open the cage',
          'The Prior falls · Take the tide bell',
        ][s.zone - 1],
      );
    }
    refreshLand();
    save();
  } else if (!e.attack && !e.ice) {
    e.hurt = Math.max(e.hurt || 0, e.boss ? 0.08 : 0.15);
    e.actor.play('hit', { once: true, fade: 0.05, restart: true });
  }
}
function hurt(e) {
  if (!s.hp) return;
  if (dash) {
    number(s, 'Evade');
    return;
  }
  const blocking = cooldown.guard > 0;
  if (blocking) {
    const perfect = cooldown.guard >= 0.26;
    hero.recoil = 0.19;
    sounds.play('parry', perfect ? 1 : 0);
    W.flash(s, perfect ? 0xffe491 : 0xa6cfed, 2.6);
    if (perfect) {
      if (!cooldown.paidGuard || cooldown.paidGuard <= 0) {
        cooldown.paidGuard = 0.5;
        if (s.gear.Shield === 'tideward') s.hp = Math.min(life(s), s.hp + 12);
        if (s.gear.Shield === 'graveguard') s.mp = Math.min(mana(s), s.mp + 8);
      }
      cooldown.counter = 3;
      W.wave(s, 0xffd772, 1.65);
      if (e.actor && dist(s, e) < 3) stagger(e);
      return;
    }
    number(s, 'Block', '#8cdfeb');
  }
  const damage = Math.ceil(
    (expedition(s)?.ward === 'bone' && e.kind === 'arrow' ? 0.5 : 1) *
      (blocking ? 0.5 : 1) *
      ((e.dmg * (e.heavy ? 1.35 : 1) * 20) / (20 + defense(s))) *
      (boosted(1) ? 0.5 : 1),
  );
  s.hp = Math.max(0, s.hp - damage);
  sounds.play('hurt');
  number(s, '−' + damage, '#ff8675');
  cooldown.pain = 0.4;
  if (e.kind === 'hex') {
    const drain = Math.min(7, s.mp);
    s.mp -= drain;
    if (drain) number({ ...s, x: s.x + 0.6 }, '−' + drain + ' mana', '#dab0ff');
  }
  if (e.kind === 'frost' || (e.kind === 'web' && expedition(s)?.ward !== 'silk')) {
    cooldown.slow = 1.35;
    number({ ...s, x: s.x + 0.65 }, e.kind === 'web' ? 'Snared' : 'Chilled', '#99eaff');
  }
  W.flash(s, 0xff3822);
  if (!s.hp) {
    sounds.play('down', 1);
    save();
    dialog(
      'dead',
      'Your watch has ended',
      'Fallen in ' + areas[s.zone],
      '<p>Seren will restore you. Keep your XP, gold and gear. All foes return on re-entry.</p><p class="muted">Leave red rings or press Shift on gold. Equip stronger armor and keep life draughts on hand.</p>',
      false,
      true,
    );
    const camp = expedition(s)?.camp;
    if (camp && camp.district === expedition(s).district) {
      button('Rally at the last checkpoint', () => {
        restore();
        s.x = camp.x;
        s.z = camp.z;
        save();
        load(s.zone, true);
      });
    }
    button('Wake in Vesper', () => {
      restore();
      s.x = 3;
      s.z = 3;
      load(0, true);
    });
  }
}
function once(r, name, time) {
  const act = r.actions.get(name);
  if (act) r.play(name, { once: true, restart: true, fade: 0.05, speed: act.getClip().duration / time });
}
function strike() {
  if (swing || dash || cast > 0 || (cooldown.guard > 0 && !(cooldown.counter > 0))) return;
  cooldown.guard = 0;
  const it = items[s.gear.Weapon],
    t = it.icon;
  const finish = combo === 2;
  const reach = finish ? [2.45, 2.32, 5][t] : [2, 2.08, 2.8][t];
  const e =
    selectedFoe?.hp > 0 && dist(s, selectedFoe) <= reach + (selectedFoe.boss ? 0.28 : 0)
      ? selectedFoe
      : nearest(s, alive());
  const time = [0.61, 0.83, 0.69][t] / (boosted(3) ? 1.5 : 1);
  if (e && dist(s, e) < Math.max(reach + 0.29, 3.3)) s.facing = angle(s, e);
  swing = {
    weapon: t,
    finish,
    counter: cooldown.counter > 0,
    time,
    hit: time * 0.34,
    reach,
    arc: finish ? [Math.PI, 1.76, 0.2][t] : [1.32, 1.76, 0.65][t],
    dmg: it.score * (boosted(4) ? 1.65 : 1),
  };
  once(hero, 'attack', time);
  sounds.play('swing', t);
}
function stagger(e) {
  e.attack = null;
  e.hurt = e.boss ? 0.55 : 0.9;
  e.wait = Math.max(e.wait, e.hurt + 0.24);
  e.stun = e.hurt;
  e.actor.play('hit', { once: true, restart: true, fade: 0.04 });
}
function landStrike() {
  const { weapon: t, finish, counter, arc, reach, dmg } = swing;
  W.slash(s, s.facing, reach, arc);
  const victims = alive().filter((e) => {
    const d = dist(s, e),
      a = angle(s, e) - s.facing;
    if (d > reach + (e.boss ? 0.28 : 0)) return false;
    if (finish && t === 2) return Math.cos(a) > 0 && Math.abs(Math.sin(a) * d) < 0.78;
    return Math.cos(a) >= Math.cos(arc);
  });
  if (!victims.length) {
    combo = 0;
    return;
  }
  if (boosted(6)) s.hp = Math.min(life(s), s.hp + 6);
  const primary = nearest(s, victims);
  sounds.play('hit', t, primary, s);
  combo = finish ? 0 : combo + 1;
  cooldown.combo = 3;
  if (counter) cooldown.counter = 0;
  if (finish || counter) {
    meleeResult = counter ? 'Riposte' : finishers[t];
    cooldown.meleeResult = 1.05;
    sounds.play('finish', t);
    if (t === 2 && finish)
      W.lightning(s, { x: s.x + Math.sin(s.facing) * reach, z: s.z + Math.cos(s.facing) * reach }, 0xffe49b);
  }
  // Snapshot which target held ice before applying the direct melee damage.
  const frozen = s.gear.Weapon === 'glass' && victims.find((e) => e.ice > 0);
  for (const e of victims) {
    wound(e, dmg * (counter ? 1.3 : 1) * (finish ? 1.15 : 1));
    if (e.hp > 0 && (counter || (finish && t === 1))) stagger(e);
  }
  if (frozen || (finish && s.gear.Weapon === 'cinder')) {
    const origin = frozen || primary,
      color = frozen ? 0x83efff : 0xff6533;
    W.wave(origin, color, 3);
    W.flash(origin, color, 3.2);
    sounds.play('spell', frozen ? 1 : 3, origin, s);
    if (frozen) frozen.ice = 0;
    for (const e of alive()) if (dist(origin, e) <= 3) wound(e, frozen ? 24 : 22, color);
  }
}
function clearRangeWarning() {
  if (!rangeWarning) return;
  rangeWarning = null;
  clearTimeout(lastToast);
  $('toast').style.opacity = 0;
  $('toast').textContent = '';
}
function spell(aim = selectedFoe) {
  if (dash || cooldown.guard > 0 || cast > 0 || cooldown.f > 0) return;
  const it = items[s.gear.Spell],
    k = +it.id[1];
  // Flame Bomb is centered on the player. A distant selection must not
  // prevent it from hitting nearby enemies.
  const pool = alive(),
    e = k !== 3 && aim?.hp > 0 ? aim : nearest(s, pool);
  if (!e || dist(s, e) > (k === 3 ? 5 : 9)) {
    if (k === 3) return toast('Flame bomb · No foe within 5m of you');
    if (e && e === selectedFoe) return toast('◆ Out of range · Tap ground to clear', e);
    return toast('Move closer to a foe');
  }
  if (it.mana > s.mp) return toast('Low mana · Drink with 2');
  s.mp -= it.mana;
  clearRangeWarning();
  cooldown.f = 1.4;
  swing = null;
  cast = 0.42;
  s.facing = angle(s, e);
  once(hero, 'shoot', cast);
  const color = [0xff6830, 0x64dcff, 0xc380ff, 0xff5121, 0xffe18a, 0x63ffe3, 0xf8d7ab][k];
  const dmg = spellDamage(k);
  if (k !== 3) {
    sounds.play('cast', k);
    e.litUntil = elapsed + 0.9;
  }
  function hit(foe) {
    if (k === 1 && foe.hp > 0) {
      foe.ice = foe.boss ? 1 : 3;
      foe.attack = null;
      foe.actor.play('idle', { speed: 0, fade: 0 });
    }
    wound(foe, dmg, color);
  }
  if (k === 6) {
    const end = { x: s.x + Math.sin(s.facing) * 9, z: s.z + Math.cos(s.facing) * 9 };
    W.lightning(s, end, color);
    sounds.play('spell', k, e, s);
    for (const foe of pool) {
      const x = foe.x - s.x,
        z = foe.z - s.z,
        along = x * Math.sin(s.facing) + z * Math.cos(s.facing);
      if (along >= 0 && along <= 9.01 && Math.abs(x * Math.cos(s.facing) - z * Math.sin(s.facing)) < 0.95)
        hit(foe);
    }
  } else if (k === 3) {
    W.blast(s, color);
    W.wave(s, color, 5);
    W.flash(s, color, 6);
    sounds.play('spell', 3);
    pool.filter((x) => dist(s, x) <= 5).forEach(hit);
  } else
    W.bolt(s, e, color, () => {
      W.flash(e, color, 3);
      sounds.play('spell', k, e, s);
      hit(e);
      if (k === 5) {
        W.wave(e, color, 2.6);
        for (const foe of alive()) if (dist(e, foe) <= 2.6) stagger(foe);
      }
      if (k === 2 || k === 4) {
        const group = alive()
          .filter((b) => b !== e && dist(b, e) < (k === 2 ? 5 : 3))
          .slice(0, k === 2 ? 3 : Infinity);
        if (k === 4) {
          s.hp = s.hp ? Math.min(life(s), s.hp + 15) : 0;
          W.wave(e, color, 3);
        }
        for (const b of group) {
          if (k === 2) W.lightning(e, b, color);
          W.bolt(e, b, color, () => {
            if (k === 2) sounds.play('enemy', 'spark', b, s, 0.36);
            hit(b);
          });
        }
      }
    });
}
function aura() {
  if (!active && s.mp < items[s.gear.Aura].mana) return toast('Low mana · Drink with 2');
  active = !active;
  pulse = 0;
  if (active) {
    sounds.play('aura', +s.gear.Aura[1]);
    toast(items[s.gear.Aura].name + ' · 4 to end');
  }
}
function scatterReserve(site) {
  const f = expedition(s);
  for (const e of reserve.filter((t) => t.field === site && t.wave >= 2)) {
    reserve.splice(reserve.indexOf(e), 1);
    f.kills.push(e.id);
  }
}
function screened(e, point, site) {
  const dx = point.x - e.x,
    dz = point.z - e.z,
    span = dx * dx + dz * dz;
  return site?.cover?.some((c) => {
    const t = ((c.x - e.x) * dx + (c.z - e.z) * dz) / span;
    return t > 0 && t < 1 && Math.hypot(e.x + dx * t - c.x, e.z + dz * t - c.z) < 0.85;
  });
}
function districtTactics(e, dt) {
  if (e.field == null) return false;
  if (e.patrol != null && !e.alert) {
    const z = e.home.z + Math.sin(elapsed * 0.33 + e.patrol) * 2.2;
    e.z = z;
    e.x = path(s.zone, z) + e.home.x - path(s.zone, e.home.z);
    e.yaw = Math.cos(elapsed * 0.33 + e.patrol) > 0 ? 0 : Math.PI;
    e.actor.play('run', { speed: 0.42 });
    return false;
  }
  if (!e.alert || !e.leader) return false;
  if (e.rule === 'caller' && !e.called) {
    e.whistle = (e.whistle ?? 7.5) - dt;
    if (e.whistle < 0) {
      e.called = true;
      const relief = reserve.find((t) => t.field === e.field && t.wave >= 2);
      if (relief) {
        awaken(relief);
        relief.alert = true;
        toast('Watch whistle · Relief has arrived');
      }
    }
  }
  if (e.rule === 'thief' && e.hp < 0.78 * e.max && !e.fled) {
    const z = Math.min(-6, e.z + 23);
    e.flight = W.huntRoute(e, { x: path(s.zone, z), z });
    e.fled = true;
    e.attack = null;
    toast(e.name + ' is fleeing · Follow the trail');
  }
  if (e.flight?.length) {
    const next = e.flight[0];
    e.yaw = angle(e, next);
    const step = Math.min(dist(e, next), dt * 4);
    e.x += Math.sin(e.yaw) * step;
    e.z += Math.cos(e.yaw) * step;
    W.bound(e);
    if (dist(e, next) < 0.4) e.flight.shift();
    e.actor.play('run');
    return true;
  }
  return false;
}
function enemiesTick(delta) {
  for (const e of enemies) {
    const dt = boosted(5) && dist(s, e) < 4 ? delta * 0.65 : delta;
    if (e.hp <= 0) {
      e.dead += dt;
      continue;
    }
    if (e.ice > 0) {
      e.ice = Math.max(0, e.ice - dt);
      continue;
    }
    const prey = e.raider && rescue && !(e.taunt > elapsed) ? rescue.goal : s;
    const d = dist(prey, e);
    if (d < 5.7) e.alert = true;
    if (districtTactics(e, dt)) continue;
    if (!e.alert) continue;
    e.wait -= dt;
    if (e.boss && s.zone >= 2 && e.hp < e.max * 0.6) {
      if (e.storm == null) {
        toast(
          s.zone === 4
            ? 'Breaking tide · Move across the wake'
            : s.zone === 2
              ? 'Icefall · Keep moving'
              : 'Ash rain · Keep moving',
        );
        e.storm = 0.25;
      }
      e.storm -= dt;
      if (e.storm <= 0) {
        e.storm = s.zone === 4 ? 3.7 : 4.1;
        const color = s.zone === 4 ? 0x4fffe7 : s.zone === 2 ? 0x88ddff : 0xff5320;
        for (let i = 0; i < s.zone; i++) {
          const bells = expedition(s)?.bells ?? 0;
          if (s.zone === 4 && ((bells & 1 && i === 3) || (bells & 2 && i === 0))) continue;
          const spot =
            s.zone === 4
              ? { x: s.x, z: s.z + (i - 1) * 1.95 }
              : { x: s.x + (i === 1 ? -2.7 : i === 2 ? 2.7 : 0), z: s.z };
          const canHit = (remaining) => e.hp > 0 && e.ice <= remaining && dist(s, spot) < 1.55;
          W.meteor(
            spot,
            1.08 + i * 0.25,
            color,
            canHit,
            () => {
              sounds.play('enemy', s.zone === 4 ? 'breaker' : s.zone === 2 ? 'frost' : 'fire', spot, s, 0.75);
              if (canHit(0)) hurt({ dmg: e.dmg * 0.65 });
            },
            s.zone === 4,
          );
        }
      }
    }
    const move = e.move;
    if (e.attack) {
      const a = e.attack;
      a.time -= dt;
      if (e.kind === 'leap' && a.time < 0.29) {
        const t = Math.min(1, 1 - a.time / 0.29);
        e.x = a.fromX + (a.landX - a.fromX) * t;
        e.z = a.fromZ + (a.landZ - a.fromZ) * t;
        W.bound(e);
      }
      if (a.time <= 0) {
        W.wave(a, move.color || 0xff6334, a.radius);
        if (e.kind === 'spark') W.lightning(e, a, move.color);
        if (e.ranged) {
          W.flash(a, move.color, a.radius * 1.8);
        }
        sounds.play('enemy', e.kind, a, s, e.boss ? 0.86 : 0.64);
        // Stepping into a gaoler's tell lets the paladin intercept the hit.
        const site = e.field != null && objects.find((o) => o.fieldSite === e.field);
        if (site?.wall?.visible && e.kind === 'slam' && dist(a, site) < a.radius + 1.65) {
          site.wall.visible = false;
          expedition(s).breaches =
            (expedition(s).breaches || 0) | (1 << (expedition(s).district * 3 + site.fieldSite));
          scatterReserve(e.field);
          W.blast(site, 0x8bdfff);
          toast('Ice wall shattered · Rear guard scattered');
          save();
        }
        if (dist(a, s) <= a.radius && !(e.ranged && screened(e, a, site))) hurt(e);
        else if (a.keeper && rescue) {
          rescue.hp -= rescue.covered ? 5 : 15;
          W.flash(rescue.goal, 0xff5039);
          number(rescue.goal, rescue.covered ? 'Cover · −5' : '−15', '#ff8273');
        }
        e.attack = null;
        e.hurt = Math.max(e.hurt || 0, 0.28);
        e.wait = e.boss && e.hp < e.max * 0.5 ? 0.66 : move.rest;
        if (panel) return;
      }
      continue;
    }
    if (e.stun > 0) e.stun -= dt;
    if (e.hurt > 0) {
      e.hurt -= dt;
      continue;
    }
    // A monster that sees the paladin take the other arm pursues via a junction.
    if (!(e.routeCheck > elapsed)) {
      e.routeCheck = elapsed + 0.65;
      let blocked = false;
      for (let t = 1; t < d; t += 1) {
        if (
          trailDistance(s.zone, e.x + ((prey.x - e.x) * t) / d, e.z + ((prey.z - e.z) * t) / d) > roadRadius
        ) {
          blocked = true;
          break;
        }
      }
      e.route = blocked ? W.huntRoute(e, prey) : null;
    }
    while (e.route?.length && dist(e, e.route[0]) < 0.35) e.route.shift();
    e.yaw = angle(e, e.route?.[0] ?? prey);
    const reach = move.reach;
    if (d > reach || e.route?.length) {
      const step = dt * (e.boss ? 2.95 : 2.22 + s.zone * 0.25) * (move.speed ?? 1);
      e.x += step * Math.sin(e.yaw);
      e.z += step * Math.cos(e.yaw);
      e.actor.play('run', { speed: 0.82 });
    } else if (e.wait <= 0) {
      const p = e.heavy || e.boss ? e : prey;
      const { radius, time, clip } = move;
      // Stop a leaping beast just short of its marked prey.
      const offset = e.kind === 'leap' ? Math.min(0.85, d) : 0;
      e.attack = {
        keeper: prey !== s,
        x: p.x,
        z: p.z,
        radius,
        time,
        fromX: e.x,
        fromZ: e.z,
        landX: s.x - offset * Math.sin(e.yaw),
        landZ: s.z - offset * Math.cos(e.yaw),
      };
      once(e.actor, e.actor.has(clip) ? clip : 'attack', time * 1.58);
      sounds.play('warn', e.kind, e, s);
    } else e.actor.play('idle');
    for (const o of [s, ...enemies]) {
      if (o === e || o.hp <= 0) continue;
      const gap = dist(o, e),
        min = e.boss || o.boss || e.heavy || o.heavy ? 1.18 : 0.9;
      if (gap < min) {
        const a = angle(o, e),
          push = (min - gap) * (o === s ? 1 : 0.56);
        e.x += Math.sin(a) * push;
        e.z += Math.cos(a) * push;
      }
    }
    W.bound(e);
  }
}
function direction() {
  const held = (a, b) => (keys.has(a) || keys.has(b) ? 1 : 0);
  let x = held('d', 'arrowright') - held('a', 'arrowleft'),
    z = held('s', 'arrowdown') - held('w', 'arrowup');
  // Anchor a held command to the view it began in so the orbit cannot
  // steer a straight run into a circle. A new input uses the new view.
  let basis;
  if (x || z) {
    if (keyboardBasis?.x !== x || keyboardBasis?.z !== z) keyboardBasis = { x, z, yaw: W.cameraYaw };
    basis = keyboardBasis.yaw;
  } else {
    keyboardBasis = null;
    if (!thumb?.dragging) return { x, z };
    ({ x, z } = thumb.vector);
    basis = thumb.yaw;
  }
  const angle = basis - Math.PI;
  return { x: x * Math.cos(angle) + z * Math.sin(angle), z: z * Math.cos(angle) - x * Math.sin(angle) };
}
function canParry() {
  const { x, z } = direction();
  return !!s.zone && !s.dodgeOnly && !x && !z && !route.length && !(target && dist(s, target) >= 1.65);
}
function dodge() {
  if (cooldown.shift > 0) return;
  const { x, z } = direction();
  if (canParry()) {
    cooldown.guard = 0.5;
    cooldown.shift = 1.35;
    swing = null;
    cast = 0;
    const e = nearest(
      s,
      alive().filter((e) => e.attack),
    );
    if (e) s.facing = angle(s, e);
    once(hero, 'block', 0.52);
    W.wave(s, 0x9adfff, 1.26);
    return;
  }
  dash = { time: 0.29, angle: x || z ? Math.atan2(x, z) : route.length ? angle(s, route[0]) : s.facing };
  cooldown.shift = 1.35;
  swing = null;
  cast = 0;
  sounds.play('dash');
  W.flash(s, 0xffeab5);
}
function tick(dt) {
  if (!ready || panel) return;
  elapsed += dt;
  for (const k in cooldown) cooldown[k] -= dt;
  if (active) {
    pulse -= dt;
    if (pulse <= 0) {
      const cost = items[s.gear.Aura].mana;
      if (s.mp < cost) {
        active = false;
        toast('Aura faded · Low mana');
      } else {
        pulse = 1;
        s.mp -= cost;
        if (boosted(0)) s.hp = Math.min(life(s), s.hp + 5);
        if (boosted(2)) for (const e of alive()) if (dist(e, s) < 2.5) wound(e, 8 + level(s) * 2);
      }
    }
  }
  if (selectedFoe && (selectedFoe.hp <= 0 || (selectedFoe !== target && dist(s, selectedFoe) > 13)))
    selectedFoe = null;
  if (rangeWarning && (rangeWarning !== selectedFoe || dist(s, rangeWarning) <= 9)) clearRangeWarning();
  if (cooldown.combo <= 0) combo = 0;
  cast -= dt;
  let { x, z } = direction();
  if (x || z) {
    route = [];
    target = null;
  } else if (target || route.length) {
    if (target?.hp <= 0) {
      target = null;
      route = [];
    }
    if (target && dist(target, s) < (target.hp ? 1.65 : 1.8)) {
      if (!target.hp) {
        interact(target);
        return;
      }
      route = [];
      strike();
    } else {
      while (route.length && dist(route[0], s) < 0.3) route.shift();
      const next = route[0] || target;
      if (next) {
        x = next.x - s.x;
        z = next.z - s.z;
      }
    }
  }
  if (keys.has(' ')) strike();
  let speed = (swing || cast > 0 ? 1.55 : 4.65) * (cooldown.slow > 0 ? 0.62 : 1);
  if (dash) {
    x = Math.sin(dash.angle);
    z = Math.cos(dash.angle);
    speed = 12;
    dash.time -= dt;
    if (dash.time <= 0) dash = null;
  }
  if ((x || z) && !(cooldown.guard > 0)) {
    const a = Math.atan2(x, z);
    if (!swing && cast <= 0) s.facing = a;
    s.x += Math.sin(a) * speed * dt;
    s.z += Math.cos(a) * speed * dt;
    W.bound(s);
  }
  if (swing) {
    swing.time -= dt;
    if (swing.hit > 0 && (swing.hit -= dt) <= 0) landStrike();
    if (swing.time <= 0) swing = null;
  } else if (cast <= 0 && !(cooldown.guard > 0))
    hero.play(x || z ? 'run' : 'idle', { speed: dash ? 1.85 : 1, fade: 0.11 });
  if (inDistrict(s)) {
    const vent = objects.find((a) => a.rule === 'vent' && fieldOpen(a) && dist(s, a) < 7);
    if (vent && !(cooldown.vent > 0)) {
      const mark = { x: s.x, z: s.z };
      W.meteor(
        mark,
        1.4,
        0xff721b,
        () => dist(s, mark) < 1.4,
        () => {
          if (dist(s, mark) < 1.4) hurt({ dmg: 12 });
        },
      );
      cooldown.vent = 4.8;
    }
  }
  enemiesTick(dt);
  if (!panel) rescueTick(dt);
  if (panel) return;
  if (!s.zone) speech.approach(s, objects, elapsed);
  W.tick(dt, s, enemies, active, s.facing, speakingActor());
  if (elapsed - saved > 2) save();
}

function use(k) {
  if (ready && k === 'm' && ['talk', 'trade', 'goal'].includes(panel)) return mute();
  if (panel) {
    if (['dead', 'retry', 'loading', 'error', 'equipping'].includes(panel)) return;
    if (k === 'escape' || (k === 'i' && panel === 'pack') || (k === 'j' && panel === 'journal')) close();
    else if (k === 'i' && panel === 'trade') inventory();
    return;
  }
  if (!ready) return;
  if (k === 'e') interact(nearest(s, objects));
  if (k === 'i') inventory();
  if (k === 'j') journal();
  if (k === 'escape') help();
  if (k === ' ') strike();
  if (k === '3' || k === 'f') spell();
  if (k === '4' || k === 'q') aura();
  if (k === '1' || k === '2') drink(k === '1' ? 'red' : 'blue');
  if (k === 'shift') dodge();
  if (k === 'm') mute();
}
window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (!panel && ready) {
    if (k === ' ' || k.startsWith('arrow')) e.preventDefault();
    keys.add(k);
  }
  if (!e.repeat) use(k);
});
window.addEventListener('keyup', (e) => {
  const key = e.key.toLowerCase();
  keys.delete(key);
  if (key.startsWith('arrow') || ['w', 'a', 's', 'd'].includes(key)) keyboardBasis = null;
});
window.addEventListener('blur', () => {
  speech.stop();
  if (!panel && ready) {
    save();
    help();
  }
  stopInput();
});
window.addEventListener('pagehide', () => {
  speech.stop();
  if (ready) save();
});
$('hud').onclick = (e) => {
  const button = e.target.closest('button');
  const k = button?.dataset.key;
  if (k && k !== ' ') use(k);
};
// Bounded flood fill for click paths around the oath stone, gate towers and graves.
function walkTo(p, actor = null) {
  const end = { x: p.x, z: p.z };
  if (!actor) W.bound(end);
  const local = (from, to) => localRoute(from, to, to === end && actor);
  route = s.zone ? W.huntRoute(s, end) : dist(s, end) < 12 ? local(s, end) : itinerary(s, end, local);
  target = actor;
  selectedFoe = actor?.hp > 0 ? actor : null;
  W.wave(route.at(-1) ?? end, 0xffdf8f, 0.42);
}
function localRoute(start, p, actor) {
  const todo = [{ x: start.x, z: start.z }],
    seen = new Set();
  let best = todo[0];
  for (let i = 0; i < todo.length && i < 6000; i++) {
    const n = todo[i];
    if (dist(n, p) < dist(best, p)) best = n;
    if (dist(n, p) < (actor ? 1.46 : 0.31)) break;
    for (let dx = -1; dx <= 1; dx++)
      for (let dz = -1; dz <= 1; dz++) {
        const a = { x: n.x + dx * 0.44, z: n.z + dz * 0.44, prev: n },
          k = Math.round(a.x / 0.44) + ',' + Math.round(a.z / 0.44);
        if (seen.has(k)) continue;
        seen.add(k);
        const test = { ...a };
        W.bound(test);
        if (dist(test, a) < 0.01) todo.push(a);
      }
  }
  const points = [];
  for (let a = best; a.prev; a = a.prev) points.unshift(a);
  return points;
}
function pickWorld(e) {
  let best,
    score = Infinity;
  for (const a of [...objects, ...alive()]) {
    if (dist(s, a) > 13) continue;
    const foot = W.project(a),
      head = W.project(a, lift(a));
    const d = Math.hypot(head.x - e.clientX, Math.max(0, e.clientY - foot.y, head.y - 18 - e.clientY));
    if (d < Math.max(22, innerHeight * 0.041) && d < score) {
      score = d;
      best = a;
    }
  }
  if (e.button === 2) return spell(best?.hp > 0 ? best : undefined);
  if (best) walkTo(best, best);
  else {
    const point = W.pick(e.clientX, e.clientY);
    if (point) walkTo(point);
  }
}
W.canvas.onpointerdown = (e) => {
  if (!ready || panel || (e.button !== 0 && e.button !== 2)) return;
  if (e.pointerType !== 'touch') return pickWorld(e);
  if (thumb) return;
  W.canvas.setPointerCapture(e.pointerId);
  thumb = { id: e.pointerId, x: e.clientX, y: e.clientY, dragging: false };
};
W.canvas.onpointermove = (e) => {
  if (thumb?.id !== e.pointerId) return;
  const x = e.clientX - thumb.x,
    z = e.clientY - thumb.y,
    distance = Math.hypot(x, z);
  const pad = $('steer');
  if (!thumb.dragging) {
    if (distance < 12) return;
    thumb.dragging = true;
    thumb.yaw = W.cameraYaw;
    route = [];
    target = null;
    pad.style.left = 'clamp(55px, ' + thumb.x + 'px, 100% - 55px)';
    pad.style.top = 'clamp(55px, ' + thumb.y + 'px, 100% - 55px)';
    pad.hidden = false;
  }
  thumb.vector = distance > 8 ? { x, z } : { x: 0, z: 0 };
  const scale = Math.min(1, 37 / Math.max(1, distance));
  pad.style.setProperty('--dx', scale * x + 'px');
  pad.style.setProperty('--dy', scale * z + 'px');
};
W.canvas.onpointerup = (e) => {
  if (thumb?.id !== e.pointerId) return;
  if (!thumb.dragging && ready && !panel) pickWorld(e);
  releaseThumb();
};
W.canvas.onlostpointercapture = W.canvas.onpointercancel = (e) => {
  if (thumb?.id === e.pointerId) releaseThumb();
};
W.canvas.oncontextmenu = (e) => e.preventDefault();
function belt() {
  const g = s.gear;
  $('actions').replaceChildren();
  for (const [k, id, label, action] of [
    [' ', g.Weapon, 'Space', 'Strike'],
    ['shift', null, 'Shift', 'Dash'],
    ['1', 'red', '1', 'Life'],
    ['2', 'blue', '2', 'Mana'],
    ['3', g.Spell, '3', 'Cast'],
    ['4', g.Aura, '4', 'Aura'],
  ]) {
    const b = button('', null, $('actions'), false);
    b.className = 'skill';
    b.title = items[id]?.name || 'Dash';
    b.setAttribute('aria-label', action + (id ? ' · ' + b.title : '') + ' (' + label + ')');
    b.dataset.key = k;
    b.id = 'skill' + label;
    b.dataset.action = action;
    b.innerHTML = icon(items[id]) + '<kbd>' + label + '</kbd><b></b>';
    // Browsers may swallow a second finger's click during a drag.
    if (k !== ' ') {
      let onPress = false;
      b.onpointerdown = (e) => {
        onPress = e.button === 0 && (k === 'shift' || (e.pointerType === 'touch' && !e.isPrimary));
        if (onPress) use(k);
      };
      b.onclick = (e) => {
        if (onPress && e.detail > 0) e.stopPropagation();
        onPress = false;
      };
    } else {
      b.onpointerdown = (e) => {
        if (e.button !== 0) return;
        b.setPointerCapture(e.pointerId);
        keys.add(' ');
        strike();
      };
      b.onlostpointercapture = () => keys.delete(' ');
      b.onclick = (e) => {
        if (e.detail === 0) strike();
      };
    }
  }
}
function objective() {
  if (inDistrict(s)) {
    const aim = fieldAim();
    return {
      title: districtName(s),
      sub: expedition(s).district === 2 ? 'Supply trail' : areas[s.zone],
      aim,
      task: aim?.move ? 'Defeat ' + aim.name : (aim?.action ?? 'Use the onward passage'),
    };
  }
  const i = s.zone ? landQuest(s) : chapter();
  if (i < 0)
    return { title: 'The bell rings again', task: 'Revisit a gate to hunt again', sub: 'Oaths fulfilled' };
  const q = quests[i],
    status = s.q[i],
    foes = alive();
  let aim, task;
  if (!s.zone) {
    aim = objects.find((a) => (status === 1 ? a.dest === questLand(i) : a.quest === i));
    task =
      status === 1
        ? bearings[questLand(i)] + ' · ' + areas[questLand(i)]
        : (status ? 'Report to ' : 'Talk to ') + q.giver;
  } else {
    const goal = objects.find((a) => a.goal),
      chest = objects.find((a) => a.chest),
      boss = foes.find((e) => e.boss);
    if (rescue) {
      aim = goal;
      if (rescue.refuge) {
        const near = nearest(
          s,
          foes.filter((e) => e.alert && dist(e, goal) < 7),
        );
        aim = near ?? (dist(s, goal) > 5 ? goal : (rescue.steps[0] ?? rescue.refuge));
        task = near
          ? 'Clear the keeper’s path'
          : 'Escort the keeper · ' + Math.ceil(dist(goal, rescue.refuge)) + ' m';
      } else task = dist(s, goal) >= 11 ? 'Return to keeper' : 'Defend · ' + Math.ceil(rescue.time) + 's';
    } else if ((trackChest || status !== 1) && chest) {
      aim = chest;
      task = 'Bonus chest';
    } else if (
      (trackChest ||
        (status !== 1 && !(status === 2 && (bossDead(s) || (i === 3 && s.abbeyLights === 7))))) &&
      regulars().length
    ) {
      aim = nearest(s, regulars());
      task = 'Guardians remaining · ' + regulars().length;
    } else if (status === 1 && s.zone === 1 && !bossReady(s)) {
      const leaders = foes.filter((e) => e.captain);
      aim = nearest(s, leaders);
      task = 'Captains · ' + (3 - leaders.length) + '/3';
    } else if (status === 1 && s.zone === 2 && !bossReady(s)) {
      const seals = objects.filter((a) => a.seal);
      aim = nearest(s, seals);
      task = 'Break seals · ' + (2 - seals.length) + '/2';
    } else if (status === 1 && s.zone === 4 && i === 3) {
      const lamps = objects.filter((a) => a.beacon);
      aim = nearest(s, lamps);
      task = 'Light beacons · ' + (3 - lamps.length) + '/3';
    } else if (boss) {
      aim = boss;
      task = 'Slay ' + boss.name;
    } else {
      aim = goal;
      if (status === 2) return { title: q.name, task: 'Return to ' + q.giver, sub: 'Report back', aim };
      task = status === 1 ? (s.zone === 3 ? 'Key taken · Open cage' : q.goal) : 'Return to Vesper';
    }
  }
  return {
    title: s.zone && !questActive(s) ? areas[s.zone] : q.name,
    task,
    sub: s.zone && !questActive(s) ? 'Hunt' : 'Oath ' + ['I', 'II', 'III', 'IV', 'V'][i] + ' / V',
    aim,
  };
}
function name(a) {
  if (a.fieldSite != null)
    return expedition(s).seals[expedition(s).district] & a.bit
      ? (s.zone === 2 || s.zone === 4 ? 'Cross at ' : 'Secured · ') + a.name
      : a.action;
  if (a.dest) return a.name + (questActive(s, a.dest) ? ' · Oath' : ' · Hunt');
  if (a.dest === 0) return 'Vesper';
  if (a.beacon) {
    const guards = beaconGuards(a);
    if (guards)
      return (
        a.site[0].toUpperCase() + a.site.slice(1) + ' · ' + guards + (guards === 1 ? ' guard' : ' guards')
      );
  }
  if (a.goal && questActive(s) && !bossDead(s))
    return [
      'Slay the Barrow Lord',
      'Altar sealed',
      'Needs Warden’s key',
      s.q[3] === 1 ? 'Light the beacons' : 'Defeat the Prior',
    ][s.zone - 1];
  return a.shop != null ? a.job : a.name;
}
function lift(a) {
  if (a.move) return (a.height ?? a.actor.template.height * a.actor.model.scale.y) + 0.12 + (a.air || 0);
  return a.actor
    ? Math.min(3.65, Math.max(1.85, a.actor.template.height * a.actor.model.scale.y)) + 0.13
    : a.dest != null
      ? 1.97
      : 1.76;
}
const mc = $('map').getContext('2d');
function minimap(aim) {
  const scale = s.zone ? 7.5 : 9;
  mc.resetTransform();
  mc.clearRect(0, 0, 300, 300);
  mc.translate(150, 150);
  mc.fillStyle = '#3b3934';
  for (let t = -150; t <= 150; t++) {
    const z = s.z + t / scale;
    if (z < (s.zone ? -length(s.zone) - 1 : -24) || z > (s.zone ? 2 : 12)) continue;
    const r = s.zone ? roadRadius : z < -16 ? 5 : z < -14 ? 2.3 : 6.3;
    if (s.zone) {
      const branch = path(s.zone, z) + spur(s.zone, z);
      if (crossingAt(z)) {
        const main = path(s.zone, z);
        mc.fillRect((Math.min(main, branch) - s.x) * scale, t, Math.abs(branch - main) * scale, 1);
      }
      mc.fillRect((branch - trailRadius - s.x) * scale, t, trailRadius * 2 * scale, 1);
    }
    mc.fillRect((path(s.zone, z) - r - s.x) * scale, t, r * 2 * scale, 1);
  }
  if (!s.zone) {
    mc.lineWidth = 5 * scale;
    mc.lineCap = 'round';
    for (let id = 1; id < areas.length; id++) {
      const t = Math.round(distanceAlong(id, s));
      mc.strokeStyle = ['', '#56603e', '#435963', '#684534', '#305954'][id];
      mc.beginPath();
      for (let i = Math.max(0, t - 24); i <= Math.min(roadLength, t + 24); i += 2) {
        const a = roadPoint(id, i);
        mc.lineTo((a.x - s.x) * scale, (a.z - s.z) * scale);
      }
      mc.stroke();
    }
    mc.lineWidth = 1;
  }
  mc.strokeStyle = '#c9b38b48';
  for (const size of [136, 143]) {
    mc.beginPath();
    mc.arc(0, 0, size, 0, 2 * Math.PI);
    mc.stroke();
  }
  for (const a of [...objects, ...alive(), ...(aim ? [aim] : [])]) {
    let x = (a.x - s.x) * scale,
      y = (a.z - s.z) * scale;
    const len = Math.hypot(x, y),
      main = a === aim;
    if (len > 120) {
      if (!main) continue;
      x *= 120 / len;
      y *= 120 / len;
    }
    mc.save();
    mc.translate(x, y);
    mc.rotate(Math.PI / 4);
    mc.fillStyle = main ? '#ffd165' : a.hp ? '#f4675d' : a.shop != null ? '#78cacc' : '#d4c5ab';
    const r = main ? 9 : 5;
    mc.fillRect(-r, -r, r * 2, r * 2);
    if (main) {
      mc.strokeStyle = '#ffd165';
      mc.strokeRect(-14, -14, 28, 28);
    }
    mc.restore();
  }
  mc.fillStyle = '#ffeabd';
  mc.font = 'bold 23px Georgia';
  mc.fillText('N', -9, -126);
  mc.rotate(Math.PI - s.facing);
  mc.fillStyle = 'white';
  mc.beginPath();
  mc.moveTo(0, -16);
  mc.lineTo(10, 11);
  mc.lineTo(0, 6);
  mc.lineTo(-10, 11);
  mc.fill();
}
function drawCombatLabels(aim) {
  notices = notices.filter((n) => {
    if (elapsed - n.t < 1.05) return true;
    const row = n.node.parentNode;
    n.node.remove();
    if (n.victim && !row.firstChild) {
      row.remove();
      n.victim.hitRow = null;
    }
    return false;
  });
  const selected = selectedFoe?.hp > 0 ? selectedFoe : aim;
  const visible = [];
  for (const e of enemies) {
    const { label: node, hitRow: hits } = e;
    const alive = e.hp > 0;
    if (node.link && !node.link.hidden) node.link.hidden = true;
    if (!alive && !hits) {
      node.hidden = true;
      continue;
    }
    const at = W.project(e, lift(e));
    const foot = W.project(e);
    const onScreen =
      e.actor.model.visible && foot.y >= 10 && at.y <= innerHeight && foot.x >= 0 && foot.x <= innerWidth;
    node.hidden = !onScreen || !alive;
    if (!onScreen && hits) {
      notices = notices.filter((n) => n.victim !== e);
      hits.remove();
      e.hitRow = null;
      continue;
    }
    if (hits) {
      hits.hidden = !onScreen;
      hits.classList.toggle('lethal', !alive);
      hits.classList.toggle('lit', !alive && e.litUntil > elapsed);
    }
    if (onScreen) {
      const tip = W.labelTip(e, lift(e) - 0.23);
      // Follow a giant's crouch. Standing rig height can put a slamming
      // monster's warning well above its shoulders and over a nearby prop.
      const base = { ...at };
      if (alive) at.y = Math.max(at.y, tip.y - 48);
      if (alive && e.rig === 'ice-ogre') {
        at.x = tip.x - 55;
        at.y = tip.y - 111;
      }
      visible.push({ node, hits, alive, at, tip, base, foot, boss: e.boss });
    }
    if (node.hidden) continue;
    if (!node.firstChild) {
      node.className = 'tag hp';
      node.innerHTML = '<span></span><div role="meter" aria-valuemin="0"><i></i><b></b></div>';
      node.firstChild.style.setProperty('--notch', 100 * (1 - W.goldWindow / e.move.time) + '%');
      node.title = e.name + ' · ' + e.move.name;
      node.lastChild.setAttribute('aria-label', e.name + ' life');
    }
    const label =
      e.ice > 0
        ? 'Frozen'
        : e.attack
          ? e.attack.keeper
            ? '→ Keeper'
            : e.move.name
          : e.stun > 0
            ? 'Staggered'
            : e === selected || e.captain || e.raider
              ? e.name
              : '';
    node.classList.toggle('captain', !!e.captain);
    node.classList.toggle('marked', e === selected);
    node.classList.toggle('picked', e === selectedFoe);
    node.classList.toggle('lit', e.litUntil > elapsed);
    node.classList.toggle('casting', !!e.attack);
    node.classList.toggle('imminent', !!e.attack && e.attack.time < W.goldWindow);
    node.classList.toggle('danger', !!e.attack && dist(s, e.attack) <= e.attack.radius);
    if (e.attack) {
      node.firstChild.style.setProperty('--charge', 1 - e.attack.time / e.move.time);
    }
    node.classList.toggle('frozen', e.ice > 0);
    if (node.firstChild.textContent !== label) node.firstChild.textContent = label;
    const bar = node.lastChild;
    if (node.life !== e.hp || node.max !== e.max) {
      node.life = e.hp;
      node.max = e.max;
      bar.setAttribute('aria-valuenow', e.hp);
      bar.setAttribute('aria-valuemax', e.max);
      bar.firstChild.style.width = (100 * e.hp) / e.max + '%';
      bar.lastChild.textContent = e.hp + ' / ' + e.max;
    }
  }
  if (!visible.length && !notices.length) return;
  visible.sort((a, b) => Number(b.alive) - Number(a.alive) || a.tip.y - b.tip.y);
  const panels = ['topLeft', 'mapbox', 'boss', 'belt', 'caption', 'prompt'].map($);
  if ($('toast').style.opacity === '1') panels.push($('toast'));
  const placed = [...panels, ...objects.map((a) => a.label)]
    .filter((node) => !node.hidden)
    .map((node) => node.getBoundingClientRect())
    .map((r) => ({ x: (r.left + r.right) / 2, width: r.width, top: r.top, bottom: r.bottom }));
  // On portrait screens, label rows start below the tracker and minimap.
  const ceiling = innerWidth <= 600 ? Math.max(placed[0].bottom, placed[1].bottom) : 0;
  const hud = [...placed];
  // Reserve quest props before their action appears at the end of the fight.
  for (const a of objects) {
    if (!a.relic || dist(a, s) > 13) continue;
    const dx = Math.sin(W.cameraYaw),
      dz = Math.cos(W.cameraYaw);
    const feet = W.project({ x: a.x - dx * 1.15, z: a.z - dz * 1.15 });
    const head = W.project({ x: a.x + dx * 1.15, z: a.z + dz * 1.15 }, 2.5);
    const left = W.project({ x: a.x + dz * 1.2, z: a.z - dx * 1.2 }, 1.5);
    const right = W.project({ x: a.x - dz * 1.2, z: a.z + dx * 1.2 }, 1.5);
    placed.push({
      x: (left.x + right.x) / 2,
      width: right.x - left.x + 24,
      top: head.y - 38,
      bottom: feet.y,
    });
  }
  // Leave the paladin's casting pose and the boss's face visible.
  if (s.zone) {
    const top = W.project(s, 2.1),
      waist = W.project(s, 0.68);
    placed.push({ x: top.x, width: Math.max(50, waist.y - top.y), top: top.y, bottom: waist.y });
    hud.push(placed.at(-1));
    for (const b of visible) {
      if (b.boss) placed.push({ x: b.tip.x, width: 62, top: b.tip.y - 30, bottom: b.tip.y + 28 });
    }
  }
  // Give each anchor a little space. Several heads close together should
  // push their groups to either side rather than get buried under them.
  for (const b of visible) {
    if (b.alive && b.tip.y > b.at.y - 4)
      placed.push({ x: b.tip.x, width: 12, top: Math.max(b.at.y + 4, b.tip.y - 8), bottom: b.tip.y + 9 });
  }
  // Measure each foe's entire group before positioning any of them.
  for (const b of visible) {
    b.meterWidth = b.node.offsetWidth;
    b.meterHeight = b.node.offsetHeight;
    b.hitWidth = b.hits?.offsetWidth ?? 0;
    b.width = Math.max(b.meterWidth, b.hitWidth);
    b.h = b.meterHeight + (b.hits?.offsetHeight ?? 0);
  }
  for (const b of visible) {
    // When a foe falls, keep recent hits next to its last meter instead
    // of snapping down to the floor. Use offsets so camera motion still tracks it.
    let { x, y } = b.at;
    if (!b.alive && b.node.lastAnchor) {
      x += b.node.lastAnchor.x;
      y += b.node.lastAnchor.y;
    }
    const spot = noticeSpot(
      x,
      y,
      b.width,
      b.h,
      placed,
      b.alive ? (b.node.classList.contains('picked') ? Math.min(ceiling, 38) : ceiling) : 0,
      b.tip,
    );
    if (b.alive) b.node.lastAnchor = { x: spot.x - b.base.x, y: spot.y - b.meterHeight - b.base.y };
    if (b.alive) positionLabel(b.node, spot.x, spot.y);
    if (b.hits) positionLabel(b.hits, spot.x, spot.y - b.meterHeight);
    b.bounds = { x: spot.x, width: b.width, top: spot.y - b.h, bottom: spot.y };
    b.bounds.tip = b.tip;
    placed.push(b.bounds);
  }
  for (const b of visible) {
    const blocked = (tip) => hud.some((box) => crosses(b.bounds.x, b.bounds.bottom - 8, tip.x, tip.y, box));
    if (b.tip.y < 5 || blocked(b.tip)) b.tip = b.foot;
    if (!blocked(b.tip)) linkMeter(b, placed);
  }
  // Keep loot off the hero's feet and the danger ring while it rises.
  if (s.zone && notices.some((n) => n.lootDrop)) {
    const waist = W.project(s, 0.7),
      toes = W.project(s);
    placed.push({ x: toes.x, width: 92, top: waist.y, bottom: toes.y + 50 });
  }
  drawNotices(placed);
}

function positionLabel(node, x, y) {
  node.style.left = x + 'px';
  node.style.top = y + 'px';
}

// Behind both the opaque nameplates and value rows, so a displaced
// meter can point all the way to its owner without striking through text.
function linkMeter({ node, alive, at, tip, bounds }, placed) {
  if (alive && Math.abs(bounds.x - at.x) < 5 && Math.abs(bounds.bottom - at.y) < 5 && tip.y - at.y < 45)
    return;
  const x = bounds.x;
  const y = bounds.bottom - 8;
  if (placed.some((b) => b.tip && b !== bounds && crosses(x, y, tip.x, tip.y, b))) return;
  const dx = tip.x - x,
    dy = tip.y - y;
  const distance = Math.hypot(dx, dy);
  if (distance < 5 || distance > (alive ? 166 : 280)) return;
  if (!node.link) {
    node.link = document.createElement('i');
    $('links').append(node.link);
  }
  // Loot, Evade and incoming damage labels must leave the leader clear.
  placed.push({
    x: (x + tip.x) / 2,
    width: Math.abs(dx) + 6,
    top: Math.min(y, tip.y) - 3,
    bottom: Math.max(y, tip.y) + 3,
  });
  const line = node.link;
  line.hidden = false;
  line.classList.toggle('aimed', alive && node.classList.contains('marked'));
  line.classList.toggle('spent', !alive);
  line.style.width = distance + 'px';
  line.style.transform = 'translate(' + x + 'px,' + y + 'px) rotate(' + Math.atan2(dy, dx) + 'rad)';
}

// Segment vs. rectangle, with a small margin for the visible line.
function crosses(x, y, tx, ty, box) {
  const dx = tx - x,
    dy = ty - y,
    w = box.width / 2 + 2,
    h = (box.bottom - box.top) / 2 + 2;
  const mx = (tx + x) / 2 - box.x,
    my = (ty + y - box.bottom - box.top) / 2;
  return (
    Math.abs(mx) < w + Math.abs(dx) / 2 &&
    Math.abs(my) < h + Math.abs(dy) / 2 &&
    Math.abs(mx * dy - my * dx) <= w * Math.abs(dy) + h * Math.abs(dx)
  );
}
// Find the nearest gap on the rising text's row or along an obstacle's edge.
// Coordinates are the bottom center, as for the meters.
function noticeSpot(x, y, width, h, placed, ceiling = 0, tip) {
  const pad = 4,
    half = width / 2 + pad;
  const minBottom = Math.min(innerHeight - pad, ceiling + h + pad);
  x = Math.max(half, Math.min(innerWidth - half, x));
  y = Math.max(minBottom, Math.min(innerHeight - pad, y));
  const clear = placed.every(
    (b) => y <= b.top - pad || y >= b.bottom + pad + h || Math.abs(b.x - x) >= b.width / 2 + half,
  );
  // Keep stacked groups from obscuring one another's line to the mesh.
  const crowded = (cx, bottom) => {
    if (!tip) return false;
    const box = { x: cx, width, top: bottom - h, bottom };
    return placed.some(
      (b) =>
        b.tip &&
        (crosses(cx, bottom - 8, tip.x, tip.y, b) || crosses(b.x, b.bottom - 8, b.tip.x, b.tip.y, box)),
    );
  };
  if (clear && !crowded(x, y)) return { x, y };
  const rows = [y, ...(tip ? [tip.y + 8] : []), ...placed.flatMap((b) => [b.top - pad, b.bottom + pad + h])];
  placed.sort((a, b) => a.x - a.width / 2 - (b.x - b.width / 2));
  let best = { x, y },
    cost = Infinity;
  for (const bottom of rows) {
    const rise = (bottom - y) ** 2;
    if (bottom < minBottom || bottom > innerHeight - pad || rise >= cost) continue;
    let left = half;
    function gap(right) {
      right = Math.min(right, innerWidth - half);
      if (left > right) return;
      const center = Math.max(left, Math.min(x, right));
      const blocked = crowded(center, bottom);
      // Try both flanks if the nearest gap stacks a pair of labels.
      function consider(cx, obstructed) {
        const distance = (cx - x) ** 2 + rise + (obstructed ? 22000 : 0);
        if (distance < cost) {
          cost = distance;
          best = { x: cx, y: bottom };
        }
      }
      consider(center, blocked);
      if (blocked)
        for (const other of [Math.max(left, center - width), Math.min(right, center + width)])
          consider(other, crowded(other, bottom));
    }
    for (const b of placed) {
      if (bottom <= b.top - pad || bottom >= b.bottom + pad + h) continue;
      gap(b.x - b.width / 2 - half);
      left = Math.max(left, b.x + b.width / 2 + half);
    }
    gap(innerWidth - half);
  }
  return best;
}

function drawNotices(placed) {
  const floating = notices.filter((n) => !n.victim);
  for (const n of floating) {
    n.width ??= n.node.offsetWidth;
    n.h ??= n.node.offsetHeight;
  }
  for (const n of floating) {
    const p = W.project(n, 1.65 + elapsed - n.t);
    const source = n.dropSource?.hitRow;
    if (source) {
      // Pair the reward with its owner's lethal strike, above the ring.
      p.x = parseFloat(source.style.left);
      p.y = parseFloat(source.style.top) - 33;
      n.dx = n.dy = 0;
    } else if (n.lootDrop) p.y += 28;
    const margin = n.width / 2 + 8;
    p.x = Math.max(margin, Math.min(innerWidth - margin, p.x));
    p.y = Math.max(n.h + 4, Math.min(innerHeight - 4, p.y));
    const spot = noticeSpot(p.x + n.dx, p.y + n.dy, n.width, n.h, placed);
    n.dx = spot.x - p.x;
    n.dy = spot.y - p.y;
    positionLabel(n.node, spot.x, spot.y);
    placed.push({ x: spot.x, width: n.width, top: spot.y - n.h, bottom: spot.y });
  }
}
// Preserve text nodes between changes. Rebuilding the belt and prompt on
// every frame triggers layout and can remove a pressed keycap mid-gesture.
function text(node, value) {
  if (node.textContent !== value) node.textContent = value;
}
function draw() {
  if (!ready) return;
  let { title, task, sub, aim } = objective();
  // Show the primary projectile target through impact. A manual mark
  // is independent of a one-off right click and keeps its meter diamond.
  const shot = enemies.find((e) => e.litUntil > elapsed);
  W.render(s, shot);
  const road = s.zone ? 0 : roadAt(s.x, s.z);
  if (!s.zone && (target || road)) {
    aim = target || objects.find((a) => a.dest === road);
    title = aim.name;
    task = aim.dest ? bearings[aim.dest] + ' · ' + (questActive(s, aim.dest) ? 'Oath' : 'Hunt') : 'Town';
    sub = target ? 'Walking' : 'On foot';
  }
  const viaFork = !s.zone && aim && road !== roadAt(aim.x, aim.z) && dist(s, fork) > 6;
  const metres = !aim ? 0 : viaFork ? dist(s, fork) + dist(fork, aim) : dist(s, aim);
  text($('chapter'), sub + '   ◆   J');
  text($('quest'), title);
  text($('task'), task + (aim ? ' · ' + Math.round(metres) + ' m' : ''));
  minimap(viaFork ? fork : aim);
  const boss = enemies.find((e) => e.boss && e.alert && e.hp > 0);
  $('boss').hidden = !boss && !rescue;
  $('boss').classList.toggle('protect', !!rescue);
  if (rescue) {
    text($('boss').querySelector('span'), 'Keeper · ' + Math.max(0, rescue.hp) + ' / 100');
    $('boss').querySelector('i').style.width = Math.max(0, rescue.hp) + '%';
  }
  if (boss) {
    text($('boss').querySelector('span'), boss.name);
    $('boss').querySelector('i').style.width = (100 * boss.hp) / boss.max + '%';
  }
  const near = nearest(s, objects);
  $('prompt').hidden = !near || dist(near, s) > 2.1 || (!!rescue && near.goal);
  if (!$('prompt').hidden) {
    const prompt = $('prompt');
    const action = name(near) + (near.dest === 0 ? ' · Foes return on re-entry' : '');
    if (prompt.action !== action) {
      prompt.action = action;
      prompt.innerHTML = '<kbd>E</kbd> &nbsp; ' + action;
    }
  }
  let panels;
  for (const a of objects) {
    const node = a.label;
    if (
      (a.fieldSite != null && !fieldOpen(a) && !(expedition(s).seals[expedition(s).district] & a.bit)) ||
      (a.passage && !(expedition(s).seals[expedition(s).district] & 4)) ||
      dist(s, a) >= 11 ||
      (a.goal && questActive(s) && (!bossDead(s) || rescue))
    ) {
      node.hidden = true;
      continue;
    }
    const at = W.project(a, lift(a));
    if (a.goal && (a === aim || a.relic) && dist(s, a) < 5) {
      at.x = Math.max(1, Math.min(innerWidth - 1, at.x));
      at.y = Math.max(28, Math.min(innerHeight * 0.75, at.y));
    }
    if (a.dest > 0 && at.y > 0 && at.y < 150 && at.x < 310) at.y = 150;
    node.hidden =
      at.y > innerHeight * 0.82 || (a.sign ? at.y <= 0 : at.y < 18 || at.x < 0 || at.x > innerWidth);
    if (node.hidden) continue;
    if (a.dest > 0) at.x = Math.max(90, Math.min(innerWidth - 90, at.x));
    if ((a.actor && !s.zone) || a.goal || a.chest || a.seal || a.beacon) {
      // The Pack and tracker must never intercept a shop or rescue tap.
      panels ??= ['topLeft', 'mapbox'].map((id) => $(id).getBoundingClientRect());
      const half = Math.max(44, name(a).length * 4 + 16);
      at.x = Math.max(half, Math.min(innerWidth - half, at.x));
      for (const rect of panels) {
        if (
          at.x + half > rect.left &&
          at.x - half < rect.right &&
          at.y > rect.top - 3 &&
          at.y < rect.bottom + 26
        )
          at.y = rect.top > innerHeight * 0.5 ? rect.top - 4 : rect.bottom + 26;
      }
    }
    const tag = a === aim ? 'goal' : '';
    const text = a.sign
      ? '<small>NORTH GATE</small>' +
        areas
          .slice(1)
          .map((place, i) => '<span><b>' + bearings[i + 1] + '</b> ' + place + '</span>')
          .join('')
      : (a === aim ? '◆ ' : '') + name(a);
    node.className =
      'tag ' + (a.sign ? 'waypost' : tag) + (a.seal ? ' seal' : a.chest ? ' chest' : a.goal ? ' exit' : '');
    if (node.content !== text) {
      node.innerHTML = text;
      node.content = text;
    }
    if (a.sign) {
      const half = node.offsetWidth / 2;
      const height = node.offsetHeight;
      at.x = Math.max(half + 6, Math.min(innerWidth - half - 6, at.x));
      at.y = Math.max(210, height + 6, at.y);
      panels ??= ['topLeft', 'mapbox'].map((id) => $(id).getBoundingClientRect());
      for (const rect of panels) {
        if (at.x + half > rect.left - 6 && at.x - half < rect.right + 6)
          at.y = Math.max(at.y, rect.bottom + height + 6);
      }
    }
    node.style.left = at.x + 'px';
    node.style.top = at.y + 'px';
  }
  drawCombatLabels(nearest(s, alive()));
  for (const [k, max] of [
    ['hp', life(s)],
    ['mp', mana(s)],
  ]) {
    $(k).style.setProperty('--empty', 100 - (100 * s[k]) / max + '%');
    text($(k).querySelector('b'), s[k] + ' / ' + max);
  }
  const lv = level(s);
  text(
    $('stats'),
    'Lv ' +
      lv +
      '   ◆   ' +
      wallet() +
      '   ◆   ' +
      (lv === 10 ? 'Max rank' : s.xp + ' / ' + ranks[lv] + ' XP'),
  );
  $('xp').firstChild.style.width =
    (lv === 10 ? 100 : (100 * (s.xp - ranks[lv - 1])) / (ranks[lv] - ranks[lv - 1])) + '%';
  text($('skill1').lastChild, String(count('red')));
  text($('skill2').lastChild, String(count('blue')));
  const strikeButton = $('skillSpace'),
    guardButton = $('skillShift');
  const strikeLabel =
    cooldown.counter > 0 ? 'Riposte' : combo === 2 ? finishers[items[s.gear.Weapon].icon] : 'Strike';
  const meleeCue = $('meleeCue');
  const cue = cooldown.counter > 0 ? 'Parried · Strike!' : cooldown.meleeResult > 0 ? meleeResult : '';
  text(meleeCue, cue);
  const guardLabel = cooldown.guard > 0 ? 'Guard' : canParry() ? 'Parry' : 'Dash';
  if (strikeButton.dataset.action !== strikeLabel) {
    strikeButton.dataset.action = strikeLabel;
    strikeButton.setAttribute('aria-label', strikeLabel + ' · ' + strikeButton.title + ' (Space)');
  }
  if (guardButton.dataset.action !== guardLabel) {
    guardButton.dataset.action = guardLabel;
    guardButton.setAttribute('aria-label', guardLabel + ' (Shift)');
    guardButton.title = guardLabel;
    guardButton.firstElementChild.outerHTML = icon(guardLabel === 'Dash' ? null : items[s.gear.Shield]);
  }
  strikeButton.classList.toggle('on', combo === 2 || cooldown.counter > 0);
  text(strikeButton.lastChild, combo === 1 ? '◆' : combo === 2 ? '◆◆' : '');
  $('skill4').classList.toggle('on', active);
  $('skillShift').classList.toggle('on', W.imminentDanger && !(cooldown.shift > 0));
  for (const [k, id] of [
    ['f', '3'],
    ['shift', 'Shift'],
    ['red', '1'],
    ['blue', '2'],
  ])
    $('skill' + id).classList.toggle('cool', cooldown[k] > 0);
  $('wound').style.opacity = Math.max(s.hp < life(s) * 0.28 ? 0.38 : 0, (cooldown.pain || 0) * 2);
}
let last = performance.now();
function speakingActor() {
  const name = speech.speaker;
  return name && objects.find((a) => a.name === name || (a.keeper && name === 'Bell keeper'))?.actor;
}
function frame(now) {
  let d = Math.min(0.09, (now - last) / 1000);
  last = now;
  if (ready && !automatic && !s.zone && ['trade', 'talk'].includes(panel)) {
    W.tick(d, s, enemies, active, s.facing, speakingActor());
    W.render(s);
  } else if (ready && !panel && !automatic) {
    while (d > 0.001) {
      const dt = Math.min(d, 1 / 45);
      tick(dt);
      d -= dt;
    }
    draw();
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
window.addEventListener('resize', () => {
  draw();
  if (panel === 'trade') {
    $('stock').querySelector('.selected')?.scrollIntoView({ block: 'nearest' });
    showStockRange();
  }
});
if (new URLSearchParams(location.search).has('test')) {
  automatic = true;
  window.probe = {
    music,
    get s() {
      return s;
    },
    get panel() {
      return panel;
    },
    get actors() {
      return objects;
    },
    get enemies() {
      return enemies;
    },
    get hero() {
      return hero;
    },
    get ready() {
      return ready;
    },
    get aim() {
      return objective().aim;
    },
    get active() {
      return active;
    },
    get cooldown() {
      return cooldown;
    },
    W,
    refreshLand,
    walkTo,
    keys,
    use,
    draw,
    step(n) {
      for (let i = 0; i < n; i++) tick(1 / 60);
    },
  };
}