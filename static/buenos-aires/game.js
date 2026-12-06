import { drawChart, drawSoundings } from './chart.js';
import { World, clamp, navCenter, depth, riverWidth, plot } from './world.js';
import { buildings, history, legs, passages, scenes, sites } from './story.js';

const $ = (id) => document.getElementById(id);
const SAVE = 'two-foundations-campaign-v1',
  EPISODE = 'two-foundations-episode-v1';
const kinds = Object.keys(buildings),
  jobNames = ['Builders', 'Fishers', 'Woodcutters', 'Farmers', 'Boat crew'];
const defaults = () => ({
  stage: 'ocean',
  slice: false,
  nav: newNav(),
  plots: Array(24).fill(null),
  site: null,
  surveyIndex: 0,
  surveyed: [],
  cursor: 20,
  tool: 'house',
  food: 18,
  wood: 21,
  seed: 6,
  day: 1,
  jobs: [2, 2, 1, 1, 0],
  queue: [],
  log: [],
  soundings: [],
  agreement: null,
  waited: false,
  crisis: { step: 0, strain: 0, loss: 0 },
  plaza: 0,
  route: false,
  season: 0,
  first: null,
  seen: {},
  harvest: 0,
  freight: 0,
  dayResult: '',
  selectedPlot: false,
});
function newNav() {
  return {
    s: 0,
    x: 0,
    yaw: 0,
    sail: 1,
    speed: 0,
    leg: 0,
    lead: null,
    damage: 0,
    helm: null,
    grounded: false,
  };
}
let s,
  world,
  modeKey = SAVE,
  keys = new Set(),
  active = false,
  modal = false,
  tool = 'house',
  noticeUntil = 0,
  uiClock = 0,
  saveClock = 0,
  dockOpen = false;
let muted = localStorage.getItem('two-foundations-muted') === '1',
  audioCtx;
const waves = new Audio('/games-3d/voyager/sounds/waves.wav'),
  music = new Audio('/games-3d/sounds/music/voyager/island-morning.mp3');
waves.loop = music.loop = true;
waves.volume = 0.17;
music.volume = 0.075;
const leaves = new Audio('/games-3d/voyager/sounds/leaves.wav'),
  rain = new Audio('/games-3d/voyager/sounds/rain.wav');
const crisisMusic = new Audio('/games-3d/sounds/music/hell-creek/afterlight.mp3');
for (const [track, volume] of [
  [leaves, 0.09],
  [rain, 0.13],
  [crisisMusic, 0.09],
]) {
  track.loop = true;
  track.volume = volume;
}
const effects = new Map();
function cue(name, volume = 0.2) {
  if (!active || muted || modal) return;
  if (!effects.has(name)) effects.set(name, new Audio('/games-3d/voyager/sounds/' + name + '.wav'));
  const track = effects.get(name);
  track.volume = volume;
  track.currentTime = 0;
  track.play().catch(() => {});
}
function audio() {
  const playing = active && !muted && !modal,
    water = Boolean(s && legs[s.stage]),
    crisis = s?.stage === 'attack';
  for (const [track, wanted] of [
    [waves, water],
    [leaves, !water],
    [music, !crisis],
    [crisisMusic, crisis],
    [rain, s?.stage === 'ocean' && s.nav.leg === 1],
  ]) {
    if (playing && wanted) {
      if (track.paused) track.play().catch(() => {});
    } else track.pause();
  }
  if (!playing) for (const track of effects.values()) track.pause();
  $('mute').textContent = muted ? 'Sound off' : 'Sound on';
}
function chime(low = 430) {
  if (muted) return;
  try {
    audioCtx ??= new AudioContext();
    audioCtx.resume().catch(() => {});
    const osc = audioCtx.createOscillator(),
      gain = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(low, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(low * 1.34, audioCtx.currentTime + 0.15);
    gain.gain.setValueAtTime(0.073, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.28);
    osc.connect(gain).connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + 0.3);
  } catch {}
}
function save() {
  if (!s) return;
  try {
    localStorage.setItem(modeKey, JSON.stringify(s));
  } catch {
    $('saveStatus').textContent = 'Storage unavailable · keep this tab open';
  }
}
function load(key) {
  try {
    const stored = JSON.parse(localStorage.getItem(key));
    if (!stored || !scenes[stored.stage]) return null;
    return { ...defaults(), ...stored };
  } catch {
    return null;
  }
}
function note(line) {
  s.log.push(line);
  save();
}
function tell(line) {
  $('feedback').textContent = line;
  noticeUntil = performance.now() + 3900;
}
const btn = (label, fn, cls = '', disabled = false) => {
  const el = document.createElement('button');
  el.textContent = label;
  el.className = cls;
  el.disabled = disabled;
  el.onclick = fn;
  return el;
};
function close() {
  if ($('dialog').open) $('dialog').close();
  modal = false;
  keys.clear();
  audio();
}
function dialog(label, title, body, actions) {
  if ($('dialog').open) $('dialog').close();
  modal = true;
  keys.clear();
  audio();
  $('dialogBody').innerHTML = '<div class="eyebrow">' + label + '</div><h2>' + title + '</h2>' + body;
  $('dialogActions').replaceChildren(
    ...actions.map(([name, fn], i) =>
      btn(
        name,
        () => {
          close();
          fn?.();
        },
        i ? '' : 'main',
      ),
    ),
  );
  $('dialog').showModal();
  $('dialogActions').querySelector('button')?.focus();
}
$('dialog').addEventListener('cancel', (e) => {
  e.preventDefault();
  if (!dockOpen) close();
});
function notes() {
  dialog(
    'Historical notes',
    'People and places',
    '<p>The two pilots, their book, the households, negotiations and local charts are fictional. Voyages and seasons are compressed.</p>' +
      history
        .map(
          ([date, head, body, url]) =>
            '<div class="entry"><b>' +
            date +
            ' · ' +
            head +
            '</b><p>' +
            body +
            '</p><a href="' +
            url +
            '" target="_blank" rel="noopener">Historical source ↗</a></div>',
        )
        .join(''),
    [['Close']],
  );
}
function escaped(value) {
  const el = document.createElement('span');
  el.textContent = String(value);
  return el.innerHTML;
}
function book() {
  const inherited = scenes[s.stage][0] === 'III',
    entries = s.log.map((l) => '<li>' + escaped(l) + '</li>').join('');
  const depths = s.soundings
    .map((a) => '<li>' + escaped(a.label) + ' · ' + escaped(a.depth) + ' m on the lead</li>')
    .join('');
  dialog(
    'Field journal',
    inherited ? 'The inherited pilot’s book' : 'The pilot’s book',
    '<p>' +
      scenes[s.stage][3] +
      '</p><canvas id="routeChart" style="width:100%;height:auto;border:1px solid #b7ac8d"></canvas>' +
      '<p class="sub">Schematic route · the ring marks this passage.</p>' +
      (entries ? '<h3>Journal</h3><ol>' + entries + '</ol>' : '') +
      (depths
        ? '<h3>Soundings</h3><ol>' + depths + '</ol>'
        : '<p>Cast the lead to record a sounding.</p>'),
    [['Close book'], ['Historical notes', notes]],
  );
  drawChart($('routeChart'), s);
  const local = legs[s.stage] ? s.stage : s.soundings.at(-1)?.stage;
  if (local) {
    const canvas = document.createElement('canvas');
    canvas.style.cssText = 'width:100%;height:auto;border:1px solid #b7ac8d';
    $('routeChart').nextElementSibling.after(canvas);
    drawSoundings(canvas, s, local);
  }
}

