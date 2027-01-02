import {venue} from './venues.js';
// The door at local -Z faces the avenue. Both the flight model and the
// walkable room put the cab at z=-6, nine metres behind the threshold.
import * as T from 'three';
import {batch,box,concourseDeck,docks,fleet,label,mesh,paint} from './world.js';
import {skyline} from './skyline.js';

const steel='#344158',iron='#1c263a',black='#0c1423',alloy='#697991',pi=Math.PI;
const panel=new T.PlaneGeometry();
const white=new T.MeshBasicMaterial({color:'#daefff'});
const red=new T.MeshBasicMaterial({color:'#ff5134'});
const warm=new T.MeshBasicMaterial({color:'#ffbe78'});
const signs=docks.map(d=>d.id);
function root(scene,port){
  const {x,y,z,sign}=docks[port],g=new T.Group();
  g.position.set(x,y,z);g.rotation.y=sign<0?pi:0;scene.add(g);
  return g;
}
function plate(g,map,x,y,z,w,h,angle=0){
  const o=mesh(g,panel,new T.MeshBasicMaterial({map}),x,y,z);
  o.rotation.y=angle;o.scale.set(w,h,1);return o;
}
// One tiled atlas per terminal. Tint the tiny office windows separately
// from the hard, continuous approach lights.
function siding(port){
  const map=paint(512,1024,(c,w,h)=>{
    c.fillStyle='#0d182b';c.fillRect(0,0,w,h);
    for(let i=0;i<16;i++)for(let j=0;j<32;j++){
      const x=i*32,y=j*32,n=(31*i+13*j+i*j*3)%17;
      c.fillStyle=i%4?'#202f49':'#111c30';c.fillRect(x+1,y+1,31,30);
      c.fillStyle=n<13?'#091425':n===16?'#ffbb7d':port?'#77bbcc':'#8191b7';
      c.fillRect(x+5,y+5,21,10);
      c.fillStyle='#415066';c.fillRect(x+1,y+25,31,1);
    }
  });
  map.wrapT=T.RepeatWrapping;map.repeat.y=port?1:3;
  return new T.MeshBasicMaterial({map});
}
function stencil(port,number){
  return paint(1024,512,(c,w,h)=>{
    const color=docks[port].color;
    c.fillStyle='#121d30';c.fillRect(0,0,w,h);
    c.fillStyle=color;c.fillRect(0,0,w,9);c.fillRect(0,h-9,w,9);
    c.textAlign='center';c.font='bold 44px Arial';c.fillText(docks[port].name.toUpperCase().split('').join(' '),512,71);
    c.fillStyle='#d5e5e9';c.font='italic 900 379px Arial';c.fillText(number,489,392);
    c.fillStyle='#121d30';c.fillRect(160,252,700,8);
    for(const side of [-1,1])for(let i=0;i<7;i++){
      c.fillStyle=i===3?color:'#4e6678';
      c.fillRect(512+side*382-(i===3?39:22),151+i*36,i===3?78:44,6);
    }
    c.fillStyle=color;c.font='bold 40px Arial';c.fillText('H A N G A R     /     '+docks[port].y+' M',512,465);
  });
}
function arch(g,z,width,top,light){
  // Chamfered pressure frame, with the light fixtures inset under the lip.
  for(const s of [-1,1]){
    box(g,steel,s*width,(top-3)/2,z,.86,top-3,.94);
    box(g,steel,s*(width-1.5),top-1.5,z,.87,4.67,.94).rotation.z=s*.7854;
    for(const side of [-1,1]){
      box(g,light,s*width,(top-3)/2,z+side*.486,.126,top-3,.045);
      box(g,light,s*(width-1.5),top-1.5,z+side*.486,.129,4.29,.045).rotation.z=s*.7854;
    }
    for(const y of [1,3,5,7])box(g,black,s*width,y,z,1.04,.31,1.05);
    box(g,light,s*(width-.451),4.5,z,.084,5.87,.25);
  }
  box(g,steel,0,top,z,width*2-5.85,.92,.94);
  for(let j=-2;j<=2;j++)box(g,light,j*5,top-.481,z,4.36,.095,.42);
}
function pads(g,port,light){
  for(const x of port?[0]:fleet.map(c=>c.x)){
    box(g,black,x,.012,-6,4.94,.032,9.3);
    for(const s of [-1,1]){
      box(g,light,x+2.31*s,.042,-6,.087,.021,9.3);
      for(let k=0;k<6;k++)box(g,alloy,x+s*2.07,.041,-2.26-k*1.5,.31,.025,.66);
      for(let k=0;k<4;k++)box(g,white,x+1.87*s,.084,-11.3-k*.94,.18,.066,.43);
    }
    for(let k=0;k<3;k++)for(const side of [-1,1])
      box(g,light,x+side*.436,.059,-10.77-k*1.51,1.079,.04,.19).rotation.y=side*.53;
  }
}

