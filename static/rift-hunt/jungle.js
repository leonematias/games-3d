import {meadow} from './meadow.js';
import * as T from 'three';
import {landscape} from './valley.js';
import {landmarks} from './landmarks.js';
import {watercourse} from './water.js';
import {disturbance} from './disturbance.js';
import {lighting,canopyWind,shadowHeight} from './light.js';
import {atmosphere} from './atmosphere.js';
import {plantation} from './visibility.js';
import {details,understory} from './details.js';

const groveHeight=(x,z)=>.16*Math.sin(.53*x+.2*z)+.13*Math.cos(.43*z-.2*x)+.035*Math.sin(x*1.5+z);
const tau=Math.PI*2;

export const sunSlope=new T.Vector2(.19,-.78);

function bole(roots) {
  // Winding tapered stems and fluted buttresses. The bottom rings are anchored.
  const rings=roots?[[-.06,.3],[0,.68],[.067,.89],[.16,.93],[.29,.82],[.46,.72],[.73,.43],[1,.07]]:
    [[-.04,1.4],[0,1.34],[.036,1.13],[.086,1],[.16,.9],[.28,.83],[.63,.69],[1,.38]];
  const v=[],uv=[],indices=[],segments=roots?9:20;
  rings.forEach(([y,r],j)=>{
    for(let i=0;i<=segments;i++) {
      const a=tau*i/segments;
      const flute=Math.cos(5*a+y*3);
      const radius=r*(1+.13*flute+.085*Math.sin(3*a-y)+
        (roots?.075:.24*Math.exp(-y*12))*Math.max(0,flute)**2+.045*Math.sin(8*a+y*11));
      v.push(radius*Math.sin(a)+(roots?0:Math.sin(7*y)*.26),y,
        radius*Math.cos(a)+(roots?1.79*(1-y)**4:y*y*1.5));
      uv.push(i/segments*(roots?1.16:2.4),y*(roots?1.92:7));
      const k=v.length/3-1;
      if(i&&j) indices.push(k-segments-2,k-segments-1,k,k-segments-2,k,k-1);
    }
  });
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(v,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(indices);g.computeVertexNormals();
  // Join the lighting normals across the wrap in the bark UVs.
  const n=g.attributes.normal,p=new T.Vector3(),q=p.clone();
  for(let i=0;i<n.count;i+=segments+1){
    p.fromBufferAttribute(n,i).add(q.fromBufferAttribute(n,i+segments)).normalize();
    n.setXYZ(i,p.x,p.y,p.z);n.setXYZ(i+segments,p.x,p.y,p.z);
  }
  return g;
}

function foliage(tile,frond=false,hanging=false) {
  const g=new T.PlaneGeometry(1,1,2,frond?5:2);
  g.translate(0,hanging?-.5:.5,0);
  const {uv,position}=g.attributes;
  const flex=new Float32Array(uv.count);
  for(let i=0;i<uv.count;i++) {
    const u=uv.getX(i),v=uv.getY(i);
    const along=hanging?1-v:v;
    flex[i]=along*along*(1+.13*(u-.5));
    position.setZ(i,(u-.5)**2*.55+Math.sin(v*Math.PI)*.11);
    if(frond){
      position.setY(i,1.52*v-v*v*1.12-.29*(u-.5)**2*v);
      position.setZ(i,v*v*.54+.35*v-.24*(u-.5)**2);
    }
    uv.setXY(i,(tile%2)*.5+.004+.492*u,(tile<2?.5:0)+.004+.492*v);
  }
  g.setAttribute('flex',new T.BufferAttribute(flex,1));
  g.computeVertexNormals();
  return g;
}

function limb() {
  const path=new T.CatmullRomCurve3([
    new T.Vector3(0,0,0),new T.Vector3(.08,.24,.22),
    new T.Vector3(.14,.31,.56),new T.Vector3(.07,.43,.8),new T.Vector3(.03,.63,1)
  ]);
  const g=new T.TubeGeometry(path,10,.105,7);
  const {position,uv}=g.attributes;
  const p=new T.Vector3();
  for(let i=0;i<position.count;i++){
    const t=uv.getX(i);
    p.fromBufferAttribute(position,i).lerp(path.getPointAt(t),.986*t);
    position.setXYZ(i,p.x,p.y,p.z);
    uv.setXY(i,uv.getY(i),2.8*t);
  }
  g.computeVertexNormals();
  return g;
}

export async function jungle(scene,level,baking=false) {
  const land=level.paths?landscape(level):null;
  const ground=land?.ground||groveHeight;
  const span={value:land?256:64};
  let seed=level.seed;
  const rng=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const range=(a,b)=>a+rng()*(b-a);
  const loader=new T.TextureLoader();
  const assets=['bark.jpg','mud.jpg','plants.webp','roots.jpg','epiphytes.webp','fronds.webp'];
  if(!baking)assets.push(...(land?['valley-sun.png','valley-ambient.png']:['sun.png','ambient.png']));
  const [bark,mud,plants,roots,epiphytes,fronds,sky,ambient]=await Promise.all(
    assets.map(f=>loader.loadAsync('/games-3d/static/rift-hunt/'+f)));
  for(const t of [bark,mud,plants,roots,epiphytes,fronds]){
    t.colorSpace=T.SRGBColorSpace;t.anisotropy=[bark,mud,roots].includes(t)?4:2;
    t.wrapS=t.wrapT=T.RepeatWrapping;
  }
  if(sky){sky.minFilter=T.LinearFilter;sky.generateMipmaps=false;}
  const time={value:0},animal={value:new T.Vector3()},shade={value:sky};
  const uniforms={span,clock:time,animal,shade,ambientMap:{value:ambient},slope:{value:sunSlope}};
  const forestMaterial=lighting(uniforms,roots);

  function gap(x,z) {
    if(land)return land.gap(x,z);
    let nearest=level.edge-Math.max(Math.abs(x),Math.abs(z));
    for(const [cx,cz,r] of level.thickets) nearest=Math.min(nearest,Math.hypot(x-cx,z-cz)-r);
    return nearest;
  }
  const soilMat=forestMaterial(new T.MeshPhongMaterial({
    map:mud,bumpMap:mud,bumpScale:.075,vertexColors:true,specular:0x292621,shininess:45
  }),'floor');
  const soils=[],side=land?32:92,n=land?8:1;
  if(!baking)for(let j=0;j<n;j++)for(let k=0;k<n;k++){
    const x0=(k-(n-1)/2)*side,z0=(j-(n-1)/2)*side;
    const soil=new T.PlaneGeometry(side,side,2*side,2*side).rotateX(-Math.PI/2).translate(x0,0,z0);
    const {position,uv}=soil.attributes, colors=[];
    for(let i=0;i<position.count;i++) {
      const x=position.getX(i),z=position.getZ(i),h=ground(x,z);
      position.setY(i,h);uv.setXY(i,x*.26+h*.17,z*.26+h*.09);
      const occlusion=.83+.21*T.MathUtils.smoothstep(gap(x,z),-.6,2.5);
      // Store local saturation in the blue channel for the soil shader.
      const water=land?1-T.MathUtils.smoothstep(land.bank(x,z),0,5):0;
      const humid=water+.72*(1-T.MathUtils.smoothstep(Math.hypot(x,z+102),6,30));
      colors.push(occlusion,occlusion,Math.min(1,humid));
    }
    soil.setAttribute('color',new T.Float32BufferAttribute(colors,3));soil.computeVertexNormals();
    const trail=new T.Mesh(soil,soilMat);
    trail.receiveShadow=true;scene.add(trail);soils.push({trail,x0,z0});
  }

  const wood=map=>forestMaterial(new T.MeshPhongMaterial({map,bumpMap:map,bumpScale:.14,specular:0x392d21,shininess:24}),'wood');
  const green=map=>forestMaterial(new T.MeshBasicMaterial({map,side:T.DoubleSide,alphaTest:.47}),'leaves');
  const materials=[wood(bark),wood(roots),green(plants),green(epiphytes),green(fronds)];
  const tiles=[0,1,2,3];
  const shapes=[bole(false),bole(true),...tiles.map(i=>foliage(i,false,i===3)),
    ...tiles.map(i=>foliage(i)),...tiles.map(i=>foliage(i,true))];
  const vines=new T.TubeGeometry(new T.CatmullRomCurve3([
    new T.Vector3(.34,0,.8),new T.Vector3(-.32,.21,.9),
    new T.Vector3(.24,.52,1),new T.Vector3(0,.78,1.19),new T.Vector3(.52,1,1.28)
  ]),12,.037,5,false);
  shapes.push(vines);
  const litter=foliage(1);
  const pos=litter.attributes.position;
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),t=pos.getY(i);
    pos.setXYZ(i,x,.06*x+.23*x*x+.16*(t-.5)**2,.5-t);
  }
  litter.computeVertexNormals();
  const stick=new T.CylinderGeometry(.5,1,1,6,2).rotateX(Math.PI/2);
  const stone=new T.IcosahedronGeometry(1,0);
  shapes.push(litter,stick,stone,limb());
  const dry=forestMaterial(new T.MeshPhongMaterial({
    map:fronds,side:T.DoubleSide,alphaTest:.5,specular:0x594932,shininess:23
  }),'litter');
  const debris=map=>forestMaterial(new T.MeshPhongMaterial({map,bumpMap:map,bumpScale:.04}),'debris');
  const byTile=[...materials.slice(0,2),...materials.slice(2).flatMap(mat=>tiles.map(()=>mat)),
    materials[1],dry,debris(bark),debris(mud),materials[1]];
  const onSoil=k=>k>=15&&k<=17;
  const batches=new Map(), dummy=new T.Object3D();
  const up=new T.Vector3(0,1,0),normal=up.clone(),align=new T.Quaternion();
  function add(k,x,y,z,w,h,d,angle,value,lean=0) {
    const key=[k,Math.floor((x+15)/30),Math.floor((z+15)/30)].join(',');
    if(!batches.has(key)) batches.set(key,{k,items:[]});
    dummy.position.set(x,y,z);dummy.scale.set(w,h,d);
    dummy.rotation.set(lean,angle,0,'YXZ');
    if(onSoil(k)){
      normal.set(ground(x-.1,z)-ground(x+.1,z),.2,ground(x,z-.1)-ground(x,z+.1)).normalize();
      dummy.quaternion.premultiply(align.setFromUnitVectors(up,normal));
    }
    dummy.updateMatrix();
    batches.get(key).items.push([dummy.matrix.clone(),new T.Color(value,value*range(.9,1.04),value*range(.82,1.22))]);
  }
  function palm(x,y,z,r,tile,n,spread=1) {
    for(let j=0;j<n;j++) {
      const size=r*range(.64,1.2);
      add(tile,x,y,z,size*range(.43,.84),size*spread,size,j*2.4+range(0,.3),range(.54,1.32),range(-.48,.43));
    }
  }
  function tree(x,z,r,near) {
    const h=range(13,22), y=ground(x,z)-.12, a=rng()*tau;
    const tint=range(.55,1.37), lean=range(-.2,.2);
    add(0,x,y,z,r,h,r,a,tint,lean);
    // Follow the lean of each trunk all the way to its crown.
    const reach=h*Math.sin(lean)+r*1.5;
    const tipX=x+Math.sin(a)*reach,tipZ=z+Math.cos(a)*reach;
    const saved=seed;
    add(4,tipX,y+h-2.7,tipZ,5.7,5.4,3,a,.74,.22);
    add(4,tipX,y+h-2.7,tipZ,6.5,6,3,a+1.57,.65,-.28);
    if(near && r>.63) {
      for(let j=0;j<4;j++) {
        add(14,x,y,z,r*1.21,range(6,11),r*1.11,a+j*1.55,.71,lean);
      }
      const angle=a+range(-1.5,1.5),dy=range(3.9,7.6),length=range(2.2,4.05);
      const reach=dy*Math.sin(lean)+r*1.5*(dy/h)**2;
      const bx=x+Math.sin(a)*reach,bz=z+Math.cos(a)*reach;
      add(18,bx,y+dy,bz,length,length,length,angle,.78);
      const forkX=bx+length*(.56*Math.sin(angle)+.14*Math.cos(angle));
      const forkZ=bz+length*(.56*Math.cos(angle)-.14*Math.sin(angle));
      const fork=angle+range(.68,1.58);
      add(18,forkX,y+dy+.31*length,forkZ,length*.42,length*.52,length*.56,fork,.87);
      add(7,forkX,y+dy+.31*length-.78,forkZ,1.21,1.19,.6,angle,.91);
      if(rng()<.48)add(5,forkX,y+dy+.31*length,forkZ,1.7,range(1.5,3.7),.63,angle,.74);
      for(const turn of [0,1.57]){
        add(4,bx+Math.sin(angle)*length,y+dy+.51*length,bz+Math.cos(angle)*length,
          length*.87,length*.58,.9,angle+turn,.68,range(-.7,.7));
      }
      add(6,forkX+Math.sin(fork)*length*.55,y+dy+.49*length,forkZ+Math.cos(fork)*length*.55,
        length*.53,length*.42,.78,fork,.74);
    }
    seed=saved;
    if(near) {
      for(let j=0;j<5;j++) add(1,x,y,z,r*.47,r*range(2.9,5.8),r*range(.83,1.43),a+j*1.257,.83);
      if(rng()<.9) {
        const top=y+range(5.5,9),span=range(2,4);
        add(5,x,top,z,span,range(4,6),1,a,.54);
        // A bough over each cut vine edge, with smaller clumps on damp bark.
        add(4,x,top-.86,z,span*1.55,2.8,1,a,.49,-.14);
      }
      for(let j=0;j<4;j++){
        const angle=a+j*1.57,dy=range(.4,4.3);
        const w=range(.5,1.68),tile=rng()<.09?8:rng()<.55?7:6;
        add(tile,x+Math.sin(angle)*r,y+dy,z+Math.cos(angle)*r,w,w*range(.76,1.35),.52,angle,.82,range(-.18,.13));
      }
      if(rng()<.7) {
        const side=a+1.57;
        add(2,x+Math.sin(side)*r*.93,y+range(1.1,4),z+Math.cos(side)*r*.93,1.45,.95,1,a,.62,.3);
      }
    }
    for(let j=0;j<2;j++) {
      const w=range(6,11),height=range(5,8),value=range(.38,.89),lean=range(-.72,.72);
      // Open the high crown in patches so that sunlight can reach the trails.
      if(!j || Math.sin(x*.45+z*.63)>.42) add(4,x,y+h*.53,z,w*.82,height,4,a+j*1.57,value,lean);
      else {rng();rng();}
    }
  }
  const extent=land?114:27, density=land?15:1;
  if(land){
    landmarks({land,shapes,byTile,materials,add,range,mud,roots,forestMaterial,tree,level});
  }else{
    for(const [x,z,r] of level.thickets) {
      tree(x,z,1.7,true);
      const n=Math.ceil((r-.75)*tau/1.59);
      for(let i=0;i<n;i++){
        const a=tau*i/n, d=r-range(.61,1.35);
        tree(x+d*Math.sin(a),z+d*Math.cos(a),range(.49,1.04),true);
      }
    }
    for(const sign of [-1,1]) for(let i=-27;i<=28;i+=1.55) {
      tree(i,sign*range(27.2,27.67),range(.76,1.19),true);
      tree(sign*range(27.2,27.67),i,range(.76,1.19),true);
    }
    for(let i=0;i<420;i++){
      const x=range(-45,45), z=range(-45,45);
      if(gap(x,z)<-2) tree(x,z,range(.19,.79),false);
    }
  }
  const bound=land?extent:31;
  for(let i=0;i<3500*density;i++) {
    const x=range(-bound,bound),z=range(-bound,bound),d=gap(x,z);
    if(d< -2.5 || d>range(1.1,3.3)) continue;
    const w=range(.65,2.45)*(1-.69*T.MathUtils.smoothstep(d,.8,3));
    const h=w*range(.47,.9), a=rng()*tau, k=rng()<.34?9:rng()<.56?2:3;
    if(d>-.5&&w>1.38&&k!==9){
      const saved=seed;
      palm(x,ground(x,z)-.04,z,w*.68,k===2?10:11,9,range(1.07,1.55));
      seed=saved;
      // Two previous crossed cards consumed four random values each.
      for(let j=0;j<8;j++)rng();
    }else{
      for(let j=0;j<2;j++) add(k,x,ground(x,z)-.09,z,w,h*.88,w,a+1.57*j,range(.23,.83),range(-.45,.45));
    }
  }
  for(let i=0;i<1350*density;i++){
    const x=range(-extent,extent),z=range(-extent,extent),d=gap(x,z);
    if(d<-.78||d>2.2)continue;
    const r=range(.48,1.74)*(1-.65*T.MathUtils.smoothstep(d,.65,2.2));
    palm(x,ground(x,z)-.024,z,r,10+Math.floor(rng()*4),8);
    if(rng()<.09&&d<.8) {
      const y=ground(x,z),h=range(2.1,5.3);
      add(0,x,y,z,.14,h,.14,0,.65);
      palm(x,y+h-.25,z,range(1.72,3.28),rng()<.6?10:12,14);
    }
  }
  // Clusters gather at the edges, with occasional washed-out patches
  // crossing the trail. Keep this stream separate from wind and atmosphere.
  const airSeed=seed;
  for(let i=0;i<3350*(land?10:1);i++){
    const x=range(-extent,extent),z=range(-extent,extent),d=gap(x,z);
    if(d<-.65||d>2.4&&rng()<.57||land&&land.bank(x,z)<0)continue;
    const count=Math.floor(range(2,11));
    for(let j=0;j<count;j++){
      const px=x+range(-.54,.54),pz=z+range(-.54,.54),y=ground(px,pz);
      const a=tau*rng(),type=rng();
      if(type<.63){
        const l=range(.09,.32);
        add(15,px,y+.012,pz,l*range(.31,.65),l,l,a,range(.29,1.36),range(-.12,.12));
      }else if(type<.75){
        const w=range(.007,.026);
        add(16,px,y+w*.52,pz,w,w,range(.18,.75),a,range(.38,1.1));
      }else{
        const w=range(.022,.106)*(d<1.5?1.85:1);
        add(17,px,y,pz,w,w*range(.35,.8),w*range(.61,1.6),a,range(.65,1.82));
      }
    }
  }
  const moss=forestMaterial(new T.MeshPhongMaterial({map:roots,bumpMap:roots,
    color:0x88bc44,bumpScale:.084,shininess:7}),'moss');
  const design=land?{thickets:[],kapoks:[],snags:[],broadleaves:[]}:level;
  if(land){
    for(let i=0;i<4900;i++){
      const x=range(-extent,extent),z=range(-extent,extent),d=gap(x,z);
      if(d>-.5&&d<.63&&land.bank(x,z)>0)design.broadleaves.push([x,z,range(.54,1.75)]);
      if(d< -1&&d> -1.6&&rng()<.63){
        const index=design.thickets.push([x,z,.85])-1;
        if(index%3)design.snags.push([index,x]);
        else design.kapoks.push([index,x,range(.72,1.18)]);
      }
    }
  }
  const {fern,leaf}=details({shapes,byTile,add,ground,level:design,range,materials,moss});
  if(land){
    // Islands of ferns and low cycad fronds break up the open floor.
    // Keep the route from the overlook and both grazing runs legible.
    for(let i=0;i<1670;i++){
      const x=range(-111,-58),z=range(40,83),d=gap(x,z);
      if(d<.3||d>19)continue;
      const patch=Math.sin(x*.9+z*.58)+Math.cos(z*.64-x*.31)+Math.sin(z*.71+x*.4);
      const path=Math.min(Math.abs(z-69),Math.abs(z-51),Math.abs(x+88),Math.abs(x+69));
      const r=range(.28,1.13)*(.27+.73*T.MathUtils.smoothstep(path,.47,2.7));
      if(patch>-.24)palm(x,ground(x,z)-.024,z,r,10+i%4,6,1.15);
      if(patch>.78)add(3,x,ground(x,z)-.015,z,r*1.2,r*.61,r*.68,i,1.11);
    }
    for(const [x,z] of level.pasture){
      for(let i=0;i<18;i++){
        const px=x+range(-2.6,2.6),pz=z+range(-2.6,2.6);
        palm(px,ground(px,pz),pz,range(1.1,2.5),10+i%3,7,1.3);
      }
    }
  }
  if(land)meadow({shapes,byTile,range,add,gap,ground,forestMaterial});
  understory({batches,shapes,byTile,ground,gap,add,range,fern,leaf,forestMaterial});
  seed=airSeed;
  if(baking)for(const {k,items} of batches.values()) {
    const mesh=new T.InstancedMesh(shapes[k],byTile[k],items.length);
    items.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c);});
    mesh.userData.tile=k;
    if(onSoil(k))mesh.receiveShadow=true;
    // Reject hidden leaf fragments against the opaque trunks first.
    if(k>=2&&k<=13||k===fern||k===leaf)mesh.renderOrder=1;
    scene.add(mesh);
  }

  if(baking)return {ground};
  const reactions=disturbance(scene,{uniforms,ground,land,litter,dry,batches});
  const river=land&&watercourse(scene,land,uniforms,level);
  const plots=plantation(scene,batches,shapes,byTile,true);
  const air=atmosphere(scene,rng,{uniforms,ground,gap,batches,litter,dry,land});
  // Reproject the moving meshes into the same light field. The crossbow lives
  // in camera space, so it needs the view camera's transform as well.
  const materialsLit=new Set();
  function applyLight(root,view=null) {
    root.traverse(mesh=>{
      if(!mesh.isMesh)return;
      const material=mesh.material;
      if(!material.isMeshStandardMaterial || materialsLit.has(material))return;
      materialsLit.add(material);
      const previous=material.onBeforeCompile;
      const key=material.customProgramCacheKey();
      material.customProgramCacheKey=()=>key+(view?'bow':'animal');
      material.onBeforeCompile=(shader,renderer)=>{
        previous.call(material,shader,renderer);
        shader.uniforms.span=span;
        shader.uniforms.shade=shade;
        shader.uniforms.clock=time;
        shader.uniforms.ambientMap={value:ambient};
        shader.uniforms.slope={value:sunSlope};
        if(view)shader.uniforms.toWorld={value:view.matrixWorld};
        shader.vertexShader=canopyWind+'varying vec3 site; uniform mat4 toWorld;\n'+shader.vertexShader.replace(
          '#include <project_vertex>',`
          #include <project_vertex>
          site=(${view?'toWorld * ':''}modelMatrix * vec4(transformed,1.)).xyz;
          windUV=drift(site);`);
        shader.fragmentShader=shadowHeight+'varying vec2 windUV; varying vec3 site; uniform sampler2D ambientMap; uniform vec2 slope; uniform float span;\n'+
          shader.fragmentShader.replace('#include <opaque_fragment>',`
            vec2 uvSun=(site.xz-site.y*slope)/span+.5;
            // Filter the depth comparisons, not the heights. This keeps
            // high branches from turning into a hard stripe on moving skin.
            float exposure=0.;
            for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++){
              vec2 tap=uvSun+vec2(float(i),float(j))*.055/span;
              exposure+=smoothstep(-.4,.12,site.y-roof(tap,windUV))/9.;
            }
            vec3 grove=texture2D(ambientMap,site.xz/span+.5,2.).rgb;
            float cover=mix(grove.r,grove.b,smoothstep(0.,1.6,site.y));
            vec3 indirect=vec3(.58,.7,.76)*(1.-.41*cover)+vec3(.13,.23,.047)*grove.g;
            vec3 surfaceNormal=inverseTransformDirection(normal,viewMatrix);
            float edgeLight=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
            float grazingSun=max(0.,dot(normalize(vec3(slope.x,1.,slope.y)),surfaceNormal));
            outgoingLight+=diffuseColor.rgb*vec3(.084,.144,.047)*max(0.,-surfaceNormal.y);
            outgoingLight+=edgeLight*grazingSun*vec3(.41,.31,.154)*(.28+.72*exposure);
            outgoingLight*=mix(indirect,vec3(1.45,1.21,.93),exposure);
            #include <opaque_fragment>`).replace('#include <fog_fragment>',`
              // Keep the approaching silhouette legible through the mist.
              vec3 clean=gl_FragColor.rgb;
              #include <fog_fragment>
              gl_FragColor.rgb=mix(clean,gl_FragColor.rgb,.34);`);
      };
    });
  }
  function update(t,rex,camera) {
    plots.update(camera);
    time.value=t;
    animal.value.set(rex.x,(!rex.hp?0:rex.mode==='run'?.44:.09)+rex.shake,rex.z);
    for(const {trail,x0,z0} of soils)
      trail.visible=!land||(camera.position.x-x0)**2+(camera.position.z-z0)**2<92**2;
    river?.(t);
    air(t,rex,camera);
  }
  return {update,applyLight,uniforms,ground,land,reactions,bark,barkHit:plots.barkHit};
}
