import { lines } from './lines.js';

// Use the dry recording for mouth timing, including consonant and breath gaps.
// Sample twenty-five milliseconds at a time, only while a face is in view.
function opening(buffer, time) {
  if (time < 0) return 0;
  const samples = buffer.getChannelData(0);
  const start = Math.floor(time * buffer.sampleRate);
  const count = Math.round(buffer.sampleRate * 0.025);
  let energy = 0;
  for (let i = start; i < Math.min(samples.length, start + count); i++) energy += samples[i] ** 2;
  return Math.min(0.62, Math.max(0, Math.sqrt(energy / count) - 0.012) * 2.4);
}

export function voices(ctx, master, music) {
  const cache = new Map();
  let current;
  function load(id) {
    if (!cache.has(id)) {
      const url = new URL('./audio/' + id + '.mp3?v=' + lines[id].revision, import.meta.url);
      const data = fetch(url)
        .then((response) => {
          if (!response.ok) throw Error('Missing recording ' + id);
          return response.arrayBuffer();
        })
        .then((bytes) => ctx.decodeAudioData(bytes))
        .catch((error) => {
          cache.delete(id);
          console.warn('Dialogue unavailable', id, error);
          return null;
        });
      // Keep only a few decoded recordings on mobile. The browser caches the MP3s.
      if (cache.size >= 5) cache.delete(cache.keys().next().value);
      cache.set(id, data);
    }
    return cache.get(id);
  }
  function stop() {
    const old = current;
    current = null;
    if (!old?.source) return;
    old.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.008);
    old.source.stop(ctx.currentTime + 0.04);
    music.duck(1, 0.36);
  }
  async function play(id) {
    stop();
    const take = { id };
    current = take;
    if (!lines[id].revision) return stop();
    const buffer = await load(id);
    if (current !== take) return;
    if (!buffer) return stop();
    const radio = lines[id].channel === 'radio';
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const gain = ctx.createGain();
    gain.gain.value = radio ? 1.15 : 1;
    if (radio) {
      const high = ctx.createBiquadFilter(),
        low = ctx.createBiquadFilter();
      high.type = 'highpass';
      high.frequency.value = 195;
      low.type = 'lowpass';
      low.frequency.value = 5100;
      source.connect(high).connect(low).connect(gain);
    } else source.connect(gain);
    gain.connect(master);
    music.duck(0.34, 0.12);
    const start = ctx.currentTime + (radio ? 0.18 : 0.06);
    Object.assign(take, { source, gain, start });
    source.onended = () => {
      gain.disconnect();
      if (current !== take) return;
      current = null;
      music.duck(1, 0.42);
    };
    source.start(start);
  }
  return {
    stop,
    play,
    get id() {
      return current?.source ? current.id : null;
    },
    jaw() {
      return current?.source ? opening(current.source.buffer, ctx.currentTime - current.start) : 0;
    },
  };
}
