import {cabSpecs} from './cab-specs.js';
import * as T from 'three';
import {groundHeight} from './curb-support.js';

const fleetPaint=[0xb55f47,0xe0d7bc,0x60827b,0x333e49,0x82423b,0x466d8d,0xbdafa0,null,0xe6e0cc];
export const vehiclePaint=car=>car.police?0x253440:car.line?0x17686a:(fleetPaint[car.style]??parseInt(cabSpecs(car.model).paint.slice(1),16));
const stone=[0xc0aa8e,0x877a6d,0xc8bfae,0xa69582];
const trim=[0x303438,0x555a59,0x96b1b2,0xd2ded9];
const rand=(min,max)=>min+Math.random()*(max-min);
const choose=items=>items[Math.floor(Math.random()*items.length)];

// A chipped outer skin, exposed edge and broken underside share one instanced mesh.
const fractureProfiles=[
  [[-.89,.39,-.46],[-.58,.61,-.87],[.39,.68,-.77],[.97,.54,.31],[.34,.43,.89],[-.54,.27,.55]],
  [[-.98,.26,-.59],[-.60,.32,-.88],[.93,.61,-.79],[.58,.34,-.04],[.15,.41,.93],[-.74,.33,.61]],
  [[-.95,.31,-.92],[.12,.42,-.31],[.97,.67,-.14],[.87,.30,.56],[-.33,.42,.28],[-.88,.36,.78]]
].map(top=>[
  ...top,...top.map(([x,y,z],i)=>[x*(.78+.034*(i%3)),-.82+(i%3)*.14,z*.84]),[.08,.70,-.09],[.12,-.93,-.06]
]);
function fragmentShape(){
  const indices=[],tones=[];
  function face(a,b,c,tone){
    indices.push(a,b,c);
    for(let i=0;i<3;i++)tones.push(tone,tone,tone);
  }
  for(let i=0;i<6;i++){
    const j=(i+1)%6;
    face(12,j,i,i%3===0?.93:1);face(13,i+6,j+6,.51);
    face(i,j,j+6,.73);face(i,j+6,i+6,.68);
  }
  const g=new T.BufferGeometry();
  ['position','flake','splinter'].forEach((name,k)=>{
    g.setAttribute(name,new T.Float32BufferAttribute(indices.flatMap(i=>fractureProfiles[k][i]),3));
  });
  g.setAttribute('color',new T.Float32BufferAttribute(tones,3));g.computeVertexNormals();return g;
}

