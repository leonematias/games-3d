import * as T from 'three';
import {hullKit,V} from '../last-orbit/hold.js';
import {loadActor} from './lifeboat.js';

export const oreCuts = [[854.5,857,'wide'],[863.5,866,'listen'],[869,872.8,'wide'],[881,887.9,'answer']];

// Reveal the source of the last call after June has heard the voice.
export function oreLock() {
  const scene = new T.Scene();
  const {box,finish,dark,steel,black,orange,amber,ice,gold,label,glow,shade} = hullKit(scene,'09');
  scene.background = new T.Color(0x100908);
  scene.fog = new T.FogExp2(0x6a3016,.112);
  box(0,-.15,-2,10,.3,12,dark);
  box(0,3.61,-2,10,.3,12,black);
  box(0,1.8,-5.5,10,4,.35,steel);
  for(const side of [-1,1]) {
    box(3.12*side,1.81,-2,.25,3.62,12,dark);
    box(side*1.14,1.5,-5.1,2.21,3,.33,dark);
    box(side*.08,1.5,-4.91,.07,2.92,.09,amber);
    box(side*.9,1.69,-4.89,1.44,.16,.1,orange);
    for(let i=0;i<7;i++) {
      const z=1-i;
      box(side*2.69,1.46,z,.54,3.55,.21,steel);
      box(side*2.38,1.54,z,.06,.82,.083,i%3?orange:amber);
      box(side*2.2,2.98,z,1.89,.36,.22,dark,side*.69);
      box(side*1.64,.04,z,.15,.06,.91,gold);
    }
  }
  for(let i=0;i<5;i++) {
    box(-2.01+i*.31,3.36,-2,.18,.16,11,i===2?orange:steel);
    box(1.56+i*.13,.76,-1.7,.1,1.5,.14,steel);
  }
  label('ORE LOCK',0,2.44,-4.87,3.28,.56,0,'#ffca83');
  for(let i=0;i<9;i++){
    box(-.64+i*.16,2.95,-4.69,.119,.13,.15,amber);
  }
  for(let i=0;i<3;i++){
    const x=i===0?-1.64:1.48;
    const z=i===2?-3.18:-2.2;
    box(x,.46,z,1,.92,.96,steel);
    for(const h of [.1,.84])box(x,h,z,1.06,.14,1.03,orange);
    for(const dx of [-.39,.39])box(x+dx,.47,z,.09,.95,1.03,black);
    shade(x,z,1.4,1.4);
  }
  // A hard-wired intercom, with the same ice-blue strip as the school radio.
  box(-.63,.63,.31,.5,1.24,.32,orange);
  box(-.63,1.23,.31,.55,.24,.37,dark);
  box(-.63,1.36,.31,.39,.025,.22,ice);
  for(let j=0;j<6;j++)box(-.63,1-j*.044,.48,.38,.022,.035,black);
  glow(-.63,1.37,.31,.83,.26);
  glow(-1.17,2.24,-1.9,2.6,2.6,true);
  shade(.09,-.2,1.1,.62);
  finish();
  const fire = new T.PointLight(0xff6714,18,6);
  fire.position.set(-1.36,2.15,-1.97);
  const rim = new T.DirectionalLight(0xffab60,3.5);
  rim.position.set(1,1,-3);
  const monitor = new T.PointLight(0x76cdff,1.4,2.6);
  monitor.position.set(-.59,1.51,.56);
  const face = new T.PointLight(0xffdfbd,3,2.7);
  face.position.set(.52,1.91,.72);
  scene.add(face,new T.HemisphereLight(0xfce5da,0x624e67,.61),fire,rim,monitor);
  let doctor;
  const ready = loadActor(scene,'field-medic-noor',.1,-.21,1.75).then(actor=>{doctor=actor;});
  function frame(camera,[start,end,view],time,role) {
    const t = time-start, u=t/(end-start);
    const head = doctor(role==='S'?'talk':'idle',t,-.73+.23*u);
    const wide = view==='wide';
    const relieved = view==='answer';
    const eye = wide ? V(-.32-.6*u,1.51,3.13-1.27*u) :
      relieved ? V(-.66+.36*u,1.65,1.45-.34*u) : V(-1.43+.28*u,1.5,.34);
    const target = head.clone().add(wide ? V(.43,-.16,0) : V(-.1,.044,0));
    fire.intensity = 17+2*Math.sin(9*t)+3*Math.sin(19*t);
    monitor.intensity = relieved ? 1.3+1.1*u : 1.18;
    camera.fov = wide ? 36 : 31;
    camera.position.copy(eye);
    camera.lookAt(target);
    camera.updateProjectionMatrix();
    return eye.distanceTo(head);
  }
  return {scene,ready,frame};
}
