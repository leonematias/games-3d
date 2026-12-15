// The animal faces +Z. Every exposed organ is a moving part of the rig.
// The rear station projects those same nodes into the sight, including during recoil.
import * as T from 'three';
import {assembly,finish} from '../finish.js';
import {pivot} from './walkers.js';

const V=T.Vector3,{sin,cos,PI}=Math;
const shell=0x373644,lip=0x796052,basalt=0x252534,flesh=0x200f14,bone=0xe3c396;
const amber=new T.Color(2.9,.26,.008),gold=new T.Color(5,1.01,.065);

// A tapered, ridged sweep lets the mouth, talons and leg spurs share the same growth rings.
function horn(a,c,points,radii,flute=.08){
  const path=new T.CatmullRomCurve3(points.map(p=>new V(...p)));
  const n=16,k=10,geo=new T.TubeGeometry(path,n,1,k,false);
  const v=geo.attributes.position,pt=new V(),dir=new V();
  for(let i=0;i<=n;i++){
    path.getPointAt(i/n,pt);
    const f=i/n*(radii.length-1),j=Math.min(radii.length-2,Math.floor(f));
    const r=T.MathUtils.lerp(radii[j],radii[j+1],f-j);
    for(let l=0;l<=k;l++){
      const o=i*(k+1)+l;
      dir.fromBufferAttribute(v,o).sub(pt).multiplyScalar(r*(1+flute*cos(l*4*PI/k)+.032*cos(i*3))).add(pt);
      v.setXYZ(o,dir.x,dir.y,dir.z);
    }
  }
  geo.computeVertexNormals();a.add(geo,c,0,0,0);
}
// Sweep one half of a faceted carapace from the central keel out to its ragged edge.
function scute(a,c,rows){
  const vertices=[],indices=[],uv=[];
  for(const [i,[x,y,z,h,d]] of rows.entries()){
    for(const [j,[dy,dz]] of [[-.24,.87],[0,1],[.69,.46],[1,-.19],[.78,-1],[-.6,-.62],[-1,.34],[-.24,.87]].entries()){
      vertices.push(x,y+h*dy,z+d*dz);uv.push(i,j);
      const n=i*8+j;
      if(i&&j)indices.push(n-9,n-1,n,n-9,n,n-8);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setIndex(indices);geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.computeVertexNormals();
  a.add(geo,c,0,0,0);
  horn(a,lip,rows.map(([x,y,z,,d])=>[x,y,z+d]),[.04,.07,.012]);
}
function hook(a,base){
  horn(a,bone,[[0,0,0],[.38,-.5,.54],[.26,-1.25,.96],[-.47,-1.94,1.31]],[.43,.36,.22,.014],.17);
  horn(a,base,[[0,.06,-.28],[.26,-.21,.26],[.4,-.6,.59]],[.54,.53,.33]);
  for(let j=0;j<5;j++){
    const u=j/5,x=.082-.46*u*u,y=-.38-u*1.22,z=.51+u*.64;
    horn(a,0xc39568,[[x,y,z],[x-.21,y+.04,z+.08],[x-.32,y+.19,z+.14]],[.142,.078,.01]);
  }
}
export function leviathan(g,parent){
  const root=pivot(parent),body=pivot(root,0,4),head=pivot(body,0,.44,3.17);
  root.name='Leviathan';root.visible=false;
  const mat=finish(g.environment);
  mat.metal.roughness=.66;mat.metal.metalness=.42;mat.metal.bumpScale=.095;
  mat.metal.envMapIntensity=.55;
  const nodes={},legs=[],sides=[],fragments=[],organs=[];
  function organ(parent,id,x,y,z,size,heart=false){
    const group=pivot(parent,x,y,z),sac=assembly(mat);
    const glow=heart?new T.Color(3,.16,.044):amber;
    sac.shell(flesh,0,0,-.16,1.11,1.17,.66);
    sac.shell(glow,0,0,.02,1,1.05,.62,mat.lit);
    sac.shell(heart?amber:gold,-.09,.06,.37,.69,.78,.33,mat.lit);
    for(let j=0;j<11;j++){
      const q=j*2.4,branch=[];
      for(let i=0;i<6;i++){
        const r=1.01-i*(.092+.028*(j%4)),u=q+.13*sin(i*2+j);
        branch.push([r*cos(u),r*sin(u),.06+.685*Math.sqrt(Math.max(0,1-r*r))]);
      }
      horn(sac,0x792411,branch,[.058,.034,.008]);
    }
    group.add(sac.done());nodes[id]=pivot(group,0,0,.62);
    organs.push({group,id,size});return group;
  }
  const trunk=assembly(mat,2.37);
  trunk.shell(flesh,0,0,-.88,3.31,2.37,5.6,mat.fabric);
  for(let j=0;j<6;j++){
    const k=1-j*.067;
    trunk.shell(j%2?shell:basalt,0,.89-j*.17,1.1-j*1.36,3.78*k,2.3*k,2.33);
    for(const d of [-1,1]){
      horn(trunk,lip,[[d*3.25*k,.14,-j*1.3],[d*2.75*k,1.94*k,-j*1.3],[d*1.7*k,2.8*k,-j*1.3],[0,3.17*k,-j*1.3]],[.09,.12,.08,.06]);
      horn(trunk,basalt,[[d*2.31*k,1.8*k,-j*1.3],[d*2.72*k,2.25*k,-j*1.3-.43],[d*3*k,2.62*k,-j*1.3-1.17]],[.55,.33,.012]);
    }
  }
  body.add(trunk.done());
  const face=assembly(mat,1.26);
  face.shell(flesh,0,0,.01,2.64,1.74,2.03,mat.fabric);
  face.shell(basalt,0,1,-.4,2.53,1.68,2.25);
  // Radial teeth remain visible when the soft mouth retracts.
  for(let j=0;j<18;j++){
    const a=PI*j/9,x=cos(a),y=sin(a);
    horn(face,j%2?lip:0xaf7e55,[[x*.81,y*.76-.55,1.71],[x*.74,y*.68-.55,2.14],[x*.55,y*.5-.55,2.29]],[.16,.112,.006]);
  }
  head.add(face.done());
  organ(head,'mouth',0,-.67,1.92,.72);
  organ(body,'throat',0,-1.23,3.69,.77);
  organ(body,'heart',0,-.46,3.83,1.16,true);
  for(const d of [-1,1]){
    const flank=pivot(body),cheek=pivot(head);
    flank.scale.x=cheek.scale.x=d;
    const cap=assembly(mat,1.53);
    // A split crown, high outside ridges and three cheek blades sheltering the eyes.
    scute(cap,shell,[[-.04,.39,1.5,.37,1.27],[.53,.94,1.15,.65,1.42],[1.81,1.49,.74,.91,1.43],[2.68,2.18,.48,.63,1.08],[3.24,3.23,-.39,.04,.04]]);
    scute(cap,basalt,[[.08,.42,1.74,.22,.99],[1.18,.86,1.68,.48,.78],[2.14,1.21,1.11,.53,.92],[3.12,1.45,.51,.22,.42],[3.7,1.83,-.34,.03,.01]]);
    for(let j=0;j<3;j++){
      const y=-.19-j*.48;
      scute(cap,j%2?basalt:shell,[[1.12,y,1.37,.23,.48],[2.04,y+.23,1.14,.42,.78],[2.64,y+.33,.68,.34,.69],[3.31-j*.21,y+.12,-.33,.03,.04]]);
      for(let k=0;k<4;k++)horn(cap,lip,[[1.56+k*.18,y+.25,1.79-k*.044],[2.14+k*.18,y+.46,1.47-k*.13],[2.54+k*.14,y+.47,1.01-k*.11]],[.037,.022,.006]);
    }
    for(let j=0;j<5;j++){
      const offset=j*.092;
      horn(cap,j%2?lip:basalt,[[.12,.42,2.76-offset],[.63,.86+offset,2.55-offset],
        [1.83,1.44+offset,2.16-offset],[2.76,2.29+offset,1.3-offset],[3.23,3.23,-.39]],[.021,.067,.048,.006]);
      horn(cap,shell,[[1.52,.54-j*.35,1.58],[2.29,.55-j*.38,1.54],[3.14,.39-j*.39,1.12],[3.61,.14-j*.39,.33]],[.27,.34,.21,.007]);
    }
    cheek.add(cap.done());
    const eye=pivot(cheek,1.13,.27,2.12),eyes=assembly(mat);
    for(let j=-1;j<=1;j++){
      const x=j*.46,y=j*.158,z=-j*.154;
      eyes.shell(flesh,x,y,z,.31,.291,.31);
      eyes.shell(amber,x,y,z+.17,.177,.161,.19,mat.lit);
      eyes.shell(gold,x-.033,y+.026,z+.299,.101,.094,.081,mat.lit);
    }
    eye.add(eyes.done());nodes['eye'+d]=pivot(eye,0,0,.32);
    const jaw=pivot(cheek,1.36,-.57,1.61),tusk=assembly(mat);
    hook(tusk,shell);jaw.scale.setScalar(1.18);jaw.add(tusk.done());
    const palp=pivot(cheek,.38,-.31,2.03),barb=assembly(mat);
    horn(barb,lip,[[0,0,0],[.23,-.49,.56],[.17,-1,.72],[-.25,-1.34,.87]],[.19,.15,.096,.014]);
    for(let j=0;j<5;j++)barb.shell(basalt,.19*sin(j*.51),-j*.178,.22+j*.114,.195-j*.017,.132,.18);
    palp.add(barb.done());
    const breast=pivot(flank,1.72,-.48,2.96),shield=assembly(mat);
    for(let j=0;j<4;j++){
      const y=.65-j*.68;
      scute(shield,j%2?basalt:shell,[[-1.74,y-.17,1.93,.047,.11],[-1.1,y,1.69,.36,.48],[.1,y+.24,1.09,.53,.66],[1.54,y+.39,-.19,.18,.34]]);
    }
    breast.add(shield.done());
    const arm=pivot(flank,2.49,.15,1.58),upper=assembly(mat);
    horn(upper,basalt,[[0,0,0],[1.45,.13,.61],[2.64,.54,1.3],[3.61,.7,1.91]],[.8,.65,.5,.78]);
    for(let i=0;i<4;i++)upper.shell(shell,.41+i*.72,.15+i*.14,.18+i*.39,.83,.76,.77);
    arm.add(upper.done());
    const wrist=pivot(arm,3.54,.71,1.94),blade=pivot(wrist,0,.18,.19),claw=assembly(mat);
    hook(claw,basalt);blade.scale.set(1.89,1.94,1.25);blade.add(claw.done());
    organ(wrist,'claw'+d,0,0,1.25,.95);
    const guard=pivot(wrist,0,.04,1.51),bracer=assembly(mat);
    for(let j=0;j<3;j++)bracer.shell(j%2?shell:basalt,0,.51-j*.47,.08,1.12-j*.042,.68,.64);
    for(let j=0;j<4;j++){
      const y=.79-j*.43;
      scute(bracer,shell,[[-1.05,y-.29,-.12,.04,.01],[-.65,y,.31,.31,.38],[.11,y+.12,.54,.38,.34],[.92,y,.18,.32,.38],[1.63,y+.34,-.48,.02,.01]]);
    }
    guard.add(bracer.done());
    sides.push({d,eye,jaw,palp,breast,arm,blade,guard});
  }
  // Two links per walking leg solve to a planted toe during the stance half-cycle.
  const thigh=assembly(mat,1.41),shin=assembly(mat,1.21);
  horn(thigh,shell,[[0,0,0],[.21,1.38,0],[.15,2.66,0],[0,3.65,0]],[.76,.65,.43,.57]);
  thigh.shell(basalt,0,3.57,0,.65,.67,.67);
  horn(shin,basalt,[[0,0,0],[0,1.67,.22],[0,3.67,.24],[0,5.35,0]],[.49,.56,.29,.04]);
  for(let j=0;j<5;j++)shin.shell(j%2?shell:basalt,0,.39+j*.63,.19,.65-j*.054,.71,.64-j*.055);
  for(let i=0;i<4;i++){
    const y=.24+i*.66;
    horn(shin,shell,[[0,y,0],[0,y+.24,.58],[0,y+.54,.81],[0,y+.62,1.22]],[.38,.28,.14,.007]);
  }
  const upperLeg=thigh.done(),lowerLeg=shin.done();
  for(const d of [-1,1])for(let i=0;i<3;i++){
    const upper=upperLeg.clone(),lower=lowerLeg.clone();root.add(upper,lower);
    legs.push({d,i,upper,lower,hip:new V(),knee:new V(),toe:new V(),last:0});
  }
  const axis=new V(0,1,0),dir=new V(),side=new V();
  function point(link,a,b,len){
    dir.subVectors(b,a);link.position.copy(a);link.scale.y=dir.length()/len;
    link.quaternion.setFromUnitVectors(axis,dir.normalize());
  }
  const shard=new T.Mesh(new T.OctahedronGeometry(1),new T.MeshStandardMaterial({color:shell,roughness:.52}));
  for(let i=0;i<22;i++){
    const mesh=shard.clone();parent.add(mesh);mesh.visible=false;
    fragments.push({mesh,v:new V()});
  }
  function shed(center){
    fragments.forEach(({mesh,v},i)=>{
      const a=2.4*i;
      mesh.visible=true;mesh.position.copy(center);
      mesh.scale.set(.1+.22*(i%4),.088,.19+.12*(i%3));
      v.set(6*sin(a),2+i%7,4*cos(a));
    });
  }
  function move(t,dt,{part='',lift=0,bite=0,grip=0,stun=0,fall=0,broken,step}={}){
    const stride=t*6.8,run=1-Math.max(grip,fall);
    body.position.y=3.86+.17*cos(stride*2)*run+.52*stun+grip*.94-2.16*fall;
    body.rotation.set(-.08*stun+.09*bite,.038*sin(stride*.5)*run,.055*sin(stride)*run+.86*fall);
    head.position.y=.53+.14*sin(stride)*run+grip*2.75+(part==='throat'?1.49*lift:0);
    head.rotation.x=.07*sin(stride+.7)-.26*stun-.25*grip-.18*lift+.25*bite;
    head.rotation.z=.054*sin(t*3)+stun*.22;
    for(const s of sides){
      const {d,jaw,palp,arm,blade,guard,breast,eye}=s,claw='claw'+d;
      const reach=part===claw?lift:0,open=part==='mouth'||part==='throat'?lift:.05;
      jaw.rotation.z=.12+open*.92+.14*sin(t*4+d)+.34*stun;
      palp.rotation.z=open*1.32+.2*sin(11*t+d);
      breast.rotation.y=-1.48*grip-(part==='throat'?.65*lift:0);
      arm.rotation.z=.04+.104*sin(stride+d*1.51)*run+.51*reach-.28*grip-.37*stun;
      // A missed interruption drives the raised hook in across the deck.
      const swipe=part===claw?bite:0;
      arm.rotation.y=-.17*reach-.94*grip-1.18*swipe;
      arm.rotation.z-=.72*swipe;
      guard.position.set(reach*1.17,.04+.17*reach,1.51-1.79*reach);
      blade.rotation.z=-.24-2.11*reach+.73*swipe+.18*sin(stride+d)*run+.3*grip;
      guard.rotation.x=2.3*reach;
      guard.visible=!broken?.has(claw);
      eye.scale.setScalar(broken?.has('eye'+d)?.69:1);
    }
    for(const {group,id,size} of organs){
      const active=part===id;
      group.visible=id==='heart'?grip>.24:id==='mouth'?active||bite>.24:id==='throat'?active:active||!broken?.has(id);
      if(id==='mouth')group.position.z=1.52+.57*lift;
      if(id==='throat')group.position.z=3.69+1.52*lift;
      group.scale.setScalar(size*(active?1+.052*sin(t*16):.74));
    }
    for(const l of legs){
      const {i,d,hip,knee,toe}=l,phase=stride+PI*(i+(d<0?1:0));
      const swing=Math.max(0,sin(phase))*run;
      hip.set(d*2.4,body.position.y-.35,1.38-2.15*i);
      toe.set(d*(7.38+.46*sin(i*4)-fall*1.8),swing*.97,2.49-i*3.39-1.25*cos(phase)*run);
      dir.subVectors(toe,hip);
      const dist=dir.length(),along=(3.65**2-5.35**2+dist**2)/(2*dist);
      dir.normalize();side.set(.8*d,1,.14*(1-i)).addScaledVector(dir,-side.dot(dir)).normalize();
      knee.copy(hip).addScaledVector(dir,along).addScaledVector(side,Math.sqrt(Math.max(0,3.65**2-along**2)));
      point(l.upper,hip,knee,3.65);point(l.lower,knee,toe,5.35);
      if(step&&swing===0&&l.last>0)step(root.localToWorld(toe.clone()),i);
      l.last=swing;
    }
    for(const {mesh,v} of fragments)if(mesh.visible){
      mesh.position.addScaledVector(v,dt);v.y-=16*dt;mesh.rotation.x+=dt*7;mesh.rotation.y+=dt*11;
      if(mesh.position.y<0)mesh.visible=false;
    }
  }
  function hide(){root.visible=false;for(const f of fragments)f.mesh.visible=false;}
  return {root,move,hide,shed,at:id=>nodes[id].getWorldPosition(new V())};
}
