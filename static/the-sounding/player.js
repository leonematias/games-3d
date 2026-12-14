import { stage } from './stage.js';
import { chapters } from './edit.js';

const $ = (id) => document.getElementById(id);
const runtime = 300,
  screen = $('screen'),
  cover = $('cover');
const format = (t) => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
const audio = new AudioContext(),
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
  fetch('/games-3d/static/the-sounding/' + path).then((r) => {
    if (!r.ok) throw Error(path);
    return r;
  });
for (const [i, [, name]] of chapters.entries()) $('chapter').add(new Option(i + 1 + ' · ' + name, i));
const prepare = Promise.all([
  stage(document.querySelector('canvas')),
  asset('lines.json').then((r) => r.json()),
  asset('river.mp3')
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
    $('watch').disabled = true;
    film = null;
  });

function paint(t) {
  const line = lines.find((l) => t >= l.start && t < l.end);
  const chapter = chapters.findLastIndex(([at]) => at <= t);
  const caption = subtitles && line;
  if (state?.active !== line?.id || state?.subtitles !== subtitles) {
    $('speaker').textContent = caption ? (line.speaker === 'Older' ? 'Inés · years later' : line.speaker) : '';
    $('words').textContent = caption ? line.words : '';
  }
  if (state?.chapter !== chapter) $('chapter').value = chapter;
  $('clock').textContent = format(t) + ' / 5:00';
  $('seek').value = t;
  $('seek').setAttribute('aria-valuetext', format(t));
  $('veil').style.opacity = Math.max(0, 1 - t / 1.65, (t - 296) / 3);
  const title = $('super');
  const heading = t < 24 ? 'Río de la Plata<small>February 1536</small>' : t < 81 ? 'Buenos Aires' : '';
  if (title.innerHTML !== heading) title.innerHTML = heading;
  title.style.opacity = Math.max(0, Math.min(1, t - 13, 21 - t), Math.min(1, t - 74, 81 - t));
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
$('watch').onclick = async () => {
  $('watch').disabled = true;
  $('status').textContent = 'Preparing the river…';
  await Promise.all([audio.resume(), prepare]);
  if (!film) return;
  cover.hidden = true;
  screen.hidden = false;
  transport(0, true);
  $('play').focus({ preventScroll: true });
};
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
$('full').onclick = () => (document.fullscreenElement ? document.exitFullscreen() : screen.requestFullscreen());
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
window.__sounding = {
  get state() {
    return { ...state, playing, muted: !mix.gain.value, duration: sound?.duration };
  },
  seek: (t) => transport(t, false),
};
