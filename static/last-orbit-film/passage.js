import * as T from 'three';
import {V,hullKit,texture} from '../last-orbit/hold.js';
import {loadActor} from './lifeboat.js';

const {sin,cos,PI} = Math;
const ease = T.MathUtils.smoothstep;

function suspended(scene) {
  const drops = new T.InstancedMesh(new T.IcosahedronGeometry(1,1),
    new T.MeshStandardMaterial({color:0x77cce3,roughness:.14,metalness:.22,transparent:true,opacity:.72}),288);
  const glass = new T.InstancedMesh(new T.TetrahedronGeometry(),
    new T.MeshStandardMaterial({color:0xc8eaff,roughness:.16,metalness:.55}),86);
  scene.add(drops,glass);
  drops.frustumCulled=glass.frustumCulled=false;
  const m = new T.Object3D();
  // A stray crew photograph turns past the lens as the pumps cut out.
  const map = texture(640,512,c=>{
    c.fillStyle='#efebd8';c.fillRect(0,0,640,512);
    const g=c.createLinearGradient(0,20,0,400);
    g.addColorStop(0,'#244775');g.addColorStop(1,'#ffb879');
    c.fillStyle=g;c.fillRect(22,21,596,385);
    c.fillStyle='#ffdd9c';c.beginPath();c.arc(420,193,117,0,PI*2);c.fill();
    c.fillStyle='#12243a';
    for(let i=0;i<6;i++){
      const x=92+89*i,y=193+26*sin(i*12);
      c.beginPath();c.arc(x,y,35,0,PI*2);c.fill();
      c.beginPath();c.roundRect(x-46,y+32,94,160,39);c.fill();
    }
    c.fillRect(22,335,596,71);
    c.font='bold 39px monospace';c.fillText('MERIDIAN   /   ORE CREW',48,475);
  });
  const photo = new T.Mesh(new T.PlaneGeometry(.34,.27),new T.MeshBasicMaterial({map,side:T.DoubleSide}));
  scene.add(photo);
  return time=>{
    const lift=Math.max(0,time-11);
    photo.position.set(-.67+.055*lift,.04+.27*lift,-9.1+.051*lift);
    photo.rotation.set(-1.52+1.7*ease(time,11,14.8),.27*sin(lift),-.46+.13*lift);
    for(const pieces of [drops,glass]) {
      for(let i=0;i<pieces.count;i++) {
        const shard = pieces===glass;
        const j = shard?i+344:i;
        const u = Math.max(0,lift-.9*cos(j*9)**2);
        const r = shard?.052:.009+.033*cos(j*540)**8;
        m.position.set(1.75*sin(j*65)+.06*u*sin(j*874),.025+u*(.11+.35*sin(j*4.2)**2),-7.8+5*cos(j*147)+.08*u);
        m.rotation.set(j*18+u*cos(j),u*sin(j),j-u*.4);
        m.scale.set(r,r*(shard?.14:.97),r*(shard?1.91:1));
        m.updateMatrix();
        pieces.setMatrixAt(i,m.matrix);
      }
      pieces.instanceMatrix.needsUpdate=true;
    }
  };
}

function beams(scene) {
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,
    vertexShader:`varying vec2 v;
      void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 v;
      void main(){
        float fade = pow(max(0.,sin(v.x*3.14159)),3.) * sin(v.y*3.14159);
        gl_FragColor=vec4(.14,.56,.94,.12*fade);
      }`,
  });
  for(const z of [-2,-5,-8,-11,-14]){
    const beam=new T.Mesh(new T.PlaneGeometry(1.55,5.5),material);
    beam.position.set(0,1.96,z);beam.rotation.z=-.75;
    scene.add(beam);
  }
}

