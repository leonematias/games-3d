import {railCorner} from './heights-jobs.js';
import * as T from 'three';
import {walkStructure} from './sightseeing.js';
import {cityVisibility} from './city-visibility.js';
import {hills,ascent,avenue,terrace,descent,project,sample,width as W,jump,asphaltBands,asphaltPoint} from './heights-road.js';
import {landmarks} from './heights-buildings.js';
import {cableModel} from './cable-car.js';
import {hillside,plantHills} from './heights-landscape.js';

const ivory='#f4dfb3',iron='#29444a',gold='#e0aa48';
const pathMaterial=file=>{
  const map=new T.TextureLoader().load('/games-3d/static/golden-fare/assets/'+file+'.webp');
  map.colorSpace=T.SRGBColorSpace;map.wrapT=map.wrapS=T.RepeatWrapping;map.anisotropy=8;
  return new T.MeshLambertMaterial({map,vertexColors:true,side:T.DoubleSide});
};
function masonry(){
  const c=document.createElement('canvas');c.width=c.height=512;
  const ctx=c.getContext('2d'),pixels=ctx.createImageData(512,512);
  for(let j=0;j<512;j++)for(let i=0;i<512;i++){
    const row=j>>6,u=(i+64*(row%2))%512,edge=Math.min(u%128,j%64);
    const value=215+9*Math.sin(row*87+(u>>7)*23)+12*Math.cos(i*746+j*i*1.24)
      +4*Math.sin(j*.3+i*.09)-(edge<2?57:edge<4?-18:0);
    pixels.data.set([value,value-1,value-3,255],(i+j*512)*4);
  }
  ctx.putImageData(pixels,0,0);
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
  map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=8;
  return new T.MeshLambertMaterial({map,vertexColors:true,side:T.DoubleSide});
}
export function heightsScene(scene,world){
  const visibility=cityVisibility(scene),cube=new T.BoxGeometry(),rod=new T.CylinderGeometry(.5,.5,1,12),
    ball=new T.IcosahedronGeometry(.5,1),plain=new T.MeshLambertMaterial(),obj=new T.Object3D();
  const batches=new Map(),surfaces=new Map();
  const road=pathMaterial('road-surface'),stone=masonry(),grass=pathMaterial('wharf-grass');
  const paint=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  let parent=scene;
  function stamp(g,m,x,y,z,w,h,d,col,yaw=0,pitch=0,roll=0){
    if(parent===scene&&!pitch&&!roll&&(g===cube||g.type==='CylinderGeometry'))
      walkStructure(scene,x,y,z,w,h,d,yaw,g!==cube);
    obj.position.set(x,y,z);obj.scale.set(w,h,d);obj.rotation.set(pitch,yaw,roll,'YXZ');obj.updateMatrix();
    const key=(g.userData.streetTree?Math.floor(x/64)+','+Math.floor(z/64):'')+g.uuid+(m.uuid??'')+parent.uuid;
    if(!batches.has(key))batches.set(key,{g,m,parent,parts:[]});
    batches.get(key).parts.push([obj.matrix.clone(),new T.Color(col)]);
  }
  const box=(...args)=>stamp(cube,plain,...args),tube=(...args)=>stamp(rod,plain,...args),orb=(...args)=>stamp(ball,plain,...args);
  function beam(a,b,w,d,col){
    const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2],len=Math.hypot(x,y,z);
    box(a[0]+x/2,a[1]+y/2,a[2]+z/2,w,d,len+.016,col,Math.atan2(x,z),-Math.asin(y/len));
  }
  function quad(m,a,b,c,d,col,u=1,v=1,offset=0,start=0){
    if(!surfaces.has(m))surfaces.set(m,{pos:[],rgb:[],uv:[]});
    const {pos,rgb,uv}=surfaces.get(m),color=new T.Color(col);
    for(const p of [a,b,c,a,c,d]){pos.push(...p);rgb.push(color.r,color.g,color.b);}
    uv.push(start,offset,start+u,offset,start+u,offset+v,start,offset,start+u,offset+v,start,offset+v);
  }
  function tree(x,y,z,h,species=1){
    for(const {g,m} of world.streetTrees[species])stamp(g,m,x,y,z,h,h,h,'white',x+z);
  }
  const loc=(p,t,h)=>[p.x+Math.cos(p.yaw)*t,p.y+h,p.z+Math.sin(p.yaw)*t];
  const group=()=>{const g=new T.Group();scene.add(g);return g;};
  const gate=group(),car=group(),dome=group();
  const atParent=(g,fn)=>{parent=g;fn();parent=scene;};
  // Terrain sits below road foundations. Sample the lower deck below the viaduct.
  const terrain=(x,z)=>{
    let height=0,weight=0,limit=74;
    for(const r of hills)for(let i=0;i<r.path.length;i+=4){
      const p=r.path[i],d=Math.hypot(p.x-x,p.z-z);
      const w=1/(220+d*d)**2;
      height+=w*p.y;weight+=w;
      limit=Math.min(limit,p.y-1.65+Math.max(0,d-15)*1.05);
    }
    if(z>-192&&z<-143&&x>443&&x<501)limit=Math.min(limit,50+Math.abs(z+169)*.31);
    // Recess the bank behind the tender's whole turning circle.
    const shore=212+89*T.MathUtils.smoothstep(-z,346,399);
    const coast=Math.min((x-shore)*.46,(665-x)*1.05,(z+498)*.81,(90-z)*.82);
    return Math.min(limit,coast,height/weight-2+3*Math.sin(x/17)*Math.sin(z/11));
  };
  const ground=hillside(scene,grass,terrain);
  const joints=[[305,-206],[518,-206],[518,-132]];
  const plaza=(x,z)=>joints.some(([a,b])=>Math.hypot(a-x,b-z)<13);
  for(const r of hills){
    for(let i=1;i<r.path.length;i++){
      const a=r.path[i-1],b=r.path[i],len=b.at-a.at;
      const strip=(m,l,h,u,k,col,sz=3)=>quad(m,loc(a,l,h),loc(a,u,k),loc(b,u,k),loc(b,l,h),col,Math.hypot(u-l,h-k)/sz,len/sz,a.at/sz,m===road?(l+W)/sz:0);
      const entry=a.x<149&&(a.z<-278||b.z>-154);
      // The two flat city meshes extend 157.5 m from their centers.
      // Terminate each asphalt ribbon at the pad edge instead of overlaying it.
      const gate=a.x<154;
      function join(p,t){
        const {x,y,z}=asphaltPoint(r,p,t);return [x,y,z];
      }
      for(let j=0;j<asphaltBands;j++){
        const left=W*(2*j/asphaltBands-1);
        const right=left+2*W/asphaltBands;
        if(gate)quad(road,join(a,left),join(a,right),join(b,right),join(b,left),'#dedadc',(right-left)/6,len/6,a.at/6,(left+W)/6);
        else strip(road,left,0,right,0,'#dedadc',6);
      }
      if(entry)continue;
      const tram=r===ascent&&a.at>255||r===avenue||r===terrace&&a.at<52;
      const viaduct=a.x<308&&a.x>302&&a.y>21&&Math.abs(a.z+256)<14;
      for(const s of [-1,1]){
        if(tram&&Math.hypot(a.x-305,a.z+206)>12){
          strip(paint,s*.745,.028,s*.665,.028,'#adb7b7');
          strip(paint,s*.665,.024,s*.61,.024,iron);
          strip(paint,s*.035,.025,0,.025,'#252833');
        }
        if(!plaza(a.x,a.z)&&(!gate||a.z>-276&&b.z<-156)){
          if(!tram)strip(paint,s*.18,.025,s*.065,.025,'#edbb55');
          else if(i%6<3)strip(paint,s*1.6,.026,s*1.68,.026,ivory);
          strip(paint,s*6.86,.024,s*6.96,.024,'#ddd6bf');
        }
        const edge=loc(a,s*W,0);
        if(plaza(a.x,a.z)&&project(edge[0],edge[2],a.y)?.dist<W-.14)continue;
        strip(stone,s*W,0,s*W,.18,'#f7e6c4');
        strip(stone,s*W,.18,s*10.6,.18,'#e4ceaa');
        strip(stone,s*10.6,.18,s*10.6,viaduct?-1.4:-Math.max(a.y+4,5),'#cfad88',4);
        if(viaduct)strip(stone,0,-1.4,s*10.6,-1.4,'#bfa583');
        if(plaza(a.x,a.z))continue;
        const p=loc(a,s*10.35,0);
        const garden=r.id==='c';
        if(garden||viaduct||r===descent||a.x<270||r.id==='e'){
          strip(stone,s*10.26,.17,s*10.26,.62,garden?'#cc8762':'#ceaf8c');
          beam(loc(a,s*10.3,.65),loc(b,s*10.3,.65),.38,.115,ivory);
          beam(loc(a,s*10.3,1.12),loc(b,s*10.3,1.12),.075,.08,iron);
          if(i%2===0)box(p[0],p[1]+.89,p[2],.085,.55,.085,iron);
        }
        if(!(r===terrace&&Math.abs(a.z+170)<11)&&i%18===(s===1?0:9)&&!(a.x>283&&a.x<322&&Math.abs(a.z+256)<19)&&!(r===descent&&a.z<-82&&a.z>-148)){
          const [x,y,z]=loc(a,s*9.98,.19);
          tube(x,y+2.5,z,.102,5,.102,iron);tube(x,y+.36,z,.29,.72,.29,iron);
          tube(x,y+4.91,z,.5,.105,.5,gold);orb(x,y+5.22,z,.46,.65,.46,'#fff1c6');
          tube(x,y+5.55,z,.36,.12,.36,iron);
        }
        if(i%7===1&&garden){
          const [x,y,z]=loc(a,s*10,.19);
          box(x,y+.36,z,.84,.68,3,'#914c37',-a.yaw);
          orb(x,y+.82,z,1.05,.77,3.1,'#466032',-a.yaw);
          for(let n=0;n<15;n++){
            const q=loc(sample(r.path,a.at+(n-7)*.179),s*(9.84+.3*Math.cos(n*5)),1.28+.09*Math.sin(n));
            orb(...q,.27,.2,.28,['#fd6179','#e23475','#f8b532','#fff1a0'][Math.floor(i/14)%4]);
          }
        }
      }
    }
  }
  for(let i=1;i<railCorner.length;i++)for(const t of [-.7,0,.7])
    beam(loc(railCorner[i-1],t,.031),loc(railCorner[i],t,.031),.09,.029,t===0?iron:'#b5bdb8');
  for(const [x,y,z] of [[355,6,-293],[518,62,-172]])
    tube(x,y-.023,z,10,.08,10,'#855f46');
  const launch=group();
  atParent(launch,()=>{
    const {from,to,lane,height}=jump;
    const lip=(d,s=0,lift=0)=>loc(sample(descent.path,d),lane+s,height*Math.max(0,d-from)/(to-from)+lift);
    for(let i=0;i<10;i++){
      const d=i+from;
      beam(lip(d,0,-.06),lip(d+1,0,-.06),3.1,.16,'#176e70');
      for(const side of [-1,1])beam(lip(d,1.47*side,.05),lip(d+1,1.47*side,.05),.11,.075,gold);
    }
    for(let d=from-14;d<to;d+=4)for(const s of [-1,1])
      beam(lip(d-1,s,.1),lip(d,0,.1),.21,.08,ivory);
  });
  const api={plots:[],box,tube,orb,tree,stamp,beam,plain,cube,quad,stone,loc,ground,dom:dome,gate,atParent,group};
  const detail=landmarks(api);
  plantHills(api,world.trees);
  atParent(car,()=>cableModel(api));
  for(const {g,m,parent,parts} of batches.values()){
    const mesh=new T.InstancedMesh(g,m,parts.length);
    parts.forEach(([matrix,color],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color);});
    mesh.computeBoundingSphere();mesh.castShadow=!m.transparent;mesh.receiveShadow=true;parent.add(mesh);
    if(parent===scene)visibility.add(mesh);
  }
  for(const [m,{pos,rgb,uv}] of surfaces){
    const g=new T.BufferGeometry();
    for(const [name,array,n] of [['position',pos,3],['color',rgb,3],['uv',uv,2]])
      g.setAttribute(name,new T.Float32BufferAttribute(array,n));
    g.computeVertexNormals();
    const mesh=new T.Mesh(g,m);mesh.receiveShadow=true;mesh.castShadow=m===stone;
    scene.add(mesh);
  }
  const sunset=scene.getObjectByName('San Paloma sky').userData.sunset;
  const sun=scene.children.find(o=>o.isDirectionalLight&&o.castShadow),day=sun.color.clone(),dusk=new T.Color(0xffa36b);
  return {car,ground,plots:api.plots,update(c,time,active,p,evening){
    gate.visible=!active;launch.visible=world.cup;
    if(c.x>96)scene.fog.density=T.MathUtils.lerp(scene.fog.density,.00165,T.MathUtils.smoothstep(c.x,96,240));
    sunset.value=evening;sun.color.copy(day).lerp(dusk,evening);
    dome.rotation.y=time*.07;
    detail(time,evening);
    car.visible=!!p;
    if(p){car.position.set(p.x,p.y+.04,p.z);car.rotation.set(Math.atan(p.slope),-p.yaw,0,'YXZ');}
  }};
}
