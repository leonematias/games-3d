import * as T from 'three';
import {box,mesh,rail,batch} from './mesh-parts.js';
import {canvasTexture} from './city.js';
import {names,partitions,furniture,options,hats,rooms,tag,sign,frames,marks,passed,way} from './transit-jobs.js';
export const matte=color=>new T.MeshLambertMaterial({color});
export const lit=color=>new T.MeshBasicMaterial({color,toneMapped:false});
export function group(parent,x=0,y=0,z=0){
  const g=new T.Group();parent.add(g);g.position.set(x,y,z);return g;
}
export function palette(){
  return {brass:matte('#dcac53'),cream:matte('#f3dfb5'),wine:matte('#9b2641'),mint:matte('#267e77'),
    blue:matte('#254660'),ink:matte('#192738'),wood:matte('#8e4a2c'),light:lit('#fff3be'),red:lit('#eb6945')};
}
export const cyl=(g,m,x,y,z,r,h,R=r)=>mesh(g,new T.CylinderGeometry(r,R,h,20),m,x,y,z);
export const ball=(g,m,x,y,z,r)=>mesh(g,new T.SphereGeometry(r,12,9),m,x,y,z);
export const hoop=(g,m,x,y,z,r,w=.025)=>mesh(g,new T.TorusGeometry(r,w,8,28),m,x,y,z);
export function plaque(g,text,w,h,x,y,z,bg='#15354a',fg='#fff1ba'){
  const H=Math.round(512*h/w),map=canvasTexture(512,H,c=>{
    c.fillStyle=bg;c.fillRect(0,0,512,H);c.strokeStyle=fg;c.lineWidth=2;c.strokeRect(5,5,502,H-10);
    c.fillStyle=fg;c.textAlign='center';c.textBaseline='middle';c.font='bold '+H*.53+'px Georgia';
    c.fillText(text,256,H*.53,470);
  });
  return mesh(g,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,toneMapped:false,side:T.DoubleSide}),x,y,z);
}
export function boards(g,w,d,z){
  const map=canvasTexture(512,512,c=>{
    for(let i=0;i<16;i++){
      c.fillStyle=['#b57850','#bf8358','#ad7148','#ab734e','#a96844'][i%5];c.fillRect(i*32,0,32,512);
      c.fillStyle='#5a3826';c.fillRect(i*32,0,1,512);c.fillRect(i*32,79*i%512,32,1);
      for(let k=0;k<160;k++){
        c.fillStyle=k%2?'#fff9cf19':'#4020111b';c.fillRect(i*32+Math.random()*31,Math.random()*512,1,Math.random()*65);
      }
    }
  });
  map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(w/3.2,d/3.2);map.anisotropy=4;
  mesh(g,new T.PlaneGeometry(w,d),new T.MeshLambertMaterial({map}),0,0,z).rotation.x=-Math.PI/2;
}
export function luggage(g,P,film=false,replaced=false){
  box(g,film?P.blue:replaced?P.wine:P.ink,0,0,0,.7,.34,.16);
  for(const a of [-1,1]){
    box(g,P.brass,a*.28,0,0,.03,.35,.165);
    box(g,P.brass,a*.099,.202,0,.023,.08,.022);
  }
  box(g,P.wood,0,.24,0,.22,.026,.03);box(g,P.cream,.17,.05,.082,.1,.14,.012).rotation.z=-.19;
}
export function reel(g,P,i){
  const disc=cyl(g,P.ink,0,0,0,.292,.084);disc.rotation.x=Math.PI/2;
  hoop(g,P.brass,0,0,.051,.281,.021);
  for(let j=0;j<6;j++)box(g,P.brass,0,0,.05,.031,.55,.014).rotation.z=j*Math.PI/6;
  cyl(g,i?P.wine:P.mint,0,0,.069,.109,.025).rotation.x=Math.PI/2;
}
export function dove(g,P){
  ball(g,P.cream,0,0,0,.145).scale.set(.82,.92,1.44);
  ball(g,P.cream,0,.11,.124,.095);
  cyl(g,P.brass,0,.11,.234,.003,.092,.041).rotation.x=Math.PI/2;
  for(const s of [-1,1]){
    ball(g,P.ink,s*.069,.132,.173,.013);
    ball(g,P.cream,s*.052,-.019,-.2,.08).scale.set(.9,.22,1.85);
  }
  return [-1,1].map(s=>{
    const w=group(g,s*.08,.023,0);
    for(let i=0;i<6;i++)ball(w,i===5?P.brass:P.cream,s*.18,0,.048-i*.038,.087).scale.set(2.7-i*.17,.26,.52);
    return w;
  });
}
export function item(g,P,id,m){
  if(id.includes('case')){
    luggage(group(g,0,-.24),P,id==='film case',passed(m,'swap'));
    if(id==='film case')for(let i=0;i<2;i++){
      const x=(m.first===i?-.13:.13);
      for(const side of [-1,1]){
        const filled=passed(m,i?'reel':'projectionist');
        hoop(g,filled?P.brass:P.ink,x,-.23,.094*side,.099,.012);
        if(filled)plaque(g,i?'N':'F',.13,.13,x,-.23,.104*side).rotation.y=side===1?0:Math.PI;
      }
    }
  }
  else if(id==='clockwork dove')dove(group(g,0,.11),P);
  else if(id==='bell clapper'){
    cyl(g,P.wood,0,-.12,0,.032,.38);ball(g,P.brass,0,-.3,0,.106);
  }else if(id==='brass key'){
    hoop(g,P.brass,0,0,0,.06,.012);
    cyl(g,P.brass,0,-.15,0,.013,.2);box(g,P.brass,.035,-.21,0,.066,.045,.021);
  }else {
    box(g,P.cream,0,-.12,0,.25,.34,.016);
    plaque(g,id==='playbill'?hats[m.choice].endsWith('Moon')?'☾':'★':marks[m.choice][0],.223,.29,0,-.12,.009,id==='playbill'?(m.choice?'#167568':'#953846'):'#795036');
  }
}
function cabinet(g,P,x,z){
  box(g,P.wood,x,.46,z,1.38,.92,.77);
  box(g,P.brass,x,.91,z,1.47,.058,.86);
  box(g,P.blue,x,.95,z,1.48,.04,.87);
  for(const y of [.25,.62]){
    box(g,P.ink,x,y,z+.39,1.23,.32,.027);
    box(g,P.wood,x,y,z+.417,1.19,.288,.03);
    box(g,P.brass,x,y,z+.44,.23,.031,.03);
  }
}
function velvet(g,P,z,width,opening){
  for(let x=opening;x<=width;x+=.27)for(const s of [-1,1]){
    cyl(g,P.wine,s*x,2.2,z,.19,4.35);
    cyl(g,P.brass,s*x,.18,z,.194,.052);
  }
}
function magicRoom(m,root,g,P,tick,riders){
  // Dressing-room mirror, bulb border and wardrobe.
  box(g,P.brass,-4,1.86,4.58,1.9,1.67,.1);
  box(g,new T.MeshStandardMaterial({color:'#a5bfd4',metalness:.79,roughness:.22}),-4,1.86,4.65,1.72,1.5,.03);
  for(const s of [-1,1])for(let i=0;i<7;i++)ball(g,P.light,-4+s*.9,1.16+i*.237,4.67,.059);
  const book=group(root,-4,1.36,5.25);item(book,P,'playbill',m);book.scale.setScalar(1.4);
  box(g,P.ink,4,1.23,5,1.36,.51,.77);
  const lid=group(root,4,1.5,4.63);box(lid,P.wine,0,.04,.36,1.36,.12,.77);
  for(const s of [-1,1])box(g,P.brass,4+s*.52,1.23,5,.048,.53,.79);
  plaque(g,'✦',.26,.3,4,1.28,5.396);
  options.hats.forEach(([x,z],i)=>{
    const h=group(root,x,.98,z);
    cyl(h,P.ink,0,.026,0,.44,.05);cyl(h,P.ink,0,.32,0,.28,.56,.25);
    cyl(h,i?P.mint:P.wine,0,.14,0,.266,.16);
    plaque(h,i===1?'☾':'★',.15,.15,0,.15,.27);
    plaque(g,hats[i],1.33,.31,x,.59,z+.46);
    batch(h);
    tick.push(()=>{
      const t=m.time-m.missTime;
      h.rotation.z=i===m.choice&&passed(m,'hats')?.42:m.miss===i&&t<1?Math.sin(t*Math.PI)*.68:0;
    });
  });
  velvet(g,P,-8,6.1,4.95);
  for(let i=-6;i<=6;i++)ball(g,P.light,i*.86,.105,-12.45,.083);
  cyl(g,P.brass,0,1.18,-10.8,.026,.44);box(g,P.brass,0,1.42,-10.8,.52,.038,.038);
  for(let j=0;j<3;j++)for(let i=-5;i<=5;i++){
    const z=-14.6-j*1.8,x=i*.96;
    box(g,P.wine,x,.71+j*.4,z,.78,1.2,.32);
    if((i+j)%3===0)continue;
    const guest=riders[(i+6+j)%3].clone();guest.visible=true;guest.rotation.y=Math.PI;
    guest.position.set(x,.79+j*.4,z+.32);root.add(guest);
  }
  const bird=group(root),wings=dove(bird,P);bird.scale.setScalar(1.65);
  const stars=Array.from({length:24},()=>mesh(root,new T.OctahedronGeometry(.055),P.light));
  tick.push(()=>{
    book.visible=!passed(m,'bill');lid.rotation.x=passed(m,'trunk')?-1.45:0;
    bird.visible=passed(m,'perch');
    const t=m.time-(bird.visible?m.show??m.eventTime:m.missTime);
    if(bird.visible){
      bird.position.set(3.6*Math.sin(t*1.6),1.85+Math.min(t,1)*1.4+.28*Math.sin(4*t),-13.5+2.7*Math.cos(1.6*t));
      bird.rotation.y=Math.PI/2+t*1.6;
      wings[0].rotation.z=-(wings[1].rotation.z=.72*Math.sin(t*13));
    }
    stars.forEach((star,j)=>{
      star.visible=t>=0&&(t<1.7||bird.visible);
      if(!star.visible)return;
      const a=(t+j/24)%1;
      if(bird.visible)star.position.copy(bird.position);else star.position.set(options.hats[m.miss][0],1.4,-4);
      star.position.x+=Math.sin(j*1.23)*a;star.position.z+=Math.cos(j*1.23)*a;
      star.position.y+=2*a-2.9*a*a;star.scale.setScalar(1-a);
    });
  });
}
function premiere(root,g,P,m,tick){
  velvet(g,P,-8.8,5.85,3.75);
  const map=canvasTexture(640,300,()=>{}),c=map.image.getContext('2d');
  mesh(g,new T.PlaneGeometry(7.4,3.46),new T.MeshBasicMaterial({map,toneMapped:false}),0,2.45,-8.87);
  box(g,P.ink,0,1.22,-6,.52,.48,.54);
  for(const i of [0,1]){
    const a=group(root,0,1,0);reel(a,P,i);batch(a);
    plaque(g,frames[i],1.15,.35,i?3:-3,.61,-4.53);
    tick.push(()=>{
      const installed=passed(m,i===m.first?'first':'second');
      a.position.set(installed?(i===m.first?-.28:.28):i?3:-3,installed?1.57:1.28,installed?-6:-5);
      a.scale.setScalar(installed?.86:1);a.rotation.z=passed(m,'premiere')?-m.time*2:0;
    });
  }
  let frame;
  tick.push(()=>{
    const k=passed(m,'premiere')?Math.floor((m.time-(m.show??m.eventTime))*16):-1;
    if(k===frame)return;frame=k;
    const rect=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h);};
    const grad=c.createLinearGradient(0,0,0,225);grad.addColorStop(0,'#172963');grad.addColorStop(1,'#ff9561');
    rect(0,0,640,300,grad);
    c.fillStyle='#ffd780';c.beginPath();c.arc(479,151,61,0,2*Math.PI);c.fill();
    for(let j=0;j<33;j++)rect(20*j,133+57*Math.sin(j*46),19,170,'#293862');
    rect(0,211,640,89,'#146589');
    for(let j=0;j<16;j++)rect(445+(j%4)*8,213+j*5,62-j*3,2,'#d5a67a');
    if(k>=0){
      const x=(k%86)*11-300;
      if(Math.floor(k/86)%2===m.first){
        rect(x,224,215,22,'#14283c');rect(x+23,184,172,40,'#fff5dd');rect(x+118,169,56,19,'#fff5dd');
        for(let j=0;j<9;j++)rect(x+32+j*17,198,13,12,'#19375a');
      }else{
        rect(0,175,640,14,'#192d48');for(let j=0;j<7;j++)rect(j*108,185,16,115,'#192d48');
        for(let i=0;i<3;i++){
          rect(x+i*112,137,109,36,'#ffebcf');rect(x+i*112,164,109,6,'#df5144');
          for(let j=0;j<7;j++)rect(x+5+i*112+j*15,144,12,15,'#163858');
        }
      }
    }
    c.fillStyle='#fff1bb';c.font='italic bold 38px Georgia';c.textAlign='center';
    c.fillText(k<0?'Opening Night':'Across the Bay',320,58);map.needsUpdate=true;
  });
}
export function interior(m,root,zone,P,tick,riders){
  const g=group(root),magic=zone==='backstage',end=magic?-20:-9,depth=10.7-end,mid=10.7-depth/2;
  const color=magic||zone==='booth'?P.wine:zone==='school'||zone==='hall'?P.mint:P.blue;
  boards(g,12.4,depth,mid);
  box(g,P.ink,0,4.51,mid,12.46,.12,depth);
  const walls=[[-6.2,mid,.12,depth],[6.2,mid,.12,depth],[0,10.7,12.42,.12],[0,end,12.42,.12],...partitions(zone)];
  for(const [x,z,w,d] of walls){
    box(g,color,x,2.2,z,w,4.5,d);box(g,P.ink,x,.55,z,w+.03,1.1,d+.03);
    for(const y of [.15,1.09,3.78,4.23])box(g,P.brass,x,y,z,w+.059,.044,d+.059);
  }
  box(g,P.blue,0,.009,5.85,2.8,.016,9.36);
  for(const s of [-1,1]){
    box(g,P.brass,1.3*s,.018,5.85,.032,.009,9.35);
    for(let z=end+2;z<10;z+=3.3){
      box(g,P.wood,6.06*s,2.1,z,.17,4.22,.22);
      box(g,P.brass,5.95*s,2.46,z,.16,.74,.33);
      box(g,P.light,5.84*s,2.49,z,.09,.58,.24);
    }
    box(g,P.brass,1.71*s,2,1,.12,4,.32);
    box(g,P.wood,.63*s,1.44,10.59,1.24,2.88,.08);
    rail(g,P.brass,[.14*s,1,10.49],[.14*s,1.55,10.49],.025);
    plaque(g,magic?(s<0?'Dressing Room':'The Finale'):s<0?'SAN PALOMA':'EST.  1918',2.56,.62,4*s,2.12,1.123);
  }
  box(g,color,0,3.85,1,3.44,1.24,.26);
  plaque(g,magic?'Wardrobe  /  Stage':names[zone],3.12,.58,0,3.58,1.15);
  plaque(g,'EXIT  •  STREET',2.15,.42,0,3.14,10.6).rotation.y=Math.PI;
  for(let z=end+2;z<10;z+=4.15){
    cyl(g,P.brass,0,4.29,z,.78,.19);cyl(g,P.light,0,4.175,z,.66,.066);
    box(g,P.wood,0,4.38,z,12.3,.15,.18);
  }
  for(const [x,z] of furniture(zone))cabinet(g,P,x,z);
  if(magic)magicRoom(m,root,g,P,tick,riders);
  if(zone==='booth')premiere(root,g,P,m,tick);
  if(zone==='school'||zone==='archive')for(let i=0;i<3;i++){
    const x=4*i-4,school=zone==='school';
    plaque(g,school?rooms[i]:['N7','W9','S3'][i],2.58,.74,x,2.8,-8.89);
    if(school){
      luggage(group(g,x,1.16,-6),P,false,true);
      plaque(g,i===m.room?sign(m):tag(m,(m.choice+(i-m.room+3)%3)%3),1.36,.31,x,.61,-5.53);
      box(g,P.ink,x,1,-8.42,2.79,1.98,.63);box(g,P.cream,x,1.06,-8.03,2.5,.11,.36);
      for(let j=-17;j<=17;j++)if(![2,6].includes(Math.abs(j)%7))box(g,P.ink,x+j*.069,1.14,-8,.04,.08,.19);
    }else{
      for(let j=-2;j<=2;j++)for(let k=0;k<=3;k++){
        box(g,P.wood,x+j*.69,.55*k+.29,-8.47,.66,.53,.8);
        box(g,P.brass,x+j*.69,.55*k+.29,-8.04,.18,.09,.04);
      }
      plaque(g,['N7','W9','S3'][i],1.05,.35,x,.63,-5.538);
    }
  }
  if(zone==='hall'||zone==='studio'){
    plaque(g,zone==='hall'?'HARBOR   ⇄   DOWNTOWN':'NORTHLINE   /   CUT 02',7,.92,0,2.55,-8.9);
    for(const s of [-1,1]){
      hoop(g,P.brass,3.3*s,1.4,-8.69,.64,.07);
      plaque(g,zone==='hall'?'⚓':'★',.86,.86,3.3*s,1.4,-8.64);
    }
    const obj=group(root,0,1.41,-6);
    if(zone==='studio')reel(obj,P,1);else item(obj,P,m.id==='bay'?'rubbing':'film case',m);
    tick.push(()=>obj.visible=m.stage!=='leave');
  }
  batch(g);
}
