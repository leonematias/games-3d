import * as T from 'three';
import {surface,skinMaterial,pigment,clamp,bell,mix,sq,rng} from './surface.js';

// Four independent sculpts. Origin fits the helmet or hair in the cinematic
// costume. Nothing is reconstructed from game mesh vertices or textures.
export const portraits={
  'station-pilot':{origin:[0,1668,150],scale:[1,1.035,1],skin:0xe8b394,lip:0xb46358,
    hair:0x362328,iris:0x8d6038,eye:31.4,jaw:2,nose:1,fullness:.92,arch:1,freckle:.39,age:0,seed:17},
  'field-medic-noor':{origin:[0,1538,143],scale:[.977,1,.94],skin:0x995638,lip:0x803933,
    hair:0x27181b,iris:0x875332,eye:32,jaw:-1,nose:.84,fullness:1.18,arch:2.4,freckle:.13,age:.22,seed:9},
  'sailor-ewa':{origin:[0,1538,142],scale:[.975,.99,.94],skin:0xe1a184,lip:0xb65e50,
    hair:0x71422a,iris:0x558889,eye:30,jaw:-2.2,nose:.95,fullness:1.01,arch:1.6,freckle:.65,age:0,seed:46},
  'farmer-aldous':{origin:[0,1644,145],scale:[1.04,1.07,1.01],skin:0xbd7952,lip:0x8d4938,
    hair:0x473830,iris:0x756939,eye:31.6,jaw:5,nose:1.1,fullness:.78,arch:-1,freckle:.3,age:1,seed:153}
};

// Vertical section through the skull. Rows give height, half width, front
// and rear depth. Use cubic Hermite interpolation to avoid horizontal bands.
const rows=[
  [-101,.6,-14,-15],[-98,19,-5,-42],[-91,34,1,-72],[-78,50,1,-98],
  [-64,59,3,-126],[-49,65,1,-151],[-28,72,0,-179],[-12,74,-1,-187],
  [4,74,-2,-191],[21,75,1,-193],[42,78,-2,-190],[65,74,-12,-177],
  [87,58,-30,-153],[102,35,-58,-125],[109,1,-91,-92]
];
function section(y,k){
  let i=0;
  while(i<rows.length-2&&rows[i+1][0]<y)i++;
  const a=rows[Math.max(0,i-1)],b=rows[i],c=rows[i+1],d=rows[Math.min(i+2,rows.length-1)];
  const h=c[0]-b[0],t=clamp((y-b[0])/h);
  return mix(b[k],c[k],t*t*(3-2*t))+t*(1-t)*h*(
    (1-t)*(c[k]-a[k])/(c[0]-a[0])-t*(d[k]-b[k])/(d[0]-b[0]));
}
function width(p,y){return section(y,1)+p.jaw*bell((y+67)/22);}
function relief(p,x,y){
  const a=Math.abs(x);
  const bump=(cx,cy,w,h)=>bell((a-cx)/w)*bell((y-cy)/h);
  const orbit=-7.6*bump(p.eye,0,21,13)+3.7*bump(30,15,26,9)+
    5*bump(39,-21,24,15)-2*bump(59,-41,12,18);
  const nose= p.nose*(12*bump(0,-21,10,28)+12.8*bump(0,-38,12.3,10.6)+
    2.9*bump(0,-43,5,7))+10.2*bump(12,-42,6.4,6.8)-
    4.2*bump(8,-46,4,2.6)-1.3*bump(18,-43,2,6);
  const muzzle=5.3*bump(0,-61,26,17)+1.2*bump(4,-54,2.4,6)-
    1.1*bump(0,-53,3,6)-2.1*bump(0,-77,19,3.8)+3.6*bump(0,-89,23,8);
  const fold=(a-18+.46*(y+44));
  return orbit+nose+muzzle-(.65+1.15*p.age)*bell(fold/3.3)*bell((y+55)/13);
}
export function depth(p,x,y){
  const front=section(y,2),back=section(y,3),u=x/width(p,y);
  const round=.67*sq(u)+.33*sq(sq(u));
  return front+.5*(front-back)*(Math.sqrt(Math.max(0,1-round))-1)+relief(p,x,y);
}