export function exterior(scene,port,solids){
  const p=docks[port],g=root(scene,port),light=new T.MeshBasicMaterial({color:p.color});
  const glass=siding(port);
  const stop=(x,z,w,d,low,high)=>solids.push({x:x+p.x,z:p.z+p.sign*z,w:w/2+1.28,d:d/2+2.54,low:p.y+low-1.55,top:p.y+high+.16});
  // The central tower is narrower than the two through lanes at x=±17.
  // The expanded bay fits between the two nearest traffic decks.
  const height=port>1?24:port?96:103;
  for(const [bottom,top] of [[-p.y-12,-5],[15,height]]){
    const h=top-bottom,y=(bottom+top)/2;
    box(g,glass,0,y,0,23,h,23);
    for(const side of [-1,1]){
      for(const x of [3.6,10.8])box(g,steel,side*x,y,-11.58,.79,h,1.15);
      box(g,black,side*11.64,y,0,.68,h,22);
      box(g,light,side*10.8,y,-12.167,.091,h,.049);
    }
    for(let y=bottom+11;y<top;y+=13)box(g,iron,0,y,0,24.65,.95,24.4);
    stop(0,0,24.5,24.4,bottom,top);
  }
  box(g,black,0,-4,0,43,8,30);
  box(g,iron,0,14,0,43,4,30);
  stop(0,0,43,30,-8,0);stop(0,0,43,30,12,16);
  box(g,iron,0,6,10,37,12,10);stop(0,10,37,10,0,12);
  for(const side of [-1,1]){
    box(g,steel,side*19.65,6,0,4.1,12,30);
    stop(side*19.65,0,4.3,30,0,12);
    if(side===1)for(const y of [-7,-5.7,14.96]){
      box(g,steel,0,y,-15.1,42,.51,.42);
      box(g,light,0,y,-15.33,38,.084,.052);
    }
    for(const y of [-5.55,.55,6.5,14.71]){
      box(g,black,side*19.5,y,-15.24,2.93,2.391,.54);
      for(let j=-1;j<=1;j++)box(g,y>8?red:light,side*19.5,y+j*.5,-15.54,2.42,.14,.085);
    }
    for(const x of [5,10,15])box(g,white,side*x,.08,-14.89,2,.083,.25);
    box(g,light,side*17.1,4.5,-4.1,.175,.25,18);
    box(g,black,side*15,6,4.4,5,11,1.32);
    for(let i=0;i<6;i++)box(g,light,side*15,2.5+i*.92,3.701,2.61,.18,.06);
  }
  for(let i=-8;i<=8;i++){
    const x=i*1.94;
    for(const z of [-13.8,-1.14])box(g,alloy,x,.024,z,1.76,.026,.085);
    if(Math.abs(i)<6){
      box(g,steel,x,1.16,4.81,1.84,2.17,.25);
      box(g,black,x,1.24,4.61,1.54,1.46,.152);
      box(g,light,x,.71,4.52,.95,.056,.065);
    }
  }
  for(const z of [-14.65,-9,-3.5,2.5])arch(g,z,16.96,11.42,z<-10?light:white);
  plate(g,stencil(port,signs[port]),0,6.37,4.91,14,7,pi);
  label(g,p.name.toUpperCase()+'    /    '+signs[port],black,p.color,0,13.673,-15.39,26,2.35,pi);
  label(g,'▼     TAXI   •   ARRIVALS     ▼',black,'#e7f5ff',0,-2.961,-15.36,19,2.37,pi);
  pads(g,port,light);
  batch(g);
}
export function city(scene,textures){
  const solids=skyline(scene,textures);
  docks.slice(0,2).forEach((_,i)=>exterior(scene,i,solids));
  return solids;
}

