import * as T from 'three';
import {canvasTexture} from './city.js';
import {groundHeight} from './curb-support.js';
import {bodyCondition,damageBody} from './cab-impact.js';
import {vehiclePaint} from './impact-debris.js';
import {plumeTexture} from './cab-wreck.js';

const profiles={ // front and rear fascia reach, half width, mirror centre height and wheelbase position
  sedan:[2.29,2.28,.91,1.145,-1.20],parcel:[2.23,2.26,.90,1.018,-.656],
  marina:[2.09,1.98,.93,1.018,-.656],meridian:[2.37,2.32,.97,1.046,-.60],gt:[2.29,2.23,1.01,.93,-.56]
};
profiles.ion=profiles.vxr=profiles.gt;
const clamp=T.MathUtils.clamp;
const housing=new T.MeshStandardMaterial({color:0x302b29,roughness:.64,metalness:.32,side:T.DoubleSide});
const steel=new T.MeshStandardMaterial({color:0x655f53,roughness:.7,metalness:.58});
const loose=.40,missing=.92;

// The unlit socket keeps some jagged lens at the rim and exposes the stamped reflector.
function brokenLens(rear){
  const map=canvasTexture(192,96,c=>{
    c.fillStyle='#211e1a';c.fillRect(0,0,192,96);
    for(const x of [48,139]){
      const bowl=c.createRadialGradient(x,52,4,x,52,51);
      for(const [t,color] of [[0,'#524e47'],[.27,'#958b77'],[.38,'#444340'],[.69,'#797468'],[1,'#252523']])bowl.addColorStop(t,color);
      c.fillStyle=bowl;c.beginPath();c.ellipse(x,47,43,35,0,0,Math.PI*2);c.fill();
      for(let i=0;i<18;i++){
        const a=i*Math.PI/9;c.strokeStyle=i%2?'#a4998266':'#181a1988';
        c.beginPath();c.moveTo(x+11*Math.cos(a),47+9*Math.sin(a));c.lineTo(x+42*Math.cos(a),47+34*Math.sin(a));c.stroke();
      }
      c.fillStyle='#b3ab91';c.beginPath();c.ellipse(x,47,6,9,0,0,Math.PI*2);c.fill();
    }
    c.fillStyle=rear?'#761a19':'#9da4a0';c.beginPath();c.moveTo(0,0);
    for(const [x,y] of [[192,0],[192,89],[178,73],[169,83],[175,52],[151,58],[171,26],[137,35],[139,20],[114,22],[120,9],[70,17],[52,9],[24,29],[31,15],[0,49]])c.lineTo(x,y);
    c.closePath();c.fill();
  });
  return new T.MeshStandardMaterial({map,metalness:.36,roughness:.5,side:T.DoubleSide});
}
const brokenLenses=[brokenLens(false),brokenLens(true)];

