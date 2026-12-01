import * as T from 'three';

// Keep the original material batches. Pack visible street cells into the front
// of each instance buffer; append off-camera cells that can still cast shadows.
const registries=new WeakMap();
export function cityVisibility(scene){
  if(registries.has(scene))return registries.get(scene);
  const batches=[],trees=[],eye=new T.Frustum(),clip=new T.Matrix4(),matrix=new T.Matrix4(),box=new T.Box3();
  let sun;
  const old=scene.onBeforeRender;
  scene.onBeforeRender=function(renderer,scene,camera,target){
    old.call(this,renderer,scene,camera,target);
    sun??=scene.children.find(o=>o.isDirectionalLight&&o.castShadow);
    if(sun)sun.shadow.updateMatrices(sun);
    eye.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    for(const t of trees){
      const dx=Math.max(0,t.box.min.x-camera.position.x,camera.position.x-t.box.max.x);
      const dz=Math.max(0,t.box.min.z-camera.position.z,camera.position.z-t.box.max.z);
      const limit=t.full.castShadow?49:40;
      t.full.castShadow=dx*dx+dz*dz<limit*limit;
      t.proxy.visible=t.full.visible&&!t.full.castShadow&&!!sun?.shadow.getFrustum().intersectsBox(t.box);
    }
    for(const batch of batches){
      const o=batch.mesh;if(!o.visible)continue;
      let changed=false;
      for(const cell of batch.cells){
        const pass=eye.intersectsBox(cell.box)?1:o.castShadow&&sun?.shadow.getFrustum().intersectsBox(cell.box)?2:0;
        if(pass!==cell.pass){cell.pass=pass;changed=true;}
      }
      if(!changed)continue;
      let n=0;
      for(const pass of [1,2]){
        for(const c of batch.cells)if(c.pass===pass){
          o.instanceMatrix.array.set(c.matrices,n*16);
          if(c.colors)o.instanceColor.array.set(c.colors,n*3);
          n+=c.matrices.length/16;
        }
        if(pass===1)batch.colorCount=n;
      }
      o.count=batch.total=n;
      o.instanceMatrix.needsUpdate=true;if(o.instanceColor)o.instanceColor.needsUpdate=true;
    }
  };

  function register(mesh){
    const g=mesh.geometry,faces=(g.index?.count??g.attributes.position.count)/3;
    if(mesh.count<6||mesh.count*faces<1400)return;
    if(!g.boundingBox)g.computeBoundingBox();
    const groups=new Map();
    for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,matrix);const e=matrix.elements,key=Math.floor(e[12]/48)+','+Math.floor(e[14]/48);
      if(!groups.has(key))groups.set(key,{box:new T.Box3(),indices:[],pass:-1});
      const cell=groups.get(key);cell.indices.push(i);cell.box.union(box.copy(g.boundingBox).applyMatrix4(matrix));
    }
    if(groups.size<2)return;
    const copy=(attribute,indices,size)=>{
      const data=new Float32Array(indices.length*size);
      indices.forEach((i,j)=>data.set(attribute.array.subarray(i*size,(i+1)*size),j*size));
      return data;
    };
    const cells=[...groups.values()];
    for(const cell of cells){
      cell.matrices=copy(mesh.instanceMatrix,cell.indices,16);
      if(mesh.instanceColor)cell.colors=copy(mesh.instanceColor,cell.indices,3);
      delete cell.indices;
    }
    const batch={mesh,cells,colorCount:mesh.count,total:mesh.count};
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    if(mesh.instanceColor)mesh.instanceColor.setUsage(T.DynamicDrawUsage);
    mesh.onBeforeRender=()=>{mesh.count=batch.colorCount;};
    mesh.onAfterRender=()=>{mesh.count=batch.total;};
    batches.push(batch);
  }

  function treeShadows(full){
    const g=full.geometry;
    if(!g.userData.streetTree||!full.castShadow)return false;
    const reduced=shadowCanopy(g);if(!reduced)return false;
    const proxy=new T.InstancedMesh(reduced,full.material,full.count);
    proxy.instanceMatrix=full.instanceMatrix;proxy.instanceColor=full.instanceColor;
    proxy.boundingSphere=full.boundingSphere.clone();
    proxy.name='Distant tree shadow';proxy.castShadow=true;proxy.visible=false;
    // The sun draws the sparse canopy; the color pass always draws the original leaves.
    proxy.onBeforeRender=()=>{proxy.count=0;};proxy.onAfterRender=()=>{proxy.count=full.count;};
    full.computeBoundingBox();scene.add(proxy);trees.push({full,proxy,box:full.boundingBox});
    return true;
  }
  const registry={add(mesh){if(!treeShadows(mesh))register(mesh);}};
  registries.set(scene,registry);return registry;
}
const canopies=new WeakMap();
function shadowCanopy(g){
  if(canopies.has(g))return canopies.get(g);
  const p=g.attributes.position,ix=g.index?.array,n=ix?.length??p.count;
  if(n<450){canopies.set(g,null);return null;}
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),indices=[];
  const shadow=new T.BufferGeometry();
  for(const key of ['position','normal','uv'])if(g.attributes[key])shadow.setAttribute(key,g.attributes[key]);
  // Keep the large leaf cards, trunk faces and branch outlines. Work in
  // consecutive triangle pairs so a rectangular card keeps both halves.
  for(const group of g.groups.length?g.groups:[{start:0,count:n,materialIndex:0}]){
    const pairs=[];
    for(let at=group.start;at<group.start+group.count;at+=6){
      let area=0;const end=Math.min(at+6,group.start+group.count);
      for(let k=at;k<end;k+=3){
        a.fromBufferAttribute(p,ix?ix[k]:k);b.fromBufferAttribute(p,ix?ix[k+1]:k+1);c.fromBufferAttribute(p,ix?ix[k+2]:k+2);
        area+=b.sub(a).cross(c.sub(a)).lengthSq();
      }
      pairs.push({at,end,area});
    }
    const start=indices.length;
    pairs.sort((a,b)=>b.area-a.area);
    for(const pair of pairs.slice(0,Math.ceil(pairs.length*.46)))for(let i=pair.at;i<pair.end;i++)indices.push(ix?ix[i]:i);
    shadow.addGroup(start,indices.length-start,group.materialIndex);
  }
  shadow.setIndex(indices);shadow.boundingSphere=g.boundingSphere;canopies.set(g,shadow);return shadow;
}
