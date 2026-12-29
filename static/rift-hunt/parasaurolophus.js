import {dermis} from './microstructure.js';
import {sculpture} from './sculpture.js';
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const V=(...p)=>new T.Vector3(...p),tau=Math.PI*2, smooth=T.MathUtils.smoothstep;

const hips=V(0,1.86,-.53),neck=V(0,1.99,1.02),head=V(0,2.98,2.58);
const jaw=V(0,2.88,2.71);
const tail=[V(0,2,-1.21),V(0,1.85,-2.32),V(0,1.63,-3.53)];
const feet=[];
for(const side of [-1,1])for(const rear of [true,false]){
  const x=side*(rear?.49:.36);
  const top=V(x,rear?1.93:1.61,rear?-.6:1.05);
  const knee=V(x,rear?1.13:.94,rear?-.12:.71);
  const ankle=V(x,rear?.47:.27,rear?-.83:1.16);
  feet.push({side,rear,top,knee,ankle,upper:top.distanceTo(knee),lower:knee.distanceTo(ankle)});
}

// All pieces share a bind pose in metres. One skinned draw includes the
// bill, eyelids, crest, movable jaw, toe pads and the long counterweight.
function sculpt(detail){
  const {parts,bones,joint,oval,loft}=sculpture(detail);
  const body=joint(hips),cervical=joint(neck),skull=joint(head),mandible=joint(jaw);
  const leaves=joint(V(0,head.y-.185,head.z+.887));
  const caudal=tail.map(joint);
  const limbs=feet.map(f=>[joint(f.top),joint(f.knee),joint(f.ankle)]);
  const skin=0xffffff;
  loft([[-5.1,1.42,.005,.008],[-4.68,1.46,.055,.093],[-3.85,1.54,.112,.214],[-2.93,1.7,.18,.325],
    [-2.05,1.92,.296,.455],[-1.48,2,.435,.586],[-.88,1.94,.635,.795],[-.35,1.83,.75,.905],
    [.19,1.76,.744,.875],[.68,1.76,.654,.748],[1.01,1.84,.51,.568],[1.32,1.98,.396,.452],
    [1.61,2.21,.297,.403],[1.88,2.51,.248,.356],[2.13,2.79,.227,.297],
    [2.39,2.95,.212,.242],[2.62,3,.132,.131],[2.74,2.98,.002,.003]],
    32,84,skin,(z,y)=>{
      if(z< -3.04)return [caudal[1],caudal[2],smooth(-z,3.04,4.07)];
      if(z< -1.72)return [caudal[0],caudal[1],smooth(-z,1.72,2.98)];
      if(z<0)return [body,caudal[0],smooth(-z,.83,1.72)];
      if(z>2.18)return [cervical,skull,smooth(z,2.18,2.7)];
      return [body,cervical,smooth(z+.18*(y-2),.85,1.63)];
    },0,V(),.092);
  // Deep cheeks taper to the narrow bridge of the nose, then flare
  // out to a dark, flattened keratin rim.
  loft([[-.29,.02,.01,.03],[-.16,.04,.224,.212],[.046,.03,.283,.301],
    [.23,.028,.269,.264],[.438,.015,.192,.166],[.69,-.048,.151,.103],
    [.829,-.081,.17,.061],[.89,-.11,.011,.011]],24,31,skin,skull,1,head);
  loft([[.59,-.093,.113,.036],[.72,-.097,.177,.068],[.88,-.121,.207,.061],
    [.963,-.149,.174,.038],[1,-.157,.009,.008]],20,18,0x493725,skull,3,head);
  loft([[.064,-.133,.094,.042],[.24,-.174,.224,.112],[.45,-.19,.157,.081],
    [.71,-.195,.136,.052],[.91,-.196,.161,.039],[.948,-.189,.002,.003]],
    18,22,0xe6c692,mandible,1,head);
  oval(V(0,2.821,3.2),.162,.021,.29,0x230f0d,mandible,4,.04);
  // A single tubular crest curving back over the nape. Sections run
  // from its rounded posterior tip to the paired nasal passages.
  loft([[-1.32,.756,.002,.004],[-1.286,.764,.066,.078],[-1.163,.75,.098,.117],
    [-.86,.696,.106,.125],[-.45,.566,.12,.147],[-.128,.412,.145,.178],
    [.091,.299,.181,.187],[.3,.188,.149,.127],[.53,.073,.09,.064],[.65,.028,.001,.003]],
    20,40,skin,skull,2,head);
  for(const sign of [-1,1]){
    const eye=(x,y,z,w,h,d,color,zone=4,tilt=0)=>oval(V(x*sign,head.y+y,head.z+z),w,h,d,color,skull,zone,tilt);
    eye(.213,-.057,.149,.092,.132,.239,0x9b784e,1,.25);
    eye(.246,.103,.16,.047,.091,.127,0x33271c,3);
    eye(.273,.105,.172,.031,.053,.059,0x171209);
    eye(.299,.106,.172,.011,.04,.043,0xdb8f27);
    eye(.309,.105,.176,.008,.028,.026,0x090a08);
    eye(.267,.054,.168,.036,.014,.069,0xd3a070,1,-.08);
    if(detail)eye(.318,.121,.19,.005,.007,.007,0xfff8ed);
    eye(.247,.182,.147,.045,.037,.112,0xfed499,1,.21);
    eye(.147,.016,.626,.018,.038,.067,0x684824,3,.24);
    eye(.161,.017,.631,.009,.022,.051,0x170e09,4,.24);
    eye(.15,-.137,.557,.012,.009,.173,0x29140c,4,.125);
    if(detail)for(let j=0;j<6;j++)eye(.21+.012*j,-.117+.024*j,.31-.024*j,.023,.021,.028,0xbfa06e,1);
  }
  for(const [i,f] of feet.entries()){
    const {rear,side,top,knee,ankle}=f,[thigh,shin,pad]=limbs[i];
    const r=rear?.36:.205;
    // Muscular thigh and calf narrow sharply into the hock.
    const profile=[
      [top.z-.12,top.y+.31,r*.02,r*.03],[top.z-.08,top.y+.15,r*.76,r*.99],
      [top.z+.04,top.y-.16,r,r*1.41],[(top.z+knee.z)*.5,(top.y+knee.y)*.5,r*.9,r*1.22],
      [knee.z,knee.y,r*.6,r*.72],[knee.z+(ankle.z-knee.z)*.38,knee.y-.24,r*.59,r*.78],
      [ankle.z,ankle.y,r*.39,r*.43],[ankle.z+.018,.194,r*.41,r*.4],
      [ankle.z+.09,.116,r*.37,r*.32],[ankle.z+.13,.097,.01,.01]];
    loft(profile,16,28,0xe2d9c2,(z,y)=>{
      if(y>knee.y-.3)return [thigh,shin,1-smooth(y,knee.y-.26,knee.y+.22)];
      return [shin,pad,1-smooth(y,ankle.y-.11,ankle.y+.15)];
    },0,V(top.x,0,0));
    const scale=rear?1:.69;
    oval(V(top.x,.139,ankle.z+.095),.195*scale,.133,.243*scale,0x836143,pad,3);
    for(let k=-1;k<=1;k++){
      const z=ankle.z+(.315-.045*Math.abs(k))*scale;
      oval(V(top.x+k*.146*scale,.092,z),.098*scale,.083,.184*scale,0x997657,pad,3,.06,k*.28);
      oval(V(top.x+k*.177*scale,.07,z+.126*scale),.084*scale,.062,.103*scale,0x453833,pad,3,.14,k*.28);
    }
  }
  for(let i=0;i<11;i++){
    oval(V(.114*Math.sin(i*2.4),head.y-.194,head.z+.897),.041,.012,.217,
      [0x568227,0x85a543,0x435c22][i%3],leaves,4,.46*Math.cos(i),i*2.4);
  }
  const geometry=mergeGeometries(parts);
  geometry.boundingSphere=new T.Sphere(V(0,1.65,0),5.65);
  return {geometry,bones,body,cervical,skull,mandible,leaves,caudal,limbs};
}

