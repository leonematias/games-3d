// Coachwork for the two middleweight cabs. Coordinates are metres, nose towards -Z.
import * as T from 'three';
import {cabSpecs} from './cab-specs.js';
import {canvasTexture} from './city.js';
import {driverParts,glazing} from './fleet-finish.js';
import {paintMat,box,mesh,rail,batch} from './mesh-parts.js';

const estate={
  id:'parcel',axles:[-1.36,1.40],track:.813,radius:.328,
  // Longitudinal stations: half beam and belt height.
  skin:[[-2.23,.76,.77],[-2.15,.86,.815],[-1.72,.907,.85],[-1.36,.935,.875],[-.94,.902,.89],
    [-.68,.90,.905],[.80,.91,.92],[1.4,.935,.93],[2.05,.902,.935],[2.26,.857,.89]],
  // Glass stations: base width and height, header width and height.
  glass:[[-.94,.812,.89,.80,.916],[-.34,.821,.905,.708,1.526],[-.19,.823,.91,.71,1.565],
    [.99,.826,.927,.72,1.574],[1.79,.814,.937,.70,1.55],[1.92,.805,.937,.681,1.49],[2.13,.79,.933,.78,.987]],
  roof:[1,2,3,4,5],post:[-.065,.995,1.86]
};
const hatch={
  id:'marina',axles:[-1.31,1.285],track:.844,radius:.34,
  skin:[[-2.09,.72,.60],[-1.95,.873,.72],[-1.62,.931,.806],[-1.31,.962,.855],[-.95,.881,.85],
    [-.64,.889,.87],[.52,.914,.925],[1.285,.963,.988],[1.61,.937,1.00],[1.98,.821,.946]],
  glass:[[-1.01,.782,.854,.76,.886],[-.37,.807,.885,.653,1.415],[-.15,.812,.902,.671,1.473],
    [.63,.829,.943,.677,1.489],[.93,.827,.958,.655,1.449],[1.32,.817,.98,.603,1.345],[1.78,.784,.997,.754,1.055]],
  roof:[1,2,3,4,5],post:[-.06,1.08]
};
function sample(stations,z){
  const i=stations.findIndex(p=>p[0]>=z);
  if(i<1)return stations[i===0?0:stations.length-1].slice(1);
  const a=stations[i-1],b=stations[i],t=(z-a[0])/(b[0]-a[0]);
  return b.slice(1).map((n,k)=>T.MathUtils.lerp(a[k+1],n,t));
}
// Build ribbons lengthwise. Each rolled edge has its own normals so a bumper,
// waist crease or window seal has a clean highlight even beside a wheel opening.
function ribbon(group,material,rows){
  const vertices=rows.flat(2),indices=[];
  for(let i=0;i<rows.length-1;i++){
    const k=i*2;indices.push(k,k+1,k+2,k+1,k+3,k+2);
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  g.setIndex(indices);g.computeVertexNormals();material.side=T.DoubleSide;return mesh(group,g,material);
}
function coachwork(body,d,paint,glass,roofMat){
  const first=d.glass[0][0],last=d.glass.at(-1)[0],clearance=d.radius+.055;
  const cuts=new Set([...d.skin.map(p=>p[0]),...d.glass.map(p=>p[0])]);
  for(const axle of d.axles)for(let i=0;i<=36;i++)cuts.add(axle+clearance*Math.cos(Math.PI*i/36));
  const rings=[...cuts].sort((a,b)=>a-b).map(z=>{
    const [w,h]=sample(d.skin,z),dist=Math.min(...d.axles.map(a=>Math.abs(z-a)));
    const sill=dist<=clearance+.0001?d.radius+Math.sqrt(Math.max(0,clearance**2-dist**2)):.23;
    const edge=[[.84*w,sill],[.984*w,sill],[w,sill+.031],[.986*w,Math.max(sill+.042,h-.115)],
      [.97*w,h-.045],[.906*w,h],[.845*w,h+.009],[0,h+.032]];
    return {z,edge};
  });
  for(const side of [-1,1]){
    const pt=(p,z)=>[side*p[0],p[1],z];
    for(let j=0;j<7;j++){
      const rows=rings.map(({edge,z})=>[pt(edge[j],z),pt(edge[j+1],z)]);
      for(const part of j===6?[rows.filter(r=>r[0][2]<=first),rows.filter(r=>r[0][2]>=last)]:[rows]){
        ribbon(body,paint,side<0?part.map(r=>r.reverse()):part);
      }
    }
  }
  for(const {edge,z} of [rings[0],rings.at(-1)]){
    const rows=edge.map(([w,y])=>[[-w,y,z],[w,y,z]]);
    ribbon(body,paint,z<0?rows.map(r=>r.reverse()):rows);
  }
  const cabin=d.glass.map(([z,b,y,t,h])=>[[-b,y,z],[b,y,z],[t,h,z],[-t,h,z]]);
  for(const [a,b] of [[1,2],[3,0],[2,3]])ribbon(body,glass,cabin.map(p=>[p[a],p[b]]));
  for(const i of [0,cabin.length-1]){
    const [l,r,topR,topL]=cabin[i];
    ribbon(body,paint,i===0?[[r,l],[topR,topL]]:[[l,r],[topL,topR]]);
  }
  const roof=d.roof.map(i=>d.glass[i]);
  for(const side of [-1,1]){
    ribbon(body,roofMat,roof.map(([z,,,w,h])=>{
      const r=[[side*(w+.012),h+.010,z],[0,h+.039,z]];return side<0?r.reverse():r;
    }));
  }
}
// Common lamp housing with switchable destination glass, readable in either mirror.
function roofMeter(body,h,dark){
  const make=text=>canvasTexture(256,80,c=>{
    c.fillStyle=text==='TAXI'?'#f6e7aa':'#24483b';c.fillRect(0,0,256,80);
    c.fillStyle=text==='TAXI'?'#192023':'#fff2c4';c.textAlign='center';
    c.font='bold 66px sans-serif';c.fillText(text,128,64,232);
  });
  const vacant=make('TAXI'),occupied=make('HIRED'),face=new T.MeshStandardMaterial({map:vacant});
  box(body,dark,0,h+.019,.20,.57,.045,.23);
  box(body,paintMat('#d5b877'),0,h+.096,.20,.53,.127,.18);
  for(const side of [-1,1])mesh(body,new T.PlaneGeometry(.5,.121),face,0,h+.096,.20+side*.091).rotation.y=side<0?Math.PI:0;
  return hired=>{face.map=hired?occupied:vacant;};
}
function wheel(d,x,z,tyre,alloy,dark){
  const hub=new T.Group(),s=Math.sign(x),sport=d===hatch;
  hub.position.set(x,d.radius,z);hub.rotation.order='YXZ';hub.name='Wheel '+d.id;hub.userData.detachableWheel=true;
  function disc(m,r,depth,offset){return mesh(hub,new T.CylinderGeometry(r,r,depth,36).rotateZ(Math.PI/2),m,s*offset,0,0);}
  disc(tyre,d.radius,.204,0);disc(alloy,sport?.265:.229,.024,.099);disc(dark,sport?.238:.208,.02,.116);
  if(sport){
    for(let i=0;i<5;i++)for(const offset of [-.038,.038]){
      const a=i*Math.PI*2/5,dy=Math.cos(a),dz=Math.sin(a);
      rail(hub,alloy,[s*.137,.068*dy,.068*dz],[s*.136,.239*dy-offset*dz,.239*dz+offset*dy],.019);
    }
  }else{
    disc(alloy,.163,.037,.12);
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6;
      const fin=box(hub,alloy,s*.132,.186*Math.cos(a),.186*Math.sin(a),.017,.062,.028);
      fin.rotation.x=a-.21;
    }
  }
  disc(alloy,.064,.018,.145);disc(dark,.028,.018,.157);
  batch(hub);hub.children.find(m=>m.material===tyre).name='Tread';return hub;
}
function estateTrim(g,m){
  const {dark,alloy,tail,head,amber}=m;
  box(g,dark,0,.561,-2.24,1.59,.252,.058);
  for(let i=0;i<5;i++)box(g,alloy,0,.481+i*.037,-2.276,.72,.009,.014);
  box(g,dark,0,.375,-2.22,1.726,.121,.15);box(g,dark,0,.375,2.238,1.76,.128,.138);
  for(const s of [-1,1]){
    box(g,head,s*.567,.586,-2.279,.325,.142,.033);
    for(const x of [.47,.55,.63])box(g,alloy,s*x,.585,-2.301,.007,.14,.012);
    box(g,amber,s*.784,.588,-2.271,.078,.132,.033);
    box(g,dark,s*.754,.735,2.267,.16,.322,.045);
    box(g,tail,s*.754,.759,2.298,.123,.248,.021);
    box(g,amber,s*.754,.687,2.311,.12,.045,.009);
    for(const z of [-.10,1.55])box(g,dark,s*.575,1.636,z,.09,.128,.125);
    rail(g,alloy,[s*.575,1.69,-.19],[s*.575,1.69,1.66],.029);
    rail(g,dark,[s*.89,.471,-.91],[s*.904,.471,.97],.034);
    rail(g,alloy,[s*.89,.498,-.91],[s*.904,.498,.97],.009);
    rail(g,dark,[s*.694,.819,2.277],[s*.667,.488,2.277],.008);
    rail(g,dark,[s*.667,.488,2.277],[0,.488,2.277],.008);
  }
  box(g,alloy,0,.83,2.269,1.29,.021,.023);
  box(g,dark,0,.755,2.272,.24,.048,.033);
  rail(g,dark,[-.36,1.071,2.106],[.17,1.086,2.098],.014);
}
function hatchTrim(g,m){
  const {dark,alloy,paint,tail,head,amber}=m;
  // Recessed trapezoidal intake and two rising light signatures follow the pointed nose.
  ribbon(g,dark,[[[-.49,.285,-2.10],[.49,.285,-2.10]],[[-.37,.512,-2.102],[.37,.512,-2.102]]]);
  for(let i=0;i<4;i++)box(g,alloy,0,.325+i*.039,-2.113,.82-i*.039,.006,.012);
  for(const s of [-1,1]){
    const p=(x,y,z)=>[s*x,y,z];
    ribbon(g,dark,[[p(.335,.542,-2.103),p(.351,.624,-2.072)],[p(.704,.513,-2.103),p(.72,.617,-2.075)],
      [p(.86,.615,-1.963),p(.849,.697,-1.958)]]);
    rail(g,head,p(.361,.602,-2.093),p(.694,.582,-2.105),.018);
    rail(g,head,p(.694,.582,-2.105),p(.844,.667,-1.97),.023);
    box(g,amber,s*.762,.486,-2.05,.095,.024,.033);
    rail(g,dark,p(.90,.242,-.895),p(.923,.256,.884),.049);
    rail(g,paint,p(.91,.276,-.895),p(.938,.29,.884),.02);
    ribbon(g,dark,[[p(.283,.801,1.987),p(.309,.871,1.987)],[p(.733,.742,1.987),p(.816,.903,1.987)],
      [p(.884,.831,1.842),p(.889,.914,1.845)]]);
    rail(g,tail,p(.31,.84,1.997),p(.804,.859,1.986),.027);
    rail(g,tail,p(.804,.859,1.986),p(.883,.89,1.85),.027);
    rail(g,tail,p(.804,.859,1.986),p(.732,.781,1.997),.022);
    rail(g,dark,p(.58,1.37,1.29),p(.59,1.42,1.42),.035);
  }
  const wing=box(g,dark,0,1.427,1.43,1.43,.043,.20);wing.rotation.x=.085;
  box(g,tail,0,1.428,1.535,.40,.017,.014);
  box(g,dark,0,.317,1.978,1.49,.135,.107);
  for(const x of [-.49,-.28,.28,.49])box(g,dark,x,.253,1.938,.033,.112,.216);
  for(const x of [-.107,.107]){
    mesh(g,new T.CylinderGeometry(.072,.072,.112,24).rotateX(Math.PI/2),alloy,x,.31,2.036);
    mesh(g,new T.CircleGeometry(.054,24),dark,x,.31,2.094);
  }
}
function build(d,paint=paintMat(cabSpecs(d.id).paint,.37,.25)){
  const sport=d===hatch,root=new T.Group(),body=new T.Group();root.name=cabSpecs(d.id).name;root.add(body);
  const dark=paintMat('#282d30',.22,.39),alloy=paintMat('#c5c4b9',.78,.25),tyre=paintMat('#191c1e',.03,.83);
  const glass=glazing(),lamp=(c,intensity)=>new T.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:intensity});
  const tail=lamp('#a61e25',.65),head=lamp(sport?'#deedff':'#fff0ca',.7),amber=lamp('#e29737',.32);
  coachwork(body,d,paint,glass,sport?dark:paint);
  (sport?hatchTrim:estateTrim)(body,{dark,alloy,paint,tail,head,amber});
  for(const s of [-1,1]){
    for(let i=1;i<d.glass.length;i++){
      const [z,b,y,t,h]=d.glass[i],[pz,pb,py,pt,ph]=d.glass[i-1];
      rail(body,sport?dark:alloy,[s*pb,py,pz],[s*b,y,z],.013);
      if(i>1&&i<d.glass.length-1)rail(body,dark,[s*pt,ph,pz],[s*t,h,z],.019);
    }
    for(const z of d.post){
      const [b,y,t,h]=sample(d.glass,z);
      rail(body,dark,[s*b,y,z],[s*t,h,z+.055],.035);
    }
    // Fold sheet-metal pillars over the edge of the windshield and rear screen.
    for(const end of [0,d.glass.length-2]){
      const a=d.glass[end],b=d.glass[end+1],back=end>0,rows=[],lip=[];
      for(let j=0;j<=8;j++){
        const t=j/8,z=T.MathUtils.lerp(a[0],b[0],t),[base,y,top,h]=sample(d.glass,z);
        const width=back?T.MathUtils.lerp(.073,sport?.153:.105,t):.048;
        const depth=back?.11:.057,frac=Math.min(.98,depth/Math.max(.04,h-y));
        rows.push([[s*(top-width),h+.008,z],[s*(top+.014),h+.008,z]]);
        lip.push([[s*(top+.014),h+.008,z],[s*(top+(base-top)*frac+.012),h-(h-y)*frac,z]]);
      }
      ribbon(body,paint,rows);ribbon(body,paint,lip);
    }
    // Trace the stamped door shut-lines on the metal below each window.
    const seam=(z,y)=>{
      const [w,h]=sample(d.skin,z);
      const width=T.MathUtils.lerp(w,.986*w,T.MathUtils.clamp((y-.261)/(h-.115-.261),0,1));
      return [s*(width+.003),y,z];
    };
    for(const path of [[[-.90,.84],[-.97,.66],[-.91,.427],[-.86,.303],[-.09,.303]],
      [[-.065,.84],[-.074,.561],[-.09,.303],[.619,.303],[.773,.492],[.99,.715],[1.016,.82]]]){
      for(let i=1;i<path.length;i++)rail(body,dark,seam(...path[i-1]),seam(...path[i]),.005);
    }
    for(const z of [-.22,.78]){
      const [w,h]=sample(d.skin,z);box(body,sport?dark:alloy,s*(w*.987+.006),h-.139,z,.032,.033,.136);
    }
    rail(body,dark,[s*.80,.937,-.74],[s*.946,1.003,-.65],.026);
    mesh(body,new T.SphereGeometry(1,16,10),sport?dark:paint,s*.963,1.018,-.656).scale.set(.093,.062,.125);
  }
  const mark=canvasTexture(512,144,c=>{
    c.fillStyle=sport?'#173d39':'#403c30';c.fillRect(0,0,512,144);
    c.fillStyle=sport?'#c2eee1':'#f3e6b7';c.font='bold 45px sans-serif';c.fillText(sport?'MARINA  /  03':'PARCEL   LX',25,75);
    c.font='22px sans-serif';c.fillText('SAN PALOMA TAXI',26,115);
    for(let i=0;i<4;i++)for(let j=0;j<2;j++)if((i+j)%2===0)c.fillRect(378+i*27,43+j*27,27,27);
  });
  const graphic=new T.MeshStandardMaterial({map:mark,roughness:.45});
  for(const s of [-1,1]){
    const z=-.51,[w,h]=sample(d.skin,z);
    mesh(body,new T.PlaneGeometry(.62,.174),graphic,s*(w*.99+.011),h-.223,z).rotation.y=s*Math.PI/2;
  }
  const last=d.skin.at(-1)[0];
  const rearLabel=canvasTexture(512,80,c=>{
    c.fillStyle=sport?'#24302e':'#393b36';c.fillRect(0,0,512,80);
    c.fillStyle='#eee9d3';c.textAlign='center';c.font='bold 39px sans-serif';
    c.fillText(sport?'M A R I N A   S':'P A R C E L   L X',256,56);
  });
  mesh(body,new T.PlaneGeometry(.51,.065),new T.MeshStandardMaterial({map:rearLabel}),0,sport?.838:.856,last+.019);
  const [za,,,,ha]=d.glass.at(-2),[zb,,,,hb]=d.glass.at(-1);
  for(let i=1;i<=7;i++){
    const t=i/8,y=T.MathUtils.lerp(ha,hb,t)+.005,z=T.MathUtils.lerp(za,zb,t)+.006;
    rail(body,dark,[-.551,y,z],[.551,y,z],.003);
  }
  const plate=canvasTexture(256,72,c=>{c.fillStyle='#f4da9c';c.fillRect(0,0,256,72);
    c.fillStyle='#26302f';c.font='bold 44px monospace';c.textAlign='center';c.fillText(sport?'SPM 303':'PLX 202',128,52);});
  mesh(body,new T.PlaneGeometry(.372,.11),new T.MeshStandardMaterial({map:plate}),0,sport?.614:.627,d.skin.at(-1)[0]+.012);
  box(body,dark,0,.452,.13,1.60,.12,2.79);
  box(body,dark,0,.878,-.758,1.49,.094,.315);
  const fabric=paintMat(sport?'#354543':'#655f50',.02,.94);
  box(body,fabric,0,.74,.67,1.40,.13,.45);box(body,fabric,0,.91,.95,1.40,.36,.14).rotation.x=.14;
  box(body,dark,0,.937,sport?1.38:1.54,1.44,.041,sport?.66:.98);
  for(const x of [-.38,.38]){
    box(body,fabric,x,.743,-.08,.50,.14,.48);box(body,fabric,x,.932,.12,.50,.42,.12).rotation.x=.12;
  }
  body.add(driverParts(false,-.45));
  mesh(body,new T.TorusGeometry(.142,.017,8,28),dark,-.38,1.045,-.514).rotation.x=.30;
  const setHired=roofMeter(body,sport?1.526:1.61,dark);
  batch(body);
  const names=new Map([[paint,'Paint'],[glass,'Glass'],[dark,'Body'],[alloy,'Chrome'],[graphic,'Door livery']]);
  for(const m of body.children){m.name=names.get(m.material)??'';if(m.material===glass){m.castShadow=false;glass.side=T.FrontSide;}}
  const wheels=[];
  for(const x of [-d.track,d.track])for(const z of d.axles){const w=wheel(d,x,z,tyre,alloy,dark);wheels.push(w);root.add(w);}
  return {root,body,wheels,tail,radius:d.radius,setHired};
}
export const parcelLX=paint=>build(estate,paint);
export const marinaSport=paint=>build(hatch,paint);