// A sealed gate, lined in armour with a central hydraulic lock. The flight
// level has an open throat here. The walking level ends at this pressure door.
function shutter(g,port,light){
  const enamel=port?'#175368':'#9b4d26';
  box(g,black,0,6.8,-15.5,39,14.4,1);
  for(const s of [-1,1]){
    for(let k=0;k<5;k++){
      const x=s*(1.412+k*2.849);
      box(g,k%2?iron:steel,x,5.63,-14.966,2.806,11.142,.23);
      box(g,black,x,5.625,-14.803,2.56,10.78,.137);
      const finish=k===3?enamel:steel;
      for(const y of [2.792,8.282]){
        box(g,finish,x,y,-14.673,2.397,5.078,.184);
        for(const end of [-1,1])box(g,iron,x+end*.972,y,-14.541,.138,4.647,.139);
        for(let j=-1;j<=1;j++)box(g,black,x,y+j*.36,-14.568,1.375,.126,.077);
      }
      for(const y of [.367,5.504,10.743])box(g,light,x,y,-14.579,2.411,.059,.161);
    }
    for(const x of [.291,11.412,14.237]){
      box(g,black,s*x,5.682,-14.375,.499,11.347,.633);
      for(let j=0;j<4;j++)box(g,light,s*x,1.423+j*2.773,-14.033,.102,2.351,.063);
    }
    for(const y of [1.1,9.947]){
      box(g,iron,s*6.396,y,-14.117,11.059,.646,.222);
      for(let j=0;j<17;j++)box(g,enamel,s*(1.356+j*.618),y,-13.971,.323,.592,.065).rotation.z=-s*.468;
    }
    for(const y of [2.859,8.211]){
      box(g,black,13.78*s,y,-13.811,2.723,1.747,1.153);
      box(g,alloy,13.78*s,y,-13.204,2.04,1.196,.098);
      box(g,red,13.78*s,y,-13.127,1.82,.114,.124);
    }
  }
  box(g,black,0,5.6,-13.98,10.36,5.431,.472);
  plate(g,stencil(port,signs[port]),0,5.6,-13.723,10,5);
  for(const s of [-1,1]){
    for(let i=0;i<3;i++)for(const h of [-1,1])
      box(g,light,s*(6.28+i*1.06),5.534+h*.67,-13.91,.292,1.693,.126).rotation.z=h*s*.613;
    box(g,white,s*6.3,11.42,-13.301,11.933,.137,.196);
  }
}
function gantries(g,port,light){
  box(g,iron,0,13.28,-.91,39,.75,29.8);
  box(g,black,0,8.9,13.59,39,9,1.37);
  box(g,steel,0,-.32,-13.632,38,.62,3.66);
  for(const z of [-12,-6.1,.1,6.15,11.81]){
    arch(g,z,18.244,12.327,light);
    box(g,black,0,11.392,z,34.55,.362,.44);
    for(let i=-8;i<=8;i++){
      box(g,alloy,i*1.944,11.827,z,.168,1.56,.271).rotation.z=(i%2?1:-1)*.972;
      if(i%2)box(g,white,i*1.944,11.158,z,1.71,.078,.381);
    }
  }
  for(const s of [-1,1]){
    const side=(x,y,z,w,h,d,m)=>box(g,m,s*x,y,z,w,h,d);
    side(19,6.55,-.87,.84,13.1,30.15,black);
    // Light wells above each line of landing bays and a suspended service rail.
    for(const x of [2.8,8.41,14.07]){
      side(x,12.615,-.7,1.454,.432,28,iron);
      for(let i=0;i<4;i++){
        const z=-9.065+i*6;
        side(x,12.301,z,1.185,.24,4.97,black);
        for(const d of [-.283,.283])side(x+d,12.121,z,.318,.121,4.66,white);
      }
    }
    for(const y of [4.95,8.736]){
      side(17.488,y,-1,2.28,.489,27.75,steel);
      side(16.33,y-.116,-1,.098,.067,27.614,light);
      for(let i=0;i<14;i++){
        const z=-13.31+i*1.965;
        side(16.413,y+.651,z,.093,1.07,.086,alloy);
      }
      for(const bar of [.682,1.143])side(16.411,y+bar,-1,.09,.074,27.019,alloy);
    }
    // Rows of illuminated control booths, vents and maintenance doors.
    for(let i=0;i<6;i++){
      const z=-11.655+i*4.361;
      side(18.313,6.747,z,.576,2.779,4.041,steel);
      side(17.979,6.864,z,.118,1.584,3.863,'#102740');
      side(17.856,7.514,z,.14,.068,3.593,i%2?white:warm);
      for(let j=-2;j<=2;j++){
        side(17.88,6.908,z+j*.702,.127,1.37,.056,black);
        side(17.855,6.513,z+j*.692+.147,.105,.163,.173,j===i-2?warm:light);
      }
      side(18.388,2.271,z,.214,3.896,3.885,i%2?iron:steel);
      side(18.218,3.969,z,.179,.092,2.605,white);
      for(let k=0;k<5;k++)side(18.243,1.183+k*.252,z,.168,.093,2.606,black);
      side(17.45,10.025,z,.686,2.388,.598,steel);
      side(17.031,10.443,z,.148,.211,.47,red);
    }
    // Hanging cargo winches, with their hooks safely above the walking area.
    const z=s*3.61-3.1;
    side(12,10.621,-.47,.514,.652,27,steel);
    side(12,10.142,z,2.18,1.262,2.429,port?'#187076':'#a8582d');
    for(const x of [11.633,12.367])side(x,8.807,z,.068,2.438,.103,black);
    side(12,7.623,z,1.302,.465,.553,alloy);
    side(12,7.561,z+.306,.93,.115,.088,warm);
  }
}