function buildRig(body,id){
  const [front,rear,width,mirrorY,mirrorZ]=profiles[id];
  const parts=Array.from({length:8},()=>new T.Group()); // two fascias, two mirrors, four lamps
  const rows=[],v=new T.Vector3(),center=new T.Vector3();
  // Capture the mounting frames with the rear doors closed, irrespective of their service animation.
  function visit(obj,parent){
    if(obj.name==='Cab passenger'||obj.isSkinnedMesh)return;
    obj.updateMatrix();
    const matrix=parent.clone().multiply(obj.name.endsWith('rear door')?
      new T.Matrix4().makeTranslation(obj.position.x,obj.position.y,obj.position.z):obj.matrix);
    if((obj.isMesh||obj.isLine)&&!Array.isArray(obj.material))prepare(obj,matrix);
    for(const child of obj.children)visit(child,matrix);
  }
  function prepare(obj,matrix){
    const original=obj.geometry,pos=original.attributes.position;
    const points=new Float32Array(pos.count*3);
    let exterior=false;
    for(let i=0;i<pos.count;i++){
      v.fromBufferAttribute(pos,i).applyMatrix4(matrix).toArray(points,i*3);
      exterior||=v.y<1.3&&(Math.abs(v.z)>1.1||Math.abs(v.x)>.71);
    }
    if(!exterior)return;
    const geo=original.clone(),index=original.index?.array??Array.from({length:pos.count},(_,i)=>i);
    const fixed=[],groups=parts.map(()=>[]);
    if(obj.isMesh){
      const lamp=/^(Tail|Headlamp)$/.test(obj.name)||obj.material.emissive?.getHex()>0;
      for(let k=0;k<index.length;k+=3){
        center.set(0,0,0);
        for(let j=0;j<3;j++)center.add(v.fromArray(points,index[k+j]*3));
        const {x,y,z}=center.multiplyScalar(1/3),end=z>0?1:0,side=x>0?1:0;
        let part=-1;
        if(lamp&&Math.abs(z)>(end?rear:front)-.42&&Math.abs(x)>.10&&y<1.0)part=4+2*end+side;
        else if(Math.abs(y-mirrorY)<.12&&Math.abs(z-mirrorZ)<.18&&Math.abs(x)>width-.05){
          const onMirror=j=>{
            const n=index[k+j]*3;
            return Math.abs(points[n+2]-mirrorZ)<.23&&Math.abs(points[n+1]-mirrorY)<.15&&Math.abs(points[n])>width-.16;
          };
          if(onMirror(0)&&onMirror(1)&&onMirror(2))part=2+side;
        }
        else if(y<.52&&Math.abs(z)>(end?rear:front)-.225){
          // A long undertray triangle may share a bumper vertex. Keep the floor attached.
          const nearEnd=j=>Math.abs(points[3*index[k+j]+2])>(end?rear:front)-.47&&points[3*index[k+j]+1]<.67;
          if(nearEnd(0)&&nearEnd(1)&&nearEnd(2))part=end;
        }
        (part<0?fixed:groups[part]).push(index[k],index[k+1],index[k+2]);
      }
    }
    obj.geometry=geo;
    for(let i=0;i<parts.length;i++)if(groups[i].length){
      const slice=new T.BufferGeometry();
      for(const [key,attr] of Object.entries(geo.attributes))slice.setAttribute(key,attr);
      slice.setIndex(groups[i]);
      if(i>=4){
        const bounds=new T.Box2(),point=new T.Vector2();
        for(const k of groups[i])bounds.expandByPoint(point.set(Math.abs(points[3*k]),points[3*k+1]));
        const uv=new Float32Array(pos.count*2);
        for(const k of groups[i]){
          uv[2*k]=(Math.abs(points[3*k])-bounds.min.x)/Math.max(.001,bounds.max.x-bounds.min.x);
          uv[2*k+1]=(points[3*k+1]-bounds.min.y)/Math.max(.001,bounds.max.y-bounds.min.y);
        }
        slice.setAttribute('uv',new T.BufferAttribute(uv,2));
      }
      const piece=new T.Mesh(slice,i>=4?brokenLenses[i>=6?1:0]:obj.material);
      piece.applyMatrix4(matrix);piece.castShadow=piece.receiveShadow=true;
      parts[i].add(piece);
    }
    let baseNormals;
    if(obj.isMesh&&original.attributes.normal){
      geo.computeVertexNormals();baseNormals=geo.attributes.normal.clone();
    }
    const doorCard=obj.parent.name.endsWith('rear door')&&!obj.name;
    const indexArray=pos.count>65535?Uint32Array:Uint16Array;
    const visibleIndex=obj.isMesh?new T.BufferAttribute(new indexArray(index.length),1).setUsage(T.DynamicDrawUsage):null;
    rows.push({obj,original,geo,points,fixed,groups,baseNormals,visibleIndex,doorCard,inverse:matrix.clone().invert()});
  }
  for(const child of [...body.children])visit(child,new T.Matrix4());
  const rails=[];
  for(const [end,reach] of [[-1,front],[1,rear]]){
    const group=new T.Group();group.name='Exposed bumper mounts';
    for(const x of [-.52,0,.52]){
      const bracket=new T.Mesh(new T.BoxGeometry(x===0?1.44:.065,x===0?.115:.20,x===0?.09:.23),x===0?housing:steel);
      bracket.position.set(x,.40,end*(reach-(x===0?.27:.21)));group.add(bracket);
    }
    group.visible=false;body.add(group);rails.push(group);
  }
  for(const [i,part] of parts.entries()){
    part.name=['Front bumper','Rear bumper','Left mirror','Right mirror'][i]??'Broken lamp housing';
    part.visible=false;body.add(part);
  }
  const stages=Array(8).fill(0),anchors=parts.map(()=>new T.Vector3());
  function apply(condition){
    const l=condition.levels;
    const severity=[Math.max(l[0],l[1]),Math.max(l[2],l[3]),l[4],l[5],...l.slice(0,4)];
    for(let i=0;i<8;i++){
      stages[i]=severity[i]>=missing&&i<4?2:severity[i]>=loose?1:0;
      parts[i].visible=stages[i]===1;
      if(i<2){
        const end=i?1:-1;
        anchors[i].set((l[i*2]>l[i*2+1]?1:-1)*width*.72,.44,end*((i?rear:front)-.26));
        const rail=rails[i],left=l[2*i],right=l[2*i+1];
        rail.visible=stages[i]>0;
        rail.position.z=-end*.16*(left+right);
        rail.rotation.y=end*(right-left)*.22;
      }else if(i<4)anchors[i].set((i===2?-1:1)*(width-.09),mirrorY,mirrorZ);
    }
    const clean=l.every(n=>n===0);
    for(const row of rows){
      const {geo,original,points,groups,fixed}=row,p=geo.attributes.position;
      row.obj.geometry=clean?original:geo;
      if(clean)continue;
      for(let i=0;i<p.count;i++){
        v.fromArray(points,i*3);
        const {x,y,z}=v,end=z>0?1:0,sign=end?1:-1,reach=end?rear:front;
        const blend=clamp(.5+x/(width*1.45),0,1);
        const force=T.MathUtils.lerp(l[end*2],l[end*2+1],blend);
        const length=T.MathUtils.smoothstep(Math.abs(z),reach-1.16,reach);
        const weight=force*length*(1-T.MathUtils.smoothstep(y,1.12,1.5));
        // Shorten the rail, pinch the shoulder and fold the deck upwards behind the crushed nose.
        v.z-=sign*.49*weight;
        v.x-=x*.16*weight;
        v.y+=weight*T.MathUtils.lerp(-.11,.23*Math.sin(length*4.4+.2)-.055,T.MathUtils.smoothstep(y,.51,.70));
        const flank=l[x>0?5:4]*T.MathUtils.smoothstep(Math.abs(x),.63,.87)*
          (1-T.MathUtils.smoothstep(Math.abs(z),.92,1.75))*(1-T.MathUtils.smoothstep(Math.abs(y-.67),.12,.45));
        v.x-=Math.sign(x)*flank*(.115+.055*Math.cos(z*4.1));
        // The broad interior door card tucks behind the creased outer skin.
        if(row.doorCard)v.x-=Math.sign(x)*l[x>0?5:4]*.19;
        v.applyMatrix4(row.inverse);p.setXYZ(i,v.x,v.y,v.z);
      }
      p.needsUpdate=true;
      if(row.obj.isMesh){
        const keep=row.visibleIndex;
        keep.array.set(fixed);let count=fixed.length;
        for(let i=0;i<8;i++)if(!stages[i]){
          keep.array.set(groups[i],count);count+=groups[i].length;
        }
        // Compute normals for the complete shell, then draw the fitted triangles.
        geo.setIndex(original.index);geo.computeVertexNormals();
        keep.needsUpdate=true;geo.setIndex(keep);geo.setDrawRange(0,count);
        if(row.baseNormals){
          const n=geo.attributes.normal,rest=original.attributes.normal,base=row.baseNormals;
          for(let i=0;i<n.count;i++){
            v.set(rest.getX(i)+n.getX(i)-base.getX(i),rest.getY(i)+n.getY(i)-base.getY(i),
              rest.getZ(i)+n.getZ(i)-base.getZ(i)).normalize();
            n.setXYZ(i,v.x,v.y,v.z);
          }
          n.needsUpdate=true;
        }
      }
      geo.computeBoundingSphere();
    }
  }
  function pose(time,speed){
    for(let i=0;i<4;i++)if(stages[i]){
      const part=parts[i],a=anchors[i],s=Math.sign(a.x);
      const wobble=Math.sin(time*12)*Math.min(.045,Math.abs(speed)*.003);
      part.rotation.set(0,i<2?-.11*s*(i?1:-1):-.85*s,i<2?s*(.16+wobble):.28*s);
      part.position.copy(a).sub(v.copy(a).applyQuaternion(part.quaternion));
    }
  }
  return {apply,pose,parts,stages,anchors};
}

