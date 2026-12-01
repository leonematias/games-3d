import * as T from 'three';
import {streetLabels} from './street-labels.js';
import {addOceanMarket} from './ocean-market.js';
import {canvasTexture} from './city.js';
import {avenues,streets,coordinates} from './streets.js';
import {signalSetback} from './sidewalks.js';

export function addLandmarks(scene){
  const unit=new T.BoxGeometry(1,1,1),batches=new Map(),paint=new Map(),dummy=new T.Object3D();
  function solid(color){
    if(!paint.has(color))paint.set(color,new T.MeshLambertMaterial({color}));
    return paint.get(color);
  }
  function part(x,y,z,w,h,d,m,yaw=0,g=unit){
    if(typeof m==='string')m=solid(m);
    const key=m.uuid+g.uuid;if(!batches.has(key))batches.set(key,{m,g,transforms:[]});
    dummy.position.set(x,y,z);dummy.rotation.set(0,yaw,0);dummy.scale.set(w,h,d);dummy.updateMatrix();batches.get(key).transforms.push(dummy.matrix.clone());
  }
  const assets='/games-3d/static/golden-fare/assets/';
  const atlas=new T.TextureLoader().load(assets+'landmarks.webp');atlas.colorSpace=T.SRGBColorSpace;atlas.anisotropy=8;
  const frontMaterial=new T.MeshLambertMaterial({map:atlas,color:0xede2d3});
  function frontage(x,z,width,height,i,yaw){
    const g=new T.PlaneGeometry(1,1),uv=g.attributes.uv;
    for(let n=0;n<uv.count;n++)uv.setXY(n,(i%2)*.5+.002+uv.getX(n)*.496,(i<2?.5:0)+.002+uv.getY(n)*.496);
    const depth=1.3;
    part(x-Math.sin(yaw)*depth/2,height/2+.24,z-Math.cos(yaw)*depth/2,width,height,depth,['#bb9b71','#ad9c7f','#496962','#a7755e'][i],yaw);
    part(x+Math.sin(yaw)*.008,height/2+.24,z+Math.cos(yaw)*.008,width,height,1,frontMaterial,yaw,g);
    for(const side of [-1,1]){
      const end=g.clone(),uvEnd=end.attributes.uv,edge=(i%2)*.5+.002+(side>0?.496:0);
      for(let n=0;n<uvEnd.count;n++)uvEnd.setX(n,edge+(side>0?-1:1)*(n%2)*.032);
      const cx=x+Math.cos(yaw)*side*(width/2+.008)-Math.sin(yaw)*depth/2;
      const cz=z-Math.sin(yaw)*side*(width/2+.008)-Math.cos(yaw)*depth/2;
      part(cx,height/2+.24,cz,depth,height,1,frontMaterial,yaw+side*Math.PI/2,end);
    }
  }
  function sign(text,bg,fg,font='bold 45px Georgia'){
    const tex=canvasTexture(768,84,c=>{
      c.fillStyle=bg;c.fillRect(0,0,768,84);c.strokeStyle=fg;c.strokeRect(4,4,760,76);
      c.fillStyle=fg;c.textAlign='center';c.textBaseline='middle';c.font=font;c.fillText(text,384,44,740);
    });
    return new T.MeshLambertMaterial({map:tex});
  }
  const face=new T.PlaneGeometry(1,1);
  function marquee(x,z,yaw,width,label,bg,fg,height=3.5){
    const deep=1.55,dx=Math.sin(yaw),dz=Math.cos(yaw);
    part(x+dx*deep/2,height,z+dz*deep/2,width,.55,deep,bg,yaw);
    part(x+dx*(deep+.014),height,z+dz*(deep+.014),width-.12,.46,1,sign(label,bg,fg),yaw,face);
    for(let i=0;i<width*2;i++){
      const t=i*.5-width/2+.18;
      part(x+dx*(deep-.12)+Math.cos(yaw)*t,height-.29,z+dz*(deep-.12)-Math.sin(yaw)*t,.095,.04,.095,'#ffe1a1');
    }
  }
  // Street-facing storefronts fit the setback of the existing corner buildings.
  frontage(106,84.8,20.6,11.5,0,Math.PI);
  marquee(106,84.7,Math.PI,10.6,'T H E   M A R L O W E','#844434','#ffe0a0',4.2);
  frontage(13.2,-118.9,20.5,13.7,1,-Math.PI/2);
  frontage(-118.9,-85,20.6,8.5,2,0);
  addOceanMarket(scene,atlas);
  marquee(13.5,23.7,-Math.PI/2,7.4,'P A L O M A   H O T E L','#285448','#ffe1a3');
  marquee(-118.9,-84.9,0,8.2,'CYPRESS   •   RECORDS','#31544d','#f7e6bb',3.25);
  // The waterfront clock can be identified several blocks before the ferry stop.
  const towerX=24.8,towerZ=-118.9,stone='#baa785',trim='#ddcba6',green='#647c70';
  part(towerX,20.5,towerZ,6.3,12,6.3,stone);
  part(towerX,24.4,towerZ,6.8,.55,6.8,trim);part(towerX,27.1,towerZ,5.8,5.1,5.8,stone);
  part(towerX,29.9,towerZ,6.35,.62,6.35,trim);
  const cap=new T.ConeGeometry(1,1,4);
  part(towerX,32.05,towerZ,4.3,3.9,4.3,green,Math.PI/4,cap);
  part(towerX,34.4,towerZ,.16,2.35,.16,'#727368');
  const clock=canvasTexture(256,256,c=>{
    c.clearRect(0,0,256,256);c.fillStyle='#3c4944';c.beginPath();c.arc(128,128,122,0,Math.PI*2);c.fill();
    c.fillStyle='#eee0b3';c.beginPath();c.arc(128,128,110,0,Math.PI*2);c.fill();
    c.translate(128,128);c.strokeStyle='#405046';
    for(let i=0;i<12;i++){c.rotate(Math.PI/6);c.lineWidth=5;c.beginPath();c.moveTo(0,-96);c.lineTo(0,-80);c.stroke();}
    c.lineWidth=8;c.beginPath();c.moveTo(-41,-34);c.lineTo(0,0);c.lineTo(30,-75);c.stroke();
  });
  const cm=new T.MeshLambertMaterial({map:clock,transparent:true,alphaTest:.4});
  for(let i=0;i<4;i++){const a=i*Math.PI/2;part(towerX+Math.sin(a)*2.92,27.05,towerZ+Math.cos(a)*2.92,3.82,3.82,1,cm,a,face);}
  // Readable street blades and short drain grates are placed at the approaches.
  const labels=streetLabels(scene);
  for(const [i,x] of coordinates.entries())for(const [j,z] of coordinates.entries()){
    const setback=signalSetback(x,z,1,-1),px=x+setback,pz=z-setback;
    // Stack the two blades on the street-facing side of the signal shaft.
    // Their ends overlap the pole by 9 cm, clear of the mast arm above them.
    for(const [label,angle,y] of [[avenues[i],0,3.52],[streets[j],Math.PI/2,3.12]]){
      const cx=px-Math.cos(angle)*1.08,cz=pz+Math.sin(angle)*1.08;
      part(cx,y,cz,2.34,.36,.085,'#345a50',angle);
      for(const side of [-1,1])labels.add(label,cx+Math.sin(angle)*.046*side,y,cz+Math.cos(angle)*.046*side,2.30,.33,angle+(side<0?Math.PI:0));
    }
    if(i>0&&i<4&&j>0&&j<4){
      // Drivers can read the cross street on the signal arm before the turn.
      for(const axis of ['z','x'])for(const signDir of [-1,1]){
        const sx=axis==='z'?signDir:-signDir,sz=-signDir;
        const offset=signalSetback(x,z,sx,sz),poleX=x+sx*offset,poleZ=z+sz*offset;
        const armX=x+(axis==='z'?3.4:-9.65)*signDir-poleX;
        const armZ=z-(axis==='x'?3.4:9.65)*signDir-poleZ;
        const tx=poleX+armX*.72,tz=poleZ+armZ*.72,angle=Math.atan2(-armZ,armX);
        const label=axis==='z'?streets[j]:avenues[i];
        part(tx,4.91,tz,3.35,.66,.075,'#345a50',angle);
        for(const side of [-1,1]){
          part(tx+Math.cos(angle)*side*.91,5.32,tz-Math.sin(angle)*side*.91,.055,.19,.065,'#596563',angle);
          labels.add('mast/'+label,tx+Math.sin(angle)*side*.040,4.91,tz+Math.cos(angle)*side*.040,3.29,.62,angle+(side<0?Math.PI:0));
        }
      }
    }
    if(j<4&&i<4){for(let k=0;k<7;k++)part(x+8.84,.028,z+19+k*.115,.47,.013,.046,'#303737');}
  }
  labels.finish();
  for(const {g,m,transforms} of batches.values()){
    const batch=new T.InstancedMesh(g,m,transforms.length);transforms.forEach((v,i)=>batch.setMatrixAt(i,v));batch.castShadow=true;batch.receiveShadow=true;scene.add(batch);
  }
}
