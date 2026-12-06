import * as T from 'three';
import {ball,box,batch,group,line,mesh,white} from '../interactive-stories/shapes.js';
import {shadow as baseShadow} from '../interactive-stories/station.js';

export function shadow(parent,w,d){
  const s=baseShadow(parent,w,d);
  s.material=s.material.clone();
  s.material.color.set(0x261a12);s.material.opacity=.72;
  return s;
}

const textures=new Map();
function texture(url,refresh){
  if(!textures.has(url)){
    const map=new T.TextureLoader().load(url,refresh);
    map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
    textures.set(url,map);
  }
  return textures.get(url);
}
function surface(root,w,map,repeats,draw){
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.repeat.set(repeats,repeats);
  const floor=mesh(root,new T.PlaneGeometry(w,w),new T.MeshPhongMaterial({
    map,bumpMap:map,bumpScale:.028,shininess:1
  }));
  floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;
  const cv=document.createElement('canvas');
  cv.width=cv.height=1536;
  const c=cv.getContext('2d');
  c.scale(cv.width/w,cv.height/w);c.translate(w/2,w/2);
  draw(c);
  const markings=new T.CanvasTexture(cv);markings.colorSpace=T.SRGBColorSpace;markings.anisotropy=4;
  const layer=mesh(floor,floor.geometry,new T.MeshLambertMaterial({
    map:markings,transparent:true,depthWrite:false
  }),0,0,.005);
  layer.renderOrder=-1;layer.receiveShadow=true;
  return floor;
}
function view(root,url,w,y,z,refresh){
  const map=texture(url,refresh);
  const geometry=new T.PlaneGeometry(w,w/3);
  const material=new T.MeshBasicMaterial({map});
  // Soften the distant crowd and fade the top of the plate into the sky.
  material.onBeforeCompile=shader=>{
    shader.uniforms.sky={value:new T.Color(0xa9c6dc)};
    shader.fragmentShader='uniform vec3 sky;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      vec3 distant=texture2D(map,vMapUv,1.45).rgb;
      diffuseColor.rgb=mix(distant,sky,.054+.946*smoothstep(.96,1.,vMapUv.y));
    `);
  };
  mesh(root,geometry,material,0,y,z);
  if(w>20){
    // Continue the grandstand around both corners on a turning camera.
    for(const side of [-1,1]){
      const corner=mesh(root,geometry,material,side*w/2,y,z+w/2);
      corner.rotation.y=-side*Math.PI/2;corner.scale.x=-1;
    }
  }
}
const wood=0x66402b, brass=0xb98a53;
function plant(g,x,z){
  const pot=group(g,x,0,z);
  mesh(pot,new T.CylinderGeometry(.2,.14,.32,24),0x9a5338,0,.17);
  mesh(pot,new T.CylinderGeometry(.214,.209,.04,24),0xb66b4b,0,.32);
  mesh(pot,new T.CylinderGeometry(.195,.195,.01,24),0x392921,0,.342);
  // Tapered leaves with a fold along the midrib.
  const leaves=[];
  for(let i=0;i<31;i++){
    const angle=i*2.4, length=.83+(i%7)*.07, spread=i/30;
    let prev;
    for(let j=0;j<=8;j++){
      const t=j/8,r=spread*(.08+.41*t*t),width=.048*Math.sin(Math.PI*t);
      const row=[-1,0,1].map(k=>new T.Vector3(r+Math.abs(k)*width*.38,
        .34+t*length-.8*spread*t*t,k*width).applyAxisAngle(new T.Vector3(0,1,0),angle));
      if(prev) for(let k=0;k<2;k++) leaves.push(prev[k],prev[k+1],row[k],prev[k+1],row[k+1],row[k]);
      prev=row;
    }
  }
  const geo=new T.BufferGeometry().setFromPoints(leaves);geo.computeVertexNormals();
  mesh(pot,geo,new T.MeshStandardMaterial({color:0x486230,side:T.DoubleSide})).castShadow=true;
  batch(pot);
}

function rug(c){
  for(let i=0;i<180;i++){
    c.fillStyle='#bd9b70';c.fillRect(-1.68,.09+i*.011,3.36,.006);
  }
  for(const [d,color] of [[0,'#733a29'],[.032,'#dfb985'],[.052,'#76432f'],[.136,'#c18250'],[.15,'#8e553c']]){
    c.fillStyle=color;c.fillRect(-1.55+d,.08+d,3.1-2*d,2-2*d);
  }
  for(let j=-1;j<=1;j++)for(let i=-3;i<=3;i++){
    c.save();c.translate(.38*i,1.08+.51*j);c.scale(.8,1);c.rotate(Math.PI/4);
    for(const [size,color] of [[.16,'#714330'],[.145,'#c29265'],[.11,'#714330'],[.052,'#a16440']]){
      c.fillStyle=color;c.fillRect(-size,-size,2*size,2*size);
    }
    c.restore();
  }
  for(let i=0;i<181;i++){
    c.fillStyle=i%2?'#3e251e38':'#fce7ab39';c.fillRect(-1.54,.09+i*.011,3.08,.006);
  }
}

export function home(root,refresh){
  const woodMap=texture('../nuclear-tank-mobile/assets/textures/wood_floor.jpg',refresh);
  const floor=surface(root,10,woodMap,4,rug);
  const decor=group(root);
  view(root,'town.jpg',13,2.37,-6,refresh);
  const plaster=texture('/games-3d/textures/plaster_clean.jpg',refresh);
  const wall=new T.MeshPhongMaterial({color:0xf2dbb6,map:plaster,bumpMap:plaster,bumpScale:.027});
  const frame=0x634632;
  box(decor,wall,0,.51,-3.3,10,1.02,.22,0);
  box(decor,wood,0,.066,-3.15,10,.132,.08,.006);
  box(decor,wall,0,4.5,-3.3,10,2.81,.22,0);
  box(decor,frame,0,3.09,-3.15,3.29,.10,.18,.009);
  box(decor,frame,0,1.03,-3.08,3.31,.095,.36,.009);
  box(decor,frame,0,2.06,-3.22,.058,2,.09,.005);
  box(decor,frame,0,2.68,-3.22,3.15,.048,.09,.005);
  for(const s of [-1,1]){
    box(decor,wall,s*3.28,2.06,-3.3,3.45,2.1,.22,0);
    box(decor,wall,s*4.96,2.87,.56,.22,6,8,0);
    box(decor,frame,s*1.57,2.06,-3.19,.096,2,.16,.01);
    box(decor,0x345352,s*2.03,2.06,-3.13,.81,2,.09,.007);
    for(let j=0;j<19;j++)
      box(decor,0x50756e,s*2.03,1.18+j*.096,-3.073,.695,.091,.048,.004).rotation.x=-.33;
    for(const y of [1.39,2.7]) box(decor,0x302725,s*1.66,y,-3.05,.085,.042,.054,.004);
  }
  // Worn limewash, a timber ceiling and the books on a small wall shelf.
  decor.traverse(o=>{if(o.material===wall) o.castShadow=true;});
  box(decor,0x886748,0,3.76,.45,10,.12,8,0);
  for(let j=-3;j<=3;j++) box(decor,wood,j*1.33,3.64,.45,.132,.19,8,.007);
  box(decor,wood,3.18,1.38,-3,1.02,.055,.31,.011);
  for(let j=0;j<6;j++){
    const h=.222+.039*Math.cos(j*2.4),x=2.83+j*.049;
    box(decor,[0x8e4c31,0x595f48,0xc2a277,0x533429][j%4],x,1.408+h/2,-2.992,.046,h,.157,.003);
    for(const y of [1.446,1.408+h-.051]) box(decor,brass,x,y,-2.91,.04,.006,.008,0);
  }
  mesh(decor,new T.LatheGeometry([[.06,0],[.105,.085],[.096,.17],[.052,.23],[.049,.28],[.07,.3],[.065,.31]]
    .map(([x,y])=>new T.Vector2(x,y)),24),0x42574b,3.37,1.41,-2.99);
  plant(decor,-2.52,-1.85);
  const chair=group(root,-1.55,0,-1.72);
  chair.rotation.y=.28;
  for(const x of [-.29,.29]){
    for(const z of [-.24,.24]) box(chair,wood,x,.18,z,.049,.36,.049,.005);
    box(chair,wood,x,.59,-.245,.048,.83,.046,.004);
  }
  box(chair,wood,0,.352,0,.65,.073,.54,.02);
  box(chair,0x6d4a30,0,.399,0,.615,.06,.516,.025);
  box(chair,wood,0,.934,-.247,.63,.133,.047,.009);
  for(let i=-3;i<=3;i++) box(chair,wood,i*.073,.64,-.248,.034,.52,.036,.007);
  shadow(chair,1.24,.98);
  const radio=group(root,1.55,0,-1.55);
  radio.rotation.y=-.19;
  shadow(radio,1.91,1.35);
  for(const x of [-.53,.53])for(const z of [-.25,.25])
    mesh(radio,new T.CylinderGeometry(.039,.024,.81,16),wood,x,.41,z);
  box(radio,wood,0,.76,0,1.12,.11,.57,.008);
  box(radio,0x70442a,0,.839,0,1.29,.066,.65,.012);
  box(radio,0xcfb891,0,.876,0,.96,.009,.68,.004);
  box(radio,0x522d20,0,1.156,0,.84,.55,.382,.054);
  box(radio,brass,0,1.217,.193,.732,.324,.024,.009);
  box(radio,0x9c764e,0,1.217,.206,.70,.296,.011,.005);
  for(let j=0;j<18;j++)box(radio,0x593c25,0,1.078+j*.016,.215,.688,.006,.01,0);
  box(radio,0x292422,0,.987,.196,.397,.069,.011,.004);
  for(let i=-15;i<=15;i++)box(radio,brass,i*.012,.987,.205,.002,i%5?.021:.039,.003,0);
  box(radio,0xff7943,.061,.99,.208,.007,.063,.003,0);
  for(const i of [-1,1]){
    ball(radio,brass,i*.29,.984,.202,.045,.045,.027);
    ball(radio,0x302420,i*.29,.984,.223,.036,.036,.021);
  }
  const waves=group(radio,0,1.54);
  for(let i=0;i<2;i++){
    const w=.13+i*.055;
    line(waves,0xffdc94,.011,[[-w,i*.075,0],[0,i*.075+.053,0],[w,i*.075,0]]);
  }
  batch(decor);batch(chair);batch(radio);batch(waves,false);
  return {floor,radio,waves,chair};
}

function pitch(root,refresh){
  const map=texture('../soccer/textures/grass-dark.jpg',refresh);
  return surface(root,24,map,7,c=>{
    for(let i=0;i<16;i++){
      c.fillStyle=i%2?'#e0b97227':'#d59d4918';c.fillRect(-12,-12+1.5*i,24,1.5);
    }
    for(const [x,z,r] of [[.5,-4.68,2],[-1,-5.2,1.26],[.09,1.8,.74],[1.4,-1,1.15]]){
      const wear=c.createRadialGradient(x,z,0,x,z,r);
      wear.addColorStop(0,'#aa8c5260');wear.addColorStop(1,'#94653400');
      c.fillStyle=wear;c.fillRect(x-r,z-r,2*r,2*r);
    }
    c.strokeStyle='#efece0df';c.lineWidth=.065;
    c.strokeRect(-11,-5.5,22,16.9);c.strokeRect(-4.56,-5.5,9.12,2.78);
    c.strokeRect(-7.84,-5.5,15.68,9);
    c.beginPath();c.arc(0,1.67,2.75,.73,Math.PI-.73);c.stroke();
    c.beginPath();c.arc(0,1.67,.065,0,Math.PI*2);c.fillStyle=c.strokeStyle;c.fill();
  });
}

function goal(root){
  const g=group(root,0,0,-5.5);
  const coords=[];
  for(let i=0;i<=32;i++){
    const x=-3.2+i*.2;
    coords.push(x,0,-1,x,2.6,-1, x,2.6,-1,x,2.6,0);
  }
  for(let i=0;i<=13;i++){
    const y=i*.2;
    coords.push(-3.2,y,-1,3.2,y,-1);
    for(const x of [-3.2,3.2]) coords.push(x,y,-1,x,y,0);
  }
  for(let i=0;i<=5;i++){
    const z=-.2*i;
    coords.push(-3.2,2.6,z,3.2,2.6,z);
    for(const x of [-3.2,3.2]) coords.push(x,0,z,x,2.6,z);
  }
  const net=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(coords,3));
  g.add(new T.LineSegments(net,new T.LineBasicMaterial({color:white,transparent:true,opacity:.42})));
  for(const x of [-3.2,3.2]) {
    box(g,white,x,1.33,0,.134,2.66,.143,.047);
    box(g,white,x,1.32,-1,.063,2.64,.063);
  }
  box(g,white,0,2.62,0,6.5,.142,.147);
  batch(g);
  // A solid picking plane lets small fingers choose a corner between threads.
  const target=mesh(g,new T.PlaneGeometry(6.5,2.7),new T.MeshBasicMaterial({visible:false}),0,1.35,.01);
  function ripple(t){
    const p=net.attributes.position;
    for(let j=0;j<p.count;j++){
      if(coords[j*3+2]!==-1) continue;
      const r=Math.hypot(p.getX(j)+2.48,p.getY(j)-.67);
      const a=Math.max(0,t-.16*r);
      p.setZ(j,-1-.48*Math.sin(a*17)*Math.exp(-6*a-1.6*r));
    }
    p.needsUpdate=true;
  }
  return {net:target,ripple};
}

export function field(root,isFinal,refresh){
  view(root,isFinal?'stands.jpg':'town.jpg',26,3.92,-10,refresh);
  const floor=pitch(root,refresh), g=group(root), net=goal(root);
  if(isFinal){
    box(g,0x424741,0,.31,-8.9,24,.62,.15,.004);
    for(const x of [-12,12]) box(g,0x424741,x,.31,0,.15,.62,18,.004);
    box(g,0x9d947f,0,.63,-8.9,24,.043,.2,.004);
    for(let i=-8;i<=8;i++) box(g,0x625c51,i*1.43,.31,-8.81,.064,.6,.045,.006);
  }
  const gates=[];
  if(!isFinal) for(const side of [-1,1]){
    const gate=group(root,side*1.62,0,.55);
    const color=side>0?0x1461ec:0xed791b;
    for(const x of [-.79,.79]){
      box(gate,color,x,.035,0,.32,.07,.32,.017);
      mesh(gate,new T.CylinderGeometry(.026,.134,.558,20),color,x,.343);
      mesh(gate,new T.CylinderGeometry(.060,.077,.082,20),white,x,.42);
    }
    batch(gate);gate.scale.y=.70;
    gates.push(gate);
  }
  batch(g,false);
  return {floor,...net,gates};
}
