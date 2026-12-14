import * as T from 'three';
import {paint,assembly,finish,supportSleeve,stencil} from './finish.js';
import {fireStream} from './fire-stream.js';

export function createFlamethrower(environment){
  const mats=finish(environment),body=assembly(mats,.31);
  const {box,drum,stripe}=body,{seal,coal,iron,rust,gold,plate,lip,glove}=paint;
  box(coal,0,.014,.03,.276,.237,.71,.038);
  box(iron,0,.124,-.04,.273,.087,.72,.022);
  box(rust,0,.167,-.042,.222,.044,.55,.016);
  box(seal,0,.191,-.036,.17,.018,.46,.006);
  for(let i=0;i<10;i++)box(plate,0,.207,-.232+i*.043,.152,.018,.021,.004,[.3,0,0]);
  drum(iron,0,.062,-.671,.115,.72,'z',24);
  for(let i=0;i<11;i++){
    const a=i*2*Math.PI/11;
    box(i%3===0?rust:coal,.122*Math.sin(a),.062+.122*Math.cos(a),-.705,.056,.022,.634,.008,[0,0,-a]);
  }
  for(const [z,c] of [[-.405,plate],[-.451,seal],[-.817,plate],[-.975,seal],[-1.04,rust],[-1.081,iron]])
    drum(c,0,.062,z,.148,.041,'z',24);
  for(const side of [-1,1]){
    const x=side*.183;
    drum(seal,x,.017,.01,.086,.596,'z',24);
    drum(rust,x,.017,.01,.09,.48,'z',24);
    for(const z of [-.27,-.154,.13,.26]){
      drum(plate,x,.017,z,.095,.034,'z',24);
      drum(iron,x,.017,z,.096,.014,'z',24);
    }
    for(let i=0;i<5;i++)box(coal,x,.108,-.089+.038*i,.084,.012,.015,.004);
    for(const [r,z,c] of [[.08,.307,iron],[.065,.318,coal],[.052,.33,gold],[.039,.347,seal]])
      drum(c,x,.017,z,r,.023,'z',12);
    for(const y of [0,.029]){
      const curve=new T.CatmullRomCurve3([[x,.063+y,.299],[1.22*x,.104+y,.36],[1.53*x,.156+y,.25],
        [1.38*x,.14+y,-.13],[.81*x,.106+y,-.355],[.49*x,.138+y,-.51]].map(p=>new T.Vector3(...p)));
      body.add(new T.TubeGeometry(curve,32,.013,9),y?coal:gold,0,0,0);
    }
    box(iron,.131*side,.135,.229,.05,.17,.155,.014);
    for(let i=0;i<3;i++)box(lip,side*.133,.222,.181+i*.047,.046,.008,.015,.003);
    stripe(0x6dffff,side*.133,.163,.31,.017,.046,.005);
  }
  box(seal,0,.016,.355,.26,.162,.11,.024);
  box(plate,0,.022,.419,.23,.133,.027,.013);
  box(coal,0,.028,.436,.206,.096,.019,.009);
  // Backlit analog fuel dial with a moving needle and a cyan reserve arc.
  drum(iron,0,.198,.326,.116,.083,'z',40);
  drum(lip,0,.198,.372,.103,.014,'z',40);
  drum(seal,0,.198,.383,.095,.013,'z',40);
  for(let i=0;i<=24;i++){
    const a=(i-12)*.18;
    stripe(i<5?0xff5d23:i>19?0x4effee:0xffd58b,.078*Math.sin(a),.198+.078*Math.cos(a),.392,
      i%4?.003:.006,i%4?.011:.024,.004,[0,0,-a]);
  }
  drum(gold,0,.198,.405,.015,.012);
  body.shell(glove,-.14,-.072,-.456,.108,.124,.18,body.fabric);
  for(let i=0;i<4;i++)box(iron,-.185,-.023,-.58+i*.061,.078,.088,.056,.016,[0,0,-.42]);
  supportSleeve(body,-.145,-.434);
  const gun=body.done();gun.name='Ignis';gun.visible=false;
  stencil(gun,'F–9   IGNIS',.184,.049,0,.03,.447);
  const needle=new T.Mesh(new T.BoxGeometry(.006,.067,.006).translate(0,.033,0),
    new T.MeshBasicMaterial({color:0xff7e30,toneMapped:false}));
  needle.position.set(0,.198,.397);gun.add(needle);
  const muzzle=new T.Object3D();muzzle.position.set(0,.062,-1.115);gun.add(muzzle);
  const light=new T.PointLight(0xff6021,0,1.42,1.45);light.position.set(.1,-.06,-1.09);
  function update(state,on){
    needle.rotation.z=(.5-state.fuel/(state.fuelCapacity??200))*4.32+(on?.039*Math.sin(state.time*46):0);
    light.intensity=on?2.1+.65*Math.sin(state.time*32):0;
  }
  return {gun,muzzle,update,light};
}
export function createFlame({scene,world,enemies,player,damageEnemy,sounds}){
 const stream=fireStream(scene),particles=stream.active;
 const axis=new T.Vector3(),tip=new T.Vector3();
 const light=new T.PointLight(0xff8a31,0,19,1.5);scene.add(light);let sound=0,time=0;
 function update(dt,firing,origin,direction){
  sound-=dt;time+=dt;light.intensity=firing?19+Math.sin(time*37)*4:light.intensity*Math.exp(-dt*12);
  if(firing){
   const start=world.clearLine(player,origin,0)?origin:player;
   light.position.copy(start).addScaledVector(direction,3);
   if(sound<=0){sounds.flame();sound=.08;}
   axis.copy(player).addScaledVector(direction,10).sub(start).normalize();
   let length=13;
   for(let d=.3;d<13;d+=.35){
     if(world.isSolid(tip.copy(start).addScaledVector(axis,d))){length=d;break;}
   }
   stream.emit(start,axis,length,dt);
   for(const e of enemies){if(!e.active||e.hp<=0)continue;for(const point of e.hitPoints()){const delta=point.clone().sub(player),along=delta.dot(direction);if(along<0||along>13)continue;const off=delta.addScaledVector(direction,-along).length();if(off<.6+along*.22+e.hitRadius&&world.clearLine(player,point)){damageEnemy(e,170*dt,point);e.burn=2;e.crewBurn=false;break;}}}
  }
  stream.update(dt,world.isSolid);
 }
 function clear(){stream.clear();light.intensity=0;sound=0;}
 return {update,particles,clear};
}
