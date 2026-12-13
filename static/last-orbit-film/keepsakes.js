import {taps,reply} from './radio.js';
import * as T from 'three';
import {texture} from '../last-orbit/hold.js';

// Crayon marks on a school trip postcard. The reverse is revealed twice,
// once before we know who the doctor is and once at the ore lock.
function drawing(back) {
  return texture(900,600,c=>{
    c.fillStyle='#f7edcd';
    c.fillRect(0,0,900,600);
    c.translate(450,304);
    c.rotate(-.086);
    c.lineCap='round';
    function stroke(color,width,points) {
      c.strokeStyle=color;
      c.lineWidth=width;
      c.beginPath();
      for (const [x,y] of points) c.lineTo(x,y);
      c.stroke();
    }
    function arc(x,y,w,h,color,fill,start=0,end=2*Math.PI) {
      c.beginPath();
      c.ellipse(x,y,w,h,0,start,end);
      if (fill) {c.fillStyle=fill;c.fill();}
      c.strokeStyle=color;c.lineWidth=7;c.stroke();
    }
    const blue='#244989', ink='#323350', red='#bb4d33';
    for(const [x,y] of [[-343,-166],[315,-173],[-270,133],[337,122],[-205,-100],[239,119]]) {
      stroke('#d29121',9,[[x,y-30],[x+18,y+20],[x-24,y-12],[x+26,y-12],[x-18,y+20],[x,y-30]]);
    }
    for(const side of [-1,1]) {
      c.save();
      c.scale(side,1);
      stroke(blue,10,[[95,-27],[140,-70],[315,-96],[283,-44],[243,-24],[270,-26],[230,19],[204,21],[226,24],[203,46],[125,68]]);
      for(let i=0;i<4;i++)stroke('#5e9dc0',6,[[126,i*21-48],[251-i*21,i*25-66]]);
      c.restore();
    }
    arc(0,3,130,128,red,'#f8ba48');
    for(let i=-5;i<=5;i++){
      const w=Math.sqrt(15000-(i*22)**2);
      stroke(i%2?'#f7da7a':'#ee984b',13,[[-w,i*22],[17,i*22+7],[w,i*22+1]]);
    }
    c.save();c.rotate(-.17);
    arc(0,0,253,56,ink,null,-1.03,4.17);
    arc(0,0,236,42,red,null,-.97,4.12);
    c.restore();
    if(back) {
      stroke(ink,11,[[-39,-126],[-19,-171],[19,-171],[38,-126]]);
      arc(0,-208,43,45,ink,'#bd7957');
      arc(0,-221,42,28,ink,'#302c38',Math.PI,Math.PI*2);
      stroke(ink,6,[[-14,-210],[-14,-207]]);
      stroke(ink,6,[[13,-210],[13,-207]]);
      arc(0,-196,13,8,ink,null,.2,3);
      stroke(ink,8,[[-25,-165],[-86,-134],[-115,-162]]);
      stroke(ink,8,[[25,-165],[72,-177],[101,-222]]);
      stroke(red,8,[[0,-155],[0,-129]]);
      stroke(red,8,[[-12,-142],[12,-142]]);
    }
    c.font='bold 53px Chalkboard, cursive';c.fillStyle=blue;c.textAlign='center';
    c.fillText(back?'DR. SEN':'SATURN  •  AMINA',0,225);
    for(let i=0;i<45000;i++){
      c.fillStyle=i%3?'#fff5dc45':'#70422b13';
      c.fillRect(503*Math.sin(i*328.7),334*Math.cos(i*3.82),4,2);
    }
  });
}
export function galleryProps(scene) {
  const paper = new T.Group();
  scene.add(paper);
  for(const back of [false,true]) {
    const face = new T.Mesh(new T.PlaneGeometry(.42,.28),new T.MeshBasicMaterial({map:drawing(back)}));
    face.rotation.y = back ? Math.PI : 0;
    paper.add(face);
  }
  const screen = new T.Mesh(new T.PlaneGeometry(1.17,.62),new T.MeshBasicMaterial({
    map:texture(1024,540,c=>{
      c.fillStyle='#071824';c.fillRect(0,0,1024,540);
      c.fillStyle='#a0bed1';c.font='35px monospace';c.fillText('MERIDIAN    /    EVACUATION LOG',60,76);
      c.fillStyle='#67ead7';c.fillRect(60,111,900,4);
      c.font='bold 61px monospace';c.fillText('7,961  EVACUATED',60,211);
      c.fillStyle='#ffc27a';c.fillText('   39  STILL ABOARD',60,301);
      c.font='bold 46px monospace';
      c.fillText('   32  LIFEBOAT 02',60,389);
      c.fillText('    7  UNACCOUNTED FOR',60,464);
      for(let y=0;y<540;y+=5){c.fillStyle='#0002';c.fillRect(0,y,1024,2);}
    }),
  }));
  screen.rotation.y = Math.PI/2;
  screen.position.set(-3.55,1.6,26);
  const mount = new T.Mesh(new T.BoxGeometry(.27,.76,1.32),new T.MeshStandardMaterial({color:0x182731}));
  mount.position.copy(screen.position);mount.position.x -= .14;
  scene.add(mount,screen);
  return time=>{
    const turn = time >= 126 ? 1 : 0;
    paper.position.set(4.04,1.053,25);
    paper.quaternion.setFromEuler(new T.Euler(-Math.PI/2,-Math.PI/2,0,'YXZ'));
    paper.rotateY(turn*Math.PI);
  };
}

