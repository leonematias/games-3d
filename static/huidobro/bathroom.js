import * as T from 'three';
import {box,group,cyl,mesh,oval,rod,tube,panel,pi,white,iron} from '../navidad/mesh.js';
import {sheet,soft} from './house.js';

const pink=0xffb8c7,steel=0xbbc1c7,trim=0x641d2c;
function tile(g,x,z,w,yaw,aged=false){
  const a=group(g,x,0,z);a.rotation.y=yaw;
  sheet(a,'rosette',0,1.05,0,w,2.1,0,0,w/.15,14,.05);
  box(a,trim,0,2.106,.003,w,.018,.012);
  sheet(a,aged?'worn':'plaster',0,2.55,0,w,.9);
}
function shower(g){
  rod(g,steel,[-1.9,2.04,.16],[-1.9,1.98,.35],.02,.043);
  rod(g,white,[-2.8,1.973,.59],[-1,1.973,.59],.013);
  const curtain=sheet(g,'shower',-1.94,.985,.59,1.65,1.892,0,0,2,1,.021);
  const p=curtain.geometry.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),t=x*42+.17*Math.sin(5*y+7*x);
    p.setXYZ(i,x,y+.009*Math.cos(t),.037*Math.sin(t)+.01*Math.sin(2*t+y));
  }
  curtain.geometry.computeVertexNormals();
  for(let i=0;i<12;i++)mesh(g,new T.TorusGeometry(.041,.004,5,16),steel,-2.755+.149*i,1.952,.59).rotation.y=pi/2;
  for(const [x,z,c,h] of [[-1.065,.672,0x192139,1.01],[-2.737,.785,0xb7c9a1,.54]]){
    const y=x<-2?1.48:1.913;
    rod(g,steel,[x,y,z],[x< -2?-2.8:-1,y,z],.012);
    for(let i=-1;i<2;i++){
      const end=[x+.016*i,y-h+.048*i,z+.069*i];
      rod(g,c,end,[x,y,z],.054,.024);
      rod(g,c,[end[0],end[1]+.001,end[2]],[end[0],end[1]+.008,end[2]],.055);
    }
  }
}
// Sweep a rounded rectangular section from the pedestal, over the glazed rim
// and down the inside of the bowl. The tap deck stays wider at the back.
export function basin(g,x,z,yaw,sink,color=pink){
  const a=group(g,x,0,z);a.rotation.y=yaw;
  const h=sink?.825:.398,w=sink?.33:.193,d=sink?.247:.268;
  const profile=[[.44,0],[.46,.017],[.37,.06],[.29,h-.222],[.45,h-.183],
    [.81,h-.139],[.98,h-.071],[1,h-.023],[.99,h],[.95,h+.006],[.85,h+.004],
    [.816,h-.009],[.78,h-.069],[.651,h-.119],[.48,h-.14],[.08,h-.159],[0,h-.159]];
  const geo=new T.PlaneGeometry(1,1,48,profile.length-1),p=geo.attributes.position;
  for(let i=0;i<p.count;i++){
    const j=Math.floor(i/49),[r,y]=profile[j],t=2*pi*(i%49)/48;
    const arc=q=>Math.sign(q)*Math.abs(q)**(j<5?.88:.67);
    p.setXYZ(i,w*r*arc(Math.cos(t)),y,d*r*arc(Math.sin(t))+(j>9?.036:0));
  }
  geo.computeVertexNormals();
  mesh(a,geo,color);
  cyl(a,steel,0,h-.153,.03,.032,.009);
  cyl(a,iron,0,h-.147,.03,.021,.004);
  for(const u of [-1,0,1]){
    const v=u*(sink?.117:.104);
    cyl(a,steel,v,h+.011,-.189,.032,.022);
    cyl(a,steel,v,h+.041,-.189,.024,.045);
    cyl(a,0xe2dfd1,v,h+.065,-.189,.02,.004);
  }
  if(sink)tube(a,steel,[[0,.864,-.189],[0,.93,-.16],[0,.954,-.064],[0,.93,-.031]],.018);
}
function vanity(g){
  basin(g,-2.548,1.265,pi/2,true);
  const a=group(g,-2.8,0,1.265);a.rotation.y=pi/2;
  box(a,steel,0,1.444,.052,.702,.556,.104);
  for(const x of [-.115,.115])box(a,iron,x,1.444,.111,.005,.54,.005);
  box(a,steel,0,1.018,.057,.565,.014,.114);
  for(const [x,y,z,c,h] of [[.239,.826,.109,0x40a570,.113],[.153,1.025,.055,white,.153],
    [.241,1.025,.055,0x1658a2,.08],[-.422,1.016,.059,0xeb981a,.128]]){
    cyl(a,c,x,y+h/2,z,.031,h);
    cyl(a,white,x,y+h,z,.019,.032);
    box(a,white,x+.012,y+h+.021,z,.045,.009,.014);
  }
  cyl(a,0xb9afb9,-.193,1.076,.062,.043,.102);
  for(let j=0;j<3;j++){
    const x=-.193+(j-1)*.034;
    rod(a,[0x8b43b9,0x199e77,white][j],[-.193,1.069,.06],[x,1.226,.081],.007);
    box(a,white,x,1.213,.088,.012,.027,.012);
  }
  soft(a,white,-.42,.964,.058,.161,.104,.109);
  tube(a,white,[[-.47,.95,.09],[-.52,.704,.06],[-.39,.616,.067],[-.398,.948,.078]],.006);
  cyl(a,steel,0,1.89,.021,.076,.042).rotation.x=pi/2;
  rod(a,steel,[0,1.89,.04],[0,1.866,.157],.022,.033);
  oval(a,new T.MeshBasicMaterial(),0,1.85,.19,.05,.051,.063);
}
// Rotate the fixtures together, keeping the vanity on the left as you enter.
const originX=-5.26,originZ=5.91;
export function bathroom(root){
  const g=group(root,originX,0,originZ);g.rotation.y=pi;
  tile(g,-2.8,1.125,1.93,pi/2);
  tile(g,-1,1.125,1.93,-pi/2);
  tile(g,-1.9,.16,1.8,0,true);
  for(const x of [-2.585,-1.215])tile(g,x,2.09,.43,pi);
  sheet(g,'plaster',-1.9,2.55,2.09,.94,.9,pi);
  sheet(g,'plaster',-1.9,3,1.125,1.8,1.93,0,pi/2);
  sheet(g,'loops',-1.9,0,1.125,1.8,1.93,0,-pi/2,6,5,.035);
  box(g,0x917745,-1.847,.004,.91,.138,.008,.138);
  for(let i=0;i<16;i++)cyl(g,iron,-1.847+.049*Math.cos(i*pi/8),.009,.91+.049*Math.sin(i*pi/8),.005,.003);
  for(let i=0;i<7;i++)box(g,'door',-1.49-i*.014,1.024,2.147,.02,2.048,i%2?.123:.137).rotation.y=i%2?.19:-.19;
  box(g,white,-2.575,1.92,2.025,.219,.287,.122);
  panel(g,'wallFan',-2.575,1.92,1.959,.218,.286,pi);
  shower(g);vanity(g);
  basin(g,-1.274,.956,-pi/2,false);
  const wc=group(g,-1.319,0,1.604);
  rod(wc,pink,[0,0,0],[0,.342,0],.139,.163);
  oval(wc,pink,0,.323,0,.258,.124,.189);
  oval(wc,white,0,.413,0,.261,.041,.191);
  oval(wc,0xffffef,0,.448,0,.265,.036,.194);
  box(wc,pink,.239,.32,0,.15,.177,.304);
  panel(g,'flushPlate',-1.007,1.411,1.605,.285,.151,-pi/2);
  box(g,white,-1.02,1.889,1.295,.045,.365,.75);
  for(const s of [-1,1]){
    box(g,0xfff8df,-1.05,1.889,1.295+s*.185,.02,.345,.365);
    oval(g,steel,-1.07,1.861,1.295+s*.033,.011,.011,.011);
  }
}

