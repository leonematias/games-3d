import * as T from 'three';
import {group,mesh,box,batch} from './shapes.js';

function texture(size,paint) {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=size;
  paint(canvas.getContext('2d'));
  const tex=new T.CanvasTexture(canvas);
  tex.colorSpace=T.SRGBColorSpace;
  return tex;
}

let shade;
export function shadow(parent,w,d){
  shade??=new T.MeshBasicMaterial({map:texture(64,c=>{
    const g=c.createRadialGradient(32,32,0,32,32,32);
    g.addColorStop(0,'#26214abe');g.addColorStop(.52,'#261f4666');g.addColorStop(1,'#241d4200');
    c.fillStyle=g;c.fillRect(0,0,64,64);
  }),transparent:true,depthWrite:false});
  const s=mesh(parent,new T.PlaneGeometry(w,d),shade,0,.011);
  s.rotation.x=-Math.PI/2;
  return s;
}

// Leave the shared contact shadow above independent of the book's materials.
const alloy=0x4b6175, seam=0x131d29, edge=0x8097a8, rust=0xe26e26;
export const ice=new T.MeshBasicMaterial({color:0x95ebff});
const amber=new T.MeshBasicMaterial({color:0xffaf51});
let metal, halo;
export function armor(g,casts=true){
  batch(g,casts);
  for(const m of g.children) if(m.material?.vertexColors) m.material=metal;
}
export function glow(g,x,y,z,w,h,color=0x19bfff){
  halo??=texture(96,c=>{
    const a=c.createRadialGradient(48,48,0,48,48,48);
    a.addColorStop(0,'white');a.addColorStop(.28,'#ffffff69');a.addColorStop(1,'#ffffff00');
    c.fillStyle=a;c.fillRect(0,0,96,96);
  });
  const m=new T.Sprite(new T.SpriteMaterial({map:halo,color,depthWrite:false,blending:T.AdditiveBlending}));
  g.add(m);m.position.set(x,y,z);m.scale.set(w,h,1);
  return m;
}

function label(g,text,y,z,w){
  const c=document.createElement('canvas');
  c.width=512;c.height=144;
  const p=c.getContext('2d');
  p.fillStyle='#101d29';p.fillRect(0,0,512,144);
  p.fillStyle='#edfbff';p.textAlign='center';p.font='bold 108px sans-serif';
  p.fillText(text.toUpperCase(),256,110,468);
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  return mesh(g,new T.PlaneGeometry(w,w*144/512),new T.MeshBasicMaterial({map}),0,y,z);
}

function deck(scene,wear){
  const map=texture(1536,c=>{
    c.scale(128,128);c.translate(6,6);
    const fill=(color,...area)=>{c.fillStyle=color;c.fillRect(...area);};
    fill('#111e29',-6,-6,12,12);
    for(let x=-6;x<6;x+=2) for(let z=-6;z<6;z++){
      fill('#546473',x+.012,z+.012,1.976,.976);
      fill('#364553',x+.021,z+.021,1.958,.958);
      for(const i of [.07,1.93]) for(const j of [.06,.94]) fill('#151e27',x+i,z+j,.032,.032);
    }
    for(const s of [-1,1]){
      const x=1.38*s;
      fill('#141f29',x-.16,-4,.32,10);
      for(let z=-4;z<6;z+=.07) fill('#61707a',x-.12,z,.24,.018);
      fill('#d48a52',x-.23*s,-4,.025,10);
      for(let z=-4;z<6;z+=.42) fill('#96bdcc',x-.32*s,z,.04,.12);
      c.strokeStyle='#ac733c';c.lineWidth=.05;
      c.strokeRect(s*2.48-.91,-.71,1.82,1.42);
      c.fillStyle='#abb7bb';c.font='bold .42px sans-serif';c.textAlign='center';
      c.fillText(s<0?'W / 01':'E / 02',s*2.18,-2.48);
    }
    for(let i=0;i<16000;i++)
      fill(i%2?'#ddeafa14':'#0515261c',Math.random()*12-6,Math.random()*12-6,.01+Math.random()*.12,.007);
  });
  map.anisotropy=8;
  const mat=new T.MeshPhongMaterial({map,bumpMap:wear,bumpScale:.0017,shininess:34,specular:0x4a627e});
  const floor=mesh(scene,new T.PlaneGeometry(12,12),mat);
  floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;
  return floor;
}

