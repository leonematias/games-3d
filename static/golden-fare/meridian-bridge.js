import * as T from 'three';
import {downtownTexture} from './downtown-batches.js';
import {BRIDGE_X as x,EDGE,ROAD,DOWNTOWN_Z} from './streets.js';

// Form boards and tie impressions share metre coordinates across parapets,
// abutments and quay edges, including the short returns around the bearing.
export function marineConcrete(){
  const m=new T.MeshLambertMaterial({map:downtownTexture('marine-concrete.webp')});
  m.onBeforeCompile=s=>{
    s.vertexShader=s.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
      vec3 p=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
      vec3 n=abs(normalize(mat3(instanceMatrix)*normal));
      vMapUv=n.y>.55?p.xz/vec2(3.8,1.9):vec2(n.x>n.z?p.z:p.x,p.y)/vec2(3.8,1.9);`);
  };
  m.customProgramCacheKey=()=>'board-formed-concrete';
  return m;
}
export function meridianBridge(scene,b,solids,concrete){
  const south=-EDGE-ROAD,north=DOWNTOWN_Z+EDGE+ROAD,center=(south+north)/2,length=south-north;
  const steel='#50716e',edge='#889995',stone='#efebe1',asphalt='#525350';
  b.part(x,-.45,center,21.6,.9,length+2,asphalt);
  const roadMap=downtownTexture('/games-3d/meshes/files/Textures/Generated/city-asphalt.png');
  roadMap.repeat.set(5.9,35.7);
  const pavement=new T.Mesh(new T.PlaneGeometry(19.25,length+1),new T.MeshLambertMaterial({map:roadMap,color:'#c5c4bc'}));
  pavement.rotation.x=-Math.PI/2;pavement.position.set(x,.003,center);pavement.receiveShadow=true;scene.add(pavement);
  for(let z=north+7;z<south;z+=27){
    b.part(x,.010,z,19,.011,.15,'#444943');b.part(x,.014,z+.11,19,.009,.032,'#82847c');
  }
  const rise=u=>1.8+19.8*4*u*(1-u);
  const cover='#70877d',flange='#486764',web='#3e5b59',seam='#89968b',shoe='#52615b';
  // Both sides of each cast bearing have a cheek plate and an exposed pin.
  const pin=new T.CylinderGeometry(.5,.5,1,16);pin.rotateZ(Math.PI/2);
  const hex=new T.CylinderGeometry(.5,.5,1,6);hex.rotateZ(Math.PI/2);
  const cheek=new T.Shape();cheek.moveTo(-.75,-.51);cheek.lineTo(.75,-.51);
  cheek.lineTo(.41,.22);cheek.quadraticCurveTo(0,.61,-.41,.22);cheek.closePath();
  const casting=new T.ExtrudeGeometry(cheek,{depth:.13,bevelEnabled:false,curveSegments:8});
  casting.translate(0,0,-.065);casting.rotateY(Math.PI/2);
  // Upper lateral bracing is confined to the high part of the arch, leaving
  // both approach portals clear for coaches. Connections follow the ribs.
  for(let i=4;i<20;i+=2){
    const j=i+2,side=(i%4===0?1:-1);
    b.beam(x+side*10.75,rise(i/24)-.05,north+length*i/24,
      x-side*10.75,rise(j/24)-.05,north+length*j/24,.19,.23,flange);
  }
  for(const end of [-1,1]){
    const z=end>0?south:north;
    b.part(x,-1.62,z+end*.54,22.35,2.61,2.25,'#c7c7bf',0,{m:concrete});
    b.part(x,-.41,z+end*.54,22.55,.24,2.47,'#f1edde',0,{m:concrete});
  }
  for(const side of [-1,1]){
    const bank=x+side*10.0,rib=x+side*10.75;
    b.part(bank,.12,center,1.45,.24,length+2,'#e5dfd0',0,{m:concrete});
    solids.push({x:bank+side*.37,z:center,w:.32,d:length});
    b.part(bank+side*.37,.70,center,.26,1.19,length,stone,0,{m:concrete});
    b.part(bank+side*.37,1.36,center,.32,.14,length,steel);
    // Perforated scuppers meet the deck surface. Shallow expansion joints
    // break the long parapet into cast lengths beneath its continuous cap.
    for(let z=north+6;z<south-1;z+=6.10){
      const inside=bank+side*.236;
      b.part(inside,.785,z,.022,1.055,.033,'#746f64');
      if(Math.floor((z-north)/6.10)%2===0){
        b.part(inside,.375,z+.34,.028,.18,.50,'#514e45');
        for(const along of [-.13,0,.13])b.part(inside-side*.024,.375,z+.34+along,.032,.18,.024,'#8e8b7f');
      }
    }
    if(side===1)for(const t of [-1,1])b.part(x+t*.14,.012,center,.12,.02,length,'#bd9e4c');
    for(let z=north+2;z<south;z+=8)b.part(x+side*4.8,.013,z,.13,.02,3.1,'#ddd5bb');
    // Pinned through-arch ribs and vertical hangers carry the deck to its piers.
    let last;
    for(let i=0;i<=24;i++){
      const u=i/24,z=north+length*u,h=rise(u);
      if(last){
        b.beam(rib,last.h,last.z,rib,h,z,.56,.81,web);
        for(const flangeSide of [-1,1]){
          const face=rib+flangeSide*.36;
          b.beam(face,last.h,last.z,face,h,z,.18,1.04,flangeSide===-side?cover:flange);
        }
      }
      if(i>0&&i<24&&i%4===0){
        const inside=rib-side*.466;
        b.part(inside,h,z,.084,.86,.70,'#789082');
        for(const y of [-.23,.23])for(const along of [-.20,.20])
          b.part(inside-side*.060,h+y,z+along,.065,.133,.133,'#899385',0,{g:hex});
        const face=rib+side*.467;
        b.part(face,h,z,.082,.87,.73,'#73877a');
        for(const y of [-.24,.24])for(const along of [-.21,.21])
          b.part(face+side*.053,h+y,z+along,.041,.105,.105,'#acaa91',0,{g:hex});
      }
      if(i%2===0){
        b.beam(rib,.14,z,rib,h-.24,z,.115,.13,edge);
        if(i>0&&i<24){
          b.part(rib,h-.32,z,.97,.61,.53,flange);
          b.part(rib,.18,z,.54,.48,.49,shoe);
          b.part(rib,.43,z,.28,.09,.31,seam);
        }
        if(side===1&&i>=4&&i<=20&&i%4===0)b.beam(x-10.75,h,z,x+10.75,h,z,.38,.37,steel);
      }
      last={h,z};
    }
    b.part(rib,-.45,center,.24,.92,length-1,web);
    for(const height of [-.91,-.03])b.part(rib,height,center,.61,.105,length-1,flange);
    for(let i=0;i<=24;i+=2){
      const z=north+length*i/24;
      b.part(rib-side*.17,-.46,z,.12,.82,.16,cover);
      if(i%4===2){
        b.part(bank+side*.218,.88,z,.075,.13,.35,'#495552');
        b.part(bank+side*.174,.91,z,.015,.043,.22,'#d3b87c');
      }
    }
    for(const z of [south,north]){
      const inward=z===south?-1:1;
      const foot=1.8;
      b.part(rib,.11,z,1.49,.23,2.03,shoe);
      b.part(rib,.34,z,1.17,.27,1.48,flange);
      const pivotZ=z+inward*.35,pivotY=1.47;
      b.part(rib,.81,pivotZ,1.63,.30,1.83,'#718078');
      for(const cheekSide of [-1,1]){
        const cx=rib+cheekSide*.588;
        b.part(cx,pivotY,pivotZ,1,1,1,'#6f8278',0,{g:casting});
        b.part(cx+cheekSide*.106,pivotY,pivotZ,.124,.477,.477,'#aaa88c',0,{g:pin});
        b.part(cx+cheekSide*.188,pivotY,pivotZ,.093,.262,.262,'#4d5852',0,{g:hex});
        for(const along of [-.56,.56])b.part(cx,.989,pivotZ+along,.169,.095,.169,'#a09c85',0,{g:hex});
      }
      b.beam(rib,pivotY,pivotZ,rib,foot+.10,z,.73,.76,web);
    }
    for(const z of [south+1,north-1]){
      b.part(bank,.45,z,2.15,1.5,3.1,stone,0,{m:concrete});b.part(bank,2.02,z,1.62,2.5,2.15,stone,0,{m:concrete});
      b.part(bank,3.43,z,1.85,.33,2.38,edge);b.part(bank,3.91,z,.71,.69,.94,'#e2d7a9');
    }
    for(let z=north+10;z<south-4;z+=24){
      b.part(bank,3.12,z,.17,6.1,.17,steel);b.beam(bank,6.05,z,bank-side*1.62,6.55,z,.12,.11,steel);
      b.part(bank-side*1.62,6.49,z,.76,.15,.38,'#e2d4ad');
    }
  }
  for(let z=north+8;z<south;z+=8){b.part(x,-.69,z,21.25,.67,.57,steel);}
  const gantry=south+1.15;
  for(const side of [-1,1])b.part(x+side*9.82,3.73,gantry,.30,7.5,.31,steel);
  b.part(x,7.32,gantry,19.95,.35,.39,steel);
  b.part(x,6.75,gantry,7.35,1.28,.22,steel);
  b.part(x,6.75,gantry+.122,7.2,1.17,1,'white',0,{m:b.label('MERIDIAN BRIDGE','DOWNTOWN   ↑','#264b48','#f3e9ca'),g:b.flat});
  b.part(x,6.75,gantry-.122,7.2,1.17,1,'white',Math.PI,{m:b.label('PALOMA WATERFRONT','HARBOR DISTRICT   ↑','#264b48','#f3e9ca'),g:b.flat});
  const gate={x,z:south-.95,w:19.3,d:.48,kind:'barrier'},arms=[];
  const gateTex=new T.CanvasTexture((()=>{
    const c=document.createElement('canvas');c.width=256;c.height=32;const g=c.getContext('2d');
    g.fillStyle='#f2eadb';g.fillRect(0,0,256,32);g.fillStyle='#a64332';
    for(let i=-32;i<256;i+=48){g.beginPath();g.moveTo(i,0);g.lineTo(i+21,0);g.lineTo(i+40,32);g.lineTo(i+19,32);g.fill();}return c;
  })());gateTex.colorSpace=T.SRGBColorSpace;gateTex.wrapS=T.RepeatWrapping;gateTex.repeat.x=2;
  const material=new T.MeshLambertMaterial({map:gateTex});
  for(const side of [-1,1]){
    const pivot=new T.Group();pivot.position.set(x+side*9.55,1.03,gate.z);
    const arm=new T.Mesh(new T.BoxGeometry(9.5,.28,.16),material);arm.position.x=-side*4.75;arm.castShadow=true;pivot.add(arm);scene.add(pivot);
    b.part(x+side*9.55,.66,gate.z,.55,1.31,.67,'#897d64');arms.push({pivot,side});
  }
  const notice=new T.Mesh(new T.PlaneGeometry(9.2,1.75),b.label('STOP · BRIDGE CLOSED','COMPLETE THREE HARBOR FARES','#9d2920','#fff1c5','sans-serif'));
  notice.position.set(x,6.74,gantry+.15);scene.add(notice);
  let open;
  return function setOpen(value){
    if(open===value)return;open=value;
    if(open){const i=solids.indexOf(gate);if(i>=0)solids.splice(i,1);}else solids.push(gate);
    for(const {pivot,side} of arms)pivot.rotation.z=value?-side*1.49:0;
    notice.visible=!value;
  };
}