function pause() {
  dialog('At anchor', 'Voyage paused', '<p>' + task()[1] + '</p>', [
    ['Resume'],
    ['Pilot’s book', book],
    ['Title screen', home],
  ]);
}
function home() {
  save();
  active = false;
  modal = false;
  dockOpen = false;
  keys.clear();
  audio();
  $('game').hidden = true;
  $('cover').hidden = false;
  cover();
}
function cover() {
  const saved = load(SAVE);
  $('start').textContent = saved
    ? saved.stage === 'end'
      ? 'View campaign ending →'
      : 'Resume voyage →'
    : 'Begin voyage →';
  $('newGame').hidden = !saved;
  $('episode').textContent =
    load(EPISODE)?.stage && load(EPISODE).stage !== 'end'
      ? 'Resume river episode'
      : 'Before the Water Rises';
}
function start(slice = false, fresh = false) {
  setDrawer(false);
  modeKey = slice ? EPISODE : SAVE;
  s = fresh ? null : load(modeKey);
  if (slice && s?.stage === 'end') s = null;
  if (!s) {
    s = defaults();
    s.slice = slice;
    if (slice) s.stage = 'survey';
  }
  tool = s.tool;
  active = true;
  dockOpen = false;
  $('cover').hidden = true;
  $('game').hidden = false;
  try {
    world ??= new World($('view'), pick);
  } catch (error) {
    active = false;
    dialog(
      'Graphics',
      '3D view unavailable',
      '<p>Enable WebGL in your browser to launch the landscape.</p>',
      [['Title screen', home]],
    );
    console.error(error);
    return;
  }
  world.set(s);
  world.resize();
  sync();
  save();
  audio();
  intro();
}
function intro() {
  if (!passages[s.stage] || s.seen[s.stage]) return;
  s.seen[s.stage] = true;
  save();
  const [act, date, name, pilot] = scenes[s.stage];
  dialog(
    'Act ' + act + ' · ' + date,
    name,
    '<p><b>' +
      pilot +
      '</b></p><p>' +
      passages[s.stage] +
      '</p>' +
      (s.stage === 'escape'
        ? '<p>' +
          (s.crisis.loss
            ? 'Five households reached the ferry. A sixth left separately in the smoke.'
            : 'The storekeeper counted six households aboard the ferry.') +
          ' ' +
          (s.burned
            ? 'Fire took one roof before the last family reached the landing.'
            : 'The roofs were still standing when the last family reached the landing.') +
          '</p>'
        : '') +
      (s.stage === 'freshes' && s.agreement === 'shared'
        ? '<p>The net maker points out the deeper approach from the canoe beach you kept clear.</p>'
        : ''),
    [['Continue']],
  );
}
function go(stage) {
  setDrawer(false);
  s.stage = stage;
  s.nav = newNav();
  s.selectedPlot = false;
  dockOpen = false;
  $('feedback').textContent = '';
  if (stage === 'walk') {
    s.cursor = 20;
    s.surveyIndex = s.navIndex ?? 0;
  }
  if (stage === 'camp' || stage === 'town') {
    s.tool = tool = 'house';
    s.cursor = 20;
  }
  sync();
  save();
  intro();
}
function track() {
  return legs[s.stage]?.[s.nav.leg];
}
function count(type) {
  return s.plots.filter((a) => a === type).length;
}
function stocks() {
  return [
    ['Food', s.food],
    ['Timber', s.wood],
    ['Seed', s.seed],
  ];
}
function needed(city = false) {
  return [
    ['landing', 1],
    ['house', 2],
    ['store', 1],
    ['farm', city ? 2 : 1],
    ['fort', 1],
  ];
}
function completeBuild(city = false) {
  return needed(city).every(([k, n]) => count(k) >= n);
}
function targetCell() {
  if (s.stage === 'walk') return s.surveyIndex * 4 + 2;
  if (s.stage === 'plaza') return [8, 9][s.plaza] ?? 9;
  if (s.stage === 'attack') {
    const cs = s.crisis.step;
    return (
      [
        s.plots.indexOf('fort'),
        s.plots.indexOf('house'),
        s.plots.indexOf('store'),
        s.plots.indexOf('landing'),
      ][cs] ?? 20
    );
  }
  return -1;
}
function gridName(i) {
  return String.fromCharCode(65 + (i % 6)) + (1 + Math.floor(i / 6));
}
function groundTask() {
  return s.stage === 'walk'
    ? sites[s.surveyIndex].feature
    : s.stage === 'plaza'
      ? 'Plaza stake'
      : (['Fort bell', 'Households', 'Seed store', 'Ferry'][s.crisis.step] ?? 'Ferry');
}
function task() {
  if (track()) {
    const leg = track();
    return [leg[2], navGoal(), null];
  }
  if (s.stage === 'walk')
    return [
      sites[s.surveyIndex].name,
      sites[s.surveyIndex].shore + ' Move to ' + gridName(targetCell()) + ' and inspect it.',
    ];
  if (s.stage === 'camp' || s.stage === 'town')
    return [
      s.stage === 'camp' ? 'Build the first camp' : 'Build the river port',
      'Select a building and a plot. Assign households, then end the day to finish work and gather supplies.',
    ];
  if (s.stage === 'attack')
    return [
      groundTask(),
      [
        'Reach the wooden fort and ring the bell.',
        'Bring the families from the house to shelter.',
        'Carry the injured storekeeper and recover the seed.',
        'Call back the ferry and bring the people aboard.',
      ][s.crisis.step] +
        ' Go to ' +
        gridName(targetCell()) +
        '.',
    ];
  if (s.stage === 'plaza')
    return [
      'Stake the plaza',
      'Walk the survey cord to ' + gridName(targetCell()) + ' and set stake ' + (s.plaza + 1) + ' of 2.',
    ];
  if (s.stage === 'outpost') {
    if (s.outpost.jetty === null)
      return [
        'Place the jetty',
        'Choose a waterfront plot on row 4. Your crew will stake a jetty at that point on the bank.',
      ];
    if (s.outpost.yard === null)
      return [
        'Lay out the timber yard',
        'Choose an inland plot for the cut timber. A yard within three plots of the jetty can load eight timbers per trip.',
      ];
    return [
      'Load the timber boat',
      s.outpost.load +
        ' lengths are stacked at the jetty. Carry this first load downriver to open the route.',
    ];
  }
  if (s.stage === 'season')
    return [
      'Keep the port supplied',
      'Complete three seasonal watches with six households sheltered, a boat crew on the charted route, a working farm, and food in store.',
    ];
  return [
    s.slice ? 'Before the water rises' : 'A town on the river',
    s.slice
      ? 'Your seed cargo is ashore. The river shows what your choice of bank cost.'
      : 'The first harvest is in. The timber crews know the way home.',
  ];
}
function navGoal() {
  if (s.nav.grounded)
    return 'The keel touched bottom. Steer toward midstream or use Push off to refloat.';
  if (atMark())
    return requiresLead() && !chartedHere()
      ? 'At the mark. Cast the lead here before coming alongside.'
      : 'Within reach. Come alongside to carry out the next task.';
  if (s.stage === 'ocean')
    return [
      'Steer toward the straggling ship. Set full canvas for speed or reef to slow down.',
      'Approach the squall marker under reefed sail to spare the rigging.',
      'Bring the convoy to anchor in the estuary.',
    ][s.nav.leg];
  return 'Follow the channel to ' + track()[2] + '. Steer toward the pennant and cast the lead near it.';
}
function requiresLead() {
  return ['survey', 'timber', 'return', 'downriver', 'escape'].includes(s.stage);
}
function chartedHere() {
  return s.nav.lead?.leg === s.nav.leg && Math.abs(s.nav.lead.at - track()[0]) <= 18;
}
function gap() {
  const l = track(),
    n = s.nav;
  return l ? Math.hypot(l[0] - n.s, navCenter(s.stage, l[0]) + l[1] - n.x) : Infinity;
}
function atMark() {
  return gap() < 13;
}
function cast() {
  if (!track()) return;
  const n = s.nav,
    near = gap() < 19,
    d = depth(s.stage, n.s, n.x).toFixed(1);
  n.lead = { leg: n.leg, at: n.s, depth: d };
  const label = near ? track()[2] : scenes[s.stage][2] + ' at ' + Math.round(n.s) + ' m';
  if (!s.soundings.some((a) => a.stage === s.stage && a.label === label))
    s.soundings.push({ stage: s.stage, label, depth: d, at: n.s, cross: n.x - navCenter(s.stage, n.s) });
  chime(390);
  cue('paddling', 0.13);
  tell(d + ' metres on the lead' + (near ? ' · approach recorded' : ' · sounded here'));
  sync();
  save();
}
function sail(amount) {
  if (!track()) return;
  s.nav.sail = clamp(s.nav.sail + amount, 0, 2);
  cue('gust', 0.12);
  s.nav.helm = null;
  sync();
  save();
}
function push() {
  const n = s.nav;
  n.x = navCenter(s.stage, n.s);
  n.grounded = false;
  n.yaw = 0;
  n.helm = null;
  n.sail = 1;
  note('Refloated the boat on the inner channel.');
  sync();
  tell('Crew aboard. The boat is afloat again.');
}
function steerStep(dir) {
  const n = s.nav;
  n.helm = n.x + dir * 7;
  n.sail = Math.max(1, n.sail);
  save();
}
function pick(hit) {
  if (!active || modal) return;
  if ('helm' in hit) {
    s.nav.helm = hit.helm;
    s.nav.sail = Math.max(1, s.nav.sail);
    return;
  }
  if (!$('drawer').hidden) setDrawer(false);
  select(hit.cell);
}
function select(i) {
  if (i === s.cursor && s.selectedPlot) {
    landAction();
    return;
  }
  if (s.stage === 'attack') walkCost(i);
  s.cursor = i;
  s.selectedPlot = true;
  sync();
  save();
}
function walkCost(i) {
  const a = s.cursor,
    b = i,
    dist = Math.abs((a % 6) - (b % 6)) + Math.abs(((a / 6) | 0) - ((b / 6) | 0));
  s.crisis.strain += dist * (count('lane') ? 0.65 : 1);
}
function move(dx, dy) {
  const i = clamp((s.cursor % 6) + dx, 0, 5) + clamp(((s.cursor / 6) | 0) + dy, 0, 3) * 6;
  if (s.stage === 'attack') walkCost(i);
  s.cursor = i;
  s.selectedPlot = true;
  sync();
  save();
}
function proceedLeg() {
  s.nav.leg++;
  s.nav.lead = null;
  s.nav.helm = null;
  dockOpen = false;
  save();
  sync();
}
function choice(label, title, body, options) {
  dockOpen = true;
  dialog(
    label,
    title,
    '<p>' + body + '</p>',
    options.map(([text, fn]) => [
      text,
      () => {
        dockOpen = false;
        fn();
      },
    ]),
  );
}
function landfall() {
  if (!track() || modal) return;
  if (s.nav.grounded) {
    push();
    return;
  }
  if (!atMark()) {
    tell('Steer toward ' + track()[2] + '. ' + Math.ceil(gap()) + ' m remain.');
    return;
  }
  if (requiresLead() && !chartedHere()) {
    tell('Cast the lead beside this mark first.');
    return;
  }
  chime();
  const leg = s.nav.leg,
    last = leg === legs[s.stage].length - 1;
  if (s.stage === 'ocean') {
    if (leg === 0) {
      choice(
        'Convoy watch',
        'A sail astern',
        'The slow ship carries the spare cordage. Waiting costs two measures of food.',
        [
          [
            'Wait for her',
            () => {
              s.waited = true;
              s.food -= 2;
              note('Waited for the slower ship and recovered spare cordage.');
              proceedLeg();
            },
          ],
          [
            'Hold course',
            () => {
              note('Kept daylight and provisions. The slow ship fell behind.');
              proceedLeg();
            },
          ],
        ],
      );
      return;
    }
    if (leg === 1) {
      if (s.nav.sail === 2 && !s.waited) {
        s.nav.damage++;
        s.wear = 1;
        s.wood = Math.max(0, s.wood - 2);
        note('A torn spar cost two timbers in the squall.');
      } else note('The convoy came through the squall with sound rigging.');
      proceedLeg();
      return;
    }
    go('survey');
    return;
  }
  if (s.stage === 'survey') {
    s.navIndex = leg;
    s.surveyNav = { ...s.nav };
    go('walk');
    return;
  }
  if (s.stage === 'freshes') {
    if (!last) {
      note('Transferred the last seed sacks into the riverboat.');
      proceedLeg();
      return;
    }
    const lost =
      s.site === 0 && !count('store') ? 3 : s.site === 0 && s.plots.slice(18).includes('store') ? 2 : 0;
    s.seed = Math.max(0, s.seed + 4 - lost);
    if (s.site === 1) {
      s.food = Math.max(0, s.food - 2);
      note('Two rations paid for the long carry to the dry store.');
    }
    note(
      lost
        ? 'Floodwater spoiled two measures of seed at the low store.'
        : 'The raised store kept the seed cargo dry.',
    );
    go(s.slice ? 'end' : 'attack');
    return;
  }
  if (s.stage === 'escape') {
    if (!last) {
      note(
        leg === 0
          ? 'The ferry took the remaining households aboard.'
          : 'Copied the Paraná sounding for the next pilot.',
      );
      proceedLeg();
      return;
    }
    s.first = {
      site: s.site,
      plots: [...s.plots],
      saved: 6 - s.crisis.loss,
      agreement: s.agreement,
      seed: s.seed,
      burned: s.burned ?? 0,
    };
    note('1541 · Reached Asunción with the pilot’s book and ' + s.first.saved + ' households.');
    go('downriver');
    return;
  }
  if (s.stage === 'downriver') {
    if (leg === 1) {
      const old = s.soundings.find((a) => a.stage === 'escape' && a.label === 'Paraná reach');
      note(
        'Compared the old Paraná sounding (' +
          (old?.depth ?? 'unknown') +
          ' m) with today’s ' +
          s.nav.lead.depth +
          ' m.',
      );
    }
    if (!last) {
      proceedLeg();
      return;
    }
    s.plots = Array(24).fill(null);
    s.queue = [];
    s.cursor = 20;
    s.food = 20;
    s.wood = 22;
    s.seed = 8;
    s.jobs = [2, 1, 2, 1, 0];
    s.day = 1;
    s.harvest = 0;
    s.plaza = 0;
    s.dayResult = '';
    go('plaza');
    return;
  }
  if (s.stage === 'timber') {
    if (!last) {
      proceedLeg();
      return;
    }
    s.townPlots = s.plots;
    s.plots = Array(24).fill(null);
    s.outpost = { jetty: null, yard: null, load: 0 };
    s.cursor = 19;
    go('outpost');
    return;
  }
  if (s.stage === 'return') {
    if (!last) {
      proceedLeg();
      return;
    }
    s.wood += s.outpost?.load ?? 8;
    s.freight++;
    note('The first loaded timber boat reached Trinidad.');
    go('season');
  }
}
function inspectBank() {
  const site = sites[s.surveyIndex];
  if (!s.surveyed.includes(s.surveyIndex)) {
    s.surveyed.push(s.surveyIndex);
    note(site.name + ' · ' + site.note);
  }
  const options = s.surveyed.map((i) => [
    'Settle ' + sites[i].name,
    () => {
      s.site = i;
      s.agreement = null;
      go('camp');
    },
  ]);
  if (s.surveyIndex < 2)
    options.push([
      'Survey another bend (1 food)',
      () => {
        s.food = Math.max(0, s.food - 1);
        s.stage = 'survey';
        s.nav = { ...s.surveyNav };
        proceedLeg();
      },
    ]);
  choice('Shore survey', site.feature, site.note, options);
}
function negotiate() {
  choice(
    'At the fishing bank',
    'Room for the canoes',
    'The net maker draws her canoe onto the gravel. “We pull our nets up here. If your barrels cover the bank, where shall we dry them?” The other beach adds a carry. What will the unloading crew do?',
    [
      [
        'Move the unloading place',
        () => {
          s.agreement = 'shared';
          note('Left the canoe beach accessible. The fishing household offered an exchange.');
          s.food += 3;
          sync();
          save();
        },
      ],
      [
        'Keep the short haul',
        () => {
          s.agreement = 'closed';
          note(
            'The unloading crew kept the short haul. The household moved its canoes and declined exchange.',
          );
          sync();
          save();
        },
      ],
    ],
  );
}
function queueBuild() {
  const i = s.cursor,
    k = tool,
    c = buildings[k];
  if (s.plots[i] || s.queue.some((q) => q.i === i)) {
    tell('This plot is already in use.');
    return;
  }
  if (i === 18 && s.agreement === null) {
    tell('Meet the fishing household before building on the canoe beach.');
    return;
  }
  if (k === 'landing' && (i < 18 || (s.agreement === 'shared' && i === 18))) {
    tell('Choose an open waterfront plot on row 4.');
    return;
  }
  if (s.agreement === 'shared' && i === 18) {
    tell('The canoe beach stays open under your agreement.');
    return;
  }
  if (s.wood < c.wood || (k === 'farm' && s.seed < 2)) {
    tell('Gather timber or obtain seed before laying this out.');
    return;
  }
  s.wood -= c.wood;
  if (k === 'farm') s.seed -= 2;
  s.queue.push({ i, k });
  cue('build', 0.24);
  s.selectedPlot = false;
  chime(320);
  sync();
  save();
  tell(c.name + ' marked on ' + gridName(i) + '. Builders work at day’s end.');
}
function clearPlot() {
  const i = s.cursor,
    queued = s.queue.find((q) => q.i === i),
    kind = queued?.k ?? s.plots[i];
  if (!buildings[kind]) return;
  const refund = queued ? buildings[kind].wood : Math.floor(buildings[kind].wood / 2);
  choice(
    'Works ledger',
    (queued ? 'Cancel ' : 'Dismantle ') + buildings[kind].name + '?',
    gridName(i) + ' will become available. The crew can recover ' + refund + ' timber.',
    [
      ['Keep it', () => {}],
      [
        'Clear the plot',
        () => {
          if (queued) s.queue = s.queue.filter((q) => q !== queued);
          else s.plots[i] = null;
          s.wood += refund;
          if (queued && kind === 'farm') s.seed += 2;
          s.selectedPlot = false;
          sync();
          save();
          tell('Plot cleared. ' + refund + ' timber recovered.');
        },
      ],
    ],
  );
}
function adjust(job, change) {
  if (change > 0 && s.jobs.reduce((a, b) => a + b, 0) >= 6) {
    tell('Release one household from another job first.');
    return;
  }
  s.jobs[job] = clamp(s.jobs[job] + change, 0, 6);
  sync();
  save();
}
function day(refit = false) {
  let built = 0;
  const [builders, fish, wood, farm, crew] = s.jobs;
  const repair = refit === true && s.wear && builders > 0 && s.wood >= 2 && s.food > 0;
  if (repair) {
    s.wood -= 2;
    s.wear = 0;
  }
  const workingBuilders = s.food > 0 ? builders - (repair ? 1 : 0) : 0;
  for (let i = 0; i < workingBuilders && s.queue.length; i++) {
    const q = s.queue.shift();
    s.plots[q.i] = q.k;
    built++;
  }
  const carrying = s.site === 1 && s.stage === 'camp' ? 1 : 0;
  const shipment = s.route && crew ? crew * (s.outpost?.load === 6 ? 2 : 3) : 0;
  s.wood += Math.max(0, wood * 3 - carrying) + shipment;
  let harvest = 0;
  if (s.day % 3 === 0 && farm && count('farm')) {
    harvest = Math.min(farm, count('farm')) * 7;
    s.seed += Math.min(2, farm);
    s.harvest += harvest;
  }
  const gain = fish * (s.agreement === 'closed' ? 2 : 3) + harvest;
  s.food = Math.max(0, s.food + gain - 4);
  s.day++;
  s.dayResult =
    (built ? built + ' built. ' : '') +
    'Fish and grain +' +
    gain +
    ' · stores −4 · wood +' +
    (Math.max(0, wood * 3 - carrying) + shipment) +
    '.';
  if (s.stage === 'season') {
    if (crew && farm && count('house') >= 2 && s.food >= 4) {
      s.season++;
      s.freight += crew;
      s.dayResult += ' Seasonal watch ' + s.season + '/3.';
    } else s.dayResult += ' Assign farmers and a boat crew, and keep four food in store.';
  }
  if (repair) s.dayResult += ' One carpenter spent the day refitting the boat.';
  if (!repair && !workingBuilders && builders && s.queue.length)
    s.dayResult += ' Builders waited for rations.';
  chime(270);
  sync();
  save();
}
function buildAction() {
  if (s.agreement === null) {
    negotiate();
    return;
  }
  const city = s.stage === 'town';
  if (!completeBuild(city)) {
    tell('Complete the buildings listed in the works ledger.');
    return;
  }
  if (s.food < 4) {
    tell('The port needs four food to provision the boat. Assign a fishing household.');
    return;
  }
  if (city && s.harvest === 0) {
    tell('Keep a farmer at work through a harvest on every third day.');
    return;
  }
  go(city ? 'timber' : 'freshes');
}
function outpostAction() {
  const post = s.outpost,
    i = s.cursor;
  if (post.jetty === null) {
    if (i < 18) {
      tell('Choose a waterfront plot on row 4.');
      return;
    }
    post.jetty = i;
    s.plots[i] = 'landing';
    chime(315);
    tell('Jetty staked. Now choose the timber yard inland.');
  } else if (post.yard === null) {
    if (i >= 18) {
      tell('Stack the timber on dry ground in rows 1–3.');
      return;
    }
    const carry = Math.abs((i % 6) - (post.jetty % 6)) + 3 - Math.floor(i / 6);
    post.yard = i;
    post.load = carry <= 3 ? 8 : 6;
    s.plots[i] = 'yard';
    chime(310);
    tell(post.load + ' lengths stacked for the first run.');
  } else {
    post.plots = [...s.plots];
    s.plots = s.townPlots;
    delete s.townPlots;
    s.route = true;
    note(
      'Established the willow landing. Jetty ' +
        gridName(post.jetty) +
        ', yard ' +
        gridName(post.yard) +
        ', first load ' +
        post.load +
        ' timbers.',
    );
    go('return');
    return;
  }
  sync();
  save();
}
function landAction() {
  if (modal) return;
  if (s.stage === 'outpost') {
    outpostAction();
    return;
  }
  if (['camp', 'town', 'season'].includes(s.stage)) {
    queueBuild();
    return;
  }
  if (s.stage === 'end') {
    ending();
    return;
  }
  if (s.cursor !== targetCell()) {
    tell('Walk to ' + gridName(targetCell()) + ' · ' + groundTask());
    return;
  }
  chime();
  if (s.stage === 'walk') {
    inspectBank();
    return;
  }
  if (s.stage === 'plaza') {
    s.plots[s.cursor] = 'plaza';
    s.plaza++;
    if (s.plaza === 2) {
      note('11 June 1580 · Set both plaza stakes within Garay’s historical town site.');
      s.agreement = null;
      go('town');
    } else {
      sync();
      save();
    }
    return;
  }
  if (s.stage === 'attack') {
    const step = s.crisis.step++;
    if (step === 0) {
      chime(720);
      chime(1050);
    } else cue('footsteps', 0.14);
    note(
      [
        'Rang the fort bell.',
        'Brought the families inside the palisade.',
        'Escorted the injured storekeeper to the landing.',
        'Brought the ferry in through smoke.',
      ][step],
    );
    if (s.crisis.step === 4) {
      s.crisis.loss = s.crisis.strain > 24 ? 1 : 0;
      s.burned = s.crisis.strain > 16 ? 1 : 0;
      if (s.crisis.loss) s.food = Math.max(0, s.food - 3);
      note(
        s.crisis.loss
          ? 'One household left by a separate boat. Its fate is unrecorded.'
          : 'All six households were accounted for at the landing.',
      );
      go('escape');
    } else {
      sync();
      save();
      tell(
        [
          'The bell carries across the fields.',
          'Families reach the fort.',
          'The storekeeper is aboard.',
        ][step],
      );
    }
  }
}
function ending() {
  const land = sites[s.site]?.name ?? 'the bank';
  const report = s.slice
    ? 'The six households at ' +
      land +
      ' brought the seed boat ashore with ' +
      s.seed +
      ' measures of seed in store.'
    : s.first.saved +
      ' households reached Asunción aboard your boats. ' +
      (s.first.burned
        ? 'One home was lost to the fire.'
        : 'The houses were still standing when the ferry left.') +
      ' Four decades later, ' +
      s.freight +
      ' cargo deliveries linked Trinidad to its upstream timber landing.';
  dialog(
    'The pilot’s book',
    s.slice ? 'Dawn at the granary' : 'After the first harvest',
    '<p>' +
      report +
      '</p><p>' +
      (s.slice
        ? 'From the granary you can see the waterline on the posts. This is where your survey became a settlement.'
        : 'Leonor closes the book. Outside, a crew takes the riverboat out again. This time they know the way.') +
      '</p>',
    [
      ['Return to title', home],
      ['Read the book', book],
      ['Historical notes', notes],
    ],
  );
}
function section(head, body) {
  return '<section class="section"><h3>' + head + '</h3>' + body + '</section>';
}
function instrument() {
  if (!track()) return;
  const n = s.nav,
    leg = track(),
    delta = navCenter(s.stage, leg[0]) + leg[1] - n.x;
  const bearing = Math.round(
    (s.stage === 'ocean' ? 248 : ['downriver', 'return'].includes(s.stage) ? 152 : 334) + n.yaw * 45,
  );
  $('readout').textContent =
    String((bearing + 360) % 360).padStart(3, '0') +
    '°  ·  ' +
    ['Furled', 'Reefed', 'Full canvas'][n.sail] +
    '  ·  ' +
    (n.speed * 0.4).toFixed(1) +
    ' kn\n' +
    (Math.abs(delta) < 3 ? 'Dead ahead' : delta < 0 ? 'Port ←' : 'Starboard →') +
    '  ·  ' +
    Math.ceil(gap()) +
    ' m';
  $('direction').textContent = navGoal();
  const progress = $('progress');
  if (progress) progress.style.width = clamp((n.s / legs[s.stage].at(-1)[0]) * 100, 0, 100) + '%';
  const l = $('leadValue');
  if (l) l.textContent = n.lead ? n.lead.depth + ' m at ' + Math.round(n.lead.at) + ' m' : 'Line ready';
  const moor = $('dockAction');
  if (moor)
    moor.textContent = n.grounded ? 'Push off' : atMark() ? 'Come alongside' : 'Approach the mark';
}
function chartAxes() {
  const axes = $('axes');
  axes.replaceChildren();
  if (legs[s.stage]) return;
  for (let i = 0; i < 10; i++) {
    const column = i < 6,
      p = plot(column ? 18 + i : (i - 6) * 6),
      pos = world.mapPoint(column ? p.x : p.x - 3.5, 0.2, column ? p.z + 3.4 : p.z);
    const label = document.createElement('span');
    label.textContent = column ? String.fromCharCode(65 + i) : String(i - 5);
    if (column) {
      label.style.left = pos[0] + '%';
      label.style.top = pos[1] + '%';
      label.className = 'column';
    } else {
      label.style.top = pos[1] + '%';
      label.style.left = pos[0] + '%';
      label.className = 'row';
    }
    axes.append(label);
  }
}
function chartMarker(point) {
  const label = $('marker'),
    leader = $('leader'),
    ring = $('targetRing'),
    land = point && !legs[s.stage];
  label.hidden = !point;
  leader.hidden = ring.hidden = !land;
  if (!point) return;
  if (label.textContent !== point[2]) label.textContent = point[2];
  label.classList.toggle('map-key', Boolean(land));
  // Clamp the name, but track the pole independently of the label's center.
  const width = $('view').clientWidth;
  const river = !land && s.stage !== 'ocean';
  const outside = river && (point[0] < 0 || point[0] > 100);
  const inset = river ? (100 * (label.offsetWidth / 2 + (outside ? 18 : 5))) / width : 0;
  label.classList.toggle('port-edge', river && point[0] < inset);
  label.classList.toggle('starboard-edge', river && point[0] > 100 - inset);
  label.toggleAttribute('data-outside', outside);
  if (!land) {
    const center = clamp(point[0], inset, 100 - inset);
    label.style.setProperty('--pointer', ((point[0] - center) * width) / 100 + 'px');
    label.style.left = center + '%';
    label.style.top = point[1] + '%';
    return;
  }
  label.style.left = '';
  label.style.top = '';
  const area = $('world'),
    x = (area.clientWidth * point[0]) / 100,
    y = (area.clientHeight * point[1]) / 100;
  ring.style.left = x + 'px';
  ring.style.top = y + 'px';
  const sx = label.offsetLeft + label.offsetWidth * 0.5,
    sy = label.offsetTop + label.offsetHeight;
  leader.style.left = sx + 'px';
  leader.style.top = sy + 'px';
  leader.style.width = Math.hypot(x - sx, y - sy) + 'px';
  leader.style.transform = 'rotate(' + Math.atan2(y - sy, x - sx) + 'rad)';
}
function sync() {
  if (!active) return;
  world.set(s);
  $('game').classList.toggle('on-river', world.sea && s.stage !== 'ocean');
  world.landTarget = targetCell();
  world.landLabel = world.landTarget >= 0 ? gridName(world.landTarget) + ' · ' + groundTask() : '';
  chartAxes();
  const [act, date, name, pilot] = scenes[s.stage];
  $('act').textContent = 'Act ' + act + '  /  ' + pilot;
  $('placeDate').textContent = date;
  $('place').textContent = name;
  const [title, direction] = task();
  $('task').textContent = title;
  $('direction').textContent = direction;
  const nav = Boolean(track());
  const build = ['camp', 'town', 'season'].includes(s.stage);
  $('hudToggle').textContent = build ? 'Build & crew' : nav ? 'Orders' : 'Field notes';
  $('keys').textContent = nav
    ? '← → steer   ↑ ↓ sail   Space sound   E alongside   J book'
    : 'Arrows move   E work   Tab controls   J book   Esc pause';
  $('stats').innerHTML = (
    build || s.stage === 'end'
      ? stocks()
      : [
          ['Households', 6],
          ['Provisions', s.food],
        ]
  )
    .map(([k, n]) => '<span class="stat">' + k + ' ' + n + '</span>')
    .join('');
  const actions = $('actions'),
    controls = $('worldControls'),
    panel = $('panel');
  actions.replaceChildren();
  controls.replaceChildren();
  panel.replaceChildren();
  const extra = $('extraActions');
  extra.replaceChildren();
  const action = (name, fn, cls = '') => {
    const b = btn(name, fn, cls);
    actions.append(b);
    return b;
  };
  if (nav) {
    panel.innerHTML = section(
      'Sailing orders',
      '<div class="sub">Mark ' +
        (s.nav.leg + 1) +
        ' of ' +
        legs[s.stage].length +
        ' · ' +
        (s.stage === 'ocean' ? 'Atlantic convoy' : 'River passage') +
        '</div><div class="meter"><i id="progress"></i></div><div class="sub">Last sounding &nbsp; <b id="leadValue"></b></div>',
    );
    if (s.stage === 'downriver' && s.nav.leg === 1) {
      const old = s.soundings.find((a) => a.stage === 'escape' && a.label === 'Paraná reach');
      panel.innerHTML += section(
        'Inés’s margin',
        '<p class="sub">Old channel · ' +
          (old?.depth ?? '—') +
          ' m. Inés drew three trees above the bluff. Look for them on the opposite bank and cast again.</p>',
      );
    }
    action('Cast the lead', cast);
    action('Come alongside', landfall, 'main').id = 'dockAction';
    for (const [name, fn, label] of [
      ['←', () => steerStep(-1), 'Steer port'],
      ['−', () => sail(-1), 'Shorten sail'],
      ['+', () => sail(1), 'Raise sail'],
      ['→', () => steerStep(1), 'Steer starboard'],
    ]) {
      const b = btn(name, fn);
      b.setAttribute('aria-label', label);
      controls.append(b);
    }
    instrument();
  } else {
    const plan = s.queue.find((q) => q.i === s.cursor);
    const surface =
      buildings[s.plots[s.cursor]]?.name ??
      (s.plots[s.cursor] === 'plaza' ? 'Plaza' : s.cursor >= 18 ? 'Waterfront' : 'Open ground');
    $('readout').textContent =
      'Plot ' + gridName(s.cursor) + ' · ' + (plan ? 'Queued ' + buildings[plan.k].name : surface) +
      (build ? '\nBuild · ' + buildings[tool].name : '');
    for (const [name, x, y] of [
      ['←', -1, 0],
      ['↑', 0, -1],
      ['↓', 0, 1],
      ['→', 1, 0],
    ]) {
      const b = btn(name, () => move(x, y));
      b.setAttribute('aria-label', 'Move ' + name);
      controls.append(b);
    }
    if (build) {
      const city = s.stage !== 'camp',
        queue = s.queue.map((q) => buildings[q.k].name + ' ' + gridName(q.i));
      panel.innerHTML =
        section(
          'Works ledger',
          '<p class="sub">' +
            needed(city)
              .map(
                ([k, n]) => (count(k) >= n ? '✓ ' : '') + buildings[k].name + ' ' + count(k) + '/' + n,
              )
              .join(' · ') +
            '</p><div class="tools" id="tools"></div><p class="sub" id="toolNote"></p>',
        ) +
        section(
          'Six households · day ' + s.day,
          '<div class="jobs" id="jobs"></div><p class="sub">' +
            (6 - s.jobs.reduce((a, b) => a + b, 0)) +
            ' unassigned · harvest every third day</p>',
        ) +
        '<p class="sub">' +
        (queue.length ? 'Queued: ' + queue.join(', ') + '. ' : '') +
        s.dayResult +
        '</p>';
      kinds.forEach((k) => {
        const b = btn(
          buildings[k].name + ' · ' + buildings[k].wood,
          () => {
            s.tool = tool = k;
            setDrawer(false, true);
            sync();
            save();
          },
          tool === k ? 'selected' : '',
        );
        b.setAttribute('aria-pressed', String(k === tool));
        $('tools').append(b);
      });
      if (s.stage === 'season')
        panel.insertAdjacentHTML(
          'afterbegin',
          section(
            'River cargo',
            '<p class="sub">Watches ' +
              s.season +
              '/3 · ' +
              s.freight +
              ' deliveries made · ' +
              s.jobs[4] +
              (s.jobs[4] === 1 ? ' household sailing.' : ' households sailing.') +
              '</p>',
          ),
        );
      const exposed = s.stage === 'camp' && s.site === 0 && s.cursor >= 18;
      if (exposed && tool === 'store') $('readout').textContent += ' · Flood risk';
      $('toolNote').textContent =
        buildings[tool].note +
        (exposed
          ? ' Flood mark · row 4 lies below the reeds. A store here will lose two seed measures.'
          : '');
      jobNames.forEach((n, i) => {
        if (i === 4 && !s.route) return;
        const label = document.createElement('span');
        label.textContent = n + ' · ' + s.jobs[i];
        const minus = btn('−', () => adjust(i, -1), '', !s.jobs[i]),
          plus = btn('+', () => adjust(i, 1), '', s.jobs.reduce((a, b) => a + b, 0) >= 6);
        minus.setAttribute('aria-label', 'Release ' + n);
        plus.setAttribute('aria-label', 'Assign ' + n);
        $('jobs').append(label, minus, plus);
      });
      action('Mark ' + gridName(s.cursor), queueBuild);
      action('End day', day, 'main');
      if (buildings[s.plots[s.cursor]] || s.queue.some((q) => q.i === s.cursor))
        extra.append(btn('Clear ' + gridName(s.cursor), clearPlot));
      if (s.wear && s.jobs[0] && s.wood >= 2 && s.food > 0)
        extra.append(btn('Refit boat · 2 timber & one day', () => day(true)));
      if (s.seed < 2)
        extra.append(btn('Exchange labor for 2 seed', () => {
          s.seed += 2;
          day();
        }));
      if (s.food < 4 && s.seed > 0)
        extra.append(btn('Eat one seed measure', () => {
          s.seed--;
          s.food += 3;
          note('Used one measure of planting seed for food.');
          sync();
        }));
      if (s.stage === 'season') {
        if (s.season >= 3)
          action(
            'Store the harvest',
            () => {
              note('Completed three seasonal watches with the river route active.');
              go('end');
              ending();
            },
            'main',
          );
      } else
        action(
          s.agreement === null
            ? 'Meet the fishing household'
            : s.stage === 'camp'
              ? 'Launch the grain run'
              : 'Chart the timber route',
          buildAction,
        );
    } else if (s.stage === 'outpost') {
      const post = s.outpost;
      panel.innerHTML = section(
        'Upriver works',
        '<p class="sub">Jetty · ' +
          (post.jetty === null ? 'choose a waterfront plot' : gridName(post.jetty)) +
          '<br>Timber yard · ' +
          (post.yard === null ? 'choose dry ground' : gridName(post.yard)) +
          '</p>',
      );
      action(
        post.jetty === null
          ? 'Stake jetty on ' + gridName(s.cursor)
          : post.yard === null
            ? 'Mark yard on ' + gridName(s.cursor)
            : 'Load the timber boat',
        outpostAction,
        'main',
      );
    } else if (s.stage === 'end') {
      panel.innerHTML = section(
        'Voyage record',
        '<p>' + s.soundings.length + ' soundings · ' + s.surveyed.length + ' banks surveyed</p>',
      );
      action('Open the closing page', ending, 'main');
    } else {
      panel.innerHTML = section(
        'On the bank',
        '<p class="sub">Your position &nbsp; <b>' +
          gridName(s.cursor) +
          '</b><br>Destination &nbsp; <b>' +
          gridName(targetCell()) +
          ' · ' +
          groundTask() +
          '</b></p>',
      );
      if (s.stage === 'attack') {
        const split = s.crisis.strain > 24;
        if (split) $('direction').textContent += ' A household is falling behind.';
        panel.innerHTML += section(
          'Ferry muster',
          '<p class="sub">' +
            (split
              ? 'A household is falling behind and will take a separate boat.'
              : s.crisis.strain > 16
                ? 'Smoke is crossing the lanes. Take the shortest path to the ferry.'
                : 'All six households are within call.') +
            '</p>',
        );
      }
      action(
        s.stage === 'walk'
          ? 'Inspect the bank'
          : s.stage === 'plaza'
            ? 'Set the stake'
            : ['Ring the bell', 'Escort families', 'Recover the injured', 'Call the ferry'][
                s.crisis.step
              ],
        landAction,
        'main',
      );
    }
  }
  audio();
}
function step(dt) {
  if (!active || modal) return;
  const n = s.nav;
  const previousKnots = (n.speed * 0.4).toFixed(1);
  if (track() && !n.grounded) {
    let turn = (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0);
    if (turn) n.helm = null;
    if (!turn && n.helm !== null) {
      turn = clamp((n.helm - n.x) * 0.35, -1, 1);
      if (Math.abs(n.helm - n.x) < 0.3) n.helm = null;
    }
    n.yaw += (turn * 0.82 - n.yaw) * Math.min(1, dt * 4.8);
    const speed = [0, 6.4, 11.7][n.sail] * (n.damage || s.wear ? 0.85 : 1),
      prev = n.s;
    n.speed += (speed - n.speed) * Math.min(1, dt * 2);
    n.s = Math.min(track()[0] + 3, n.s + n.speed * Math.cos(n.yaw) * dt);
    if (s.stage !== 'ocean') n.x += (navCenter(s.stage, n.s) - navCenter(s.stage, prev)) * 0.73;
    n.x += Math.sin(n.yaw) * Math.max(3.7, n.speed) * dt;
    n.x = clamp(n.x, -80, 80);
    if (s.stage !== 'ocean' && Math.abs(n.x - navCenter(s.stage, n.s)) > riverWidth(n.s) * 0.91) {
      n.grounded = true;
      s.wear = 1;
      n.speed = 0;
      cue('hull_hit', 0.25);
      tell('Grounded in the shallows. Push off to recover.');
      sync();
      save();
    }
    if (n.s >= track()[0] + 3 && Math.abs(n.yaw) < 0.01) n.speed = 0;
  }
  uiClock += dt;
  saveClock += dt;
  if (uiClock > 0.18 || previousKnots !== (n.speed * 0.4).toFixed(1)) {
    instrument();
    uiClock = 0;
  }
  if (saveClock > 2) {
    save();
    saveClock = 0;
  }
}
function keydown(e) {
  if (!active) return;
  if (modal) return;
  if (e.key === 'Tab') return;
  if (e.target instanceof HTMLButtonElement) {
    if (e.key === 'Enter') return;
    if (e.key === ' ' && (e.target.id === 'hudToggle' || $('drawer').contains(e.target))) return;
  }
  const k = e.key.toLowerCase();
  if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', ' ', 'e', 'j', 'escape'].includes(k)) {
    e.preventDefault();
  } else return;
  if (k === 'escape') {
    if (!$('drawer').hidden) setDrawer(false, true);
    else pause();
    return;
  }
  if (k === 'j') {
    book();
    return;
  }
  if (track()) {
    if (k === 'arrowleft' || k === 'arrowright') {
      keys.add(e.key);
      return;
    }
    if (e.repeat) return;
    if (k === 'arrowup' || k === 'arrowdown') sail(k === 'arrowup' ? 1 : -1);
    if (k === ' ') cast();
    if (k === 'e') landfall();
  } else {
    if (k === 'arrowleft') move(-1, 0);
    if (k === 'arrowright') move(1, 0);
    if (k === 'arrowup') move(0, -1);
    if (k === 'arrowdown') move(0, 1);
    if ((k === 'e' || k === ' ') && !e.repeat) landAction();
  }
}
document.addEventListener('keydown', keydown);
document.addEventListener('keyup', (e) => keys.delete(e.key));
window.addEventListener('blur', () => {
  keys.clear();
  save();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && active && !modal) pause();
});
window.addEventListener('pagehide', save);
$('start').onclick = () => start();
$('episode').onclick = () => start(true);
$('newGame').onclick = () =>
  dialog(
    'Campaign',
    'Start over?',
    '<p>This replaces your saved campaign. Your standalone river episode has its own save.</p>',
    [['Keep voyage'], ['Start over', () => start(false, true)]],
  );
