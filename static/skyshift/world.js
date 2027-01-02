import * as T from 'three';
import {mergeGeometries} from '../destructable-meshes/vendor/BufferGeometryUtils.js';

export const docks = [
  {name:'Flower Market', y:360, z:0, sign:1, color:'#ffba40'},
  {name:'Northline', y:64, z:-900, sign:-1, color:'#57ffdf'}
];
export const fleet = [
  ['044','Kite','Agile','#ee5534',61,2.1],
  ['207','Pacific','Fast','#11949e',80,1.42],
  ['018','Sunbird','Balanced','#ffad09',69,1.72],
  ['105','Pearl','Agile','#e6e6d6',61,2.1],
  ['312','Comet','Fast','#4860a0',80,1.42]
].map(([id,name,kind,color,max,turn],i)=>({id,name,kind,color,max,turn,x:(i-2)*5.6}));
export const berth = (port,i)=>new T.Vector3(port?0:fleet[i].x,docks[port].y+.52,docks[port].z-6*docks[port].sign);
const pi=Math.PI;
const cube=new T.BoxGeometry(),flat=new T.PlaneGeometry(),materials=new Map();
export function material(color){
  if(typeof color!=='string')return color;
  if(!materials.has(color))materials.set(color,new T.MeshStandardMaterial({color,roughness:.76}));
  return materials.get(color);
}
export function mesh(parent,geo,m,x,y,z){
  const item=new T.Mesh(geo,material(m));
  item.position.set(x,y,z);parent.add(item);return item;
}
export function box(parent,m,x,y,z,w,h,d){
  const item=mesh(parent,cube,m,x,y,z);item.scale.set(w,h,d);return item;
}
export function paint(w,h,draw){
  const c=document.createElement('canvas');c.width=w;c.height=h;
  draw(c.getContext('2d'),w,h);
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t;
}
export function label(parent,msg,bg,fg,x,y,z,w,h,angle=0){
  const map=paint(Math.max(140,Math.round(w/h*160)),160,(c,W,H)=>{
    c.fillStyle=bg;c.fillRect(0,0,W,H);
    c.fillStyle=fg;c.font='900 107px Arial';c.textAlign='center';c.textBaseline='middle';
    c.fillText(msg,W/2,H*.54,W-48);
  });
  const item=mesh(parent,flat,new T.MeshBasicMaterial({map}),x,y,z);
  item.scale.set(w,h,1);item.rotation.y=angle;return item;
}
let seed=125;
const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const pick=a=>a[Math.floor(rand()*a.length)];
// Bake stationary fittings by material. Keep translucent signs and animated items separate.
export function batch(group){
  const parts=new Map();
  for(const o of [...group.children]){
    if(!o.isMesh||o.material.map||o.material.transparent)continue;
    o.updateMatrix();
    if(!parts.has(o.material))parts.set(o.material,[]);
    parts.get(o.material).push(o.geometry.clone().applyMatrix4(o.matrix));
    group.remove(o);
  }
  for(const [mat,items] of parts)mesh(group,mergeGeometries(items),mat,0,0,0);
}
function clock(group){
  const map=paint(512,512,c=>{
    c.translate(256,256);
    c.fillStyle='#ffde91';c.beginPath();c.arc(0,0,256,0,2*pi);c.fill();
    c.fillStyle='#3f3940';
    for(let i=0;i<60;i++){c.rotate(pi/30);c.fillRect(-4,-245,8,i%5?13:43);}
    c.rotate(-1);c.fillRect(-9,-135,18,150);c.rotate(1.7);c.fillRect(-6,-194,12,205);
  });
  mesh(group,new T.CircleGeometry(3.1,64),new T.MeshBasicMaterial({map}),0,8.24,12).rotation.y=pi;
  mesh(group,new T.TorusGeometry(3.22,.24,10,64),'#ac6f35',0,8.24,12.1);
}
function concourse(group,port,art,glow){
  // Backlit bronze grille, clerestory and a fictional route diagram.
  const wall=paint(1024,320,(c,w,h)=>{
    const g=c.createLinearGradient(0,0,0,h);
    g.addColorStop(0,'#140e25');g.addColorStop(.28,'#915241');
    g.addColorStop(.64,'#423348');g.addColorStop(1,'#101b33');
    c.fillStyle=g;c.fillRect(0,0,w,h);
    for(let i=0;i<64;i++){
      c.fillStyle=i%4?'#291d32aa':'#13152a';c.fillRect(i*16,0,i%4?3:6,h);
    }
    c.save();c.translate(512,310);
    c.strokeStyle='#fab976';c.lineWidth=3;
    for(let i=-9;i<=9;i++){
      c.beginPath();c.moveTo(0,0);c.lineTo(i*56,-300);c.stroke();
    }
    for(const r of [118,123,201,216,258]){
      c.beginPath();c.arc(0,0,r,Math.PI,2*Math.PI);c.stroke();
    }
    c.restore();
    c.fillStyle='#1b2032';c.fillRect(0,253,w,67);
    for(const side of [-1,1]){
      c.fillStyle='#141c2b';c.fillRect(512+side*378-101,22,202,172);
      c.fillStyle='#ffce89';c.font='bold 23px Arial';c.textAlign='center';
      c.fillText(side<0?'NORTHLINE':'FLOWER MKT',512+side*378,51);
      for(let i=0;i<6;i++){
        c.fillStyle=i%3?'#7facc2':'#ffa369';
        c.fillRect(512+side*378-84,70+i*20,27,5);
        c.fillRect(512+side*378-45,70+i*20,40+(i*29)%54,5);
        c.fillRect(512+side*378+65,70+i*20,21,5);
      }
    }
    c.shadowBlur=22;c.shadowColor='#ff802e';c.fillStyle='#ffe9a1';c.fillRect(0,6,w,9);
  });
  const panel=mesh(group,flat,new T.MeshBasicMaterial({map:wall}),0,1.1,12.55);
  panel.rotation.y=pi;panel.scale.set(7,2.2,1);
  const cards=[];
  for(const s of [-1,1]){
    const x=s*12;
    // Small editions of the avenue posters beside the terminal doors.
    for(let i=0;i<3;i++){
      const g=new T.PlaneGeometry(.48,1.52),uv=g.attributes.uv;
      const col=(i+port+(s>0?1:0))%4;
      for(let k=0;k<4;k++)uv.setX(k,(col+.02+.96*uv.getX(k))/4);
      cards.push(g.rotateY(pi).translate(s*(14.35+i*.55),1.04,9.75));
    }
    for(let k=-2;k<=2;k++){
      box(group,'#d8953f',x+k*.82,.93,9.84,.056,1.86,.11);
      box(group,glow,x+k*.82,1.83,9.8,.63,.055,.16);
    }
    for(let k=0;k<3;k++)box(group,'#d8953f',s*(6.25+.19*k),2.25,12.48,.09,4.5,.24);
    box(group,glow,s*4.7,.12,12.08,2.45,.06,.16);
    box(group,glow,s*12,3.34,9.91,7.25,.052,.04);
  }
  mesh(group,mergeGeometries(cards),new T.MeshBasicMaterial({map:art}),0,0,0);
}
export function concourseDeck(scene,port,deck,art){
  const p=docks[port],group=new T.Group();scene.add(group);
  group.position.set(0,p.y,p.z);group.rotation.y=port?pi:0;
  const glow=new T.MeshBasicMaterial({color:p.color});
  const dark='#182c46',metal='#384961',brass='#dd974c';
  const floor=paint(512,512,(c,w,h)=>{
    c.fillStyle=port?'#384d62':'#4a4854';c.fillRect(0,0,w,h);
    for(let y=0;y<512;y+=128)for(let x=0;x<512;x+=256){
      c.fillStyle='#28242166';c.fillRect(x,y,256,3);c.fillRect(x,y,3,128);
      c.fillStyle='#acc7ff66';c.fillRect(x,y+3,256,2);
      for(let i=0;i<4;i++){c.fillStyle='#45474a';c.fillRect(x+10+i%2*234,y+11+Math.floor(i/2)*104,3,3);}
    }
    for(let i=0;i<20000;i++){c.fillStyle='#33222113';c.fillRect(rand()*w,rand()*h,2,2);}
  });
  floor.wrapS=floor.wrapT=T.RepeatWrapping;floor.repeat.set(6,4);
  const paving=new T.MeshStandardMaterial({map:floor,roughness:.46,metalness:.33,envMapIntensity:.14});
  // Local deck coordinates stay aligned with the shop lights at either port.
  paving.onBeforeCompile=shader=>{
    shader.uniforms.pools={value:deck};
    shader.uniforms.stationSign={value:stationSign.material.map};
    shader.uniforms.portLight={value:new T.Color(p.color)};
    shader.uniforms.deckPose={value:new T.Vector3(p.y,p.z,p.sign)};
    shader.vertexShader='varying vec2 padUV;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n padUV=vec2(position.x+.5,.5-position.z);');
    shader.fragmentShader=`uniform sampler2D pools,stationSign;
      uniform vec3 deckPose,portLight;
      varying vec2 padUV;
      `+shader.fragmentShader.replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      totalEmissiveRadiance+=texture2D(pools,padUV).rgb*(.35+diffuseColor.g*1.5);
      // Project the reflected ray onto the actual back wall. A blurred
      // mip of the same sign gives broken reflections on brushed panels.
      vec2 floorXZ=vec2((padUV.x-.5)*36.,1.+(.5-padUV.y)*26.);
      vec2 eyeXZ=(cameraPosition.xz-vec2(0.,deckPose.y))*deckPose.z;
      vec2 ray=floorXZ-eyeXZ;
      float t=(12.63-floorXZ.y)/max(.05,ray.y);
      vec2 wall=vec2(floorXZ.x+ray.x*t,(cameraPosition.y-deckPose.x)*t);
      vec2 signUV=(wall-vec2(0.,3.14))/vec2(-12.,1.95)+.5;
      float glass=smoothstep(.1,1.,ray.y)*(1.-smoothstep(3.,6.,wall.y));
      vec3 neon=texture2D(stationSign,clamp(signUV,0.,1.),3.).rgb;
      float door=abs(abs(wall.x)-5.7);
      float stripe=exp(-door*2.6)*(1.-smoothstep(1.7,3.,wall.y));
      totalEmissiveRadiance+=glass*(neon*.75+portLight*stripe*.24)*(.4+diffuseColor.g*3.);
      // Diffuse streaks from the overhead rails and the closed blast gate.
      float rail=exp(-abs(abs(floorXZ.x)-8.)*1.32)+exp(-abs(abs(floorXZ.x)-3.2)*2.1);
      float portalX=floorXZ.x+ray.x*(-14.8-floorXZ.y)/min(-.01,ray.y);
      float light=exp(-abs(abs(portalX)-12.)*.58)+.26*exp(-abs(portalX)*.55);
      totalEmissiveRadiance+=vec3(.042,.065,.089)*rail+
        portLight*light*smoothstep(.5,7.,-ray.y)*(.15+.8*diffuseColor.g);
      float path=exp(-abs(abs(floorXZ.x)-1.6)*5.);
      totalEmissiveRadiance+=portLight*.09*path*smoothstep(-1.,1.,floorXZ.y);
    `);
  };
  box(group,paving,0,-.25,1,36,.5,26).receiveShadow=true;
  for(const s of [-1,1]){
    for(let z=-11;z<=13;z+=3)box(group,glow,17.5*s,.01,z,.15,.035,2.4);
    for(const z of [-11,11]){
      box(group,dark,s*16.5,2.7,z,.35,5.6,.35);
      box(group,glow,s*16.5,4.4,z,.41,2,.41);
    }
    // Service counters sit under the side galleries.
    box(group,metal,s*12,1.95,11,8,4,2);
    for(let k=0;k<11;k++){
      box(group,port?(k%2?dark:metal):k%2?'#ffe5ba':'#be4931',s*12+(k-5)*.8,4.1,9,.805,.25,5).rotation.x=-.13;
    }
    label(group,port?(s>0?'WORKSHOP':'TICKETS'):(s>0?'FLORISTA':'CAFÉ   018'),dark,'#ffd28b',s*12,2.6,9.97,6.8,1.15,pi);
    for(let n=0;n<3;n++){
      const x=s*(9.8+n*2.2);
      if(port){
        box(group,metal,x,.56,8.53,2.07,1.12,1.24);
        box(group,dark,x,.63,7.89,1.77,.72,.08);
        for(let j=0;j<3;j++)box(group,brass,x,.43+.19*j,7.82,1.44,.028,.065);
        box(group,glow,x,1.06,7.88,1.79,.041,.084);
        continue;
      }
      box(group,'#92543a',x,.49,8.5,2,.96,1.15);
      for(let k=0;k<16;k++){
        const u=x+rand()*1.85-.92,v=8.5+rand()-.5;
        mesh(group,new T.IcosahedronGeometry(.29),pick(['#286141','#436e39','#4e843f']),u,1.15,v);
        mesh(group,new T.IcosahedronGeometry(.14),pick(['#fb5447','#ed8397','#ffc340']),u,1.39,v);
      }
    }
  }
  box(group,dark,0,2.3,13.2,36,4.6,1);
  box(group,brass,0,4.6,13.2,36,.17,1.3);
  const stationSign=label(group,port?'NORTHLINE    /    03':'FLOWER MARKET    /    01',dark,'#ffd77a',0,3.14,12.63,12,1.95,pi);
  if(port){
    box(group,metal,0,8,14,14,10,2);
    for(const side of [-1,1]){
      for(const x of [6.25,6.7]){
        box(group,brass,side*x,8,12.8,.16,10,.6);
      }
      for(let k=0;k<3;k++)box(group,metal,side*(8+k*2),8-k,14,2,11-2*k,2);
    }

    clock(group);
    box(group,'#b54422',-10,1,4,1.9,2,1.3);
    label(group,'TOOLS',dark,'#fff1ad',-10,1.48,3.33,1.8,.45,pi);
    box(group,glow,-10,1.92,4,2,.09,1.4);
  }
  for(const s of [-1,1]){
    box(group,glow,s*1.6,.017,5,.065,.028,12);
    box(group,glow,s*7.3,2.35,12.54,.1,4.5,.1);
    box(group,glow,s*12,3.8,7.52,7.92,.12,.09);
    for(const sign of [3.7,5.7])box(group,glow,s*sign,1.13,12.33,.04,2.18,.06);
  }
  for(const x of (port?[0]:fleet.map(c=>c.x))){
    box(group,dark,x,.011,-6,4.86,.02,8.8);
    // Recessed lights beneath the hovercraft.
    for(const radius of [1.48,1.61]){
      mesh(group,new T.RingGeometry(radius-.048,radius,40),glow,x,.035,-6).rotation.x=-pi/2;
    }
    for(const s of [-1,1]){
      box(group,glow,x+s*2.35,.04,-6,.075,.025,8.8);
      for(let i=0;i<6;i++)box(group,brass,x+s*2.08,.04,-2.2-i*1.5,.3,.025,.64);
    }
    box(group,glow,x,.04,-10.4,4.8,.03,.13);
  }
  for(const side of [-1,1]){
    // Backlit departure boards and recessed panelling behind the concourse.
    box(group,'#29606a',side*4.7,1.12,12.52,2.3,2.22,.24);
    for(const dx of [-.87,0,.87])box(group,brass,side*4.7+dx,1.25,12.34,.085,2.5,.16);
    label(group,port?'EXIT':'LIFTS',dark,p.color,side*4.7,1.7,12.23,1.7,.59,pi);
    for(const x of [6.8,14.5])box(group,metal,side*x,1.98,7.4,.12,4,.12);
  }
  for(let i=-8;i<=8;i++)box(group,glow,2*i,.01,-11.6,1.3,.03,.18);

  for(let z=1;z<10;z+=2)for(const s of [-1,1])
    box(group,brass,s*.28,.02,z,.74,.03,.13).rotation.y=(port?1:-1)*s*.48;
  concourse(group,port,art,glow);
  batch(group);
  for(const o of group.children)o.receiveShadow=true;
  return group;
}
