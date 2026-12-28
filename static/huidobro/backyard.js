import {balconyZ as door,balconyHalf as span} from './upperPlan.js';
import * as T from 'three';
import {box,group,mesh,cyl,oval,rod,tube,floor,panel,shadow,bake,pi,white,iron,paint,maps} from '../navidad/mesh.js';
import {soft} from './house.js';
import {yardFlight,rearOffset} from './walk.js';
import {daylight} from './street.js';

const green=0x214a40,rust=0x984838,coal=0x282723;
const {left,right,base,run,count,height}=yardFlight;
const top=base+run,mid=(right+left)/2;
const side=pi/2;

function air(g,x,y,z,fan){
  const w=fan?.78:.66;
  box(g,fan?white:0x918f85,x-.178,y,z,.35,.52,w);
  panel(g,fan?'compressor':'cooler',x-.359,y,z,w,.52,-side);
  for(const s of [-1,1]){
    box(g,green,x-.18,y-.283,z+s*.239,.44,.035,.04);
    box(g,green,x-.035,y-.112,z+s*.239,.054,.34,.04);
    for(let i=0;i<9;i++)box(g,iron,x-.191,y-.15+i*.038,z+s*(w/2+.002),.217,.015,.008);
  }
}
function houseSide(g){
  // Return faces around the two openings in the occupied rooms.
  for(const [z,w,y,h] of [[.2025,.785,1.58,3.16],[4.978,5.046,1.58,3.16],
    [1.525,1.86,.45,.9],[1.525,1.86,2.65,1.02]]){
    panel(g,'rough',right-.012,y,z,w,h,-side,0,w/1.21,h/1.83);
  }
  box(g,rust,-6.14,.888,1.525,.166,.035,2.01);
  box(g,0x783930,-6.218,2.215,1.525,.29,.041,2.073).rotation.z=.26;
  for(const z of [.59,1.525,2.46])box(g,green,-6.155,1.52,z,.029,1.27,.017);
  for(const y of [.94,2.107])box(g,green,-6.155,y,1.525,.021,.024,1.927);
  cyl(g,0x71726e,-6.17,.35,1.84,.092,.167).rotation.z=side;
  cyl(g,coal,-6.273,.35,1.84,.119,.09).rotation.z=side;
  panel(g,'render',-6.09,2.69,-1.34,2.3,.54,-side);
  cyl(g,white,-6.202,1.62,-.178,.052,3.24);
  for(const y of [.35,1.92,2.75])cyl(g,0xbabab4,-6.202,y,-.178,.058,.051);
  air(g,right,2.46,.32,true);
  air(g,right,1.806,.32,false);
  box(g,0x82322a,-6.315,.118,.559,.367,.236,1.391);
  shadow(g,-6.39,0,.59,1.05,2.53);
}
function stairs(g){
  const w=right-left,step=height/count,depth=run/count;
  for(let i=0;i<count;i++){
    const y=step*(i+1),z=base+depth*(i+.5);
    // The house wall closes the right side. Give each exposed face a
    // single surface, with the nosing occupying the top of the riser.
    panel(g,0x874942,left,y/2,z,depth,y,-side);
    panel(g,'oxide',mid,y-(step+.018)/2,z-depth/2,w,step-.018,pi);
    floor(g,'oxide',mid,y,z,w,depth);
    box(g,0xab7167,mid,y-.009,z-depth/2-.008,w,.018,.016);
  }
  cyl(g,0x92554a,left+.018,(step-.006)/2,base+depth/2,.239,step-.006,.125);
  tube(g,green,[[left+.047,.19,base+.28],[left+.047,.85,base+.21],
    [left+.047,1.16,base+.36],[left+.047,height+.874,top],[left+.047,height+.9,7.45]],.029,46);
  for(let i=4;i<=16;i+=4){
    const z=base+i*depth;
    cyl(g,green,left+.047,i*step+.425,z,.016,.89);
  }
  box(g,'render',mid,(height-.007)/2,(top+7.5)/2,w-.008,height-.007,7.5-top);
  floor(g,'terrace',mid,height,(top+7.5)/2,w,7.5-top,.5,.5);
  box(g,'parapet',left+.037,height+.385,6.93,.095,.77,1.14);
}
function shed(g){
  panel(g,'render',-9.195,1.245,2.454,1.11,2.49,pi,0,1.3,1.9);
  box(g,'render',-9.195,1.245,4.98,1.11,2.49,5.04);
  panel(g,'render',-8.636,1.245,4.98,5.04,2.49,side,0,4,1.6);
  const z=3.456;
  panel(g,'gardenGate',-8.629,1.073,z,.863,2.066,side);
  for(const dz of [-.449,.449])box(g,green,-8.614,1.063,z+dz,.056,2.12,.038);
  box(g,rust,-8.57,.025,z,.16,.05,.93);
  box(g,coal,-8.604,.91,z+.35,.071,.025,.128);
  box(g,rust,-8.62,2.273,z,.05,.212,.212);
  oval(g,0xfff4da,-8.56,2.273,z,.077,.096,.096);
  box(g,green,-8.623,1.406,5.31,.06,.612,.589);
  for(const y of [1.274,1.558])box(g,0x98998b,-8.55,y,5.31,.023,.269,.541).rotation.z=.32;
  box(g,rust,-8.57,1.08,5.31,.209,.04,.663);
  box(g,'zinc',-9.12,2.55,4.965,1.26,.099,5.19).rotation.z=-.08;
  for(let i=0;i<50;i++)cyl(g,0xada99b,-9.12,2.596,2.424+i*.103,.046,1.273).rotation.z=side-.08;
  for(const [x,w] of [[-8.165,.866],[-7.489,.362]]){
    box(g,'boards',x,.749,7.229,w,1.54,.062).rotation.x=.207;
  }
}
function patio(g,plant,washed){
  floor(g,'terrace',-7.915,0,2.505,3.67,9.99,1.72,4.45);
  for(const z of [-.66,1.68]){
    floor(g,coal,-7.674,.003,z,.237,.237);
    for(let i=-5;i<=5;i++)box(g,iron,-7.674+i*.02,.005,z,.009,.005,.226);
  }
  // White plastic table, wooden bench and brick parrilla.
  soft(g,'resin',-8.17,.73,-.075,.94,.077,1.83,.038);
  shadow(g,-8.17,0,-.075,2.33,3.43);
  for(const x of [-8.524,-7.816])for(const z of [-.855,.705]){
    cyl(g,0xf3ecdb,x,.35,z,.036,.7);
    shadow(g,x,0,z,.36,.36);
  }
  box(g,'plank',-8.97,.445,-.055,.32,.072,1.73);
  for(const z of [-.727,.617])box(g,'boards',-8.97,.21,z,.287,.42,.097);
  shadow(g,-8.97,0,-.055,1.01,2.92);
  const brick=new T.MeshStandardMaterial({map:washed});
  box(g,brick,-9.687,.785,-1.899,.12,1.57,1.161);
  for(const z of [-2.409,-1.397])box(g,brick,-9.394,.785,z,.688,1.57,.162);
  box(g,0x534840,-9.394,.736,-1.895,.723,.116,1.19);
  box(g,coal,-9.395,1.549,-1.894,.73,.051,1.2);
  box(g,coal,-9.601,1.13,-1.899,.06,.731,.921);
  for(let i=0;i<15;i++)box(g,coal,-9.335,.956,-2.292+i*.056,.536,.018,.018);
  for(let i=0;i<12;i++)cyl(g,0x493428,-9.343,.054+Math.floor(i/5)*.101,-2.136+(i%5)*.112,.052,.493).rotation.z=side;
  box(g,'boards',-9.487,.434,.026,.451,.059,1.682);
  for(const z of [-.62,.67])box(g,'masonry',-9.5,.201,z,.33,.402,.119);
  for(let i=0;i<5;i++){
    const z=-.58+i*.29;
    rod(g,[0x8e2e21,0xcfbe92,0xa9452c][i%3],[-9.49,.46,z],[-9.49,.624,z],.085,.118);
    plant(-9.49,.61,z);
    plant(-6.317,.235,.02+.269*i);
  }
  for(const z of [1.59,1.75,1.9])cyl(g,z===1.59?white:rust,-9.616,1.891,z,.054,3.78);
  const chair=group(g,-9.464,.52,1.556);
  chair.rotation.z=.3;
  for(const z of [-.21,.21])rod(chair,coal,[0,-.524,z],[0,.684,z],.018);
  box(chair,0x244b7b,0,.24,0,.102,.681,.409);
  for(let i=0;i<5;i++){
    mesh(g,new T.TorusGeometry(.245+i*.008,.014,6,32),green,-8.294,1.46,-2.43+i*.029);
  }
}

