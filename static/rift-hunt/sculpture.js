import * as T from 'three';

const V=(...p)=>new T.Vector3(...p),tau=Math.PI*2;

// Small skinned sculptures. Bind coordinates are in metres, facing +Z.
export function sculpture(detail){
  const parts=[],bones=[];
  function joint(point){
    const b=new T.Bone();b.position.copy(point);bones.push(b);return bones.length-1;
  }
  function piece(g,tint,index,region=0){
    const pos=g.attributes.position,n=pos.count,ids=[],weights=[],colors=[],zones=[];
    const shade=typeof tint==='function';
    const c=new T.Color(shade?0xffffff:tint);
    for(let i=0;i<n;i++){
      const blend=typeof index==='function'?index(pos.getZ(i),pos.getY(i)):[index,0,0];
      ids.push(blend[0],blend[1],0,0);weights.push(1-blend[2],blend[2],0,0);
      if(shade)tint(c,i,pos);
      colors.push(c.r,c.g,c.b);zones.push(region);
    }
    g.deleteAttribute('uv');
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    g.setAttribute('skinIndex',new T.Uint16BufferAttribute(ids,4));
    g.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
    g.setAttribute('zone',new T.Float32BufferAttribute(zones,1));
    parts.push(g);
  }
  function oval(point,w,h,d,tint,bone,zone=0,tilt=0,yaw=0){
    const g=new T.SphereGeometry(1,detail?14:8,detail?10:5);
    g.scale(w,h,d).rotateX(tilt).rotateY(yaw).translate(...point.toArray());
    piece(g,tint,bone,zone);
  }
  // Interpolate the section centers and radii independently. A slight
  // dorsal keel and compressed belly keep the trunk from looking tubular.
  function loft(sections,sides,steps,color,bone,zone=0,offset=V(),ridge=0){
    if(!detail){sides=Math.max(7,Math.ceil(sides*.58));steps=Math.ceil(steps*.55);}
    const path=new T.CatmullRomCurve3(sections.map(([z,y])=>V(0,y,z)),false,'catmullrom',.42);
    const radius=new T.CatmullRomCurve3(sections.map(([z,y,w,h])=>V(w,h,0)),false,'catmullrom',.38);
    const g=new T.BufferGeometry(),pos=[],indices=[];
    for(let j=0;j<=steps;j++){
      const t=j/steps,c=path.getPoint(t),r=radius.getPoint(t),dir=path.getTangent(t);
      for(let k=0;k<sides;k++){
        const a=tau*k/sides,cos=Math.cos(a),sin=Math.sin(a);
        const y=cos*r.y+ridge*Math.pow(Math.max(0,cos),18)*r.y;
        const x=Math.max(.001,r.x)*sin*(1-.12*cos);
        pos.push(offset.x+x,offset.y+c.y+dir.z*y,offset.z+c.z-dir.y*y);
        const i=j*sides+k,n=j*sides+(k+1)%sides;
        if(j)indices.push(i-sides,i,n,n,n-sides,i-sides);
      }
    }
    g.setIndex(indices);g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.computeVertexNormals();piece(g,color,bone,zone);
  }
  // Wind a closed ring at each station. Shade and bone weights are baked
  // in the bind pose, including the dark seams between overlapping scales.
  function rings(n,steps,point,color,bone,zone=1,cap=false){
    const xyz=[],tri=[];
    for(let j=0;j<=steps;j++)for(let k=0;k<n;k++){
      const p=point(j/steps,tau*k/n,j,k);
      xyz.push(p.x,p.y,p.z);
      const i=j*n+k,b=j*n+(k+1)%n;
      if(j)tri.push(i-n,i,b,b,b-n,i-n);
    }
    if(cap){
      const end=n*steps;
      for(let k=1;k<n-1;k++)tri.push(0,k,k+1,end,end+k+1,end+k);
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    g.setIndex(tri);g.computeVertexNormals();piece(g,color,bone,zone);
  }

  // Sections are [z, centre height, half width, half depth, lateral offset].
  // A constant section plane keeps gumlines and the foot pads level.
  function sections(rows,color,bone,zone=1,vertical=false,round=.86){
    const curve=pts=>new T.CatmullRomCurve3(pts,false,'catmullrom',.39);
    const spine=curve(rows.map(([z,y,,,x])=>V(x||0,y,z)));
    const size=curve(rows.map(([,,w,h])=>V(w,h,0)));
    const n=detail?20:10,steps=(rows.length-1)*(detail?3:2);
    const edge=x=>Math.sign(x)*Math.abs(x)**round;
    let center,r;
    rings(n,steps,(t,a,j,k)=>{
      if(!k){center=spine.getPoint(t);r=size.getPoint(t);}
      const p=center.clone();
      p.x+=edge(Math.sin(a))*Math.max(.0001,r.x);
      p[vertical?'z':'y']+=edge(Math.cos(a))*Math.max(.0001,r.y);
      return p;
    },color,bone,zone,true);
  }
  // A bent taper for horns, claws, quills and teeth. The cross section
  // follows the tangent so a curved tip stays sharp in profile.
  function spike(root,bend,tip,r,color,bone,flat=1,small=false){
    const curve=new T.QuadraticBezierCurve3(root,bend,tip);
    const dir=tip.clone().sub(root).normalize();
    const ref=Math.abs(dir.x)>.83?V(0,0,1):V(1,0,0);
    const n=small?5:detail?13:7,steps=small?3:detail?12:5;
    const axis=V(),cross=V();
    let p;
    rings(n,steps,(t,a,j,k)=>{
      if(!k){
        const normal=curve.getTangent(t);
        axis.copy(ref).addScaledVector(normal,-ref.dot(normal)).normalize();
        cross.crossVectors(normal,axis);p=curve.getPoint(t);
      }
      const w=r*(.005+(1-t)**.84)*(1+.036*Math.cos(5*a)+.017*Math.sin(33*t));
      return p.clone().addScaledVector(axis,w*Math.sin(a)*flat).addScaledVector(cross,w*Math.cos(a));
    },(c,i)=>c.setHex(color).multiplyScalar(.44+.66*Math.sqrt(Math.floor(i/n)/steps)),bone,small?2:1);
  }
  return {parts,bones,joint,piece,oval,loft,rings,sections,spike};
}
