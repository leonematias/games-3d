import * as T from 'three';
import {V,group,mesh,oval,cyl,rod,shadow,bake,pi} from './mesh.js';
import {terrier} from './terrier.js';

const home=V(-2.31,1,-5.786),yaw=.72;
const bowl=home.clone().add(V(Math.sin(yaw)*.344,0,Math.cos(yaw)*.344));
export const dogPlaces={
  feed:{name:'Darle de comer al perro',where:[-1.64,-5.1],target:[bowl.x,1.055,bowl.z],duration:4.5},
  fetch:{name:'Jugar con el perro',where:[-2.19,-4.7],target:[home.x,1.315,home.z],duration:6.35}
};
const smooth=T.MathUtils.smoothstep;
function food(scene){
  const base=group(scene,...bowl.toArray()),scoop=group(scene);
  const steel=new T.MeshStandardMaterial({color:0xbec7c5,metalness:.22,roughness:.31});
  const profile=[[0,.002],[.148,.002],[.147,.012],[.131,.068],[.126,.074],[.113,.074],[.108,.069],[.099,.021],[0,.021]];
  mesh(base,new T.LatheGeometry(profile.map(a=>new T.Vector2(...a)),40),0x589759);
  cyl(base,steel,0,.026,0,.102,.012);
  mesh(base,new T.TorusGeometry(.116,.006,8,36),steel,0,.072,0).rotation.x=pi/2;
  shadow(base,0,0,0,.44,.44);
  cyl(scoop,steel,0,0,.065,.062,.084);
  rod(scoop,0x507350,[0,0,.038],[0,.01,-.084],.014);
  bake(scoop).children.forEach(o=>o.castShadow=false);
  const kibble=new T.InstancedMesh(new T.IcosahedronGeometry(.014),new T.MeshStandardMaterial(),54);
  kibble.frustumCulled=false;
  scene.add(kibble);
  const transform=new T.Matrix4(),point=V();
  const pieces=Array.from({length:54},(_,i)=>{
    const a=i*2.4,r=.091*Math.sqrt((i*17%54)/54);
    const end=bowl.clone().add(V(r*Math.cos(a),.05+.052*(1-r/.091),r*Math.sin(a)));
    kibble.setColorAt(i,new T.Color([0x89441e,0xb97942,0x69361d][i%3]));
    return end;
  });
  return (t,kid)=>{
    const tip=smooth(t,.48,1.1)*(1-smooth(t,1.71,2.12));
    const hand=V(-.203,.94,.211).lerp(V(-.061,.727,.32),tip);
    scoop.visible=t>.29&&t<2.25;
    if(scoop.visible){
      scoop.position.copy(kid.root.localToWorld(hand.clone()));
      scoop.rotation.set(tip*1.94,kid.root.rotation.y,0,'YXZ');
    }
    kibble.visible=t>=.91&&t<3.71;
    if(kibble.visible)pieces.forEach((end,i)=>{
      const u=(t-.91-i*.011)/.37;
      const visible=u>=0&&t<3.71-i*.028;
      point.copy(end);
      if(visible&&u<1)point.lerp(scoop.position,1-u*u);
      const size=visible?1:0;
      kibble.setMatrixAt(i,transform.makeScale(size,size,size).setPosition(point));
    });
    if(kibble.visible)kibble.instanceMatrix.needsUpdate=true;
    return scoop.visible?hand.toArray():null;
  };
}

