import {chapters, cast, firstLines, lineId, runtime} from './story.js';
import {knocks,reply,pipeSignal,radioEcho} from './radio.js';
import {sceneSound} from './foley.js';
import {createScore} from './score.js';
import {createStage} from './stage.js';
import {createSounds} from '../mars-shooter/sounds.js';
import {creatureVoice} from '../last-orbit/reaver-voice.js';

const $ = id => document.getElementById(id);
const audio = new AudioContext();
const voiceBus = audio.createGain();
voiceBus.connect(audio.destination);
const signal = pipeSignal(audio);
const shortReply = pipeSignal(audio,reply);
let pipeSource, echo, foleySource;
const foley = new Map();
function ambience(set) {
  if (!foley.has(set)) foley.set(set,sceneSound(audio,set));
  return foley.get(set);
}
function stopAmbience() {
  foleySource?.stop();
  foleySource = null;
}
const sound = createSounds({context:audio, ambient:0});
const monster = creatureVoice(audio);
const buffers = new Map();
const filmAudio = '/games-3d/static/last-orbit-film/audio/';
const score = createScore(audio, getBuffer, buffers, runtime);
const clamp = (x, lo, hi) => Math.max(lo,Math.min(hi,x));
const format = seconds => Math.floor(seconds/60)+':'+String(Math.floor(seconds)%60).padStart(2,'0');
const clean = script => script.replace(/\[[^\]]+\]\s*/g,'');
let stage, cursor = 0, origin = 0, playing = false, muted = false, ended = false;
let previous = -1, frameId, activeLine, voiceSource, controlsTimer;
let currentChapter = 0;

async function getBuffer(url) {
  if (!url) return null;
  if (!buffers.has(url)) {
    buffers.set(url, fetch(url).then(response => {
      if (!response.ok) throw Error('Missing film audio: '+url);
      return response.arrayBuffer();
    }).then(bytes => audio.decodeAudioData(bytes)).catch(error => {
      console.warn(error);
      return null;
    }));
  }
  return buffers.get(url);
}

function prepare(durations) {
  for (const [c,chapter] of chapters.entries()) {
    const reel = chapter.index;
    $('chapters').add(new Option(chapter.name, String(c)));
    if (c === 0) {
      chapter.lines = firstLines.map(({id,start,length,speaker,role,script,filmTake}) => ({
        id, start, length:filmTake ? durations[id] : length, speaker, role, words:clean(script),
        url:(filmTake ? filmAudio : '/games-3d/static/last-orbit/audio/')+id+'.mp3',
      }));
      continue;
    }
    chapter.lines = [];
    let time = 0, state = reel === 6 ? 4 : 0, from = chapter.start, heading = 0;
    for (const [s,shot] of chapter.shots.entries()) {
      Object.assign(shot,{in:time,from,before:state,heading});
      const dx = shot.to[0]-from[0], dz = shot.to[2]-from[2];
      if (Math.hypot(dx,dz) > .01) heading = Math.atan2(-dx,-dz);
      if (shot.stage) state = shot.stage[1];
      if (shot.shatter != null) chapter.shatterAt = time + shot.shatter;
      if (shot.effect?.[1] === 'breach') chapter.breachAt = time + shot.effect[0];
      for (const [i,[at,role,words]] of shot.lines.entries()) {
        const id = lineId(reel,s,i);
        const gap=(shot.lines[i+1]?.[0] ?? shot.duration)-at;
        const length=durations[id] ?? Math.min(gap-.15,Math.max(2,words.length/14+.55));
        chapter.lines.push({id, start:time+at, length, speaker:cast[role].name, role,
          words, url:durations[id] ? filmAudio+id+'.mp3' : null});
      }
      time += shot.duration;
      from = shot.to;
    }
    // Hear the same fragment that came over the radio on approach, now
    // reflected down the pipe behind June. Leave the next line in the clear.
    if (chapter.set === 'hold' && c === 1) {
      const {length,script} = firstLines.find(line => line.id === 'warning');
      chapter.lines.push({id:'warning-copy', start:123, length, role:'E', speaker:cast.E.name,
        words:clean(script), url:'/games-3d/static/last-orbit/audio/warning.mp3'});
      chapter.lines.sort((a,b)=>a.start-b.start);
    }
  }
}

function bufferSource(buffer,bus,offset) {
  const source = audio.createBufferSource();
  source.buffer = buffer;
  source.connect(bus);
  source.onended = () => source.disconnect();
  source.start(0,offset);
  return source;
}

function stopVoice() {
  voiceSource?.stop();
  echo?.disconnect();
  echo = null;
  voiceSource = null;
  activeLine = null;
}

