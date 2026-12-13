import {workshop} from './lantern-art.js';
import {canvasTexture} from './city.js';
import * as T from 'three';
import {studioCanvas} from './studio-artwork.js';

const iron='#394c4c',enamel='#526e67',brass='#b99559',nickel='#b2b4a2',oak='#ab7850';

export function foleyExhibits(){
  // Pack the phonograph's cabinet, broadside and sheet-metal finish together.
  const map=studioCanvas('foley',768,168,'#717d73',draw=>draw('effects'));
  const material=new T.MeshBasicMaterial({map});
  function plate(group,x,y,z,w,h,region,columns=1,rows=1){
    const [u,v,sw,sh]=region,geo=new T.PlaneGeometry(w,h,columns,rows),uv=geo.attributes.uv;
    for(let i=0;i<uv.count;i++){
      uv.setXY(i,(u+.5+uv.getX(i)*(sw-1))/768,1-(v+.5+(1-uv.getY(i))*(sh-1))/168);
    }
    const panel=new T.Mesh(geo,material);panel.position.set(x,y,z);group.add(panel);return panel;
  }
  return {reception:(group,tools,x,z)=>foleyReception(group,tools,plate,x,z),
    thunder:(group,tools,x,z)=>thunderSheet(group,tools,plate,x,z)};
}

