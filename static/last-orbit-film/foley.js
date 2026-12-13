// Render a small set of deterministic, seekable effects. Times are local to
// the scene, so pausing or jumping into a footfall preserves its decay.
const events = {
  passage: [20, [
    ...Array.from({length:13},(_,i)=>[.41+i*.81,'step']),
    [1,'air'],[4.4,'air'],[6.88,'scrape'],[8.2,'scrape'],[9.8,'air'],
    [11.1,'lock'],[13.52,'glass'],[14.72,'air'],[16.3,'glass'],[18.1,'air'],
  ]],
  lure: [40,[[4.78,'step'],[5.62,'step'],[8.31,'step'],[13.3,'air'],[19.1,'scrape'],
    [24.3,'glass'],[30.9,'scrape'],[33,'lock'],[33.07,'glass'],[34.1,'air'],
    ...Array.from({length:10},(_,i)=>[35+i*.41,'step'])]],
  crossing: [60,[[2.7,'lock'],[5.7,'air'],[11.2,'air'],[21.8,'air'],[37.2,'air'],
    [44.9,'step'],[45.17,'step'],[46.03,'lock'],[51.14,'step'],[54.16,'burn']]],
};

export function sceneSound(context,set) {
  if (!Object.hasOwn(events,set)) return null;
  const [duration,list] = events[set];
  const rate=24000;
  const track=context.createBuffer(2,rate*duration,rate);
  const left=track.getChannelData(0),right=track.getChannelData(1);
  let seed=2741;
  for(const [at,type] of list) {
    const start=Math.round(at*rate);
    const length={step:.52,air:2.23,scrape:1.7,lock:1.23,glass:1.54,burn:5.75}[type];
    const pan=type==='scrape'?.58*Math.sin(at):.13*Math.sin(at*4);
    let lp=0,bass=0;
    for(let i=0;i<length*rate && start+i<left.length;i++) {
      seed=Math.imul(1664525,seed)+1013904223|0;
      const t=i/rate,x=t*2*Math.PI,n=seed/2147483648;
      lp+=.34*(n-lp);bass+=.042*(lp-bass);
      let y;
      if(type==='step'||type==='lock') {
        const hit=type==='lock';
        y=(.19*Math.sin(x*(hit?49:81))+.052*Math.sin(193*x)+.29*lp)*Math.exp(-t*(hit?4:11));
        y+=.03*Math.sin(488*x)*Math.exp(-t*(hit?3:14));
      } else if(type==='air') {
        y=.15*(lp-bass)*Math.sin(Math.PI*t/length)**2*(.83+.15*Math.sin(2.7*x));
      } else if(type==='scrape') {
        y=(.18*bass+.043*Math.sin(x*(78+12*t)+Math.sin(13*x))+.037*lp)*Math.sin(Math.PI*t/length)**2;
      } else if(type==='glass') {
        y=.033*(Math.sin(2121*x)+.67*Math.sin(3557*x))*Math.exp(-4*t);
      } else {
        y=(.73*bass+.05*lp+.052*Math.sin(38*x))*Math.min(t*3,1)*(1-t/length);
      }
      y*=Math.min(1,t*500,(length-t)*20);
      left[start+i]+=y*(1-pan);right[start+i]+=y*(1+pan);
    }
  }
  return track;
}
