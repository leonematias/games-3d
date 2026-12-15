import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {V,texture} from './art.js';

const steel=0x425061,silver=0xb7c4cc,ivory=0xefece3,brass=0xe59539,ink=0x202631,red=0xf54524;

// One vertex-painted mesh for each silhouette, facing local -Z.
function model(profile,fin,trim){
  const pieces=[];
  function paint(g,color){
    const rgb=new T.Color(color),colors=new Float32Array(g.attributes.position.count*3);
    for(let i=0;i<colors.length;i+=3)rgb.toArray(colors,i);
    g.setAttribute('color',new T.BufferAttribute(colors,3));
    pieces.push(g.index?g.toNonIndexed():g);
  }
  for(let i=1;i<profile.length;i++){
    const [z,r,color]=profile[i],[start,base]=profile[i-1];
    const g=new T.LatheGeometry([new T.Vector2(base,start),new T.Vector2(r,z)],20);
    paint(g.rotateX(Math.PI/2),color);
  }
  if(fin){
    const shape=new T.Shape(fin.map(([z,r])=>new T.Vector2(z,r)));
    const blade=new T.ExtrudeGeometry(shape,{depth:.026,bevelEnabled:false});
    blade.translate(0,0,-.013).rotateY(-Math.PI/2);
    for(let i=0;i<4;i++)paint(blade.clone().rotateZ((i+.5)*Math.PI/2),i%2?trim:steel);
  }
  const mesh=new T.Mesh(mergeGeometries(pieces),new T.MeshStandardMaterial({
    vertexColors:true,metalness:.29,roughness:.38
  }));
  mesh.castShadow=true;
  return mesh;
}

function dart(hostile){
  const enamel=hostile?steel:ivory,trim=hostile?red:brass;
  return model([[-1.93,0],[-1.85,.077,ink],[-1.62,.13,steel],[-1.45,.15,silver],
    [-1.37,.15,ink],[-1.19,.15,trim],[-.93,.15,enamel],[-.89,.15,ink],
    [.68,.15,enamel],[.8,.15,trim],[1.26,.15,enamel],[1.36,.17,steel],
    [1.46,.16,silver],[1.46,.11,steel],[1.34,.09,ink],[1.34,0,ink]],
    [[.59,.12],[1.16,.45],[1.46,.45],[1.34,.12]],trim);
}

function round(hostile){
  const trim=hostile?red:brass;
  return model([[-1.15,0],[-1.04,.14,trim],[-.78,.26,trim],[-.55,.31,silver],
    [-.36,.31,trim],[.33,.31,hostile?steel:0x996032],[.37,.34,brass],
    [.52,.34,brass],[.57,.31,ink],[.81,.31,steel],[.88,.26,trim],[.88,0,ink]]);
}

export function projectileArt(scene){
  const models={missile:dart(false),interceptor:dart(true),shell:round(false),incoming:round(true),
    heavy:model([[-1.34,0],[-1.26,.17,silver],[-.94,.33,ink],[-.67,.37,red],
      [-.5,.37,brass],[.48,.37,steel],[.7,.37,red],[.91,.29,ink],[.91,0,brass]],
      [[.24,.29],[.7,.59],[1.1,.59],[.93,.26]],ink)};
  const glow=texture(96,96,g=>{
    const ramp=g.createRadialGradient(48,48,0,48,48,48);
    for(const [p,c] of [[0,'white'],[.19,'#fffffffa'],[.4,'#ffffff73'],[1,'#ffffff00']])ramp.addColorStop(p,c);
    g.fillStyle=ramp;g.fillRect(0,0,96,96);
  });
  const samples=new T.Group();samples.visible=false;scene.add(samples);
  const lit={transparent:true,depthWrite:false,blending:T.AdditiveBlending};
  for(const hostile of [false,true]){
    const streak=new T.Mesh(new T.BoxGeometry(.043,.043,1.22),
      new T.MeshBasicMaterial({color:hostile?0xff7647:0xffef9f}));
    streak.name=hostile?'projectile:redTrace':'projectile:trace';
    samples.add(streak);
  }
  const wake=new T.ConeGeometry(1,1,12,1,true).rotateX(Math.PI/2).translate(0,0,.5);
  const colors=[];
  for(let i=0;i<wake.attributes.position.count;i++){
    const end=wake.attributes.position.getZ(i)>.5;
    colors.push(1,end?.18:.87,end?.06:.45,end?0:.94);
  }
  wake.setAttribute('color',new T.Float32BufferAttribute(colors,4));
  const flame=new T.MeshBasicMaterial({...lit,vertexColors:true,side:T.DoubleSide});
  for(const [name,body] of Object.entries(models)){
    const air=name==='missile'||name==='interceptor',foe=name!=='missile'&&name!=='shell';
    const sample=new T.Group();
    sample.name='projectile:'+name;
    const tail=new T.Mesh(wake,flame);
    const halo=new T.Sprite(new T.SpriteMaterial({...lit,map:glow,color:foe?0xff4317:0xffbe49}));
    body.castShadow=false;
    const scale=air?1.85:name==='heavy'?1.8:foe?1.48:1;
    body.scale.setScalar(scale);
    tail.position.z=halo.position.z=(air?1.42:.87)*scale;
    halo.scale.setScalar(air?3.7:foe?2.65:1.45);
    tail.scale.set(.34*scale,.34*scale,air?7:foe?3.6:5);
    sample.add(body,tail,halo);samples.add(sample);
  }
  return {
    mount(parts,hostile){
      for(const [slots,kind] of [[parts.missiles,hostile?'interceptor':'missile'],[parts.bombs,'heavy']]){
        slots.forEach((old,i)=>{
          const mesh=models[kind].clone();
          mesh.position.copy(old.position);mesh.scale.setScalar(kind==='heavy'?.7:1);
          mesh.castShadow=true;
          old.parent.add(mesh);old.removeFromParent();slots[i]=mesh;
        });
      }
    },
    create(kind){
      const mesh=samples.getObjectByName('projectile:'+kind).clone();
      scene.add(mesh);
      return mesh;
    }
  };
}

const axis=new V(0,0,-1),direction=new V();
export function orient(mesh,velocity){
  mesh.quaternion.setFromUnitVectors(axis,direction.copy(velocity).normalize());
}