// A fluted morning-glory horn. The throat curves out of the reproducer
// and the spun lip faces across the room toward the arriving player.
function listeningHorn(group,x,y,z){
  const horn=new T.Group();group.add(horn);
  horn.position.set(x,y,z);horn.rotation.y=-1.08;
  const positions=[],colors=[],index=[];
  const profile=[
    [0,0,.062,'#856640'],[.18,.035,.073,'#b48b4c'],[.34,.14,.091,'#ba945d'],
    [.46,.28,.13,'#bb955d'],[.59,.47,.22,'#ad884d'],[.75,.63,.38,'#b68e53'],
    [.92,.78,.58,'#cdac6a'],[1.03,.86,.72,'#dfbe79'],
    [1.025,.884,.72,'#f3d396'],[.91,.80,.56,'#bb965d'],
    [.75,.66,.36,'#9c7847'],[.60,.49,.20,'#7e5f39'],[.46,.31,.105,'#654c32'],
    [.34,.17,.06,'#4d3e2d'],[.31,.15,.003,'#362e24']
  ];
  const count=48;
  // Follow the tangent of the rising neck, so the narrow end seats on the cabinet.
  for(let row=0;row<profile.length;row++){
    const [up,out,r,color]=profile[row],tilt=Math.min(1.13,out*2.8);
    const base=new T.Color(color);
    for(let n=0;n<=count;n++){
      const angle=n*2*Math.PI/count,petal=Math.cos(angle*8);
      const radius=r*(1+.055*petal);
      const across=radius*Math.cos(angle),v=radius*Math.sin(angle);
      const curl=.04*petal*Math.pow(r/.72,3);
      positions.push(across,up+v*Math.sin(tilt)+curl*Math.cos(tilt),
        out-v*Math.cos(tilt)+curl*Math.sin(tilt));
      const shade=.91+.09*petal;
      colors.push(base.r*shade,base.g*shade,base.b*shade);
      if(row&&n){
        const d=row*(count+1)+n,a=d-count-2;
        index.push(a,a+1,d,a,d,d-1);
      }
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geo.setIndex(index);geo.computeVertexNormals();
  horn.add(new T.Mesh(geo,new T.MeshLambertMaterial({vertexColors:true})));
}

function foleyReception(group,tools,surface,x,z){
  const {block,tube}=tools;
  // Fit the original reception counter as a cylinder audition station.
  surface(group,x,.46,z+.606,3.69,.77,[138,0,260,130]);
  block(x,1,z,4,.13,1.32,'#a08764');
  block(x-.52,1.16,z,1.88,.20,.96,'#594839');
  block(x-.52,1.29,z,1.82,.10,.93,iron);
  for(const dx of [-.60,.60])block(x-.52+dx,1.48,z+.04,.10,.39,.28,enamel);
  const cylinder=tube(x-.52,1.57,z+.04,.19,.19,1.20,'#ac733e',18);
  cylinder.rotation.z=Math.PI/2;
  for(const dx of [-.54,.54])tube(x-.52+dx,1.57,z+.04,.20,.20,.049,brass,16).rotation.z=Math.PI/2;
  block(x-.04,1.76,z-.04,.27,.14,.36,nickel);
  listeningHorn(group,x+.016,1.80,z-.08);

  const cardX=x-8.17,cardZ=z-3.06;
  block(cardX,2.42,cardZ,2.40,2.95,.11,iron);
  block(cardX,2.42,cardZ+.06,2.33,2.88,.05,brass);
  surface(group,cardX,2.42,cardZ+.093,2.23,2.78,[0,0,131,164]);
}

function thunderSheet(group,{block,strut},surface,x,z){
  block(x,3.95,z,3.75,.13,.14,iron);
  for(const dx of [-1.25,1.25]){
    strut([x+dx,3.92,z+.05],[x+dx,3.17,z+.09],.018,brass);
  }
  const columns=18;
  const sheet=surface(group,x,2.27,z+.09,2.88,1.82,[404,0,350,82],columns,2);
  const positions=sheet.geometry.attributes.position;
  for(let row=0;row<3;row++){
    for(let col=0;col<=columns;col++){
      const u=col/columns,bend=Math.sin(u*10.3+row*.47);
      const i=row*(columns+1)+col;
      positions.setY(i,positions.getY(i)-.055*Math.sin(Math.PI*u)+row*.038*bend);
      positions.setZ(i,(.022+row*.040)*bend);
    }
  }
  sheet.geometry.computeVertexNormals();
  // Felt beater on its wall clips, beside the unrestrained lower edge.
  strut([x+1.86,1.49,z+.10],[x+1.68,2.48,z+.10],.042,oak);
  block(x+1.68,2.47,z+.10,.27,.28,.17,'#c0ab86').rotation.z=.18;
}

function leaderScreen({group,tools},x,y,z){
  const frame='#463f37';
  tools.block(x,y,z,.08,2.10,2.86,frame);
  tools.block(x-.035,y+1.10,z,.17,.16,3.04,'#755e46');
  tools.block(x-.048,y-1.065,z,.10,.065,2.94,'#ad9267');
  const leader=canvasTexture(352,256,c=>{
    const light=c.createRadialGradient(175,120,12,175,120,217);
    light.addColorStop(0,'#f7e9c9');light.addColorStop(.76,'#ddd1b8');light.addColorStop(1,'#a39e90');
    c.fillStyle=light;c.fillRect(0,0,352,256);
    c.fillStyle='rgba(61,69,67,.29)';
    c.beginPath();c.moveTo(176,128);c.arc(176,128,230,-Math.PI/2,.43);c.closePath();c.fill();
    c.strokeStyle='#807d73';c.lineWidth=2;c.beginPath();
    c.moveTo(176,0);c.lineTo(176,256);c.moveTo(0,128);c.lineTo(352,128);c.stroke();
    for(const r of [89,99]){
      c.beginPath();c.arc(176,128,r,0,Math.PI*2);c.strokeStyle='#fff1d5';c.lineWidth=3;c.stroke();
    }
    c.fillStyle='#373c38';c.font='bold 164px sans-serif';c.textAlign='center';c.fillText('8',176,186);
  });
  const screen=new T.Mesh(new T.PlaneGeometry(2.74,1.99),new T.MeshBasicMaterial({map:leader}));
  screen.rotation.y=-Math.PI/2;screen.position.set(x-.05,y,z);group.add(screen);
}

export function projectionBench(room,x,z){
  const {group,tools}=room,iron='#344044',jade='#42625c',brass='#c39e61',ivory='#d9c7a4';
  // The existing cabinet is also the walking obstacle. Dress only its faces and top.
  tools.block(x,.94,z,3.96,.08,1.31,brass);
  tools.block(x,1.012,z,3.97,.08,1.32,'#544336');
  for(const dx of [-1.19,0,1.19]){
    tools.block(x+dx,.48,z+.61,1.10,.66,.035,'#6b8072');
    tools.block(x+dx,.46,z+.634,.98,.53,.025,jade);
    tools.block(x+dx,.66,z+.667,.28,.048,.065,brass);
  }
  const machine=new T.Group();machine.position.set(x,0,z);machine.rotation.y=-.28;group.add(machine);
  const {block,tube,strut,paint}=workshop(machine);
  block(0,1.12,0,1.68,.14,.78,iron);
  block(0,1.29,0,1.35,.25,.62,jade);
  block(-.26,1.72,-.07,.97,.68,.61,iron);
  block(-.26,2.09,-.07,.88,.08,.57,jade);
  for(let n=0;n<5;n++)block(-.59+n*.15,1.72,.248,.056,.34,.035,'#88998e');
  block(.35,1.78,0,.31,.86,.66,jade);
  // The stepped focusing barrel points down the throw to the pull-down screen.
  for(const [dx,r,length,finish] of [[.63,.18,.32,brass],[.89,.145,.27,iron],[1.05,.18,.08,brass],[1.096,.135,.02,'#e1eecc']]){
    tube(dx,1.94,.02,r,r,length,finish,20).rotation.z=-Math.PI/2;
  }
  const flange=new T.Shape();
  flange.absarc(0,0,1,0,2*Math.PI,false);
  for(let i=0;i<5;i++){
    const angle=i*2*Math.PI/5,hole=new T.Path();
    hole.absellipse(.596*Math.cos(angle),.596*Math.sin(angle),.245,.219,0,2*Math.PI,true,angle);
    flange.holes.push(hole);
  }
  // A full feed reel and a nearly empty take-up reel expose different amounts of stock.
  for(const [cx,cy,r,fill] of [[.24,2.79,.52,.81],[-1.15,1.98,.43,.35]]){
    strut([-.04,1.62,-.12],[cx,cy,-.12],.09,jade);
    tube(cx,cy,.10,r*fill,r*fill,.16,'#774d35',24).rotation.x=Math.PI/2;
    for(const side of [-1,1]){
      const face=new T.Mesh(new T.ShapeGeometry(flange,9),paint(side>0?ivory:'#93866e'));
      face.scale.set(r,r,1);face.position.set(cx,cy,.10+side*.086);
      face.rotation.y=side>0?0:Math.PI;machine.add(face);
    }
    tube(cx,cy,.12,.09,.09,.40,brass,12).rotation.x=Math.PI/2;
  }
  // The stock runs on the near side of the lamphouse, through the gate and back to the spool.
  for(const [ax,ay,bx,by] of [[.648,2.78,.50,2.18],[.49,1.48,-.73,1.49],[-.73,1.49,-1.20,1.84]]){
    block((ax+bx)/2,(ay+by)/2,.12,Math.hypot(bx-ax,by-ay),.019,.112,'#896547')
      .rotation.z=Math.atan2(by-ay,bx-ax);
  }
  leaderScreen(room,x+2.71,1.94,z+.80);
}