export function dog(scene,kid){
  const pup=terrier(scene),feed=food(scene);
  const ball=group(scene),shade=shadow(scene,0,0,0,.18,.18);
  oval(ball,0xf34c1d,0,0,0,.055,.055,.055);
  for(const z of [-.021,.021])mesh(ball,new T.TorusGeometry(.051,.003,6,24),0xffdf84,0,0,z);
  bake(ball).children.forEach(o=>o.castShadow=false);
  const landing=V(2.03,1.025,-5.017),pickup=landing.clone().add(V(-.34,0,0));
  const back=V(-1.51,1,-4.916),drop=V(-1.938,1.055,-4.78);
  // The first bend skirts the food dish. Stay on the open strip in front of the hedge.
  const chase=new T.CatmullRomCurve3([home,V(-1.53,1,-5.736),V(.19,1,-5.011),pickup]);
  const bring=new T.CatmullRomCurve3([pickup,V(.55,1.025,-4.988),back]);
  const returnHome=new T.CatmullRomCurve3([back,V(-1.62,1,-5.69),home]);
  const mouth=V(),hand=V();
  function update(key,t,clock){
    const play=key==='fetch'||key==='aim',u=key==='fetch'?t:0;
    const meal=key==='feed'?t:0;
    const serving=feed(meal,kid);
    ball.visible=play;shade.visible=false;
    const {position,rotation}=pup.root;
    position.copy(home);rotation.y=yaw;
    const bite=smooth(meal,1.41,2.04)*(1-smooth(meal,3.76,4.31));
    let dip=-.13+.067*Math.sin(3*clock),look=.32*Math.sin(clock*1.65),speed=0,stride=0;
    if(meal){
      dip=dip*(1-bite)+bite*(.88+.056*Math.sin(meal*17));
      look*=1-bite;
    }
    if(play){
      const out=smooth(u,.49,2.48),coming=smooth(u,2.96,4.79),reset=smooth(u,5.17,6.09);
      const bend=smooth(u,2.54,3.05),turn=smooth(u,5,5.38),settle=smooth(u,5.96,6.33);
      const route=reset?returnHome:coming?bring:chase,f=reset||coming||out;
      position.copy(route.getPointAt(f));
      position.y=1+.025*smooth(position.x,.35,.52);
      const tangent=route.getTangentAt(f);
      rotation.y=Math.atan2(tangent.x,tangent.z);
      if(!coming)rotation.y=yaw+(rotation.y-yaw)*smooth(u,.13,.65)+pi*bend;
      if(coming&&!reset)rotation.y-=1.52*turn;
      rotation.y=rotation.y*(1-settle)+yaw*settle;
      speed=Math.sin(pi*f);
      stride=12*(chase.getLength()*out+bring.getLength()*coming+returnHome.getLength()*reset);
      dip+=.99*smooth(u,2.12,2.46)*(1-smooth(u,2.55,2.97))+.8*smooth(u,4.54,4.86)*(1-smooth(u,4.98,5.23));
      look*=1-smooth(u,.12,.52);
    }
    const holding=play&&u>=2.47&&u<4.89;
    pup.pose(clock,dip,speed,stride,holding,look);
    if(!play)return serving;

    const lift=smooth(u,.01,.29),release=smooth(u,.29,.53);
    hand.set(-.208,.89,.28).lerp(V(-.261,1.224,-.138),lift).lerp(V(-.186,1.091,.448),release);
    const palm=hand.clone().add(V(0,-.041,.062));
    if(u<.53)ball.position.copy(kid.root.localToWorld(palm));
    else if(u<2.47){
      const fraction=Math.min(1,(u-.53)/1.41);
      const start=kid.root.localToWorld(palm);
      ball.position.copy(start).lerp(landing,fraction);
      const y=1.055+.025*smooth(ball.position.x,.35,.52);
      if(fraction<.65){
        const p=fraction/.65;
        ball.position.y=y+(start.y-y)*(1-p)+1.99*p*(1-p);
      }else{
        const p=(fraction-.65)/.35;
        ball.position.y=y+.285*Math.abs(Math.sin(2*pi*p))*(1-p);
      }
    }else if(holding)ball.position.copy(pup.mouth.getWorldPosition(mouth));
    else ball.position.copy(mouth).lerp(drop,smooth(u,4.89,5.16));
    ball.rotation.x=u*12;
    shade.visible=u>.53;
    shade.position.set(ball.position.x,1.009+.025*smooth(ball.position.x,.35,.52),ball.position.z);
    return u<.76?hand.toArray():null;
  }
  // Track the chase from the stair side without crossing the dog's path.
  function shot(play,t,portrait){
    if(!play)return [[-1.208,1.562,-5.376],[-2.153,1.29,-5.579]];
    const p=pup.root.position;
    const follow=smooth(t,.41,1.34)*(1-smooth(t,4.51,5.06));
    const x=-1.95+(p.x+1.95)*follow;
    // Pull out for the airborne ball, then come in low for the catch.
    const arc=smooth(t,.41,1.02)*(1-smooth(t,1.2,2.06));
    const center=x+arc*(ball.position.x-x)*.5;
    const zoom=portrait?1.54*arc:0;
    return [[center+.39,1.87+.7*follow+zoom*.52,(portrait?-3.32:-3.13)+zoom],
      [center,1.55-.32*follow+.4*arc,-5.128]];
  }
  return {update,shot,root:pup.root};
}
