import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {V,texture} from './hold.js';

const {sin,cos,PI,abs,pow}=Math;
const {lerp,damp,clamp}=T.MathUtils;

// Sweep elliptical sections along a curved centreline. A steep dorsal ridge
// and fluted sides catch light along the cutting edges of each separate plate.
function sculpt(parent,material,sections,{ridge=0,axis=V(1,0,0),sides=16,steps=4}={}){
  const path=new T.CatmullRomCurve3(sections.map(([x,y,z])=>V(x,y,z)));
  const radii=new T.CatmullRomCurve3(sections.map(([,,,a,b=a],i)=>V(a,b,i)));
  const count=(sections.length-1)*steps,points=[],uv=[],faces=[];
  const lateral=axis.clone();
  for(let i=0;i<=count;i++){
    const t=i/count,center=path.getPoint(t),tangent=path.getTangent(t),r=radii.getPoint(t);
    lateral.projectOnPlane(tangent);
    if(lateral.lengthSq()<.001)lateral.set(0,0,1).projectOnPlane(tangent);
    lateral.normalize();
    const vertical=V().crossVectors(tangent,lateral);
    for(let j=0;j<=sides;j++){
      const a=j*2*PI/sides,s=sin(a),c=cos(a);
      const crest=ridge*(.58*pow(Math.max(s,0),34)+.135*cos(6*a)+.048*sin(17*a+t*9));
      const vertex=center.clone().addScaledVector(lateral,r.x*c*(1+crest*.16))
        .addScaledVector(vertical,r.y*s*(1+crest));
      points.push(...vertex);uv.push(j/sides,t);
      const k=i*(sides+1)+j;
      if(i<count&&j<sides)faces.push(k,k+1,k+sides+1,k+1,k+sides+2,k+sides+1);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(faces);geo.computeVertexNormals();
  if(ridge){
    // Break up the smooth highlights along the ridges with shallow facets.
    const n=geo.attributes.normal;
    for(let k=0;k<n.count;k++){
      const v=V().fromBufferAttribute(n,k);
      v.x+=.074*ridge*sin(k*37.2);v.y+=.091*ridge*cos(k*5.5);
      n.setXYZ(k,...v.normalize());
    }
  }
  const mesh=new T.Mesh(geo,material);parent.add(mesh);return mesh;
}

// Combine the rigid pieces at each joint, preserving pivots and breakaway plates.
function batch(group){
  const sets=new Map();
  for(const child of [...group.children]){
    if(!child.isMesh)continue;
    if(!sets.has(child.material))sets.set(child.material,[]);
    sets.get(child.material).push(child.geometry);
    group.remove(child);
  }
  for(const [material,parts] of sets){
    group.add(new T.Mesh(mergeGeometries(parts),material));
    for(const g of parts)g.dispose();
  }
}
function pivot(parent,x=0,y=0,z=0){
  const node=new T.Group();node.position.set(x,y,z);parent.add(node);return node;
}

function chitin(){
  // Brushed growth lines, pits and pale scuffs, with cold strip reflections
  // even when the suit lamp is on the opposite side of the room.
  let seed=364;
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const surface=texture(512,512,c=>{
    c.fillStyle='#92959a';c.fillRect(0,0,512,512);
    for(let i=0;i<44000;i++){
      c.fillStyle=i%3?'#16141721':'#e6eeff53';
      c.fillRect(random()*512,random()*512,random()*2,random()**5*20+1);
    }
    for(let i=0;i<1500;i++){
      const x=random()*512,y=random()*512;
      c.strokeStyle=i%5?'#13121d99':'#ffe5cfde';
      c.lineWidth=random()*1.8;c.beginPath();c.moveTo(x,y);
      c.lineTo(x+random()*11,y-random()**3*55);c.stroke();
    }
  });
  const reflections=texture(512,256,c=>{
    c.fillStyle='#14111c';c.fillRect(0,0,512,256);
    for(const [x,y,w,h,color] of [[32,45,136,18,'#b2dfff'],[128,96,17,114,'#8ac6ff'],
      [257,64,134,7,'#fff'],[408,86,24,84,'#ffc7a9'],[175,158,58,9,'#ff945e'],
      [0,199,512,11,'#678bba'],[355,37,68,39,'#9eb6c8']]){
      c.fillStyle=color;c.fillRect(x,y,w,h);
    }
  });
  reflections.mapping=T.EquirectangularReflectionMapping;
  const make=(color,roughness,metalness,intensity)=>new T.MeshStandardMaterial({
    color,map:surface,bumpMap:surface,bumpScale:.043,roughness,metalness,
    envMap:reflections,envMapIntensity:intensity,side:T.DoubleSide
  });
  return {
    shell:make(0x515663,.25,.55,2.4),
    skin:make(0x412c32,.47,.18,.54),
    edge:make(0x8b7774,.28,.48,1.52),
    teeth:make(0xffe3af,.35,.16,1),
    gill:new T.MeshStandardMaterial({color:0xfb9568,emissive:0xff6837,roughness:.4}),
    hot:new T.MeshBasicMaterial({color:0xffddb0})
  };
}

function torso(body,m){
  const plates=[];
  const plate=threshold=>{
    const part=pivot(body);plates.push({part,threshold});return part;
  };
  sculpt(body,m.skin,[
    [0,.21,-1.46,.06],[0,.35,-1.17,.55,.52],[0,.42,-.58,.89,.8],
    [0,.51,.15,.85,.67],[0,.52,1.05,.63,.5],[0,.28,1.93,.01]
  ],{ridge:.24,sides:28});
  // Each shield has its own rolled shoulder, overhanging skirt and swept tip.
  for(let i=0;i<6;i++){
    const z=-.97+i*.44,w=[.91,1.07,1.04,.91,.77,.55][i],y=[1.05,1.18,1.1,.98,.82,.62][i];
    const part=plate([0,8,32,54,16,72][i]);
    sculpt(part,m.shell,[
      [0,y-.25,z-.32,.02],[0,y-.04,z-.08,w*.72,.23],[0,y,z+.14,w,.3],
      [0,y+.02,z+.42,w*.66,.22],[0,y+.18,z+.89,.002]
    ],{ridge:1,sides:32});
    for(const s of [-1,1]){
      const outer=(x,a,b,r,h)=>[s*w*x,y+a,z+b,r*w,h];
      sculpt(part,m.shell,[
        outer(.28,.12,-.19,.01,.01),outer(.56,.04,.04,.22,.16),
        outer(.84,-.07,.23,.21,.19),outer(.99,-.16,.48,.14,.12),
        outer(1.1,-.29,.78,.003,.003)
      ],{ridge:.9});
      sculpt(part,m.shell,[
        outer(.13,.17,.01,.025,.01),outer(.34,.22,.27,.13,.065),
        outer(.48,.38,.51,.092,.065),outer(.62,.42,.85,.001,.001)
      ],{ridge:1});
      sculpt(part,m.edge,[outer(.58,.057,-.01,.001,.001),outer(.878,-.02,.11,.014,.017),
        outer(1.038,-.14,.34,.013,.013),outer(1.1,-.29,.78,.001,.001)],{sides:8});
    }
    batch(part);
  }
  for(const s of [-1,1]){
    // The bright respiratory slits wrap from the flanks round to the throat.
    for(let i=0;i<5;i++){
      const y=.17+i*.15,z=-1.28+i*.025,k=1-abs(i-2)*.052;
      const flank=(x,h,d,r,b)=>[s*x*k,y+h,z+d,r,b];
      sculpt(body,m.gill,[
        flank(.24,-.13,0,.005,.001),flank(.53,-.02,.11,.105,.055),
        flank(.81,.12,.33,.113,.089),flank(.965,.28,.73,.065,.052),
        flank(.94,.43,1.12,.001,.001)
      ]);
      sculpt(body,m.hot,[flank(.44,-.085,-.02,.001),flank(.69,.03,.11,.024),
        flank(.91,.16,.35,.022),flank(.99,.31,.81,.001)],{sides:8});
      sculpt(body,m.skin,[
        flank(.21,-.2,-.02,.035,.028),flank(.55,-.105,.07,.088,.063),
        flank(.875,.055,.33,.08,.068),flank(.975,.24,.8,.035,.04),
        flank(.9,.43,1.27,.001,.001)
      ],{ridge:.65});
    }
    // Dorsal vents remain visible from the deck during a ceiling crawl.
    for(let i=0;i<4;i++){
      const z=i*.4-.67,y=[1.08,1.22,1.14,1.02][i],w=[.91,1.07,1.04,.91][i];
      sculpt(body,m.gill,[[s*.12,y+.14,z-.1,.005],[s*.37*w,y+.21,z,.053],
        [s*.67*w,y+.153,z+.045,.054],[s*.86*w,y+.051,z+.17,.005]]);
    }
    // An arched clavicle protects the gills. Barbs follow the ventral keel.
    sculpt(body,m.shell,[[s*.79,1.01,.05,.1],[s*.99,.63,-.04,.165],
      [s*.96,.24,-.28,.134],[s*.67,-.14,-.69,.09],[s*.52,-.48,-.82,.002]],{ridge:1});
    for(let i=0;i<6;i++){
      const z=i*.28-.53;
      sculpt(body,m.shell,[[s*.36,.22,z,.045],[s*.41,.05,z,.135],
        [s*.38,-.15,z-.07,.073],[s*.31,-.35,z-.26,.001]],{ridge:.85,sides:10});
    }
  }
  batch(body);
  return plates;
}

function face(head,m){
  const jaws=[];
  sculpt(head,m.skin,[[0,.03,-.96,.03],[0,.16,-.74,.27,.21],[0,.32,-.41,.45,.39],
    [0,.49,.09,.56,.42],[0,.35,.62,.025]],{ridge:.24});
  // Pointed brow, swept cheek blades, recessed eyes and two rows of teeth.
  sculpt(head,m.shell,[[0,.06,-1.1,.004],[0,.21,-.92,.25,.115],
    [0,.43,-.64,.41,.19],[0,.63,-.29,.53,.27],[0,.77,.09,.5,.24],
    [0,.92,.52,.27,.142],[0,1.08,.92,.002]],{ridge:1.16,sides:24});
  for(const s of [-1,1]){
    for(let i=0;i<2;i++){
      const x=.23+i*.19;
      sculpt(head,m.shell,[[s*(x-.12),.095,-1.016+i*.18,.002],
        [s*x,.29,-.81+i*.19,.1,.085],[s*(x+.14),.54,-.48+i*.25,.16,.15],
        [s*(x+.23),.72,-.05+i*.26,.12,.12],[s*(x+.32),1,.43+i*.31,.001]],{ridge:1});
    }
    sculpt(head,m.edge,[[s*.084,.15,-1.04,.002],[s*.185,.35,-.863,.014],
      [s*.29,.686,-.562,.012],[s*.27,.891,-.2,.001]],{sides:8});
    sculpt(head,m.gill,[[s*.19,.11,-.95,.001],[s*.292,.161,-.833,.033,.025],
      [s*.351,.215,-.756,.002]]);
    for(let i=0;i<5;i++){
      const x=.023+i*.042,z=-1.006+i*.025;
      sculpt(head,m.teeth,[[s*x,.105,z,.016],[s*x,.025,z,.019],
        [s*(x-.009),-.05-.055*(i%2),z+.014,.001]],{sides:9,steps:2});
    }
    sculpt(head,m.shell,[[s*.19,.16,-.69,.065],[s*.196,-.05,-.73,.078],
      [s*.13,-.205,-.808,.04],[s*.114,-.31,-.89,.001]],{ridge:.55});
    const jaw=pivot(head,s*.34,.18,-.68);
    jaws.push({jaw,s});
    sculpt(jaw,m.skin,[[0,.12,.16,.02],[s*.054,.018,.015,.125],
      [s*.09,-.128,-.13,.124],[s*.08,-.34,-.25,.07]],{ridge:.35});
    sculpt(jaw,m.shell,[[s*.13,-.03,-.26,.002],[s*.124,-.22,-.24,.115,.09],
      [s*.116,-.42,-.34,.093,.084],[s*.043,-.635,-.44,.064,.046],
      [-s*.115,-.818,-.52,.002]],{ridge:.82});
    for(let j=0;j<7;j++){
      const f=j/7,x=.048-.117*f*f,y=-.22-.54*f,z=-.237-.26*f;
      sculpt(jaw,m.teeth,[[s*x,y,z,.033],[s*(x-.045),y-.012,z-.01,.021],
        [s*(x-.092+.032*f),y+.033,z-.04,.001]],{steps:2,sides:8});
    }
    batch(jaw);
  }
  batch(head);
  return jaws;
}

// Local +Z runs between the two joints. The overhanging flanges, spurs and
// terminal talons are part of the same moving segment as their parent shell.
function talon(parent,m,w){
  const part=pivot(parent);
  // A ridged shin ends in one fine, recurved point against the steel.
  sculpt(part,m.shell,[[0,0,-.09,.006],[0,.005,.04,w,w*.97],
    [0,.055,.28,w*.89,w*.7],[0,.081,.53,w*.57,w*.44],
    [0,.058,.82,w*.25,w*.27],[0,0,1,.002]],{ridge:1.14});
  for(const s of [-1,1]){
    sculpt(part,m.edge,[[s*w*.9,.014,.033,.001],[s*w*.63,.114,.28,.016],
      [s*w*.45,.103,.46,.012],[0,.016,.973,.001]],{sides:8});
    sculpt(part,m.shell,[[s*.012,-.063,-.026,.01],[s*.044,-.032,.12,.073],
      [s*.057,-.04,.29,.045],[s*.065,-.115,.49,.001]],{ridge:1});
  }
  batch(part);
  return part;
}
function limb(parent,m,width){
  const part=pivot(parent),w=width;
  sculpt(part,m.skin,[[0,0,-.08,.001],[0,0,.025,w*.93],[0,0,.31,w*.57],
    [0,0,.8,w*.67],[0,0,1,w*.52],[0,0,1.01,.001]],{sides:12});
  sculpt(part,m.shell,[[0,.016,-.06,.001],[0,.015,.106,w*.96,w*.91],
    [0,.032,.38,w,w*.78],[0,0,.76,w*.63,w*.58],
    [0,-.027,.86,w*.61,w*.48],[0,.036,1.09,.001]],{ridge:1});
  for(const s of [-1,1]){
    sculpt(part,m.shell,[[s*w*.36,.09,.04,.004],[s*w*.74,.02,.28,w*.4,w*.56],
      [s*w*.72,-.016,.62,w*.32,w*.36],[s*w*.94,-.02,.86,.001]],{ridge:.95,sides:10});
    sculpt(part,m.shell,[[s*.028,.088,.22,.003],[s*w*.58,.1,.37,w*.52,.085],
      [s*w*.69,.082,.58,w*.6,.06],[s*w*1.36,.01,.81,.001]],{ridge:1});
    for(let j=0;j<2;j++){
      const t=.44+j*.24;
      sculpt(part,m.shell,[[s*w*.63,-.015,t,.045],[s*w*.8,-.05,t+.12,.033],
        [s*w*1.07,-.095,t+.22,.001]],{sides:8,steps:2});
    }
  }
  batch(part);
  return part;
}

const length=V(),cross=V(),vertical=V(),basis=new T.Matrix4();
function place(part,a,b,side){
  length.subVectors(b,a);
  part.position.copy(a);part.scale.z=length.length();length.normalize();
  cross.crossVectors(length,side).normalize();
  vertical.crossVectors(length,cross);
  part.quaternion.setFromRotationMatrix(basis.makeBasis(cross,vertical,length));
}

function contactShadows(root){
  const group=pivot(root,0,-.917,0);
  const disc=new T.PlaneGeometry(1,1).rotateX(-PI/2);
  const map=texture(128,128,c=>{
    const g=c.createRadialGradient(64,64,0,64,64,64);
    g.addColorStop(0,'#02030bee');g.addColorStop(.45,'#02030b75');g.addColorStop(1,'#02030b00');
    c.fillStyle=g;c.fillRect(0,0,128,128);
  });
  function patch(w,h){
    const mesh=new T.Mesh(disc,new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}));
    mesh.scale.set(w,1,h);mesh.raycast=()=>{};group.add(mesh);return mesh;
  }
  patch(5,6);
  return {group,patch};
}

