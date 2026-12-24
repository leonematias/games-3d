import * as T from 'three';
import {V,group,mesh,tube,cyl,rod,oval,bake,pi,white,brass} from './mesh.js';
import {dog,dogPlaces} from './dog.js';
import {living} from './living.js';

export const places={
  juice:{name:'Tomar jugo',where:[.016,2.534],target:[-.878,.864,2.169],duration:4.38},
  tv:{name:'Prender la tele',where:[-.387,5.493],target:[-1.434,1.353,5.547],duration:2.63},
  tree:{name:'Armar el arbolito',where:[2.443,-1.28],target:[2.967,1.053,-.633],duration:3.44},
  water:{name:'Regar las plantas',where:[1.924,-1.141],target:[2.229,.787,-2.008],duration:3.65},
  ...dogPlaces,
  swim:{name:'Nadar en la pileta',where:[-.194,-9.89],target:[1.65,1.073,-9.89],duration:2.4}
};
const smooth=T.MathUtils.smoothstep;
function tabletop(scene){
  const base=group(scene,...places.tree.target);
  cyl(base,0x962b21,0,-.211,0,.086,.114);
  cyl(base,brass,0,-.166,0,.091,.014);
  for(let j=0;j<5;j++){
    const r=.226-.034*j;
    rod(base,0x165836,[0,-.143+j*.091,0],[0,.129+j*.072,0],r,.004);
    for(let k=0;k<19;k++){
      const a=k*pi*2/19;
      rod(base,k%2?0x1f6343:0x174936,[0,.023+j*.09,0],[r*Math.cos(a),-.155+.09*j+.012*Math.sin(8*k),r*Math.sin(a)],.046,.011);
    }
  }
  bake(base);
  const ornaments=group(scene,...places.tree.target),lit=new T.MeshBasicMaterial({color:0xffdc69});
  for(let i=0;i<43;i++){
    const a=i*.78,r=.222-.00395*i;
    oval(ornaments,[0xba2133,lit,brass,lit][i%4],r*Math.cos(a),-.106+i*.011,r*Math.sin(a),.023,.023,.023);
  }
  const star=new T.Shape();
  for(let i=0;i<10;i++){
    const a=.2*pi*i,r=i%2?.034:.078;
    star[i?'lineTo':'moveTo'](Math.sin(a)*r,Math.cos(a)*r);
  }
  star.closePath();
  mesh(ornaments,new T.ExtrudeGeometry(star,{depth:.018,bevelEnabled:false}),lit,0,.439,0).rotation.y=-2.51;
  bake(ornaments);
  const glow=new T.PointLight(0xffb84a,0,1.27);glow.position.copy(base.position);glow.position.y+=.27;scene.add(glow);
  return f=>{ornaments.visible=f>.001;ornaments.scale.setScalar(f);glow.intensity=.31*f};
}
function garden(scene){
  const blooms=group(scene,2.379,.727,-2.008);
  for(let i=0;i<18;i++){
    const x=(i%6-2.5)*.237+.053*Math.cos(i),y=.095+.073*Math.sin(7*i),z=.103*Math.sin(3*i);
    rod(blooms,0x527121,[x,0,z],[x,y,z],.008);
    for(let k=0;k<5;k++)oval(blooms,i%3?0xe3355e:0xffd25b,x+.036*Math.cos(k*1.257),y+.036*Math.sin(k*1.257),z,.032,.031,.024);
    oval(blooms,brass,x,y,z+.021,.022,.022,.014);
  }
  bake(blooms);
  const drops=Array.from({length:51},()=>oval(scene,0x7ad0ee,0,0,0,.009,.014,.009));
  const hose=group(scene);
  tube(hose,0x1f5a35,[[1.58,1.017,-1.718],[1.564,.338,-1.602],[1.73,.045,-1.629],[2.106,.072,-1.577],[2.219,.967,-1.435]],.021);

  rod(hose,brass,[2.219,.96,-1.435],[2.264,1.032,-1.571],.034);
  bake(hose);
  return (t,f)=>{
    blooms.scale.setScalar(Math.max(.0001,f));blooms.visible=f>0;
    hose.visible=t>.44&&t<3.21;
    drops.forEach((o,i)=>{
      o.visible=hose.visible;
      if(o.visible){
        const u=(t*1.81+i*.173)%1;
        o.position.set(2.264+u*(.113-.563*Math.sin(2.56*t)+.075*Math.sin(i)),1.039+.705*u-1.012*u*u,-1.571+u*(-.437+.08*Math.sin(i*7)));
      }
    });
  };
}
export function explore(scene,kid,inside){
  const pet=dog(scene,kid),tv=living(scene),tree=tabletop(scene),water=garden(scene);
  const glass=group(scene);
  cyl(glass,0xffa31e,0,.056,0,.049,.119);
  for(const y of [.001,.121])cyl(glass,white,0,y,0,.051,.01);
  bake(glass);
  const rings=Array.from({length:4},()=>{
    const material=new T.MeshBasicMaterial({color:0xbcfaff,transparent:true,depthWrite:false,side:T.DoubleSide});
    const ripple=mesh(scene,new T.RingGeometry(.966,1,46),material);
    ripple.rotation.x=-pi/2;return ripple;
  });
  const done=new Set();
  let on=false,decorated=false;
  function reset(){done.clear();on=decorated=false}
  function label(key){
    if(key==='tv'&&on)return 'Apagar la tele';
    if(key==='tree'&&decorated)return 'Guardar adornos';
    return places[key].name;
  }
  function begin(key){
    if(key==='tv')on=!on;
    if(key==='tree')decorated=!decorated;
  }
  function update(key,t,clock,swim){
    const petHand=pet.update(key,t,clock);
    tv(clock,key==='tv'&&t<.63?!on:on);
    const build=smooth(t,.55,2.56);
    tree(key==='tree'?(decorated?build:1-build):Number(decorated));
    water(key==='water'?t:0,done.has('water')?1:key==='water'?smooth(t,1,3):0);
    const open=key==='juice'?smooth(t,.07,1)*(1-smooth(t,3.33,4.24)):0;
    inside.open(open);
    const sip=key==='juice'?smooth(t,1.15,2.14)*(1-smooth(t,2.76,3.43)):0;
    const hand=V(-.216,.845,.368).lerp(V(-.064,1.092,.211),sip);
    glass.visible=key==='juice'&&t>.86&&t<3.53;
    if(glass.visible){
      glass.position.copy(kid.root.localToWorld(hand.clone()));
      glass.rotation.set(-sip*1.058,kid.root.rotation.y,0,'YXZ');
    }
    rings.forEach((o,i)=>{
      const u=(clock*.807+.25*i)%1;
      o.visible=swim>.4;
      o.position.copy(kid.root.position);o.position.y=1.082;
      o.scale.setScalar(.15+u*.508);o.material.opacity=.54*(1-u);
    });
    if(key==='juice')return hand.toArray();
    if(key==='water')return [-.19,.967,.367];
    if(key==='tree'||key==='tv')return [-.17,1.02+.122*Math.cos(t*6),.4];
    return petHand;
  }
  return {dog:pet.root,dogShot:pet.shot,update,done,reset,label,begin};
}
