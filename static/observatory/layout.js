import * as T from '../nuclear-tank-mobile/vendor/three.module.js';
import {kit} from '../lighting/mesh.js';
const {PI,sin,cos}=Math,turn=2*PI;
export const views=[
  ['Terrace',3.04,8.36,-.51,.125],
  ['Refractor',-3.96,5.25,.921,-.081],
  ['Ridge',-7.44,-5.56,-.99,.041],
  ['Dome',-4.06,-1.84,1.24,.286]
];
const chalk=0xe8e0cd,brass=0xdca65e,blue=0x293746,steel=0x625f57,rust=0x865038;
export function build(){
  const {add,plane,box,tube,rod,ball,lamp,block,random,finish}=kit(19);
  // A tiled circular deck with a radial iron rail. Concentric rings keep the
  // baked wall lighting smooth near its edge.
  const ring=new T.RingGeometry(.0001,13,360,99);
  add(ring,0x998a7c,0,0,0,[-PI/2,0,0],1);
  tube(steel,0,-.72,0,13.02,1.4,0,0,13.02,true,196);
  tube(0x71665b,0,-4.65,0,12.86,6.6,0,0,12.86,true,110);
  function around(r,a,y){return [r*sin(a),y,r*cos(a)];}
  for(let i=0;i<60;i++){
    const a=i*turn/60,b=(i+1)*turn/60;
    const x=12.65*sin(a),z=12.65*cos(a);
    tube(blue,x,.52,z,.042,1.04,2);
    tube(brass,x,.083,z,.096,.166,2);
    for(const y of [.255,.64,1.04])
      rod(y===1.04?brass:steel,around(12.65,a,y),around(12.65,b,y),y===1.04?.044:.018,2);
    if(i%6===0){
      tube(blue,x,.45,z,.124,.89,2);
      tube(0xffc465,x,.841,z,.122,.191,3,0,.122,false);
      tube(brass,x,.986,z,.18,.126,2,0,.105);
      lamp(x*.989,.81,z*.989,.102,1.61,0);
    }
  }
  const X=4.3,Z=-5.15;
  const orbit=(a,r,y)=>[X+sin(a)*r,y,Z+cos(a)*r];
  // Split cladding leaves a real slit through which to see the instrument.
  for(const [r,y,h,c] of [[4.31,1.795,3.59,chalk],[4.44,.213,.426,steel],
    [4.46,3.517,.191,steel],[4.58,3.74,.22,chalk],[4.38,4.03,.331,blue]]){
    add(new T.CylinderGeometry(r,r,h,159,Math.ceil(h/.13)),c,X,y,Z,0,0);
  }
  for(let i=0;i<36;i++){
    const a=turn*i/36,b=a+turn/36;
    rod(blue,orbit(a,4.54,3.83),orbit(a,4.54,4.46),.024,2);
    for(const h of [4.15,4.46])rod(blue,orbit(a,4.54,h),orbit(b,4.54,h),.023,2);
  }
  const yaw=-.675;
  const dz=4.13;
  const hemisphere=new T.SphereGeometry(4.24,138,44,.201,turn-.402,0,PI/2);
  add(hemisphere,chalk,X,dz,Z,PI/2+yaw,4);
  const lining=new T.SphereGeometry(4.17,94,33,.201,turn-.402,0,PI/2);
  const ix=lining.index.array;
  for(let i=0;i<ix.length;i+=3)[ix[i],ix[i+1]]=[ix[i+1],ix[i]];
  lining.computeVertexNormals();add(lining,blue,X,dz,Z,PI/2+yaw,4);
  const arc=(a,j)=>orbit(a,4.272*cos(j),dz+4.272*sin(j));
  for(let i=0;i<=26;i++){
    const a=yaw+.201+(turn-.402)*i/26;
    for(let k=0;k<22;k++){
      rod(i%26?0xbab9ae:blue,arc(a,k*PI/44),arc(a,(k+1)*PI/44),i%26?.018:.106,2);
    }
  }
  for(let i=1;i<4;i++){
    const j=i*.367,r=4.244*cos(j);
    add(new T.TorusGeometry(r,.026,6,136,turn-.402),steel,X,dz+4.244*sin(j),Z,[PI/2,0,PI/2-yaw+.201],2);
  }
  ball(steel,X,8.38,Z,.194,2,true);
  function telescope(cy,x,z,a,pitch,s){
    const axis=[sin(a)*cos(pitch),sin(pitch),cos(a)*cos(pitch)];
    const rot=[0,0,0];
    const quat=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(...axis));
    function part(t,len,r,c,id=2){
      const g=new T.CylinderGeometry(r*s,r*s,len*s,40,3);
      g.applyQuaternion(quat);
      add(g,c,x+axis[0]*t*s,cy+axis[1]*t*s,z+axis[2]*t*s,rot,id);
    }
    part(0,1.55,.146,blue);
    part(-.88,.32,.069,brass);part(-1.08,.096,.096,blue);
    for(const t of [-.726,-.45,-.4,.012,.094,.61,.72])part(t,.037,.158,brass);
    part(.765,.235,.186,brass);part(.891,.029,.161,0x122135,5);
    part(.917,.026,.194,brass);
    part(.933,.012,.167,0x132734,5);
    ball(brass,x,cy-.19*s,z,.15*s,2,true);
  }
  telescope(4.33,X,Z,yaw,.46,3.79);
  lamp(X-2.1,4.86,Z+2.12,.36,9.2,1);
  for(let i=0;i<13;i++){
    const a=turn*i/13-.45;
    const frame=(w,h,d,r,y,c,id=0)=>box(c,...orbit(a,r,y),w,h,d,id,a,.21);
    if(i===0){
      frame(1.57,2.84,.182,4.31,1.41,steel);
      frame(1.32,2.65,.21,4.33,1.325,rust,6);
      frame(.91,1.04,.226,4.34,1.82,0xffaf58,3);
      frame(.041,1.06,.23,4.36,1.82,steel);
      frame(.91,.047,.23,4.36,1.82,steel);
      ball(brass,...orbit(a+.098,4.54,1.07),.054,2);
      frame(1.91,.135,.51,4.33,2.86,steel);
      continue;
    }
    frame(1.43,1.67,.128,4.307,1.86,blue);
    frame(1.261,1.51,.14,4.32,1.86,0xffbf69,3);
    frame(.044,1.53,.149,4.33,1.86,blue);
    frame(1.31,.052,.15,4.33,2.154,blue);
    frame(1.57,.106,.34,4.312,.981,chalk);
    lamp(...orbit(a,4.75,1.92),.241,2.39,1);
  }
  for(const a of [-.69,-.21,-1.65,.267]){
    box(steel,...orbit(a,4.51,2.21),.216,.68,.178,2,a);
    ball(0xffce83,...orbit(a,4.633,2.21),.131,3);
    lamp(...orbit(a,4.832,2.21),.131,3.91,1);
  }
  // Brass refractor, equatorial adjustment wheels and wood tripod.
  const tx=-1.35,tz=3.13;
  for(let j=0;j<3;j++){
    const a=j*turn/3;
    for(const side of [-1,1]){
      const p=r=>[tx+sin(a)*r+.039*side*cos(a),tz+cos(a)*r-.039*side*sin(a)];
      const [x,z]=p(.71),[u,v]=p(.118);
      rod(rust,[x,.028,z],[u,1.15,v],.042,6);
      tube(brass,x,.068,z,.05,.136,2);
      rod(steel,[tx,.47,tz],[(x+u)*.5,.58,(z+v)*.5],.017,2);
    }
  }
  tube(blue,tx,1.154,tz,.205,.134,2);
  tube(brass,tx,1.261,tz,.134,.107,2);
  tube(blue,tx,1.405,tz,.087,.26,2);
  for(const dx of [-.22,.22]){
    add(new T.TorusGeometry(.113,.013,10,32),brass,tx+dx,1.411,tz,PI/2,2);
    for(let j=0;j<6;j++)rod(brass,[tx+dx,1.411,tz],[tx+dx,1.411+.11*cos(j*PI/3),tz+.11*sin(j*PI/3)],.008,2);
    rod(brass,[tx,1.411,tz],[tx+dx,1.411,tz],.037,2);
  }
  telescope(1.71,tx,tz,-1.69,.32,1.23);
  block(tx,tz,1.16,1.19);
  // Survey markers and the service bench.
  for(const z of [-7.61,7.45]){
    for(let i=0;i<5;i++)box(rust,6.73,.493,z+.114*i,2.336,.077,.099,6,0,.14);
    for(const x of [5.85,7.61])box(steel,x,.224,z+.22,.129,.45,.49,2);
    block(6.73,z+.224,2.34,.65);
  }
  for(let i=0;i<170;i++){
    const a=random()*turn,r=13.8+random()*6;
    const g=new T.DodecahedronGeometry(1+random()*2.25,0);
    // Polyhedra are supplied unindexed.
    g.setIndex(Array.from({length:g.attributes.position.count},(_,k)=>k));
    add(g,0x696057,...around(r,a,-3.75+1.34*random()),a,7);
  }
  return finish();
}
