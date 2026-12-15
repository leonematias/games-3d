import {lastSight} from './last-sight.js';
import {suitSounds} from './armor-audio.js';
import {orbitalApproach} from './vesper.js';
import {passengers} from './passengers.js';
import {landing} from './landing.js';
import {cabin} from './cabin.js';
import {createTracks} from './tracks.js';
import * as THREE from 'three';
import {createEvacuation} from '../evacuation.js';
import {createBlastEffects} from '../blast-effects.js';
import {createSwarm} from '../swarm.js';
import {animate,holdContact,lost} from './battle.js';
import {specialize,poseBrood} from './broods.js';
import {lens,atmosphere,firestorm} from './photography.js';
import {textures,dressWall} from './outpost.js';
import {suitUp,ageMetal} from './wardrobe.js';
import {rubble} from './basin.js';
import {edit} from './edit.js';

const V=THREE.Vector3,smooth=THREE.MathUtils.smoothstep;
export async function createFilm(g,team,reaver){
  const {world,scene,camera,renderer,actors,enemies,sounds,fx}=g;
  const fort=world.colony,y=fort.floor,d=fort.deck;
  const [sky,soil,deck]=await textures();
  const foley=suitSounds(g);
  suitUp(team,g.environment,sky,foley);ageMetal(fort);
  rubble(world,soil);
  const night={value:0},tracks=createTracks(scene,world,night);
  // Once the shuttle has left the ground its landing light can illuminate
  // the plume. A light under the hidden blast group would invalidate every
  // lit material in the fort on the exact frame the group becomes visible.
  const landingLight=new THREE.PointLight(0xb2e6ff,0,19,1.6);
  const wall=dressWall(scene,world,deck),air=atmosphere(scene,world,sky,soil,night,landingLight);
  const grade=lens(renderer,scene,y,night);
  function battlefield(effect){
    // Reuse the film light so a cast never changes the shader light count.
    if(effect?.field.visible){
      key.color.setHex(0xaa67ff);key.distance=17;key.intensity=effect.watts;
      key.position.copy(effect.field.position);
    }
    grade(scene,camera,0,g.state.time,0,1,true,effect);
    if(effect?.field.visible){key.color.setHex(0x8accff);key.distance=6;key.intensity=0;}
  }
  const weather=(t,stage)=>{
    air(t,stage);tracks.reset();tracks.group(enemies,t);wall(t,stage);
  };
  const departure=createEvacuation(fort,camera,sounds,scene,world,enemies);
  const eyes=lastSight(camera,world.terrain);
  const fire=firestorm(departure.surfaceBlast,departure.orbit,y,landingLight);
  const blasts=createBlastEffects(scene,world.terrain,world.glow);
  const extras=new THREE.Group();scene.add(extras);
  const wave=createSwarm(extras,320);
  const army=Array.from({length:320},(_,i)=>{
    const e=wave.make(i%4?'small':'medium',i);e.active=true;return e;
  });
  const monsters=['small','boss','medium'].map((type,i)=>{
    const e=actors.spawnEnemy(type,i);extras.add(e.root);
    if(type==='boss')specialize(e,null);
    e.play(type==='boss'?'walk':'run');return e;
  });
  const seats=cabin();
  const photo=new THREE.Scene(),print=await new THREE.TextureLoader().loadAsync(new URL('./crew.jpg',import.meta.url).href);
  print.colorSpace=THREE.SRGBColorSpace;
  const paper=new THREE.Mesh(new THREE.PlaneGeometry(3.2,1.8),new THREE.MeshStandardMaterial({map:print,roughness:.54}));
  const border=new THREE.Mesh(new THREE.BoxGeometry(3.32,2,.025),new THREE.MeshStandardMaterial({color:0xe9dbbd}));
  border.position.set(0,-.044,-.015);photo.add(paper,border);
  const tile=new THREE.Mesh(new THREE.BoxGeometry(65,32,.25),new THREE.MeshStandardMaterial({color:0x223746,metalness:.5}));
  tile.position.z=-.22;photo.add(tile,new THREE.HemisphereLight(0xb3dfff,0xd5915c,1.1));
  const lamp=new THREE.PointLight(0xffd9a0,12,8);photo.add(lamp);
  const locator=new THREE.Sprite(new THREE.SpriteMaterial({map:world.glow,color:0x6afaff,blending:THREE.AdditiveBlending,depthWrite:false}));
  locator.position.copy(fort.intel);locator.position.y+=2.2;scene.add(locator);locator.visible=false;
  const key=new THREE.PointLight(0x8accff,0,6);scene.add(key);
  let set=scene,cam=camera,focus=10,time=0,flash=0,fade=1,evacTime=0;
  function frame(pos,at,fov=40,roll=0){
    camera.position.set(...pos);camera.lookAt(...at);camera.rotateZ(roll);
    focus=camera.position.distanceTo(new V(...at));camera.fov=fov;camera.updateProjectionMatrix();
  }
  const orbit=orbitalApproach(fort,departure,world.glow);
  const riders=passengers(team,seats,scene),arrival=landing(g,team,soil,frame,key,foley);
  let inbound=false;
  function leaveIntro(){
    if(!inbound)return;
    riders.exit();arrival.clear();inbound=false;
    set=scene;cam=camera;
  }
  function portrait(index,u,wide=1){
    const s=team[index],p=s.head.getWorldPosition(new V());
    const a=index===1?2.45+u*.4:index===4&&s.soldier.position.y<d?2.56-u*.44:s.soldier.rotation.y-.78+u*.47;
    const r=(1.46-.31*u)*wide;
    frame([p.x+Math.sin(a)*r,p.y-.12+.2*u,p.z+Math.cos(a)*r],[p.x,p.y+.026,p.z],33);
    key.position.set(p.x+1.15,p.y+.42,p.z+.65);key.intensity=4;
  }
  function insert(u,final=false){
    set=photo;lamp.position.set(-1.7+2*u,1.2,2.3);lamp.intensity=final?6:13;
    frame([-.52+u*.45,.34-u*.29,final?1.7+1.7*u:3.6-u*.94],[0,0,0],43,.095-.075*u);
  }
  const titanX=-9; // Clear the raised causeway down the center of the approach.
  function swarm(t,count,axis=0){
    for(let i=0;i<count;i++){
      const p=army[i].root,x=(i*37%81)-40,z=-27-((i*31+180-t*4)%42);
      // Leave the Behemoth room to move and keep the lens clear of extras.
      const lane=!axis&&z>-47&&x>titanX-10&&x<titanX+5?x+(x<titanX?-11:6):x;
      p.position.set(axis?x:lane,0,axis?-58+z+20:z);p.position.y=world.terrain.heightAt(p.position.x,p.position.z);
      p.rotation.y=Math.PI;
    }
    wave.draw(army.slice(0,count),t);tracks.group(army,t,count,true);
  }
  function creature(index,x,z,rotation,dt,height){
    const e=monsters[index];e.root.visible=true;
    e.root.position.set(x,height??world.terrain.heightAt(x,z),z);
    e.root.rotation.y=rotation;e.mixer.update(dt);
    if(height==null)e.ground(world.terrain);
  }
  function beacon(){
    const s=team[4];
    s.soldier.position.set(-9,y,-4);s.soldier.rotation.y=-2.35;
    animate(s,'interact');fort.beacon.color.setHex(0x62fafa);
    locator.visible=true;
  }
  function reset(i){
    leaveIntro();
    reaver.reset();extras.visible=false;key.intensity=0;
    wave.draw([],0);blasts.update(4);
    camera.fov=70;camera.updateProjectionMatrix();weather(0,i);
    if(i===4)beacon();else locator.visible=false;
    if(i>=2)fort.tankBank.visible=false;
    if(i===5){
      team[4].soldier.position.set(-9,y,-4);team[9].soldier.position.set(4,y,6);
    }
  }
  function begin(i){
    leaveIntro();inbound=i===0;
    reaver.reset();set=scene;cam=camera;time=0;fade=0;
    extras.visible=true;
    for(const m of monsters)m.root.visible=false;
    for(const s of team){
      s.soldier.rotation.x=0;
      if(s.hp>0)animate(s,'aim');
      s.bar.visible=false;
    }
    if(i<=1){team[4].soldier.rotation.y=2.55;animate(team[4],i===0?'aim':'look_around');}
    if(i===2){
      team[1].soldier.position.copy(team[1].home);team[1].soldier.rotation.y=team[1].homeYaw;
      animate(team[1],'look_around');
    }
    if(i===4){fort.beacon.color.setHex(0x142326);animate(team[4],'point');}
    if(i===5){
      beacon();team[9].soldier.position.set(4,y,6);team[9].soldier.rotation.y=1.57;
      animate(team[9],'shoot');
    }
    if(i===6){extras.visible=false;fort.ship.visible=true;}
  }
  function shoot(i,t,last,casualty){
    const dt=t-last,hit=a=>last<a&&t>=a;
    set=scene;cam=camera;time=t;flash=0;key.intensity=0;
    fade=Math.min(smooth(t,0,.58),1-smooth(t,edit[i].length-.55,edit[i].length));
    const stage=i===2&&t<4.9?1:i;
    air(t+i*23,stage);wall(t,stage);
    tracks.reset();world.update(g.player,dt,t);
    if(i===4||i===5)holdContact(team[4],t);
    for(const s of team){
      s.suit.restore();s.mixer.update(dt);
      if(i!==0)s.ready(dt,{station:s.index<4&&s.pivot.visible&&!s.disabled});
    }
    for(const m of monsters)m.root.visible=false;
    wave.draw([],t);
    blasts.update(dt);fx.update(dt,world.terrain);
    function impact(at,index){
      if(!team[index].hp)return;
      if(hit(at)){
        const p=team[index].soldier.position.clone();p.y+=.8;
        blasts.burst(p);sounds.explosion();casualty(index);
      }
      if(t>=at)flash+=Math.exp(-(t-at)*8);
    }
    if(i===0){
      if(t<19){
        const view=orbit(t,camera.aspect);
        set=view.scene;cam=view.camera;focus=view.focus;
      }else if(t<45){
        set=seats;riders.perform(t,frame);
        if(camera.fov>60)focus=2.08;
      }else{
        riders.exit();arrival.draw(t,dt);
        // Match the scout that leads the first playable wave to the tide.
        if(t>=143.7&&t<148.6){
          const u=smooth(t,145.6,148.6),z=-120+(t-143.7)*2.18;
          const ground=world.terrain.heightAt(0,z);
          reaver.stage(0,ground,z,Math.PI,dt,t,'stalk');
          if(t>=145.6){
            key.position.set(-3,ground+4,z+2);key.intensity=28;
            frame([5.9-u*4.9,ground+.78,z+5.1],[0,ground+1.36,z+1.13],36,-.045);
            if(hit(146.1))reaver.cry('growl');
          }
        }else if(hit(148.6))reaver.reset();
        if(t>=166.95)fade=1;
        if(t>74.65&&t<75.35)fade=smooth(Math.abs(t-75),0,.35);
        if(t>77.6&&t<78.4)fade=smooth(Math.abs(t-78),0,.4);
      }
    }else if(i===1){
      if(t<4.3)portrait(4,t/4.3);
      else if(t<11.2)insert((t-4.3)/6.9);
      else if(t<13.7)portrait(4,(t-11.2)/2.5,1.35);
      else{swarm(t,255,1);frame([11+t*.28,d+3,-60],[0,y+1,-81],52,.04);if(hit(14))sounds.siren();}
    }else if(i===2){
      impact(4.9,1);impact(5.23,5);
      if(hit(4.9)){fort.tankBank.visible=false;blasts.burst(new V(15,d,-10));}
      if(hit(5.3))sounds.floodSurge();
      if(t<2.9)portrait(1,t/3,1.1);
      else if(t<6)frame([1-t*.36,d+5.5,-4],[17,d,-2],53,.045+flash*.075);
      else if(t<9.3)frame([14+(t-6)*.5,d+1.3,2],[19,d+.4,5],34);
      else if(t<12.8)portrait(4,(t-9.3)/3.5);
      else frame([25-(t-12.8)*.4,d+1.62,11.5],[21.08,d+1.33,7],38,-.05);
    }else if(i===3){
      for(const [n,k] of lost[3].entries())impact(.24+n*.49,k);
      if(t<4)frame([-10,d+4,9+t],[-19,d+.3,0],53,.045);
      else if(t<10)frame([-15,d+2.35,7-(t-4)*1.6],[-19.5,d+.4,4-(t-4)*1.27],42);
      else if(t<13)portrait(4,(t-10)/3);
      else{
        const u=smooth(t,13,15.6),z=49-10*u;
        const floor=world.terrain.heightAt(0,z);
        reaver.stage(0,floor,z,0,dt,t,t<15.5?'stalk':'coil');
        key.position.set(3,floor+4,z-2);key.intensity=34;
        frame([5.6-4*u,floor+1.05,z-6.8+2*u],[0,floor+1.38,z-1.22],35,-.04);
        if(hit(15.45))reaver.cry('growl');
      }
    }else if(i===4){
      for(const [n,k] of lost[4].entries())impact(.45+n*.65,k);
      if(t<4.7)frame([32-t*2,y+33-t*3,31],[0,d,0],54,-.11);
      else if(t<8.3)portrait(4,(t-4.7)/3.6);
      else if(t<12.7){
        const u=smooth(t,8.3,12.7);
        frame([-3.89-u*.74,y+4.02-u*1.13,-8.38+u*.86],[-10,y+2.65-u*.13,-5],46);
      }else if(t<16){
        beacon();locator.scale.setScalar(1.46+.35*Math.sin(t*6));
        frame([-6.67,y+1.91,-5.82],[-9.4,y+1.34,-4.4],40);
      }else{
        swarm(t,260);const z=-42+2*(t-16);
        creature(1,titanX,z,Math.PI,dt);
        const titan=monsters[1];
        titan.cooldown=16.65-t;titan.strikeUntil=t>=16.65?17.42:0;
        poseBrood(titan,t);
        const h=world.terrain.heightAt(titanX,z),u=smooth(t,16,19);
        key.position.set(titanX-4,h+5,z+7);key.intensity=39;
        frame([titanX-6+u*3,h+1.58,z+16.4-1.6*u],[titanX,h+3.64,z+3.6],42,-.04);
        focus=camera.position.distanceTo(monsters[1].hitPoints()[0])-1;
        if(hit(16.1))sounds.growl();
      }
    }else if(i===5){
      fort.arrival(279+Math.min(21,t*4.2)+Math.max(0,t-5));
      locator.scale.setScalar(3+1.4*Math.sin(t*8));
      if(Math.floor(t*1.7)!==Math.floor(last*1.7)&&t<10)sounds.engine(.48,0);
      if(t<3.8)frame([-7,y+1.54,-6+t*.66],[-9.45,y+1.57,-4.2],45);
      else if(t<7.2)frame([13,y+2,12],[0,fort.ship.position.y+1,0],49,-.05);
      else if(t<10){
        creature(2,4,1+Math.min(4.7,(t-7.2)*3),Math.PI,dt,y);
        frame([7,y+1.2,9],[4,y+1,5],40);impact(8.65,9);
      }else if(t<13.2){
        creature(0,-15+(t-10)*1.66,-5,-Math.PI/2,dt,y);
        frame([-9.1,y+1.45,-.15],[-10.1,y+1,-4.4],40);
      }else if(t<19)portrait(4,(t-13.2)/5.8);
      else{frame([-8.2,y+1.9,-.35],[-9,y+1,-4],36);impact(19.12,4);locator.visible=false;}
    }else{
      // Preserve the release and impact landmarks of the original evacuation.
      // Hold orbit for the manifest check, then ride the front along the ground.
      const elapsed=t<3.5?t:t<13?3.5+(t-3.5)*.397:t<23?7.2715+(t-13)*.77:14.9715+(t-23)*.05;
      departure.step(elapsed-evacTime);evacTime=elapsed;
      if(departure.inOrbit){set=departure.orbit;cam=departure.orbitalCamera;focus=22;}
      else if(t<3.5){
        const p=fort.ship.position;frame([p.x+11,p.y+3+t,p.z+13-t*4],[p.x,p.y+1,p.z],49,-.06);
        if(Math.floor(t*2)!==Math.floor(last*2))sounds.engine(.74,0);
      }else{
        const age=elapsed-7.45;
        fire(age);eyes(age,frame);
        flash=1.8*Math.exp(-age*5.5);
        if(age<1.42){
          const u=smooth(age,0,1.42);
          frame([26+u*6,y+32+u*5,52+u*5],[0,y+6+u*4,0],49,-.04+.025*u);
        }else if(age<3.35){
          focus=9;
          flash+=1.7*smooth(age,3.12,3.34);
        }else{
          const u=(age-3.35)/3.05;
          flash=.77*Math.exp(-(age-3.35)*17.);
          scene.fog.density=.004;
          // Pull away along the evacuation road, holding the crown in frame.
          frame([31+u*28,y+17+u*39,-71-u*56],[0,y+18+u*5,-7-u*9],48+u*5,-.03+.045*u);
        }
      }
      if(t>=3.5&&t<5.9){
        const craft=departure.craft;
        cam.position.copy(craft.position).add(new V(6,2.7,7));cam.lookAt(craft.position);
      }
      if(t>=10.35&&t<13.44){
        set=seats;cam=camera;
        const u=smooth(t,10.35,13.44);
        frame([.03-.14*u,1.42-.12*u,4.06-.61*u],[0,1.21,.59],65,.009-.021*u);
        focus=3.1;
      }
      if(t>26){cam=camera;insert((t-26)/6,true);}
    }
    if(extras.visible){
      tracks.group(monsters,t);
      if(reaver.actor.root.visible)tracks.group([reaver.actor],t);
    }
  }
  // Draw through the same HDR target as the films. The normal scene warmup
  // targets the canvas and does not cover these shader variants.
  function prime(){
    const position=camera.position.clone(),rotation=camera.quaternion.clone(),fov=camera.fov;
    const fog=scene.fog.density;
    riders.perform(20,frame);
    grade(seats,camera,2,20,0,0);
    riders.exit();
    arrival.draw(83,0);
    grade(scene,camera,focus,83,0,0);
    arrival.clear();key.intensity=0;
    scene.fog.density=fog;
    const draw=(stage,view)=>grade(stage,view,12,0,0,0);
    const approach=orbit(1,camera.aspect);
    draw(approach.scene,approach.camera);
    frame([.4,.4,3.4],[0,0,0],43);draw(photo,camera);
    fort.arrival(305);weather(0,6);
    frame([11,y+5.4,3.4],[0,y+1,0],49);draw(scene,camera);
    fort.arrival(0);
    eyes(2,frame);draw(scene,camera);eyes(0,frame);
    departure.prime(draw);
    weather(0,0);scene.fog.density=fog;
    camera.position.copy(position);camera.quaternion.copy(rotation);
    camera.fov=fov;camera.updateProjectionMatrix();
  }
  function render(){grade(set,cam,focus,time,flash,fade);}
  return {begin,prime,shoot,render,reset,weather,battlefield,blasts,frame,deck,soil,grade,
    direct:(t,flash)=>grade(scene,camera,focus,t,flash,1)};

}
