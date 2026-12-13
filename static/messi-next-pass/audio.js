import {createMusic} from '../music/music-player.js';
import {createSounds} from '../soccer/sounds.js';

export function pitchAudio(button, muteKey = 'messi-next-pass-muted') {
  let muted = false;
  try { muted = localStorage.getItem(muteKey) === '1'; } catch { /* Storage is optional. */ }

  let context, output, music, sounds;
  let active = false, stadium = false, track = null, requestedTrack = null;
  let finishTimer;

  function sync() {
    const audible = active && !muted && !document.hidden;
    button.setAttribute('aria-pressed', String(!muted));
    button.textContent = muted ? 'Sound off' : 'Sound on';
    if (!audible && !context) return;
    if (!context) {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return;
      try {
        context = new Audio();
        output = context.createGain();
        output.gain.value = 0;
        output.connect(context.destination);
        music = createMusic({context, destination: output, volume: 0.26});
        sounds = createSounds({context, destination: output});
      } catch { return; }
    }

    output.gain.value = audible ? 1 : 0;
    if (!audible) {
      sounds.stopGoal();
      context.suspend().catch(() => {});
      return;
    }
    context.resume().catch(() => {});
    sounds.setCrowd(stadium);
    if (requestedTrack !== track) {
      const id = track;
      requestedTrack = id;
      music.play(id, {fade: 0.22}).catch(error => {
        if (requestedTrack === id) requestedTrack = null;
        console.warn('Messi book music:', error);
      });
    }
  }

  function start(chapter, ground) {
    clearTimeout(finishTimer);
    stadium = Boolean(ground) || ![0, 1, 4].includes(chapter);
    const knockout = ground ? ground !== 'stadium' : chapter === 6 || chapter === 8;
    track = knockout ? 'soccer/spotlight' : 'soccer/kickoff';
    active = true;
    sync();
  }
  function quiet() {
    clearTimeout(finishTimer);
    active = false;
    sync();
  }
  function reset() {
    quiet();
    music?.stop({fade: 0.01});
    requestedTrack = null;
  }
  function cue(name) {
    if (!sounds || !active || muted || document.hidden) return;
    sounds[name]();
  }

  button.onclick = () => {
    muted = !muted;
    try { localStorage.setItem(muteKey, muted ? '1' : '0'); } catch { /* Session mute still works. */ }
    sync();
  };
  sync();
  function finish() {
    clearTimeout(finishTimer);
    finishTimer = setTimeout(quiet, 1600);
  }
  return {start, quiet, reset, cue, finish};
}

// Cue a release as the ball leaves the foot and the result at the far end.
export function guidedCue(move, atEnd) {
  if (atEnd) {
    if (move.type === 'kick' && move.z < -29) return 'goal';
    if (move.receiver === 'goro') return 'save';
    return null;
  }
  if (move.actor === 'goro' || move.actor === 'post') return 'save';
  if (move.type === 'receive' || move.type === 'settle') return 'pass';
  if (move.type === 'kick') return move.receiver && move.receiver !== 'goro' ? 'pass' : 'kick';
  return null;
}
