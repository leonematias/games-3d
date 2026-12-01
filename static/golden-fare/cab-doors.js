import * as T from 'three';

// Split triangles on the stamped rear-door outline. Carry the source normals, UVs and colours through each cut.
function partition(geometry,side){
  const attr=Object.entries(geometry.attributes),stride=attr.reduce((n,[,a])=>n+a.itemSize,0);
  const order=geometry.index?.array??Array.from({length:geometry.attributes.position.count},(_,i)=>i);
  const solid=[],leaf=[],p=geometry.attributes.position;
  const planes=[v=>side*v[0]-.595,v=>v[1]-.39,v=>1.49-v[1],v=>v[2]+.085-.042*(v[1]-.5),
    v=>1.33-v[2]-.33*(v[1]-.38),v=>.69-v[2]+.82*(v[1]-.39)];
  const read=i=>attr.flatMap(([,a])=>Array.from(a.array.subarray(i*a.itemSize,(i+1)*a.itemSize)));
  function fan(poly,out){for(let i=1;i+1<poly.length;i++)out.push(...poly[0],...poly[i],...poly[i+1]);}
  for(let k=0;k<order.length;k+=3){
    const points=[order[k],order[k+1],order[k+2]];
    let fragment=points.map(read);
    if(points.every(i=>p.getX(i)*side<.595)){fan(fragment,solid);continue;}
    for(const plane of planes){
      const inside=[],outside=[];
      for(let i=0;i<fragment.length;i++){
        const v=fragment[i],w=fragment[(i+1)%fragment.length],a=plane(v),b=plane(w);
        (a>=0?inside:outside).push(v);
        if((a>=0)!==(b>=0)){
          const t=a/(a-b),edge=v.map((x,j)=>x+t*(w[j]-x));inside.push(edge);outside.push(edge);
        }
      }
      fan(outside,solid);fragment=inside;if(!fragment.length)break;
    }
    fan(fragment,leaf);
  }
  function construct(data){
    const g=new T.BufferGeometry(),count=data.length/stride;let offset=0;
    for(const [name,a] of attr){
      const v=new Float32Array(count*a.itemSize);
      for(let i=0;i<count;i++)for(let j=0;j<a.itemSize;j++)v[i*a.itemSize+j]=data[i*stride+offset+j];
      g.setAttribute(name,new T.BufferAttribute(v,a.itemSize));offset+=a.itemSize;
    }
    g.computeBoundingSphere();return g;
  }
  return leaf.length?[construct(solid),construct(leaf)]:null;
}
export function cabDoors(body){
  const pieces=body.children.filter(o=>o.isMesh&&['Body','Paint','Glass','Chrome','Door livery'].includes(o.name));
  const trim=new T.MeshStandardMaterial({color:'#474940',roughness:.85});
  const sill=new T.MeshStandardMaterial({color:'#cba345',metalness:.28,roughness:.38});
  const pivots=[];
  for(const side of [-1,1]){
    const pivot=new T.Group();pivot.name=side<0?'Left rear door':'Right rear door';
    pivot.position.set(side*.85,0,-.064);body.add(pivot);pivots.push(pivot);
    for(const mesh of pieces){
      const split=partition(mesh.geometry,side);if(!split)continue;
      const old=mesh.geometry;mesh.geometry=split[0];old.dispose();
      const moved=new T.Mesh(split[1],mesh.material);moved.name=mesh.name+' leaf';
      moved.position.copy(pivot.position).negate();moved.castShadow=mesh.castShadow;moved.receiveShadow=mesh.receiveShadow;pivot.add(moved);
    }
    // The inner card fills the metal panel below the window when viewed through the opening.
    const card=new T.Mesh(new T.BoxGeometry(.072,.56,.79),trim);
    card.position.set(-side*.055,.72,.46);pivot.add(card);
    const pull=new T.Mesh(new T.BoxGeometry(.055,.07,.29),sill);
    pull.position.set(-side*.105,.87,.39);pivot.add(pull);
  }
  let chosen=1,angle=0,opened=false;
  return {update(cab,service,goal,dt,occupied){
    if(service>0&&!occupied&&goal){
      const side=(goal.x-cab.x)*Math.cos(cab.yaw)+(goal.z-cab.z)*Math.sin(cab.yaw);
      if(!opened){chosen=Math.sign(side)||1;opened=true;}
    }else opened=false;
    const target=opened?T.MathUtils.smoothstep(service,.075,.55)*1.03:0;
    angle=T.MathUtils.damp(angle,target,opened?12:8,dt);
    if(angle<.002&&!opened)angle=0;
    pivots.forEach((p,i)=>p.rotation.y=(i?1:-1)===chosen?chosen*angle:0);
    return chosen;
  }};
}
