import * as THREE from 'three';
import {MODULE_BUILDERS} from '../mars/base.js';

// Physical cover: the same boxes stop walking, bullets, flame, slime and grenades.
export function buildColony(scene,terrain,environment){
 const obstacles=[],turrets=[],root=new THREE.Group();root.name='AresColony';scene.add(root);
 const steel=new THREE.MeshStandardMaterial({color:0x697575,metalness:.55,roughness:.54,envMap:environment,envMapIntensity:.45});
 const dark=new THREE.MeshStandardMaterial({color:0x26343b,metalness:.6,roughness:.4}),sand=new THREE.MeshStandardMaterial({color:0x9c8170,roughness:.9});
 const amber=new THREE.MeshStandardMaterial({color:0xffc169,emissive:0xff8a32,emissiveIntensity:1.5});
 function box(w,h,d,x,z,material=steel,y=0){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material);m.position.set(x,terrain.heightAt(x,z)+h/2+y,z);m.castShadow=true;m.receiveShadow=true;root.add(m);return m;}
 function block(w,h,d,x,z,kind='wall'){const floor=terrain.heightAt(x,z);obstacles.push({minX:x-w/2,maxX:x+w/2,minZ:z-d/2,maxZ:z+d/2,minY:floor,maxY:floor+h,kind});}
 function wall(w,d,x,z){box(w,2.6,d,x,z);block(w,2.6,d,x,z);box(w+.2,.16,d+.2,x,z,dark,2.6);for(let i=-1;i<=1;i++){const px=x+(w>d?i*w*.4:0),pz=z+(d>w?i*d*.4:0);box(.5,2.95,.5,px,pz,dark);box(.34,.13,.34,px,pz,amber,2.95);}for(let i=-3;i<=3;i++)box(w>d?.5:.05,.18,w>d?.05:.5,x+(w>d?i*2:Math.sign(x)*.61),z+(d>w?i*2:Math.sign(z)*.61),amber,1.1);}
 wall(14,1.2,0,-14);wall(14,1.2,0,14);wall(1.2,14,-14,0);wall(1.2,14,14,0);
 // Cardinal barricades leave broad diagonal approaches for the siege beast.
 for(const [x,z,w,d] of [[-8,0,1,5],[8,0,1,5],[0,8,5,1],[0,-8,5,1]]){box(w,1.95,d,x,z,sand);box(w+.1,.12,d+.1,x,z,dark,1.95);block(w,1.95,d,x,z);}
 const core=new THREE.Group();core.name='ColonyReactor';core.position.y=terrain.heightAt(0,0);root.add(core);
 const tower=MODULE_BUILDERS.comms_tower();tower.scale.setScalar(1.35);core.add(tower);
 box(5,.4,5,0,0,dark);block(5,5.5,5,0,0,'core');
 const reactor=new THREE.Mesh(new THREE.CylinderGeometry(1.35,1.7,2.4,16),new THREE.MeshStandardMaterial({color:0x4d9097,emissive:0x47cecb,emissiveIntensity:.65,metalness:.65,roughness:.28}));reactor.position.set(0,1.6,0);core.add(reactor);
 const halo=new THREE.Mesh(new THREE.TorusGeometry(2.1,.055,8,64),amber);halo.rotation.x=Math.PI/2;halo.position.y=.5;core.add(halo);
 for(const [type,x,z,scale] of [['lab_dome',-23,5,1.1],['medical_bay',23,-4,1],['solar_array',-25,-11,1],['solar_array',25,13,1]]){
  const m=MODULE_BUILDERS[type]();m.position.set(x,terrain.heightAt(x,z),z);m.scale.setScalar(scale);root.add(m);
  m.updateMatrixWorld(true);const b=new THREE.Box3().setFromObject(m);obstacles.push({minX:b.min.x,maxX:b.max.x,minZ:b.min.z,maxZ:b.max.z,minY:b.min.y,maxY:b.max.y,kind:'building'});
 }
 // Four wall-mounted sentries cover the gates and courtyard.
 for(const [x,z] of [[0,14],[14,0],[0,-14],[-14,0]]){
  box(1.4,.3,1.4,x,z,dark,2.7);
  const pivot=new THREE.Group();pivot.position.set(x,terrain.heightAt(x,z)+3.3,z);root.add(pivot);
  const receiver=new THREE.Mesh(new THREE.BoxGeometry(.9,.65,1.2),steel);pivot.add(receiver);
  for(const side of [-1,1]){const barrel=new THREE.Mesh(new THREE.CylinderGeometry(.085,.085,1.4,12),dark);barrel.rotation.x=Math.PI/2;barrel.position.set(side*.23,0,-1);pivot.add(barrel);}
  const muzzle=new THREE.Object3D();muzzle.position.z=-1.7;pivot.add(muzzle);turrets.push({pivot,muzzle,cooldown:0});
 }
 const c=document.createElement('canvas');c.width=512;c.height=128;const ctx=c.getContext('2d');ctx.fillStyle='#15282f';ctx.fillRect(0,0,512,128);ctx.fillStyle='#f5c88e';ctx.font='bold 40px monospace';ctx.textAlign='center';ctx.fillText('ARES / LAST BASTION',256,60);ctx.font='20px monospace';ctx.fillText('REACTOR DISTRICT · 04',256,99);const map=new THREE.CanvasTexture(c);map.colorSpace=THREE.SRGBColorSpace;
 const sign=new THREE.Mesh(new THREE.PlaneGeometry(5,1.25),new THREE.MeshBasicMaterial({map,side:THREE.DoubleSide}));sign.position.set(0,terrain.heightAt(0,14)+3.7,14.65);root.add(sign);
 function solidAt(p,r=0){return obstacles.find(b=>p.x>=b.minX-r&&p.x<=b.maxX+r&&p.z>=b.minZ-r&&p.z<=b.maxZ+r&&p.y>=b.minY-r&&p.y<=b.maxY+r);}
 function walkable(x,z,r=.4){return Math.abs(x)<57-r&&Math.abs(z)<57-r&&!obstacles.some(b=>x>b.minX-r&&x<b.maxX+r&&z>b.minZ-r&&z<b.maxZ+r);}
 // Cached occupancy grids, A* paths with no diagonal corner cutting.
 const grids=new Map(),N=57,step=2,half=56;
 function findPath(from,to,radius=.7){
  radius=Math.round(radius*2)/2;let grid=grids.get(radius);if(!grid){grid=new Uint8Array(N*N);for(let z=0;z<N;z++)for(let x=0;x<N;x++)grid[z*N+x]=walkable(x*step-half,z*step-half,radius)?1:0;grids.set(radius,grid);}
  const cell=p=>[Math.max(0,Math.min(N-1,Math.round((p.x+half)/step))),Math.max(0,Math.min(N-1,Math.round((p.z+half)/step)))];
  function free(p){const [x,z]=cell(p);for(let r=0;r<8;r++)for(let dz=-r;dz<=r;dz++)for(let dx=-r;dx<=r;dx++){const a=x+dx,b=z+dz;if(a>=0&&a<N&&b>=0&&b<N&&grid[b*N+a])return b*N+a;}return -1;}
  const start=free(from),goal=free(to);if(start<0||goal<0)return [];
  const open=[start],closed=new Uint8Array(N*N),cost=new Float32Array(N*N).fill(Infinity),parent=new Int32Array(N*N).fill(-1);cost[start]=0;
  const heuristic=k=>Math.hypot(k%N-goal%N,Math.floor(k/N)-Math.floor(goal/N));let found=false;
  while(open.length){let best=0;for(let i=1;i<open.length;i++)if(cost[open[i]]+heuristic(open[i])<cost[open[best]]+heuristic(open[best]))best=i;const k=open.splice(best,1)[0];if(k===goal){found=true;break;}if(closed[k])continue;closed[k]=1;const x=k%N,z=Math.floor(k/N);
   for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]]){const a=x+dx,b=z+dz,j=b*N+a;if(a<0||a>=N||b<0||b>=N||!grid[j]||closed[j])continue;if(dx&&dz&&(!grid[z*N+a]||!grid[b*N+x]))continue;const next=cost[k]+Math.hypot(dx,dz);if(next<cost[j]){cost[j]=next;parent[j]=k;open.push(j);}}
  }
  if(!found)return [];const path=[];for(let k=goal;k!==start&&k>=0;k=parent[k])path.push({x:(k%N)*step-half,z:Math.floor(k/N)*step-half});return path.reverse();
 }
 root.traverse(n=>{if(n.isMesh)for(const m of [n.material].flat())if(m.isMeshStandardMaterial){m.envMap=environment;m.envMapIntensity=.5;}});
 return {root,obstacles,turrets,core,reactor,solidAt,walkable,findPath,corePosition:new THREE.Vector3(0,terrain.heightAt(0,0)+1.5,0)};
}
