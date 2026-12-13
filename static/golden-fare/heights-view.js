import * as T from 'three';
import {hillPose} from './heights-road.js';
import {buildings} from './lantern-key.js';

export function tourView(scene,$){
  const geo=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute([
    -1.24,0,.94, 0,0,-1, 0,0,.01, -1.24,0,.94,0,0,.01,-1.24,0,1.32,
     1.24,0,.94, 0,0,-1, 0,0,.01, 1.24,0,.94,0,0,.01,1.24,0,1.32],3));
  const mat=new T.MeshBasicMaterial({color:0xffd75b,side:T.DoubleSide,toneMapped:false});
  const arrows=new T.InstancedMesh(geo,mat,16),ring=new T.Mesh(new T.RingGeometry(3.4,3.76,56).rotateX(-Math.PI/2),mat);
  const dummy=new T.Object3D();arrows.frustumCulled=false;
  const touch=window.matchMedia('(pointer: coarse)');
  scene.add(arrows,ring);
  function clear(){arrows.visible=ring.visible=false;}
  clear();
  return {clear,draw(t,c,path,dist){
    const goal=t.stops[t.n];clear();
    $('tour-name').textContent=t.title;
    // A drive waypoint can clear before the driver gets out. Keep the
    // handoff tied to the actual curb, including on a return visit.
    const curb=t.studio&&(!goal||goal.studio)&&buildings.find(b=>
      (!goal||goal.x===b.curb.x&&goal.z===b.curb.z)&&Math.hypot(c.x-b.curb.x,c.z-b.curb.z)<12);
    $('cake').hidden=t.id!=='cake';
    if(curb){
      $('tour-stop').textContent=curb.name;
      $('tour-note').textContent='Marquee entrance';
      $('tour-bonus').textContent=Math.hypot(c.vx,c.vz)>=1.2?'Stop at the curb':
        touch.matches?'Tap Walk to step out':'F · Step out';
      return;
    }
    $('tour-stop').textContent=goal?goal.name:t.id==='drive'?'Free drive':'Trip complete';
    $('tour-note').textContent=!goal?(t.id==='drive'?'Explore any road':'Delivered'):t.near?'Stop here':Math.ceil(dist)+' m  ·  '+(t.n+1)+' of '+t.stops.length;
    const left=Math.max(0,Math.ceil(t.limit-t.time));
    $('tour-bonus').textContent=t.id==='cake'?'Tip  $'+Math.round(t.icing*40):
      t.limit?(left?(t.id==='photo'?'Sunset':'Bell')+'  '+Math.floor(left/60)+':'+String(left%60).padStart(2,'0'):'Finish for base pay'):t.studio?'Park by a marquee':'Altitude  '+Math.round(c.y)+' m';
    $('cake').style.transform='rotate('+t.lean+'deg)';
    if(!goal)return;
    ring.position.set(goal.x,goal.y+.124,goal.z);ring.visible=true;
    arrows.visible=true;arrows.count=0;
    // Anchor the pattern to the destination so it stays still as you drive over it.
    let remaining=path.reduce((v,b,i)=>i?v+Math.hypot(b.x-path[i-1].x,b.z-path[i-1].z):v,0)%9;
    for(let i=1;i<path.length&&arrows.count<16;i++){
      const a=path[i-1],b=path[i],dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);
      while(remaining<len&&arrows.count<16){
        const f=remaining/len,x=a.x+dx*f,z=a.z+dz*f,yaw=Math.atan2(dx,-dz);
        const grade=hillPose({x,z,y:a.y,yaw});
        dummy.position.set(x,grade.y+.105,z);dummy.rotation.set(grade.pitch,-yaw,grade.roll,'YXZ');dummy.updateMatrix();
        arrows.setMatrixAt(arrows.count++,dummy.matrix);remaining+=9;
      }
      remaining-=len;
    }
    arrows.instanceMatrix.needsUpdate=true;
  }};
}

const views=[
  [[321,33,-352],[359,16,-291]],[[407,46,-269],[441,46,-300]],[[495,81,-170],[10,12,-236]]
];
export function postcard(scene,renderer,t,name){
  const c=new T.PerspectiveCamera(55,1.6,.3,800),[eye,target]=views[t.photos.length];
  c.position.set(...eye);c.lookAt(...target);
  const buffer=new T.WebGLRenderTarget(512,320);buffer.texture.colorSpace=T.SRGBColorSpace;
  const pixels=new Uint8Array(512*320*4);
  renderer.setRenderTarget(buffer);renderer.render(scene,c);
  renderer.readRenderTargetPixels(buffer,0,0,512,320,pixels);
  renderer.setRenderTarget(null);buffer.dispose();
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=320;
  const ctx=canvas.getContext('2d'),img=ctx.createImageData(512,320);
  for(let j=0;j<320;j++)img.data.set(pixels.subarray(j*2048,(j+1)*2048),(319-j)*2048);
  ctx.putImageData(img,0,0);ctx.fillStyle='rgba(243,108,57,.16)';ctx.fillRect(0,0,512,320);
  ctx.fillStyle='#fff2d5';ctx.fillRect(0,276,512,44);ctx.fillStyle='#25504f';ctx.font='italic bold 24px Georgia';ctx.fillText(name,14,306);
  ctx.font='bold 14px sans-serif';ctx.fillText('PALOMA HEIGHTS   ✦   0'+t.n,322,305);
  t.photos.push(canvas.toDataURL('image/jpeg',.84));
  try{localStorage.setItem('golden-fare.photo.'+t.n,t.photos.at(-1));}catch{}
}
