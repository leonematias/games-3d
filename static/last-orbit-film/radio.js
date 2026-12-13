// Two sharp pipe strikes, a gap, then a lower note left ringing.
export const knocks = [625.1,631.3,769.1];
export const taps = [0,.26,.96];
export const reply = taps.slice(0,2);
export function pipeSignal(audio,pattern=taps) {
  const buffer = audio.createBuffer(1,Math.ceil(audio.sampleRate*2.2),audio.sampleRate);
  const samples = buffer.getChannelData(0);
  for (const start of pattern) {
    const [decay,pitch] = start === taps[2] ? [4.6,273] : [16,355];
    const offset = Math.round(start*audio.sampleRate);
    for (let i=offset;i<samples.length;i++) {
      const t = (i-offset)/audio.sampleRate;
      const phase = 2*Math.PI*t*pitch;
      const metal = .21*Math.sin(phase)+.11*Math.sin(2.69*phase)+.06*Math.sin(4.12*phase);
      const impact = .26*Math.sin(phase*.48)*Math.exp(-53*t);
      samples[i] += (metal*Math.exp(-decay*t)+impact)*Math.min(1,t*1200);
    }
  }
  return buffer;
}

// The imitation sounds as though it has travelled down a long metal pipe.
export function radioEcho(audio,output) {
  const band = audio.createBiquadFilter();
  band.type = 'bandpass';
  band.frequency.value = 1160;
  band.Q.value = .64;
  band.connect(output);
  const reflection = audio.createDelay();
  reflection.delayTime.value = .145;
  const feedback = audio.createGain();
  feedback.gain.value = .38;
  band.connect(reflection).connect(feedback).connect(output);
  return band;
}