// The flight recorder links the open door at the start
// to Sen in the ore lock. The two traces lock together as Control speaks.
export function recorder(scene) {
  const map = texture(768,384,()=>{});
  const screen = new T.Mesh(new T.PlaneGeometry(1.57,.78),new T.MeshBasicMaterial({map}));
  screen.position.set(0,8.5,-42.55);
  scene.add(screen);
  let last = -1;
  return time => {
    const frame = Math.floor(time*18);
    screen.visible = time > 417 && time < 460;
    if (!screen.visible || frame === last) return;
    last = frame;
    const c = map.image.getContext('2d');
    c.fillStyle='#071620';c.fillRect(0,0,768,384);
    c.font='bold 34px monospace';
    c.fillStyle='#ffcf84';c.fillText('DR. SEN  /  FLIGHT LOG',38,53);
    c.fillStyle='#c7edfa';
    c.fillText('ORE LOCK  ›  DOCK RELEASE',38,119);
    c.fillText('WATER  /  QUARANTINE',38,173);
    for (let i=0;i<2;i++) {
      const y=250+81*i;
      c.strokeStyle=c.fillStyle=i?'#ffa34f':'#6aefe0';
      c.fillText(i?'HALE':'PULSE',38,y+8);
      c.beginPath();
      const drift=i*63*(1-T.MathUtils.smoothstep(time,438,441));
      for(let j=0;j<531;j++){
        const d=(j+drift+time*51)%139;
        c.lineTo(190+j,y+Math.sin(d*.46)*32*Math.exp(-((d-61)**2)/245));
      }
      c.lineWidth=5;c.stroke();
    }
    map.needsUpdate=true;
  };
}

export function uplink(scene) {
  const screen = new T.Group();
  screen.position.set(10.47,7,-37.5);
  screen.rotation.y = -Math.PI/2;
  scene.add(screen);
  const dial = new T.Mesh(new T.CircleGeometry(1.21,64),new T.MeshBasicMaterial({color:0x031320}));
  screen.add(dial);
  const segments = Array.from({length:12},(_,i)=>{
    const part = new T.Mesh(new T.RingGeometry(.95,1.12,12,1,Math.PI/2-(i+1)*Math.PI/6+.02,.48),
      new T.MeshBasicMaterial());
    part.position.z = .012;
    screen.add(part);
    return part;
  });
  const map = texture(512,384,()=>{});
  const readout = new T.Mesh(new T.PlaneGeometry(1.4,1.05),new T.MeshBasicMaterial({map,transparent:true}));
  readout.position.z = .02;
  screen.add(readout);
  let last;
  return time => {
    const left = Math.ceil(T.MathUtils.clamp(715-time,0,12));
    screen.visible = time >= 700;
    if (last === left || !screen.visible) return;
    last = left;
    segments.forEach((s,i)=>s.material.color.setHex(i<12-left?0x50fff1:0x244c5c));
    const c = map.image.getContext('2d');
    c.clearRect(0,0,512,384);
    c.fillStyle=left?'#ffd5a1':'#84fff1';
    c.textAlign='center';
    c.font='bold 60px monospace';c.fillText(left?'FLUSH':'COMPLETE',256,90);
    c.font='bold 232px monospace';c.fillText(String(left).padStart(2,'0'),256,321);
    map.needsUpdate=true;
  };
}

