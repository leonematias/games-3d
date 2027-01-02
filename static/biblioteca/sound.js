import { voices } from './voices.js';
import { createMusic } from '../music/music-player.js';
import { createSounds } from '../rift-hunt/sounds.js';

const exploration = 'biblioteca/marginalia';
const launch = 'biblioteca/ascension';
const level = 0.47;
const musicError = (err) => console.warn('music:', err);

export function sound() {
  let ctx,
    master,
    music,
    dialogue,
    fx,
    noise,
    muted = false;

  // Request media playback in the start gesture, before iOS classifies the
  // shared Web Audio context as ambient sound subject to the ringer switch.
  function session() {
    try {
      const audio = navigator.audioSession;
      const type = muted || document.hidden ? 'auto' : 'playback';
      if (audio && audio.type !== type) audio.type = type;
    } catch {
      // An unavailable or restricted Audio Session API needn't block Web Audio.
    }
  }
  function resume() {
    if (document.hidden) return;
    session();
    ctx.resume().catch(musicError);
  }
  function recover() {
    // Safari can wait for a new gesture after an interruption.
    if (ctx.state !== 'running') resume();
  }
  function start() {
    if (!ctx) {
      session();
      ctx = new AudioContext();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : level;
      master.connect(ctx.createDynamicsCompressor()).connect(ctx.destination);
      music = createMusic({ context: ctx, destination: master, volume: 0.57 });
      dialogue = voices(ctx, master, music);
      // Decode the one-shot while walking, well before the first camera cut.
      music
        .play(exploration, { fade: 1.4 })
        .then(() => music.preload([launch]))
        .catch(musicError);
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden) return resume();
        session();
        ctx.suspend().catch(musicError);
      });
      window.addEventListener('pageshow', resume);
      document.addEventListener('pointerup', recover, true);
      document.addEventListener('keydown', recover, true);
      fx = createSounds({ context: ctx, destination: master });
      noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
      const v = noise.getChannelData(0);
      for (let i = 0; i < v.length; i++) v[i] = Math.random() * 2 - 1;
    }
    resume();
  }
  function layer(delay, seconds, hz, end, level, broad = false, attack = 0.04) {
    const t = ctx.currentTime + delay,
      out = ctx.createGain(),
      filter = ctx.createBiquadFilter();
    const node = broad ? ctx.createBufferSource() : ctx.createOscillator();
    if (broad) {
      node.buffer = noise;
      node.loop = true;
      filter.type = 'lowpass';
      filter.Q.value = 1.5;
    } else {
      node.type = 'triangle';
      filter.frequency.value = 1300;
    }
    const pitch = broad ? filter.frequency : node.frequency;
    pitch.setValueAtTime(hz, t);
    pitch.exponentialRampToValueAtTime(end, t + seconds);
    out.gain.setValueAtTime(0, t);
    out.gain.linearRampToValueAtTime(level, t + attack);
    out.gain.linearRampToValueAtTime(level * 0.68, t + seconds * 0.71);
    out.gain.linearRampToValueAtTime(0, t + seconds);
    node.connect(filter).connect(out).connect(master);
    node.start(t);
    node.stop(t + seconds);
  }
  return {
    start,
    speak(id) {
      if (!muted) dialogue?.play(id);
    },
    stopVoice() {
      dialogue?.stop();
    },
    jaw() {
      return dialogue?.jaw() ?? 0;
    },
    get score() {
      return { voice: dialogue?.id, playing: music?.current, position: music?.position() ?? 0, muted };
    },
    mute() {
      muted = !muted;
      // Keep the music and the scheduled impacts on the film clock when muted.
      if (ctx) {
        if (muted) {
          dialogue.stop();
          session();
        } else resume();
        master.gain.setTargetAtTime(muted ? 0 : level, ctx.currentTime, 0.012);
      }
      return muted;
    },
    bird() {
      fx?.bird();
    },
    step() {
      fx?.step();
    },
    click() {
      layer(0, 0.19, 1900, 240, 0.46, true);
      layer(0.04, 0.44, 1070, 1030, 0.067);
    },
    elevator() {
      layer(0, 4.8, 49, 95, 0.14, false, 0.65);
      layer(0, 5, 220, 490, 0.32, true, 0.27);
      layer(4.5, 0.88, 734, 734, 0.106);
    },
    open() {
      layer(0, 1.75, 190, 350, 0.75, true);
      layer(1.44, 0.31, 134, 42, 0.3);
    },
    wind() {
      layer(0, 7, 330, 1700, 0.41, true, 1.3);
      layer(1, 19, 660, 230, 0.23, true, 2);
    },
    explore() {
      music.setVolume(0.57, 1.2);
      if (music.current !== exploration) music.play(exploration, { fade: 2 }).catch(musicError);
    },
    relay(index) {
      layer(0, 0.4, 113, 36, 0.29);
      layer(0.19, 2.43, 76, 162 + index * 41, 0.13, false, 0.31);
    },
    charge() {
      layer(0, 7, 42, 210, 0.21, false, 2);
    },
    voyage() {
      music.setVolume(0.78, 2);
      music.play('biblioteca/viaje', { fade: 2 }).catch(musicError);
    },
    departure() {
      music.setVolume(0.87, 1);
      music.play(launch, { fade: 2, offset: 10, loop: false }).catch(musicError);
      layer(10, 5, 85, 1100, 0.2, true, 2);
      layer(13.4, 3.3, 145, 29, 0.34);
    },
    thunder() {
      layer(0.32, 2.45, 240, 54, 0.28, true);
      layer(0.37, 1.88, 85, 31, 0.14);
    },
    awaken() {
      music.play(launch, { fade: 1, loop: false }).catch(musicError);
      for (const delay of [0.4, 0.85, 1.3]) {
        layer(delay, 1.2, 1300, 120, 0.36, true);
        layer(delay, 0.74, 108, 34, 0.19);
      }
      layer(2, 22, 55, 450, 0.47, true, 3.2);
      layer(3, 28, 63, 36, 0.15, false, 6);
    },
    reprise() {
      // Bring back the existing launch cue as the ship breaks through.
      music.play(launch, { fade: 2, loop: false }).catch(musicError);
    },
    fire() {
      resume();
      // Replay can start while the reverb from the last chord is still audible.
      if (music.current === launch) music.stop({ fade: 0.12 });
      music.setVolume(0.86, 1.5);
      music.play(launch, { fade: 0.85, loop: false }).catch(musicError);
      layer(0, 12, 51, 171, 0.11, false, 4);
      for (const d of [3.1, 3.6, 4.1, 4.6, 13, 13.6, 14.2]) {
        layer(d, 0.49, 1300, 95, 0.82, true);
        layer(d, 0.69, 114, 32, 0.32);
      }
      // The first split in the plaza, the woody tears at the engine reveal,
      // then scattered heavy impacts under the steadier roar of the jets.
      for (const d of [6.86, 8.08, 9.64, 11.37, 12.65, 14.73, 16.9, 18.22, 19.76, 21.12]) {
        const wood = d > 11 && d < 17;
        layer(d, 0.17, wood ? 3400 : 1920, 210, 0.46, true, 0.007);
        layer(d + 0.047, 0.38, 128, 38, 0.19, false, 0.014);
        layer(d + 0.08, 0.76, wood ? 840 : 488, 93, 0.66, true, 0.025);
        for (let i = 0; i < 4; i++)
          layer(
            d + 0.13 + i * 0.047 + i * i * 0.011,
            0.075,
            2120 - i * 311,
            337,
            0.21 - i * 0.032,
            true,
            0.003,
          );
      }
      layer(7.2, 6, 350, 1450, 0.22, true, 1.3);
      layer(14.92, 6.64, 110, 340, 0.63, true, 0.61);
      layer(4, 29.5, 170, 530, 0.65, true, 9);
      layer(6, 28.5, 52, 36, 0.19, false, 9);
      layer(10, 22.5, 630, 90, 0.39, true, 7);
      layer(15, 14, 98, 132, 0.083, false, 4);
      // Buffet in dense air, then leave only the score as the sky turns black.
      layer(28, 27, 220, 620, 0.54, true, 6);
      layer(30, 26, 54, 33, 0.123, false, 4);
      layer(41, 10, 570, 1810, 0.23, true, 6.6);
      layer(48.2, 9, 1360, 84, 0.33, true, 2.1);
    },
  };
}
