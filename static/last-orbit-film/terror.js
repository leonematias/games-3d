// Short orchestral hits synced to picture between the downbeats of the score.
// Film second, pitch of bowed metal, stereo movement, weight of impact.
export const strikes = [
  [252, 588, -.52, .96], [298, 294, .47, .68],
  [413.8, 784, .54, .82], [443, 622, -.33, .93],
  [513, 831, -.46, .52], [526.87, 392, .2, 1],
  [580, 587, .6, .89], [638.4, 440, -.46, .78],
  [793, 622, -.63, 1], [839, 311, .62, 1],
];
export const inhale = 1.4;
const duration = 4.6;
const rate = 24000;

// Render ahead so a dropped frame or a seek can't restart the attack.
export function renderStrike(audio,[at,pitch,pan,weight]) {
  const clip = audio.createBuffer(2,Math.round(duration*rate),rate);
  const left = clip.getChannelData(0), right = clip.getChannelData(1);
  const tau = 2*Math.PI;
  let seed = Math.round(at*100), bow = 0, scrape = 0, rumble = 0;
  for (let i=0; i<left.length; i++) {
    const t = i/rate-inhale, age = Math.max(0,t);
    seed = (Math.imul(seed,1664525)+1013904223)>>>0;
    const noise = seed/2147483648-1;
    rumble += .03*(noise-rumble);
    scrape += .48*(noise-scrape);
    // A bowed pair rises into empty space, then tears apart on impact.
    const bend = t<0 ? 1+.37*t : .49+.51*Math.exp(-age*3.6);
    bow += tau*pitch/rate*(bend+.008*Math.sin(67*t)+.02*rumble);
    const rush = t<-.085 ? ((t+inhale)/inhale)**3*Math.min(1,(-t-.085)*30) : 0;
    const attack = Math.min(1,age*300);
    const tail = attack*Math.exp(-age*1.7);
    const grain = Math.sin(bow)+.7*Math.sin(bow*1.056)+.34*Math.sin(bow*2.719);
    const breath = (.045*grain+.12*(scrape-rumble))*(rush+tail);
    const snap = attack*(.18*noise+.12*Math.sin(bow*3.13))*Math.exp(-age*15);
    const thud = .21*Math.sin(tau*(44*age+6*(1-Math.exp(-age*19))))*tail;
    const centre = thud+.27*rumble*tail;
    const motion = pan*Math.tanh(-t*2.5);
    const gain = weight*Math.min(1,(duration-i/rate)*6);
    left[i]  = (centre+(snap+breath)*(1-motion))*gain;
    right[i] = (centre+(snap+breath)*(1+motion))*gain;
  }
  return clip;
}

export function createStrikes(audio,output) {
  let active;
  function stop() {
    active?.stop();
    active = undefined;
  }
  function sync(time,origin) {
    const hit = strikes.find(([at])=>time>=at-inhale-.5 && time<at-inhale+duration);
    if (!hit || active) return;
    const source = audio.createBufferSource();
    source.buffer = renderStrike(audio,hit);
    source.connect(output);
    source.onended = ()=>{
      source.disconnect();
      if (source===active) active = undefined;
    };
    const when = origin+hit[0]-inhale;
    const now = audio.currentTime;
    source.start(Math.max(when,now),Math.max(0,now-when));
    active = source;
  }
  return {sync,stop};
}