export function buildReaver(exterior=false){
  const m=chitin(),root=new T.Group(),body=pivot(root),head=pivot(body,0,.26,-1.02);
  root.name=exterior?'Hull Reaver':'Reaver';
  if(exterior){
    m.shell.color.setHex(0x1e303e);m.shell.roughness=.13;
    m.edge.color.setHex(0xd7f7ff);m.skin.color.setHex(0x415060);
    const film=new T.MeshPhysicalMaterial({color:0x9ed3e4,emissive:0x194655,
      roughness:.21,transparent:true,opacity:.64,side:T.DoubleSide});
    for(const s of [-1,1])for(let j=0;j<5;j++){
      const z=j*.36-.86,h=.73+.23*cos(j*.84);
      sculpt(body,film,[[s*.43,.04,z,.085],[s*.83,h*.64,z+.13,.14,.062],
        [s*.96,h,z+.45,.008]],{axis:V(0,0,1)});
      sculpt(body,m.edge,[[s*.61,.12,z,.052],[s*.89,h*.78,z+.15,.033],
        [s*.96,h,z+.45,.006]],{ridge:.6});
    }
  }
  const shadows=contactShadows(root);
  const plates=torso(body,m),jaws=face(head,m),legs=[];
  for(const s of [-1,1])for(let i=0;i<3;i++){
    const scale=[1,.85,.91][i];
    legs.push({s,i,shadow:shadows.patch(.65,.65),hip:V(),knee:V(),ankle:V(),toe:V(),side:V(),
      upper:limb(root,m,.181*scale),lower:limb(root,m,.172*scale),foot:talon(root,m,.12*scale)});
  }
  const heat=new T.Color(0xffd7aa);
  let run=0,coil=0,pounce=0,dead=0,phase=0;
  function pose(dt,t,state,hp,flash,moving,tilt=0){
    const amount=(v,target,rate)=>dt?damp(v,target,rate,dt):target;
    run=amount(run,moving?1:0,16);
    coil=amount(coil,state==='coil'?1:0,8);
    pounce=amount(pounce,state==='leap'?1:0,14);
    dead=amount(dead,hp<=0?1:0,4);
    phase=dt?phase+dt*2.9:0;
    const breath=sin(t*3.7)*(1-dead);
    body.position.y=.025*breath+.047*run*sin(phase*4*PI)-.26*coil-.49*dead;
    body.rotation.x=.17*tilt-.055*run+.14*coil-.1*pounce-.035*flash;
    head.rotation.x=.43*tilt-.088+.02*breath+.21*coil+.19*pounce+.08*flash-.34*dead;
    for(const {jaw,s} of jaws)jaw.rotation.z=s*(.032*breath+.45*coil+.74*pounce-.26*dead);
    for(const {part,threshold} of plates)part.visible=threshold===0||hp>threshold;
    m.gill.emissiveIntensity=.8+breath*.21+coil*.65+flash*.4-dead*.79;
    m.hot.color.copy(heat).multiplyScalar(1-dead);
    m.shell.emissive.setRGB(.15*flash,.019*flash,.004*flash);
    shadows.group.visible=state!=='leap'&&state!=='fall'&&state!=='dead'&&pounce<.02;
    for(const {i,s,shadow,hip,knee,ankle,toe,side,upper,lower,foot} of legs){
      // Alternating tripods. During stance the toe travels back at the
      // same speed as the body advances, then lifts for the return stroke.
      const cycle=(phase+((i+(s<0?1:0))%2)*.5)%1;
      const stroke=run*(cycle<.5?4*cycle-1:3-4*cycle)*.57;
      const lift=run*Math.max(0,-sin(cycle*2*PI))*.36;
      const dir=[-.74,.045,.75][i],splay=[.67,.999,.66][i];
      const z=(i-1)*.79;
      hip.set(s*(i===2?.56:.69),.24+body.position.y,z);
      toe.set(s*([2.43,2.98,2.14][i]+.22*coil-.67*pounce-.82*dead),
        -.94+lift+(.9-i*.17)*pounce+.33*dead,z+dir*2.49+stroke+pounce*(i-1)*1.08);
      if(exterior){toe.x*=1.23;toe.z+=dir*.42;}
      shadow.position.set(toe.x,0,toe.z);
      shadow.material.opacity=clamp(1-3*lift,0,1);
      ankle.set(toe.x-s*(.46+.12*dead),toe.y+.79+coil*.03-pounce*.38,
        toe.z-dir*.58+.11*stroke);
      // Solve the two links in a vertical plane, bending the knee up.
      const reach=hip.distanceTo(ankle);
      const span=clamp(reach*.5/(exterior?1.83:1.39),0,1);
      side.subVectors(ankle,hip).normalize();
      knee.set(0,1,0).projectOnPlane(side).normalize().multiplyScalar(
        1.29*Math.sqrt(1-span*span)*(1-.47*coil-.68*dead));
      knee.add(hip).addScaledVector(side,reach*.51);
      side.set(-s*splay,-.47,-dir);
      place(upper,hip,knee,side);
      place(lower,knee,ankle,side);
      place(foot,ankle,toe,side);
    }
  }
  pose(0,0,'stalk',100,0,false);
  function setDamage(count){
    for(const {i,s,upper,lower,foot,shadow} of legs){
      upper.visible=lower.visible=foot.visible=shadow.visible=i*2+(s>0?1:0)>=count;
    }
  }
  return {root,pose,setDamage};
}
