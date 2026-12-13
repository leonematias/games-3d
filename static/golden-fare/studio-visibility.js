import * as T from 'three';

// Full-height partitions occupy only four distinct planes on each axis.
// Merge touching solid spans once, then project a whole object onto each plane
// just once. An actual doorway always splits the spans.
export function studioOccluders(walls){
  const axes=[new Map(),new Map()];
  for(const w of walls){
    const alongX=w.w>=w.d,groups=axes[alongX?1:0];
    const plane=alongX?w.z:w.x,center=alongX?w.x:w.z,half=(alongX?w.w:w.d)/2;
    if(!groups.has(plane))groups.set(plane,[]);
    groups.get(plane).push([center-half,center+half]);
  }
  const planes=axes.map(groups=>Array.from(groups,([at,ranges])=>{
    const spans=[];
    for(const [lo,hi] of ranges.sort((a,b)=>a[0]-b[0])){
      const last=spans[spans.length-1];
      if(last&&lo<=last[1])last[1]=Math.max(last[1],hi);
      else spans.push([lo,hi]);
    }
    return {at,spans};
  }));
  function blocked(groups,eyeN,eyeT,near,far,low,high){
    for(const {at,spans} of groups){
      if(!((eyeN<at&&near>at)||(eyeN>at&&far<at)))continue;
      const t1=(at-eyeN)/(near-eyeN),t2=(at-eyeN)/(far-eyeN);
      const lo=eyeT+Math.min((low-eyeT)*t1,(low-eyeT)*t2);
      const hi=eyeT+Math.max((high-eyeT)*t1,(high-eyeT)*t2);
      for(const span of spans)if(lo>=span[0]+.035&&hi<=span[1]-.035)return true;
    }
    return false;
  }
  return (eye,box)=>
    blocked(planes[0],eye.x,eye.z,box.minX,box.maxX,box.minZ,box.maxZ)||
    blocked(planes[1],eye.z,eye.x,box.minZ,box.maxZ,box.minX,box.maxX);
}

// Keep the original material batches. Their vertex buffers stay immutable;
// only the list of submitted triangles changes on crossing a visibility boundary.
export function studioShellVisibility(group,hidden,guards,fixtures){
  group.name='Studio shell';
  const bins=new Map(),batches=[],small=[...fixtures];
  for(const mesh of group.children){
    const geo=mesh.geometry,material=mesh.material;
    if(!mesh.isMesh||geo.index||material.transparent||material.onBeforeCompile!==T.Material.prototype.onBeforeCompile)continue;
    const pos=geo.attributes.position;
    if(pos.count<900){
      geo.computeBoundingBox();
      const {min,max}=geo.boundingBox;
      if(min.y>=-.001&&max.y<=5){
        small.push({mesh,minX:min.x-.025,maxX:max.x+.025,minZ:min.z-.025,maxZ:max.z+.025});
      }
      continue;
    }
    const Index=pos.count<=65535?Uint16Array:Uint32Array;
    const all=new Index(pos.count);
    const runs=[];
    let previous,start=0;
    for(let i=0;i<pos.count;i+=3){
      all[i]=i;all[i+1]=i+1;all[i+2]=i+2;
      const minX=Math.min(pos.getX(i),pos.getX(i+1),pos.getX(i+2)),maxX=Math.max(pos.getX(i),pos.getX(i+1),pos.getX(i+2));
      const minZ=Math.min(pos.getZ(i),pos.getZ(i+1),pos.getZ(i+2)),maxZ=Math.max(pos.getZ(i),pos.getZ(i+1),pos.getZ(i+2));
      const minY=Math.min(pos.getY(i),pos.getY(i+1),pos.getY(i+2)),maxY=Math.max(pos.getY(i),pos.getY(i+1),pos.getY(i+2));
      let bin=null;
      if(minY>=-.001&&maxY<=5&&maxX-minX<=7&&maxZ-minZ<=7){
        const key=Math.floor(((minX+maxX)*.5+22)/4)+32*Math.floor(((minZ+maxZ)*.5+22)/4);
        bin=bins.get(key);
        if(!bin){
          bin={minX:Infinity,maxX:-Infinity,minZ:Infinity,maxZ:-Infinity,minY:Infinity,maxY:-Infinity,visible:true};
          bins.set(key,bin);
        }
        bin.minY=Math.min(bin.minY,minY-.03);bin.maxY=Math.max(bin.maxY,maxY+.03);
        bin.minX=Math.min(bin.minX,minX-.025);bin.maxX=Math.max(bin.maxX,maxX+.025);
        bin.minZ=Math.min(bin.minZ,minZ-.025);bin.maxZ=Math.max(bin.maxZ,maxZ+.025);
      }
      if(bin!==previous){
        if(i>start)runs.push({bin:previous,indices:all.subarray(start,i)});
        start=i;previous=bin;
      }
    }
    runs.push({bin:previous,indices:all.subarray(start)});
    if(!runs.some(run=>run.bin))continue;
    const index=new T.BufferAttribute(all.slice(),1).setUsage(T.DynamicDrawUsage);
    const touched=[...new Set(runs.map(run=>run.bin).filter(Boolean))];
    geo.setIndex(index);batches.push({geo,index,runs,touched});
  }
  for(const bin of bins.values()){
    bin.bounds=new T.Box3(new T.Vector3(bin.minX,bin.minY,bin.minZ),new T.Vector3(bin.maxX,bin.maxY,bin.maxZ));
  }
  const projection=new T.Matrix4(),last=new T.Matrix4(),frustum=new T.Frustum();
  const guardBox={minX:0,maxX:0,minZ:0,maxZ:0};
  return (_renderer,_scene,camera)=>{
    const eye=camera.position,withinWalls=eye.y>0&&eye.y<5;
    // The generous footprint encloses every patrol stride. Update it even if
    // the player holds still, so a guard reappears as they walk past a doorway.
    for(const guard of guards){
      const {x,z}=guard.position;
      guardBox.minX=x-1.25;guardBox.maxX=x+1.25;
      guardBox.minZ=z-1.25;guardBox.maxZ=z+1.25;
      guard.visible=!withinWalls||!hidden(eye,guardBox);
    }
    projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    if(last.equals(projection))return;
    last.copy(projection);frustum.setFromProjectionMatrix(projection);
    for(const item of small)item.mesh.visible=item.carried||!withinWalls||!hidden(eye,item);
    let changed=false;
    for(const bin of bins.values()){
      const visible=frustum.intersectsBox(bin.bounds)&&(!withinWalls||!hidden(eye,bin));
      bin.changed=visible!==bin.visible;
      if(bin.changed){bin.visible=visible;changed=true;}
    }
    if(!changed)return;
    for(const {geo,index,runs,touched} of batches){
      if(!touched.some(bin=>bin.changed))continue;
      let count=0;
      // Preserve original submission order, including coplanar trim seams.
      for(const {bin,indices} of runs){
        if(bin&&!bin.visible)continue;
        index.array.set(indices,count);count+=indices.length;
      }
      geo.setDrawRange(0,count);
      if(count){index.updateRange.offset=0;index.updateRange.count=count;index.needsUpdate=true;}
    }
  };
}