function hide(texture,tint){
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.57});
  mat.customProgramCacheKey=()=>'parasaurolophus';
  mat.onBeforeCompile=shader=>{
    shader.uniforms.scales={value:texture};
    shader.uniforms.mantle={value:new T.Color(tint)};
    shader.vertexShader='attribute float zone; varying float region; varying vec3 rest,axis;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nregion=zone;rest=position;axis=normal;');
    shader.fragmentShader='uniform sampler2D scales; uniform vec3 mantle; varying vec3 rest,axis; varying float region;\n'+
      shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        vec3 w=pow(abs(normalize(axis)),vec3(4.));w/=max(.001,w.x+w.y+w.z);
        vec3 p=rest*1.13;
        vec3 grain=texture2D(scales,p.zy).rgb*w.x+texture2D(scales,p.xy).rgb*w.z+texture2D(scales,p.xz).rgb*w.y;
        float relief=dot(grain,vec3(.48,.42,.1));
        float noise=texture2D(scales,rest.zy*.37).r;
        float z=rest.z,y=rest.y;
        float line=1.72+.28*smoothstep(.5,1.8,z)+.87*smoothstep(1.45,2.36,z)-.22*smoothstep(2.,5.,-z);
        float h=y-line+.12*(noise-.4);
        float wave=9.2*z+sin(5.*z+4.*y)+sin(10.*z-3.*y)*.69+1.8*noise;
        float bars=smoothstep(.02,.78,sin(wave))*smoothstep(-.22,.37,h);
        float folds=sin(y*78.+z*13.+sin(z*14.)+2.*noise);
        float throat=smoothstep(1.05,1.47,z)*(1.-smoothstep(2.32,2.63,z));
        vec3 pigment=mix(vec3(.96,.72,.429),mantle,smoothstep(-.44,.19,h));
        pigment=mix(pigment,vec3(.065,.061,.048),bars*.88);
        pigment*=1.+.14*folds*throat;
        float band=abs(h-.11*sin(3.8*z)-.1);
        pigment+=vec3(.49,.32,.13)*(1.-smoothstep(.028,.081,band))*smoothstep(.1,.69,sin(17.*z+noise*3.));
        if(region>.5){
          vec3 face=rest-vec3(0.,2.98,2.58);
          pigment=mix(vec3(1.,.76,.48),mantle,smoothstep(-.22,.07,face.y));
          float mask=abs(face.y-.125+.124*face.z-.036*sin(face.z*9.)+.026*noise);
          pigment*=.32+.68*smoothstep(.05,.122,mask);
          if(region>1.5){
            float stripe=sin(face.z*17.+4.4*face.y+noise*2.);
            pigment=mix(vec3(.94,.163,.042),vec3(1.53,.69,.17),smoothstep(.1,.85,face.y));
            pigment=mix(pigment,vec3(.178,.046,.019),smoothstep(.32,.94,stripe)*.71);
            pigment*=.44+.56*smoothstep(-1.33,-1.09,face.z);
          }
          if(region>2.5)pigment=vec3(.84);
        }
        if(region<3.5){
          diffuseColor.rgb*=pigment*(.59+1.21*noise)*mix(vec3(relief),grain,.31)*2.35;
          diffuseColor.rgb*=.39+.61*smoothstep(.02,.85,rest.y);
        }
      `).replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
        vec3 u=cross(dy,normal),v=cross(normal,dx);
        float det=dot(dx,u);
        vec3 grad=dFdx(relief)*u+dFdy(relief)*v;
        if(region<3.5)normal=normalize(normal-clamp(grad*.004*sign(det)/max(abs(det),1e-8),vec3(-.44),vec3(.44)));
      `);
    dermis(shader,'rest','axis',1.92);
  };
  return mat;
}

