// Add non-pitched air, mandible strikes and shell resonance to the vocal
// folds. This runs once per clip during loading, never per combat frame.
// Body resonance, click density, hiss, size, throat contribution.
const shapes={
  small:[1100,21,.54,.22,.48], hatch:[1670,32,.66,.13,.39],
  medium:[433,12,.4,.51,.5], large:[138,6,.28,.86,.43],
  ram:[86,4,.18,.97,.31], carrier:[375,17,.45,.73,.44],
  spitter:[760,25,.84,.32,.36], siege:[310,14,.71,.62,.38],
  worm:[205,31,.56,.75,.42], boss:[66,3,.22,1,.26],
  reaver:[240,9,.36,.74,.65]
};
const tau=Math.PI*2;
export function carapace(dry,rate,name){
  const [species,event]=name.split('-');
  const [hz,clicks,hiss,mass,voice]=shapes[species]||shapes.reaver;
  const dying=event==='death'||name==='collapse';
  const pain=event==='hurt'||name==='wound'||name==='rupture';
  const wet=['carrier','spitter','siege'].includes(species);
  let seed=dry.length,low=0,mid=0,high=0,wind=0,phase=0,ring=0;
  // Track the throat level so a quiet species still sounds like an animal.
  let breath=0,peak=0;
  for(const v of dry)peak=Math.max(peak,Math.abs(v));
  let snap=0,next=.012,resonance=hz;
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/2147483648-1);
  const pole=f=>1-Math.exp(-tau*f/rate);
  const follow=pole(24),a=pole(155-76*mass),b=pole(310+hz*.57),c=pole(3270);
  for(let i=0;i<dry.length;i++){
    const t=i/rate,u=i/dry.length,w=random();
    low+=a*(w-low);mid+=b*(w-mid);high+=c*(w-high);
    wind+=.0016*(random()-wind);
    if(t>=next){
      snap=.86+.14*random();resonance=hz*(1.9+.41*random());
      next=t+(.9+.46*random())*(dying?.56+u*1.9:1)/clicks;
    }
    snap*=1-(wet?85:145)/rate;
    ring+=tau*resonance*(wet?.5+snap:1)/rate;
    const plate=snap*((high-mid)*.61+.33*Math.sin(ring));
    const rattle=(high-mid)*hiss+mid*(.7+wind*5)+low*mass*6.9;
    const arc=dying?1.36-u*.92:pain?1.62-.56*u:1+.23*Math.sin(9*u);
    phase+=tau*(hz*.71+25)*arc*(1+2.8*wind)/rate;
    const gut=mass*(.32*Math.sin(phase+.7*Math.sin(phase*.45))+low*2);
    const envelope=Math.min(1,t/(pain?.004:.034))*(1-u**1.8);
    const gasp=dying?Math.pow(.5+.5*Math.cos(13*u),2):.66+.21*Math.cos(17*u)+wind;
    const fall=dying?Math.exp(-Math.abs(u-.69)*27)*mass:0;
    const body=(rattle*.92+gut)*gasp+plate*(pain?1.25:.89);
    breath+=follow*(Math.abs(dry[i])-breath);
    const texture=(.09*peak*envelope+2.2*breath)*(1-voice);
    dry[i]+=texture*Math.tanh(body*1.38)+.19*peak*fall*(.47*Math.sin(phase*.72)+low*3);
  }
}
