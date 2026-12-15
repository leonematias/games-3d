import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {V,place,texture} from './art.js';

const {PI,sin,cos}=Math;
const lerp=T.MathUtils.lerp;

export const flightKeys='↑ Lift & fly   ←→ Turn   ↓ Descend';

const compass=['N','NE','E','SE','S','SW','W','NW'];
export function heading(yaw){
  const degrees=(Math.round(yaw*180/PI)%360+360)%360;
  return compass[Math.round(degrees/45)%8]+' '+String(degrees).padStart(3,'0')+'°';
}

// Move in the aircraft's local frame. A hover turn changes the next
// departure bearing without pushing the skids across the landing area.
export function flyHelicopter(s,model,keys,dt,forward,turn,pace,bounds){
  const slide=Number(keys.has('KeyX'))-Number(keys.has('KeyZ'));
  const {p}=s;
  const x=p.x,z=p.z;
  if(pace&&turn){
    const yaw=s.yaw+turn*PI*.5*dt;
    s.yaw=Math.atan2(sin(yaw),cos(yaw));
  }
  const scale=pace/Math.max(1,Math.hypot(forward,slide));
  const thrust=forward*scale,drift=slide*scale;
  // Ease velocity in world space. Releasing the controls brakes to a
  // hover, while turning in motion leaves a short arc through the bend.
  const right=cos(s.yaw),east=sin(s.yaw);
  const velocity=(v,target)=>{
    if(!pace)return 0;
    const next=T.MathUtils.damp(v||0,target,bounds.response,dt);
    return Math.abs(next)<.01?0:next;
  };
  s.vx=velocity(s.vx,thrust*east+drift*right);
  s.vz=velocity(s.vz,drift*east-thrust*right);
  p.x=T.MathUtils.clamp(x+s.vx*dt,-bounds.width,bounds.width);
  p.z=T.MathUtils.clamp(z+s.vz*dt,bounds.north,bounds.south);
  s.speed=Math.hypot(p.x-x,p.z-z)/dt;
  const bank=pace?turn*(.07+.16*Math.abs(forward))+slide*.18:0;
  s.roll=T.MathUtils.damp(s.roll,bank,6,dt);
  s.pitch=T.MathUtils.damp(s.pitch,pace?forward*.2:0,5,dt);
  model.body.rotation.set(s.pitch,0,s.roll);
  model.root.rotation.y=PI-s.yaw;
}

// Loft elliptical frames along local +Z. Curved paint panels and windows use
// the same surface as the shell, including the roll from the roof to the nose.
function loft(frames,power=1){
  const shape=new T.CubicInterpolant(frames.map(f=>f[0]),frames.flatMap(f=>f.slice(1)),3);
  const round=n=>Math.sign(n)*Math.pow(Math.abs(n),power);
  return (z,angle,offset=0)=>{
    const [width,low,high]=shape.evaluate(z);
    return new V((width+offset)*round(sin(angle)),(low+high)/2+((high-low)/2+offset)*round(cos(angle)),z);
  };
}

function patch(columns,rows,point,flip=false){
  const xyz=[],uv=[],indices=[];
  for(let j=0;j<=rows;j++)for(let i=0;i<=columns;i++){
    const u=i/columns,v=j/rows;
    xyz.push(...point(u,v).toArray());uv.push(u,1-v);
    if(i===columns||j===rows)continue;
    const a=j*(columns+1)+i,b=a+columns+1;
    if(flip)indices.push(a,b,a+1,b,b+1,a+1);
    else indices.push(a,a+1,b,b,a+1,b+1);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(indices);g.computeVertexNormals();
  return g;
}

// Each moving assembly shares one draw per finish.
function assembly(parent){
  const parts=new Map();
  function add(mat,g){
    if(!parts.has(mat))parts.set(mat,[]);
    parts.get(mat).push(g.index?g.toNonIndexed():g);
  }
  function rod(mat,a,b,r,end=r,segments=10){
    const from=new V(...a),to=new V(...b),axis=to.clone().sub(from);
    const g=new T.CylinderGeometry(end,r,axis.length(),segments);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new V(0,1,0),axis.normalize()));
    add(mat,g.translate(...from.lerp(to,.5).toArray()));
  }
  function tube(mat,r,points){
    const curve=new T.CatmullRomCurve3(points.map(p=>new V(...p)));
    add(mat,new T.TubeGeometry(curve,points.length*3,r,8));
  }
  function oval(mat,x,y,z,w,h,d){
    add(mat,new T.SphereGeometry(1,16,10).scale(w,h,d).translate(x,y,z));
  }
  function finish(){
    for(const [mat,geos] of parts){
      const m=new T.Mesh(mergeGeometries(geos),mat);
      m.castShadow=m.receiveShadow=true;parent.add(m);
    }
  }
  return {add,rod,tube,oval,finish};
}

