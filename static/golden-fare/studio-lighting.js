import * as T from 'three';
import {roomCenter} from './lantern-key.js';

const pixels=18,worldSize=42;
const palettes={
  radio:['#777465','#f4cb86','#c4bc95'],
  wardrobe:['#8b7e78','#ffe5bf','#e0c4ba'],
  foley:['#697d77','#dfe9cd','#c7c9a4'],
  pictures:['#645f63','#ffc789','#99bec9'],
  archive:['#758384','#d0e7e6','#c4d1c3']
};

function skylight(w,h,ink){
  const c=document.createElement('canvas');c.width=Math.ceil((w+1)*pixels);c.height=Math.ceil((h+1)*pixels);
  const g=c.getContext('2d'),edge=pixels*.5;
  g.filter='blur(3px)';g.fillStyle=ink;g.fillRect(edge,edge,c.width-2*edge,c.height-2*edge);
  g.filter='blur(1.8px)';g.globalCompositeOperation='destination-out';g.fillStyle='rgba(0,0,0,.65)';
  for(const fraction of [.25,.5,.75])g.fillRect(edge+w*pixels*fraction-1.5,edge-5,3,h*pixels+10);
  for(const fraction of [1/3,2/3])g.fillRect(edge-5,edge+h*pixels*fraction-1.5,w*pixels+10,3);
  return c;
}

// One baked irradiance map per visit. Every room samples it in world space;
// equipment footprints and the installed overhead fixtures shape the light.
export function bakeStudioFloor(site,obstacles,material){
  const c=document.createElement('canvas');c.width=c.height=worldSize*pixels;
  const ctx=c.getContext('2d'),[ambient,key,fill]=palettes[site.id];
  ctx.fillStyle=ambient;ctx.fillRect(0,0,c.width,c.height);
  ctx.scale(pixels,pixels);ctx.translate(21,21);
  const glass=site.id==='wardrobe'||site.id==='archive'?skylight(3.5,5.7,key):null;
  function pool(x,z,rx,rz,color,alpha){
    ctx.save();ctx.translate(x,z);ctx.scale(rx,rz);
    const g=ctx.createRadialGradient(0,0,0,0,0,1);
    g.addColorStop(0,color);g.addColorStop(.36,color+'d9');g.addColorStop(1,color+'00');
    ctx.globalAlpha=alpha;ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore();
  }
  for(let i=0;i<9;i++){
    const {x,z}=roomCenter(i),major=i===7||i===4;
    ctx.save();ctx.beginPath();ctx.rect(x-7,z-7,14,14);ctx.clip();
    if(glass){
      pool(x+.9,z-.9,5.8,6.6,fill,.64);
      ctx.save();ctx.translate(x+.94,z-.72);ctx.rotate(site.id==='wardrobe'?-.22:.16);
      ctx.globalAlpha=major?.85:.63;
      ctx.drawImage(glass,-2.25,-3.35,4.5,6.7);ctx.restore();
    }else if(site.id==='foley'){
      for(const dx of [-2.45,2.45])for(const dz of [-3.6,3.6])pool(x+dx,z+dz,3.45,3.7,key,.78);
    }else if(site.id==='pictures'){
      pool(x-2.3,z-2.3,4.9,5.3,key,.88);pool(x+2.7,z+.7,4.4,5.1,fill,.78);
      if(i===4){
        // The camera and rack sit in the warm stage-left Fresnel pool.
        pool(x-2.9,z-2.9,3.65,2.50,'#ffdd9c',.98);
        pool(x-.70,z-2.9,1.05,.52,'#3b403d',.64);
        pool(x-4.20,z-3.52,2.22,.64,'#43403a',.76);
      }
    }else{
      for(const dz of [-3.6,3.6])pool(x,z+dz,4.5,4.3,key,.83);
      pool(x-4.85,z-6.0,2.3,2.9,fill,.58);
    }
    // Project each solid footprint a short distance away from the room's key.
    // The shadow is baked in three soft layers; it never costs a shadow pass.
    for(const b of obstacles){
      if(Math.abs(b.x-x)>=7||Math.abs(b.z-z)>=7)continue;
      const dx=b.x-(x-2),dz=b.z-(z-2.8),dist=Math.hypot(dx,dz)||1;
      const reach=Math.min(1.25,.18+b.h*.46),sx=dx*reach/dist,sz=dz*reach/dist;
      const left=b.x-b.w*.5,right=b.x+b.w*.5,top=b.z-b.d*.5,bottom=b.z+b.d*.5;
      ctx.fillStyle='#394346';
      for(const [step,alpha] of [[.98,.16],[.62,.23],[.27,.28]]){
        const ox=sx*step,oz=sz*step;ctx.globalAlpha=alpha;
        ctx.beginPath();
        const nearX=ox>=0?left:right,farX=ox>=0?right:left;
        const nearZ=oz>=0?top:bottom,farZ=oz>=0?bottom:top;
        ctx.moveTo(nearX,nearZ);ctx.lineTo(farX,nearZ);ctx.lineTo(farX+ox,nearZ+oz);
        ctx.lineTo(farX+ox,farZ+oz);ctx.lineTo(nearX+ox,farZ+oz);ctx.lineTo(nearX,farZ);ctx.closePath();ctx.fill();
      }
    }
    ctx.restore();
  }
  const map=new T.CanvasTexture(c);map.channel=1;map.colorSpace=T.NoColorSpace;map.anisotropy=2;
  material.lightMap=map;material.lightMapIntensity=2.35;material.color.multiplyScalar(.72);
  material.addEventListener('dispose',()=>map.dispose());
}

export function floorLightingUV(geometry,center){
  const p=geometry.attributes.position,uv=new Float32Array(p.count*2);
  for(let i=0;i<p.count;i++){
    uv[i*2]=(p.getX(i)+center.x+21)/worldSize;
    uv[i*2+1]=(21-p.getZ(i)-center.z)/worldSize;
  }
  geometry.setAttribute('uv1',new T.BufferAttribute(uv,2));
}
