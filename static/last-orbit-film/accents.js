import * as T from 'three';
import {V,texture} from '../last-orbit/hold.js';

const {sin,cos,PI} = Math;
const clamp = x => Math.min(1,Math.max(0,x));

// An insert replaces only the lens and marks. Actors keep moving through it.
const inserts = [
  [61,66, [2.7,1.5,22], [-1,1.4,28], 38],
  [133.5,137.5, [-1.98,1.68,25.71], [-3.55,1.6,26], 33],
  [76,79, [2.73,1.4,26.1], [4.28,1.15,25], 31],
  [79,83, [3.74,1.63,25.04], [4.04,1.053,25], 36],
  [126,129.5, [3.84,1.65,24.98], [4.04,1.053,25], 37],
  [137.5,142, [-1.35,.52,12.65], [0,1.44,9.5], 48],
  [153,157, [.5,.29,3.8], [.1,.23,6.1], 40],
  [171,173.25, [-1.08,.21,.75], [0,.23,2.32], 39],
  [173.25,176, [-1.64,1.67,1.15], [0,1.55,2.13], 29],
  [205,211, [-7.2,4,-9], [-16,6,-12], 42],
  [222,225, [-10,5.7,-11], [-16,6,-12], 38],
  [248,253, [-4,18,-20], [1,24,-23], 48],
  [266,272, [2,22,-29], [-1,28,-31], 40],
  [304,309, [9,8.9,-44], [15,8.3,-48], 50],
  [362,369, [-.49,1.55,-13.75], [0,1.42,-15.54], 33],
  [400,404, [1.3,6.7,-28], [.7,8.4,-32], 44],
  [419,425, [-2.3,8.6,-37], [.4,8.25,-31.4], 47],
  [433,443, [-.54,8.81,-40.4], [0,8.52,-42.55], 31],
  [481,486, [.75,.75,-11], [0,11,-18], 61],
  [511,516.5, [-1.98,1.83,-16.15], [-3.43,1.52,-17], 52],
  [547,551.5, [1.93,1.73,-30.02], [3.43,1.52,-29], 51],
  [580.5,585.5, [-1.91,1.84,-40], [-3.43,1.52,-41], 51],
  [627,632, [1.5,2.4,-14], [-8,6,-10], 47],
  [653,658, [-5.57,6.38,-19.5], [-11,7,-18], 41],
  [700,705, [7.35,7.62,-34.62], [10.47,7,-37.5], 40],
  [709.5,711, [1.21,4.52,-39.52], [3,4.4,-34], 45],
  [713,715.35, [7.92,7.4,-34.84], [10.47,7,-37.5], 39],
  [741,746, [0,2,-56.55], [-4,3.2,-74], 28],
  [849,855, [.9,1.49,-57.16], [0,1.53,-55.1], 32],
];

export function insert(time,eye,focus) {
  const mark = inserts.find(([start,end]) => time >= start && time < end);
  if (!mark) return;
  const [start,end,from,to,fov] = mark;
  const t = (time-start)/(end-start);
  focus.set(...to);
  eye.set(...from).lerp(focus,t*.14);
  eye.x += (time >= 79 && time < 130 ? .018 : .12)*sin(t*PI);
  return fov;
}

export function addCups(scene) {
  const ceramic = new T.MeshStandardMaterial({color:0xfee7cc,roughness:.28});
  const coffee = new T.MeshStandardMaterial({color:0x34100a,roughness:.14});
  const shelf = new T.Mesh(new T.BoxGeometry(.87,.07,1.6),new T.MeshStandardMaterial({color:0x364853}));
  shelf.position.set(4.31,1.01,25);
  scene.add(shelf);
  for (const side of [-1,1]) {
    const cup = new T.Group();
    cup.position.set(4.34+side*.05,1.15,25+side*.2);
    const bowl = new T.Mesh(new T.CylinderGeometry(.113,.088,.21,32),ceramic);
    const handle = new T.Mesh(new T.TorusGeometry(.067,.016,10,24),ceramic);
    handle.position.x = .112;
    const drink = new T.Mesh(new T.CircleGeometry(.101,32),coffee);
    drink.rotation.x = -PI/2;
    drink.position.y = .106;
    cup.add(bowl,handle,drink);
    cup.rotation.y = side*1.1;
    scene.add(cup);
  }
}

