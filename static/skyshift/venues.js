import * as T from 'three';
import {paint,box,mesh,label,batch,docks} from './world.js';
import {BAR,SHOP,specials} from './dispatch.js';
import {buildCab} from './night-fleet.js';

const pi=Math.PI,coal='#121929',brass='#b47242',steel='#38475c';
const glow=color=>new T.MeshBasicMaterial({color});
const ice=glow('#e3f4ff'),gold=glow('#ffbd61');
const cylinder=new T.CylinderGeometry(.5,.5,1,20),sphere=new T.SphereGeometry(1,12,8);
const loop=new T.TorusGeometry(1,.036,6,44);
const tiles=paint(512,512,(c,w,h)=>{
  c.fillStyle='#283147';c.fillRect(0,0,w,h);
  for(let j=0;j<4;j++)for(let i=0;i<4;i++){
    c.fillStyle=(i+j)%2?'#56627a':'#505e75';c.fillRect(i*128+1,j*128+1,126,126);
    c.fillStyle='#828698';c.fillRect(i*128+4,j*128+4,120,1);
  }
});
tiles.wrapS=tiles.wrapT=T.RepeatWrapping;tiles.repeat.set(4.5,3.5);
const floor=new T.MeshStandardMaterial({map:tiles,metalness:.38,roughness:.3});
const skyline=paint(1024,512,(c,w,h)=>{
  const sky=c.createLinearGradient(0,0,0,h);
  sky.addColorStop(0,'#1a2249');sky.addColorStop(.62,'#de847e');sky.addColorStop(1,'#445576');
  c.fillStyle=sky;c.fillRect(0,0,w,h);
  for(let j=0;j<2;j++)for(let n=0;n<28;n++){
    const x=n*39-j*14,y=45+(n*137)%201+j*133;
    c.fillStyle=j?'#111833':'#40446a';c.fillRect(x,y,36,h);c.fillRect(x+9,y-13,15,13);
    for(let i=0;i<4;i++)for(let t=0;t<34;t++){
      c.fillStyle=(i*t+n+t)%4?'#414e78':n%2?'#ffc586':'#7ad6ff';c.fillRect(x+3+i*8,y+t*11+5,5,4);
    }
  }
});
const windowMat=new T.MeshBasicMaterial({map:skyline});

