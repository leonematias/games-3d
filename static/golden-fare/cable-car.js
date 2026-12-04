import * as T from 'three';
import {carShadow,contactPlane} from './contact-shadows.js';

// A double-ended grip car with open boarding bays and an enclosed saloon.
export function cableModel({stamp,box,tube,orb,beam}){
  const pi=Math.PI,iron='#283035',wine='#902e2c',gold='#edbc65',cream='#f8dfb1',wood='#965633';
  const flat=new T.PlaneGeometry(),steel=new T.MeshPhongMaterial({shininess:54});
  function graphic(w,h,draw){
    const c=document.createElement('canvas');c.width=w;c.height=h;
    draw(c.getContext('2d'));
    const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;
    return new T.MeshPhongMaterial({map,shininess:45});
  }
  function sign(title,bg,w=1024,h=128){
    return graphic(w,h,c=>{
      c.fillStyle=bg;c.fillRect(0,0,w,h);c.strokeStyle=gold;c.lineWidth=4;c.strokeRect(8,8,w-16,h-16);
      c.textBaseline='middle';c.textAlign='center';c.font='bold '+h*.65+'px Georgia';
      c.fillStyle='#ffebb9';c.fillText(title,w/2,h*.52,w*.92);
    });
  }
  const line=sign('✦   SAN PALOMA RAILWAY   ✦',wine),destination=sign('PALOMA  HEIGHTS','#1c332f',640),
    number=sign('18',wine,192,144);
  const glass=graphic(256,384,c=>{
    const grad=c.createLinearGradient(0,0,52,374);
    for(const [v,color] of [[0,'#283940'],[.35,'#71909f'],[.62,'#a4b2ae'],[.7,'#485962'],[1,'#19292f']])grad.addColorStop(v,color);
    c.fillStyle=grad;c.fillRect(0,0,256,384);c.fillStyle='#d5e8eb20';
    c.transform(1,0,-.37,1,0,0);c.fillRect(98,0,47,384);c.fillRect(153,0,9,384);
  });
  function face(m,x,y,z,w,h,a){stamp(flat,m,x,y,z,w,h,1,'white',a);}
  function roof(width,len,y,rise,thick,color){
    const shape=new T.Shape(),w=width/2;
    shape.moveTo(-w,0);shape.quadraticCurveTo(0,2*rise,w,0);
    shape.lineTo(w,thick);shape.quadraticCurveTo(0,2*rise+thick,-w,thick);shape.closePath();
    const g=new T.ExtrudeGeometry(shape,{depth:len,bevelEnabled:true,bevelSize:.024,bevelThickness:.045,bevelSegments:2});
    stamp(g,steel,0,y,-len/2,1,1,1,color);
  }
  stamp(contactPlane,carShadow,0,.005,0,3.27,1,10.9,'white');
  roof(2.74,8.82,2.77,.25,.10,cream);
  roof(2.79,8.86,2.875,.25,.046,'#324640');
  box(0,3.16,0,1.25,.32,6.16,wood);
  roof(1.45,6.42,3.34,.11,.07,'#314842');
  box(0,.55,0,2.32,.19,8.34,wood);
  box(0,.38,0,1.24,.19,7.97,iron);
  box(0,1.7,0,2.29,2.14,4.22,wine);
  for(const s of [-1,1]){
    const a=s*pi/2,end=s===1?0:pi;
    // Steel bogies, axle boxes, leaf springs and the continuous running board.
    for(const t of [-1,1]){
      for(const j of [-.57,.57]){
        const z=t*2.52+j;
        tube(s*.708,.31,z,.64,.133,.64,'#363d40',0,0,pi/2);
        tube(s*.79,.31,z,.39,.07,.39,'#7b786c',0,0,pi/2);
        tube(s*.855,.31,z,.14,.13,.14,iron,0,0,pi/2);
      }
      box(.85*s,.37,2.52*t,.098,.145,1.63,iron);
      for(let j=0;j<4;j++)box(.92*s,.35+j*.026,2.52*t,.076,.019,.83-j*.11,'#626056');
      // Slatted outward-facing seats, open doorways and grab poles.
      for(let j=0;j<5;j++){
        box((.48+j*.096)*s,1.09,t*2.98,.084,.048,1.51,wood);
        box(.42*s,1.16+j*.095,t*2.98,.044,.08,1.51,wood);
      }
      for(const z of [2.19,3.07,4.06]){
        tube(1.12*s,1.72,z*t,.065,2.14,.065,gold);
        tube(1.12*s,.69,z*t,.092,.13,.092,iron);
        beam([1.12*s,2.52,z*t],[1.12*s,2.76,(z-.2)*t],.032,.03,gold);
        box(s*1.23,.41,z*t,.34,.075,.062,iron);
      }
      box(.67*s,.87,3*t,.41,.42,1.45,wine);
    }
    for(const y of [.72,1.36,2.65])box(1.16*s,y,0,.08,.058,4.31,gold);
    box(1.26*s,.36,0,.31,.073,8.25,wood);
    box(1.407*s,.35,0,.03,.067,8.25,iron);
    for(let i=-2;i<=2;i++){
      const z=i*.828;
      box(1.159*s,2.02,z,.071,1.2,.807,cream);
      box(1.195*s,2.02,z,.028,1.075,.727,wood);
      face(glass,1.217*s,2.02,z,.661,1.02,a);
      box(1.23*s,2.36,z,.048,.041,.717,cream);
      box(1.22*s,1.46,z,.12,.051,.808,cream);
    }
    for(let i=-5;i<=5;i++)face(glass,.636*s,3.21,i*.538,.467,.156,a);
    face(line,1.159*s,1.046,0,4.012,.524,a);
    // Each end has a varnished windshield, bell, headlamp and spring bumper.
    box(0,1.03,4.095*s,2.3,.8,.122,wine);
    box(0,.49,4.24*s,2.38,.17,.28,iron);
    box(0,.32,4.38*s,.29,.12,.21,'#55534b');
    for(const y of [.71,1.42])box(0,y,4.11*s,2.34,.048,.16,gold);
    for(const t of [-1,1]){
      box(t*.86,2.08,s*4.088,.56,1.26,.088,cream);
      face(glass,t*.86,2.08,s*4.14,.46,1.16,end);
      face(number,t*.81,1.09,4.17*s,.44,.35,end);
      face(glass,t*.62,2,2.127*s,.78,1.15,end);
    }
    box(0,2.70,s*4.22,1.82,.375,.16,wood);
    face(destination,0,2.70,4.312*s,1.76,.325,end);
    tube(0,1.05,4.22*s,.424,.211,.424,iron,0,pi/2);
    tube(0,1.05,4.33*s,.348,.051,.348,gold,0,pi/2);
    orb(0,1.05,4.36*s,.294,.294,.09,'#ffefb5');
    tube(0,3.20,s*3.7,.097,.26,.097,iron);
    orb(0,3.37,s*3.7,.285,.24,.285,gold);
    tube(0,3.31,s*3.7,.35,.044,.35,gold);
  }
  // Uniformed grip operator in the front bay.
  for(const s of [-1,1]){
    box(.098*s,1.04,-3.52,.143,.8,.17,iron);
    beam([.19*s,1.85,-3.52],[.26*s,1.58,-3.63],.095,.106,'#284656');
    beam([.26*s,1.58,-3.63],[.18*s,1.57,-3.87],.081,.09,'#284656');
    orb(.18*s,1.56,-3.88,.092,.108,.106,'#b47d59');
    tube(.18*s,1.12,-3.91,.046,.95,.046,iron);
  }
  orb(0,1.65,-3.52,.46,.6,.31,'#274459');
  orb(0,2.04,-3.55,.224,.295,.221,'#bc8863');
  tube(0,2.16,-3.55,.275,.103,.276,iron);
  box(0,2.13,-3.68,.19,.019,.128,iron);
  tube(0,2.14,-3.55,.277,.018,.277,gold);
}
