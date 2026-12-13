import * as T from 'three';
import {crossing} from './crossing.js';
import {passage} from './passage.js';
import {oreLock,oreCuts} from './ore-lock.js';
import {galleryProps,recorder,uplink,shutoffs} from './keepsakes.js';
import {sunlight} from './saturn.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {approach} from '../last-orbit/approach.js';
import {buildHold, V} from '../last-orbit/hold.js';
import {buildMedical} from '../last-orbit/medical.js';
import {buildGarden} from '../last-orbit/hydroponics.js';
import {buildArray} from '../last-orbit/array.js';
import {buildReaver} from '../last-orbit/reaver-mesh.js';
import {addCups, createAccents, escapeBurn, releaseIce, returningBoats, insert} from './accents.js';
import {photography} from './photography.js';
import {lifeboat, cabinCuts} from './lifeboat.js';
import {cast} from '../last-orbit/collision.js';

const builders = {hold: buildHold, medical: buildMedical, garden: buildGarden, array: buildArray};
const offsets = {
  trail: [1.25,1.85,4.3], lead: [-1.5,1.55,-3.7], profile: [2.7,1.55,-.8],
  wide: [-3.7,3.1,5.8], close: [-.92,1.64,-1.75], window: [-2.1,1.8,1.6],
  return: [-1,1.75,-3], valve: [0,2.3,2.8], aisle: [-.65,1.85,1.8],
  portside: [-1.7,1.6,-1.2], overhead: [4,-2,2],
  creature: [4,2.4,-6], port: [0,1.85,1.2], departure: [0,0,0],
};
const smooth = x => x*x*(3-2*x);
const emptyKeys = new Set();