function syncVoice(line) {
  if (line === activeLine) return;
  stopVoice();
  activeLine = line;
  if (!playing || !line) return;
  getBuffer(line.url).then(buffer => {
    if (!buffer || !playing || activeLine !== line || voiceSource) return;
    const offset = audio.currentTime-origin-chapters[currentChapter].startTime-line.start;
    if (offset < 0 || offset >= buffer.duration) return;
    if (['E','X','Y'].includes(line.role)) echo = radioEcho(audio,voiceBus);
    voiceSource = bufferSource(buffer,echo ?? voiceBus,offset);
  });
}

const effects = {
  relay: () => sound.pickup(), breach: () => sound.grenade(), latch: () => sound.impact(),
  impact: () => { sound.impact(); monster.play('strike',.32); },
  call: () => monster.play('growl',-.31),
};

function render(time,continuous=false) {
  const nextChapter = chapters.findLastIndex(chapter => time >= chapter.startTime);
  const chapter = chapters[nextChapter];
  const local = Math.min(time-chapter.startTime,chapter.duration-.001);
  const shot = chapter.shots?.findLast(item => item.in <= local);
  const dt = continuous && nextChapter === currentChapter ? clamp(time-previous,0,.1) : 0;
  if (nextChapter !== currentChapter || previous < 0) {
    stopAmbience();
    currentChapter = nextChapter;
    $('chapters').value = String(nextChapter);
    chapter.lines.forEach(line => getBuffer(line.url));
  }
  const line = chapter.lines.find(entry => local >= entry.start && local < entry.start+entry.length);
  stage.draw(chapter,shot,local,dt,line?.role);
  const following = chapters[nextChapter+1];
  if (following && chapter.duration-local < 8 && continuous) {
    stage.prepare(following);
    ambience(following.set);
    for (const entry of following.lines) if (entry.start < 5) getBuffer(entry.url);
  }
  syncVoice(line);
  const knock = knocks.find(at => time >= at && time < at + signal.duration);
  if (playing) {
    if (!foleySource && ambience(chapter.set)) {
      foleySource = bufferSource(ambience(chapter.set),voiceBus,local);
    }
    const speaking = !!line || chapter.lines.some(entry => entry.start > local && entry.start-local < .22);
    score.sync(time,origin,speaking || knock !== undefined,muted);
    if (knock !== undefined && !pipeSource) {
      pipeSource = bufferSource(knock===knocks.at(-1) ? shortReply : signal,voiceBus,time-knock);
    } else if (knock === undefined) {
      pipeSource = null;
    }
  }
  if (continuous && dt && !muted) {
    const effect = shot?.effect;
    const point = effect && chapter.startTime+shot.in+effect[0];
    if (effect && previous < point && time >= point) effects[effect[1]]();
    if (previous < 330.5 && time >= 330.5) sound.impact();
    if (previous < 642 && time >= 642) monster.play('strike',.35);
    if (previous < 527 && time >= 527) monster.play('strike',.17);
    if (previous < 46.6 && time >= 46.6) sound.impact();
    if (previous < 880 && time >= 880) sound.engine(.31,0);
    if (!shot && Math.floor(previous/.8) !== Math.floor(time/.8)) sound.engine(.08,0);
  }
  $('captions').classList.toggle('required',!!line && !line.url);
  $('captions').hidden = !line && knock === undefined;
  if (line) {
    $('speaker').dataset.role = line.role;
    $('speaker').textContent = line.speaker;
    $('words').textContent = line.words;
  } else if (knock !== undefined) {
    $('speaker').dataset.role = 'pipe';
    $('speaker').textContent = 'Hull vibrations';
    $('words').textContent = knock===knocks.at(-1) ? 'Two quick taps. Silence.' : 'Two quick taps, then one long knock.';
  }
  $('chapter').hidden = chapter.set === 'passage' || local >= 4 && !shot?.credits;
  $('chapter').style.opacity = String(shot?.credits ? 1 : clamp((4-local)*1.7,0,1));
  $('chapter').textContent = shot?.credits ? 'The Last Orbit · Lifeboat Two' : chapter.name;
  $('fade').style.opacity = String(Math.max(0,1-local/.6,
    (local-chapter.duration+.7)/.7));
  $('seek').value = time;
  $('time').textContent = format(time)+' / '+format(runtime);
  previous = time;
}

function tick() {
  if (!playing) return;
  cursor = clamp(audio.currentTime-origin,0,runtime);
  render(cursor,true);
  if (cursor >= runtime) {
    pause();
    ended = true;
    $('controls').hidden = true;
    $('title').classList.add('ended');
    $('title').hidden = false;
    $('description').textContent = 'Lifeboat Two has cleared the Meridian.';
    $('start').textContent = 'Watch again';
    $('start').focus();
  } else {
    frameId = requestAnimationFrame(tick);
  }
}