function balcony(g){
  const a=group(g,0,height,0);
  box(a,0xb5a79a,-4.28,-.083,3.655,3.6,.152,7.69);
  floor(a,'terrace',-4.28,0,3.655,3.6,7.69,1.6,3.4);
  box(a,'parapet',-6.01,.274,3.136,.14,.548,6.428);
  panel(a,'parapet',-5.934,.274,3.136,6.428,.548,side,0,4);
  box(a,'parapet',-4.28,.479,-.134,3.6,.958,.112);
  panel(a,'parapet',-4.28,.479,-.072,3.6,.958,0,0,2);
  for(const z of [-.08,2.045,4.17,6.29])box(a,'parapet',-6.01,.764,z,.146,.432,.156);
  rod(a,green,[-6.01,.894,-.1],[-6.01,.894,6.304],.032);
  for(const [lo,hi] of [[-2.49,door-span],[door+span,7.51]]){
    panel(a,'plaster',-2.48,1.397,(lo+hi)/2,hi-lo,2.794,-side,0,(hi-lo)/2.5,1.3);
  }
  panel(a,'plaster',-2.48,2.487,door,2*span,.614,-side);
  box(a,0x706f65,-2.737,2.837,2.51,.536,.123,10.25);
  rod(a,iron,[-3.001,2.803,-2.52],[-3.001,2.803,7.58],.07);
  for(let i=0;i<10;i++)box(a,0x706557,-2.7,2.718,i-.97,.465,.113,.072);
  // The sliding grille is parked on the left, leaving a real passage.
  box(a,green,-2.49,2.177,door,.12,.065,2*span+.1);
  for(const z of [door-span,door+span])box(a,green,-2.49,1.073,z,.12,2.146,.063);
  box(a,'door',-2.414,-.023,door,.152,.052,2*span);
  for(let i=0;i<15;i++)box(a,green,-2.565,.116+i*.139,door+span-.231,.022,.014,.437);
  for(const z of [door+span-.45,door+span-.03])box(a,green,-2.56,1.073,z,.025,2.146,.022);
  oval(a,white,-2.52,2.343,door-span-.094,.049,.103,.103);
  for(const [z,w,h] of [[.712,.536,.726],[-1.327,1.38,1.16]]){
    box(a,green,-2.501,1.676,z,.043,h,w);
    panel(a,'casement',-2.526,1.676,z,w*.95,h*.94,-side);
    for(let i=-2;i<=2;i++)box(a,coal,-2.558,1.676+i*h*.192,z,.019,.019,w);
  }
  air(a,-2.48,1.468,1.78,false);
  cyl(a,rust,-2.57,1.38,-.248,.052,2.76);
  box(a,0xedece6,-2.5,.428,.724,.047,.856,.461);
  tube(a,iron,[[-2.512,.709,.724],[-2.628,.709,.724],[-2.648,.652,.724]],.016);
  cyl(a,green,-5.872,.956,.148,.028,1.912);
  rod(a,0xb6925a,[-5.872,1.912,.148],[-2.469,2.031,.148],.019);
  for(let i=0;i<3;i++){
    const x=-5.84+i*.666;
    tube(a,green,[[x,1.929,.148],[x+.28,1.829,3.44],[x+.56,2.19,7.5]],.005);
  }
}
function boundary(g,washed){
  panel(g,'peeling',-9.733,1.547,.271,4.38,2.361,side);
  panel(g,'render',-9.75,2.51,2.51,10,5.02,side,0,6,2.6);
  panel(g,'oldBrick',-9.733,5.27,2.51,10,1.832,side,0,3.6,1.38);
  // Stop at the back of the laundry plaster and wrap the corner.
  panel(g,'oldBrick',-6.063,2.962,-2.53,7.38,5.924,0,0,2.55,3.65);
  panel(g,'render',-9.75,3.093,-2.51,.04,6.186,side);
  panel(g,new T.MeshStandardMaterial({map:washed}),-7.92,1.412,-2.482,3.69,2.824,0,0,2.1,2.76);
  panel(g,'render',-6.107,2.99,7.5,7.287,5.98,pi,0,4,2.7);
  floor(g,'zinc',-4.28,3.019,-1.34,3.6,2.3,2,2);
  // Rooftops visible above the party walls.
  for(const [x,z,h,w] of [[-9,-8,9.61,5.4],[-14,-3,6.62,4.3],[-13,6,8.12,5.6],[-4,12,7.34,8]]){
    box(g,0xe5e1d7,x,h/2,z,w,h,4);
    box(g,0xefe8df,x,h,z,w+.12,.14,4.16);
    for(const y of [h-1.64,h-4.42]){
      box(g,0x384752,x,y,z+2.023,w*.694,1.912,.051);
      for(let j=-1;j<=1;j++)box(g,0x98b1b9,x+j*w*.22,y,z+2.05,w*.202,1.83,.036);
      box(g,0xc4bbac,x,y-.996,z+2.401,w*.804,.16,.81);
      for(let i=0;i<4;i++)box(g,coal,x,y-.71+i*.206,z+2.776,w*.8,.026,.026);
      for(const s of [-1,0,1])box(g,coal,x+s*w*.395,y-.462,z+2.776,.035,.89,.035);
    }
    cyl(g,0xd6d3c7,x+1.118,h+.709,z,.798,1.435);
    cyl(g,0x939595,x+1.118,h+1.426,z,.829,.072);
  }
  box(g,0xac9a83,-7.25,5.312,-4.77,5.12,.25,2.1);
  for(const x of [-8.76,-5.44]){
    cyl(g,0xe0dbd1,x,6.15,-4.29,.536,1.47);
    cyl(g,iron,x,6.875,-4.29,.553,.064);
  }
}

