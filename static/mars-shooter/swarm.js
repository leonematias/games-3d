import * as THREE from 'three';

// One compact model for the approach, the distant ranks and the fire front.
// Keep one draw for the body and one for each alternating set of four feet.
let swarmGeometry;
function buildSwarm(){
  const shell=[],legs=[[],[]];
  const dark=0x241e28,rust=0x8b4635,tip=0xcf9374;
  function ridge(list,color,end,path,n=5){
    list.push({base:new THREE.Color(color),tip:new THREE.Color(end),path,n});
  }
  // The plates overlap towards the tail. The long projecting brow and paired
  // tusks match the skinned creature when the camera passes the LOD threshold.
  ridge(shell,dark,rust,[[0,.53,-.7,0],[0,.53,-.37,.305,.243],[0,.54,.3,.38,.246],[0,.54,.93,0]],8);
  for(let i=0;i<3;i++){
    const z=i*.3-.28;
    ridge(shell,dark,rust,[[0,.58,z-.32,0],[0,.588,z,.385,.272],
      [0,.614,z+.21,.349,.227],[0,.789,z+.56,0]],8);
  }
  ridge(shell,dark,0x481d19,[[0,.537,-.35,.203],[0,.535,-.552,.263,.194],[0,.49,-.708,.18,.105],[0,.415,-.761,0]],8);
  for(const s of [-1,1]){
    ridge(shell,dark,tip,[[s*.153,.645,-.21,.09],[s*.181,.729,-.42,.164,.109],
      [s*.115,.691,-.631,.145,.079],[s*.017,.56,-.816,0]],6);
    ridge(shell,rust,tip,[[s*.124,.419,-.48,.074],[s*.268,.381,-.68,.103],
      [s*.274,.35,-.901,.054],[s*.141,.415,-1.021,0]]);
    ridge(shell,dark,tip,[[s*.095,.431,-.608,.077],[s*.105,.29,-.795,.065],[s*.036,.228,-.896,0]]);
    for(const x of [.089,.198]){
      ridge(shell,0xff4900,0xffad40,[[s*x,.593,-.569,0],[s*x,.593,-.658,.055,.042],[s*x,.593,-.719,0]],5);
      shell.at(-1).base.multiplyScalar(5);shell.at(-1).tip.multiplyScalar(6);
    }
    for(let j=0;j<4;j++){
      const list=legs[(j+(s===1?1:0))%2],z=(j-1.5)*.28,x=s*(j===0||j===3?.704:.864);
      const y=.887-j*.019;
      ridge(list,dark,rust,[[s*.138,.49,z,.079],[s*.356,.565,z,.103],
        [x,y,z*1.54,.072],[x*1.25,y+.148,z*1.72,0]]);
      ridge(list,dark,tip,[[x*.974,y-.04,z*1.48,.083],[x*1.125,y-.146,z*1.75,.077],
        [x*1.427,.143,z*2.12,.036],[x*1.554,.012,z*2.365,0]]);
    }
  }
  // Put each front leg first so a damaged batch can skip its triangles.
  legs[1].unshift(...legs[1].splice(4,2));
  return [shell,...legs].map(parts=>{
    const position=[],color=[],indices=[];
    let front=0;
    for(const [index,{base,tip,path,n}] of parts.entries()){
      if(index===2)front=indices.length;
      const points=path.map(([x,y,z])=>new THREE.Vector3(x,y,z));
      const start=position.length/3;
      for(let k=0;k<path.length;k++){
        const dir=points[Math.min(k+1,path.length-1)].clone().sub(points[Math.max(0,k-1)]).normalize();
        const u=new THREE.Vector3(1,0,0).projectOnPlane(dir).normalize(),v=dir.clone().cross(u);
        const [,,,w,h=w]=path[k];
        for(let a=0;a<n;a++){
          const angle=a*2*Math.PI/n;
          position.push(...points[k].clone().addScaledVector(u,w*Math.cos(angle)).addScaledVector(v,h*Math.sin(angle)));
          color.push(...base.clone().lerp(tip,(k/(path.length-1))**2));
          if(k===path.length-1)continue;
          const b=start+k*n,i=b+a,j=b+(a+1)%n;
          if(w)indices.push(i,j,i+n);
          if(path[k+1][3])indices.push(j,j+n,i+n);
        }
      }
    }
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(position,3));
    geo.setAttribute('color',new THREE.Float32BufferAttribute(color,3));
    geo.userData.front=front;
    geo.setIndex(indices);geo.computeVertexNormals();
    return geo;
  });
}

export function looseLeg(){
  swarmGeometry??=buildSwarm();
  const geo=swarmGeometry[1].clone();
  geo.setDrawRange(0,geo.userData.front);
  return geo.translate(.64,-.54,.7);
}

export function createSwarm(scene,capacity,injuries=false){
  const pose=new THREE.Object3D(),matrix=new THREE.Matrix4();
  const mat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.42,metalness:.26});
  swarmGeometry??=buildSwarm();
  const batch=geo=>{
    const mesh=new THREE.InstancedMesh(geo,mat,capacity);
    mesh.frustumCulled=false;mesh.count=0;mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);scene.add(mesh);return mesh;
  };
  const batches=swarmGeometry.map(batch);
  if(injuries)for(const original of swarmGeometry.slice(1)){
    const geo=original.clone();
    geo.setDrawRange(geo.userData.front,geo.index.count-geo.userData.front);
    batches.push(batch(geo));
  }
  function draw(bugs,time){
    for(const m of batches)m.count=0;
    for(const e of bugs){
      if(!e.instanced||e.detailed||e.hp<=0||!e.active)continue;
      e.root.updateMatrix();
      const phase=time*13+e.index*1.7;
      pose.position.set(0,.029*Math.cos(2*phase),0);
      pose.rotation.set(.034*Math.cos(2*phase),0,.045*Math.sin(phase));
      pose.updateMatrix();
      const i=batches[0].count++;
      batches[0].setMatrixAt(i,matrix.multiplyMatrices(e.root.matrix,pose.matrix));
      for(let k=1;k<=2;k++){
        const swing=phase+k*Math.PI;
        pose.position.set(0,.122*Math.max(0,Math.cos(swing)),.118*Math.sin(swing));
        pose.rotation.set(0,0,0);pose.updateMatrix();
        const group=batches[injuries&&e.lostLegs>=k?k+2:k];
        group.setMatrixAt(group.count++,matrix.multiplyMatrices(e.root.matrix,pose.matrix));
      }
      if(e.tint)for(const m of batches)m.setColorAt(i,e.tint);
    }
    for(const m of batches){m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true;}
  }
  function make(type,index){
    const root=new THREE.Object3D(),scale=type==='medium'?1.3:1;root.scale.setScalar(scale);
    const aimPoint=()=>new THREE.Vector3(0,.62,0).multiplyScalar(scale).applyQuaternion(root.quaternion).add(root.position);
    return {root,index,type,name:type==='medium'?'Obsidian Reaver':'Cinder Skitter',instanced:true,span:2.65*scale,hitRadius:.61*scale,feet:[],aimPoint,hitPoints:()=>[aimPoint()],hp:type==='medium'?36:12};
  }
  return {draw,make};
}