function wakeControls() {
  $('controls').classList.remove('quiet');
  clearTimeout(controlsTimer);
  if (playing) controlsTimer = setTimeout(() => $('controls').classList.add('quiet'),3200);
}

function pause() {
  playing = false;
  cancelAnimationFrame(frameId);
  stopVoice();
  score.stop();
  stopAmbience();
  pipeSource?.stop();
  pipeSource = null;
  monster.stop();
  sound.setMuted(true);
  $('pause').textContent = 'Resume';
  wakeControls();
}

async function play() {
  if (playing || !stage) return;
  if (ended) seek(0);
  playing = true;
  $('title').hidden = true;
  $('controls').hidden = false;
  $('pause').textContent = 'Pause';
  try {
    await audio.resume();
    if (!playing) return;
    sound.setMuted(muted);
    origin = audio.currentTime-cursor;
    stopVoice();
    $('start').blur();
    wakeControls();
    tick();
  } catch (error) {
    showError(error);
  }
}

function seek(time) {
  if (!stage) return;
  cursor = clamp(time,0,runtime-.01);
  ended = false;
  $('title').hidden = true;
  $('controls').hidden = false;
  origin = audio.currentTime-cursor;
  stopVoice();
  score.stop();
  stopAmbience();
  pipeSource?.stop();
  pipeSource = null;
  monster.stop();
  previous = -1;
  render(cursor);
  wakeControls();
}

function toggleCaptions() {
  const enabled = $('subtitles').getAttribute('aria-pressed') !== 'true';
  $('subtitles').setAttribute('aria-pressed',String(enabled));
  $('screen').classList.toggle('no-captions',!enabled);
}

function toggleMute() {
  muted = !muted;
  if (muted && $('screen').classList.contains('no-captions')) toggleCaptions();
  voiceBus.gain.value = muted ? 0 : 1;
  sound.setMuted(muted);
  monster.mute(muted);
  $('mute').textContent = muted ? 'Unmute' : 'Mute';
  $('mute').setAttribute('aria-pressed',String(muted));
  if (playing) score.sync(cursor,origin,!!activeLine,muted);
}

function showError(error) {
  console.error(error);
  pause();
  $('title').hidden = false;
  $('description').textContent = 'The film could not load. Reload the page to try again.';
  $('start').textContent = 'Film unavailable';
  $('start').disabled = true;
}

$('start').addEventListener('click',play);
$('pause').addEventListener('click',() => playing ? pause() : play());
$('seek').addEventListener('input',e => seek(Number(e.target.value)));
$('chapters').addEventListener('change',e => seek(chapters[Number(e.target.value)].startTime));
$('subtitles').addEventListener('click',toggleCaptions);
$('mute').addEventListener('click',toggleMute);
$('fullscreen').hidden = !document.fullscreenEnabled;
$('fullscreen').addEventListener('click',() =>
  (document.fullscreenElement ? document.exitFullscreen() : $('screen').requestFullscreen()).catch(console.warn));
$('screen').addEventListener('pointermove',wakeControls);
document.addEventListener('visibilitychange',() => { if (document.hidden && playing) pause(); });
window.addEventListener('resize',() => { if (stage && !$('controls').hidden && !playing) render(cursor); });
document.addEventListener('keydown',e => {
  if ($('controls').hidden || e.repeat) return;
  if (e.target.closest('button,a,select,input') && !['m','M','c','C','Escape'].includes(e.key)) return;
  if (![' ','ArrowLeft','ArrowRight','m','M','c','C','Escape'].includes(e.key)) return;
  e.preventDefault();
  wakeControls();
  if (e.key === ' ') playing ? pause() : play();
  else if (e.key === 'ArrowLeft') seek(cursor-10);
  else if (e.key === 'ArrowRight') seek(cursor+10);
  else if (e.key === 'Escape') pause();
  else if (e.key.toLowerCase() === 'c') toggleCaptions();
  else toggleMute();
});

async function init() {
  const response = await fetch('/games-3d/static/last-orbit-film/durations.json');
  if (!response.ok) throw Error('Missing film cue timings');
  prepare(await response.json());
  stage = createStage($('picture'));
  await stage.loaded;
  stage.prepare(chapters[1]);
  await Promise.all([...chapters[0].lines.map(line => getBuffer(line.url)),score.ready]);
  $('seek').max = runtime;
  // Direct links still wait for a viewer gesture to unlock the soundtrack.
  const preview = chapters.find(chapter=>chapter.set===location.hash.slice(1));
  if (preview) {
    cursor = preview.startTime;
    stage.prepare(preview);
    ambience(preview.set);
    await Promise.all(preview.lines.map(line=>getBuffer(line.url)));
  }
  $('start').disabled = false;
  $('start').textContent = cursor ? 'Watch from '+format(cursor) : 'Watch film';
}

init().catch(showError);
