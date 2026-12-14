// Transport adapted from The Sounding. Audio time drives every camera and performance.
import { stage } from './stage.js';
import { chapters, titles, runtime } from './edit.js';

const $ = (id) => document.getElementById(id);
const screen = $('screen'),
  cover = $('cover');
const format = (t) => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
const audio = new AudioContext({ sampleRate: 24000 }),
  mix = audio.createGain();
mix.connect(audio.destination);
let source,
  cursor = 0,
  origin = 0,
  playing = false,
  subtitles = true,
  timer,
  film,
  lines,
  sound,
  state,
  frame;
const clock = () => (playing ? Math.min(runtime, audio.currentTime - origin) : cursor);
const asset = (path) =>
  fetch('/games-3d/static/before-we-arrived/' + path).then((r) => {
    if (!r.ok) throw Error(path);
    return r;
  });
for (const [i, [, name]] of chapters.entries()) $('chapter').add(new Option(i + 1 + ' · ' + name, i));
const prepare = Promise.all([
  stage(document.querySelector('canvas')),
  asset('lines.json').then((r) => r.json()),
  asset('arcadia.mp3')
    .then((r) => r.arrayBuffer())
    .then((b) => audio.decodeAudioData(b)),
])
  .then((result) => {
    [film, lines, sound] = result;
    paint(0);
  })
  .catch((e) => {
    console.error(e);
    $('status').textContent = 'Could not load the film. Check WebGL and reload.';
    $('watch').disabled = $('continue').disabled = true;
    film = null;
  });

function paint(t) {
  const line = lines.find((l) => t >= l.start && t < l.end);
  const chapter = chapters.findLastIndex(([at]) => at <= t);
  const caption = subtitles && line;
  if (state?.active !== line?.id || state?.subtitles !== subtitles) {
    $('captions').textContent = caption ? line.words : '';
  }
  if (state?.chapter !== chapter) $('chapter').value = chapter;
  $('clock').textContent = format(t) + ' / ' + format(runtime);
  $('seek').value = t;
  $('seek').setAttribute('aria-valuetext', format(t));
  const title = $('super');
  const survey = $('survey');
  const scanning = t >= 261 && t < 270;
  survey.toggleAttribute('hidden', !scanning);
  if (scanning) {
    survey.style.opacity = Math.min(1, t - 261);
    $('scan').setAttribute('transform', 'translate(0,' + Math.min(256, (t - 261) * 36) + ')');
  }
  const [a, b, heading] = titles.find(([a, b]) => t >= a && t <= b) || [0, 0, ''];
  if (title.innerHTML !== heading) title.innerHTML = heading;
  title.classList.toggle('title', a === 104);
  title.style.opacity = Math.max(0, Math.min(1, (t - a) / 1.3, (b - t) / 1.3));
  $('veil').style.opacity = Math.max(
    0,
    1 - t / 3,
    (t - runtime + 3) / 3,
    ...[120, 156, 270, 300, 390, 480, 546, 592].map((x) => 1 - Math.abs(t - x) / 1.1),
  );
  state = { time: t, chapter, subtitles, active: line?.id, ...film.draw(t, line) };
}
function controls() {
  screen.classList.remove('quiet');
  clearTimeout(timer);
  if (playing) timer = setTimeout(() => screen.classList.add('quiet'), 2700);
}
function tick() {
  const t = clock();
  if (t >= runtime) return transport(runtime, false);
  paint(t);
  frame = requestAnimationFrame(tick);
}
function transport(time, run) {
  cancelAnimationFrame(frame);
  source?.stop();
  source = null;
  cursor = Math.min(runtime, Math.max(0, time));
  playing = run && cursor < runtime;
  paint(cursor);
  if (playing) {
    source = audio.createBufferSource();
    source.buffer = sound;
    source.connect(mix);
    origin = audio.currentTime - cursor;
    source.start(0, cursor);
    frame = requestAnimationFrame(tick);
  }
  $('end').hidden = cursor !== runtime;
  $('play').textContent = playing ? 'Pause' : cursor === runtime ? 'Replay' : 'Play';
  controls();
}
function toggle() {
  audio.resume();
  transport(clock() >= runtime ? 0 : clock(), !playing);
}
async function watch(start) {
  $('continue').disabled = true;
  $('watch').disabled = true;
  $('status').textContent = 'Preparing the film…';
  await Promise.all([audio.resume(), prepare]);
  if (!film) return;
  cover.hidden = true;
  screen.hidden = false;
  transport(start, true);
  $('play').focus({ preventScroll: true });
}
$('watch').onclick = () => watch(0);
$('continue').onclick = () => watch(300);
$('play').onclick = toggle;
let revealOnly = false;
$('frame').onpointerdown = () => {
  revealOnly = screen.classList.contains('quiet');
};
$('frame').onclick = () => {
  if (revealOnly) controls();
  else toggle();
  revealOnly = false;
};
$('seek').oninput = () => transport(+$('seek').value, playing);
$('chapter').onchange = () => transport(chapters[+$('chapter').value][0], playing);
$('mute').onclick = () => {
  mix.gain.value = Number(!mix.gain.value);
  $('mute').textContent = mix.gain.value ? 'Mute' : 'Unmute';
};
$('cc').onclick = () => {
  subtitles = !subtitles;
  $('cc').setAttribute('aria-pressed', subtitles);
  if (!playing) paint(cursor);
};
$('full').hidden = !document.fullscreenEnabled;
$('full').onclick = () =>
  document.fullscreenElement ? document.exitFullscreen() : screen.requestFullscreen();
for (const event of ['pointermove', 'pointerdown', 'focusin']) screen.addEventListener(event, controls);
window.addEventListener('resize', () => {
  if (film) {
    film.resize();
    if (!playing) paint(cursor);
  }
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && playing) transport(clock(), false);
});
document.addEventListener('keydown', (e) => {
  if (screen.hidden) return;
  controls();
  if (e.target.matches('select,input') || e.ctrlKey || e.altKey || e.metaKey) return;
  if (e.code === 'Space' && (e.target === $('play') || !e.target.matches('button,a'))) {
    e.preventDefault();
    toggle();
  }
  if (['ArrowRight', 'ArrowLeft'].includes(e.key))
    transport(clock() + (e.key === 'ArrowRight' ? 5 : -5), playing);
});
window.__arcadia = {
  get state() {
    return { ...state, playing, muted: !mix.gain.value, duration: sound?.duration };
  },
  seek: (t) => transport(t, false),
};
