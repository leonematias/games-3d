// Vesper's close steel, leather and spell effects. All voices feed the same
// short stereo room. Supply an OfflineAudioContext to audition the real mix.
export function createSounds({ context = null, random = Math.random } = {}) {
  let volume = 1;
  let ctx = context,
    output,
    dry,
    room,
    noise,
    muted = false;
  const recent = new Map();
  function init() {
    output = ctx.createGain();
    output.gain.value = muted ? 0 : volume;
    output.connect(ctx.destination);
    // Soft saturation preserves headroom for music and voices in crowded fights.
    dry = ctx.createWaveShaper();
    dry.curve = Float32Array.from({ length: 4097 }, (_, i) => 0.68 * Math.tanh((i / 2048 - 1) / 0.68));
    dry.connect(output);
    function buffer(channels, seconds, fill) {
      const buf = ctx.createBuffer(channels, Math.ceil(ctx.sampleRate * seconds), ctx.sampleRate);
      for (let c = 0; c < channels; c++) {
        const a = buf.getChannelData(c);
        let prev = 0;
        for (let i = 0; i < a.length; i++) prev = a[i] = fill(i / ctx.sampleRate, random() * 2 - 1, prev);
      }
      return buf;
    }
    noise = buffer(1, 2, (_, n) => n);
    room = ctx.createConvolver();
    room.buffer = buffer(2, 1.95, (t, n, p) => (t < 0.023 ? 0 : 0.6 * p + n * Math.exp(-3.55 * t)));
    room.connect(dry);
  }
  if (ctx) init();
  function play(event, variant = 0, source, listener, weight = 1) {
    if (!output || muted) return;
    const t = ctx.currentTime;
    // One attack can hit a whole pack. Merge identical near-simultaneous cues.
    const key = event + variant;
    if (t - (recent.get(key) ?? -1) < 0.042) return;
    recent.set(key, t);
    const dx = source && listener ? source.x - listener.x : 0;
    const d = source && listener ? Math.hypot(dx, source.z - listener.z) : 0;
    const pan = ctx.createStereoPanner(),
      wet = ctx.createGain();
    pan.pan.value = (0.74 * dx) / (2 + d);
    const trim = { swing: 1.5, spell: 1.5, cast: 1.36, aura: 1.48, dash: 1.65, warn: 1.58, down: 1.8 };
    const level = ((trim[event] ?? 1) * weight * (0.94 + 0.12 * random())) / (1 + 0.12 * d);
    const pitch = 0.94 + 0.12 * random();
    pan.connect(dry);
    pan.connect(wet).connect(room);
    wet.gain.value = 0.21;
    let pending = 0;
    function shape(node, signal, at, duration, amp, attack) {
      const g = ctx.createGain(),
        start = t + at;
      g.gain.setValueAtTime(0, start);
      g.gain.linearRampToValueAtTime(amp * level, start + attack);
      g.gain.exponentialRampToValueAtTime(0.00005, start + duration);
      g.gain.linearRampToValueAtTime(0, start + duration + 0.01);
      signal.connect(g).connect(pan);
      pending++;
      node.onended = () => {
        node.disconnect();
        signal.disconnect();
        g.disconnect();
        if (!--pending) {
          pan.disconnect();
          wet.disconnect();
        }
      };
      if (node.buffer) node.start(start, random() * 0.7);
      else node.start(start);
      node.stop(start + duration + 0.012);
    }
    function sweep(param, hz, end, at, duration) {
      param.setValueAtTime(hz, t + at);
      param.exponentialRampToValueAtTime(end, t + at + duration);
    }
    function air(hz, end, duration, amp, attack = 0.006, at = 0, q = 0.9) {
      const src = ctx.createBufferSource(),
        f = ctx.createBiquadFilter();
      src.buffer = noise;
      src.loop = true;
      f.type = 'bandpass';
      f.Q.value = q;
      sweep(f.frequency, hz * pitch, end * pitch, at, duration);
      src.connect(f);
      shape(src, f, at, duration, amp, attack);
    }
    function partial(hz, end, duration, amp, at = 0, attack = 0.003) {
      const src = ctx.createOscillator();
      sweep(src.frequency, hz, end, at, duration);
      shape(src, src, at, duration, amp, attack);
    }
    function thump(hz, amp, duration = 0.38, at = 0) {
      partial(hz * pitch, hz * 0.35, duration, amp, at);
      partial(hz * 1.53 * pitch, hz * 0.71, duration * 0.53, amp * 0.42, at);
      air(540, 125, duration, amp * 1.7, 0.004, at);
    }
    function ring(hz, amp, tail = 0.72, at = 0) {
      [1, 1.48, 2.34, 3.73, 5.12].forEach((k, i) => {
        const f = hz * k;
        partial(f * 1.003, f, tail / (1 + i * 0.32), amp / (1 + i * 0.6), at);
      });
    }
    function fragments(hz, count, span, amp) {
      for (let i = 0; i < count; i++) {
        const at = 0.02 + random() * span;
        air(hz * (0.75 + random()), hz * 0.4, 0.11, amp * (1 - at / (span + 0.1)), 0.002, at, 1.6);
      }
    }
    function element(k) {
      wet.gain.value = 0.58;
      if (k === 0 || k === 3) {
        const big = k === 3;
        thump(big ? 88 : 135, big ? 0.29 : 0.19, big ? 1.1 : 0.64);
        air(1150, 88, big ? 1.35 : 0.78, 0.48, 0.025);
        fragments(2900, 9, big ? 0.69 : 0.4, 0.16);
      } else if (k === 1) {
        air(4900, 620, 0.42, 0.23);
        ring(1175, 0.074, 1.5);
        fragments(4300, 8, 0.4, 0.15);
        ring(1760, 0.04, 0.87, 0.13);
      } else if (k === 5) {
        thump(123, 0.16, 0.62);
        ring(370, 0.065, 1.05);
        ring(554, 0.055, 0.83, 0.085);
      } else if (k === 6) {
        air(4600, 780, 0.4, 0.32);
        fragments(3200, 5, 0.27, 0.15);
        ring(932, 0.055, 0.6);
      } else if (k === 2) {
        for (const at of [0, 0.048, 0.15]) air(3300, 260, 0.27, 0.26, 0.002, at);
        thump(98, 0.21, 0.96, 0.03);
      } else {
        thump(147, 0.13, 0.72);
        ring(440, 0.095, 1.7);
        ring(659, 0.046, 1.26, 0.09);
        air(340, 2350, 1, 0.2, 0.18);
      }
    }
    const k = variant;
    switch (event) {
      case 'swing': {
        const peak = [0.12, 0.16, 0.085][k];
        pan.pan.setValueAtTime(k === 2 ? -0.1 : -0.38, t);
        pan.pan.linearRampToValueAtTime(0.33, t + peak * 1.85);
        air([570, 330, 920][k], [3700, 1600, 4400][k], peak * 2.7, 0.29, peak);
        air(510, 125, 0.31, 0.19, 0.08);
        break;
      }
      case 'hit':
        thump([178, 112, 213][k], k === 1 ? 0.22 : 0.155, k === 1 ? 0.52 : 0.31);
        air([3800, 1860, 2480][k], 520, 0.19, 0.21, 0.002);
        if (['slash', 'arrow', 'boss'].includes(source?.kind))
          ring((k === 1 ? 660 : 930) * pitch, 0.058, 0.57);
        else fragments(1350, 4, 0.12, 0.18);
        break;
      case 'parry':
        thump(196, 0.14, 0.39);
        air(4600, 870, 0.17, 0.2);
        ring(k ? 784 : 493, 0.11, k ? 0.84 : 0.31);
        if (k) ring(1175, 0.064, 0.67, 0.045);
        break;
      case 'finish':
        thump([156, 95, 220][k], 0.26, 0.3);
        air(1650, 250, 0.42, 0.15, 0.025);
        ring([622, 330, 932][k], 0.038, 0.58);
        break;
      case 'hurt':
        thump(128, 0.19, 0.52);
        air(2550, 320, 0.23, 0.2);
        ring(516 * pitch, 0.052, 0.5);
        fragments(3270, 5, 0.16, 0.14);
        break;
      case 'fall':
      case 'down':
        thump(k ? 84 : 124, k ? 0.28 : 0.15, k ? 1.1 : 0.53, 0.17);
        air(630, 141, k ? 1.3 : 0.7, 0.33, 0.12);
        fragments(1270, 6, 0.37, 0.14);
        if (k) ring(147, 0.073, 2, 0.19);
        break;
      case 'dash':
        air(380, 1200, 0.39, 0.28, 0.067);
        air(730, 195, 0.26, 0.23, 0.012, 0.22);
        break;
      case 'cast':
        wet.gain.value = 0.4;
        air(
          [350, 1350, 700, 220, 600, 430, 1700][k],
          [1860, 3900, 4800, 1380, 2000, 1100, 4900][k],
          0.46,
          0.3,
          0.077,
        );
        if (k === 1 || k === 4) ring(k === 1 ? 880 : 293.66, 0.042, 0.86);
        break;
      case 'spell':
        element(k);
        break;
      case 'aura':
      case 'rank':
        wet.gain.value = 0.53;
        air(215, 1560, 1.18, 0.31, 0.19);
        ring([294, 220, 196, 440, 330, 247, 392][k], 0.072, 1.68, 0.08);
        partial(147, 147, 1.42, 0.11, 0, 0.15);
        break;
      case 'warn':
        if (k === 'bite' || k === 'leap' || k === 'boss') {
          // Rough throat resonance under the breath, lower for large creatures.
          for (const ratio of [1, 1.08, 2.04, 3.13, 5.19]) {
            const f = (k === 'boss' ? 74 : 127) * pitch * ratio;
            partial(f, f * 0.54, 0.58, 0.059 / Math.sqrt(ratio), 0, 0.095);
          }
          air(540, 220, 0.54, 0.3, 0.11);
        } else if (k === 'arrow' || k === 'web') {
          air(430, 1670, 0.56, 0.24, 0.19, 0, 3);
          partial(275, 182, 0.2, 0.071, 0.27);
        } else if (k === 'slash' || k === 'slam') {
          air(980, 2440, 0.36, 0.16, 0.11);
          ring((k === 'slam' ? 328 : 805) * pitch, 0.034, 0.49);
        } else {
          air(420, 2850, 0.71, 0.27, 0.19);
          ring(k === 'frost' ? 988 : 311, 0.043, 0.89, 0.06);
        }
        break;
      case 'enemy':
        if (['fire', 'frost', 'spark'].includes(k)) element(['fire', 'frost', 'spark'].indexOf(k));
        else if (k === 'breaker') {
          air(370, 2180, 0.45, 0.48, 0.1, 0, 0.72);
          air(3100, 620, 0.77, 0.32, 0.03, 0.12, 0.54);
          thump(92, 0.14, 0.42, 0.13);
        } else if (k === 'boss' || k === 'slam') {
          thump(96, 0.24, 0.72);
          fragments(860, 8, 0.36, 0.32);
        } else if (k === 'hex') {
          partial(196, 98, 0.7, 0.12);
          air(1730, 140, 0.63, 0.28, 0.04, 0, 2);
        } else if (k === 'web') {
          air(5700, 710, 0.44, 0.22, 0.01, 0, 3);
          fragments(1430, 4, 0.1, 0.21);
        } else if (k === 'bite' || k === 'leap') {
          air(1240, 260, 0.22, 0.32, 0.024);
          thump(k === 'bite' ? 325 : 144, 0.095, 0.25, 0.04);
        } else if (k === 'arrow') {
          air(3100, 410, 0.18, 0.16);
          thump(246, 0.09, 0.22);
        } else air(1260, 330, 0.28, 0.25, 0.036);
        break;
      case 'beacon': {
        const bell = [293.66, 349.23, 440][k];
        ring(bell, 0.13, 1.55);
        ring(bell * 2, 0.07, 1.1, 0.045);
        air(780, 180, 0.52, 0.24, 0.04);
        break;
      }
      case 'drink':
        ring(1180, 0.036, 0.43);
        for (const at of [0.08, 0.21]) partial(340, 610, 0.14, 0.053, at, 0.016);
        break;
      case 'coin':
        ring(1320 * pitch, 0.03, 0.46);
        ring(990 * pitch, 0.021, 0.41, 0.064);
        break;
      case 'equip':
        ring(825 * pitch, 0.042, 0.53);
        air(1840, 610, 0.22, 0.1);
        break;
    }
  }
  return {
    play,
    unlock() {
      if (!ctx) {
        ctx = new AudioContext();
        init();
      }
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    },
    get volume() {
      return volume;
    },
    setVolume(value) {
      volume = Math.max(0, Math.min(1, value));
      if (output && !muted) output.gain.setTargetAtTime(volume, ctx.currentTime, 0.018);
    },
    toggleMute() {
      muted = !muted;
      if (output) output.gain.setTargetAtTime(muted ? 0 : volume, ctx.currentTime, 0.018);
      return muted;
    },
    get muted() {
      return muted;
    },
    pickup: () => play('coin'),
    stinger: () => play('rank'),
    clang: () => play('equip'),
  };
}
