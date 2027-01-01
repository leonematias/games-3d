import { galleryHeight, onGallery } from './reading.js';
import * as T from 'three';
import { captain } from '../solar-system/long-night/captain.js';
import { locomotion } from './stride.js';
import { fieldClothes } from './wardrobe.js';
import { lighting, pipeline } from './light.js';
import { world } from './world.js';
import { launch, launchDuration } from './launch.js';
import { floor, sides, liftX, slope, ramp, garden, elevation } from './kit.js';
import { sound } from './sound.js';

const $ = (s) => document.querySelector(s),
  canvas = $('canvas'),
  action = $('#action'),
  start = $('#start');
const mobile = matchMedia('(pointer:coarse)').matches || navigator.maxTouchPoints > 0;
const { clamp, smoothstep: smooth, lerp } = T.MathUtils;
const V = T.Vector3,
  keys = new Set(),
  audio = sound(),
  pad = new T.Vector2();
const stick = $('#stick');
let move,
  look,
  yaw = 0,
  pitch = 0.29,
  manual = false;
function centerStick() {
  move = null;
  pad.set(0, 0);
  stick.classList.remove('active');
  stick.style.left = stick.style.top = stick.firstChild.style.transform = '';
  stick.hidden = !mobile || !document.body.classList.contains('playing');
}
function release() {
  look = null;
  keys.clear();
  centerStick();
}
function drag(e) {
  if (move?.id === e.pointerId) {
    // Ignore thumb jitter at rest and preserve fine movement for the star puzzle.
    pad.set(e.clientX - move.x, e.clientY - move.y);
    pad.setLength(clamp((pad.length() - 4) / 40, 0, 1));
    stick.firstChild.style.transform = 'translate(' + 44 * pad.x + 'px,' + 44 * pad.y + 'px)';
  } else if (look?.id === e.pointerId) {
    yaw -= (e.clientX - look.x) * 0.006;
    pitch = clamp(pitch + (e.clientY - look.y) * 0.004, -0.72, 1.16);
    manual = true;
    look.x = e.clientX;
    look.y = e.clientY;
  }
}
function controls(use, intercept) {
  canvas.onpointerdown = (e) => {
    if (!document.body.classList.contains('playing')) return;
    const steering = e.pointerType !== 'mouse' && e.clientX < innerWidth * 0.49;
    if (steering ? move : look) return;
    const p = { id: e.pointerId, x: e.clientX, y: e.clientY };
    canvas.setPointerCapture(e.pointerId);
    if (steering) {
      move = p;
      stick.hidden = false;
      stick.classList.add('active');
      stick.style.left = p.x + 'px';
      stick.style.top = p.y + 'px';
      drag(e);
    } else look = p;
  };
  canvas.onpointermove = drag;
  canvas.onlostpointercapture =
    canvas.onpointercancel =
    canvas.onpointerup =
      (e) => {
        if (move?.id === e.pointerId) centerStick();
        if (look?.id === e.pointerId) look = null;
      };
  addEventListener('keydown', (e) => {
    if (intercept(e)) return;
    if (e.code === 'Escape') location.href = '/games-3d/#games';
    if (e.code === 'KeyM' && !e.repeat) $('#audio').click();
    if (e.code === 'KeyE' && !e.repeat) use();
    if (
      e.code === 'Enter' &&
      !start.disabled &&
      !$('main').hidden &&
      document.activeElement === document.body
    )
      (start.hidden ? $('#palermo') : $('#story')).click();
    keys.add(e.code);
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', release);
  addEventListener('orientationchange', release);
  document.addEventListener('visibilitychange', release);
  action.onclick = use;
  $('#audio').onclick = () => {
    $('#audio').textContent = audio.mute() ? 'Sound off' : 'Sound on';
  };
}

// Distance to an obstacle in the horizontal camera boom's path.
function limit(x, z, dx, dz, rect, d) {
  const [l, r, b, t] = rect;
  const a = (l - x) / (dx || 0.00001),
    c = (r - x) / (dx || 0.00001);
  const u = (b - z) / (dz || 0.00001),
    v = (t - z) / (dz || 0.00001);
  const near = Math.max(Math.min(a, c), Math.min(u, v)),
    far = Math.min(Math.max(a, c), Math.max(u, v));
  return near > 0 && near < far ? Math.min(d, near - 0.16) : d;
}

async function run() {
  const renderer = new T.WebGLRenderer({ canvas, powerPreference: 'high-performance' });
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(59, 1, 0.055, 850);
  const motion = locomotion(audio);
  const [{ uniforms, shader }, player] = await Promise.all([lighting(scene), captain(fieldClothes, motion)]);
  const w = await world(scene, shader);
  const keyHeight = w.key.position.y;
  const draw = pipeline(renderer, scene, camera, mobile, uniforms),
    film = launch(scene, w, uniforms);
  const fill = new T.HemisphereLight(0xfff5eb, 0xffd4b5, 1.63);
  scene.add(player.root, fill);
  const lightSample = new T.Color();
  const groundShadow = player.root.children.find((child) => child.geometry?.type === 'PlaneGeometry');
  const sun = new T.DirectionalLight(0xffddac, 2.48);
  sun.position.set(slope.x, 1, slope.y);
  scene.add(sun);
  const p = player.root.position;
  let stage = 'menu',
    modeTime = 0,
    key = false,
    open = false,
    top = false,
    gallery = false,
    slide = 0,
    near = '',
    tick = 0,
    birds = 1;
  let pixels = mobile ? 630000 : 1700000,
    frames = 0,
    seconds = 0;
  function setStage(name) {
    stage = name;
    document.body.classList.toggle('playing', name === 'walk' || name === 'palermo');
    modeTime = 0;
    release();
    action.hidden = true;
    document.body.classList.toggle('cinema', name === 'launch');
  }
  function reset(fromRamp) {
    setStage('walk');
    key = open = top = gallery = manual = false;
    slide = 0;
    yaw = fromRamp ? Math.PI / 2 : 0;
    pitch = 0.29;
    if (fromRamp) p.set(58, -ramp.drop + 0.01, ramp.z);
    else p.set(0, 0.01, 48);
    player.body.rotation.y = Math.PI + yaw;
    w.key.visible = true;
    w.lift.position.y = w.ship.position.y = uniforms.rise.value = uniforms.power.value = 0;
    uniforms.blastTime.value = 0;
    w.door.position.x = 0;
    w.panels.forEach((panel, i) => (panel.position.x = 0.97 * sides[i]));
    $('main').hidden = $('section').hidden = true;
    $('aside').hidden = false;
    player.root.visible = true;
    audio.start();
  }
  start.disabled = false;
  start.textContent = 'Free exploration';
  let quest;
  const saveName = 'biblioteca.volume.v1';
  let saved;
  try {
    saved = JSON.parse(localStorage.getItem(saveName));
  } catch {
    /* Private browsing can disable storage. */
  }
  const story = $('#story');
  $('#chapter').hidden = new URLSearchParams(location.search).get('chapter') === '2';
  if (saved?.position) {
    story.textContent = saved.flags?.launched ? 'Revisit the reactor　→' : 'Continue mystery　→';
    $('#fresh').hidden = false;
  }
  story.onclick = () => begin(saved);
  $('#fresh').onclick = () => {
    if (confirm('Replace your saved mystery and return to the plaza?')) begin();
  };
  function checkpoint() {
    return { x: p.x, z: p.z, top, gallery, yaw, open, key };
  }
  async function begin(resume) {
    audio.start();
    const label = story.textContent;
    const buttons = $('main').querySelectorAll('button');
    buttons.forEach((b) => (b.disabled = true));
    story.textContent = 'Opening the archive…';
    try {
      const { mystery } = await import('./mystery.js');
      quest = await mystery({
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
        grantKey: () => {
          key = true;
        },
      });
      reset(false);
      w.key.visible = false;
      if (resume?.position) {
        const at = resume.position;
        ({ top, gallery, yaw, open, key } = at);
        p.set(
          at.x,
          top ? floor + (gallery ? galleryHeight(at.x, at.z) : 0) : elevation(at.x, at.z) + 0.01,
          at.z,
        );
        player.body.rotation.y = Math.PI + yaw;
        slide = Number(open);
        w.lift.position.y = top ? floor : 0;
        w.panels.forEach((panel, i) => (panel.position.x = sides[i] * (top ? 2.95 : 0.97)));
      }
      quest.save();
    } catch (error) {
      console.error(error);
      story.textContent = label;
      $('#hint').textContent = 'The archive could not load. Retry or choose Free exploration.';
      buttons.forEach((b) => (b.disabled = false));
    }
  }
  $('#hint').textContent = mobile
    ? 'Move on the left · Push farther to run · Drag on the right to look'
    : 'WASD to walk · Shift to run · Drag to look · E to use';
  start.onclick = () => reset(false);
  $('#ramp').hidden = false;
  $('#ramp').onclick = () => reset(true);
  $('#reset').onclick = () => location.reload();
  let mission,
    chapter,
    orbit = false;
  const prepareChapter = () => (chapter ??= import('./cruz.js').then((m) => m.prepare()));
  const input = {
    keys,
    pad,
    reset(y, a) {
      release();
      yaw = y;
      pitch = a;
    },
    get yaw() {
      return yaw;
    },
    set yaw(y) {
      yaw = y;
    },
    get pitch() {
      return pitch;
    },
  };
  async function palermo(finale = false) {
    if (mission || stage === 'loading') return;
    audio.start();
    setStage('loading');
    $('main').hidden = $('section').hidden = true;
    $('aside').hidden = false;
    $('#place').textContent = finale ? 'III   /   El último viaje' : 'II   /   Cruz del Sur';
    $('#goal').textContent = 'Loading Palermo…';
    try {
      const build = await prepareChapter();
      film(34, camera);
      mission = build({
        finale,
        w,
        player,
        motion,
        uniforms,
        camera,
        audio,
        mobile,
        controls: input,
        shadow: groundShadow,
      });
      setStage('palermo');
      if (!finale) audio.explore();
    } catch (e) {
      console.error(e);
      $('#goal').textContent = 'Could not load Palermo · Reload to retry';
    }
  }
  $('#palermo').hidden = false;
  $('#palermo').onclick = $('#continue').onclick = () => palermo();
  $('#voyage').hidden = $('#chapter').hidden;
  $('#voyage').onclick = () => palermo(true);
  try {
    const n = localStorage.getItem('biblioteca.crux.v1');
    if (n !== null && !$('#chapter').hidden) {
      $('#resumeFlight').hidden = false;
      $('#resumeFlight').textContent = n === '5' ? 'Resume in orbit' : 'Resume ascent';
      $('#resumeFlight').onclick = () => palermo('resume');
    }
  } catch {
    /* Storage may be unavailable. */
  }
  $('#chapters').onclick = () => location.assign(location.pathname);
  $('#orbit').onclick = $('#replay').onclick = () => fire(true);
  function fire(watch = false) {
    if (stage === 'walk') quest?.finish();
    orbit = watch;
    $('#orbit').hidden = true;
    if (!orbit)
      prepareChapter().catch(() => {
        chapter = null;
      });
    setStage('launch');
    near = '';
    audio.fire();
    player.root.visible = false;
    $('aside').hidden = $('section').hidden = true;
  }

  function use() {
    if (mission) return mission.use();
    if (stage !== 'walk' || !near) return;
    audio.click();
    if (quest?.use(near)) return;
    if (near === 'Take brass key') {
      key = true;
      w.key.visible = false;
    } else if (near === 'Ride to floor 6' || near === 'Return to lobby') {
      setStage('ride');
      audio.elevator();
      manual = false;
      yaw = pitch = 0;
      player.body.rotation.y = Math.PI;
    } else if (near === 'Unlock bookcase' && key) {
      open = true;
      audio.open();
    } else if (near === 'Start fusion reactor') fire();
  }
  controls(use, (e) => stage === 'walk' && quest?.keyboard(e));
  if (new URLSearchParams(location.search).get('chapter') === '2') {
    $('main small').textContent = 'Chapter II   /   Palermo';
    $('h1').innerHTML = 'Cruz<br>del Sur';
    $('.sub').textContent = 'Planetario';
    start.hidden = $('#ramp').hidden = true;
    $('#palermo').focus();
    $('#hint').textContent = mobile
      ? 'Left thumb to fly · Drag on the right to turn · Hold +/− for altitude'
      : 'WASD to fly · Drag to turn · R/F altitude · E to use';
  }
  const lock = [-15.7, -12.3, -8.34, -7.66];
  const inLobby = () => p.x > liftX - 10.4 && p.x < liftX + 2.4 && Math.abs(p.z) < 5.2;
  function hud() {
    const lobby = inLobby();
    const place =
      stage === 'ride'
        ? 'Ascensor   /   ' + Math.round((p.y / floor) * 6)
        : top
          ? p.z < -8 && Math.abs(p.x + 14) < 5
            ? '06   /   Reactor'
            : '06   /   Sala de lectura'
          : lobby
            ? 'PB   /   Hall'
            : p.x < garden.west && Math.abs(p.z) < 20
              ? 'Plaza del Lector'
              : 'Recoleta   /   Buenos Aires';
    const onRamp = gallery && p.z < 0 && p.x > -7;
    near = '';
    let goal;
    if (stage === 'ride') {
      goal = top ? 'Returning to the lobby' : 'Going up to the reading room';
    } else if (gallery) {
      if (key) goal = 'Follow the ramp down to Colecciones';
      else if (onRamp) goal = 'Follow the ramp up to Entrepiso 1';
      else goal = 'Search the reading tables for the brass key';
      // The lower reading room shares this footprint. Only the gallery can reach the key.
      if (!key && Math.hypot(p.x - w.key.position.x, p.z - w.key.position.z) < 2.6) near = 'Take brass key';
    } else if (top) {
      goal = open
        ? 'Start fusion at the card catalogue'
        : key
          ? 'Use the brass key at Colecciones'
          : 'Take the ramp on the right to Entrepiso 1';
      if (Math.abs(p.x - liftX) < 1.65 && p.z > -1.7 && p.z < 1.82) near = 'Return to lobby';
      else if (!open && Math.abs(p.x + 14) < 1.8 && p.z < -5.7 && p.z > -8) {
        if (key) near = 'Unlock bookcase';
        else goal = 'Locked · Find the brass key in Entrepiso 1';
      } else if (open && Math.abs(p.x + 14) < 2 && p.z < -10.3 && p.z > -13) near = 'Start fusion reactor';
    } else {
      goal = lobby
        ? 'Take the elevator beside Devoluciones'
        : p.x > ramp.top
          ? 'Follow the ramp up to the plaza'
          : Math.abs(p.z) < 2.35 || p.z < -5.25
            ? 'Find the west entrance between the flags'
            : p.z < 5.25
              ? 'Enter through either side door'
              : 'Enter behind the left pillar';
      if (p.x < garden.stairTop && p.y < 0) goal = 'Take the broad stairs up and walk around the library';
      else if (p.z < garden.rear && p.y < -1) goal = 'Follow the lawn around to the park ramp';
      if (Math.abs(p.x - liftX) < 1.65 && p.z < 1.75 && p.z > -2.2) near = 'Ride to floor 6';
    }
    if (quest && stage === 'walk') ({ near, goal } = quest.hud(near, goal));
    const put = (s, text) => {
      if ($(s).textContent !== text) $(s).textContent = text;
    };
    put('#place', gallery ? (onRamp ? '06   /   Rampa' : '06   /   Entrepiso 1') : place);
    put('#goal', goal);
    $('#orbit').hidden = near !== 'Start fusion reactor';
    action.hidden = !near;
    put('#action', (mobile ? '' : 'E　') + near);
  }
  function collision(rect, axis) {
    const [l, r, b, t] = rect,
      margin = 0.32;
    if (p.x <= l - margin || p.x >= r + margin || p.z <= b - margin || p.z >= t + margin) return;
    if (axis === 'x') p.x = p.x < (l + r) * 0.5 ? l - margin : r + margin;
    else p.z = p.z < (b + t) * 0.5 ? b - margin : t + margin;
  }
  let boom = 4.42,
    edgeView = 0,
    railHeight = 0;
  const hallBounds = { x: [-28, 28], z: [-17, 17] };
  const down = (...names) => Number(names.some((n) => keys.has(n)));
  function walk(dt) {
    if (!top && (birds -= dt) <= 0) {
      audio.bird();
      birds = 5 + Math.random() * 6;
    }
    yaw += dt * 1.76 * (down('ArrowLeft') - down('ArrowRight'));
    let walls = w.walls[0];
    const v = new V(
      pad.x + down('KeyD') - down('KeyA'),
      0,
      pad.y + down('KeyS', 'ArrowDown') - down('KeyW', 'ArrowUp'),
    );
    const speed = motion.speed(dt, down('ShiftLeft', 'ShiftRight'), pad.length(), pad.length() ? 3.95 : 4.65);
    v.clampLength(0, 1)
      .applyAxisAngle(new V(0, 1, 0), yaw)
      .multiplyScalar(dt * speed);
    const old = p.clone();
    for (const axis of ['x', 'z']) {
      // The outdoor rails, beds and parapets are the walking boundary.
      p[axis] += v[axis];
      if (top) {
        p[axis] = clamp(p[axis], ...hallBounds[axis]);
        if (axis === 'x') gallery = onGallery(gallery, old.x, p.x, p.z);
        walls = w.walls[gallery ? 2 : 1];
      }
      for (const rect of walls) collision(rect, axis);
      if (top && slide < 0.94) collision(lock, axis);
      if (top && slide > 0) collision([-12.27, -8.95, -7.8, -7.12], axis);
    }
    // Ignore slight thumb drift into a barrier. Pass only actual travel to
    // the stride clock so diagonal contact slides and a full stop goes idle.
    if (!top && p.distanceToSquared(old) < v.lengthSq() * 0.004) p.copy(old);
    if (!top) p.y = elevation(p.x, p.z) + 0.01;
    else p.y = floor + (gallery ? galleryHeight(p.x, p.z) : 0);
    motion.move(player, dt, p.x - old.x, p.z - old.z, p.y - old.y);
    const inside = top || inLobby();
    if (!manual) {
      const approach = Math.max(
        smooth(p.z, 12, 47) * Math.cos(yaw),
        smooth(p.x, 24, 57) * Math.sin(yaw),
        smooth(-p.x, 30, 51) * -Math.sin(yaw),
        0,
      );
      pitch = gallery ? -0.195 : top ? -0.105 : lerp(-0.092, 0.29, approach);
    }
    const sx = Math.sin(yaw),
      sz = Math.cos(yaw);
    let d = inside ? 3.27 : 4.42;
    let clearance = 0,
      proximity = 0;
    for (const rect of walls) {
      // Story gates use four bounds. Like collider() walls, they block
      // the camera fully unless a specific top height is supplied.
      const cap = rect[4] ?? false;
      if (cap === true) continue;
      // A terrace parapet is a full wall when approached from the lawn.
      if (cap === false || cap > p.y + 1.9) d = limit(p.x, p.z, sx, sz, rect, d);
      else {
        const hit = limit(p.x, p.z, sx, sz, rect, 5.5);
        const close = 1 - smooth(hit, 0.25, 4.2);
        proximity = Math.max(proximity, close);
        clearance = Math.max(clearance, (cap + 0.36 - p.y) * (1 - smooth(hit, 4.2, 5.5)));
      }
    }
    // At the foot of the ramp the return flight is a storey above the player.
    if (gallery && p.z < -3) d = limit(p.x, p.z, sx, sz, [-7, 5, -3.16, 0], d);
    if (top && slide < 0.94) d = limit(p.x, p.z, sx, sz, lock, d);
    if (top) d = limit(p.x, p.z, sx, sz, [-30, 30, -18, -17.4], d);
    if (top)
      for (const s of sides) {
        d = limit(p.x, p.z, sx, sz, [s * 28.4 - 0.1, s * 28.4 + 0.1, -18, 18], d);
        d = limit(p.x, p.z, sx, sz, [-30, 30, s * 17.5 - 0.1, s * 17.5 + 0.1], d);
      }
    d = clamp(d, 0.15, 4.42);
    edgeView = inside ? 0 : T.MathUtils.damp(edgeView, proximity, 9, dt);
    railHeight = inside ? 0 : Math.max(clearance, T.MathUtils.damp(railHeight, clearance, 9, dt));
    d = Math.min(d, 4.42 - 1.52 * edgeView);
    // Retract immediately at trunks, then ease out after clearing them.
    if (!top && !inside) d = Math.min(d, T.MathUtils.damp(boom, d, 8, dt));
    boom = d;
    // Ease into an over-shoulder view when backing against a wall.
    const rampView = smooth(p.x, 40, 55) * Math.max(0, sx) * smooth(d, 2.5, 4);
    // As the bookcase clears, look past the archivist's shoulder at the
    // instrument panel. Keep the orbit and movement axes under player control.
    const chamber =
      top && open
        ? smooth(-p.z, 7.9, 10.5) *
          (1 - smooth(Math.abs(p.x + 14), 0.5, 2.1)) *
          smooth(sz, 0.65, 0.99) *
          smooth(d, 1.8, 3.1)
        : 0;
    const portrait = camera.aspect < 1;
    d = lerp(d, 2.16 + 0.42 * smooth(-p.z, 10.8, 12.04), chamber);
    const shoulder = lerp(
      inside ? 0.32 * smooth(d, 1.7, 3) : Math.min(0.99, camera.aspect) * 1.14 * rampView,
      Math.min(1.5, camera.aspect * 1.48),
      chamber,
    );
    const head = 1.47 - d * (0.18 + Math.tan(pitch) * 0.32);
    const y = lerp(clamp(head + 0.89 - pitch * 0.89, 0.32, inside ? 2.96 : 5), 1.49, chamber);
    // Rise over the low rail or foliage, keeping the character in frame.
    const lift = Math.max(0, railHeight + 0.8 * edgeView - y);
    camera.position.set(p.x + d * sx + shoulder * sz, p.y + y + lift, p.z + d * sz - shoulder * sx);
    if (!top && p.x < garden.stairTop && Math.abs(p.z) < garden.halfWidth)
      camera.position.y = Math.max(camera.position.y, elevation(camera.position.x, camera.position.z) + 0.54);
    if (top) {
      // Keep the boom on the player's side of the slab and away from the low soffit.
      camera.position.y = Math.min(camera.position.y, floor + (gallery ? 5.84 : 2.5));
    }
    // Keep the shoulder camera in the opening until it clears the door jamb.
    if (chamber > 0 && camera.position.z > -8.6) {
      const safe = clamp(camera.position.x, -15.43, -12.57);
      camera.position.x = lerp(camera.position.x, safe, smooth(camera.position.z, -8.6, -8.48));
    }
    camera.rotation.set(
      pitch - Math.atan2(lift, Math.max(1.8, d)) * 0.72 + (manual ? 0 : chamber * 0.187),
      yaw + chamber * Math.min(0.244, camera.aspect * 0.276),
      0,
      'YXZ',
    );
    if (chamber > 0) {
      camera.fov += chamber * (portrait ? 15 : 9);
      camera.updateProjectionMatrix();
    }
    player.root.visible = d > 0.57;
  }
  function ride(dt) {
    const t = modeTime;
    p.x = lerp(p.x, liftX, Math.min(dt * 9, 1));
    p.z = lerp(p.z, -0.44, Math.min(dt * 9, 1));
    p.y = w.lift.position.y = floor * (top ? 1 - smooth(t, 0.7, 4.5) : smooth(t, 0.7, 4.5));
    motion.move(player, dt, 0, 0);
    player.root.visible = true;
    camera.position.set(liftX, p.y + 1.66, 1.92);
    camera.lookAt(liftX, p.y + 1.31, -2);
    w.panels.forEach(
      (panel, i) =>
        (panel.position.x =
          sides[i] * (0.97 + 1.98 * (top ? 1 - smooth(t, 0, 0.59) : smooth(t, 4.58, 5.57)))),
    );
    if (t > 5.64) {
      top = !top;
      setStage('walk');
      if (!top) {
        yaw = Math.PI;
        player.body.rotation.y = 0;
      }
    }
  }
  let last = performance.now();
  function frame(now) {
    const delta = (now - last) * 0.001,
      dt = Math.min(0.075, delta);
    last = now;
    if (!document.hidden) {
      tick += dt;
      modeTime += dt;
      w.key.rotation.y = 0.83 * Math.sin(tick * 2);
      w.key.position.y = keyHeight + 0.052 * Math.sin(tick * 3);
      if (open) slide = Math.min(1, slide + dt / 1.65);
      w.door.position.x = 3.43 * smooth(slide, 0, 1);
      w.door.position.z = -8 + 0.59 * smooth(slide, 0, 0.22);
      uniforms.ignition.value = stage === 'launch' ? smooth(modeTime, 0.38, 1.68) : 0;
      w.reactor.room.visible =
        (top && slide > 0 && stage === 'walk') || (stage === 'launch' && modeTime < 2.7);
      if (w.reactor.room.visible) w.reactor.animate(tick, uniforms.ignition.value);
      uniforms.walker.value.copy(p);
      if (stage !== 'walk') uniforms.walker.value.y = -99;
      const aspect = innerWidth / innerHeight;
      const ratio = Math.min(devicePixelRatio, Math.sqrt(pixels / (innerWidth * innerHeight)));
      const width = Math.round(innerWidth * ratio),
        height = Math.round(innerHeight * ratio);
      if (canvas.width !== width || canvas.height !== height) renderer.setSize(width, height, false);
      camera.aspect = aspect;
      camera.fov = aspect < 1 ? 74 : 64;
      camera.updateProjectionMatrix();
      if (mission) mission.update(dt);
      else if (stage === 'loading') {
        requestAnimationFrame(frame);
        return;
      } else if (stage === 'menu') {
        player.root.visible = false;
        const narrow = aspect < 1;
        camera.position.set(-4 + Math.sin(tick * 0.17) * 1.4, 2.18, narrow ? 54 : 55);
        camera.lookAt(narrow ? 0 : -15, narrow ? 7 : 17, 0);
      } else if (stage === 'walk' || stage === 'ride') {
        if (stage === 'ride') ride(dt);
        else if (!quest?.paused()) walk(dt);
        hud();
        quest?.frame(dt, tick, stage);
      } else {
        if (!orbit && modeTime >= 34.5) {
          palermo();
          requestAnimationFrame(frame);
          return;
        }
        if (modeTime >= 35.8 && modeTime - dt < 35.8) audio.reprise();
        film(Math.min(launchDuration, modeTime), camera);
        if (modeTime >= launchDuration && stage === 'launch') {
          stage = 'done';
          $('section').hidden = false;
          document.body.classList.remove('cinema');
        }
      }
      if (!mission) {
        // Cut away the shaft while the camera is inside the moving car.
        const cut = stage === 'ride' && modeTime > 0.6 && modeTime < 4.5;
        for (const child of w.ship.children)
          if (child !== w.lift && child !== w.hall && child !== w.lobby && child.isInstancedMesh)
            child.visible = !cut;
        w.hall.visible =
          (stage === 'launch' && modeTime < 2.7) ||
          (stage === 'walk' && top) ||
          (stage === 'ride' && (top ? modeTime <= 0.6 : modeTime >= 4.5));
        w.lobby.visible = !cut && !w.hall.visible;
        const shade = top && open ? smooth(-p.z, 8, 10.3) * (1 - smooth(Math.abs(p.x + 14), 4.4, 5)) : 0;
        fill.intensity = 1.63 - shade * 0.73;
        sun.intensity = 2.48 - shade * 0.89;
        sun.position.set(slope.x, 1, slope.y - 2.53 * shade);
        sun.color.setRGB(1 - 0.68 * shade, 0.723 + 0.1 * shade, 0.417 + 0.583 * shade);
        // Interpolate the offline light field at chest height, including both
        // gallery landings. The plasma still provides the moving blue key.
        const indoors = stage === 'walk' && (top || inLobby());
        // Indoors the contact shadow follows the sloped surface in the shader.
        if (groundShadow) groundShadow.visible = !indoors;
        const weight = indoors ? (top ? 1 : smooth(liftX + 2.4 - p.x, 0, 1.5)) : 0;
        fill.color.setHex(0xfff5eb);
        if (weight > 0) {
          lightSample.setRGB(w.probe(p, top, 0), w.probe(p, top, 1), w.probe(p, top, 2));
          const level = clamp(lightSample.g, 0.32, 1.65);
          const local = weight * (1 - 0.65 * shade);
          fill.intensity *= lerp(1, 0.32 + 0.58 * level, local);
          sun.intensity *= lerp(1, 0.08 + 0.74 * level, local);
          lightSample.multiplyScalar(1 / level);
          fill.color.lerp(lightSample, 0.72 * local);
          sun.color.lerp(lightSample, 0.44 * local);
        }
        w.lights.forEach((light, i) =>
          light.material.color.set(i === Math.round((p.y / floor) * 6) ? 0xffbf59 : 0x53402b),
        );
      }
      if (quest?.inspecting()) quest.render();
      else draw(width, height, mission?.scene);
      frames++;
      seconds += delta;
      if (seconds > 1.4) {
        const fps = frames / seconds;
        if (fps < 28) pixels = Math.max(mobile ? 310000 : 680000, pixels * 0.79);
        if (fps > 54) pixels = Math.min(mobile ? 850000 : 2100000, pixels * 1.09);
        seconds = frames = 0;
      }
    }
    requestAnimationFrame(frame);
  }
  window.__biblioteca = () => ({
    stage,
    ...mission?.state(),
    mystery: quest?.state(),
    music: audio.score,
    modeTime,
    key,
    top,
    gallery,
    open,
    slide,
    x: p.x,
    y: p.y,
    z: p.z,
    yaw,
    near: mission?.state().near ?? near,
    rise: uniforms.rise.value,
    calls: renderer.info.render.calls,
    triangles: renderer.info.render.triangles,
    width: canvas.width,
    height: canvas.height,
  });
  requestAnimationFrame(frame);
}
run().catch((e) => {
  console.error(e);
  start.textContent = 'Reload to try again';
  $('#hint').textContent = e.message;
});
