import * as T from 'three';
import {cabSpecs} from './cab-specs.js';
import {paintMat,mesh,shell,box,rail,badge,batch} from './mesh-parts.js';

// Shared GT axle spacing. Each surface is lofted from its own shoulder and
// spine profiles, with the wheel cutouts following the tire envelopes.
export function hyperTaxi(id,paint=paintMat(cabSpecs(id).paint,.48,.23)){
  const vx=id==='vxr',root=new T.Group(),body=new T.Group(),trim=new T.Group();
  root.name=cabSpecs(id).name;root.add(body);body.add(trim);
  const carbon=paintMat('#141823',.35,.32),glass=paintMat('#182635',.58,.13),
    accent=paintMat(vx?'#ffbd58':'#47efef',.4,.24),alloy=paintMat(vx?'#e5bb79':'#ccdce5',.75,.20);
  const head=new T.MeshStandardMaterial({color:0xecffff,emissive:0xccefff,emissiveIntensity:1.5});
  const tail=new T.MeshStandardMaterial({color:0xff2231,emissive:0xff1425});
  const stations=vx?
    [[-2.29,.84,.49],[-2,.96,.61],[-1.36,1.02,.82],[-.83,.96,.78],[.12,.88,.74],[.82,1.035,.88],[1.34,1.06,.91],[1.96,1.025,.87],[2.23,.94,.82]]:
    [[-2.29,.62,.50],[-2.05,.91,.65],[-1.36,1.025,.82],[-.79,.96,.75],[.25,.92,.72],[1.34,1.05,.86],[1.91,1.01,.79],[2.23,.85,.72]];
  const path=new T.CatmullRomCurve3(stations.map(([z,w,h])=>new T.Vector3(w,h,z)));
  const half=(points,z)=>[...points,...points.slice().reverse().map(([x,y])=>[-x,y])].map(([x,y])=>[x,y,z]);
  const rings=path.getPoints(116).map(({x:w,y:h,z})=>{
    const d=Math.min(Math.abs(z+1.36),Math.abs(z-1.34));
    const low=d<.385?.32+Math.sqrt(.385**2-d*d):.21;
    return half([[.7,.205],[w*.92,low],[w,Math.max(low+.012,h-.19)],[w*.99,h-.055],
      [w*.91,h],[w*.75,h-.024],[w*.55,h-(vx?.104:.065)],[.16,h-.05]],z);
  });
  shell(body,rings,paint,'Paint');
  const canopy=vx?[[-1.25,.77,.75],[-.46,.81,1.21],[-.23,.8,1.265],[.42,.79,1.25],[1.28,.63,.83]]:
    [[-1.38,.68,.77],[-.65,.81,1.13],[-.33,.82,1.26],[-.08,.81,1.30],[.35,.79,1.28],[.8,.7,1.14],[1.59,.48,.8]];
  shell(body,canopy.map(([z,w,h])=>half([[w,.6],[w,.72],[w*.74,h-.048],[w*.58,h],[.13,h+.012]],z)),glass,'Glass');
  const line=(m,a,b,r)=>rail(trim,m,a,b,r);
  const block=(...args)=>box(trim,...args);
  for(const s of [-1,1]){
    const stripe=(m,x,y,z,X,Y,Z,r)=>line(m,[s*x,y,z],[s*X,Y,Z],r);
    for(let i=1;i<canopy.length;i++){
      const [z,w,h]=canopy[i-1],[Z,W,H]=canopy[i];
      stripe(paint,w*.74,h-.04,z,W*.74,H-.04,Z,.027);
    }
    stripe(carbon,.79,.735,.27,.59,1.225,.35,.032);
    stripe(carbon,.76,.83,-.65,1.035,.915,-.57,.023);
    mesh(trim,new T.SphereGeometry(1,16,8),paint,s*1.026,.93,-.56).scale.set(.103,.051,.123);
    block(carbon,s*.965,.23,0,.14,.092,1.84);
    stripe(accent,1.038,.229,-.863,1.038,.229,.842,.012);
    // Recessed side blade and the painted flying buttress behind the cabin.
    const panel=(mat,points)=>{
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(points.flatMap(([x,y,z])=>[s*x,y,z]),3));
      geo.setIndex([0,1,2,2,3,0]);geo.computeVertexNormals();
      mat.side=T.DoubleSide;mesh(trim,geo,mat);
    };
    panel(carbon,[[.937,.43,-.05],[1.022,.43,.62],[1.044,.725,.83],[.959,.564,.16]]);
    stripe(accent,.941,.431,-.04,1.025,.431,.62,.007);
    stripe(accent,1.025,.431,.62,1.046,.725,.83,.009);
    for(let j=0;j<3;j++)stripe(alloy,1.019,.473+j*.052,.555,1.035,.48+j*.058,.634+j*.04,.006);
    stripe(carbon,.947,.644,.12,.94,.645,-.05,.011);
    if(vx)stripe(paint,.59,1.2,.39,.86,.849,1.77,.063);
    for(let i=0;i<(vx?3:1);i++){
      const x=.58+.091*i;
      stripe(head,x,.525,-2.23,vx?x+.105:.89,vx?.65:.724,vx?-1.95:-1.83,vx?.013:.021);
    }
    const outer=vx?.822:.605;
    panel(carbon,[[.34,.254,-2.296],[outer-.051,.254,-2.296],[outer,.433,-2.296],[.46,.41,-2.296]]);
    for(let i=0;i<3;i++)stripe(alloy,.45,.288+.036*i,-2.3,outer-.043,.29+.036*i,-2.3,.006);
    stripe(accent,.35,.245,-2.30,outer-.05,.245,-2.30,.009);
    stripe(accent,.35,.245,-2.30,.455,.41,-2.30,.009);
    // Follow the curved hood rather than projecting flat decals across it.
    const hood=rings.filter(r=>r[0][2]<-1.33);
    for(let i=1;i<hood.length;i++){
      const at=(r,x)=>[x,r[7][1]+.004,r[7][2]];
      const x=vx?.024:.106,w=vx?.093:.011;
      panel(vx?carbon:accent,[at(hood[i-1],x),at(hood[i-1],x+w),at(hood[i],x+w),at(hood[i],x)]);
    }
    if(vx){
      block(carbon,s*.555,.956,1.95,.05,.316,.14).rotation.x=.23;
      block(carbon,s*1.003,1.115,2.012,.034,.15,.34);
      for(const x of [.535,.777]){
        mesh(trim,new T.TorusGeometry(.088,.019,8,32),tail,s*x,.61,2.297);
        mesh(trim,new T.TorusGeometry(.052,.006,6,24),tail,s*x,.61,2.294);
      }
      for(const x of [.14,.28])mesh(trim,new T.TorusGeometry(.051,.011,8,24),alloy,s*x,.284,2.30);
    }else{
      stripe(tail,0,.562,2.292,.61,.562,2.292,.018);
      stripe(tail,.61,.562,2.292,.813,.617,2.292,.023);
      stripe(tail,.813,.617,2.292,.728,.519,2.292,.018);
      stripe(accent,.29,.296,2.302,.76,.296,2.302,.011);
    }
    for(let i=0;i<4;i++)block(carbon,s*(.40+i*.11),.227,2.126,.025,.151,.33);
  }
  shell(trim,[[-2.31,vx?.86:.65],[-2.1,.929],[-1.79,1.005]].map(([z,w])=>
    half([[w,.18],[w,.214]],z)),carbon,'Splitter');
  block(carbon,0,.31,-2.289,.66,.119,.018);
  block(carbon,0,vx?.611:.566,2.244,vx?1.808:1.69,vx?.242:.156,.08);
  block(carbon,0,.27,2.23,1.64,.164,.12);
  if(vx){
    block(carbon,0,1.12,2.02,2,.055,.285).rotation.x=-.11;
    block(accent,0,1.141,2.161,1.99,.014,.02);
    for(let i=0;i<7;i++)block(carbon,0,.869-i*.005,1.29+i*.09,1.06,.026,.058);
  }else{
    block(carbon,0,.723,2.175,1.72,.043,.14).rotation.x=-.26;
    for(let i=0;i<4;i++)block(carbon,0,.793-i*.012,1.63+i*.09,.75,.02,.046);
  }
  const y=vx?1.327:1.36;
  block(carbon,0,y,.02,.45,.105,.18);
  batch(trim);
  badge(body,'TAXI',.413,.089,0,y,.112);
  badge(body,'TAXI',.413,.089,0,y,-.072).rotation.y=Math.PI;
  badge(body,vx?'S T R A D A':'A S T E R',.57,.082,0,vx?.62:.485,2.289);
  badge(body,vx?'SP • VXR':'SP • ION',.34,.085,0,vx?.427:.355,2.301);
  const wheels=[];
  for(const s of [-1,1])for(const z of [-1.36,1.34]){
    const w=new T.Group();w.userData.detachableWheel=true;
    for(const [r,d,m] of [[.33,.233,carbon],[.267,.239,alloy],[.242,.251,carbon],[.057,.298,accent]]){
      mesh(w,new T.CylinderGeometry(r,r,d,36),m).rotation.z=Math.PI/2;
    }
    for(let i=0;i<(vx?7:5);i++){
      const a=i*2*Math.PI/(vx?7:5);
      for(const offset of [-1,1]){
        const b=a+(vx?.13:.38)+.105*offset;
        rail(w,alloy,[s*.135,.055*Math.cos(a),.055*Math.sin(a)],[s*.135,.248*Math.cos(b),.248*Math.sin(b)],vx?.011:.014);
      }
    }
    batch(w);w.position.set(.91*s,.33,z);root.add(w);wheels.push(w);
  }
  return {root,body,wheels,tail};
}