// An off-axis camera behind the glass sees exactly the rectangle of the
// cabinet. Its near plane cuts away the wall and the cabinet itself.
export function mirror(room){
  // The reflection is often smaller than its render target and viewed
  // obliquely. Filter its fine tile pattern just like the room textures.
  const target=new T.WebGLRenderTarget(384,300,{
    samples:4,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,anisotropy:4
  });
  const eye=new T.PerspectiveCamera();
  const x=originX+2.691,y=1.444,z=originZ-1.265,w=.344,h=.27;
  const glass=panel(room,new T.MeshBasicMaterial({map:target.texture}),x,y,z,2*w,2*h,-pi/2);
  target.texture.repeat.x=-1;target.texture.offset.x=1;
  eye.rotation.y=pi/2;
  const bounds=new T.Box3().setFromObject(glass),frustum=new T.Frustum(),matrix=new T.Matrix4();
  return (renderer,scene,camera)=>{
    const p=camera.position;
    if(!room.visible||p.x>x-.03||p.x< -4.36||p.z<2.95)return;
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    if(!frustum.intersectsBox(bounds))return;
    eye.position.set(2*x-p.x,p.y,p.z);
    eye.projectionMatrix.makePerspective(p.z-z-w,p.z-z+w,y+h-p.y,y-h-p.y,x-p.x,12);
    glass.visible=false;
    renderer.setRenderTarget(target);
    renderer.render(scene,eye);
    renderer.setRenderTarget(null);
    glass.visible=true;
  };
}

// The four upstairs mirrors face along Z. Only update a glass surface that
// the player can see from the front and within the room.
export function upperMirrors(room){
  const mirrors=[
    [-.012,4.29,-.301,.216,.925,1],[-2.41,4.279,5.769,.21,.824,-1],
    [3.68,4.55,-.65,.311,.399,1],[3.825,4.7,-.922,.32,.402,-1]
  ];
  const eye=new T.PerspectiveCamera(),matrix=new T.Matrix4(),frustum=new T.Frustum();
  const panes=mirrors.map(([x,y,z,w,h,s])=>{
    const target=new T.WebGLRenderTarget(w>.3?384:160,512,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
    target.texture.repeat.x=-1;target.texture.offset.x=1;
    const glass=panel(room,new T.MeshBasicMaterial({map:target.texture}),x,y,z,w*2,h*2,s===1?0:pi);
    return {x,y,z,w,h,s,target,glass,bounds:new T.Box3().setFromObject(glass)};
  });
  return (renderer,scene,camera)=>{
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    const p=camera.position;
    for(const {x,y,z,w,h,s,target,glass,bounds} of panes){
      const near=s*(p.z-z);
      if(near<.04||near>4.7||Math.abs(p.x-x)>2.9||!frustum.intersectsBox(bounds))continue;
      eye.position.set(p.x,p.y,2*z-p.z);
      eye.rotation.y=s===1?pi:0;
      const u=s*(p.x-x);
      eye.projectionMatrix.makePerspective(u-w,u+w,y+h-p.y,y-h-p.y,near,15);
      glass.visible=false;
      renderer.setRenderTarget(target);renderer.render(scene,eye);
      renderer.setRenderTarget(null);glass.visible=true;
    }
  };
}
