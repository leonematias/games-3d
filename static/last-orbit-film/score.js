import {createStrikes} from './terror.js';

// Each downbeat is measured from the start of the film. The previous
// recording's natural reverb continues briefly underneath the next cue.
export const cues = [
  [0, 'ringlight'],
  [48, 'warm-cups'],
  [133, 'behind-steel', 190],
  [210, 'free-drift'],
  [252, 'under-the-crane'],
  [352, 'bed-six'],
  [409, 'isolation-glass'],
  [494, 'borrowed-voice'],
  [534, 'wet-leaves'],
  [577, 'tap-back'],
  [676, 'leave-a-light'],
  [736, 'carrier-wave'],
  [793, 'twelve-seconds'],
  [878, 'through-the-rings'],
  [961, 'ore-lock'],
].map(([start, name, stop]) => ({start, stop, url: '/games-3d/sounds/music/last-orbit-film/' + name + '.mp3'}));

export function createScore(audio, load, buffers, runtime) {
  const mix = audio.createGain();
  mix.connect(audio.destination);
  const attacks = createStrikes(audio,mix);
  const scheduled = new Map();
  let lastLevel;

  function schedule(cue, origin) {
    if (!cue || scheduled.has(cue)) return;
    const slot = {};
    scheduled.set(cue, slot);
    load(cue.url).then(buffer => {
      if (scheduled.get(cue) !== slot || !buffer) return;
      const now = audio.currentTime;
      const downbeat = origin + cue.start;
      const offset = Math.max(0, now - downbeat);
      if (offset >= buffer.duration) return;
      const source = audio.createBufferSource();
      source.buffer = buffer;
      const gain = audio.createGain();
      source.connect(gain).connect(mix);
      const when = Math.max(now, downbeat);
      const end = Math.min(origin + (cue.stop ?? runtime), downbeat + buffer.duration);
      if (end <= when) return;
      gain.gain.setValueAtTime(0, when);
      const attack = Math.min(when + .035, (when + end)/2);
      const level = Math.min(1, (end - when)/1.5);
      gain.gain.linearRampToValueAtTime(level, attack);
      gain.gain.setValueAtTime(level, Math.max(attack, end - 1.5));
      gain.gain.linearRampToValueAtTime(0, end);
      source.onended = () => {
        source.disconnect();
        gain.disconnect();
        if (scheduled.get(cue) === slot) scheduled.delete(cue);
      };
      source.start(when, offset);
      source.stop(end);
      slot.source = source;
    });
  }

  function sync(time, origin, speaking, muted) {
    attacks.sync(time,origin);
    const index = cues.findLastIndex(cue => time >= cue.start);
    if (time < (cues[index].stop ?? runtime)) schedule(cues[index], origin);
    const next = cues[index + 1];
    if (next && next.start - time < 10) schedule(next, origin);
    // Release decoded past cues. Seeking can retrieve the MP3 from HTTP cache.
    for (const cue of cues) {
      if (!scheduled.has(cue)) buffers.delete(cue.url);
    }
    const level = muted ? 0 : speaking ? .23 : .53;
    if (level !== lastLevel) {
      mix.gain.setTargetAtTime(level, audio.currentTime, muted ? .01 : speaking ? .065 : .55);
      lastLevel = level;
    }
  }

  function stop() {
    for (const slot of scheduled.values()) slot.source?.stop();
    attacks.stop();
    scheduled.clear();
    lastLevel = undefined;
  }

  return {sync, stop, ready: load(cues[0].url)};
}
