import * as T from 'three';
import {expression} from './acting.js';
import {reply,taps} from './radio.js';
import {schoolRadio,cabinDisplay} from './keepsakes.js';
import {sunlight} from './saturn.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {hullKit, orbit, V} from '../last-orbit/hold.js';

// Cut to the flight deck while the rescue continues on the Meridian.
// Each mark gives the in and out points and the camera's subject.
export const cabinCuts = [
  [100,105,'amina'], [106,113,'hale'], [113,118,'pair'], [123,126,'amina'], [129.5,132.9,'pair'],
  [167,171,'amina'], [196,201,'hale'], [201,205,'wave'], [214,218,'pair'], [225,230,'amina'],
  [296,301,'hale'], [301,304,'amina'], [311,316,'pair'],
  [318,325,'hale'], [325,330,'checklist'], [346,351,'hale'], [375,377,'pair'], [377,381,'cup'], [389,393,'amina'], [453,459,'hale'],
  [467,470,'pair'], [470,474,'cup'], [474,479.5,'amina'], [481,485,'receiver'], [497,503,'amina'], [509,512.4,'hale'],
  [552,559,'amina'], [560,564,'pair'], [564,568,'knock'],
  [596,601,'hale'], [609,612,'hale'], [612,615.7,'air'], [647,652,'knock'],
  [659,665,'hale'], [674,676.8,'amina'], [705,707.9,'hale'], [711,713,'amina'],
  [721,725,'pair'], [730,733,'hale'], [733,736.8,'air'], [748,752,'pair'], [752,757,'amina'],
  [759,765,'window'], [768,774,'wave'], [779,785,'amina'],
  [791,795.5,'window'], [825,830,'hale'], [834.5,836.9,'amina'], [836.9,840.9,'light'],
];

export async function loadActor(scene,id,x,z,height) {
  const gltf = await new GLTFLoader().loadAsync('/games-3d/character/api/characters/'+id+'/glb');
  const root = gltf.scene;
  const size = new T.Box3().setFromObject(root).getSize(V());
  root.scale.setScalar(height/size.y);
  root.position.set(x,0,z);
  scene.add(root);
  const mixer = new T.AnimationMixer(root);
  const clips = new Map(gltf.animations.map(clip => [clip.name,mixer.clipAction(clip)]));
  const head = root.getObjectByName('mixamorigHead');
  const rest = head.quaternion.clone();
  const face = expression(root);
  let current;
  return function act(name,time,yaw,pitch=0,look=0,uneasy=false) {
    if (current !== name) {
      mixer.stopAllAction();
      clips.get(name).reset().play();
      current = name;
    }
    head.quaternion.copy(rest);
    mixer.setTime(time);
    face(time,name === 'talk',uneasy);
    head.rotateY(look+.105*Math.sin(1.9*time));
    head.rotateX(pitch+.055*Math.sin(2.3*time));
    root.rotation.y = yaw;
    return head.getWorldPosition(V()).add(V(0,.08,0));
  };
}