const point=V(),goal=V(),knee=V(),dir=V(),joint=V(),bend=V();
const q=new T.Quaternion();
function pose(actor,a,time,ground){
  const {bones:b,shape:g,mesh}=actor;
  const f=a.at===undefined?1:Math.min(1,Math.max(0,(time-a.at)*30));
  const x=T.MathUtils.lerp(a.lastX??a.x,a.x,f),z=T.MathUtils.lerp(a.lastZ??a.z,a.z,f);
  const yaw=a.yaw-(1-f)*Math.atan2(Math.sin(a.yaw-(a.lastYaw??a.yaw)),Math.cos(a.yaw-(a.lastYaw??a.yaw)));
  const t=(a.dead||time)+a.id*1.413;
  const fall=a.dead?smooth(time-a.dead,0,.92):0;
  const feeding=a.feed*(1-fall);
  const height=ground(x,z);
  const walk=Math.min(1,a.speed/1.54),run=smooth(a.speed,2,5);
  const cycle=T.MathUtils.lerp(a.lastTravel??a.travel,a.travel,f)/((a.mode==='return'?2.17:4.48)*a.scale);
  const bounce=Math.sin(cycle*tau*2)*walk;
  const lift=.018*Math.sin(t*2.13)+.081*bounce-.12*feeding+.119*run;
  const angle=.13*feeding-.19*run;
  const chew=Math.max(0,Math.sin(5*t));
  const scan=Math.sin(t*1.17)*.112;
  const trunk=b[g.body];
  trunk.position.copy(hips);trunk.position.y+=lift;
  trunk.rotation.set(angle,walk*.046*Math.sin(cycle*tau),.018*Math.sin(t*2));
  const side=1.73*Math.sin(fall*1.52)*a.scale;
  mesh.position.set(x-side*Math.cos(yaw),height+fall*.67*a.scale,z-side*Math.sin(yaw));
  mesh.rotation.set(0,Math.PI-yaw,fall*1.52,'YXZ');
  mesh.scale.setScalar(a.scale);
  const n=b[g.cervical],face=b[g.skull],lower=b[g.mandible];
  n.position.copy(neck).sub(hips).applyQuaternion(trunk.quaternion).add(trunk.position);
  const noseX=x+3.21*a.scale*Math.sin(yaw),noseZ=z-3.21*a.scale*Math.cos(yaw);
  const aim=T.MathUtils.clamp((ground(noseX,noseZ)-height)/a.scale,-.38,.48);
  n.rotation.set((1.037-.54*aim)*feeding-.215*smooth(a.call,0,.45)+.22*run+.048*Math.sin(1.6*t)+.41*fall,scan,.017,'YXZ');
  face.position.copy(head).sub(neck).applyQuaternion(n.quaternion).add(n.position);
  face.rotation.set(.17+.283*feeding-.295*smooth(a.call,0,.42)+.052*chew+.054*bounce,scan*2,.04*Math.sin(t));
  lower.position.copy(jaw).sub(head).applyQuaternion(face.quaternion).add(face.position);
  lower.quaternion.copy(face.quaternion).multiply(q.setFromAxisAngle(dir.set(1,0,0),.011+.14*chew*feeding+.31*smooth(a.call,0,.26)));
  const leaves=b[g.leaves];
  leaves.position.copy(face.position).add(point.set(0,-.185,.887).applyQuaternion(face.quaternion));
  leaves.quaternion.copy(face.quaternion);
  leaves.scale.setScalar(Math.max(.0001,(1-.74*chew)*smooth(feeding,.19,.89)));
  let last=trunk,origin=hips;
  for(let j=0;j<3;j++){
    const bone=b[g.caudal[j]];
    bone.position.copy(tail[j]).sub(origin).applyQuaternion(last.quaternion).add(last.position);
    bone.rotation.set(-.17*run-.09*feeding+.046*Math.sin(t+j),(.09+j*.062)*Math.sin(t*1.4-j+walk*Math.sin(tau*cycle)),0);
    last=bone;origin=tail[j];
  }
  for(const [i,f] of feet.entries()){
    const [u,v,w]=g.limbs[i],upper=b[u],shin=b[v],pad=b[w];
    const phase=(cycle+(f.side>0?.5:0)+(f.rear?0:.64))%1;
    const step=(phase<.5?.5-2*phase:-.5+smooth(phase,.5,1))*walk;
    const raise=Math.max(0,-Math.sin(phase*tau))*walk;
    upper.position.copy(f.top).sub(hips).applyQuaternion(trunk.quaternion).add(trunk.position);
    goal.copy(f.ankle);goal.z+=step*(1.09+.91*run)+.13*f.side*(1-walk);
    const wx=x+a.scale*(Math.sin(yaw)*goal.z-Math.cos(yaw)*goal.x);
    const wz=z-a.scale*(Math.cos(yaw)*goal.z+Math.sin(yaw)*goal.x);
    goal.y+=(ground(wx,wz)-height)/a.scale+raise*(.22+run*.37);
    if(!f.rear){goal.y+=run*.85;goal.z-=run*.21;}
    // Two-link inverse kinematics. Knees bend toward the bill, elbows
    // towards the tail. Each contact samples its own patch of terrain.
    dir.subVectors(goal,upper.position);
    const d=Math.max(.1,Math.min(dir.length(),f.upper+f.lower-.001));
    dir.normalize();
    bend.set(0,0,f.rear?1:-1);bend.addScaledVector(dir,-bend.dot(dir)).normalize();
    const along=(d*d+f.upper*f.upper-f.lower*f.lower)/(2*d);
    knee.copy(upper.position).addScaledVector(dir,along).addScaledVector(bend,Math.sqrt(Math.max(0,f.upper*f.upper-along*along)));
    shin.position.copy(knee);pad.position.copy(upper.position).addScaledVector(dir,d);
    upper.quaternion.setFromUnitVectors(point.subVectors(f.knee,f.top).normalize(),joint.subVectors(knee,upper.position).normalize());
    shin.quaternion.setFromUnitVectors(point.subVectors(f.ankle,f.knee).normalize(),joint.subVectors(pad.position,knee).normalize());
    pad.rotation.x=raise*.48+(f.rear?0:.88*run);
  }
}