function vines(g,rand){
  const map=paint(128,c=>{
    c.beginPath();c.moveTo(64,22);
    for(const s of [1,-1]){
      const points=[[70,13],[87,6],[88,12],[101,11],[97,21],[115,24],[109,36],[121,40],[101,50],
        [126,56],[119,64],[124,76],[109,74],[108,86],[90,78],[97,97],[87,94],[81,108],[74,105],[64,125]];
      if(s<0)points.reverse();
      for(const [x,y] of points)c.lineTo(64+s*(x-64),y);
    }
    c.closePath();
    const grad=c.createLinearGradient(0,0,128,92);
    grad.addColorStop(0,'#bdd890');grad.addColorStop(.49,'#6a924a');grad.addColorStop(1,'#95b564');
    c.fillStyle=grad;c.fill();c.clip();
    for(const [x,y] of [[64,124],[15,28],[112,28],[6,71],[122,71],[36,89],[92,89]]){
      c.beginPath();c.moveTo(64,21);c.lineTo(x,y);c.strokeStyle='#d2e7a47a';c.lineWidth=1.28;c.stroke();
    }
  });
  const leaves=[0x45604a,0x678454,0x8da871,0xd2d892].map(color=>
    new T.MeshBasicMaterial({map,color,side:T.DoubleSide,alphaTest:.48}));
  function leaf(x,y,z,size,k,angle){
    const m=panel(g,leaves[k],x,y,z,size,size,rand()*2*pi,angle);
    m.rotateZ(rand()*pi*2);
  }
  const bark=0x503826;
  tube(g,bark,[[-8.12,0,-2.38],[-8.43,.71,-2.36],[-8.007,1.61,-2.33],[-8.401,2.58,-2.27],
    [-8.21,2.651,.78],[-8.518,2.559,3.67],[-8.34,2.703,6.81]],.036,53);
  const berry=new T.IcosahedronGeometry(1,0);
  for(let j=0;j<24;j++){
    const z=-2.29+j*.37,edge=z<2?-6.742:-7.48;
    tube(g,bark,[[-9.73,2.49,z],[-8.388,2.678,z+.093],[edge,2.55,z+.24]],.013,9);
    for(let i=0;i<106;i++){
      const x=edge-rand()*(edge+9.7),t=z+rand()*.45;
      const a=rand(),y=2.54+.41*a+.11*Math.sin(6*x+t*3);
      leaf(x,y,t,.19+rand()*.25,Math.floor(a*2.49+rand()*1.49),.36+rand()*1.43);
    }
    if(j%2)continue;
    const x=edge-.229-rand()*.94;
    rod(g,green,[x,2.61,z],[x,2.38,z],.008);
    for(let i=0;i<43;i++){
      const r=.079*(1-i/53),s=.018+rand()*.01;
      mesh(g,berry,i%3?0x91ac48:0xb6c45b,x+r*Math.sin(i*2.4),2.442-i*.006,z+r*Math.cos(i*2.4),s,s*1.08,s);
    }
  }
  return (x,y,z)=>{
    for(let j=0;j<21;j++){
      const angle=j*2.4,r=.135*rand();
      leaf(x+r*Math.sin(angle),y+.105+rand()*.11,z+r*Math.cos(angle),.123+rand()*.11,j%4,rand()*1.55);
    }
  };
}

export function patioScenery(scene){
  let seed=2407;
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const g=group(scene);
  const washed=paint(512,(ctx,n)=>{
    ctx.drawImage(maps.oldBrick.image,0,0,n,n);
    ctx.fillStyle='#f3f3ea';ctx.globalCompositeOperation='color';ctx.fillRect(0,0,n,n);
    ctx.globalCompositeOperation='source-over';ctx.globalAlpha=.29;ctx.fillRect(0,0,n,n);
  });
  washed.wrapS=washed.wrapT=T.MirroredRepeatWrapping;
  boundary(g,washed);houseSide(g);stairs(g);shed(g);balcony(g);
  patio(g,vines(g,rand),washed);
  return bake(g);
}

export function backyard(scene){
  const g=patioScenery(scene);
  daylight(g,'patio');
  g.position.x=rearOffset;
  return g;
}
