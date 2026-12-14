import * as T from 'three';

// Old impacts and eroded cuts outside the walls. Do this before building the
// mesh, so a creature's feet and shadows sample the same relief as the camera.
export function carveBasin(level,heights){
  const {size,resolution,maxHeight}=level,half=(resolution-1)/2;
  const pits=[[-8,-38,3.8],[10,-31,3],[15,-48,5],[-16,-52,4],[1,-66,6]];
  for(let i=0;i<heights.length;i++){
    const x=(i%resolution-half)*size/(2*half),z=(Math.floor(i/resolution)-half)*size/(2*half);
    const r=Math.max(Math.abs(x),Math.abs(z));
    if(r<24)continue;
    const warp=Math.sin(x*.78+z*.19)+Math.sin(z*.9+x*.3);
    const ridges=Math.sin(x*.27+z*.18)+Math.cos(z*.31-x*.1)+.45*Math.sin(x*.8+z*.44);
    const ridge=z<-24?Math.max(Math.abs(x)*1.6,-z-76):r;
    let h=5+T.MathUtils.smoothstep(ridge,54,86)*(2.6+1.5*ridges+.33*warp);
    h+=T.MathUtils.smoothstep(r,24,39)*(.084*ridges+.046*warp+.025*Math.sin(z*4+x*2));
    const u=Math.abs(z)>Math.abs(x)?-x*Math.sign(z):z*Math.sign(x);
    for(const [a,b,w] of pits){
      const q=Math.hypot(u-a,r+b)/w+warp*.044;
      h+=.29*Math.exp(-((q-1)**2)*19)-.35*Math.max(0,1-q*q);
    }
    const cut=Math.abs(r-41-u*.24+.3*warp);
    h+=T.MathUtils.smoothstep(Math.abs(u),6,15)*(.25*Math.exp(-((cut-1.7)**2))-.52*Math.exp(-cut*cut));
    if(z<-88){
      h-=.74*Math.exp(-((z+110)**2)/2.8);
      h+=.16*Math.sin(x*1.5)*Math.sin(z*.34);
    }
    heights[i]=h/maxHeight;
  }
}

export function rubble(world,soil){
  const {terrain}=world;
  let seed=4957;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const mat=new T.MeshStandardMaterial({map:soil,bumpMap:soil,bumpScale:.13,roughness:.87});
  // Fracture three different blocks along shallow bedding planes. Their UVs
  // follow the stone, so even the exposed undersides carry fine sediment.
  for(let k=0;k<3;k++){
    const geometry=new T.IcosahedronGeometry(1,k===2?1:3),{position,uv}=geometry.attributes;
    for(let i=0;i<position.count;i++){
      const x=position.getX(i),y=position.getY(i),z=position.getZ(i);
      const vein=.14*Math.sin(8*x+2*z+k)+.086*Math.sin(15*z-6*y+2*k);
      const cap=Math.min(.71+vein*.55+x*.123,y+vein+.07*Math.sin(y*14));
      position.setXYZ(i,x*(1+vein)+.12*y,cap,z*(1+vein*.74));
      uv.setXY(i,x*.23+y*.118,z*.24+.23*y);
    }
    geometry.computeVertexNormals();
    const rocks=new T.InstancedMesh(geometry,mat,[180,530,2300][k]),pose=new T.Object3D();
    const tone=new T.Color();
    for(let i=0;i<rocks.count;i++){
      const a=rand()*Math.PI*2,r=26+rand()*(Math.cos(a)<-.6?115:59);
      const x=r*Math.sin(a),z=r*Math.cos(a);
      const size=(.23+.77*rand()**2)*(k===2?.148:k===1?.48:r>57&&Math.abs(x)>20?2.5:1.02);
      pose.position.set(x,terrain.heightAt(x,z)-size*.098,z);
      pose.rotation.set(rand()*.36,rand()*6.28,rand()*.27-.135);
      pose.scale.set(size*(.77+rand()*.88),size*(.28+rand()*.51),size);
      pose.updateMatrix();rocks.setMatrixAt(i,pose.matrix);
      rocks.setColorAt(i,tone.setHex(i%4?0xb2a3a0:0x968d88).multiplyScalar(.45+rand()*.73));
    }
    rocks.castShadow=k<2;rocks.receiveShadow=true;terrain.group.add(rocks);
  }
}