// The sound starts as unexplained ripples. Amina later uses the same pipe
// for the knock. She drops the final strike to prove she’s live.
export function schoolRadio(kit) {
  const {box,steel,black,gold,amber,scene} = kit;
  box(-.52,1.015,.66,.83,.11,.32,black);
  box(-.52,1.079,.66,.79,.025,.29,steel);
  for(let i=0;i<9;i++)box(-.81+i*.025,1.094,.66,.012,.009,.19,black);
  const dial = new T.Mesh(new T.CylinderGeometry(.073,.077,.056,24),gold);
  dial.position.set(-.23,1.118,.67);
  scene.add(dial);
  const pipe = new T.Mesh(new T.CylinderGeometry(.049,.049,1.17,32),steel);
  pipe.rotation.z = Math.PI/2;
  pipe.position.set(-.59,1.077,.388);
  scene.add(pipe);
  for(const x of [-1.1,-.055])box(x,1.037,.393,.064,.178,.15,gold);
  const lamp = new T.PointLight(0x6efff6,0,.89);
  lamp.position.set(-.52,1.22,.7);
  scene.add(lamp);
  const leds = [];
  for(let i=0;i<11;i++) {
    const bar = new T.Mesh(new T.BoxGeometry(.016,.012,1),i>8?amber:new T.MeshBasicMaterial({color:0x69efcf}));
    bar.position.set(-.55+i*.022,1.099,.663);
    scene.add(bar);
    leds.push(bar);
  }
  const cup = new T.Group();
  const enamel = new T.MeshStandardMaterial({color:0xecddbb,roughness:.31,side:T.DoubleSide});
  const shell = new T.Mesh(new T.CylinderGeometry(.108,.082,.208,40,1,true),enamel);
  const lip = new T.Mesh(new T.TorusGeometry(.108,.006,10,40),gold);
  lip.rotation.x = Math.PI/2;
  lip.position.y = .104;
  const water = new T.Mesh(new T.CircleGeometry(.104,48),
    new T.MeshStandardMaterial({color:0x137ca1,metalness:.29,roughness:.1}));
  water.rotation.x = -Math.PI/2;
  water.position.y = .088;
  cup.position.set(-.038,1.125,.703);
  cup.add(shell,lip,water);
  const ripples=[];
  for(let i=0;i<3;i++) {
    const ring = new T.Mesh(new T.TorusGeometry(.1,.002,6,42),
      new T.MeshBasicMaterial({color:0xb9faff,transparent:true}));
    ring.rotation.x = Math.PI/2;
    ring.position.y = .089;
    ripples.push(ring);
    cup.add(ring);
  }
  scene.add(cup);
  return (time,role)=>{
    cup.visible = time>=370 && time<474;
    ripples.forEach((ring,i)=>{
      const u = (time*1.24+i/3)%1;
      ring.scale.setScalar(.025+.96*u);
      ring.material.opacity = .75*(1-u*u);
    });
    const signal = Math.max(0,...[565.1,571.3,649.1].flatMap(at=>(at>600?reply:taps).map(delay=>
      Math.exp(-((time-at-delay)**2)*145))));
    const home=T.MathUtils.smoothstep(time,837.3,837.55);
    lamp.color.setHex(home ? 0xffb845 : 0x6efff6);
    lamp.intensity = home*.92+signal*.75+.036;
    leds.forEach((bar,i)=>{
      const sound = role ? .42+.38*Math.sin(i*31+time*13) : 0;
      bar.scale.z = .02+.14*Math.max(sound,signal,home);
    });
  };
}

