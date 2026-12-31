import * as T from 'three';
import { firmament } from './firmament.js';
const { smoothstep: smooth, clamp, lerp } = T.MathUtils;
const { hypot, sin, cos, abs, PI } = Math;
const $ = (id) => document.getElementById(id);
const saveKey = 'biblioteca.crux.v1';
// Local navigation grid, displayed altitude in km, seconds under sustained thrust.
const fixes = [
  ['Acrux', -75, -413, 3, 33],
  ['Mimosa', -435, -110, 12, 39],
  ['Gacrux', -35, 294, 35, 41],
  ['Imai', 405, -160, 80, 45],
  ['Orbit', 0, 0, 150, 48],
];
const V = T.Vector3;
const height = (stage, progress) =>
  stage === 0 ? lerp(150, 540, progress) : 540 + 105 * (stage - 1 + progress);

export function savedLeg() {
  try {
    return clamp(parseInt(localStorage.getItem(saveKey), 10) || 0, 0, 5);
  } catch {
    return 0;
  }
}
export function voyage({ scene, ground, gal, library, maps, audio, controls, camera, player, mobile }) {
  const q = gal.ship.position,
    other = library.position;
  const target = new V(),
    base = new V(),
    offset = new V(),
    drift = new V();
  const radar = $('guidance'),
    radio = $('radio'),
    fixBar = $('fixes'),
    caption = $('transmission');
  const climb = mobile ? '+' : 'R',
    descend = mobile ? '−' : 'F';
  let stage = -1,
    km = 0,
    power = 0,
    hold = 0,
    elapsed = 0,
    flash = 0,
    spoken = 0,
    nextStrike = 0,
    radioTime = 0;
  let showSky,
    projected = false,
    ending = -1,
    free = false;
  const orbit = () => stage === 5;
  const distance = () => hypot(q.x - target.x, q.z - target.z);
  const current = () => (stage < 0 ? 'Rendezvous' : orbit() ? 'Orbit' : fixes[stage][0]);
  const stable = () => hold >= 1.7;
  const text = (id, t) => {
    if ($(id).textContent !== t) $(id).textContent = t;
  };
  function call(name, message) {
    radioTime = 8.5;
    radio.hidden = false;
    radio.children[0].textContent = name + '   /   Radio';
    radio.children[1].textContent = message;
    audio.relay(1);
    // Retain the same device voices and quiet setting as the library dialogues.
    let quiet = false;
    try {
      quiet = JSON.parse(localStorage.getItem('biblioteca.volume.v1'))?.flags?.quiet;
    } catch {}
    if (!quiet && !audio.score.muted && window.speechSynthesis && window.SpeechSynthesisUtterance) {
      const voice = new SpeechSynthesisUtterance(message);
      voice.rate = 0.94;
      voice.lang = 'en-US';
      voice.pitch = name === 'Lucía' ? 1.16 : name === 'Raúl' ? 0.74 : 1.1;
      speechSynthesis.cancel();
      speechSynthesis.speak(voice);
    }
  }
  function select(i) {
    stage = i;
    power = 0;
    hold = 0;
    flash = 0;
    drift.setScalar(0);
    km = stage ? fixes[stage - 1][3] : 0.15;
    q.y = height(stage, 0);
    if (!orbit()) {
      const [, x, z] = fixes[stage];
      target.set(base.x + x, height(stage, 1), base.z - z);
    }
    if (!showSky) showSky = firmament(scene, gal, maps);
    try {
      localStorage.setItem(saveKey, String(stage));
    } catch {}
    const messages = [
      [
        'Lucía',
        'The reactors are in sync. Climb toward the gold diamond. We need all four stars of the Cross.',
      ],
      ['Raúl', 'Acrux locked. There’s a storm above the river. Watch for crosswinds.'],
      ['Elena', 'We’re above the clouds. The books are starting to lift off the tables.'],
      ['Lucía', 'Three stars fixed. Look for Imai on the far side of the Cross.'],
      ['Raúl', 'All four signals are steady. Bring us to the centre and climb to orbit.'],
      [
        'Lucía',
        'Welcome to orbit. Leave the helm and switch on the Zeiss projector. There’s one last plate inside.',
      ],
    ];
    call(...messages[i]);
    if (i === 0) audio.voyage();
    if (orbit()) controls.reset(PI, -0.27);
  }
  function sync() {
    base.copy(q);
    offset.copy(other).sub(q);
    offset.y = 0;
    offset.setLength(111);
    controls.reset(PI, -0.22);
    select(0);
  }
  function restore(i) {
    base.set(0, 0, 0);
    offset.set(45, 0, 101);
    controls.reset(PI, -0.22);
    const last = fixes[i - 1];
    q.set(last?.[1] || 0, height(i, 0), -(last?.[2] || 0));
    select(i);
    if (i) audio.voyage();
    other.copy(q).add(offset);
  }
  function approach(dt, v, release) {
    if (release < 13) return;
    if (!spoken) {
      spoken = 1;
      call(
        'Lucía',
        'We’ve spent decades looking at the stars from this building. Let’s go there. Fly alongside the library.',
      );
    }
    const dx = q.x - other.x,
      dz = q.z - other.z,
      d = hypot(dx, dz);
    target.copy(other);
    target.y = other.y;
    const ready = d <= 125 && d >= 56 && abs(q.y - other.y) <= 21 && v.length() < 8;
    hold = ready ? Math.min(2, hold + dt) : 0;
  }
  function fly(dt, x, f, yaw, vertical, v) {
    const speed = orbit() ? 39 : 17;
    const steering = new V(x * cos(yaw) - f * sin(yaw), 0, -x * sin(yaw) - f * cos(yaw)).clampLength(0, 1);
    const storm = stage <= 1 ? smooth(km, 0.47, 2.6) * (1 - smooth(km, 6.1, 10)) : 0;
    if (storm > 0.26 && elapsed > nextStrike) {
      nextStrike = elapsed + 9 + 4 * Math.sin(elapsed) ** 2;
      flash = 0.88;
      audio.thunder();
    }
    flash = Math.max(0, flash - dt * 2.3);
    const d = distance();
    const gust = storm * smooth(d, 30, 110);
    const thrust = steering.multiplyScalar(speed);
    thrust.x += gust * 8 * sin(elapsed * 0.48);
    thrust.z += gust * 6 * cos(elapsed * 0.71);
    if (!orbit() && d < 70) thrust.multiplyScalar(0.38 + 0.62 * smooth(d, 22, 70));
    v.lerp(thrust, 1 - Math.exp(-dt * 2.56));
    q.addScaledVector(v, dt);
    q.x = clamp(q.x, base.x - 780, base.x + 780);
    q.z = clamp(q.z, base.z - 780, base.z + 780);
    if (!orbit()) {
      const [, , , alt, duration] = fixes[stage];
      power = clamp(power + (vertical * dt) / duration, 0, 1);
      km = lerp(stage ? fixes[stage - 1][3] : 0.15, alt, power);
      q.y = height(stage, power);
      hold = d < 39 && power >= 0.998 && v.length() < 7 ? Math.min(2, hold + dt) : 0;
    } else {
      km = clamp(km + vertical * dt * 3, 130, 200);
      q.y = height(5, 0) + (km - 150) * 2;
      const distance = q.distanceTo(other);
      if (distance < 78) q.sub(other).setLength(78).add(other);
    }
    gal.ship.rotation.z = -v.x * 0.003 + gust * 0.036 * sin(6 * elapsed);
    gal.ship.rotation.x = v.z * 0.002 + gust * 0.018 * sin(elapsed * 9);
    const pitch = clamp(controls.pitch, -1.15, 0.44);
    let boom = clamp(94 / camera.aspect, 86, 145);
    const aim = q.clone().add(new V(0, 6, 0));
    if (!orbit()) aim.lerp(other, 0.31);
    if (!orbit() && camera.aspect < 0.75) aim.x += 3;
    const back = new V(sin(yaw) * cos(pitch), -sin(pitch), cos(yaw) * cos(pitch));
    // When orbiting the pair, keep the chase camera out of the library.
    const centre = other.clone().sub(aim);
    centre.y += 12;
    const along = centre.dot(back);
    if (along > 0) {
      const gap = Math.sqrt(Math.max(0, centre.lengthSq() - along * along));
      boom = lerp(Math.min(boom, Math.max(45, along - 48)), boom, smooth(gap, 43, 78));
    }
    camera.position.copy(aim).addScaledVector(back, boom);
    camera.position.y += gust * 0.55 * sin(elapsed * 5.3);
    camera.lookAt(aim);
  }
  function use(mode, near) {
    if (mode === 'pilot' && stable() && !orbit()) {
      if (stage < 0) sync();
      else select(stage + 1);
      return true;
    }
    if (mode === 'above' && near === 'Light the projector') {
      projected = true;
      audio.open();
      controls.reset(0, 0.19);
      call('Elena', 'The library carries our knowledge. The Planetarium carries the map to our next home.');
      return true;
    }
    if (mode === 'above' && near === 'Reveal destination') {
      ending = 0;
      audio.departure();
      controls.reset(0, 0);
      player.root.visible = false;
      document.body.classList.add('farewell');
      radio.hidden = true;
      caption.hidden = false;
      return true;
    }
    return false;
  }
  function hud(mode, release, v, original) {
    radar.hidden = fixBar.hidden = true;
    if (mode === 'above' && orbit()) {
      const dx = player.root.position.x - q.x,
        dz = player.root.position.z - q.z;
      const atHelm = abs(dx) < 3.4 && dz > 12.65;
      const [x, z] = projected ? [0, 4.74] : [-2.45, 11.25];
      const here = hypot(dx - x, dz - z) < (projected ? 2.15 : 2.56);
      return {
        place: 'Galileo   /   ' + Math.round(km) + ' km',
        goal: free
          ? 'Return to the helm to fly again'
          : projected
            ? 'Walk to the console under the dome'
            : 'Find the Zeiss projector by the windows',
        near:
          !free && here
            ? projected
              ? 'Reveal destination'
              : 'Light the projector'
            : atHelm
              ? 'Pilot Galileo'
              : '',
        target: free ? [q.x, q.y + 7, q.z + 13.7] : [q.x + x, q.y + 7, q.z + z],
      };
    }
    if (mode === 'above' && stage >= 0)
      return { ...original, place: 'Gallery   /   ' + km.toFixed(1) + ' km' };
    if (mode !== 'pilot' || release < 13) return original;
    if (orbit())
      return {
        place: 'Orbit   /   ' + km.toFixed(1) + ' km',
        goal: free ? 'Free orbit · Fly around the library' : 'Leave the helm and find the Zeiss projector',
        near: 'Walk the gallery',
      };
    const d = distance(),
      dy = other.y - q.y;
    const dx = target.x - q.x,
      dz = target.z - q.z,
      yaw = controls.yaw;
    const sx = dx * cos(yaw) - dz * sin(yaw),
      sy = dx * sin(yaw) + dz * cos(yaw);
    const mag = 39 / Math.max(100, d);
    radar.hidden = fixBar.hidden = false;
    $('signal').setAttribute('transform', 'translate(' + (50 + sx * mag) + ' ' + (50 + sy * mag) + ')');
    const here = stage < 0 ? d <= 125 && d >= 56 : d < 39;
    const up = stage < 0 ? abs(dy) > 21 : power < 0.998;
    text('vector', Math.round(d) + ' m');
    let goal;
    const direction = [
      'forward',
      'forward right',
      'right',
      'back right',
      'back',
      'back left',
      'left',
      'forward left',
    ][(Math.round((Math.atan2(sx, -sy) * 4) / PI) + 8) % 8];
    if (!here) goal = 'Fly ' + direction + ' to the diamond';
    else if (up) goal = stage < 0 ? 'Match the library’s altitude' : 'Hold ' + climb + ' to climb';
    else if (v.length() >= 7) goal = 'Release steering to hold position';
    else goal = stable() ? 'Position locked' : 'Hold position…';
    if (up && stage < 0) goal += ' · ' + (dy > 0 ? 'Climb ' + climb : 'Descend ' + descend);
    if (up && !here && stage >= 0) goal += ' · Climb ' + climb;
    if (stage < 0) text('fixLabel', 'Biblioteca  /  ' + Math.round(other.y) + ' m');
    else
      text(
        'fixLabel',
        (stage < 4 ? stage + 1 + ' / 4   ' : '') + current() + '   ·   ' + fixes[stage][3] + ' km',
      );
    fixBar.querySelector('progress').value = up ? power : here ? hold / 1.7 : 0;
    const place =
      stage < 0 ? 'Galileo   /   ' + Math.round(q.y) + ' m' : 'Cruz del Sur   /   ' + km.toFixed(1) + ' km';
    const near = stable()
      ? stage < 0
        ? 'Sync reactors'
        : stage === 4
          ? 'Enter orbit'
          : 'Lock ' + current()
      : stage < 0 || (!here && v.length() < 2)
        ? 'Walk the gallery'
        : '';
    return { place, goal, near };
  }
  function film(dt) {
    ending = Math.min(20, ending + dt);
    const t = ending,
      phone = camera.aspect < 1;
    if (t < 5) {
      camera.position.copy(q).add(new V(0.24, 7.71, 6.63 - t * 0.21));
      camera.lookAt(q.x, q.y + 14, q.z - 5.3);
      caption.textContent = 'The library carries our knowledge.';
    } else {
      const mid = q.clone().lerp(other, 0.5);
      const angle = (Math.min(t, 12.8) - 5) * 0.074;
      const dist = (phone ? 286 : 159) + Math.max(0, t - 10) * 7;
      camera.position
        .copy(mid)
        .add(new V(-cos(angle) * dist, 25 + sin(angle) * dist * 0.22, -sin(angle) * dist));
      camera.lookAt(mid.x, mid.y + 9, mid.z);
      caption.textContent =
        t < 11
          ? 'The Planetarium carries the map to our next home.'
          : t > 14.85
            ? 'Buenos Aires   ·   Departure confirmed'
            : '';
      // Both ships accelerate along the sightline to the same vanishing point.
      const boost = 1750 * smooth(t, 10.8, 15.4) ** 3;
      const departure = new V(Math.cos(angle), 0.22, Math.sin(angle));
      gal.ship.position.addScaledVector(departure, boost);
      library.position.addScaledVector(departure, boost);
    }
    caption.style.backgroundColor = 'rgba(0,0,0,' + smooth(t, 16, 19.5) + ')';
    if (t >= 20) {
      $('arrival').hidden = false;
      caption.hidden = true;
    }
  }
  const finalPos = new V(),
    finalLibrary = new V();
  function update(dt, mode) {
    elapsed += dt;
    if ((radioTime -= dt) < 0) radio.hidden = true;
    if (radioTime > 0 && audio.score.muted && window.speechSynthesis?.speaking)
      window.speechSynthesis.cancel();
    if (stage < 0) return;
    ground.visible = km < 1.5;
    if (!orbit()) {
      const factor = smooth(stage + power, 0, 0.55);
      const angle = lerp(Math.atan2(offset.x, offset.z), 0.53, factor);
      drift.set(110 * sin(angle), 0, 110 * cos(angle));
      other.copy(q).add(drift);
      other.y -= 10 + sin(elapsed * 0.5) * 3;
    } else if (ending < 0 && !free) {
      other.copy(q).add(new V(43, 1, 112));
    }
    if (ending >= 0) {
      if (!ending) {
        finalPos.copy(q);
        finalLibrary.copy(other);
      }
      q.copy(finalPos);
      other.copy(finalLibrary);
      film(dt);
    }
    showSky(camera, elapsed, km, orbit() ? null : target, flash, projected, mode === 'above', ending);
  }
  $('freeOrbit').onclick = () => {
    ending = -1;
    free = true;
    projected = false;
    hold = 0;
    q.copy(finalPos);
    other.copy(finalLibrary);
    document.body.classList.remove('farewell');
    $('arrival').hidden = caption.hidden = true;
    controls.reset(PI, -0.27);
    audio.voyage();
  };
  return {
    use,
    fly,
    approach,
    hud,
    update,
    restore,
    orbit,
    active: () => stage >= 0,
    ending: () => ending >= 0,
    state: () => ({
      leg: stage,
      km,
      power,
      hold,
      fix: current(),
      target: target.toArray(),
      ending,
      free,
      projected,
    }),
  };
}