const hits = [
  [140,0,1.6,9.5], [228,-15.55,6,-12], [270,-1,27.5,-31],
  [278,0,1.6,-22], [309,15.5,8,-48], [423,0,8.5,-32],
  [652,-10.5,7,-18], [719,9.7,6,-37.5],
];
export function createAccents() {
  const root = new T.Group();
  const flash = new T.PointLight(0xff9041,0,8);
  const rim = new T.PointLight(0x67cfff,0,6);
  const halo = texture(64,64,ctx => {
    const gradient = ctx.createRadialGradient(32,32,0,32,32,32);
    gradient.addColorStop(0,'white');
    gradient.addColorStop(.35,'#ffffffa0');
    gradient.addColorStop(1,'#ffffff00');
    ctx.fillStyle = gradient;
    ctx.fillRect(0,0,64,64);
  });
  const shadow = new T.Mesh(new T.PlaneGeometry(1.55,1.13),
    new T.MeshBasicMaterial({map:halo,color:0,transparent:true,depthWrite:false}));
  shadow.rotation.x = -PI/2;
  const dust = new T.BufferGeometry();
  const motes = [];
  for (let i=0;i<750;i++) motes.push(9*sin(i*145),7*cos(i*256),11*sin(i*39.6));
  dust.setAttribute('position',new T.Float32BufferAttribute(motes,3));
  const air = new T.Points(dust,new T.PointsMaterial({
    map:halo,size:.034,transparent:true,opacity:.49,depthWrite:false,blending:T.AdditiveBlending,
  }));
  const sparks = new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial({
    color:0xffbc58,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  }),123);
  sparks.frustumCulled = false;
  const streak = new T.Object3D();
  root.add(air,sparks,flash,shadow,rim);
  function update(time,man,camera) {
    shadow.position.set(man.x,.032,man.z);
    shadow.material.opacity = .93*clamp(1-man.y/1.5);
    air.position.copy(camera.position);
    air.rotation.set(time*.021,time*.016,0);
    rim.position.copy(man).add(V(-1.1,2.25,-.83));
    rim.intensity = time >= 243 && time < 275 ? 1 : 9;
    const hit = hits.find(([at]) => time >= at && time-at < 1.45);
    sparks.visible = !!hit;
    flash.intensity = 0;
    if (!hit) return;
    const [at,x,y,z] = hit;
    const age = time-at;
    flash.position.set(x,y,z);
    flash.intensity = 185*Math.exp(-age*6);
    sparks.position.copy(flash.position);
    sparks.material.opacity = clamp(1-age/1.45);
    for (let i=0;i<sparks.count;i++) {
      const a = i*2.4, speed = 1.5+4*sin(i*89)**2;
      const t = Math.max(0,age-.17*cos(i)**2);
      const vx = cos(a)*speed, vy = sin(a)*speed+1, vz = cos(i*37)*speed;
      streak.position.set(t*vx,t*(vy-3.3*t),t*vz);
      streak.lookAt(streak.position.clone().add(V(vx,vy-6.6*t,vz)));
      streak.scale.set(.012,.012,t>0 ? .03+.18*sin(i*78)**2 : 0);
      streak.updateMatrix();
      sparks.setMatrixAt(i,streak.matrix);
    }
    sparks.instanceMatrix.needsUpdate = true;
    const kick = Math.exp(-age*5);
    camera.rotateZ(.032*kick*sin(age*41));
    camera.rotateX(.035*kick*cos(age*63));
  }
  return {root,update};
}

// Jets and a sun glint ride with the boat as it banks away from the hull.
export function escapeBurn(ship) {
  const glow = texture(128,128,ctx => {
    const gradient = ctx.createRadialGradient(64,64,0,64,64,64);
    gradient.addColorStop(0,'#fff');
    gradient.addColorStop(.12,'#ffffffe0');
    gradient.addColorStop(.34,'#ffffff50');
    gradient.addColorStop(1,'#ffffff00');
    ctx.fillStyle = gradient;
    ctx.fillRect(0,0,128,128);
  });
  const jets = new T.Group();
  ship.add(jets);
  function flame(x,y,z,w,h,opacity) {
    const mesh = new T.Sprite(new T.SpriteMaterial({
      map:glow, color:0x69dfff, opacity, transparent:true, blending:T.AdditiveBlending, depthWrite:false,
    }));
    mesh.position.set(x,y,z);
    mesh.scale.set(w,h,1);
    jets.add(mesh);
  }
  for (const side of [-1,1]) {
    const z = side*1.55;
    flame(-3.88,-.96,z,2.5,2.5,.79);
    flame(-3.91,-.96,z,6.1,.17,.76);
    for (let j=0;j<21;j++) {
      const t = j/21;
      flame(-3.8-5*t,-.96,z,1.1+t,1.1+t,.63*(1-t)**3);
    }
  }
  const light = new T.PointLight(0x45bdff,12,5);
  light.position.set(-4.4,-.91,1.1);
  jets.add(light);
  return departure => {
    jets.visible = departure > .2;
    ship.rotation.y = -.51+1.16*T.MathUtils.smoothstep(departure,0,29);
    ship.rotation.z = .12+.19*sin(departure*.059);
    light.intensity = 12+2*sin(departure*13);
  };
}