export function station(scene,redraw){
  scene.background=new T.Color(0x081322);
  const sky=new T.TextureLoader().load('jupiter.jpg',redraw);
  sky.colorSpace=T.SRGBColorSpace;
  mesh(scene,new T.PlaneGeometry(39,26),new T.MeshBasicMaterial({map:sky}),0,6,-31);
  const wear=texture(256,c=>{
    c.fillStyle='#eee';c.fillRect(0,0,256,256);
    for(let i=0;i<13000;i++){
      c.fillStyle=i%3?'#0a182120':'#ffffffaf';
      c.fillRect(Math.random()*256,Math.random()*256,i%97?1:18,1);
    }
  });
  wear.wrapS=wear.wrapT=T.RepeatWrapping;
  metal=new T.MeshPhongMaterial({vertexColors:true,map:wear,bumpMap:wear,bumpScale:.001,shininess:56,specular:0x526578});
  const g=group(scene),rail=new T.MeshBasicMaterial(),lamps=[];
  box(g,seam,0,.61,-5.46,12,1.22,.6);
  box(g,alloy,0,1.25,-5.4,12,.09,.78);
  box(g,ice,0,1,-5.12,11,.034,.05,0);
  for(const s of [-1,1]){
    box(g,seam,5.65*s,2,0,.45,4,11);
    for(let z=-5;z<=4;z+=3){
      box(g,alloy,s*5.23,2,z,.46,4,.56);
      box(g,alloy,s*4.37,5.15,z,.52,3,.57).rotation.z=s*.6;
      box(g,edge,s*5,2,z,.12,3.66,.21);
      box(g,ice,s*4.91,2.5,z,.05,1.8,.08,0);
      box(g,rust,s*5.21,1.29,z,.57,.18,.59);
      for(let j=0;j<5;j++) box(g,alloy,s*5.39,1.4+j*.25,z+1.4,.17,.1,2.23);
    }
    // Structures beyond the airlocks provide parallax against the planet.
    for(let i=0;i<5;i++){
      const x=s*(5.7+i*.8),h=[3,5,4,7,5][i],z=-12-i*1.74;
      box(g,seam,x,h/2-1,z,.76,h+2,1.3);
      box(g,edge,x,h+.73,z,.04,1.48,.045);
      box(g,amber,x,h+1.48,z,.08,.06,.08,0);
      for(let j=1;j<h;j++)box(g,alloy,x,j,z,1,.14,1.5);
    }
    for(let z=-3;z<6;z+=2){
      box(g,rail,s*1.38,.009,z,.052,.012,.46,0);
      lamps.push(glow(g,s*1.38,.02,z,.49,.28));
    }
  }
  armor(g,false);
  return {floor:deck(scene,wear),lights(on){
    rail.color.set(on?0x92e5ff:0xff9143);
    for(const lamp of lamps) lamp.material.color.set(on?0x1abaff:0xff5412);
  }};
}

