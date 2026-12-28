import * as T from 'three';

const {sin,cos,PI}=Math;

// Denser rings at the foot where the trunk flutes into the buttresses.
export function trunk(far=false) {
  const n=far?8:24;
  const rings=far?[0,.1,.52,1]:[0,.016,.043,.085,.15,.26,.46,.68,.86,1];
  const g=new T.PlaneGeometry(1,1,n,rings.length-1);
  const {position:p,uv}=g.attributes;
  for(let i=0;i<p.count;i++){
    const a=uv.getX(i)*2*PI,t=rings[rings.length-1-Math.floor(i/(n+1))];
    const r=(1-.64*t+.42*Math.exp(-22*t))*(1+.082*sin(5*a+4*t)+.053*cos(9*a-2*t));
    p.setXYZ(i,sin(a)*r+.22*sin(7*t),t,cos(a)*r+1.5*t*t);
    uv.setXY(i,3*uv.getX(i),7*t);
  }
  g.computeVertexNormals();
  const norm=g.attributes.normal,v=new T.Vector3(),u=v.clone();
  for(let j=0;j<norm.count;j+=n+1){
    v.fromBufferAttribute(norm,j).add(u.fromBufferAttribute(norm,j+n)).normalize();
    for(const k of [j,j+n])norm.setXYZ(k,v.x,v.y,v.z);
  }
  return g;
}

export function cord(points,radius,steps=11,sides=6,tiles=2){
  const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
  const g=new T.TubeGeometry(curve,steps,1,sides);
  const {position:p,uv}=g.attributes,v=new T.Vector3();
  for(let i=0;i<p.count;i++){
    const t=uv.getX(i),a=uv.getY(i),center=curve.getPointAt(t);
    v.fromBufferAttribute(p,i).sub(center).multiplyScalar(radius(t,a)).add(center);
    p.setXYZ(i,v.x,v.y,v.z);uv.setXY(i,a,t*tiles);
  }
  g.computeVertexNormals();
  return g;
}

export function stone(detail){
  const g=new T.IcosahedronGeometry(1,detail);
  const {position:p}=g.attributes;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const r=.98+.11*sin(x*6+z*4)*cos(y*5-z*3)+.07*cos(x*4-y*4);
    p.setXYZ(i,r*x+.1*y,y*r*(1.25-.41*y*y),r*z);
  }
  g.computeVertexNormals();
  return g;
}

// Fronds are bent around a central rib. Twist the two halves independently
// so that their highlights diverge when the camera moves past them.
export function foliage(tile,kind='cluster'){
  const blade=kind==='blade',fern=tile===0||tile===2;
  const g=new T.PlaneGeometry(1,1,blade?4:2,blade?9:2);
  const {position:p,uv}=g.attributes,weight=[];
  for(let i=0;i<p.count;i++){
    const u=uv.getX(i),t=uv.getY(i),s=u*2-1;
    if(blade){
      const fold=Math.abs(s)*(.063+.026*sin(t*28+s))+.048*s*sin(t*7);
      p.setXYZ(i,s*.5+.064*sin(t*4),t*(1.78-(fern?1.41:1.06)*t)+fold-.12*s*s*t,t*(.41+.52*t)-.064*s*s);
    }else if(kind==='litter'){
      p.setXYZ(i,s*.5,.07*s*s+.04*sin(t*4)+.036*s,.5-t);
    }else{
      p.setXYZ(i,.5*s,t-(kind==='drape'?1:0),.16*s*s+.15*sin(PI*t));
    }
    weight.push(kind==='litter'?0:kind==='drape'?(1-t)**2:t*t*(1+.1*s));
    uv.setXY(i,(tile%2)*.5+.006+.488*u,(tile<2?.5:0)+.006+.488*t);
  }
  g.setAttribute('flex',new T.Float32BufferAttribute(weight,1));
  g.computeVertexNormals();
  return g;
}