export function passage(lure) {
  const scene=new T.Scene();
  scene.background=new T.Color(0x020611);
  scene.fog=new T.FogExp2(lure?0x182030:0x082039,.057);
  const kit=hullKit(scene,'07');
  const {box,steel,dark,black,amber,ice,orange,gold,glow}=kit;
  const stripe=kit.bright(lure?0xff6635:0x61bade);
  const deck=new T.MeshStandardMaterial({map:kit.maps.deck,color:0x81939a,metalness:.34,roughness:.24});
  for(let j=0;j<10;j++){
    const z=2-2*j;
    box(0,-.13,z,5,.25,1.99,deck);
    box(0,4.13,z,5,.25,1.99,dark);
    for(const s of [-1,1]){
      box(s*2.45,2,z,.17,4,2.01,steel);
      box(s*2.29,1.99,z,.13,2.68,1.78,dark);
      box(s*2.17,2,z-.93,.36,4,.13,steel);
      box(s*1.78,3.55,z-.93,1.32,.19,.18,steel,-s*.76);
      box(s*1.69,.4,z-.93,1.23,.21,.22,dark,s*.72);
      box(s*1.31,.009,z,.053,.012,1.85,j%3===1?stripe:gold);
      box(s*2.02,1.03,z,.09,.095,2,orange);
      box(s*2.12,.72,z,.13,.046,1.65,stripe);
      for(let k=0;k<5;k++)box(s*2.19,1.53+.078*k,z,.07,.043,.88,black);
      box(s*1.15,3.88,z,.22,.14,1.8,j%3===1?ice:black);
      if(j%3===1)glow(s*1.15,3.76,z,.98,1.2);
      for(let i=0;i<3;i++)box(s*(.24+i*.21),3.87,z,.14,.21,2,i===0?orange:steel);
    }
  }
  box(0,2,-17,5,4,.23,dark);
  for(const s of [-1,1]){
    box(1.92*s,1.9,-12,.94,4,.44,steel);
    box(1.44*s,1.6,-11.81,.12,3.2,.14,orange);
    box(1.35*s,1.59,-11.84,.033,3.1,.08,stripe);
    box(1.01*s,2,-16.7,.11,3.8,.17,ice);
    glow(1.01*s,1.9,-16.4,1.92,5);
  }
  box(0,3.56,-12,3.5,.91,.52,dark);
  box(0,3.08,-11.9,2.88,.052,.32,amber);
  kit.label(lure?'ISOLATION   /   04':'CARGO   /   03',0,3.49,-11.72,2.08,.31,0,'#ffd991');
  const pane=new T.Mesh(new T.PlaneGeometry(2.78,3.2),new T.MeshBasicMaterial({
    transparent:true,opacity:.34,depthWrite:false,map:texture(768,768,c=>{
      const g=c.createLinearGradient(0,0,690,768);
      g.addColorStop(0,'#86e8fc');g.addColorStop(.31,'#6ccfff22');g.addColorStop(.75,'#8addff11');g.addColorStop(1,'#a6daf5');
      c.fillStyle=g;c.fillRect(0,0,768,768);
      for(let i=0;i<2100;i++){
        c.fillStyle='#b7e3ff77';c.fillRect(384+381*sin(i*18),384+381*sin(i*3.5),1.8,i%15?2:43);
      }
    })
  }));
  pane.position.set(0,1.57,-11.77);scene.add(pane);
  const cracks=lure && new T.Mesh(new T.PlaneGeometry(2.77,3.16),new T.MeshBasicMaterial({
    map:texture(896,1024,c=>{
      c.translate(534,498);
      c.strokeStyle='#b8edff';c.lineCap='round';
      for(let i=0;i<24;i++){
        const a=2*PI*i/24+.13*sin(i*73);
        c.save();c.rotate(a);c.lineWidth=i%3?1.7:3.1;
        c.beginPath();c.moveTo(0,0);
        for(let j=1;j<10;j++){
          const x=j*(37+24*sin(i*6.17)),y=19*sin(43*j+i);
          c.lineTo(x,y);
          if((i+j)%3===0){c.lineTo(x+45,y+30);c.moveTo(x,y);}
        }
        c.stroke();c.restore();
      }
    }),transparent:true,depthWrite:false,
  }));
  if (lure) {
    cracks.position.set(0,1.57,-11.74);
    scene.add(cracks);
  }
  kit.finish();
  beams(scene);
  const scatter=lure?null:suspended(scene);
  const silhouette=new T.Group();
  scene.add(silhouette);
  let puppet;
  const ready=lure?loadActor(silhouette,'station-pilot',0,0,1.85).then(actor=>{puppet=actor;}):Promise.resolve();
  const fill=new T.PointLight(0x94e8ff,8,6);
  const back=new T.PointLight(0x5cdfff,63,9);
  back.position.set(.07,2.06,-15.2);
  const alarm=new T.PointLight(0xff572a,0,6);
  alarm.position.set(1.85,1.5,-11.26);
  scene.add(new T.HemisphereLight(0x94beeb,0x51516d,.36),back,alarm,fill);
  const shadow=new T.Mesh(new T.CircleGeometry(.59,32),
    new T.MeshBasicMaterial({color:0,transparent:true,opacity:.65,depthWrite:false}));
  shadow.rotation.x=-PI/2;
  scene.add(shadow);
  function frame(t,camera,hero,beast,act,dt) {
    const z=lure?-1.4-8.66*ease(t,0,14)+6.5*ease(t,32,39):-1-6.8*ease(t,0,11);
    const y=lure?0:1.38*ease(t,11,19);
    hero.position.set(.42,y,z);
    hero.visible=!lure || t<31 || t>=35;
    hero.rotation.set(lure?0:-.3*y,lure?PI*ease(t,31.5,33):0,y*.29);
    shadow.position.set(.42,.016,z);
    shadow.material.opacity=.68/(1+4*y);
    act(lure ? (t<13?'walk':t<29?'idle':t<32?'scared':'run') :
      (t<10?'walk':t<13?'look_around':'jump'),t);
    fill.position.set(-.95,y+2.42,z+.65);
    fill.intensity=4.2+1.7*cos(2.3*t);
    let eye=V(),at=V(),fov=46,tilt=0;
    if(!lure) {
      scatter(t);
      beast.root.visible=t>=6 && t<10.5;
      beast.root.position.set(-4+(t-6)*2,1.54,-14.38);
      beast.root.rotation.set(0,-PI/2,0);
      back.intensity=50+18*cos(t*2);
      if(t<4.7){eye.set(-.94,1.62,1.7-t*.55);at.set(.1,1.45,z-1.9);}
      else if(t<7.2){eye.set(-.46,.17,z-1.38);at.set(.41,.27,z);}
      else if(t<11){eye.set(1.46,1.63,z+1.45);at.set(-.09,1.66,-13.1);fov=35;}
      else if(t<14.5){eye.set(-1.28,.18+(t-11)*.23,-7.02);at.set(.18,y+.28,z-.42);}
      else if(t<17.4){eye.set(-.65,.23+.27*(t-11),-8.08);at.set(-.67+.055*(t-11),.04+.27*(t-11),-9.1+.051*(t-11));fov=33;}
      else {eye.set(-1.99,1.48,-10.75);at.set(.42,2.65,z);fov=53;tilt=.22*(t-17.4);}
    } else {
      cracks.visible=t>=32.87;
      cracks.scale.setScalar(.01+.99*ease(t,32.87,33.04));
      cracks.material.opacity=.27+.67*Math.exp(-Math.max(0,t-32.87)*4.8);
      puppet('wave',t<16?t*.81:12.96+.08*sin(t*11),0,.14);
      silhouette.position.set(-.1,0,-13.19);
      const wrong=ease(t,16,24),fall=ease(t,30.8,32.5);
      silhouette.rotation.z=-.24*wrong-.96*fall;
      silhouette.position.y=.23*wrong+.37*sin(t*1.85)*wrong-2.8*fall;
      silhouette.position.x=-.16-.76*fall;
      beast.root.visible=t>16;
      beast.root.rotation.set(0,PI,0);
      beast.root.position.set(.3,2.34-1.22*fall,-15.8+2.3*ease(t,23,33));
      alarm.intensity=1+wrong*(3+3*sin(t*3.7))+32*Math.exp(-((t-33)**2)*6);
      back.intensity=79-57*wrong+13*cos(t*6);
      if(t<6){eye.set(-1.36,1.37,1.66-.64*t);at.set(.1,1.59,-9);}
      else if(t<12.7){eye.set(-.48,1.64,-7.21-.25*(t-6));at.set(-.09,1.31,-13.15);fov=35;}
      else if(t<19){eye.set(1.52,1.57,-11.56);at.set(.39,1.47,z);fov=32;}
      else if(t<26){eye.set(-.43,1.49,-9.22-.23*(t-19));at.set(.31,1.85,-13.33);fov=43;tilt=-.02*(t-19);}
      else if(t<31){eye.set(-1.44,1.57,-9.2);at.set(.16,1.64,-12.42);fov=48;}
      else if(t<35){eye.set(-.14,1.41,-9.89);at.set(.27,1.41,-13.4);fov=59;tilt=.04*sin(t*38)*Math.exp(-Math.abs(t-33)*3);}
      else {eye.set(-.52,1.38,z+2.87);at.set(.29,1.36,z);tilt=.052*sin(t*6);}
    }
    if(beast.root.visible)beast.pose(dt,t,'stalk',100,0,true);
    camera.position.copy(eye);
    camera.lookAt(at);
    camera.rotateZ(tilt);
    camera.fov=fov;
    camera.updateProjectionMatrix();
    return lure && t>32.87 && t<35 ? 1.87 : eye.distanceTo(at);
  }
  return {scene,frame,ready};
}