// A small panel on Hale’s half of the console, filmed from his shoulder.
// Reel time 610 corresponds to 11:10. There are four minutes left then.
export function cabinDisplay({scene,box,black}) {
  const map=texture(768,384,()=>{});
  const panel=new T.Mesh(new T.PlaneGeometry(.763,.38),new T.MeshBasicMaterial({map}));
  panel.rotation.x=-Math.PI/2;
  panel.position.set(.74,1.04,.69);
  box(.74,1.018,.69,.81,.036,.43,black);
  scene.add(panel);
  let last;
  return time=>{
    const online=time>=733;
    const remaining=Math.ceil(850-time);
    const list=time<332;
    const key=list?'list':online?'online':remaining;
    if (last===key) return;
    last=key;
    const c=map.image.getContext('2d');
    const accent=online?'#71ffda':list?'#ffce76':'#ff815f';
    c.fillStyle='#051824';
    c.fillRect(0,0,768,384);
    c.fillStyle=accent;
    c.font='bold 32px monospace';
    c.fillText('02   /   '+(list?'ENGINE CHECKLIST':'LIFE SUPPORT'),39,59);
    c.fillRect(40,86,688,3);
    if (list) {
      c.font='bold 58px monospace';
      c.fillText('1  OPEN THE INTAKE',40,192);
      c.fillStyle='#8cabb7';
      c.font='43px monospace';
      c.fillText('2   START ENGINE',41,289);
    } else {
      c.font='bold 56px monospace';
      c.fillText(online?'ENGINE RUNNING':'EMERGENCY AIR',40,169);
      c.font='bold 122px monospace';
      const clock=Math.floor(remaining/60)+':'+String(remaining%60).padStart(2,'0');
      c.fillText(online?'ONLINE':clock,39,314);
      for (let i=0;i<7;i++) {
        c.fillStyle=online || i<2?accent:'#223d47';
        c.fillRect(533+i*27,223,19,91);
      }
    }
    map.needsUpdate=true;
  };
}

// On the garden set, the game’s three red filter tanks feed the lifeboat.
// Mount a physical shutoff below each tank so the close-ups show the choice.
export function shutoffs(scene) {
  const steel=new T.MeshStandardMaterial({color:0x849199,metalness:.71,roughness:.34});
  const enamel=new T.MeshStandardMaterial({color:0xff942f,metalness:.38,roughness:.29});
  const units=[[-1,-17,514],[1,-29,549],[-1,-41,582]].map(([side,z,at],i)=>{
    const unit=new T.Group();
    unit.position.set(side*3.43,1.44,z);
    unit.rotation.y=-side*Math.PI/2;
    scene.add(unit);
    const wheel=new T.Group();
    wheel.position.z=.2;
    const rim=new T.Mesh(new T.TorusGeometry(.31,.035,10,48),enamel);
    const axle=new T.Mesh(new T.CylinderGeometry(.09,.11,.28,16),steel);
    axle.rotation.x=Math.PI/2;
    axle.position.z=.1;
    unit.add(axle,wheel);
    wheel.add(rim);
    for(let j=0;j<3;j++){
      const spoke=new T.Mesh(new T.BoxGeometry(.6,.038,.046),steel);
      spoke.rotation.z=j*Math.PI/3;
      wheel.add(spoke);
    }
    const handle=new T.Mesh(new T.CylinderGeometry(.04,.04,.16,16),enamel);
    handle.rotation.x=Math.PI/2;
    handle.position.set(.31,0,.072);
    wheel.add(handle);
    const indicator=new T.Mesh(new T.RingGeometry(.36,.385,64),new T.MeshBasicMaterial());
    indicator.position.z=.014;
    unit.add(indicator);
    const labels=['OPEN','CLOSED'].map((word,n)=>texture(768,120,c=>{
      c.fillStyle='#061121';
      c.fillRect(0,0,768,120);
      c.fillStyle=n?'#76ffdc':'#ff926b';
      c.font='bold 64px monospace';
      c.fillText('FEED 0'+(i+1)+'   '+word,49,83);
    }));
    const plate=new T.Mesh(new T.PlaneGeometry(1.43,.225),new T.MeshBasicMaterial({map:labels[0]}));
    plate.position.set(0,.49,.115);
    unit.add(plate);
    return time=>{
      const done=time>=at;
      wheel.rotation.z=-Math.PI*1.5*T.MathUtils.smoothstep(time,at-1.32,at);
      plate.material.map=labels[Number(done)];
      indicator.material.color.setHex(done?0x6dffd5:0xff4421);
    };
  });
  return time=>units.forEach(update=>update(time));
}