$('coverHistory').onclick = notes;
function setDrawer(open, restoreFocus = false) {
  $('drawer').hidden = !open;
  $('hudToggle').setAttribute('aria-expanded', String(open));
  if (!open) $('drawer').scrollTop = 0;
  if (restoreFocus) $('hudToggle').focus({ preventScroll: true });
}
$('hudToggle').onclick = () => setDrawer($('drawer').hidden);
$('pause').onclick = pause;
$('book').onclick = book;
$('mute').onclick = () => {
  muted = !muted;
  localStorage.setItem('two-foundations-muted', muted ? '1' : '0');
  audio();
};
let previous = performance.now();
function frame(time) {
  const dt = Math.min(0.08, (time - previous) / 1000);
  previous = time;
  if (active) {
    step(dt);
    world.draw(s, modal ? 0 : dt);
    chartMarker(world.marker());
    if (time > noticeUntil && $('feedback').textContent) $('feedback').textContent = '';
  }
  requestAnimationFrame(frame);
}
const objective = document.querySelector('.hud-top');
new ResizeObserver(() => {
  $('world').style.setProperty('--objective-bottom', objective.offsetHeight + 'px');
}).observe(objective);
new ResizeObserver(() => {
  if (!active || !world) return;
  world.resize();
  chartAxes();
}).observe($('view'));
cover();
requestAnimationFrame(frame);
