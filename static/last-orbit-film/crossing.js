import * as T from 'three';
import {V,orbit,hullKit,texture} from '../last-orbit/hold.js';
import {buildShip} from '../solar-system/ship.js';
import {sunlight} from './saturn.js';

const {sin,cos,PI}=Math;
const ease=T.MathUtils.smoothstep;

function line(parent,color,radius,count) {
  const wire = new T.InstancedMesh(new T.CylinderGeometry(radius,radius,1,7),new T.MeshStandardMaterial({color}),count);
  const part = new T.Object3D(),up=V(0,1,0);
  wire.frustumCulled=false;
  parent.add(wire);
  return (a,b,sag)=>{
    const point=a.clone();
    for(let i=1;i<=count;i++) {
      const f=i/count;
      const next=a.clone().lerp(b,f).addScaledVector(sag,sin(PI*f));
      part.position.copy(point).lerp(next,.5);
      part.scale.y=point.distanceTo(next)*1.02;
      part.quaternion.setFromUnitVectors(up,next.clone().sub(point).normalize());
      part.updateMatrix();
      wire.setMatrixAt(i-1,part.matrix);
      point.copy(next);
    }
    wire.instanceMatrix.needsUpdate=true;
  };
}

export function crossing() {
  const scene=new T.Scene();
  scene.background=new T.Color(0x01030c);
  const planet=orbit(scene,true);
  sunlight(planet);
  planet.position.set(-13,12,-104);
  planet.rotation.set(.37,0,-.27);
  const {box,assembly,finish,steel,dark,black,pale,gold,orange,ice,amber,glow}=hullKit(scene,'06');
  // Exposed ribs along the broken walkway. A pressure shell continues below.
  for(const side of [-1,1]){
    for(let i=0;i<8;i++){
      const x=side*(10+i*2);
      box(x,-.32,0,1.98,.64,5.9,steel);
      box(x,-.63,0,1.92,.76,6.3,dark);
      for(const s of [-1,1]) {
        box(x,.008,s*1.43,1.94,.024,.09,gold);
        box(x,.032,s*2.46,1.86,.1,.14,i%2?gold:ice);
        box(x,-2.7,s*2.78,.31,4.7,.38,steel);
        box(x,-1.3,s*2.88,.26,2,.16,orange);
        box(x,-1.33,s*2.91,2.91,.17,.22,steel,s*.81);
      }
      box(x,0,0,1.95,.038,2.63,dark);
    }
    for(let r=0;r<4;r++){
      box(side*8.93,-.46-r*.32,1.75-r*1.17,1.07+r*.28,.209,.27,r%2?steel:gold,side*.17*r);
    }
    box(side*11.7,.6,-1.7,.39,1.2,.42,dark);
    box(side*11.7,1.25,-1.7,.26,.16,.32,amber);
    glow(side*11.7,1.38,-1.7,1.7,1.7,true);
    // The two circular antenna frames stand out against the planet.
    for(let r=0;r<3;r++){
      const dish=new T.Mesh(new T.TorusGeometry(6.6-r*1.02,r===1?.06:.18,8,96),[steel,amber,dark][r]);
      dish.position.set(side*17,3.2,-6);
      dish.rotation.y=side*.94;
      scene.add(dish);
    }
  }
  for(let j=0;j<18;j++){
    const z=-18+j*2;
    box(0,-9.5,z,56,1.9,1.98,steel);
    for(const s of [-1,1]){
      box(s*10,-8.1,z,7.6,1.61,1.8,dark);
      box(s*5.8,-8.11,z,.09,1.13,1.63,ice);
      box(s*3.8,-8.53,z,.34,.36,2,orange);
    }
  }
  finish();
  const debris=new T.Group();
  scene.add(debris);
  const wreck=assembly(debris);
  for(let j=-3;j<=3;j++) {
    wreck.box(j*1.41,0,0,1.38,2.8,2.92,steel);
    for(const side of [-1,1]) {
      wreck.box(j*1.41,.44,side*1.47,1.34,.72,.1,black);
      wreck.box(j*1.41,.5,side*1.55,.93,.17,.06,j===1?amber:dark);
      wreck.box(j*1.41,-.58,side*1.46,1.39,.21,.13,orange);
      wreck.box(j*1.41-.61,0,side*1.57,.11,3.28,.18,pale);
      wreck.box(j*1.41,side*1.47,0,1.32,.29,3.25,dark);
    }
  }
  wreck.finish();
  const tug=buildShip(),ship=tug.group;
  ship.rotation.y=PI/2;ship.scale.setScalar(.37);
  for(const nozzle of tug.rcs)nozzle.flame.visible=nozzle.flash.visible=false;
  for(const cone of [tug.plume,tug.innerPlume])cone.material=cone.material.clone();
  scene.add(ship);
  const cable=line(scene,0xf9b535,.025,44);
  const bridle=[-1,1].map(()=>line(scene,0xffb738,.043,32));
  const burn=new T.PointLight(0x54cfff,0,10);
  const rim=new T.DirectionalLight(0xffd39a,3.9);
  rim.position.set(7,4,-6);
  const sideLight=new T.DirectionalLight(0x99ccff,1.42);
  sideLight.position.set(-3,1,5);scene.add(sideLight);
  const fill=new T.PointLight(0x8cd7ff,6,6);
  scene.add(burn,rim,fill,new T.HemisphereLight(0x80aeec,0x556682,.56));
  const flare=texture(128,128,c=>{
    const g=c.createRadialGradient(64,64,0,64,64,64);
    for(const [u,a] of [[0,1],[.2,.63],[.47,.17],[1,0]])g.addColorStop(u,'rgba(153,229,255,'+a+')');
    c.fillStyle=g;c.fillRect(0,0,128,128);
  });
  for(const [w,h] of [[14,14],[38,.7]]){
    const light=new T.Sprite(new T.SpriteMaterial({map:flare,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
    light.position.set(0,0,18.37);light.scale.set(w,h,1);
    ship.add(light);
    light.onBeforeRender=()=>{light.material.opacity=tug.innerPlume.material.opacity;};
  }
  const chips=[];
  for(let i=0;i<850;i++)chips.push(33*sin(i*123),17*cos(i*85),-19+20*sin(i*145.24));
  const cloud=new T.Points(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(chips,3)),
    new T.PointsMaterial({color:0xbdeaff,size:.052}));
  scene.add(cloud);

  function frame(t,camera,hero,beast,act) {
    beast.root.visible=false;
    const f=T.MathUtils.clamp((t-3)/49,0,1);
    const arc=sin(f*PI);
    const h=hero.position;
    h.set(-9.64+19.28*f,2.45*arc,.63*sin(f*PI*2));
    hero.rotation.set(-.27*arc,-PI/2+.76*ease(t,22,27)-.76*ease(t,48,52),-.46*arc,'YXZ');
    act(t<3?'look_around':t<5?'jump':t<48?'idle':t<52?'interact':'idle',t);
    fill.position.copy(h).add(V(-1.25,2.2,1.26));
    cable(V(-11.7,1,-1.7),h.clone().add(V(-.28,1,0)),V(0,-.5-1.8*arc,-.82*arc));
    cloud.rotation.z=t*.007;
    const fire=ease(t,54,54.55);
    const pull=.42*Math.max(t-54,0)**2;
    ship.position.set(-3.5-pull,4.6,-19);
    debris.position.set(13-.95*pull,4.36+.17*sin(t),-19);
    debris.rotation.set(.26,.32,.3+.006*t);
    tug.plume.material.opacity=.8*fire;
    tug.innerPlume.material.opacity=fire;
    burn.position.copy(ship.position).add(V(6.83,0,0));
    burn.intensity=fire*(51+6*sin(t*30));
    for(const [i,s] of [-1,1].entries()){
      const end=debris.localToWorld(V(-4.75,.69,s*1.48));
      bridle[i](ship.position.clone().add(V(2.31,0,s*1.51)),end,V(0,-.55*(1-fire),s*.48));
    }
    const head=h.clone().add(V(.1,1.41,0));
    const eye=V(),at=head.clone();
    let fov=45,roll=0,focus=false;
    if(t<5){eye.set(-7.2,1.03,1.63+.5*t);at.y-=.44;}
    else if(t<12){eye.set(-6.92+.36*t,3.22,7.1);at.x+=1.94;at.y+=.36;roll=-.12*arc;}
    else if(t<18){eye.copy(head).add(V(1.13,.14,1.12));at.y+=.08;focus=true;}
    else if(t<23){eye.copy(head).add(V(-2,1.12,3.82));roll=.12;}
    else if(t<29){eye.set(3,9.9,5.1);at.copy(debris.position).lerp(ship.position,.37);fov=39;}
    else if(t<37){eye.set(4.11-(t-29)*.7,2.45,-8.36);at.copy(ship.position).add(V(2.24,0,0));fov=43;}
    else if(t<43){eye.copy(head).add(V(1.58,.13,-.54));at.x+=.12;at.y+=.08;fov=31;focus=true;}
    else if(t<48){eye.set(1.5,2.1,7.71);at.y+=.5;roll=.069;}
    else if(t<54){eye.copy(head).add(V(1.7,.21,1.87));at.y-=.12;focus=true;}
    else if(t<56.4){eye.copy(ship.position).add(V(10,1.23,3.06));at.copy(burn.position).add(V(-1.46,.02,0));}
    else {eye.set(4.2,9.5,8+(t-56.4)*1.7);at.copy(ship.position).lerp(debris.position,.48);at.x+=pull*.33;roll=-.08;}
    camera.position.copy(eye);camera.lookAt(at);camera.rotateZ(roll);camera.fov=fov;
    camera.updateProjectionMatrix();
    return focus?eye.distanceTo(at):0;
  }
  return {scene,frame};
}