export function skull(p,angle,y){
  const x=width(p,y)*Math.sin(angle),c=Math.cos(angle);
  return [x,c>=0?depth(p,x,y):mix(section(y,2),section(y,3),.5-.5*c)];
}

export function sculpt(group,p){
  const mesh=surface(group,'portrait_head',192,158,skinMaterial(p));
  const weights=[],rand=rng(p.seed);
  mesh.plot((u,v)=>{
    const y=mix(-101,109,v),angle=(u-.5)*2*Math.PI;
    const [x,z]=skull(p,angle,y),a=Math.abs(x),c=Math.cos(angle);
    const region=(cx,cy,w,h)=>bell((a-cx)/w)*bell((y-cy)/h);
    let r=1,g=1,b=1;
    if(c>0){
      const blush=(p.finish?.39:.31)*region(38,-26,24,15)+.28*region(0,-39,20,12);
      const socket=region(p.eye,2,20,14);
      const ao=1-.38*socket-.2*region(0,-46,17,4)-.23*region(0,-78,20,5)-
        .18*region(0,-65,24,9)-.88*region(8,-46,4.4,2.35)-.18*region(66,4,15,24);
      const beard=p.age===1?clamp((-y-43+.47*a)/32)*clamp((a-21)/17+
        clamp((-y-72)/8)+(p.finish?1.65:1)*region(11,-56,14,5))*.82:0;
      const crease=.24*region(31,-9,15,5)+.12*region(20,-58,5,9)+.16*region(0,10,11,16);
      const value=(1-crease)*ao*(1-beard*(.66+.37*rand()))*(1-.17*region(66,6,13,30)-
        .19*region(31,35,40,15)-.18*region(0,-96,46,11));
      r=value*(1+blush*.14);
      g=value*(1-blush*.84-socket*.11);
      b=value*(1-blush*.6);
    }
    weights.push(c<=0?null:[clamp((-y-55)/29)*clamp((76-a)/30),region(33,-37,22,17),
      region(22,-65,12,12),region(29,16,19,10),region(30,-5,17,9),region(0,-65,25,14)]);
    return [x,y,z,r,g,b];
  });
  mesh.obj.castShadow=true;
  const rest=mesh.p.clone();
  mesh.obj.geometry.setAttribute('rest',rest);
  const skin=pigment(p.skin);
  for(const side of [-1,1]){
    const ear=surface(group,'portrait_ear',56,40,skin,side<0);
    ear.plot((u,v)=>{
      const a=2*Math.PI*u,b=Math.PI*(v-.5);
      const dy=Math.sin(b),dx=Math.cos(b)*Math.sin(a);
      const rim=Math.hypot(dx,dy);
      const bowl=bell((dx+.18)/.43)*bell((dy-.02)/.55);
      const groove=bell((rim-.64)/.145);
      const shade=.94-.39*groove-.43*bowl-(p.finish?.19*bell((rim-.36)/.2):0);
      return [side*(72+11*dx+4*dy+2*bell((rim-.86)/.13)),27*dy-18,-89+Math.cos(a)*Math.cos(b)*12+
        4*bell((rim-.83)/.13)-6*dx-3.4*bowl-2*groove,shade,shade*.86,shade*.85];
    });
  }
  return state=>{
    for(let i=0;i<weights.length;i++){
      const w=weights[i];
      if(!w)continue;
      const x=rest.getX(i),y=rest.getY(i),z=rest.getZ(i);
      const lift=state.smile*1220;
      const brow=1000*(state.brow+state.tilt*clamp((50-Math.abs(x))/32)+(x>0?state.asymmetric:0));
      mesh.p.setXYZ(i,x,y-10*state.jaw*w[0]+lift*(.35*w[1]+w[2])+brow*.6*w[3]+1.2*state.blink*w[4],
        z-3*state.jaw*w[0]+.27*lift*w[1]+.25*brow*w[3]+.87*state.blink*w[4]+1.52*state.round*w[5]);
    }
    mesh.commit();
  };
}