// Tinted glazing picks up a cool sky above and a dark ground reflection below.
function cockpitGlass(){
  const glass=new T.MeshPhongMaterial({color:0x102839,specular:0xcedfed,shininess:95});
  glass.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 reflected=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
      float horizon=smoothstep(-.08,.09,reflected.y);
      vec3 sky=mix(vec3(.035,.105,.17),vec3(.29,.48,.61),pow(max(0.,1.-abs(reflected.y)),3.));
      outgoingLight+=mix(vec3(.006,.012,.016),sky,horizon)*.76;
      #include <opaque_fragment>
    `);
  };
  return glass;
}

// A stepped tandem canopy, paired nacelles and low stub wings give the
// patrol aircraft a narrower profile than the squad carrier.
function patrolHull(hull,cabin,paint,stripe,dark,steel,glass,light){
  const canopy=loft([[.14,.54,.28,1.05],[.48,.73,.19,1.47],[1.44,.735,.13,1.43],
    [2.24,.69,-.04,.84],[2.98,.65,-.16,.76],[4.12,.48,-.25,-.14]],.44);
  const panel=(mat,s,a,b,offset)=>{
    hull.add(mat,patch(9,9,(u,v)=>canopy(lerp(a,b,u),s*(.055+v*1.57),offset),s<0));
  };
  hull.add(paint,patch(36,24,(u,v)=>canopy(lerp(.14,4.12,u),2*PI*v)));
  function wheel(x,y,z,r){
    hull.rod(dark,[x-.14,y,z],[x+.14,y,z],r,r,16);
    hull.rod(steel,[x-.15,y,z],[x+.15,y,z],r*.54,r*.54,16);
    hull.rod(dark,[x-.16,y,z],[x+.16,y,z],r*.28,r*.28);
  }
  for(const s of [-1,1]){
    for(const [a,b] of [[.51,1.43],[1.53,2.2],[2.3,2.96],[3.05,4.04]]){
      panel(dark,s,a-.04,b+.04,.014);
      panel(glass,s,a,b,.034);
    }
    hull.oval(paint,s*.8,-.24,1.19,.29,.32,2.02);
    const x=s*1.13;
    hull.rod(paint,[x,.66,-2.76],[x,.68,.49],.47,.55,16);
    hull.rod(steel,[x,.68,.49],[x,.68,.66],.56,.48,16);
    hull.rod(dark,[x,.68,.67],[x,.68,.79],.435,.39,16);
    hull.oval(paint,x,.68,.76,.14,.14,.17);
    hull.rod(dark,[x,.66,-2.7],[x,.78,-3.32],.44,.34,16);
    hull.rod(steel,[x,.78,-3.25],[x,.78,-3.34],.37,.36,16);
    hull.rod(dark,[x,.78,-3.34],[x,.78,-3.36],.29);
    for(let j=0;j<6;j++)hull.rod(dark,[x+s*.52,.74,-.2-j*.16],[x+s*.41,1,-.32-j*.16],.045);
    const wing=new T.Shape([[.53,.43],[3.07,-.08],[3.07,-.93],[.53,-1.19]].map(([x,z])=>new T.Vector2(x*s,z)));
    hull.add(paint,new T.ExtrudeGeometry(wing,{depth:.14,bevelSize:.045,bevelThickness:.04,bevelSegments:1}).rotateX(PI/2));
    for(const w of [1.63,2.54]){
      hull.rod(paint,[s*w,0,-.44],[s*w,-.45,-.44],.12);
      hull.rod(dark,[s*w,-.49,-1.43],[s*w,-.49,.57],.22,.26,14);
      hull.rod(steel,[s*w,-.49,.43],[s*w,-.49,.52],.27);
    }
    hull.rod(stripe,[s*3,.01,-.96],[s*3,.01,-.08],.1);
    hull.rod(paint,[s*.52,-.37,1.18],[s*1.32,-1.06,1.19],.092);
    hull.rod(steel,[s*.65,-.62,.48],[s*1.32,-1.06,1.19],.056);
    wheel(s*1.32,-1.06,1.19,.36);
    hull.oval(light,s*.42,-.43,4.21,.08,.08,.095);
    hull.add(stripe,patch(8,8,(u,v)=>cabin(-1.5+.32*u,s*(1.65+1.22*v),.015),s<0));
  }
  hull.rod(paint,[0,.8,-7.53],[0,-1.17,-8.26],.077);
  hull.rod(steel,[0,.75,-8.48],[0,-1.17,-8.26],.044);
  wheel(0,-1.17,-8.26,.26);
  hull.oval(dark,0,-.41,4.47,.47,.42,.47);
  hull.oval(glass,0,-.41,4.77,.35,.24,.19);
  hull.oval(paint,0,.04,4.35,.32,.23,.32);
  hull.rod(steel,[0,2,-.18],[0,2.62,-.18],.115);
  hull.oval(dark,0,2.67,-.18,.71,.24,.71);
  hull.oval(paint,0,2.76,-.18,.66,.19,.66);
}

export function buildHelicopter({transport=false,paintwork='#566245',trim=0xedb94d,ink='#132435',number='17',code='S H – 1 7'}={}){
  const root=new T.Group(),body=new T.Group();
  root.add(body);
  const paint=(color,roughness=.43,metalness=.15)=>new T.MeshStandardMaterial({color,roughness,metalness});
  const fuselage=paint(paintwork),stripe=paint(trim),navy=paint(0x252e29);
  const rubber=paint(0x101a22,.65),steel=paint(0x85949c,.31,.52),glass=cockpitGlass();
  const red=new T.MeshBasicMaterial({color:0xff3324}),light=new T.MeshBasicMaterial({color:0xfff8c6});
  const hull=assembly(body);
  const cabin=transport?loft([
    [-3.95,.05,.38,.52],[-3.45,.48,.04,.93],[-2.6,.88,-.45,1.12],
    [-1.65,1.14,-.82,1.24],[-.6,1.22,-.94,1.27],[1.35,1.22,-.93,1.25],
    [2.16,1.15,-.86,1.13],[2.94,.97,-.74,.85],[3.55,.68,-.59,.41],
    [3.88,.34,-.43,.04],[3.98,.005,-.21,-.205]
  ],.84):loft([[-3.95,.03,.36,.44],[-3.04,.54,-.16,1],[-1.83,.91,-.69,1.42],
    [-.32,.93,-.86,1.54],[.66,.84,-.85,.72],[1.51,.81,-.78,.43],
    [2.82,.73,-.74,.18],[3.98,.56,-.67,-.08],[4.52,.25,-.57,-.25],[4.64,.01,-.4,-.38]],.68);
  const boom=loft([[-9.3,.008,1,1.02],[-9,.17,.84,1.19],[-7.4,.245,.61,1.1],
    [-5.3,.33,.32,1.02],[-3.4,.46,.02,.96],[-2.5,.55,-.09,1.04]]);
  hull.add(fuselage,patch(66,40,(u,v)=>cabin(lerp(-3.95,transport?3.98:4.64,u),2*PI*v)));
  hull.add(fuselage,patch(32,20,(u,v)=>boom(lerp(-9.3,-2.5,u),2*PI*v)));
  for(const z of [-8,-7.52]){
    hull.add(stripe,patch(2,20,(u,v)=>boom(z+.23*u,2*PI*v,.012)));
  }
  const badge=paint(0xffffff);
  badge.map=texture(256,128,g=>{
    g.fillStyle=paintwork;g.fillRect(0,0,256,128);
    g.font='900 106px Arial';g.textAlign='center';g.fillStyle=ink;g.fillText(number,128,104);
  });
  const registration=paint(0xffffff);
  registration.map=texture(512,80,g=>{
    g.fillStyle=paintwork;g.fillRect(0,0,512,80);
    g.font='bold 74px monospace';g.textAlign='center';
    g.fillStyle=ink;g.fillText(code,256,67);
  });
  if(!transport)patrolHull(hull,cabin,fuselage,stripe,rubber,steel,glass,light);
  for(const s of [-1,1]){
    const across=u=>s>0?1-u:u;
    hull.add(registration,patch(10,6,(u,v)=>boom(lerp(-6.34,-4.25,across(u)),s*(1.06+v),.015),true));
    if(!transport){
      hull.add(badge,patch(10,6,(u,v)=>cabin(lerp(-2.7,-1.94,across(u)),s*(1.81+.53*v),.025),true));
      continue;
    }
    // Interpolate the sill and top rail independently to rake the windscreen.
    function panel(mat,top,bottom,back,front,depth,cols=12,rows=8){
      hull.add(mat,patch(cols,rows,(u,v)=>{
        const z=lerp(lerp(...back,v),lerp(...front,v),u);
        return cabin(z,s*lerp(top,bottom,v),depth);
      },s<0));
    }
    panel(navy,1.96,PI,[-3.44,-3.44],[3.945,3.945],.012,64,14);
    panel(stripe,1.78,1.97,[-3.46,-3.46],[3.945,3.945],.022,64,3);
    // Wraparound glass, window gaskets and sliding cabin doors.
    panel(rubber,0,1.67,[1.82,2.49],[3.96,3.44],.024,24,18);
    panel(glass,.026,1.61,[1.9,2.55],[3.94,3.39],.044,24,18);
    for(const [a,b,c,d] of [[.91,.91,2.075,2.41],[-.39,-.39,.77,.77],[-1.58,-1.58,-.53,-.53]]){
      panel(rubber,.82,1.67,[a,b],[c,d],.018);
      panel(glass,.88,1.61,[a+.055,b+.055],[c-.055,d-.055],.038);
    }
    hull.add(badge,patch(10,6,(u,v)=>cabin(lerp(-2.64,-1.73,across(u)),s*(1.05+.59*v),.026),true));
    hull.rod(rubber,[s*1.237,0,1.01],[s*1.238,0,1.245],.032);
    for(const z of [-1.46,1.18]){
      hull.rod(steel,[s*1.16,-.86,z],[s*1.24,-1.06,z],.035);
    }
    for(const z of [-1.64,.84]){
      panel(navy,.78,2.33,[z,z],[z+.018,z+.018],.028,1,16);
    }
    hull.rod(rubber,[s*1.245,0,-1.4],[s*1.255,0,-1.13],.035);
    hull.rod(steel,[s*1.135,.93,-1.75],[s*1.135,.93,.87],.034);
    // Twin rounded engine cowls, recessed intakes and exhaust collars.
    const x=s*.61;
    hull.oval(fuselage,x,1.17,-.79,.475,.438,1.48);
    hull.rod(steel,[x,1.22,.25],[x,1.22,.74],.386,.339,20);
    hull.rod(rubber,[x,1.22,.74],[x,1.22,.756],.292,.292,20);
    for(let i=-2;i<=2;i++){
      const span=Math.sqrt(.078-i*i*.01);
      hull.rod(steel,[x+i*.1,1.22-span,.765],[x+i*.1,1.22+span,.765],.013);
    }
    hull.rod(steel,[x,1.22,-1.65],[x,1.28,-2.58],.39,.286,20);
    hull.rod(steel,[x,1.28,-2.52],[x,1.28,-2.61],.312,.305,20);
    hull.rod(rubber,[x,1.28,-2.61],[x,1.28,-2.62],.257,.257,20);
    for(let j=0;j<6;j++){
      const z=-.98+j*.127;
      hull.rod(navy,[s*1.064,1.2,z],[s*.976,1.44,z-.09],.033);
    }
    // Tubular landing gear with upturned tips and a step below the door.
    hull.tube(rubber,.078,[[s*1.24,-1.35,-2.33],[s*1.24,-1.36,-1.9],
      [s*1.24,-1.36,1.78],[s*1.24,-1.31,2.31],[s*1.24,-1.06,2.76]]);
    for(const z of [-1.43,1.34]){
      hull.tube(steel,.069,[[s*.48,-.69,z],[s*.96,-.92,z],[s*1.24,-1.35,z]]);
    }
    hull.rod(steel,[s*1.24,-1.06,-1.5],[s*1.24,-1.06,1.42],.043);
    hull.oval(navy,s*.72,-.81,0,.18,.14,.21);
    hull.rod(steel,[.72*s,-.84,0],[.72*s,-1,0],.063);
    hull.oval(rubber,s*1.24,-1.06,2.76,.078,.078,.078);
    hull.oval(rubber,s*1.24,-1.35,-2.33,.078,.078,.078);
    hull.oval(light,s*.39,-.39,3.685,.102,.093,.092);
  }
  hull.oval(fuselage,0,1.27,-.18,.55,.413,1.05);
  hull.rod(steel,[0,1.54,-.18],[0,2.04,-.18],.21,.124);
  hull.rod(rubber,[0,1.66,-.18],[0,1.74,-.18],.275);
  // Swept fin and horizontal stabilizer.
  function foil(mat,points,depth,vertical=false){
    const shape=new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)));
    const g=new T.ExtrudeGeometry(shape,{depth,bevelSegments:2,bevelSize:.02,bevelThickness:.02});
    g.translate(0,0,-depth/2);
    if(vertical)g.rotateY(-PI/2);
    else g.rotateX(PI/2).translate(0,.88,0);
    hull.add(mat,g);
  }
  foil(fuselage,[[-7.81,.91],[-8.87,2.68],[-9.51,2.68],[-9.14,.88],[-8.85,.14],[-8.46,.14]],.15,true);
  foil(navy,[[-8.67,2.39],[-8.9,2.72],[-9.53,2.72],[-9.47,2.39]],.16,true);
  foil(stripe,[[-8.53,2.16],[-8.61,2.29],[-9.44,2.29],[-9.41,2.16]],.17,true);
  foil(navy,[[-1.86,-7.05],[0,-6.42],[1.86,-7.05],[1.86,-7.46],[0,-7.25],[-1.86,-7.46]],.086);
  hull.oval(red,0,2.8,-9.12,.068,.08,.1);
  hull.oval(red,1.85,.88,-7.2,.075,.067,.13);
  hull.oval(new T.MeshBasicMaterial({color:0x36ffae}),-1.85,.88,-7.2,.075,.067,.13);
  hull.rod(navy,[0,.94,-4.34],[0,1.39,-4.75],.054,.02);
  hull.rod(steel,[-.15,1.38,-8.81],[.32,1.38,-8.81],.142);
  hull.finish();

  const rotor=place(body,new T.Group(),0,2.04,-.18);
  const tailRotor=place(body,new T.Group(),.34,1.38,-8.81);
  const parked=new T.Group();
  rotor.add(parked);
  const hub=assembly(rotor),blades=assembly(parked),tail=assembly(tailRotor);
  hub.oval(steel,0,0,0,.37,.135,.37);
  hub.oval(fuselage,0,.135,0,.269,.086,.269);
  tail.oval(steel,0,0,0,.11,.14,.14);

  // In flight replace the crisp blades with one continuous exposure per
  // blade. The darker leading edge and painted tips share the same arc.
  const exposure=texture(256,128,g=>{
    function band(y,h,color){
      const ramp=g.createLinearGradient(0,0,256,0);
      for(const [t,alpha] of [[0,'00'],[.36,'13'],[.78,'3e'],[.94,'99'],[.985,'c4'],[1,'00']]){
        ramp.addColorStop(t,color+alpha);
      }
      g.fillStyle=ramp;g.fillRect(0,y,256,h);
    }
    band(0,117,'#0f1b25');band(117,7,'#fff2bf');band(124,4,paintwork);
  });
  const arcs=[];
  for(const a of [0,PI]){
    const radial=r=>[sin(a)*r,0,cos(a)*r];
    hub.rod(steel,radial(.17),radial(.93),.096,.062);
    for(const [r1,r2,mat] of [[.85,6.89,rubber],[6.89,7.23,stripe],[7.23,7.45,fuselage]]){
      blades.add(mat,new T.BoxGeometry(.39,.055,r2-r1).translate(0,0,(r1+r2)/2).rotateY(a));
    }
    arcs.push(patch(24,6,(u,v)=>{
      const r=.82+6.63*v,angle=a-(1-u)*(.38+.32/r);
      return new V(sin(angle)*r,.09*v*v,cos(angle)*r);
    }));
    for(const [r1,r2,mat] of [[.08,1.04,rubber],[1.04,1.24,stripe]]){
      tail.add(mat,new T.BoxGeometry(.04,r2-r1,.135).translate(0,(r1+r2)/2,0).rotateX(a));
    }
  }
  hub.finish();blades.finish();tail.finish();
  const sweep=new T.Mesh(mergeGeometries(arcs),new T.MeshBasicMaterial({
    map:exposure,transparent:true,side:T.DoubleSide,depthWrite:false,forceSinglePass:true
  }));
  rotor.add(sweep);
  function setSpinning(running){
    parked.visible=!running;sweep.visible=running;
  }
  function spin(dt){
    rotor.rotation.y+=dt*PI*7;
    tailRotor.rotation.x+=dt*36;
  }
  setSpinning(false);
  const anchors=[new V(.72,-1,0),new V(-.72,-1,0)];
  return {root,body,rotor,spin,setSpinning,anchors};
}