// Follow the pressure front through a cloud of ice. The shards disperse
// in world space, so the lifeboat leaves them behind after the burn.
export function releaseIce(ship) {
  const ice = new T.InstancedMesh(new T.OctahedronGeometry(),
    new T.MeshStandardMaterial({color:0xc4efff,roughness:.18,metalness:.2,
      emissive:0x25435a,transparent:true,depthWrite:false}),420);
  ice.frustumCulled=false;
  ship.parent.add(ice);
  const shard = new T.Object3D();
  const plume = ship.children.find(child=>child.isPoints);
  const hatch = new T.Group();
  ship.add(hatch);
  const trim = new T.MeshStandardMaterial({color:0x445667,metalness:.48,roughness:.33});
  const yellow = new T.MeshStandardMaterial({color:0xf4a844,roughness:.37});
  for (const x of [-2.52,-1.63,1.38,2.46]) {
    const rib = new T.Mesh(new T.TorusGeometry(1,.052,8,48),Math.abs(x)>2?yellow:trim);
    const radius = Math.sqrt(1-(x/3.46)**2);
    rib.rotation.y = Math.PI/2;
    rib.scale.set(radius*1.44,radius*1.34,1);
    rib.position.x=x;
    hatch.add(rib);
  }
  for (const side of [-1,1]) {
    for (let j=0;j<3;j++) {
      const collar = new T.Mesh(new T.CylinderGeometry(.49,.46,.18,20),j===1?yellow:trim);
      collar.rotation.z = Math.PI/2;
      collar.position.set(-3.12-j*.26,-.96,side*1.55);
      hatch.add(collar);
    }
  }
  const key = new T.DirectionalLight(0xffd59c,0);
  key.position.set(6,4,-3);
  ship.parent.add(key);
  return t=>{
    if (plume) plume.visible=false;
    const age = t-757;
    ice.visible = age>=0 && age<23;
    key.intensity = 1.72*T.MathUtils.smoothstep(t,758,771);
    if (!ice.visible) return;
    ice.material.opacity = .86*(1-T.MathUtils.smoothstep(age,8,23));
    for(let i=0;i<ice.count;i++) {
      const a=i*2.4, r=1.6+(.56+sin(i*39)**2)*age;
      const size=.013+.075*sin(i*163)**8;
      shard.position.set(-4+r*1.45*cos(a),3.2+r*sin(a),-74+(.36+cos(i*327)*2.2)*age);
      shard.rotation.set(i+age*1.5,i*76-age,.5*age);
      shard.scale.set(size*.6,size*1.5,size);
      shard.updateMatrix();
      ice.setMatrixAt(i,shard.matrix);
    }
    ice.instanceMatrix.needsUpdate=true;
  };
}

// On the last pullback, five outbound lifeboats pass Two in the opposite
// direction. Each has its own beacon and the original lifeboat hull.
export function returningBoats(ship) {
  const fleet=new T.Group();
  ship.parent.add(fleet);
  const flare=texture(128,128,c=>{
    const g=c.createRadialGradient(64,64,0,64,64,64);
    g.addColorStop(0,'white');g.addColorStop(.1,'#ffffffed');
    g.addColorStop(.34,'#ffffff66');g.addColorStop(1,'#ffffff00');
    c.fillStyle=g;c.fillRect(0,0,128,128);
  });
  function lamp(parent,x,y,z,color,w,h) {
    const sprite=new T.Sprite(new T.SpriteMaterial({map:flare,color,transparent:true,
      depthWrite:false,blending:T.AdditiveBlending}));
    sprite.position.set(x,y,z);sprite.scale.set(w,h,1);
    parent.add(sprite);
    return sprite;
  }
  const light=lamp(ship,-1.43,.14,1.57,0xffbe48,2.25,2.25);
  const markers=[[-15,5,-9],[-21,2,-13],[-10,9,-17],[3,-6,-10],[11,-7,-14]];
  const boats=markers.map(()=>{
    const hull=new T.Group();
    for (const part of ship.children) {
      if (part.isInstancedMesh || part.geometry?.type==='SphereGeometry') hull.add(part.clone());
    }
    hull.scale.setScalar(.62);
    for (const z of [-1.55,1.55]) lamp(hull,-3.73,-.96,z,0x55cdff,3,2.1);
    const beacon=lamp(hull,3.44,.04,0,0xffcd83,3.6,3.6);
    fleet.add(hull);
    return {hull,beacon};
  });
  return time=>{
    light.visible=time>=837.35;
    fleet.visible=time>=888;
    if(!fleet.visible)return;
    const u=(time-888)/12;
    const step=19*(1-u);
    for(const [i,{hull,beacon}] of boats.entries()) {
      const [x,y,z]=markers[i];
      hull.position.copy(ship.position).add(V(x+step,y+sin(i+u*2),z-step*1.3));
      hull.rotation.set(0,-2.14,.12*cos(i+2*u),'YXZ');
      beacon.material.opacity=.53+.47*cos(i*.44+u*7)**4;
    }
  };
}