export function door(scene,name,x){
  const root=group(scene,x,0,-4.48),slide=group(root);
  const bars=new T.MeshBasicMaterial(),lamps=[];
  box(root,seam,0,1.14,-.53,3.41,2.42,.24);
  box(root,alloy,0,2.34,0,2.84,.59,1);
  label(root,name,2.35,.514,1.91);
  box(slide,seam,0,1,0,2.66,2.1,.26);
  for(const s of [-1,1]){
    box(root,alloy,1.49*s,1.11,0,.45,2.27,1.04);
    box(root,edge,1.36*s,2.33,0,.39,.75,1.06).rotation.z=s*.74;
    box(root,seam,1.47*s,1.15,.54,.3,1.91,.14);
    box(root,bars,1.45*s,1.13,.62,.045,1.54,.03,0);
    lamps.push(glow(root,1.45*s,1.13,.65,.56,2.24));
    for(let j=0;j<5;j++){
      box(root,edge,s*1.65,.35+.118*j,.53,.098,.044,.03,0);
      box(slide,seam,s*(.99-.084*j),.63,.34,.029,.12,.016,0).rotation.z=-s*.42;
    }
    for(const y of [.29,1.94]) box(root,edge,s*1.47,y,.61,.185,.106,.078);
    box(slide,edge,s*.145,1.68,.28,.037,.54,.03,0);
    box(slide,alloy,.61*s,1,.18,1.19,1.94,.15);
    box(slide,0x253645,.68*s,1,.255,.99,1.53,.1);
    box(slide,edge,.48*s,1.44,.31,.07,1.26,.04).rotation.z=-s*.7;
    box(slide,rust,.61*s,.63,.31,1.17,.12,.05);
    for(let i=0;i<4;i++)box(slide,seam,.83*s,.23+i*.085,.31,.54,.044,.07);
    box(root,ice,s*.8,1.07,-.39,.03,1.65,.03,0);
  }
  mesh(slide,new T.TorusGeometry(.24,.045),edge,0,1,.34);
  mesh(slide,new T.CircleGeometry(.195,32),seam,0,1,.37);
  box(slide,amber,0,1,.39,.21,.05,.02,0);
  glow(slide,0,1,.41,.72,.38,0xff6b20);
  armor(slide);armor(root);
  return {name,x,z:-4.48,root,slide,lights(on){
    bars.color.set(on?0x89eeff:0xf2914e);
    for(const lamp of lamps) lamp.material.color.set(on?0x32c5ff:0xc54716);
  }};
}

export function chest(scene,name){
  const root=group(scene),lid=group(root,0,.74,-.56);
  const plate=name==='copper'?0xd87e4a:0xb5c7d4;
  box(root,seam,0,.37,0,1.59,.74,1.09);
  box(root,plate,0,.37,0,1.62,.57,1.12);
  box(lid,plate,0,.14,.56,1.61,.27,1.12);
  box(lid,seam,0,.263,.56,1.12,.04,.88);
  box(lid,seam,0,.004,.56,1.25,.04,.86);
  for(let i=-2;i<=2;i++) box(lid,alloy,i*.205,-.024,.56,.107,.04,.66);
  label(root,name,.395,.576,1.27);
  for(const s of [-1,1]){
    box(root,seam,s*.72,.38,0,.112,.73,1.23);
    box(lid,alloy,s*.72,.15,.56,.12,.31,1.19);
    box(root,edge,s*.72,.64,.613,.08,.22,.06);
    for(let i=0;i<4;i++)box(root,seam,s*.815,.25+.075*i,0,.02,.04,.59);
  }
  for(let i=-3;i<=3;i++) box(lid,alloy,i*.15,.3,.56,.09,.035,.71);
  box(lid,ice,0,.13,1.13,.38,.029,.025,0);
  glow(lid,0,.13,1.15,.77,.19);
  shadow(root,2.44,1.9);armor(root);armor(lid);
  return {box:true,name,z:0,root,lid};
}

export function cell(scene){
  const g=group(scene);
  mesh(g,new T.CylinderGeometry(.16,.16,.46,16),ice);
  for(const s of [-1,1]){
    mesh(g,new T.CylinderGeometry(.19,.19,.12,12),alloy,0,s*.23);
    box(g,seam,s*.16,0,0,.048,.44,.085);
  }
  glow(g,0,0,.18,1,1);armor(g);
  return g;
}
