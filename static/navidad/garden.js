import * as T from 'three';
import {pi,rand,group,mesh,box,rod,tube,cyl,oval,shadow,white,iron,panel,paint,quad,maps} from './mesh.js';

const petal=new T.BufferGeometry();
petal.setAttribute('position',new T.Float32BufferAttribute([0,0,0,-.34,.38,0,0,.54,.14,.34,.38,0,-.24,.76,.04,.24,.76,.04,0,1,0],3));
petal.setAttribute('uv',new T.Float32BufferAttribute([.5,0,0,.4,.5,.5,1,.4,.1,.8,.9,.8,.5,1],2));
petal.setIndex([0,2,1,0,3,2,1,2,4,2,3,5,4,2,6,2,5,6]);petal.computeVertexNormals();
const front=Array.from(petal.index.array);
petal.setIndex([...front,...front.reverse()]);
export function pot(p,x,y,z,s=1,c=0xb55231){
  const g=group(p,x,y,z);g.scale.setScalar(s);
  rod(g,c,[0,0,0],[0,.177,0],.085,.133);cyl(g,c,0,.17,0,.142,.038);
  cyl(g,0x362921,0,.19,0,.125,.01);shadow(g,0,0,0,.38,.38);
  for(let j=0;j<32;j++){
    const a=j*2.4,r=.09*(j/32),t=.23+j*.041;
    const o=mesh(g,petal,[0x375e27,0x829a41,0x536e31,0x99ad64][j%4],r*Math.sin(a),.19,r*Math.cos(a),.124,.12+rand()*.07,.085);
    o.rotation.set(t,a,0,'YXZ');
  }
}
export function bush(p,x,y,z,w,h,d,pale=false,flowers=false){
  const g=group(p,x,y,z);
  const geo=new T.SphereGeometry(1,18,12),pos=geo.attributes.position;
  for(let i=0;i<pos.count;i++)pos.setXYZ(i,...['getX','getY','getZ'].map(fn=>{
    const k=pos[fn](i);return Math.sign(k)*Math.abs(k)**.83*(.94+rand()*.08);
  }));
  const uv=geo.attributes.uv;
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*6.71*w+.11,uv.getY(i)*2.52*h+.24);
  oval(g,pale?'arbusto':'hojas',0,0,0,w,h,d).geometry=geo;
  const colors=pale?[0x85874f,0xb3b378,0x697744,0xdbd39b]:[0x18401d,0x4d761b,0x345a20,0x29491d];
  for(let i=0;i<124*w+44;i++){
    const a=rand()*pi*2,t=rand()*1.95-.48,k=Math.cos(t);
    const edge=v=>Math.sign(v)*Math.abs(v)**.81;
    const b=group(g,w*edge(Math.sin(a)*k),h*edge(Math.sin(t)),d*edge(Math.cos(a)*k));
    b.rotation.set(1.22-t,a,rand(),'YXZ');
    for(let j=0;j<4;j++){
      const f=flowers&&i%7===0,r=f?.06:.08+rand()*.095;
      const o=mesh(b,petal,f?[0xcb1033,0xff6552,0xffc8bb][j%3]:colors[(i+j)%4],0,0,0,r*.8,r,r);
      o.rotation.set(.77+rand(),j*1.8,0,'YXZ');
    }
  }
}
export function palm(g,x,y,z){
  rod(g,0x755443,[x,y,z],[x+.12,y+3.55,z],.105,.07);
  for(let i=0;i<41;i++)cyl(g,0x584331,x+.12*i/41,y+.085*i,z,.107-i*.0008,.014);
  for(const h of [1.6,3.45]){
    const crown=group(g,x+.12,y+h,z);crown.scale.setScalar(h>2?1:.63);
    for(let i=0;i<95;i++){
      const a=i*2.4,r=.3+rand()*.86,dy=.22+rand()*.65;
      const blade=group(crown);blade.rotation.y=a;
      tube(blade,[0x617532,0x485c26,0x2c4220,0x465e34][i%4],[[0,0,0],[0,dy*.81,r*.32],[0,dy,r*.71],[0,dy-.3,r],[0,dy-.82,r*1.05]],.017,7);
    }
  }
}
export function chair(p,x,y,z,angle){
  const g=group(p,x,y,z);g.rotation.y=angle;
  shadow(g,0,0,0,.98,.94);
  box(g,white,0,.431,0,.47,.038,.44);
  for(const s of [-1,1]){
    for(const t of [-1,1]){
      const leg=box(g,white,s*.218,.215,t*.192,.048,.45,.04);
      leg.rotation.z=s*.11;leg.rotation.x=-t*.15;
    }
    tube(g,white,[[s*.228,.38,.174],[s*.238,.616,.172],[s*.243,.64,-.14],[s*.235,.72,-.22],[s*.23,.876,-.267],[s*.17,.913,-.28],[0,.925,-.295]],.023);
    rod(g,white,[s*.224,.434,-.185],[s*.237,.748,-.24],.022);
  }
  for(let j=0;j<6;j++){
    const back=group(g,0,.492+.072*j,-.195-j*.014);
    for(let k=-2;k<3;k++){
      const slat=box(back,white,k*.09,0,.008*k*k-.028,.096,.056,.02);
      slat.rotation.set(-.19,-k*.17,0);
    }
  }
}
export function table(p,x,y,z,upper){
  const g=group(p,x,y,z),rx=upper?.73:1.04,rz=upper?.73:.46;
  shadow(g,0,0,0,2.6*rx,2.6*rz);
  cyl(g,white,0,.755,0,rx,.057,rz);cyl(g,0xdadbd2,0,.73,0,rx+.008,.035,rz+.008);
  for(let j=0;j<4;j++){
    const leg=group(g);leg.rotation.y=j*pi/2+.785;
    tube(leg,white,[[0,.73,.44],[0,.29,.19],[0,.145,.285],[0,.034,.56]],.042);
  }
  cyl(g,white,0,.28,0,.26,.064);
  if(!upper){pot(g,.35,.79,.08,1.35);pot(g,.72,.79,.05);return}
  cyl(g,iron,0,1.24,0,.024,2.48);
  // Each fabric gore sags gently between the radial ribs.
  const canvas=new T.MeshStandardMaterial({map:maps.lona,color:0x78bc99,roughness:.94,side:T.DoubleSide});
  for(let i=0;i<8;i++){
    const rib=group(g);rib.rotation.y=i*pi/4;
    const surface=(r,u)=>[r*(1-.293*u)*1.412,2.507-.31*r-.166*r*r-.255*r*u*(1-u),r*u*.999];
    for(let j=0;j<8;j++){
      const u=j/8,v=(j+1)/8;
      for(let k=0;k<6;k++)quad(rib,canvas,[surface(k/6,u),surface(k/6,v),surface((k+1)/6,v),surface((k+1)/6,u)]);
      rod(rib,0xe8e1cb,surface(1,u),surface(1,v),.009);
    }
    tube(rib,0xb5b4a8,Array.from({length:7},(_,i)=>surface(i/6,0)),.012);
    rod(rib,iron,[0,1.878,0],surface(.53,0),.011);
  }
  oval(g,iron,0,2.524,0,.061,.047,.061);
  shadow(g,0,.792,0,1.93,1.92);
  for(let j=0;j<3;j++){
    const k=group(g);k.rotation.y=pi*(.24+j*.65);
    cyl(k,0x7392ac,0,.791,.533,.132,.011);cyl(k,white,0,.8,.533,.123,.01);
    box(k,0xc23331,.175,.79,.523,.065,.008,.17);box(k,0xc5c7c5,.17,.8,.523,.014,.011,.16);
    cyl(k,0xdfab55,-.17,.847,.427,.038,.119);
  }
}
export function lights(p,x1,z1,x2,z2,y,n,sag=.23){
  const a=group(p,x1,y,z1),length=Math.hypot(x2-x1,z2-z1);
  a.rotation.y=-Math.atan2(z2-z1,x2-x1);
  const wire=new T.MeshBasicMaterial({color:0xffe6a6});
  const bulbs=p.userData.bulbs??=[];
  const arc=i=>[length*i/n,-sag*4*i/n*(1-i/n),0];
  for(let i=1;i<=n;i++){
    const [x,h]=arc(i);
    rod(a,iron,arc(i-1),arc(i),.006);
    cyl(a,iron,x,h-.035,0,.017,.07);oval(a,wire,x,h-.094,0,.032,.044,.032);
    bulbs.push(x1+(x2-x1)*i/n,y+h-.094,z1+(z2-z1)*i/n);
  }
}
export function fence(p,x,z,length,angle){
  const g=group(p,x,1.17,z);g.rotation.y=angle;
  const count=Math.max(1,Math.round(length/1.35));
  for(let i=0;i<=count;i++)box(g,white,length*i/count,.49,0,.042,.98,.042);
  for(const h of [.045,.98])box(g,white,length/2,h,0,length,.04,.038);
  const map=paint(64,c=>{c.strokeStyle='#bdb9ac';c.lineWidth=2.2;c.strokeRect(0,0,64,64);c.fillStyle='#8e8e83';c.fillRect(0,0,4,4)});
  map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(Math.round(length*12),12);
  panel(g,new T.MeshBasicMaterial({map,transparent:true,side:T.DoubleSide,depthWrite:false}),length/2,.51,0,length,.92);
  return g;
}
