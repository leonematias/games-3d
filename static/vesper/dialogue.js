import { lines } from './lines.js';

export function createDialogue(caption, sounds, music) {
  let current;
  const greeted = new WeakMap();

  function display(visible) {
    caption.hidden = !visible || !current?.ambient;
    if (current) current.speaking = visible;
    music.duck(visible && !sounds.muted ? 0.5 : 1, visible ? 0.17 : 0.45);
  }

  function stop() {
    if (!current) return;
    const { audio, timer } = current;
    current = null;
    clearTimeout(timer);
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
    audio.remove();
    display(false);
  }

  function play(id, ambient = false) {
    stop();
    const { speaker, text } = lines[id];
    const audio = new Audio(new URL('./audio/' + id + '.mp3', import.meta.url));
    audio.muted = sounds.muted;
    audio.volume = 0.65;
    audio.hidden = true;
    document.body.append(audio);
    const cue = (current = { audio, id, speaker, ambient, speaking: false });
    caption.querySelector('strong').textContent = speaker;
    caption.querySelector('span').textContent = text;
    const fallback = () => {
      if (current !== cue || cue.failed) return;
      cue.failed = true;
      clearTimeout(cue.timer);
      audio.pause();
      display(false);
      caption.hidden = !cue.ambient;
      cue.timer = setTimeout(stop, Math.max(3000, text.length * 70));
    };
    audio.onplaying = () => {
      if (current !== cue || cue.failed) return;
      clearTimeout(cue.timer);
      display(true);
    };
    audio.onwaiting = audio.onpause = () => {
      if (current !== cue || cue.failed) return;
      display(false);
      clearTimeout(cue.timer);
      cue.timer = setTimeout(fallback, 5000);
    };
    audio.onended = () => {
      if (current === cue) stop();
    };
    audio.onerror = fallback;
    cue.timer = setTimeout(fallback, 5000);
    audio.play().catch(fallback);
  }

  function greet(vendor, now) {
    const previous = greeted.get(vendor);
    if (previous?.near) return;
    if (previous && now - previous.time < 16) {
      previous.near = true;
      return;
    }
    greeted.set(vendor, { near: true, time: now });
    play(vendor.name.toLowerCase(), true);
  }

  return {
    stop,
    greet,
    get speaker() {
      return current?.speaking ? current.speaker : null;
    },
    mute() {
      if (!current) return;
      current.audio.muted = sounds.muted;
      if (current.speaking) display(true);
    },
    approach(player, people, now) {
      for (const vendor of people) {
        if (vendor.shop == null) continue;
        const distance = Math.hypot(vendor.x - player.x, vendor.z - player.z);
        if (distance < 2.35) greet(vendor, now);
        if (distance > 4.2) {
          const previous = greeted.get(vendor);
          if (previous) previous.near = false;
          if (current?.ambient && current.speaker === vendor.name) stop();
        }
      }
    },
    // The panel keeps a readable transcript after the timed greeting ends.
    panel(id, start = true) {
      const { speaker, text } = lines[id];
      const quote = document.getElementById('quote');
      const replay = document.createElement('button');
      replay.textContent = '↻';
      replay.title = 'Replay ' + speaker;
      replay.setAttribute('aria-label', replay.title);
      replay.onclick = () => play(id);
      quote.append('“' + text + '” ', replay);
      if (start) play(id);
      else if (current?.id === id) {
        current.ambient = false;
        caption.hidden = true;
      } else stop();
    },
  };
}