export async function parasaurolophus(scene,forest){
  const map=await (forest.hideTexture??new T.TextureLoader().loadAsync('/games-3d/static/rift-hunt/hide.jpg'));
  map.wrapS=map.wrapT=T.RepeatWrapping;map.colorSpace=T.SRGBColorSpace;
  const shape=sculpt(true),low=sculpt(false);
  const finishes=[0x558c84,0xb98554,0x507786,0xba9054,0x839155,0x917350].map(c=>hide(map,c));
  const actors=[];
  function actor(){
    const bones=shape.bones.map(b=>b.clone());
    const mesh=new T.SkinnedMesh(shape.geometry,finishes[actors.length%6]);
    mesh.add(...bones);mesh.bind(new T.Skeleton(bones));
    mesh.boundingSphere=shape.geometry.boundingSphere;
    mesh.receiveShadow=true;
    forest.applyLight(mesh);scene.add(mesh);
    const shadow=new T.Mesh(new T.PlaneGeometry(1,1,4,8).rotateX(-Math.PI/2),contact);
    shadow.frustumCulled=false;scene.add(shadow);
    const slot={mesh,bones,shape,shadow};
    actors.push(slot);return slot;
  }
  const contact=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:'varying vec2 st; void main(){st=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 st; void main(){gl_FragColor=vec4(.024,.014,.004,.49*(1.-smoothstep(.02,.25,dot(st,st))));}'
  });
  const forage=browsePatches(scene,forest);
  for(let j=0;j<6;j++)actor();
  return s=>{
    let count=0;
    forage(s);
    for(const a of s.grazers){
      const dx=a.x-s.p.x,dz=a.z-s.p.z,d=Math.hypot(dx,dz);
      if(d>48||dx*Math.sin(s.p.yaw)-dz*Math.cos(s.p.yaw)<-5)continue;
      const slot=actors[count++]||actor(),{mesh,shadow}=slot;
      mesh.visible=true;mesh.castShadow=d<26;
      mesh.material=finishes[a.rank];mesh.geometry=d<22?shape.geometry:low.geometry;
      pose(slot,a,s.time,forest.ground);
      shadow.visible=d<30;
      if(shadow.visible){
        // Drape the contact shadow over uneven banks instead of clipping a
        // horizontal card through the slope.
        const pos=shadow.geometry.attributes.position;
        const cos=Math.cos(a.yaw),sin=Math.sin(a.yaw);
        shadow.position.set(a.x,0,a.z);
        shadow.rotation.y=-a.yaw;shadow.scale.set(2.55*a.scale,1,5.6*a.scale);
        for(let k=0;k<pos.count;k++){
          const x=pos.getX(k)*shadow.scale.x,z=pos.getZ(k)*shadow.scale.z;
          pos.setY(k,Math.max(.014,forest.ground(a.x+x*cos-z*sin,a.z+x*sin+z*cos)+.034));
        }
        pos.needsUpdate=true;
      }
    }
    for(let j=count;j<actors.length;j++)actors[j].mesh.visible=actors[j].shadow.visible=false;
  };
}

