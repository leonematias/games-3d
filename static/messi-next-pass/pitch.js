import * as T from 'three';
import {createPitch} from '../soccer/pitch.js';
import {buildPlayer, repaintPlayer, posePlayer, loadPlayers, buildBall} from '../soccer/actors.js';

function fieldTexture(training) {
  const c=document.createElement('canvas');c.width=760;c.height=1160;
  const g=c.getContext('2d');
  for(let i=0;i<12;i++){g.fillStyle=training?(i%2?'#ab8957':'#b4915e'):(i%2?'#448353':'#3c794e');g.fillRect(0,i*97,760,98);}
  let seed=643;
  for(let i=0;i<54000;i++){seed=(48271*seed)%2147483647;const x=seed%760;seed=(48271*seed)%2147483647;
    g.fillStyle=i%2?'#efdebb15':'#161f2c16';g.fillRect(x,seed%1160,2,4);}
  g.strokeStyle=training?'#fff1ccba':'#e2e6cde6';g.lineWidth=3;
  g.strokeRect(2,2,756,1156);g.beginPath();g.moveTo(0,580);g.lineTo(760,580);g.stroke();
  g.beginPath();g.arc(380,580,100,0,2*Math.PI);g.stroke();
  for(const sign of [1,-1]){const z=sign===1?2:1158;g.strokeRect(150,z,460,sign*240);g.strokeRect(272,z,216,sign*85);
    g.beginPath();g.arc(380,z+sign*160,3,0,2*Math.PI);g.fillStyle='#e8e3ce';g.fill();}
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t;
}
function block(parent,x,y,z,w,h,d,color){
  const o=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshLambertMaterial({color}));o.position.set(x,y,z);parent.add(o);return o;
}
function goal(scene,z) {
  const sign=Math.sign(z), w=3.66,h=2.44;
  for(const x of [-w,w])block(scene,x,h/2,z,.12,h,.12,'#f6f1db');
  block(scene,0,h,z,2*w,.12,.12,'#fffae9');
  const lines=[];
  const add=(a,b)=>lines.push(...a,...b);
  for(let x=-w;x<=w+.01;x+=w/17){
    add([x,0,z+sign*1.6],[x,h,z+sign*.9]);add([x,h,z+sign*.9],[x,h,z]);
  }
  for(let y=0;y<=h+.01;y+=h/12){const d=1.6-.7*y/h;add([-w,y,z+sign*d],[w,y,z+sign*d]);
    for(const x of [-w,w])add([x,y,z],[x,y,z+sign*d]);}
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(lines,3));
  scene.add(new T.LineSegments(geo,new T.LineBasicMaterial({color:'#f9f6dc',transparent:true,opacity:.55})));
}
export async function pitch(canvas) {
  const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(1.5,devicePixelRatio));
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(52,1,.1,150);
  scene.background=new T.Color('#a9cfd4');scene.fog=new T.Fog('#b1cccc',42,115);
  scene.add(new T.HemisphereLight('#fff8e1','#8aa685',2));
  const sun=new T.DirectionalLight('#ffe4b7',2.25);sun.position.set(-9,18,10);scene.add(sun);
  const town=new T.Group();scene.add(town);
  const apr=block(town,0,-.16,0,160,.2,145,'#65896b');
  const grass=fieldTexture(false),dust=fieldTexture(true);
  const ground=new T.Mesh(new T.PlaneGeometry(38,58),new T.MeshLambertMaterial({map:grass}));ground.rotation.x=-Math.PI/2;town.add(ground);
  goal(town,-29);goal(town,29);
  let stadium,previousGoals=0;
  for(let i=0;i<18;i++){
    const x=(i-8.5)*4.2,h=2+(i*7%4)*.6,z=-35-(i%3)*.7;
    block(town,x,h/2,z,4,h,5,['#be8e66','#d8ae80','#b8a889'][i%3]);
    block(town,x,h+.07,z,4.3,.15,5.3,'#855f48');
    for(const dx of [-1.1,1.1])block(town,x+dx,h*.55,z+2.52,.78,.85,.05,'#517278');
  }
  const offsideLine=block(scene,0,.04,0,38,.026,.16,'#f1c14c');
  const flag=document.createElement('span');flag.className='offside-flag';flag.textContent='⚑ Offside';canvas.parentElement.append(flag);
  function offside(z){
    flag.hidden=z===null;offsideLine.visible=z!==null;
    if(z!==null)offsideLine.position.z=z;
  }
  const ball=buildBall();scene.add(ball);
  const ring=new T.Mesh(new T.RingGeometry(.67,.78,40),new T.MeshBasicMaterial({color:'#ffe09a',side:T.DoubleSide}));
  ring.rotation.x=-Math.PI/2;scene.add(ring);
  const actors=[],shadows=[];
  const shadowGeo=new T.CircleGeometry(.6,20),shadowMat=new T.MeshBasicMaterial({color:'#183d32',transparent:true,opacity:.32,depthWrite:false});
  await loadPlayers();
  const label=document.createElement('span');label.className='pitch-label';canvas.parentElement.append(label);
  function setup(match,page,groundType){
    offside(null);
    town.visible=!groundType && (page<=1||page===4);
    if(!town.visible){
      if(!stadium){stadium=createPitch({showAds:false});scene.add(stadium.group);}
      stadium.setEnds(match.players[0].kit,match.players.find(p=>p.id==='kai').kit);
      stadium.setAtmosphere(groundType ? ({stadium:0,knockout:1,final:2})[groundType] : page===8?2:0,'book',match.awayName.toUpperCase());
    }
    if(stadium)stadium.group.visible=!town.visible;
    previousGoals=match.scoreHome+match.scoreAway;
    ground.material.map=page===0?dust:grass;apr.material.color.set(page===0?'#ac936e':'#65896b');
    scene.background.set(!groundType && page<=1?'#e6ceb1':'#a7cbd4');
    match.players.forEach((p,i)=>{
      if(!actors[i]){
        actors.push(buildPlayer(p));scene.add(actors[i].root);
        actors[i].leftThigh=actors[i].model.getObjectByName('mixamorigLeftUpLeg');
        const s=new T.Mesh(shadowGeo,shadowMat);s.rotation.x=-Math.PI/2;scene.add(s);shadows.push(s);
      } else repaintPlayer(actors[i],p);
      actors[i].root.scale.setScalar(groundType?1:page===0?.76:page===1?.87:1);
    });
  }
  const projected=new T.Vector3(),target=new T.Vector3(),eye=new T.Vector3();
  let width=0,height=0;
  function draw(match,dt,live,snap=false,keeperView=false){
    const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
    if(w!==width||h!==height){
      renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();width=w;height=h;
    }
    const leo=match.players[0],b=match.ball,focus=live?leo:b;
    const yaw=live?leo.yaw:0;
    const mate=match.players[1];
    const spread=Math.min(17,Math.abs(mate.x-focus.x));
    const dist=live?Math.max(9,9/camera.aspect):Math.max(11,(spread*.68+8)/camera.aspect);
    target.set(live?focus.x:focus.x+(mate.x-focus.x)*.28,.4,focus.z);
    eye.set(target.x+Math.sin(yaw)*dist,live?8.5:10.5,target.z+Math.cos(yaw)*dist);
    const blend=snap||!live?1:1-Math.exp(-8*dt);
    camera.position.lerp(eye,blend);
    camera.lookAt(target.x-Math.sin(yaw)*2,1.1,target.z-Math.cos(yaw)*2);
    match.players.forEach((p,i)=>{
      posePlayer(actors[i],p,match.time,dt);
      if(p.thighLift && actors[i].leftThigh)actors[i].leftThigh.rotateX(-.85*p.thighLift);
      shadows[i].position.set(p.x,.018,p.z);shadows[i].scale.set(1,.7,1);
    });
    ball.position.set(b.x,b.y,b.z);ball.rotation.x+=dt*(Math.hypot(b.vx,b.vz)+leo.speed);
    const selected=keeperView ? match.players.find(p=>p.id==='goro') : leo;
    ring.position.set(selected.x,.027,selected.z);
    const namedPlayer=keeperView ? selected : mate;
    projected.set(namedPlayer.x,2.2,namedPlayer.z).project(camera);
    label.hidden=projected.z>1 || Math.abs(projected.x)>.88 || Math.abs(projected.y)>.78 || !!match.penalty;
    if(!label.hidden){label.textContent=namedPlayer.name;label.style.left=(50+projected.x*50)+'%';label.style.top=(50-projected.y*50)+'%';}
    if(stadium?.group.visible){
      const goals=match.scoreHome+match.scoreAway;
      if(goals>previousGoals){stadium.hitNet(b);stadium.cheer(Math.sign(b.z));}
      previousGoals=goals;stadium.update(dt);
    }
    renderer.render(scene,camera);
  }
  return {setup,draw,offside};
}