export function hangar(port,textures,environment){
  const p=docks[port],room=new T.Scene();
  room.name=p.name+' hangar';room.environment=environment;
  room.background=new T.Color('#10192a');
  room.fog=new T.FogExp2(port?'#396178':'#414d69',.009);
  const g=root(room,port),light=new T.MeshBasicMaterial({color:p.color});
  gantries(g,port,light);shutter(g,port,light);
  if(!port){
    for(let i=-3;i<=3;i++){
      box(g,iron,i*4.5,8.4,12.65,4.31,7.072,.82);
      box(g,light,i*4.5,9.697,12.12,.119,4.41,.138);
    }
    label(g,'SAN  PALOMA    /    MARKET    DEPOT',black,'#fcbb65',0,6.734,12.015,23,2.546,pi);
  }
  batch(g);
  if(port>1)venue(room,g,port);
  else concourseDeck(room,port,textures.decks[port],textures.art);
  const key=new T.DirectionalLight('#e7f3ff',2.14);
  key.target.position.set(p.x,p.y,p.z);
  key.position.copy(key.target.position).add(new T.Vector3(-8,29,11*p.sign));
  key.castShadow=true;
  const n=matchMedia('(pointer:coarse)').matches?768:1024;
  key.shadow.mapSize.set(n,n);
  Object.assign(key.shadow.camera,{left:-23,right:23,top:23,bottom:-23,near:1,far:68});
  key.shadow.normalBias=.025;
  room.add(key,key.target,new T.HemisphereLight('#acbfe4','#775f61',1.19));
  const rim=new T.DirectionalLight(p.color,1.61);
  rim.target.position.copy(key.target.position);
  rim.position.set(p.x+5,p.y+5,p.z-p.sign*15);
  room.add(rim,rim.target);
  for(const s of [-1,1]){
    const flood=new T.PointLight(p.color,67,16);
    flood.position.set(p.x+s*10,p.y+5,p.z-p.sign*10.8);room.add(flood);
  }
  return room;
}