function dustMaterial(){
  return new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`
      attribute float density;
      varying float opacity;
      varying vec2 local;
      void main(){
        opacity=density;
        local=uv*2.-1.;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying float opacity;
      varying vec2 local;
      float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float noise(vec2 p){
        vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }
      void main(){
        float cloud=.64*noise(local*3.+5.)+.36*noise(local*8.);
        float edge=1.-smoothstep(.12,.94,length(local)+(cloud-.5)*.35);
        gl_FragColor=vec4(mix(vec3(.36,.32,.27),vec3(.76,.69,.58),cloud),opacity*edge*(.4+cloud*.6));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
}

export function createImpactDebris(scene){
  const transform=new T.Object3D(),color=new T.Color();
  function batch(name,geometry,material,capacity){
    const mesh=new T.InstancedMesh(geometry,material,capacity);
    mesh.name=name;mesh.count=0;mesh.visible=false;mesh.frustumCulled=false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(mesh);
    return {mesh,slots:Array.from({length:capacity},()=>({life:0})),cursor:0,active:0};
  }
  const chips=batch('Collision fragments',fragmentShape(),
    new T.MeshStandardMaterial({flatShading:true,vertexColors:true,roughness:.69,metalness:.14}),256);
  const variant=new T.InstancedBufferAttribute(new Float32Array(chips.slots.length),1).setUsage(T.DynamicDrawUsage);
  chips.mesh.geometry.setAttribute('chipShape',variant);
  chips.mesh.material.onBeforeCompile=shader=>{
    shader.vertexShader='attribute vec3 flake,splinter;attribute float chipShape;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','vec3 transformed=chipShape<.5?position:chipShape<1.5?flake:splinter;');
  };
  const dust=batch('Impact dust',new T.PlaneGeometry(1,1),dustMaterial(),48);
  const density=new T.InstancedBufferAttribute(new Float32Array(dust.slots.length),1);
  density.setUsage(T.DynamicDrawUsage);dust.mesh.geometry.setAttribute('density',density);
  let elapsed=0,recent=new WeakMap();

  function spawn(group,e,wall,puff,seamSide=0){
    const p=group.slots[group.cursor];
    group.cursor=(group.cursor+1)%group.slots.length;
    if(p.life<=0)group.active++;
    const force=Math.min(24,e.strength),side=seamSide||(Math.random()<.5?-1:1);
    const along=side*(seamSide?rand(6.4,8.1):puff?rand(.5,wall?1.9:3.8):rand(.4,1.3+force*.27));
    const out=wall?rand(.25,.85+force*.135):rand(-1,1)*force*.16;
    const edge=seamSide?side*.29:rand(-.3,.3),lift=groundHeight(e.x,e.z)+(e.a.y||0);
    p.deck=e.a.y||0;
    p.x=e.x-e.nz*edge+e.nx*(wall?.08:0);
    p.z=e.z+e.nx*edge+e.nz*(wall?.08:0);
    p.y=lift+rand(.46,wall?1.04:.78);
    p.vx=e.nx*out-e.nz*along;p.vz=e.nz*out+e.nx*along;
    if(!wall){
      // Loose trim carries some of the vehicles' motion through a sideswipe.
      p.vx+=((e.a.vx||0)+(e.b.vx||0))*.25;p.vz+=((e.a.vz||0)+(e.b.vz||0))*.25;
    }
    p.vy=puff?rand(.42,1.1):rand(.44,1.05+force*.22);
    p.life=p.duration=puff?rand(.65,1.25):rand(1.65,3.1);
    p.rx=rand(0,6);p.ry=rand(0,6);p.rz=rand(0,6);
    p.spin=rand(4,13)*side;p.rest=false;p.tipping=null;p.lightSeam=Boolean(seamSide)&&force<6;
    const masonry=wall&&Math.random()<.74;
    const painted=!masonry&&Math.random()<.54;
    const scale=.74+force*.025,large=!puff&&Math.random()<.09+force*.008;
    p.size=puff?rand(.52,1.05):scale*(large?rand(.075,.10+force*.0035):masonry?rand(.020,.055):painted?rand(.018,.043):rand(.032,.061));
    p.shape=masonry?0:painted?1:2;
    if(seamSide)p.size=Math.max(p.size,force<6?.102:.127);
    p.width=masonry?rand(.49,.88):painted?rand(.27,.68):rand(.14,.47);
    p.thickness=masonry?rand(.20,.47):painted?rand(.025,.060):rand(.096,.23);
    if(seamSide){
      p.width=Math.max(.54,p.width);
      p.thickness=Math.max(.12,p.thickness);
      p.vy=Math.max(1.35,p.vy);
    }
    p.tint=masonry?choose(stone):painted?vehiclePaint(wall||Math.random()<.5?e.a:e.b):choose(trim);
    p.density=wall?.56:.30;
  }
  function emit(e){
    let pairs=recent.get(e.a);
    if(!pairs){pairs=new WeakMap();recent.set(e.a,pairs);}
    if(elapsed-(pairs.get(e.b)??-1)<.35)return;
    pairs.set(e.b,elapsed);
    const wall=e.kind==='building',force=Math.min(24,e.strength);
    const count=Math.round(2+force*(wall?2.85:2.55));
    // A couple of glancing chips skim along the bumper seam on light contacts.
    // The rest stay close to the point where the two surfaces meet.
    for(let i=0;i<count;i++){
      const seamCount=force<6?2:wall?0:4;
      const seamSide=i<seamCount?(i%2?1:-1):0;
      spawn(chips,e,wall,false,seamSide);
    }
    if(force>4){
      const puffs=Math.min(wall?16:5,Math.ceil(force*(wall?.85:.23)));
      for(let i=0;i<puffs;i++)spawn(dust,e,wall,true);
    }
  }
  const chipMatrix=new T.Matrix4(),angles=new T.Euler(),local=new T.Vector3();
  const support={y:0,high:0,low:0,dx:0,dz:0};
  function underside(p,radius=p.size){
    angles.set(p.rx,p.ry,p.rz);chipMatrix.makeRotationFromEuler(angles);
    let lowest=Infinity,highest=-Infinity,required=-Infinity;
    for(const [x,y,z] of fractureProfiles[p.shape]){
      local.set(x*radius,y*radius*p.thickness,z*radius*p.width).applyMatrix4(chipMatrix);
      const at=p.deck+groundHeight(p.x+local.x,p.z+local.z);
      required=Math.max(required,at-local.y);highest=Math.max(highest,at);
      if(at<lowest){lowest=at;support.dx=local.x;support.dz=local.z;}
    }
    support.y=required+.0008;support.high=highest;support.low=lowest;return support;
  }
  const faceNormal=new T.Vector3(),vertical=new T.Vector3(),rotation=new T.Quaternion();
  function orient(p,q){
    angles.setFromQuaternion(q);p.rx=angles.x;p.ry=angles.y;p.rz=angles.z;
  }
  function settle(p){
    const startX=p.x,startZ=p.z;
    const from=new T.Quaternion().setFromEuler(angles.set(p.rx,p.ry,p.rz));
    faceNormal.set(0,1,0).applyQuaternion(from);
    vertical.set(0,Math.sign(faceNormal.y)||1,0);
    // Either broken face can land upwards. A chip resting on its paint side
    // rolls the short distance to flat, retaining its direction along the curb.
    const to=new T.Quaternion().setFromUnitVectors(faceNormal,vertical).multiply(from);
    orient(p,to);
    // Rest on one side of a ledge. Moving directly toward one low vertex
    // can slide along a curb and leave the opposite tip on the sidewalk.
    let floor=underside(p);
    if(floor.high-floor.low>.055){
      const x=p.x,z=p.z,preferred=p.deck+groundHeight(x,z);
      let bestX=x,bestZ=z,best=Infinity;
      for(let distance=.018;distance<=p.size*2.3+.04;distance+=.018){
        for(let i=0;i<16;i++){
          const a=2*Math.PI*i/16;p.x=x+distance*Math.cos(a);p.z=z+distance*Math.sin(a);
          floor=underside(p);
          const range=floor.high-floor.low;
          if(range>.006)continue;
          const cost=distance+.06*Math.abs(floor.low-preferred);
          if(cost<best){best=cost;bestX=p.x;bestZ=p.z;}
        }
        if(distance>=best)break;
      }
      p.x=bestX;p.z=bestZ;floor=underside(p);
    }
    p.restFloor=floor.high-floor.low<.0001?floor.low:null;
    const duration=.09+.10*from.angleTo(to);
    p.tipping={startX,startZ,x:p.x,z:p.z,from,to,duration,age:0};
    p.x=startX;p.z=startZ;orient(p,from);p.vy=Math.min(0,p.vy);
  }
  function tip(p,dt){
    const t=p.tipping;t.age+=dt;
    const u=Math.min(1,t.age/t.duration),blend=u*u*(3-2*u);
    p.x=t.startX+(t.x-t.startX)*blend;p.z=t.startZ+(t.z-t.startZ)*blend;
    orient(p,rotation.slerpQuaternions(t.from,t.to,blend));
    const floor=underside(p).y;
    p.vy-=10.8*dt;p.y+=p.vy*dt;
    if(p.y>floor)return;
    p.y=floor;p.vy=0;
    if(u===1){p.rest=true;p.tipping=null;}
  }
  function stopAtRiser(p,x,y,z,rx,ry,rz){
    // A moving flake below the sidewalk can hit the vertical face of a curb.
    // Clip the whole pose against that face before resolving the road below.
    const dx=p.x-x,dz=p.z-z,drx=p.rx-rx,dry=p.ry-ry,drz=p.rz-rz;
    let lo=0,hi=1;
    for(let i=0;i<8;i++){
      const t=(lo+hi)*.5;
      p.x=x+t*dx;p.z=z+t*dz;p.rx=rx+t*drx;p.ry=ry+t*dry;p.rz=rz+t*drz;
      if(underside(p).y>y+.002)hi=t;else lo=t;
    }
    p.x=x+lo*dx;p.z=z+lo*dz;p.rx=rx+lo*drx;p.ry=ry+lo*dry;p.rz=rz+lo*drz;
    p.vx*=-.25;p.vz*=-.25;p.spin*=-.27;
  }
  function step(dt){
    elapsed+=dt;
    for(const group of [chips,dust]){
      if(!group.active)continue;
      for(const p of group.slots){
        if(p.life<=0)continue;
        p.life-=dt;
        if(p.life<=0){group.active--;continue;}
        if(p.rest)continue;
        if(p.tipping){tip(p,dt);continue;}
        const x=p.x,y=p.y,z=p.z,rx=p.rx,ry=p.ry,rz=p.rz;
        p.x+=p.vx*dt;p.z+=p.vz*dt;p.y+=p.vy*dt;
        if(group===dust){
          const drag=Math.exp(-2*dt);p.vx*=drag;p.vz*=drag;p.vy*=Math.exp(-dt);continue;
        }
        if(p.lightSeam&&p.duration-p.life>.20){
          const drag=Math.exp(-1.42*dt);p.vx*=drag;p.vz*=drag;
        }
        p.vy-=10.8*dt;p.rx+=p.spin*dt;p.ry+=p.spin*.64*dt;p.rz-=p.spin*.27*dt;
        if(p.y>.24+2*p.size)continue;
        let floor=underside(p).y;
        if(floor>y+.03){
          stopAtRiser(p,x,y,z,rx,ry,rz);
          floor=underside(p).y;
        }
        if(p.y<floor){
          p.y=floor;if(p.vy>=0)continue;
          p.vy*=-.31;p.vx*=.64;p.vz*=.64;p.spin*=.5;
          if(p.vy<.38)settle(p);
        }
      }
    }
  }
  function draw(camera){
    for(const group of [chips,dust]){
      const m=group.mesh;m.visible=group.active>0;
      if(!m.visible){m.count=0;continue;}
      let i=0;
      for(const p of group.slots){
        if(p.life<=0)continue;
        transform.position.set(p.x,p.y,p.z);
        if(group===dust){
          const age=1-p.life/p.duration;
          transform.quaternion.copy(camera.quaternion);transform.rotateZ(p.rz+age*.25);
          transform.scale.setScalar(p.size*(.42+age*2.4));
          density.setX(i,p.density*(1-age)**1.4);
        }else{
          const radius=p.size*Math.min(1,p.life/.35);
          if(p.rest&&radius<p.size){
            transform.position.y=p.restFloor===null?underside(p,radius).y:
              p.restFloor+.0008+(p.y-p.restFloor-.0008)*(radius/p.size);
          }
          transform.rotation.set(p.rx,p.ry,p.rz);transform.scale.set(radius,radius*p.thickness,radius*p.width);
          variant.setX(i,p.shape);m.setColorAt(i,color.setHex(p.tint));
        }
        transform.updateMatrix();m.setMatrixAt(i++,transform.matrix);
      }
      m.count=i;m.instanceMatrix.needsUpdate=true;
      if(group===dust)density.needsUpdate=true;
      else{variant.needsUpdate=true;m.instanceColor.needsUpdate=true;}
    }
  }
  function clear(){
    for(const group of [chips,dust]){
      for(const p of group.slots)p.life=0;
      group.active=0;group.mesh.count=0;group.mesh.visible=false;
    }
    recent=new WeakMap();
  }
  return {emit,step,draw,clear};
}
