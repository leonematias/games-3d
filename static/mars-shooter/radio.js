// Saved Last Bastion transmissions. Each ID is also the MP3 filename.
export const calls = {
  inbound: ['Ares Seven', 'Ares Seven inbound. Take the north ramp to the firing deck.'],
  wave1: ['Ares Seven', 'Movement at the north wall.'],
  wave2: ['Ares Seven', 'East and west walls. Incoming on both sides.'],
  wave3: ['Ares Seven', 'Contacts north, east, and south. Watch the ramps.'],
  wave4: ['Ares Seven', 'South, west, and north walls. Another wave is coming.'],
  wave5: ['Ares Seven', 'All walls under attack. Behemoth approaching the north wall. Keep the vault covered.'],
  resupply: ['Ares Seven', 'Lockers open at the north and south ramps. Fifteen seconds until the next wave.'],
  plasma: ['Ares Seven', 'Plasma inbound! Shoot the green orbs or their spitters. Protect our hull.'],
  boarding: ['Ares Seven', 'Ramp down. Board from the south side of the pad!'],
  vault: ['Ares Seven', 'Vault perimeter breached. Intercept the marked bug!'],
  north: ['North gunner', 'North wall dry. Cover me!'],
  east: ['East gunner', 'East wall dry. Cover me!'],
  south: ['South gunner', 'South wall dry. Cover me!'],
  west: ['West gunner', 'West wall dry. Cover me!'],
};

export function createBastionRadio({caption, speaker, clock, onSpeaking}) {
  const audio = new Audio();
  audio.volume = .92;
  const pending = [];
  let current = null;
  let paused = false;

  function play(transmission) {
    current = transmission;
    const [name, text] = calls[current.id];
    speaker.textContent = 'COMMS / ' + name.toUpperCase();
    caption.textContent = text;
    audio.src = new URL('./audio/' + current.id + '.mp3', import.meta.url).href;
    // Captions still advance if a clip is unavailable or playback is blocked.
    current.deadline = clock() + Math.max(4, text.split(/\s+/).length / 2 + 2);
    onSpeaking(!audio.muted);
    audio.play().catch(() => {
      if (current === transmission && !paused) onSpeaking(false);
    });
  }

  function advance() {
    current = null;
    audio.pause();
    while (pending.length) {
      const next = pending.shift();
      if (clock() <= next.expires) { play(next); return; }
    }
    onSpeaking(false);
  }

  function say(id, priority = 1) {
    if (current?.id === id || pending.some(call => call.id === id)) return;
    const next = {id, priority, expires: clock() + (priority === 0 ? 7 : 9)};
    if (!current || priority > current.priority) {
      // Drop superseded chatter when an urgent order takes the channel.
      for (let i = pending.length - 1; i >= 0; i--) {
        if (pending[i].priority < priority) pending.splice(i, 1);
      }
      play(next);
    } else if (pending.length < 3) {
      pending.push(next);
      pending.sort((a, b) => b.priority - a.priority);
    }
  }

  audio.onended = () => { if (current && audio.ended && !paused) advance(); };
  return {
    say,
    update() {
      if (!paused && current && clock() > current.deadline &&
          (audio.paused || audio.readyState < HTMLMediaElement.HAVE_FUTURE_DATA)) advance();
    },
    pause(value) {
      if (value === paused) return;
      paused = value;
      if (paused) audio.pause();
      else if (current) {
        const resumed = current;
        audio.play().then(() => {
          if (current === resumed && !paused) onSpeaking(!audio.muted);
        }).catch(() => {
          if (current === resumed && !paused) onSpeaking(false);
        });
      }
    },
    mute(value) {
      audio.muted = value;
      if (current && !paused) onSpeaking(!value);
    },
    stop() {
      pending.length = 0;
      current = null;
      audio.pause();
      onSpeaking(false);
    },
  };
}
