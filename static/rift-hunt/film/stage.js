import * as T from 'three';
import {V,PI,add,plane,canvas,palette,ease,windowed} from './craft.js';
import {manual} from './hands.js';
import {actor} from './cast.js';
import {arrival,laboratory} from './sets.js';
import {lens} from './lens.js';

const wp=obj=>obj.getWorldPosition(V());
const walk=(a,distance)=>distance*a.clips.get('walk').duration/(2*a.stepLength);
const frames=[0,3.8,6.9,8,13.8,20.5,27.5,28,34.5,38.5,45.3,50.5,52.8,58.9,61.8,65.9,69.6,74.9,79.8,86,89,92,94,98.3,101.03,102.75,107,109.2];

export async function createStage(renderer,environment,forest,delivery){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(40,1,.026,160);
  scene.background=new T.Color(0xd5c8b9);
  scene.environment=environment;
  const m=palette();
  const [leo,mara,sen,tech,assistant,sky]=await Promise.all([
    actor(scene,m,'dante','LEO'),actor(scene,m,'amara','MARA'),actor(scene,m,'elena','SEN'),
    actor(scene,m,'kenji','TECH',true),actor(scene,m,'mei','TECH',true),
    new T.TextureLoader().loadAsync('/games-3d/static/rift-hunt/film/horizon.png')
  ]);
  const signHand=manual(leo,'Right'), connector=manual(sen,'Left'), controls=manual(sen,'Right');
  sky.colorSpace=T.SRGBColorSpace;
  const roof=arrival(scene,m,sky),lab=laboratory(scene,m,sky,forest,delivery);
  const hemi=add(scene,new T.HemisphereLight(0xcce5fe,0xba9f8e,.74));
  const key=add(scene,new T.DirectionalLight(0xffdeb4,2.16),-4,5,4);
  key.castShadow=true;
  key.shadow.mapSize.set(1536,1536);
  Object.assign(key.shadow.camera,{left:-3.2,right:3.2,top:3.2,bottom:-3.2,near:.1,far:22});
  key.shadow.camera.updateProjectionMatrix();key.shadow.bias=-.00014;key.shadow.normalBias=.003;
  scene.add(key.target);
  const rim=add(scene,new T.DirectionalLight(0xffac58,3.65),3,3,-4);
  const fill=add(scene,new T.PointLight(0xa1dfff,4,6),-1.8,2,-1);
  const photo=lens(renderer,scene,camera);
  const cast=[leo,mara,sen,tech,assistant];
  const contacts=cast.map(()=>{
    const map=canvas(128,128,c=>{
      const g=c.createRadialGradient(64,64,3,64,64,64);
      g.addColorStop(0,'#000e');g.addColorStop(1,'#0000');c.fillStyle=g;c.fillRect(0,0,128,128);
    });
    const shade=plane(scene,new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}),0,.015,0,.94,.55);
    shade.rotation.x=-PI/2;
    return shade;
  });

  function perform(t,line){
    roof(t);lab.update(t);
    const arrival=t<28,transfer=t>=94;
    key.intensity=arrival?1.87:1.23;rim.intensity=arrival?3.86:2.7;
    hemi.intensity=arrival?.52:.62;
    fill.intensity=arrival?0:5;
    for(const a of cast)a.root.visible=true;
    for(const a of [sen,tech,assistant])a.root.visible=!arrival;
    leo.timepiece.visible=t<64.7;
    if(arrival){
      leo.root.visible=t>=3.8;
      const gallery=t>=13.8;
      const step=ease(t,4.05,6.9),exit=ease(t,9.6,11.2);
      const path=gallery?Math.min(6.3,t-13.8):Math.max(0,t-9.72);
      const d=path*.99;
      const x=gallery?-.44:-1.12+step*.58+.16*exit;
      const z=gallery?d:-.65+step*1.46+d;
      const moving=t>4&&t<6.88||t>9.72&&t<20.1;
      leo.at(t,x,.47*(1-ease(t,4.1,4.99)),z,.32+.7*(1-step)-exit*.17,
        moving?'walk':'idle',moving?walk(leo,t<7?step*1.6:d):t);
      mara.at(t,gallery?.48:.84-.29*exit,0,gallery?d+.19:.94+d,-.98+.78*exit,
        t>9.72&&t<20.1?'walk':'idle',walk(mara,d+.12));
      leo.reach('Right',[-.148,1.57,.116],1-ease(t,7.43,9.55));
      const check=windowed(t,6.19,6.87,7.84,8.49)+ease(t,26.74,27.38);
      leo.reach('Left',[.024,1.296,.394],check);
      mara.reach('Left',[.49,1.249,.285],windowed(t,6,8.3,10.15,11.6));
      if(check>.01){
        const parent=leo.timepiece.parent;
        leo.timepiece.quaternion.copy(parent.getWorldQuaternion(new T.Quaternion()).invert())
          .multiply(new T.Quaternion().setFromEuler(new T.Euler(.68,.08,-.16)));
      }else leo.timepiece.rotation.set(PI/2,0,0);
      leo.act(t,line,.42*ease(t,7.85,9.03)+.14*exit,.39*check+.07);
      mara.act(t,line,-.45*exit-.11,-.055);
    }else{
      tech.root.visible=assistant.root.visible=t<94;
      if(t<94){
        for(const [i,a] of [tech,assistant].entries()){
          const s=i?1:-1;
          a.at(t,2.23*s,0,-2.68+i*.44,-1.25*s,'interact',t*.57+i);
          for(const hand of [-1,1]){
            const key=V(.14*hand,-.09,.102+.022*Math.sin(t*4+hand+i));
            a.grip(hand>0?'Left':'Right',lab.stations[i].localToWorld(key));
          }
          a.act(t,null,.15*Math.sin(t*.8),.22);
        }
      }
      const shift=lab.trolley.position.z;
      sen.at(t,transfer?1.065-.50*windowed(t,93.9,94.6,96.4,100.4):-1.47,0,transfer?shift+.36:-.15,transfer?-1.46:1.27,transfer?'idle':'interact',t*.73);
      if(transfer){
        const reach=ease(t,97,99);
        if(reach){
          const grasp=wp(lab.plug).add(V(.112,.073,-.012));
          sen.grip('Left',grasp,reach);
          connector.shape(3.13,.29,3.4);
          connector.orient(V(-.15,-.36,1),V(0,1,.36),reach);
        }
        sen.reach('Right',[.06,1.255,.57],windowed(t,94,95,97,99));
      }
      if(!transfer){
        const tap=.5+.5*Math.cos(t*4.7);
        controls.press(lab.deck.localToWorld(V(.14,-.09,.03+.05*tap)),V(.86,-.62,.39),1);
        sen.grip('Left',lab.deck.localToWorld(V(-.17,-.14,.112)));
        connector.orient(V(.94,-.52,.26),V(0,1,0));
      }
      sen.act(t,line,.1*Math.sin(t*.95),transfer?.46:.32);
      const entry=1-ease(t,28,33.9);
      mara.root.visible=t<94;
      mara.at(t,.616+.26*entry,0,1.529+2.02*entry,-.83,entry?'walk':'idle',entry?walk(mara,2*(1-entry)):t);
      mara.reach('Right',[-.46,1.28,.37],windowed(t,29,31,34,36)+windowed(t,43,45.5,48.6,50));
      mara.reach('Left',[.036,1.19,.47],windowed(t,53,54,57,58)+windowed(t,61,62,78,81.4));
      mara.reach('Left',[.03,1.15,.389],windowed(t,81,81.7,83.2,84));
      mara.grip('Left',wp(lab.briefs).add(V(.138,.061,-.006)),ease(t,87.41,88.7));
      mara.grip('Left',wp(lab.waiver).add(V(.23,.127,-.065)),windowed(t,79.94,81,82.36,83.2));
      mara.act(t,line,-.49,.31*windowed(t,81,82,87,89)-.025);
      leo.root.visible=t<108.94;
      if(transfer){
        leo.at(t,0,0,0,0);
        leo.root.rotation.set(-1.39+ease(t,107,108.6)*.28,PI,0,'YXZ');
        const head=wp(leo.head);
        leo.root.position.copy(V(0,1.342+.09*ease(t,107,108.6),.574+shift).sub(head));
        leo.act(t,line,-.49,.12);
      }else{
        leo.at(t,-.604-.18*entry,-.054*(1-entry),1.544+entry*2.03,.64,entry?'walk':'idle',entry?walk(leo,2*(1-entry)):t);
        const look=windowed(t,30,32,38.7,40.1)+windowed(t,44,45,50,52);
        leo.reach('Left',[.045,1.242,.35],windowed(t,40,41,43.6,44.3)+windowed(t,52,53,55,56));
        leo.reach('Right',[-.038,1.23,.377],windowed(t,62.2,64.4,66,67));
        leo.reach('Left',[.153,1.273,.29],windowed(t,62,63,78.4,79.6));
        if(t>=64.7&&t<78.91){
          const wrist=wp(leo.joint('LeftHand')).add(V(-.018,-.077,.069));
          lab.timepiece.position.lerp(lab.desk.worldToLocal(wrist),1-ease(t,78.52,78.89));
        }
        const tap=windowed(t,85.89,86.48,87.38,88.03);
        signHand.press(wp(lab.sensor).add(V(-.044*(1-tap),.075*(1-tap),-.014*(1-tap))),
          V(.86,-.43,.66),windowed(t,84.05,85.67,88.06,88.73));
        leo.act(t,line,.68+.42*look,.1+.27*windowed(t,62,64,68.7,69.66)+.31*ease(t,83.89,85)-.17*look);
      }
    }
    key.target.position.copy(leo.root.position);key.target.position.y=1;
    key.position.copy(key.target.position).add(V(-3.2,4.3,3.05));
    // Rake the light past the actors instead of flooding both cheeks.
    if(!arrival)key.position.x-=2.3;
    cast.forEach((a,i)=>{
      contacts[i].position.set(a.root.position.x,.014,a.root.position.z);
      contacts[i].visible=a.root.visible&&!transfer;
    });
  }

  function shoot(t,line){
    perform(t,line);
    const shot=frames.findLastIndex(start=>start<=t);
    const u=ease(t,frames[shot],frames[shot+1]);
    const h=wp(leo.head),b=wp(mara.head),s=wp(sen.head),w=wp(leo.timepiece);
    const mid=h.clone().lerp(b,.5);
    let focus,blur;
    function take(eye,target,fov,depth=.6){
      camera.position.copy(eye);
      camera.aspect=innerWidth/innerHeight;
      camera.fov=fov*Math.max(1,Math.min(2.45,1.6/camera.aspect));
      camera.lookAt(target);camera.updateProjectionMatrix();
      focus=eye.distanceTo(target);blur=depth;
    }
    function close(point,offset,fov=27,dy=-.048){
      take(point.clone().add(V(...offset)),point.clone().add(V(0,dy,0)),fov,1.14);
    }
    switch(shot+1){
      case 1:take(V(3.3-u*2.32,1.25+u*.22,10.3-u*2.16),V(.8,2.93-u*1.16,-1),39,.13);break;
      case 2:take(V(1.28-u*.56,1.37,3.32+u*.73),h.clone().add(V(0,-.349,0)),37,.38);break;
      case 3:case 7:close(w,[.06,.295,.219],23,0);break;
      case 4:case 5:take(V(mid.x+.24-u*.36,1.55,mid.z+(shot===3?3.45:2.31)),V(mid.x,shot===3?1.12:1.438,mid.z),shot===3?39:27,.49);break;
      case 6:take(V(-.18+.42*u,1.591,8.08),V(.05,1.53,6.42),30,.76);break;
      case 8:take(V(.13,1.59,2.05+u*2.43),V(0,1.428,-1.1+u*2.5),39,.18);break;
      case 9:take(V(-.41+u*.37,1.72,.9),V(.06,1.53,-3.51),37,.22);break;
      case 10:case 17:close(h,[.78,.044,.62-u*.095],shot===9?29:23);break;
      case 11:
        if(t<48.14)take(V(1.7,2.74,-4.42),V(2.67-.4*u,3.16,-8),32,.12);
        else take(V(-.24+u*.41,1.433,3.7-u*.35),V(.15,1.548,.85),34,.12);
        break;
      case 12:case 18:close(b,[-.87,.038,.62-.12*u],shot===17?22:28);break;
      case 13:take(V(.03,1.82,2.62),V(-.14,1.12,1.99),39,.35);break;
      case 14:take(V(.04,1.48,2.59+u*.16),V(0,1.42,2),36,.5);break;
      case 15:case 19:take(V(-.11+.14*u,1.474,3.61-.13*u),V(0,1.348,1.67),29,.24);break;
      case 16:take(V(-.12+u*.19,1.48,2.91),V(0,1.378,1.97),34,.84);break;
      case 20:take(V(-.176,1.76,2.288),V(-.156,1.093,1.974),23,.31);break;
      case 21:take(V(-.02,1.32,2.74+u*.33),V(.39,1.39,1.58),34,.55);break;
      case 22:take(V(-.32,1.471,2.32),V(-.41,1.13,1.95),16);break;
      case 23:take(V(-1.1+.39*u,1.64,h.z-.76),V(.14,1.314,h.z-.011),32,.41);break;
      case 24:take(V(-.54,1.486,h.z-.58),h.clone().lerp(s,.38+.38*u),35,.62);break;
      case 25:take(V(.84,1.274,.24),V(.706-.06*u,1.105,-.20),32,.47);break;
      case 26:take(V(-1.05+.89*u,1.622+.19*u,h.z+1.16),V(.12,1.38,-1.21),41,.14);break;
      case 27:take(V(.622,1.646,h.z-.32),V(0,1.337,h.z-.035),30,.95);break;
    }
    photo.draw(t,focus,blur);
  }
  return {shoot,dispose(){
    photo.dispose();key.shadow.dispose();
    leo.shirt.material=leo.jacket;leo.drape.dispose();
    for(const a of cast){
      for(const item of [a.timepiece,a.collar,a.scarf,a.mobile,a.medical,a.patch])item?.traverse(o=>{
        o.geometry?.dispose();o.material?.dispose();
      });
      a.dispose();
    }
    scene.traverse(o=>{
      o.geometry?.dispose();o.material?.map?.dispose();o.material?.dispose();
    });
    sky.dispose();forest.dispose();
  }};
}
