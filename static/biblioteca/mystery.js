import * as T from 'three';
import { stageMystery, viewer } from './exhibits.js';
import { liftX } from './kit.js';
import { lastTable } from './reading.js';

const people = [
  {
    name: 'Amalia',
    role: 'Retired historian',
    id: 'june',
    outfit: 'casual',
    level: 0,
    x: 2,
    z: 33,
    angle: -0.35,
    detail: 'Her brother Martín surveyed the foundations. She kept his last request slip.',
  },
  {
    name: 'Héctor',
    role: 'Night guard',
    id: 'rowan',
    outfit: 'casual',
    level: 0,
    x: -4.1,
    z: 1.4,
    angle: 0.35,
    detail: 'He issues visitor passes for the elevator beside Devoluciones.',
  },
  {
    name: 'Elena',
    role: 'Reference librarian',
    id: 'elena',
    outfit: 'casual',
    level: 1,
    x: -17.5,
    z: 8.35,
    angle: Math.PI,
    detail: 'She files surveys under Cartografía. Her catalogue sits on the Consultas counter.',
  },
  {
    name: 'Raúl',
    role: 'Maintenance engineer',
    id: 'arthur',
    outfit: 'flight',
    level: 1,
    x: -8.38,
    z: -6.72,
    angle: 0.23,
    detail: 'He services the rolling shutters. His workshop is near the amber ramp.',
  },
  {
    name: 'Lucía',
    role: 'Visiting astronomer',
    id: 'amara',
    outfit: 'fitted',
    level: 2,
    x: 0,
    z: 6.75,
    angle: Math.PI,
    detail: 'She studies the Southern Cross at the Planetario. The study dial points south.',
  },
];
const items = {
  slip: ['Request slip', 'The call number is torn. Only “47” and Martín Sosa’s signature remain.'],
  pass: ['Visitor pass', 'Access to floor 6. Swipe at the green elevator shutter in the lobby.'],
  card: ['Catalogue card', 'C-47 · Atlas del subsuelo. Transferred to the locked study on Entrepiso 1.'],
  crank: ['Shutter crank', 'A square spindle with a compass rose. Fits the study shutter.'],
  chart: ['Star chart', 'Extend the long axis of the Southern Cross to find south.'],
  book: ['Atlas del subsuelo', 'A brass catch holds the spine shut. There’s something heavy inside.'],
  plan: [
    'Folded blueprint',
    'Four shafts run deeper than the foundations. A service entrance is marked behind the Colecciones shelves on 6.',
  ],
  key: ['Brass key', 'Cut for the central bookcase at Colecciones.'],
  copy: [
    'Signed page',
    'A copy of the original survey bearing Martín’s signature. Take it to Amalia on the plaza.',
  ],
  letter: [
    'Amalia’s note',
    '“Now they’ll have to put his name back on the plans. Look for us when you pass over Recoleta.”',
  ],
};
// A pocket plan in world metres. The two ramp flights overlap the reading hall.
function floorPlan(level, at, target) {
  const [view, outline, rooms, path] = [
    [
      '-62 -33 125 90',
      'M-36 -30H28V-6H48V-1H28V55H-36Z',
      'M-23 -5H-9V5H-23ZM-15 -2H-10V2H-15Z',
      'M0 48V3.5H-12.5V0',
    ],
    [
      '-30 -19 60 38',
      'M-28 -17H28V17H-28Z',
      'M-14.5 -2H-10.5V2H-14.5ZM-17 9H-10V11H-17ZM-7 -6H12V0H-7ZM-19 -17H-9V-8H-19Z',
      'M-12.5 0V-4.5H-16.8V7H-11.5M-16.8 -4.5H-7',
    ],
    [
      '-13 -8 36 24',
      'M-7 -6H12V0H-7V4H20V13H-10V-3H-7Z',
      'M-7 -3H9M11 7V13M-6 7H9V9H-6ZM12 7H18V9H12Z',
      'M-7 -4.5H10.5V-1.5H-8.5V5.6H16V8',
    ],
  ][level];
  const r = [2.1, 1.1, 0.68][level];
  const dot = (x, z, color) =>
    '<circle cx="' +
    x +
    '" cy="' +
    z +
    '" r="' +
    r +
    '" fill="' +
    color +
    '" stroke="#fff8d9" stroke-width="' +
    r * 0.28 +
    '"/>';
  return (
    '<svg class="plan" role="img" aria-label="Current level and location" viewBox="' +
    view +
    '"><g stroke="#eddfa7" stroke-width="' +
    r * 0.22 +
    '"><path fill="#244e4a" d="' +
    outline +
    '"/><path fill="#102f2e" d="' +
    rooms +
    '"/><path fill="none" stroke-dasharray="' +
    r +
    '" d="' +
    path +
    '"/></g>' +
    (target ? dot(target.x, target.z, '#efb34c') : '') +
    dot(at.x, at.z, '#61ede2') +
    '</svg><div class="legend">Turquoise · You　 Gold · Next stop</div>'
  );
}
const $ = (s) => document.querySelector(s);
export async function mystery({
  scene,
  w,
  player,
  camera,
  renderer,
  mobile,
  release,
  audio,
  saveName,
  resume,
  checkpoint,
  grantKey,
}) {
  const flags = resume?.flags || {},
    met = resume?.met || [],
    pack = resume?.pack || [];
  const set = await stageMystery(scene, w, people, flags);
  const inspect = viewer(renderer),
    p = player.root.position,
    dialog = $('#case'),
    journal = $('#journal'),
    trail = $('#trail');
  let previous,
    speaker,
    until = 0,
    task = '',
    timer = 0,
    active = true,
    stored = true,
    target,
    interact;
  const state = () => ({ flags, met, pack });
  function save() {
    if (!active) return;
    try {
      const next = JSON.stringify({ ...state(), position: checkpoint() });
      if (next !== previous) {
        localStorage.setItem(saveName, next);
        previous = next;
      }
    } catch {
      stored = false;
    }
  }
  // Do not save in the shaft or during the flight.
  addEventListener('pagehide', () => {
    if (!journal.hidden) save();
  });
  function give(id) {
    if (!pack.includes(id)) pack.push(id);
    flags[id] = true;
    save();
  }
  const synth = window.speechSynthesis;
  function quiet() {
    if (speaker) synth?.cancel();
    speaker = null;
    until = 0;
  }
  function close() {
    quiet();
    dialog.close();
    dialog.replaceChildren();
    release();
    document.activeElement?.blur();
  }
  function show(mode, heading, title, text, choices = [], extra = '') {
    quiet();
    release();
    dialog.className = mode;
    dialog.innerHTML =
      '<div id="inspection"></div><article><button id="dismiss" aria-label="Close">×</button><small>' +
      heading +
      '</small><h3>' +
      title +
      '</h3>' +
      (text ? '<p>' + text + '</p>' : '') +
      extra +
      '<div class="choices"></div></article>';
    $('#dismiss').onclick = close;
    choices.forEach(([name, fn], i) => {
      const b = document.createElement('button');
      b.textContent = name;
      b.dataset.number = i + 1;
      b.onclick = () => {
        audio.click();
        fn();
      };
      $('.choices').append(b);
    });
    if (!dialog.open) dialog.showModal();
    dialog.querySelector('article').scrollTop = 0;
    ($('.choices button') || $('#dismiss')).focus({ preventScroll: true });
    save();
  }
  dialog.oncancel = (e) => {
    e.preventDefault();
    close();
  };
  function talk(n, line, answers) {
    if (!met.includes(n.name)) met.push(n.name);
    show('conversation', n.role, n.name, line, answers);
    speaker = n;
    until = performance.now() + line.length * 53;
    if (synth && window.SpeechSynthesisUtterance && !audio.score.muted && !flags.quiet) {
      const u = new SpeechSynthesisUtterance(line);
      u.lang = 'en-US';
      u.rate = 0.94;
      u.pitch = [0.96, 0.82, 1.1, 0.74, 1.16][people.indexOf(n)];
      u.onend = () => {
        if (speaker === n) until = 0;
      };
      synth.speak(u);
    }
  }
  function examine(id, back = close) {
    const [name, desc] = items[id];
    const sealed = id === 'book' && !flags.key;
    const options = sealed
      ? [
          [
            'Release the brass catch',
            () => {
              grantKey();
              give('key');
              give('plan');
              examine('plan', () => examine('key'));
            },
          ],
        ]
      : [['Put away', back]];
    show(
      'exhibit',
      'Inventory   /   Drag to turn',
      name,
      id === 'book' && !sealed
        ? 'The false spine held a key and a folded service plan. Martín signed the last page.'
        : desc,
      options,
    );
    inspect.show(id, $('#inspection'));
  }
  function receive(id) {
    give(id);
    examine(id);
  }
  function visit(n) {
    const say = (line, ...answers) => talk(n, line, answers);
    const bye = ['See you later', close];
    if (n === people[0]) {
      if (flags.letter)
        return say(
          'I’ve sent the survey to the archive. Tonight, the city will know who drew those plans.',
          bye,
        );
      if (flags.copy)
        return say(
          'Is that his writing? I’d know that crooked M anywhere.',
          [
            'Give her the signed copy',
            () => {
              pack.splice(pack.indexOf('copy'), 1);
              receive('letter');
            },
          ],
          bye,
        );
      if (flags.slip)
        return say(
          'Martín signed every survey on the last page. Could you make me a copy at Consultas?',
          [
            'I’ll bring you a copy',
            () => {
              flags.promise = true;
              save();
              close();
            },
          ],
          bye,
        );
      return say(
        'They took my brother’s name off the plans. One copy survived, hidden in an atlas upstairs. Will you look for it?',
        [
          'What happened to him?',
          () =>
            say(
              'He drew four shafts under the library. They called them foundations. He called them engines. Bring me a copy of the signed page, please.',
              [
                'I promise',
                () => {
                  flags.promise = true;
                  receive('slip');
                },
              ],
              ['I’ll look for the atlas', () => receive('slip')],
            ),
        ],
        [
          'I’ll bring you the signed page',
          () => {
            flags.promise = true;
            receive('slip');
          },
        ],
        ['I just need the call number', () => receive('slip')],
      );
    }
    if (n === people[1]) {
      if (flags.pass)
        return say(
          'Go through the entrance between the flags. The lift is beside Devoluciones. Elena is upstairs at Consultas.',
          bye,
        );
      const issue = () => receive('pass');
      return say(
        'The reading room is closing. What brings you here at this hour?',
        flags.slip
          ? [
              'Show Martín’s request slip',
              () =>
                say(
                  'Sosa! I remember that family. Ask Elena about the missing volume. Use this at the lift.',
                  ['Take the visitor pass', issue],
                ),
            ]
          : ['Sign the visitor register', issue],
        [
          'I’m doing research',
          () =>
            say(
              'Write your name here. Elena at Consultas keeps the old survey records.',
              ['Sign for a visitor pass', issue],
              bye,
            ),
        ],
        bye,
      );
    }
    if (n === people[2]) {
      if (flags.book)
        return say(
          'Martín’s signature is right there. You can copy that page here at the catalogue, before you start the engines.',
          bye,
        );
      if (flags.card)
        return say(
          'The study is at the far end of the mezzanine. Ask Raúl for the crank before you climb the ramp.',
          bye,
        );
      const clue = () => {
        flags.index = true;
        say('Cartografía, drawer C. The atlas is number 47. Check the old card drawers on this counter.', [
          'Look up C-47',
          close,
        ]);
      };
      return say(
        flags.slip
          ? 'That torn slip is older than most of the people in this room.'
          : 'Looking for something? Someone has been tearing entries out of my catalogue.',
        [flags.slip ? 'Show the torn slip' : 'Ask about the missing atlas', clue],
        [
          'Who took the cards?',
          () =>
            say(
              'A surveyor. He was afraid someone would find the ignition plans. Only one card is left.',
              ['Which drawer?', clue],
              bye,
            ),
        ],
        bye,
      );
    }
    if (n === people[3]) {
      if (flags.crank)
        return say('Climb both flights. Ask Lucía about the compass rose before opening the shutter.', bye);
      if (!flags.card)
        return say('I can lend you a tool if you have a reservation card. Ask Elena at Consultas.', bye);
      return say(
        'C-47? The study shutter seized years ago. This crank fits, but the dial has to point the right way.',
        ['Borrow the crank', () => receive('crank')],
        [
          'What does the dial mean?',
          () =>
            say('It’s a compass. Lucía is studying the stars up on Entrepiso 1. She can read it.', [
              'Borrow the crank',
              () => receive('crank'),
            ]),
        ],
      );
    }
    return say(
      'See those four stars on the shutter? At the Planetario we use the long side of that cross to find south.',
      [flags.chart ? 'Review the star chart' : 'Take the star chart', () => receive('chart')],
      [
        'Why is it here?',
        () =>
          say('I found the same mark beneath our dome in Palermo. If this place ever moves, fly there.', bye),
      ],
      bye,
    );
  }
  function puzzle(which, wrong = false) {
    const study = which === 'study';
    const options = study ? ['North', 'South', 'West'] : ['A · 47', 'C · 74', 'C · 47'];
    const correct = study ? 1 : 2;
    show(
      'puzzle',
      study ? 'Entrepiso 1   /   Reserva' : 'Consultas   /   Fichero',
      study ? 'The compass dial' : 'The card catalogue',
      (wrong ? 'The lock catches. Try again. ' : '') +
        (study
          ? 'Turn the crank toward the pole indicated by the Southern Cross.'
          : 'Select the drawer for Martín’s survey.'),
      options.map((name, i) => [
        name,
        () => {
          if (i !== correct) return puzzle(which, true);
          if (!study) return receive('card');
          flags.study = true;
          audio.open();
          save();
          close();
        },
      ]),
    );
  }
  function note(title, text) {
    show('puzzle', 'Access restricted', title, text, [['Back', close]]);
  }
  function catalogue() {
    if (!flags.index)
      return note('Unsorted cards', 'Ask Elena at the end of the counter for the catalogue reference.');
    if (!flags.card) return puzzle('card');
    if (flags.book && !flags.copy)
      return show(
        'puzzle',
        'Consultas',
        'Reproduction desk',
        'The atlas falls open on Martín’s original survey.',
        [['Copy the signed page', () => receive('copy')]],
      );
    examine('card');
  }
  function notebook(tab = 'Case') {
    const at = checkpoint();
    const tabs = ['Case', 'Inventory', 'People', 'Map'];
    const nav =
      '<nav>' +
      tabs.map((t) => '<button aria-pressed="' + (t === tab) + '">' + t + '</button>').join('') +
      '</nav>';
    const entry = (name, text) => '<div class="entry"><b>' + name + '</b><p>' + text + '</p></div>';
    let body = '',
      options = [];
    if (tab === 'Case') {
      body = entry(at.open ? 'The hidden room' : 'The missing volume', task);
      if (flags.index) body += entry('Catalogue reference', 'Cartografía · C-47 · Atlas del subsuelo');
      if (flags.slip || flags.copy)
        body += entry(
          flags.letter
            ? 'A name restored  ✓'
            : flags.promise
              ? 'A promise to Amalia'
              : 'Optional · The surveyor',
          flags.letter
            ? 'Amalia received Martín’s signed survey.'
            : flags.copy
              ? 'Take the copy back to Amalia in the plaza before ignition.'
              : 'Copy the last page of the atlas at Consultas and return it to Amalia before launch.',
        );
      if (flags.book && !flags.key) options.push(['Inspect the atlas', () => examine('book')]);
      if (synth)
        options.push([
          flags.quiet ? 'Enable spoken dialogue' : 'Mute spoken dialogue',
          () => {
            flags.quiet = !flags.quiet;
            notebook();
          },
        ]);
    } else if (tab === 'Inventory') {
      options = pack.map((id) => [items[id][0], () => examine(id, () => notebook(tab))]);
      if (!options.length) body = 'Items you find will appear here.';
    } else if (tab === 'People') {
      body =
        people
          .filter((n) => met.includes(n.name))
          .map((n) => entry(n.name + ' · ' + n.role, n.detail))
          .join('') || 'Talk to people to record what they know.';
    } else {
      const current = at.gallery ? 2 : at.top ? 1 : 0;
      body =
        floorPlan(current, at, target) +
        ['Plaza → Flags → Devoluciones → Elevator', 'Lift → Consultas → Amber ramp', 'Ramp → Lookout → Study']
          .map((s, i) =>
            entry((current === i ? '◆  ' : '') + ['PB · Recoleta', '06 · Reading room', 'Entrepiso 1'][i], s),
          )
          .join('');
      if (flags.plan)
        body += entry(
          'Service plan',
          'At the foot of the ramp follow the shelves to Colecciones, behind the elevator.',
        );
    }
    show(
      'pages',
      stored ? 'Recoleta   /   Autosaved' : 'Storage unavailable   /   Session only',
      'Field notebook',
      '',
      options,
      nav + body,
    );
    dialog.querySelectorAll('nav button').forEach((b, i) => (b.onclick = () => notebook(tabs[i])));
  }
  journal.textContent = mobile ? 'Notebook' : 'Notebook  ·  N';
  journal.onclick = () => notebook();
  function hud(near, goal) {
    const { top, gallery, key, open } = checkpoint(),
      level = gallery ? 2 : top ? 1 : 0;
    interact = null;
    target = null;
    if (near === 'Take brass key') near = '';
    function point(x, z, label) {
      target = { x, z, label };
    }
    function meet(i) {
      const n = people[i];
      point(n.x, n.z, n.name);
    }
    function offer(label, fn) {
      near = label;
      interact = fn;
    }
    const closeTo = (x, z, r = 2.8) => Math.hypot(p.x - x, p.z - z) < r;
    if (!top) {
      if (!flags.pass) {
        if (!flags.slip && p.z > 23) {
          goal = 'Talk to Amalia in the plaza';
          meet(0);
        } else {
          goal = 'Ask Héctor by the flags for a visitor pass';
          meet(1);
        }
      } else if (flags.copy && !flags.letter) {
        goal = 'Return the signed page to Amalia in the plaza';
        meet(0);
      } else {
        if (p.x > -9) {
          goal = 'Enter between the flags on the left';
          point(-8, 3.45, 'Entrance');
        } else {
          goal = flags.lift ? 'Take the elevator to floor 6' : 'Use your pass at the lift';
          point(liftX, 2.3, 'Elevator');
        }
      }
      if (!flags.lift && Math.abs(p.x - liftX) < 1.95 && p.z > 2.3 && p.z < 4.97) {
        offer(flags.pass ? 'Swipe visitor pass' : 'Check the shutter', () => {
          if (!flags.pass) return note('Visitor pass required', 'Find Héctor by the flags outside.');
          flags.lift = true;
          save();
          audio.open();
        });
      }
    } else if (!gallery) {
      if (!flags.index) {
        goal = 'Find Elena at Consultas, past the lift';
        meet(2);
      } else if (!flags.card) {
        goal = 'Search the drawers at Consultas';
        point(-11.55, 9.55, 'Catalogue');
      } else if (!flags.crank) {
        goal = 'Find Raúl beside the amber ramp';
        meet(3);
      } else if (!flags.book) {
        goal = 'Climb both flights to Entrepiso 1';
        point(-6.9, -4.5, 'Ramp');
      } else if (!key) {
        goal = 'Open the atlas in your notebook';
      } else if (flags.copy && !flags.letter && flags.promise && !open) {
        goal = 'Return the copy via the elevator or unlock Colecciones';
        point(liftX, -1, 'Elevator');
      } else if (!open) {
        goal = 'Unlock the shelves at Colecciones';
        point(-14, -7.8, 'Colecciones');
      } else {
        goal = 'Start fusion or finish any errands before launch';
        point(-14, -11.45, 'Reactor');
      }
      if (!open && p.z < -5.7 && p.z > -8 && Math.abs(p.x + 14) < 1.8 && !key)
        offer('Inspect bookcase', () =>
          note('A hidden lock', 'A brass escutcheon shaped like an atlas. Look for the missing book.'),
        );
      if (closeTo(-11.55, 9.55) && p.z < 9.4)
        offer(flags.book && !flags.copy ? 'Copy survey' : 'Search catalogue', catalogue);
      // Walk around the lift shaft before turning toward the desk or the ramp.
      if (p.z > -3.6 && p.z < 2.3 && Math.abs(p.x - liftX) < 1.9) point(liftX, -4.45, 'Exit');
      else if (!flags.card && p.z < -2 && p.x > -15.65) point(-16.7, -4.45, 'Consultas');
      else if (flags.card && p.z > -3.45) {
        if (p.x > -15.6 && p.x < -10) point(-16.7, 5.6, 'Aisle');
        else point(p.x < -10 ? -16.7 : -8.4, -4.45, 'Aisle');
      }
    } else {
      const out = flags.book || !flags.crank;
      if (out)
        goal = flags.book && !key ? 'Inspect the atlas in your notebook' : 'Follow the ramp down to floor 6';
      else
        goal = !flags.chart
          ? 'Find Lucía at the lookout'
          : !flags.study
            ? 'Open the study shutter'
            : 'Search the last reading table';
      if (p.x > 9.6 && p.z < 0) {
        point(out ? -6.9 : -7.8, out ? -4.45 : -1.52, 'Turn back');
        goal = out ? 'Turn onto the lower flight' : 'Turn onto the upper flight';
      } else if (p.z < -3) point(out ? -8 : 10.35, -4.45, 'Ramp');
      else if (p.z < 0 && p.x > -7) point(out ? 10.35 : -8.4, -1.5, 'Ramp');
      else if (p.x < -7 && p.z < 4.4) point(-8.4, out ? -1.5 : 5.65, 'Landing');
      else if (out) point(-8.4, 5.65, 'Ramp');
      else if (!flags.chart) meet(4);
      else if (!flags.study) point(10.92, 5.6, 'Study');
      else point(lastTable.x + 1, lastTable.z, 'Atlas');
      if (!flags.study && p.z > 4.1 && p.z < 7 && closeTo(10.92, 5.55)) {
        offer('Inspect study door', () => {
          if (!flags.crank) return note('A square socket', 'Find Raúl at the foot of the ramp on floor 6.');
          if (!flags.chart)
            return note('A star dial', 'Ask Lucía on the lookout about the cross engraved here.');
          puzzle('study');
        });
      }
      if (flags.study && !flags.book && closeTo(lastTable.x + 1, lastTable.z))
        offer('Take the atlas', () => receive('book'));
    }
    for (const n of people) {
      if (n.level !== level || !closeTo(n.x, n.z) || (level === 2 && p.z < 4.2)) continue;
      if (n === people[3] && p.x < -10) continue;
      offer('Talk to ' + n.name, () => visit(n));
    }
    task = goal;
    return { near, goal };
  }
  const marker = new T.Vector3();
  function frame(dt, t, stage) {
    const walk = stage === 'walk';
    journal.hidden = !walk;
    trail.hidden = true;
    if (!walk) return;
    if ((timer += dt) > 1) {
      timer = 0;
      save();
    }
    const at = checkpoint();
    set.update(dt, t, p, at.top, speaker, performance.now() < until, camera);
    if (speaker) player.root.visible = false;
    if (!target || dialog.open) return;
    const dx = target.x - p.x,
      dz = target.z - p.z,
      d = Math.hypot(dx, dz);
    if (d < 2.35) return;
    camera.updateMatrixWorld();
    marker.set(target.x, p.y + 1.98, target.z).project(camera);
    const side = dx * Math.cos(at.yaw) - dz * Math.sin(at.yaw);
    const behind = marker.z > 1 || marker.z < -1;
    const x = behind ? Math.sign(side || 1) : marker.x;
    trail.style.left = T.MathUtils.clamp(((x + 1) * innerWidth) / 2, 74, innerWidth - 74) + 'px';
    trail.style.top =
      T.MathUtils.clamp(
        behind ? innerHeight * 0.47 : ((1 - marker.y) * innerHeight) / 2,
        Math.min(181, innerHeight * 0.45),
        innerHeight * 0.64,
      ) + 'px';
    trail.textContent =
      (x < -0.8 ? '‹  ' : '') + target.label + ' · ' + Math.ceil(d) + ' m' + (x > 0.8 ? '  ›' : '');
    trail.hidden = false;
  }
  function keyboard(e) {
    if (!dialog.open) {
      if (e.code !== 'KeyN') return false;
      if (!e.repeat) notebook();
    } else if (!e.repeat) {
      if (e.code === 'Escape' || e.code === 'KeyN') close();
      else if (e.code === 'KeyE') $('.choices button')?.click();
      else if (e.code === 'ArrowLeft' || e.code === 'ArrowRight')
        inspect.rotate(e.code === 'ArrowLeft' ? -0.45 : 0.45);
      else if (/^Digit[1-9]$/.test(e.code))
        dialog.querySelectorAll('.choices button')[Number(e.key) - 1]?.click();
      else return true;
    }
    e.preventDefault();
    return true;
  }
  return {
    state,
    frame,
    keyboard,
    save,
    hud,
    paused: () => dialog.open,
    inspecting: () => active && dialog.open && dialog.classList.contains('exhibit'),
    render: inspect.render,
    use() {
      if (!interact) return false;
      interact();
      return true;
    },
    finish() {
      if (!active) return;
      flags.launched = true;
      save();
      active = false;
      set.hide();
      journal.hidden = trail.hidden = true;
    },
  };
}
