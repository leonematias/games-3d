import * as T from 'three';
import {roomCenter} from './lantern-key.js';

// Very shallow fittings on the outside wall leave the patrol aisles and doorways clear.
export function studioBackwall(group,{block,paint,strut},site){
  const stage = site.id === 'pictures';
  const rain = site.id === 'foley';
  // The screen belongs in the Projection Room. Keep the Midnight Set guard silhouetted.
  const room = roomCenter(stage ? 2 : site.target);
  const offsetX = {pictures: 0.25, foley: -4.2, wardrobe: -3.75, radio: -0.15}[site.id] ?? -1.2;
  const x = room.x + offsetX, z = room.z - 6.79;
  const widthScale = stage || rain || site.id === 'radio' ? 0.79 : 1;
  const steel='#354649',brass='#af8755',wood='#926f50',cream='#f2deb4';
  const panel=(dx,y,w,h,depth,coat,forward=0)=>block(x+dx*widthScale,y,z+forward,w*widthScale,h,depth,coat);
  function round(dx,y,r,coat,forward,rim=0){
    const shape=rim?new T.TorusGeometry(r,rim,6,28):new T.CircleGeometry(r,32);
    const disk=new T.Mesh(shape,paint(coat));disk.position.set(x+dx*widthScale,y,z+forward);group.add(disk);
  }
  if(site.id==='radio'){
    // A perforated acoustic screen surrounds the illuminated ON AIR tally and its two analog meters.
    panel(0,2.06,5.55,1.64,.08,steel);
    for(let i=-11;i<=11;i++)panel(i*.22,2.06,.095,1.44,.04,wood,.06);
    panel(0,2.10,2.78,1.10,.08,steel,.09);
    for(const side of [-1,1]){
      panel(side*.80,2.13,.82,.56,.04,cream,.15);
      panel(side*.80,2.12,.033,.37,.02,steel,.19).rotation.z=side*.57;
      for(let n=-2;n<=2;n++)panel(side*.80+n*.13,2.31,.021,.08,.02,steel,.18).rotation.z=-n*.13;
    }
    panel(0,2.87,1.27,.26,.07,steel,.06);panel(0,2.88,.98,.13,.04,'#ff6948',.13);
  }else if(site.id==='wardrobe'){
    // Three fitting mirrors are slightly angled inward, with warm practical bulbs around each frame.
    for(const i of [-1,0,1]){
      const at=i*1.45;
      panel(at,1.91,1.38,2.24,.09,brass).rotation.y=-i*.065;
      panel(at,1.92,1.24,2.04,.06,['#879e9b','#a2b5b1','#899e9f'][i+1],.09).rotation.y=-i*.065;
      const reflection=[[-.29,1.66,.83],[.18,2.15,1.32],[-.08,2.47,.63]][i+1];
      const [dx,y,length]=reflection;
      panel(at+dx,y,.14,length,.014,'#b3c1bc',.16).rotation.z=-.23+i*.08;
      panel(at+dx+.13,y+.02,.029,length*.87,.014,'#c9d4cc',.16).rotation.z=-.23+i*.08;
      for(const side of [-1,1])for(let n=0;n<4;n++)round(at+side*.60,1.16+n*.51,.047,'#fff0cb',.17);
    }
  }else if(site.id==='foley'){
    // Rain effects plumbing. The three unequal downpipes feed a shallow catch trough.
    panel(0,2.04,5.02,1.88,.09,'#405a55');
    const pipe=(x1,y1,z1,x2,y2,z2,r=.09)=>strut([x+x1*widthScale,y1,z+z1],[x+x2*widthScale,y2,z+z2],r,brass);
    pipe(-2.26,2.72,.19,2.16,2.72,.19,.11);
    for(const [i,length] of [1.29,.91,1.11].entries()){
      const dx=(i-1)*1.37,bottom=2.72-length;
      pipe(dx,2.72,.19,dx,bottom+.14,.19);pipe(dx,bottom+.14,.19,dx+.14,bottom,.24);
      pipe(dx+.14,bottom,.24,dx+.37,bottom,.26);
      pipe(dx,2.31,.16,dx,2.31,.33,.05);round(dx,2.31,.14,steel,.35,.033);
      panel(dx,2.31,.27,.034,.03,brass,.35);
      for(const y of [2.56,bottom+.22])pipe(dx,y-.047,.19,dx,y+.047,.19,.117);
    }
    panel(0,1.06,4.63,.28,.15,steel,.14);
    panel(0,1.19,4.63,.036,.04,'#78857a',.22);
  }else if(site.id==='pictures'){
    // A midnight skyline cyclorama with a practical moon, framed by velvet stage drapes.
    const sky='#34475e';panel(0,1.94,5.91,2.03,.08,wood);panel(0,1.95,5.68,1.82,.06,sky,.07);
    round(1.43,2.40,.17,'#b9b39d',.12);
    const skyline=[.38,.65,.45,.82,.56,1.03,.61,.72,.35,.55,.40,.69];
    for(let i=0;i<skyline.length;i++){
      const at=-2.47+i*.45,h=skyline[i];panel(at,1.07+h/2,.37,h,.035,steel,.12);
      for(let f=0;f<Math.floor(h/.22);f++)panel(at+.04,1.18+f*.22,.062,.07,.012,brass,.15);
    }
    for(const side of [-1,1])for(let i=0;i<3;i++)panel(side*(2.72-i*.12),1.96,.164,1.90-i*.08,.06,i%2?'#783c43':'#99545a',.14+i*.006);
  }else{
    // An insulated cold-vault hatch with hinges, locking rails and a five-spoke handwheel.
    panel(0,1.89,2.66,2.39,.12,steel);panel(0,1.89,2.41,2.17,.10,'#7b8989',.10);
    for(const side of [-1,1]){
      panel(side*1.10,1.89,.095,1.87,.04,'#bcc0b4',.17);
      for(const y of [1.24,2.52])panel(side*1.11,y,.37,.13,.09,steel,.18);
    }
    round(.16,1.91,.38,steel,.23,.044);
    for(let i=0;i<5;i++){
      const angle=i*Math.PI*2/5;panel(.16+Math.sin(angle)*.18,1.91+Math.cos(angle)*.18,.053,.36,.035,steel,.23).rotation.z=-angle;
    }
    round(.16,1.91,.09,brass,.26);
  }
}