export function cabBodywork(scene,bodies){
  let state=bodyCondition(),dirty=true,current,rig,emitBreak=false,steam=0,lastTime;
  const rigs=new Map(),pieces=[],puffs=[];
  const smoke=plumeTexture();
  for(let i=0;i<8;i++){
    const p=new T.Sprite(new T.SpriteMaterial({map:smoke,color:0xe1dfd8,transparent:true,depthWrite:false}));
    p.name='Radiator steam';p.visible=false;scene.add(p);puffs.push(p);
  }
  function discard(piece){
    scene.remove(piece.mesh);
    for(const child of piece.mesh.children)child.geometry.dispose();
  }
  function clearEffects(){
    for(const p of pieces)discard(p);
    pieces.length=0;steam=0;
    for(const puff of puffs)puff.visible=false;
  }
  function release(index,cab){
    const source=rig.parts[index];
    if(!source.children.length)return;
    source.updateWorldMatrix(true,true);
    const mesh=new T.Group(),bounds=new T.Box3();
    for(const child of source.children){
      const g=child.geometry.toNonIndexed();
      g.applyMatrix4(child.matrixWorld);g.computeBoundingBox();bounds.union(g.boundingBox);
      const chip=new T.Mesh(g,child.material);
      chip.castShadow=chip.receiveShadow=true;mesh.add(chip);
    }
    const origin=bounds.getCenter(new T.Vector3());
    mesh.position.copy(origin);scene.add(mesh);
    for(const child of mesh.children)child.geometry.translate(-origin.x,-origin.y,-origin.z);
    if(pieces.length===4)discard(pieces.shift());
    const side=index===2?-1:1;
    pieces.push({mesh,half:bounds.getSize(new T.Vector3()).multiplyScalar(.5),age:0,vx:(cab.vx||0)*.55+side*Math.cos(cab.yaw),vz:(cab.vz||0)*.55+side*Math.sin(cab.yaw),vy:1.3,spin:side*2.1});
  }
  return {
    saved:()=>state,
    restore(saved){state=bodyCondition(saved);dirty=true;emitBreak=false;clearEffects();},
    impact(cab,e,dose){
      if(!dose)return;
      const other=e.a===cab?e.b:e.a;
      const changed=damageBody(state,cab,e,Math.min(.68,dose*.69),e.kind==='vehicle'?vehiclePaint(other):null);
      const dz=(e.z-cab.z)*Math.cos(cab.yaw)-(e.x-cab.x)*Math.sin(cab.yaw);
      if(dz< -1.45&&e.strength>12)steam=1.8;
      if(changed)dirty=emitBreak=true;
    },
    update(cab,id,time){
      const dt=clamp(time-(lastTime??time),0,.1);lastTime=time;
      if(current!==id){
        // Prepare only the selected taxi during loading or at the dealership.
        current=id;rig=rigs.get(id);
        if(!rig){rig=buildRig(bodies[id],id);rigs.set(id,rig);}
        dirty=true;
      }
      if(dirty){
        const previous=rig.stages.slice();
        rig.apply(state);rig.pose(time,cab.speed);
        if(emitBreak)for(let i=0;i<4;i++)if(previous[i]<2&&rig.stages[i]===2)release(i,cab);
        dirty=emitBreak=false;
      }else rig.pose(time,cab.speed);
      for(let i=pieces.length-1;i>=0;i--){
        const p=pieces[i],m=p.mesh;p.age+=dt;
        if(p.age>5){discard(p);pieces.splice(i,1);continue;}
        p.vy-=9.81*dt;m.position.x+=p.vx*dt;m.position.z+=p.vz*dt;m.position.y+=p.vy*dt;
        m.rotation.z+=p.spin*dt;
        const angle=m.rotation.z;
        const floor=groundHeight(m.position.x,m.position.z)+p.half.y*Math.abs(Math.cos(angle))+p.half.x*Math.abs(Math.sin(angle));
        if(m.position.y<floor){m.position.y=floor;p.vy=Math.max(0,-p.vy*.20);p.spin*=.74;p.vx*=.87;p.vz*=.87;m.rotation.z*=Math.exp(-dt*5);}
      }
      if(steam>0){
        steam-=dt;
        for(const [i,p] of puffs.entries()){
          const phase=(time*1.1+i/8)%1;
          p.visible=steam>0;p.position.set(cab.x+Math.sin(cab.yaw)*1.55+.14*Math.sin(i*5+phase),groundHeight(cab.x,cab.z)+.85+phase*1.08,cab.z-Math.cos(cab.yaw)*1.55+phase*.20);
          p.scale.setScalar(.18+phase*.58);p.material.opacity=.28*(1-phase)*Math.min(1,steam*4);
        }
      }
    }
  };
}
