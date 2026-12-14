import * as T from 'three';
import {pigment,surface,rng,bell,mix,clamp,sq} from './surface.js';
import {skull} from './sculpt.js';

// Hair follows the scalp in head space. Sweep the part into the temples and
// vary the length and pigmentation of the wisps along the silhouette.
export function hair(group,p){
  const rand=rng(p.seed);
  const pilot=p.seed===17,grey=p.age===1;
  const mat=pigment(pilot?0x28191c:grey?0x665950:p.seed===46?0x96522c:0x23171a,.52);
  mat.side=T.DoubleSide;
  const locks=surface(group,'hairline',288,34,mat);
  function point(a,t){
    const u=Math.abs(a);
    const temple=bell((u-1.23)/.166);
    const edge=56-18*sq(Math.sin(a))-
      38*clamp((u-.65)/.55)-17*temple-45*clamp((u-1.64)/.59)+
      19*bell((u-1.54)/.17)+5*Math.sin(a*4+.74)+(grey?7:0);
    const y=mix(edge,109,t);
    const sweep=a+t*(.56+.16*Math.sin(a*2.3))+.034*Math.sin(5*t+2*a);
    const [x,z]=skull(p,sweep,y);
    const body=clamp((t+.025)*12);
    const volume=body*(pilot?17:6)*(1-.57*temple*(1-t))+2.5*bell((u-1.24)/.18)*(1-t);
    if(t>=1)return [0,y+volume,-91];
    return [x+Math.sin(sweep)*volume*(1-t*t),y+volume*t,z+Math.cos(sweep)*volume*(1-t*t)];
  }
  const streak=Array.from({length:289},()=>rand());
  locks.plot((u,v,i)=>{
    const value=(.52+streak[i]*.94)*(.66+.55*v)+rand()*.12;
    return [...point((u-.5)*Math.PI*2,v),value];
  });
  const positions=[],indices=[],colors=[];
  for(let i=0;i<1300;i++){
    const angle=(rand()-.5)*Math.PI*2;
    const light=(grey&&rand()>.66?3:.54)+rand()*1.12;
    const root=positions.length/3;
    const start=rand()*.55-.037,span=.23+rand()*.28,spread=.002+rand()*.009;
    for(let j=0;j<=7;j++){
      const f=j/7,t=start+f*span;
      for(const side of [-1,1]){
        const a=angle+side*spread*Math.sin(.15+f*3);
        const [x,y,z]=point(a,t);
        const extra=1.05*Math.sin(f*3.14)+.2;
        positions.push(x+Math.sin(a)*extra,y,z+Math.cos(a)*extra);
        colors.push(light,light,light);
      }
      if(j){
        const k=root+j*2;
        indices.push(k-2,k-1,k,k-1,k+1,k);
      }
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const wisps=new T.Mesh(geometry,mat);
  wisps.name='wisps';
  group.add(wisps);
}