export function createStage(canvas) {
  const renderer = new T.WebGLRenderer({canvas, antialias:true, powerPreference:'high-performance'});
  renderer.autoClear = false;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  const camera = new T.PerspectiveCamera(53, 1, .045, 380);
  const opener = approach();
  sunlight(opener.planet);
  const lens = photography(renderer);
  const cabin = lifeboat();
  const ore = oreLock();
  const lure = passage(true);
  const interludes = {lure,passage:passage(false),crossing:crossing()};
  const reactions = {
    lure:[[0,4.8,'amina'],[25.5,29.5,'amina']],
    crossing:[[6,9.7,'amina'],[13,17.6,'pair'],[47.4,51.6,'amina']],
  };
  const accents = createAccents();
  const sets = new Map();
  const rescuer = new T.Group();
  const suit = new T.Group();
  rescuer.add(suit);
  suit.rotation.y = Math.PI;
  const light = new T.PointLight(0xa8defe, 34, 13);
  const reaverLight = new T.PointLight(0xff854c, 58, 13);
  const reaver = buildReaver();
  const second = buildReaver();
  second.root.scale.setScalar(.72);
  // Capture the actual surroundings from the suit for the gold visor.
  // Keep a single probe and refresh at cuts, never six extra passes per frame.
  const mirror = new T.WebGLCubeRenderTarget(128,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
  const probe = new T.CubeCamera(.06,340,mirror);
  let visor, lastMirror;
  function reflection(scene,mark) {
    if (!visor || mark === lastMirror || !rescuer.visible) return;
    lastMirror=mark;
    probe.position.copy(rescuer.position).add(V(0,1.61,0));
    rescuer.visible=false;
    probe.update(renderer,scene);
    rescuer.visible=true;
  }
  const ready = new GLTFLoader().loadAsync('/games-3d/character/api/characters/orbital-rescuer/glb').then(gltf => {
    suit.add(gltf.scene);
    gltf.scene.traverse(part=>{
      if (part.material?.name !== 'part_helmet_eva_visor') return;
      visor=part.material;
      visor.roughness=.112;
      visor.metalness=.86;
      visor.envMap=mirror.texture;
      visor.envMapIntensity=2.5;
      visor.color.setHex(0xffce91);
    });
    gltf.scene.traverse(node => { if (node.isSkinnedMesh) node.frustumCulled = false; });
    const mixer = new T.AnimationMixer(gltf.scene);
    return {mixer, clips: new Map(gltf.animations.map(clip => [clip.name, mixer.clipAction(clip)]))};
  });
  let castRig, action;
  const loaded = Promise.all([ready,cabin.ready,ore.ready,lure.ready]).then(([rig]) => { castRig = rig; });
  let previousSet, lastTime;

  function load(name) {
    if (!sets.has(name)) {
      const scene = new T.Scene();
      const level = builders[name](scene);
      if (name === 'hold') addCups(scene);
      if (level.sky || level.planet) sunlight(level.sky || level.planet);
      for (const supply of level.supplies) {
        supply.frame.visible = false;
        supply.b.disabled = true;
      }
      const prop = {hold:galleryProps, medical:recorder, garden:shutoffs, array:uplink}[name]?.(scene);
      sets.set(name, {scene, level, prop, fog:scene.fog, planet:level.sky?.position.clone()});
    }
    return sets.get(name);
  }

  function draw(chapter, shot, local, dt, activeSpeaker) {
    const width = canvas.clientWidth, height = canvas.clientHeight;
    if (!width || !height) return;
    if (camera.aspect !== width/height || canvas.width !== Math.floor(width * renderer.getPixelRatio())) {
      camera.aspect = width/height;
      renderer.setSize(width, height, false);
    }
    const time = (chapter.mark ?? 0) + local;
    if (!shot) {
      lens.begin();
      opener.draw(renderer, local, camera.aspect);
      lens.expose(time,.24);
      previousSet = null;
      return;
    }
    rescuer.visible=true;
    const interlude = interludes[chapter.set];
    if (interlude) {
      if (previousSet !== interlude) {
        interlude.scene.add(rescuer,reaver.root);
        reaver.root.scale.setScalar(1);
        previousSet = interlude;
      }
      const act=(pose,t)=>{
        const next=castRig.clips.get(pose);
        if (action !== next || !dt) {
          castRig.mixer.stopAllAction();
          action = next.reset().setEffectiveTimeScale(1).play();
        }
        const speed=pose==='walk'?.83:pose==='jump'?.26:1;
        action.time=(t*speed)%action.getClip().duration;
        castRig.mixer.update(0);
      };
      const reaction=reactions[chapter.set]?.find(([a,b])=>local>=a && local<b);
      lens.begin();
      if (reaction) {
        const offset=chapter.set==='lure'?470:594;
        const [a,b,subject]=reaction;
        const distance=cabin.frame(camera,[a+offset,b+offset,subject],local+offset,activeSpeaker);
        renderer.render(cabin.scene,camera);
        lens.expose(local,.5,distance);
      } else {
        const focus=interlude.frame(local,camera,rescuer,reaver,act,dt);
        reflection(interlude.scene,chapter.set+Math.floor(local/10));
        renderer.render(interlude.scene,camera);
        lens.expose(local,chapter.set==='crossing'?.21:-.4,focus);
      }
      return;
    }
    const set = load(chapter.set);
    const {scene, level} = set;
    scene.fog = set.fog;
    set.prop?.(time);
    if (set.planet) level.sky.position.copy(set.planet);
    const cut = previousSet !== set || dt === 0 || local < lastTime || local-lastTime > .5;
    if (previousSet !== set) scene.add(rescuer, reaver.root, second.root, light, reaverLight, accents.root);
    previousSet = set;
    lastTime = local;
    const u = T.MathUtils.clamp((local-shot.in)/shot.duration, 0, 1);
    const age = local-shot.in;
    const from = V(...shot.from), to = V(...shot.to);
    const man = rescuer.position;
    const travel = cut ? 0 : dt;
    // Hold the jump until the pane gives, then clear the gap in one push.
    let progress = u;
    if (shot.shatter) progress = T.MathUtils.clamp((age-4.3)/3.8,0,1);
    if (chapter.index === 4 && shot.in === 57) progress = T.MathUtils.clamp((age-7.8)/5.4,0,1);
    if (chapter.index === 5 && shot.pounce) progress = T.MathUtils.clamp((age-.55)/3.2,0,1);
    if (shot.view === 'valve') progress = Math.min(1,age/(shot.stage[0]-1.4));
    man.copy(from).lerp(to, smooth(progress));
    const floating = shot.floating || man.y > .25;
    if (floating) man.y += .10 * Math.sin(age * 2) * Math.sin(u * Math.PI);
    if (chapter.set === 'hold' && shot.stage?.[1] === 3) {
      man.y = T.MathUtils.lerp(from.y, 0, smooth(T.MathUtils.clamp((age-6)/1.7, 0, 1)));
    }
    const facing = to.clone().sub(from);
    rescuer.rotation.set(floating ? -.14 : 0,
      Math.hypot(facing.x,facing.z) > .01 ? Math.atan2(-facing.x,-facing.z) : shot.heading,
      floating ? .16*Math.sin(u*Math.PI) : 0, 'YXZ');
    if (time >= 171 && time < 176) rescuer.rotation.y += 1.15*T.MathUtils.smoothstep(time,171.5,174);
    if (shot.view === 'valve') rescuer.rotation.y = -Math.sign(man.x)*Math.PI/2;
    if (shot.view === 'window') rescuer.rotation.y = -Math.PI/2;
    if (chapter.index === 6 && local < 115) rescuer.rotation.y = .22;
    if (time >= 693 && time < 715) rescuer.rotation.y = -Math.PI/2;
    if (castRig) {
      const travelTime = chapter.index === 4 && shot.in === 57 ? 5.4 : shot.duration;
      const speed = from.distanceTo(to)*6*progress*(1-progress)/travelTime;
      const effect = shot.effect && Math.abs(age-shot.effect[0]) < 2.0;
      let pose = 'idle';
      if (time >= 569 && time < 572) pose = 'interact';
      else if (time >= 718 && time < 723) pose = 'hit';
      else if ((effect && !shot.pounce) || (time >= 703 && time < 715)) pose = 'interact';
      else if (floating && !shot.floating) pose = 'jump';
      else if (!floating && speed > .17) pose = speed > 1.5 ? 'run' : 'walk';
      else if (activeSpeaker === 'K') pose = 'talk';
      else if (time >= 768 && time < 779) pose = 'wave';
      const next = castRig.clips.get(pose);
      if (next !== action) {
        if (cut) {
          castRig.mixer.stopAllAction();
          next.reset().play();
        } else {
          action?.fadeOut(.22);
          next.reset().fadeIn(.22).play();
        }
        action = next;
      }
      action.timeScale = pose === 'walk' ? T.MathUtils.clamp(speed/.85,.4,1.7) : 1;
      if (cut) {
        action.stopFading().setEffectiveWeight(1);
        action.time = age % action.getClip().duration;
      }
      // Keep June leaning into the contact until the packet is through.
      const holding = time >= 703 && time < 715;
      if (holding) {
        action.stopFading().setEffectiveWeight(1);
        action.time = (.54+.018*Math.sin(time*5))*action.getClip().duration;
      }
      castRig.mixer.update(holding ? 0 : travel);
    }

    second.root.visible = !!shot.second;
    if (shot.second) {
      second.root.position.set(4 - u*2,12.18,-34 + u*2);
      second.root.rotation.set(0,2.45,Math.PI);
      second.pose(travel,local,'stalk',100,0,true);
    }
    reaver.root.visible = !!shot.enemy;
    reaverLight.visible = reaver.root.visible;
    if (shot.enemy) {
      const [a,b] = shot.enemy.map(p => V(...p));
      const jump = chapter.index === 5 ? (age-1.6)/2.4 : (age-4.1)/2.8;
      const leap = shot.pounce && jump > 0 && jump < 1;
      const progress = shot.pounce ? smooth(T.MathUtils.clamp(jump,0,1)) : smooth(u);
      reaver.root.position.copy(a).lerp(b,progress);
      if (leap) reaver.root.position.y += Math.sin(progress * Math.PI)*2;
      const height = chapter.set === 'hold' ? 28 : 13;
      const roll = T.MathUtils.smoothstep(reaver.root.position.y,height-6,height-1);
      reaver.root.rotation.set(0,Math.atan2(a.x-b.x,a.z-b.z),roll*Math.PI,'YXZ');
      reaver.pose(travel,local,leap?'leap':shot.pounce&&jump<0?'coil':'stalk',100,0,!shot.pounce);
      reaverLight.position.copy(reaver.root.position).add(V(1,1.6,1.4));
    }
    const threat = shot.enemy ? reaver.root.position : null;
    const head = man.clone().add(V(0,1.25,0));
    light.position.copy(head).add(V(0,1.2,1.7));
    light.intensity = time >= 243 && time < 275 ? .6 : 8;
    if (time > 54 && time < 58) {
      light.intensity = 5 + 90*(Math.exp(-35*(time-55.5)**2)+Math.exp(-35*(time-56.52)**2));
    }

    // Rebuild authored state directly from elapsed time, including after a seek.
    const stage = shot.stage && age >= shot.stage[0] ? shot.stage[1] : shot.before;
    const eye = man.clone().add(V(0,1.5,0));
    const updateStep = cut ? .85 : dt;
    if (chapter.set === 'hold') {
      // The winch releases just before the clang, even on a direct seek.
      const drop = chapter.index === 2 ? local - 86.69 : -1;
      if (cut || drop >= 0 && level.cover.suspended) {
        level.cover.reset({released:drop >= 0, height:T.MathUtils.clamp(7.86 - 6*drop,0,7.86)});
      } else if (level.cover.lowering) {
        level.cover.update(dt,{p:eye},threat);
      }
      const breached = chapter.index > 1 || local >= chapter.breachAt;
      for (const panel of level.breakables) {
        panel.disabled = breached;
        panel.mesh.visible = !breached;
      }
      level.update(updateStep, local, stage===3, stage, eye, threat);
    } else if (chapter.set === 'medical') {
      const broken = local >= chapter.shatterAt;
      if (cut) level.reset(broken, stage);
      else if (broken && !level.pane.disabled) level.shatter();
      level.update(updateStep, local, {p:eye, inBay:true, restored:stage!==1}, stage, threat);
    } else {
      level.chapter.update(updateStep, local, stage, {p:eye}, threat, emptyKeys);
      if (chapter.set === 'array') {
        const departure = chapter.index === 6 ? Math.max(0,local-2) : 0;
        const boat = level.frameLifeboat(local,stage >= 4,departure);
        set.burn ??= escapeBurn(boat);
        set.ice ??= releaseIce(boat);
        set.fleet ??= returningBoats(boat);
        set.fleet(time);
        set.ice(time);
        set.burn(departure);
      }
    }

    const offset = V(...offsets[shot.view]);
    const gallery = chapter.set === 'hold' && man.z > 0;
    if (gallery && shot.view !== 'close') offset.multiplyScalar(.84);
    if (shot.view === 'valve') offset.x = -Math.sign(man.x)*2;
    if (shot.view === 'close' && man.x < -1) offset.x = 1.2;
    if (shot.view === 'profile' && man.x > 1) offset.x = -2.5;
    offset.x += .32*Math.sin(u*Math.PI);
    offset.z *= 1-.13*u;
    const focus = shot.view === 'creature' ? reaver.root.position.clone().add(V(0,.2,0)) : head.clone();
    let eyePoint = (shot.view === 'creature' ? focus : man).clone().add(offset);
    if (shot.view === 'creature' && chapter.index === 2 && !shot.pounce) {
      // Stay below the crane truss while the Reaver peels off the ceiling.
      eyePoint.copy(focus).add(V(2.8-u*2,-4.2,5.2));
    }
    if (shot.view === 'valve') focus.add(V(Math.sign(man.x)*.85,.75,-.3));
    if (shot.view === 'close') focus.y += .19;
    if (shot.view === 'window') focus.copy(man).add(V(2.5,1.55,-1));
    if (chapter.index === 2 && shot.in === 0) {
      eyePoint.set(-4.7-u*2,2.73+u*1.5,-1.25);
      focus.copy(head).add(V(.1,-.28,-.3));
    }
    if (chapter.index === 2 && local >= 84 && local < 88.4) {
      focus.copy(level.cover.target);
      eyePoint.set(6,6-(local-84)*.5,-16);
    } else if (shot.view === 'port') {
      eyePoint = V(0,2.7,-56.8-.41*u);
      focus.set(-4,3.2,-74);
    } else if (shot.view === 'departure') {
      const departure = Math.max(0,local-2);
      focus.set(-4-departure*.48,3.2+departure*.17,-74-departure*1.8);
      // Look out along the escape path, with the planet behind the boat.
      const side = shot.credits || local > 65 ? 1 : -1;
      const pullback = shot.credits ? 22*u*u : 0;
      eyePoint.copy(focus).add(V(side*(7+u*4),3-u*2,11+u*6+pullback));
      // Keep Saturn distant as the tracking camera leaves the interior set.
      const sight = focus.clone().sub(eyePoint).normalize();
      const right = sight.clone().cross(camera.up).normalize();
      level.sky.position.copy(eyePoint).addScaledVector(sight,105)
        .addScaledVector(right,side*(39+u*8));
      level.sky.position.y += 15;
      scene.fog = null;
    } else if (shot.view === 'wide') {
      focus.y += gallery ? .45 : 1.25;
      focus.z -= gallery ? 1.1 : 2.3;
    }
    // Reverse angles reveal how much room remains between the two actors.
    if (threat && ((time >= 577 && time < 580.5) || (time >= 604 && time < 611))) {
      eyePoint.copy(man).add(V(1.34,1.64,-2.6));
      focus.copy(head).lerp(threat,.39);
    }
    if (shot.second && time >= 678 && time < 682) {
      eyePoint.set(.1,6.4,-27);
      focus.copy(threat).lerp(second.root.position,.5);
    }
    if (threat && time >= 715 && time < 721) {
      eyePoint.set(-1.8,4.3,-41.7);
      focus.copy(threat).lerp(head,.32);
    }
    if (gallery) eyePoint.y = Math.min(4.3,eyePoint.y);
    if (chapter.set !== 'hold' && shot.view !== 'departure') eyePoint.y = Math.min(12.5,eyePoint.y);
    if (shot.view !== 'port' && shot.view !== 'departure') {
      const delta = eyePoint.clone().sub(focus);
      const wall = cast(level.solids,focus,delta.clone().normalize(),delta.length(),true);
      if (wall && wall.d > .65) eyePoint.copy(focus).addScaledVector(delta.normalize(),wall.d-.23);
    }
    // Look up the clear central aisle, below the garden's roof beams.
    if (threat && chapter.set === 'garden' && shot.view === 'creature') {
      eyePoint.set(1.1-u*1.8,4.2+u*.7,-20.6+u*2.4);
      focus.copy(threat).add(V(0,-.55+.9*u,0));
    }
    if (time >= 707.9 && time < 709.5) {
      eyePoint.copy(man).add(V(.96,1.64,1.31));
      focus.copy(man).add(V(.43,1.47,.02));
    }
    if (time >= 446 && time < 453) {
      eyePoint.copy(man).add(V(-2.47,1.92,2.54));
      focus.copy(head);
    }
    const insertFov = insert(time,eyePoint,focus);
    if (threat && time >= 718.4 && time < 721) {
      eyePoint.set(5.1,4.9,-42);
      focus.copy(threat);
    }
    camera.position.copy(eyePoint);
    camera.lookAt(focus);
    if (floating) camera.rotateZ(.08*Math.sin(u*Math.PI));
    camera.fov = insertFov ?? (shot.view === 'close' ? 42 : shot.view === 'port' ? 40 : 54);
    if (!insertFov && shot.view === 'creature') camera.fov -= 10*u;
    if (time >= 678 && time < 682) camera.fov = 62;
    accents.root.visible = shot.view !== 'departure';
    accents.update(time,man,camera);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    const cabinCut = cabinCuts.find(([start,end]) => time >= start && time < end);
    const oreCut = oreCuts.find(([start,end]) => time >= start && time < end);
    if (!cabinCut && !oreCut) {
      if (shot.view !== 'departure') reflection(scene,chapter.set+Math.floor(time/45));
      level.reflect(renderer,camera);
    }
    lens.begin();
    let focalDistance = shot.view === 'close' || shot.view === 'creature' || insertFov ?
      eyePoint.distanceTo(focus) : 0;
    if (time >= 866 && time < 869) {
      // Recall the little pilot on the other side of Amina’s card.
      const memory = load('hold');
      memory.prop(126);
      insert(126+(time-866),eyePoint,focus);
      camera.position.copy(eyePoint);
      camera.lookAt(focus);
      camera.fov = 37;
      camera.updateProjectionMatrix();
      focalDistance = eyePoint.distanceTo(focus);
      renderer.render(memory.scene,camera);
    } else if (oreCut) {
      focalDistance = ore.frame(camera,oreCut,time,activeSpeaker);
      renderer.render(ore.scene,camera);
    } else if (cabinCut) {
      focalDistance = cabin.frame(camera,cabinCut,time,activeSpeaker);
      renderer.render(cabin.scene,camera);
    } else {
      renderer.render(scene,camera);
    }
    lens.expose(time,cabinCut || shot.view === 'departure' ? .52 : -.18, focalDistance);
  }

  return {draw, loaded, prepare: chapter => builders[chapter.set] && load(chapter.set)};
}