export function lifeboat() {
  const scene = new T.Scene();
  scene.background = new T.Color(0x020716);
  const planet = orbit(scene,true);
  sunlight(planet);
  planet.rotation.set(.38,0,-.33);
  const kit = hullKit(scene,'02');
  const {box,steel,dark,black,ice,gold,amber,orange,bright} = kit;
  const cushion = new T.MeshStandardMaterial({color:0x1e364b,roughness:.83});
  const monitor = bright(0x66f5dc);
  const warning = bright(0xff4115);
  box(0,-.1,0,7,.2,9,dark);
  box(0,3.32,0,7,.24,9,steel);
  // Recessed observation window, overhead cable channels and crash seats.
  for (const side of [-1,1]) {
    box(side*3.2,1.6,0,.3,3.2,8,steel);
    box(side*2.66,1.6,-2.25,1.2,3.2,.36,dark);
    box(side*2.08,1.59,-2,.13,2.8,.19,gold);
    box(side*2,1.6,-2,.03,2.64,.2,ice);
    for (let row=0;row<5;row++) {
      const z = -1.66+row*1.28;
      box(side*2.9,1.6,z,.44,3.2,.16,dark);
      box(side*2.66,1.55,z,.06,1.38,.075,ice);
      box(side*2.49,2.79,z,1.36,.21,.3,steel,side*.63);
      box(side*1.91,3.04,z,.33,.12,1.16,ice);
      box(side*2.53,.47,z,.73,.32,.95,black);
      box(side*2.53,.68,z,.78,.18,.91,cushion);
      box(side*2.85,1.21,z,.23,1.22,.9,cushion,side*-.09);
      box(side*2.69,1.85,z,.18,.32,.61,orange);
    }
    for (let i=0;i<12;i++) {
      box(side*2.49,1.17+i*.095,-2.05,.48,.036,.09,i%4===0?amber:black);
    }
  }
  for (const y of [.45,2.9]) {
    box(0,y,-2.24,4.26,.83,.38,steel);
    box(0,y+.42*(y<1?1:-1),-2.05,4.29,.12,.24,black);
  }
  kit.label('LIFEBOAT   02',0,2.81,-2.03,1.82,.25,0,'#ffca73');
  for (let i=-2;i<=2;i++) {
    box(i*.89,.75,-1.93,.85,.11,.16,i===0?warning:monitor);
    box(i*.89,2.55,-1.93,.82,.03,.16,ice);
  }
  // Amina's radio is on the front edge of the shared pilot console.
  box(0,.43,.67,2.98,.86,.51,dark);
  box(0,.89,.67,3.09,.09,.57,black);
  box(0,.81,.96,3.05,.024,.04,monitor);
  for (let i=-5;i<=5;i++) {
    const x = i*.255;
    box(x,.962,.7,.235,.055,.4,steel);
    for (let j=0;j<4;j++) box(x,.997,.59+j*.072,.155,.02,.041,(i+j)%4 ? monitor : amber);
  }
  box(-.52,.98,.48,.7,.15,.19,orange);
  box(-.52,1.07,.48,.53,.04,.175,steel);
  kit.shade(-.5,0,.9,.53);
  kit.shade(.54,-.32,.94,.6);
  kit.glow(-.53,1.04,.49,.88,.21);
  const radio = schoolRadio(kit);
  const display = cabinDisplay(kit);
  kit.finish();
  scene.add(new T.HemisphereLight(0xb3dcff,0x547796,.82));
  const rim = new T.DirectionalLight(0x86ddff,2.25);
  rim.position.set(-2,2,-4);
  const key = new T.PointLight(0xffb570,12,5);
  key.position.set(1,2.4,1.6);
  const fill = new T.PointLight(0x85eaff,3.2,3);
  fill.position.set(-1.25,1.58,1);
  const alarm = new T.PointLight(0xff3616,0,5);
  alarm.position.set(-1.3,1.6,-1.3);
  const bounce = new T.PointLight(0xffdfc2,1.29,1.7);
  bounce.position.set(-.22,1.63,.9);
  scene.add(key,fill,alarm,rim,bounce);
  let amina,hale;
  const ready = Promise.all([
    loadActor(scene,'schoolchild-amina',-.49,.04,1.55),
    loadActor(scene,'station-pilot',.54,-.31,1.81),
  ]).then(actors => { [amina,hale] = actors; });

  function frame(camera,cut,time,role) {
    const [start,end,subject] = cut;
    const age = time-start, u = age/(end-start);
    const launched = time >= 758;
    const danger = time > 225 && time < 730;
    radio(time,role);
    const tapping = subject === 'knock' || time >= 564 && time < 568;
    const waving = subject === 'wave';
    const lookingOut = subject === 'window';
    const switching = subject === 'light';
    const gesture = switching ? 'interact' : tapping ? 'interact' : waving ? 'wave' : lookingOut ? 'point' :
      role === 'A' ? 'talk' : danger ? 'think' : 'idle';
    const glance = T.MathUtils.smoothstep(u,.15,.68);
    const listen = subject === 'pair' && !tapping;
    const contact = tapping ? time-(time<600?565.1:649.1) : time-837.3;
    const tap = Math.max(...(tapping?(time<600?taps:reply):[0]).map(at=>Math.exp(-((contact-at)**2)/.009)));
    const girl = amina(gesture,tapping || switching ? .63+.23*tap : age,
      lookingOut ? Math.PI-.32 : tapping ? 0 : .4,
      tapping ? .31 : listen ? -.18*glance : .02,
      listen ? .67*glance : -.08,danger);
    const pilot = hale(role === 'H' ? 'talk' : 'idle',age,lookingOut ? -2.51 : -.62,
      listen ? .24 : .09,listen ? -.4*glance : 0,danger);
    const focus = girl.clone().lerp(pilot,.5);
    const reverse = [124,214,375,509,603,721].includes(start);
    const eye = reverse ? V(1.72-u*.55,1.71,1.75+.41*u) : V(-.47+u*.45,1.46,2.32-u*.49);
    focus.y -= .055;
    camera.fov = 42;
    display(time);
    if (subject === 'checklist' || subject === 'air') {
      focus.set(.74,1.04,.705);
      eye.set(.665+.08*u,1.96-.07*u,1.01);
      camera.fov = 35;
    } else if (subject === 'amina' || waving) {
      focus.copy(girl).add(V(.07,-.08,0));
      const side = [168,225,389,552,673,779].includes(start);
      eye.copy(girl).add(side ? V(.87-u*.17,.08,.87-u*.13) : V(.29-u*.24,.085,1.07-u*.18));
      focus.y += .072;
      camera.fov = waving ? 50 : 37;
    } else if (subject === 'hale') {
      focus.copy(pilot).add(V(-.08,-.07,0));
      eye.copy(pilot).add([296,346,497,705,825].includes(start)
        ? V(-.99+.19*u,.12,.89-u*.11) : V(-.59+.32*u,.055,1.23-.28*u));
      focus.y += .075;
      camera.fov = 36;
    } else if (subject === 'cup') {
      focus.set(-.038,1.19,.703);
      eye.set(.16-.13*u,1.57+.16*u,1.17-.17*u);
      camera.fov = 32;
    } else if (subject === 'receiver' || tapping || switching) {
      focus.set(-.51,1.09,.42);
      eye.set(-1.14+.27*u,1.49,1.11);
      camera.fov = 36;
    } else if (lookingOut) {
      eye.set(-1.56+.37*u,1.46,1.64-u*.42);
      focus.set(.02,1.65,-1.2);
      camera.fov = 51;
    }
    alarm.intensity = danger ? 5+4*Math.sin(time*4.3) : 0;
    warning.color.setHex(time < 715 ? 0xff3814 : 0x54ffd8);
    planet.position.set(launched ? 34+u*6 : 112,9,-104);
    key.intensity = launched ? 10 : danger ? 4 : 7;
    fill.intensity = danger ? 1.3 : 2.2;
    bounce.intensity = launched ? 1.9 : 1.15;
    camera.position.copy(eye);
    camera.lookAt(focus);
    if (time > 759 && time < 762) camera.rotateZ(.015*Math.sin(time*32));
    camera.updateProjectionMatrix();
    return lookingOut ? 0 : eye.distanceTo(focus);
  }
  return {scene,ready,frame};
}