// Clusters of narrow leaves grow at the grazing stops. A mouthful
// compresses the stems, which spring back when the head lifts.
function browsePatches(scene,forest){
  const parts=[];
  for(let j=0;j<72;j++){
    const a=j*2.4,u=Math.sin(a),v=Math.cos(a);
    const x=.71*Math.sin(j*5.7),z=.52*Math.cos(j*2.7);
    const g=new T.PlaneGeometry(1,1,2,6);
    const {position:p,uv}=g.attributes;
    const colors=[],tint=new T.Color([0x78902d,0x546e1a,0x97ac43,0x648735][j%4]);
    for(let k=0;k<p.count;k++){
      const t=uv.getY(k),w=.122*(uv.getX(k)-.5)*Math.sin(Math.PI*t);
      const push=t*t*(.34+.23*Math.sin(j*4.7));
      p.setXYZ(k,x+u*push+v*w,t*(.97+.24*Math.sin(j))-.51*t*t-.5*Math.abs(w),z+v*push-u*w);
      const c=.22+.87*t;
      colors.push(c*tint.r,c*tint.g,c*tint.b);
    }
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    g.computeVertexNormals();parts.push(g);
  }
  const leaves=mergeGeometries(parts);
  const mat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide});
  const patches=[];
  return s=>{
    for(const a of s.grazers){
      let patch=patches[a.id];
      if(!patch){
        patch=new T.Mesh(leaves,mat);
        const x=a.home.x+3.24*a.scale*Math.sin(a.rest),z=a.home.z-3.24*a.scale*Math.cos(a.rest);
        patch.position.set(x,forest.ground(x,z)-.12,z);
        patch.rotation.y=-a.rest;
        forest.applyLight(patch);scene.add(patch);patches.push(patch);
      }
      patch.visible=Math.hypot(s.p.x-patch.position.x,s.p.z-patch.position.z)<34;
      if(!patch.visible)continue;
      const press=a.mode==='graze'?a.feed*(.47+.13*Math.sin(5*(s.time+1.413*a.id))):0;
      patch.scale.set(1.24,.99-press,1);
    }
  };
}
