import * as T from 'three';

// Static plantations live in small spatial cells. Only the visible subset
// is packed into draw buffers, one per shape, independent of map area.
export const horizon=57;
const width=6,far=52,bins=1024,steps=bins/(Math.PI*2);
function range(k){
  if(k>=15&&k<=17)return 19; // fallen twigs, stones and leaves
  if(k===0||k===4||k===18)return far;
  if(k===1||k===5)return 39;
  return 30;
}
function cellKey(x,z){return x+','+z;}

export function plantation(scene,batches,shapes,materials,fade=false){
  const cells=new Map(),packed=[],draws=new Map();
  // Keep the CPU cut beyond the fade. Each shape supplies one constant
  // attribute because meshes with different ranges share a material.
  const limits=shapes.map((geometry,k)=>{
    const limit=geometry.userData.range||range(k);
    if(!fade)return limit;
    // Short details retract at their roots. The outer canopy blends into
    // the sky instead. Only the middle tiers need partial pixel coverage.
    const end=limit===19?19:limit>=46?horizon:limit+Math.ceil(limit*.14);
    const transition=end===19||end===horizon?0:end;
    geometry.setAttribute('fadeEnd',new T.BufferAttribute(
      new Float32Array(geometry.attributes.position.count).fill(transition),1));
    return end;
  });
  const box=new T.Box3();
  for(const {k,items} of batches.values()){
    const geometry=shapes[k];
    if(!geometry.boundingBox)geometry.computeBoundingBox();
    for(const [m,c] of items){
      const e=m.elements;
      const key=cellKey(Math.floor(e[12]/width),Math.floor(e[14]/width));
      if(!cells.has(key))cells.set(key,{groups:new Map(),cores:[]});
      const cell=cells.get(key);
      if(!cell.groups.has(k))cell.groups.set(k,{k,limit:limits[k],
        box:new T.Box3(),matrices:[],colors:[],bounds:[]});
      const group=cell.groups.get(k);
      box.copy(geometry.boundingBox).applyMatrix4(m);
      // Include wind, flex and the pulse from a passing tyrannosaur.
      const moving=!!geometry.attributes.flex&&k!==15;
      if(moving)box.expandByScalar(Math.min(1.55,.48*Math.hypot(e[4],e[5],e[6])));
      group.box.union(box);
      const {min,max}=box;
      group.bounds.push((min.x+max.x)/2,(min.z+max.z)/2,Math.hypot(max.x-min.x,max.z-min.z)/2,max.y);
      group.matrices.push(...e);group.colors.push(c.r,c.g,c.b);
      if(k===0&&e[5]>12){
        // Only a narrow solid core of the lower trunk can block vision.
        // Shrink for taper, lean, wind and movement between updates.
        const r=.59*Math.hypot(e[0],e[2],e[1])-1.85*Math.hypot(e[4],e[6])/e[5]-.14;
        if(r>.08)cell.cores.push([e[12]+.1*e[0]+1.5*e[4]/e[5],e[14]+.1*e[2]+1.5*e[6]/e[5],r]);
      }
    }
  }
  for(const cell of cells.values()){
    cell.groups=[...cell.groups.values()];
    for(const g of cell.groups){
      g.matrices=new Float32Array(g.matrices);
      g.colors=new Float32Array(g.colors);
      g.bounds=new Float32Array(g.bounds);
    }
    packed.push(cell);
  }

  // Additional planted sectors can share the same source arrays. Grid
  // translations must be multiples of the cell width.
  const index=new Map();
  function place(dx,dz){
    for(const cell of packed){
      const a=cell.groups[0].matrices;
      const key=cellKey(Math.floor((a[12]+dx)/width),Math.floor((a[14]+dz)/width));
      if(!index.has(key))index.set(key,[]);
      index.get(key).push({cell,dx,dz});
    }
  }
  place(0,0);
  const frustum=new T.Frustum(),vp=new T.Matrix4(),look=new T.Vector3(),last=new T.Vector3();
  const origin=new T.Vector3(Infinity,0,0),depth=new Float32Array(bins);
  const nearby=[],white=new T.Color();
  let aspect=0,fov=0;
  const stats={cells:0,hidden:0,instances:0};
  scene.userData.forest=stats;
  function blocked(x,z,r){
    const d=Math.sqrt(x*x+z*z);
    if(d<r+3)return false;
    const a=Math.atan2(z,x)*steps,h=Math.asin(r/d)*steps;
    for(let i=Math.floor(a-h),end=Math.ceil(a+h);i<=end;i++)
      if(depth[i&(bins-1)]>=d-r)return false;
    return true;
  }
  function allocation(k,count){
    const old=draws.get(k);
    if(old&&old.instanceMatrix.count>=count)return old;
    const mesh=new T.InstancedMesh(shapes[k],materials[k],2**Math.ceil(Math.log2(Math.max(count,64))));
    mesh.frustumCulled=false;
    mesh.userData.tile=k;
    mesh.receiveShadow=k>=15&&k<=17;
    mesh.renderOrder=materials[k].isMeshBasicMaterial?1:0;
    mesh.setColorAt(0,white);
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.instanceColor.setUsage(T.DynamicDrawUsage);
    mesh.count=0;
    if(old){
      mesh.count=old.count;
      mesh.instanceMatrix.array.set(old.instanceMatrix.array);
      mesh.instanceColor.array.set(old.instanceColor.array);
      scene.remove(old);old.dispose();
    }
    scene.add(mesh);draws.set(k,mesh);
    return mesh;
  }
  function update(camera){
    camera.getWorldDirection(look);
    if(aspect===camera.aspect&&fov===camera.fov&&origin.distanceToSquared(camera.position)<.008&&look.dot(last)>.9996)return;
    origin.copy(camera.position);last.copy(look);aspect=camera.aspect;fov=camera.fov;
    frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    for(const mesh of draws.values())mesh.count=0;
    const {x,z}=origin;
    nearby.length=0;depth.fill(Infinity);
    // A bounded lookup even if the level has thousands of sectors.
    for(let j=Math.floor((z-far-9)/width);j<=(z+far+9)/width;j++)
      for(let i=Math.floor((x-far-9)/width);i<=(x+far+9)/width;i++){
        const bucket=index.get(cellKey(i,j));
        if(!bucket)continue;
        for(const entry of bucket){
          nearby.push(entry);
          const {cell,dx,dz}=entry;
          for(const [cx,cz,r] of cell.cores){
            const u=cx+dx-x,v=cz+dz-z,d=Math.sqrt(u*u+v*v);
            if(d<r+.1||d>33)continue;
            const a=Math.atan2(v,u)*steps,h=Math.asin(r/d)*steps;
            for(let n=Math.ceil(a-h),end=Math.floor(a+h);n<end;n++){
              const slot=n&(bins-1);
              depth[slot]=Math.min(depth[slot],d+r);
            }
          }
        }
      }
    stats.cells=nearby.length;stats.hidden=stats.instances=0;
    for(const {cell,dx,dz} of nearby){
      for(const g of cell.groups){
        const {k,matrices,colors,bounds}=g;
        box.copy(g.box);
        box.min.x+=dx;box.max.x+=dx;box.min.z+=dz;box.max.z+=dz;
        const distance=box.distanceToPoint(origin);
        if(distance>g.limit||!frustum.intersectsBox(box.expandByScalar(.32+distance*.055)))continue;
        const mesh=allocation(k,(draws.get(k)?.count||0)+colors.length/3);
        const m=mesh.instanceMatrix.array,c=mesh.instanceColor.array;
        for(let i=0;i<colors.length/3;i++){
          const b=i*4;
          const u=bounds[b]+dx-x,v=bounds[b+1]+dz-z;
          // Skip distant members of a cell even if its near edge is visible.
          if(fade&&u*u+v*v>(g.limit+bounds[b+2])**2)continue;
          if(bounds[b+3]<2.95&&blocked(u,v,bounds[b+2])){
            stats.hidden++;continue;
          }
          const j=mesh.count++;
          for(let f=0;f<16;f++)m[j*16+f]=matrices[i*16+f];
          m[j*16+12]+=dx;m[j*16+14]+=dz;
          // Retract small trail details into their anchor before their
          // parent cell drops out. Never scale trunks or hanging vines.
          if(g.limit===19){
            const scale=1-T.MathUtils.smoothstep(Math.hypot(u,v),14,18.9);
            if(!scale){mesh.count--;continue;}
            for(let f=0;f<12;f++)m[j*16+f]*=scale;
          }
          for(let f=0;f<3;f++)c[j*3+f]=colors[i*3+f];
        }
      }
    }
    for(const mesh of draws.values()){
      mesh.visible=mesh.count>0;
      if(!mesh.visible)continue;
      stats.instances+=mesh.count;
      for(const a of [mesh.instanceMatrix,mesh.instanceColor]){
        a.updateRange.count=mesh.count*a.itemSize;
        a.needsUpdate=true;
      }
    }
  }
  // The simulation stops at the maze boundary. For the visible arrow,
  // intersect the actual bark in just the neighbouring plantation cells.
  const bole=new T.Mesh(shapes[0],materials[0]);
  function barkHit(b,y){
    const dx=Math.sin(b.yaw),dz=-Math.cos(b.yaw),back=Math.min(2.5,b.travel);
    const ray=new T.Raycaster(new T.Vector3(b.x-back*dx,y,b.z-back*dz),
      new T.Vector3(dx,0,dz),0,back+3.8);
    let hit;
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
      const key=cellKey(Math.floor(b.x/width)+i,Math.floor(b.z/width)+j);
      for(const plot of index.get(key)||[]){
        const trunks=plot.cell.groups.find(g=>g.k===0);
        if(!trunks)continue;
        const data=trunks.matrices;
        for(let k=0;k<data.length;k+=16){
          const x=data[k+12]+plot.dx,z=data[k+14]+plot.dz;
          if((x-b.x)**2+(z-b.z)**2>36)continue;
          bole.matrixWorld.fromArray(data,k);
          bole.matrixWorld.elements[12]=x;bole.matrixWorld.elements[14]=z;
          const contact=ray.intersectObject(bole,false)[0];
          if(contact){hit=contact.point;ray.far=contact.distance;}
        }
      }
    }
    return hit;
  }
  return {place,update,barkHit};
}
