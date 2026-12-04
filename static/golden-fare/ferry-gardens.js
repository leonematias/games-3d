import * as T from 'three';
import {downtownTexture} from './downtown-batches.js';
import {wharfMarket} from './wharf-market.js';

let finishes;
export function gardenFinishes(){
  if(finishes)return finishes;
  const paving=downtownTexture('wharf-setts.webp'),grass=downtownTexture('wharf-grass.webp');
  paving.wrapS=paving.wrapT=grass.wrapS=grass.wrapT=T.MirroredRepeatWrapping;
  paving.repeat.set(35,35);grass.repeat.set(9,8);
  const surface=map=>new T.MeshLambertMaterial({map});
  const foliage=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  const tufts=[0,1].map(type=>{
    const positions=[],colors=[],col=new T.Color();
    function tri(a,b,c,color){
      col.set(color);positions.push(...a,...b,...c);for(let k=0;k<3;k++)colors.push(col.r,col.g,col.b);
    }
    for(let i=0;i<23;i++){
      const a=i*2.39996,dx=Math.cos(a),dz=Math.sin(a),r=.17*Math.sqrt(i/23);
      const reach=.14+.12*((i*7)%11)/11,h=(type?.32:.43)+.24*((i*5)%13)/13;
      const x=r*dx,z=r*dz,w=.011+.014*((i*3)%5)/5;
      const foot=[x,0,z],left=[x+.39*reach*dx-w*dz,h*.7,z+.39*reach*dz+w*dx],
        right=[x+.39*reach*dx+w*dz,h*.7,z+.39*reach*dz-w*dx],tip=[x+dx*reach,h,z+dz*reach];
      tri(foot,left,right,i%3?'#617155':'#7a8057');
      tri(left,tip,right,i%4?'#90965e':'#a8a374');
      if(i%3===0){
        const head=type?'#938399':'#b0a084',sx=tip[0],sz=tip[2];
        for(let j=0;j<3;j++){
          const y=h+j*.028,bend=.015*j;
          tri([sx+bend*dx-.021,y,sz],[sx+bend*dx,y+.058,sz+.008],[sx+bend*dx+.021,y,sz],head);
          tri([sx,y,sz+bend*dz-.020],[sx+.009,y+.053,sz+bend*dz],[sx,y,sz+bend*dz+.020],head);
        }
      }
    }
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();return g;
  });
  return finishes={stone:surface(paving),grass:surface(grass),foliage,tufts};
}

// Two former wharf parcels form a low, public waterfront beneath the financial district.
export function ferryGardens(b,solids,x,z,garden,riders){
  const bronze='#688178';
  const cream='#d2c2a6';
  const near={nearby:true};
  const finish=gardenFinishes();
  b.part(x,.252,z,48,.035,48,'#e2dfd4',0,{m:finish.stone});
  for(const side of [-1,1]){
    for(const end of [-1,1]){
      const px=x+side*13.8,pz=z+end*11.4;
      b.part(px,.45,pz,17.4,.4,15.2,'#a69982');
      b.part(px,.67,pz,16.8,.08,14.6,'#bab994',0,{m:finish.grass});
      for(const dir of [-1,1]){
        b.part(px+dir*8.49,.676,pz,.35,.12,15.2,'#b9b09c',0,near);
        b.part(px,.676,pz+dir*7.42,16.75,.12,.35,'#b9b09c',0,near);
      }
      // Herbaceous swathes follow the back of the beds, leaving open lawn
      // and an unobstructed paved path through the old customs plaza.
      for(let i=0;i<35;i++){
        const row=i%3,col=Math.floor(i/3),phase=(col*.73+side*end);
        const u=-6.55+col*1.08+row*.18,v=end*(3.98+row*.38+.6*Math.sin(phase));
        const scale=.83+((i*13+19)%9)*.047,kind=(col<4||col>8)?0:1;
        b.part(px+u,.712,pz+v,scale,scale,scale,'white',i*1.87,
          {g:finish.tufts[kind],m:finish.foliage,nearby:true});
      }
      solids.push({x:px,z:pz,w:17.4,d:15.2});
    }
  }
  if(garden){
    // A shallow octagonal tidal basin and bronze rings evoke the old shipyard.
    for(const [y,w,h,color] of [[.47,9.8,.44,cream],[.7,9.1,.09,'#668687']])
      b.part(x,y,z,w,h,w,color,0,{g:b.cylinder});
    b.part(x,1.04,z,1.86,.7,1.86,'#988b75');
    for(let i=0;i<20;i++){
      const a=i*Math.PI/10,t=(i+1)*Math.PI/10;
      b.beam(x+2.1*Math.cos(a),3.46+2.1*Math.sin(a),z+.6*Math.cos(a),
        x+2.1*Math.cos(t),3.46+2.1*Math.sin(t),z+.6*Math.cos(t),.22,.24,bronze);
    }
    solids.push({x,z,w:9.8,d:9.8});
  }else{
    return wharfMarket(b,solids,x,z,riders);
  }
  return [];
}