export function venue(room,parent,i){
  const p=docks[i],light=glow(p.color);
  const g=new T.Group();parent.add(g);
  const walls=room.userData.obstacles=[];
  function solid(x,z,w,d){walls.push({x,z,w:w/2+.32,d:d/2+.32});}
  const b=(...args)=>box(g,...args);
  function round(m,x,y,z,w,h){
    const part=mesh(g,cylinder,m,x,y,z);part.scale.set(w,h,w);return part;
  }
  function hoop(m,x,y,z,r,horizontal=false){
    const part=mesh(g,loop,m,x,y,z);part.scale.setScalar(r);if(horizontal)part.rotation.x=pi/2;return part;
  }
  function ball(m,x,y,z,r){const o=mesh(g,sphere,m,x,y,z);o.scale.setScalar(r);return o;}
  function sign(t,x,y,z,w,h,ink=p.color){
    return label(g,t,coal,ink,x,y,z,w,h,pi);
  }
  function plant(x,z,h){
    round('#8f5446',x,.45,z,1.28,.9);
    round('#67382a',x,h/2,z,.23,h);
    for(let k=0;k<14;k++){
      const a=k*2.4;
      const leaf=ball(k%2?'#358b56':'#176353',x+.78*Math.cos(a),h-.2+(k%5)*.35,z+.78*Math.sin(a),1);
      leaf.scale.set(.64,.35,1.2);leaf.rotation.y=a;leaf.rotation.z=a*.3;
      ball('#ff933d',x+1.14*Math.cos(a),h-.15,z+1.14*Math.sin(a),.14);
    }
    solid(x,z,1.5,1.5);
  }
  // Material batching is local to the stationary set. Cars and the floor
  // keep their own shaders and the deck alone receives dynamic shadows.
  b(floor,0,-.18,1,36,.36,26).receiveShadow=true;
  b(coal,0,.01,-6,5.5,.02,9.1);
  for(const side of [-1,1]){
    b(light,side*2.6,.036,-6,.093,.03,9.1);
    for(let k=0;k<7;k++)b(gold,side*2.24,.04,-2-k*1.28,.35,.03,.31);
    b(light,side*1.62,.023,2.72,.057,.03,7.8);
    b(steel,side*15,5.4,12,7,11,1);
    for(let k=0;k<9;k++)b(light,side*(6+k*1.25),1.8,11.5,.052,3.3,.1);
    for(let k=0;k<4;k++){
      b(steel,side*(4.2+k*3.55),9.21,5,.32,.36,14.8);
      b(k%2?light:ice,side*(4.2+k*3.55),9,5,.13,.08,14);
    }
  }
  const pane=mesh(g,new T.PlaneGeometry(32,10.2),windowMat,0,6.2,12.7);pane.rotation.y=pi;
  for(let k=-6;k<=6;k++)b(steel,k*2.6,6,12.55,.12,12,.24);
  sign(p.name.toUpperCase(),0,5.63,11.29,13,1.87);
  sign(p.room.toUpperCase(),0,4.12,11.27,7,.85,'#ffeabd');
  b(light,0,3.61,11.2,13,.055,.14);
  if(i===BAR){
    // Bottle wall, lacquered horseshoe counter, velvet booths and jukebox.
    const rose=glow('#ff4c81');
    b('#33172a',0,1.71,10.67,13,3.52,.94);
    for(let shelf=0;shelf<3;shelf++){
      const y=1.03+shelf*.79;
      b(brass,0,y,10,12,.1,.77);b(gold,0,y,9.61,12,.04,.035);
      for(let k=-17;k<=17;k++){
        const color=[light,'#ae481f','#29957f','#be7436','#a3183f','#2e6bb2'][Math.abs(k*13+shelf*3)%6];
        round(color,k*.32,y+.245,10,.184,.39);round(color,k*.32,y+.48,10,.071,.204);
        round(k%2?brass:'#e2bf97',k*.32,y+.24,10,.191,.132);
      }
    }
    b('#471d34',0,.56,6.64,11.8,1.14,1.1);b(brass,0,1.14,6.64,12,.12,1.24);
    solid(0,6.64,12,1.25);
    for(const y of [.14,1.03])b(rose,0,y,6.07,11.85,.062,.06);
    for(let k=-12;k<=12;k++)b(brass,k*.46,.59,6.073,.037,.75,.045);
    for(const side of [-1,1]){
      for(let k=0;k<4;k++){
        const x=side*(1.94+k*1.09);
        round(steel,x,.362,5.22,.154,.72);round('#9d274c',x,.77,5.22,.71,.22);
        round(brass,x,.091,5.22,.667,.11);solid(x,5.22,.65,.65);
        round(brass,x,6.86,6.95,.042,5);ball(gold,x,4.39,6.95,.204);
      }
      for(let j=0;j<3;j++){
        const z=-4+j*5;
        b('#790e3f',side*12,.7,z,2.1,1.35,3.6);b('#bb3861',side*11.1,.38,z,1.3,.74,3.62);
        round(brass,side*9.26,.4,z,.24,.72);round(coal,side*9.26,.86,z,1.91,.15);
        round(gold,side*9.26,1.1,z,.18,.36);solid(side*10.65,z,5,3.8);
      }
      hoop(rose,side*8,5.28,10.96,1.79);hoop(gold,side*8,5.28,10.9,1.45);
    }
    for(let j=0;j<4;j++)hoop(j%2?gold:rose,0,7.3+j*.27,4,3.7+j*.64,true);
    room.add(new T.PointLight('#ff376b',90,16).translateX(p.x).translateY(p.y+3).translateZ(p.z+4*p.sign));
  }else if(i===SHOP){
    for(const [j,spec] of specials.entries()){
      const x=j?-6.8:6.8,accent=glow(spec.color);
      round(coal,x,.14,4,6.35,.28);hoop(accent,x,.29,4,3,true);
      hoop(accent,x,6.9,4,3,true);
      const {car}=buildCab(spec);car.position.set(x,.98,4);car.rotation.y=(j?-1:1)*1.03;g.add(car);
      sign(spec.model.toUpperCase()+'   /   $'+spec.price,x,3.32,6.25,5.2,.77,spec.color);
      solid(x,4,6.1,6.1);
      for(let k=0;k<3;k++){
        b(steel,x,1.36+k*.64,9,5.4,.16,1.2);
        for(let n=-3;n<=3;n++)round(k===0?brass:steel,x+.64*n,1.69+k*.64,9,.45,.5);
      }
    }
    b(steel,0,.5,9,4,1,.8);b(light,0,1,9,4,.08,.85);solid(0,9,4,.85);
  }else{
    for(const side of [-1,1]){
      const x=side*7.8;
      solid(x,7.6,5.9,4.4);
      b(steel,x,.53,7.6,5.8,1,4.3);b(light,x,1.06,7.6,5.84,.08,4.3);
      if(i===2){
        for(const r of [2.8,2.42])hoop(light,x,4.27,6.1,r);
        for(let k=0;k<8;k++)b(brass,x,4.27,6.1,5.36,.28,.39).rotation.z=k*pi/8;
        round(steel,x,4.27,6.1,1,.94).rotation.x=pi/2;
      }else if(i===3){
        for(let k=0;k<5;k++)b(k%2?steel:brass,x,1.8+k*.76,7.1,4-k*.41,.72,2.2);
        b(gold,x,7,5.9,6,.5,.57);b(steel,x,6,5.9,.12,2,.12);
      }else if(i===4){
        b('#842431',x,4.7,7.4,7,.51,5);
        for(let k=-3;k<=3;k++){ball(k%2?light:gold,x+k*.94,3.81,5.4,.38);round(brass,x+k*.94,1.33,5.83,.71,.42);}
      }else if(i===5||i===6){
        for(let k=0;k<3;k++)plant(x+side*(k-1)*2,7,3.5+k);
        if(i===5){
          for(let z=-3;z<12;z+=4)hoop(gold,0,.15,z,10.53);
          for(let n=0;n<3;n++)plant(side*5.6,-9+n*4,3+n*.5);
        }else for(let n=0;n<4;n++)hoop(light,x,5+n*.55,7.7,3.68,true);
      }else if(i===7){
        for(let n=0;n<8;n++)b(n%3?light:gold,x-2.1+n*.61,2.6,6.5,.43,1.18+Math.sin(n)*1.04,.5);
        sign('ON AIR',x,5,6.4,4,1.2);
      }else if(i===8){
        for(let k=0;k<2;k++)b(light,x,3.64,6.64,k?3:.89,k?.89:3,.32);
        b('#c4d4e3',x,1.32,6,4.35,.53,1);
      }else if(i===9){
        for(let k=-1;k<=1;k++){
          b('#451c56',x+k*1.58,2.45,6.25,1.46,2.67,1.1);
          b(k?light:gold,x+k*1.58,2.83,5.63,1.13,1.1,.09);
          b(steel,x+k*1.58,2,5.51,1.43,.15,.7);
        }
      }else if(i===10){
        sign(side===1?'HOME   3':'AWAY   2',x,5.2,6.8,5,1.36);
        for(let row=0;row<4;row++)for(let k=-2;k<=2;k++)b(row%2?steel:'#518844',x+k,1.5+row*.65,6+row,.88,.92,.92);
      }else{
        sign('FERRY    0'+(side+3),x,4.13,6.52,5,1.26);
        for(let k=0;k<8;k++)b(k%2?gold:light,x,3.2-k*.22,6.65,2.8+k%3*.52,.083,.18);
      }
    }
  }
  batch(g);
}
