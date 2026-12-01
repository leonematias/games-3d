import * as T from 'three';
import {canvasTexture} from './city.js';
import {cabSpecs} from './cab-specs.js';
import {glazing,driverParts} from './fleet-finish.js';
import {paintMat,mesh,box,shell,rail,batch} from './mesh-parts.js';

// Front is -Z. The axle shoulders and wheel openings are cut into the sheet metal.
const frontAxle=-1.42,rearAxle=1.39,radius=.35;
const stations=[ // length, half-width, shoulder height
  [-2.37,.77,.70],[-2.28,.91,.76],[-1.90,.965,.84],[-1.42,1.01,.89],
  [-.98,.955,.88],[-.69,.926,.91],[.12,.918,.94],[.85,.945,.96],
  [1.39,1.015,.99],[1.90,.984,1.00],[2.22,.945,.96],[2.32,.885,.89]
];
function section(z){
  const i=stations.findIndex(p=>p[0]>=z);
  if(i<=0)return i===0?stations[0].slice(1):stations.at(-1).slice(1);
  const [a,w,h]=stations[i-1],[b,v,k]=stations[i],t=(z-a)/(b-a);
  return [T.MathUtils.lerp(w,v,t),T.MathUtils.lerp(h,k,t)];
}
function lettering(group,text,w,h,x,y,z,yaw=0,dark=false){
  const map=canvasTexture(512,96,c=>{
    c.fillStyle=dark?'#20252a':'#eee3be';c.fillRect(0,0,512,96);
    c.fillStyle=dark?'#eee3be':'#25272a';c.font='bold 66px sans-serif';
    c.textAlign='center';c.fillText(text,256,73,484);
  });
  const plate=mesh(group,new T.PlaneGeometry(w,h),new T.MeshStandardMaterial({map,roughness:.44}),x,y,z);
  plate.rotation.y=yaw;return plate;
}
function wheelAt(x,z,tyre,rim,alloy,dark){
  const hub=new T.Group(),side=Math.sign(x);hub.position.set(x,radius,z);hub.rotation.order='YXZ';
  function disc(mat,r,d,offset){
    const geo=new T.CylinderGeometry(r,r,d,36).rotateZ(Math.PI/2);
    return mesh(hub,geo,mat,side*offset,0,0);
  }
  disc(tyre,radius,.225,0);disc(alloy,.267,.03,.105);disc(dark,.234,.025,.125);
  // Five broad turbine blades with a diamond-cut outer lip.
  for(let j=0;j<5;j++){
    const a=j*2*Math.PI/5;
    const blade=new T.Shape();
    blade.moveTo(-.043,.045);blade.lineTo(.025,.045);blade.lineTo(.108,.209);
    blade.lineTo(.046,.24);blade.lineTo(-.047,.124);blade.closePath();
    const geo=new T.ExtrudeGeometry(blade,{depth:.014,bevelEnabled:false});
    geo.rotateZ(a);geo.rotateY(side*Math.PI/2);mesh(hub,geo,rim,side*.14,0,0);
  }
  mesh(hub,new T.TorusGeometry(.292,.006,6,40).rotateY(Math.PI/2),dark,side*.113,0,0);
  for(let i=0;i<5;i++){const a=i*2*Math.PI/5;mesh(hub,new T.SphereGeometry(.012,8,5),alloy,side*.168,.051*Math.cos(a),.051*Math.sin(a));}
  disc(alloy,.07,.026,.15);disc(dark,.043,.028,.162);
  batch(hub);hub.name='Wheel RS';hub.userData.detachableWheel=true;hub.children.find(o=>o.material===tyre).name='Tread';
  return hub;
}

export function meridianRS(paint=paintMat(cabSpecs('meridian').paint,.46,.24)){
  const root=new T.Group(),body=new T.Group();root.name='Meridian RS';root.add(body);
  const dark=paintMat('#24272b',.23,.38),rubber=paintMat('#16181a',.03,.82);
  const satin=paintMat('#93988e',.78,.24),rim=paintMat('#b6ac92',.70,.23);
  const glass=glazing(),tail=new T.MeshStandardMaterial({color:'#9c2424',emissive:'#b01415',emissiveIntensity:.65});
  const head=new T.MeshStandardMaterial({color:'#fbefce',emissive:'#ffe8b8',emissiveIntensity:.65});
  const amber=new T.MeshStandardMaterial({color:'#e29a37',emissive:'#cc7618',emissiveIntensity:.32});
  const rings=[];
  const cuts=new Set(stations.map(s=>s[0]));
  for(let i=1;i<95;i++)cuts.add(-2.37+4.69*i/95);
  for(const axle of [frontAxle,rearAxle])for(let i=0;i<=24;i++)cuts.add(axle+.41*Math.cos(Math.PI*i/24));
  cuts.add(-.86);cuts.add(1.63);
  const lengths=[...cuts].sort((a,b)=>a-b).filter((z,i,a)=>!i||z-a[i-1]>.00001);
  for(const z of lengths){
    const [w,h]=section(z),a=Math.min(Math.abs(z-frontAxle),Math.abs(z-rearAxle));
    const lip=a<=.410001?radius+Math.sqrt(Math.max(0,.41**2-a*a)):.245;
    rings.push([[-w*.78,.23,z],[w*.78,.23,z],[w*.85,lip,z],[w*.99,lip,z],[w,lip+.028,z],
      [w*.997,Math.max(h-.125,lip+.045),z],[w*.96,h-.026,z],[w*.89,h,z],[w*.84,h+.006,z],[w*.52,h+.018,z],[0,h+.025,z],
      [-w*.52,h+.018,z],[-w*.84,h+.006,z],[-w*.89,h,z],[-w*.96,h-.026,z],[-w*.997,Math.max(h-.125,lip+.045),z],[-w,lip+.028,z],[-w*.99,lip,z],[-w*.85,lip,z]]);
  }
  const skin=shell(body,rings,paint,'Paint').geometry;
  // Leave the interior open between the cowl and parcel shelf. Use both
  // cross-section tangents to keep reflections smooth across the wheel cuts.
  const indices=[],stride=rings[0].length,normals=skin.attributes.normal;
  const along=new T.Vector3(),around=new T.Vector3(),v=new T.Vector3(),point=new T.Vector3();
  for(let i=0;i<rings.length;i++)for(let j=0;j<stride;j++){
    const ring=rings[i],before=ring[(j+stride-1)%stride],after=ring[(j+1)%stride];
    around.fromArray(ring[j]).sub(point.fromArray(before)).normalize();
    v.fromArray(after).sub(point.fromArray(ring[j])).normalize();around.add(v);
    along.fromArray(rings[Math.min(rings.length-1,i+1)][j]).sub(point.fromArray(rings[Math.max(0,i-1)][j]));
    around.cross(along).normalize();normals.setXYZ(i*stride+j,around.x,around.y,around.z);
  }
  const sideCount=(rings.length-1)*stride*6;
  for(let n=0;n<sideCount;n+=3){
    const a=skin.index.getX(n),b=skin.index.getX(n+1),c=skin.index.getX(n+2);
    const skip=[a,b,c].every(k=>k%stride>=8&&k%stride<=12&&lengths[Math.floor(k/stride)]>=-.86&&lengths[Math.floor(k/stride)]<=1.63);
    if(!skip)indices.push(a,b,c);
  }
  // End caps have their own normals. Sharing shoulder normals across a
  // flat fascia would bend the reflection between the headlamps.
  const pos=Array.from(skin.attributes.position.array),ns=Array.from(normals.array);
  for(const end of [0,rings.length-1]){
    const base=pos.length/3,ring=rings[end],sign=end?1:-1;
    for(const point of ring){pos.push(...point);ns.push(0,0,sign);}
    for(let i=1;i<stride-1;i++)indices.push(base,base+(end?i:i+1),base+(end?i+1:i));
  }
  skin.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  skin.setAttribute('normal',new T.Float32BufferAttribute(ns,3));skin.setIndex(indices);

  // The tall glazed cabin and long sloping rear screen define the touring silhouette.
  const cabin=[[-.87,.825,.89,.92],[-.34,.84,.905,1.47],[-.18,.84,.91,1.51],
    [.67,.85,.94,1.51],[.92,.835,.953,1.45],[1.64,.82,.985,1.035]];
  shell(body,cabin.map(([z,w,y,h])=>[[-w,y,z],[w,y,z],[w*.81,h-.035,z],[w*.55,h,z],
    [-w*.55,h,z],[-w*.81,h-.035,z]]),glass,'Glass');
  shell(body,[[-.335,.69,1.477],[-.19,.685,1.515],[.66,.69,1.515],[.92,.686,1.45]]
    .map(([z,w,h])=>[[-w,h-.026,z],[w,h-.026,z],[w,h,z],[w*.68,h+.018,z],[-w*.68,h+.018,z],[-w,h,z]]),paint,'Roof');
  // One printed side panel per flank, projected onto the actual door profile.
  const sideMap=canvasTexture(1024,256,c=>{
    c.fillStyle='#363734';c.fillRect(0,210,1024,19);c.fillStyle='#f4d99d';c.fillRect(0,232,1024,7);
    c.fillStyle='#eadbb7';c.beginPath();c.arc(317,114,77,0,Math.PI*2);c.fill();
    c.strokeStyle='#463c34';c.lineWidth=5;c.beginPath();c.arc(317,114,66,0,Math.PI*2);c.stroke();
    c.fillStyle='#352f2a';c.textAlign='center';c.font='italic bold 85px Georgia';c.fillText('04',315,143);
    c.textAlign='left';c.font='bold 32px Georgia';c.fillText('SAN PALOMA',415,113);c.font='18px monospace';c.fillText('C A B   C O .',417,143);
  });
  const graphics=new T.MeshStandardMaterial({map:sideMap,transparent:true,alphaTest:.2,side:T.DoubleSide,roughness:.42});
  for(const side of [-1,1]){
    const pts=[],uv=[],idx=[];
    for(let i=0;i<=48;i++){
      const t=i/48,z=-.98+1.96*t,[w,h]=section(z);
      for(const [y,u] of [[.40,0],[h-.135,1]]){pts.push(side*(w*.997+.007),y,z);uv.push(side>0?1-t:t,u);}
      const n=i*2;if(n)idx.push(n-2,n,n-1,n-1,n,n+1);
    }
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pts,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();mesh(body,g,graphics);
  }
  const stripeMat=paintMat('#343938',.35,.28);
  // Offset twin hood stripes follow the crown and stop at the cowl.
  for(const [x,width] of [[.33,.145],[.445,.037]]){
    const verts=[],ids=[];
    for(const [z,,h] of stations.filter(s=>s[0]<=-.98)){
      const n=verts.length/3;verts.push(x-width/2,h+.028,z,x+width/2,h+.028,z);
      if(n)ids.push(n-2,n,n-1,n-1,n,n+1);
    }
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));geo.setIndex(ids);geo.computeVertexNormals();mesh(body,geo,stripeMat);
  }
  for(const side of [-1,1]){
    const at=(x,y,z)=>[side*x,y,z];
    rail(body,paint,at(.82,.91,-.86),at(.676,1.457,-.32),.036);
    rail(body,dark,at(.844,.925,-.07),at(.681,1.48,-.065),.033);
    rail(body,paint,at(.677,1.451,.89),at(.817,1.005,1.61),.066);
    rail(body,satin,at(.83,.91,-.83),at(.85,.952,.87),.014);
    rail(body,satin,at(.85,.952,.87),at(.82,1.0,1.6),.014);
    for(const z of [-.20,.78]){
      const [w,h]=section(z);
      box(body,dark,side*w,h-.16,z,.035,.055,.15);
      box(body,satin,side*(w+.021),h-.147,z,.026,.019,.122);
    }
    rail(body,dark,at(.81,.99,-.68),at(.99,1.026,-.59),.032);
    const mirror=mesh(body,new T.SphereGeometry(1,14,8),paint,...at(1.008,1.046,-.60));mirror.scale.set(.106,.068,.143);
    box(body,dark,side*.928,.255,-.005,.078,.092,1.83);
    rail(body,satin,at(.961,.293,-.90),at(.961,.293,.91),.014);
    rail(body,dark,at(.918,.36,-.065),at(.921,.85,-.065),.008);
  }

  // A recessed front grille with four round projectors; triple upright rear lenses.
  box(body,dark,0,.553,-2.373,1.58,.252,.058);
  for(let i=0;i<5;i++)box(body,satin,0,.47+i*.04,-2.409,.60,.009,.015);
  for(const side of [-1,1]){
    for(const x of [.475,.707]){
      mesh(body,new T.CylinderGeometry(.113,.11,.035,28).rotateX(Math.PI/2),satin,side*x,.581,-2.409);
      mesh(body,new T.SphereGeometry(1,20,10),head,side*x,.581,-2.432).scale.set(.09,.09,.025);
      for(const dy of [-.047,-.018,.018,.047]){
        const chord=Math.sqrt(.09**2-dy**2);
        rail(body,satin,[side*x-chord*.86,.581+dy,-2.451],[side*x+chord*.86,.581+dy,-2.451],.0028);
      }
    }
    box(body,amber,side*.77,.374,-2.385,.14,.044,.041);
    box(body,dark,side*.655,.67,2.322,.48,.252,.07);
    for(let i=0;i<3;i++)box(body,tail,side*(.483+i*.153),.676,2.366,.092,.18,.026);
    mesh(body,new T.CylinderGeometry(.069,.071,.20,24).rotateX(Math.PI/2),satin,side*.69,.262,2.28);
    mesh(body,new T.CircleGeometry(.052,24),dark,side*.69,.262,2.383);
  }
  box(body,dark,0,.664,2.324,1.74,.261,.046);
  box(body,satin,0,.785,2.348,1.70,.012,.012);
  for(const side of [-1,1])for(let i=0;i<3;i++)for(const y of [.624,.655,.686,.717]){
    box(body,dark,side*(.483+i*.153),y,2.38,.086,.007,.01);
  }
  box(body,dark,0,.307,-2.34,1.82,.08,.14);box(body,dark,0,.348,2.29,1.79,.12,.14);
  box(body,dark,0,.936,2.15,1.76,.063,.23).rotation.x=-.16;
  lettering(body,'M E R I D I A N    R S',.67,.073,0,.720,2.35,0,true);
  lettering(body,'SP · RS 04',.38,.105,0,.584,2.351);
  const fabric=paintMat('#403e38',.02,.92),dashboard=paintMat('#303237',.09,.71);
  box(body,dashboard,0,.49,.32,1.69,.12,2.66);
  box(body,dashboard,0,.902,-.69,1.54,.13,.33).rotation.x=-.12;
  box(body,fabric,0,.76,.80,1.43,.14,.41);box(body,fabric,0,.889,1.04,1.44,.35,.12).rotation.x=.15;
  box(body,dashboard,0,.967,1.37,1.57,.061,.50);
  for(const x of [-.39,.39]){
    box(body,fabric,x,.73,-.025,.53,.13,.53);
    box(body,fabric,x,.948,.12,.49,.44,.125).rotation.x=.15;
  }
  const steering=mesh(body,new T.TorusGeometry(.147,.016,8,26),dark,-.38,1.05,-.52);steering.rotation.x=.32;
  body.add(driverParts(false,-.42));
  for(let i=1;i<=7;i++){
    const t=i/8,z=.92+.72*t,y=1.452-.412*t;
    rail(body,dark,[-.58,y,z+.012],[.58,y,z+.012],.0035);
  }
  box(body,dark,0,1.558,.20,.60,.048,.27);
  const lens=paintMat('#e9ddb7',.08,.32);
  box(body,lens,0,1.639,.20,.54,.133,.20);
  const signs=[lettering(body,'TAXI',.48,.106,0,1.644,.302),lettering(body,'TAXI',.48,.106,0,1.644,.098,Math.PI)];
  const vacant=signs[0].material.map;
  const hired=canvasTexture(512,96,c=>{
    c.fillStyle='#253e33';c.fillRect(0,0,512,96);c.fillStyle='#fff1c4';c.font='bold 66px sans-serif';c.textAlign='center';c.fillText('HIRED',256,73);
  });
  batch(body);
  for(const o of body.children){
    if(o.material===paint)o.name='Paint';
    if(o.material===glass){o.name='Glass';o.castShadow=false;glass.side=T.FrontSide;}
    if(o.material===dark)o.name='Body';
    if(o.material===satin)o.name='Chrome';
    if(o.material===graphics)o.name='Door livery';
  }
  const wheels=[];
  for(const x of [-.90,.90])for(const z of [frontAxle,rearAxle]){
    const wheel=wheelAt(x,z,rubber,rim,satin,dark);wheels.push(wheel);root.add(wheel);
  }
  return {root,body,wheels,tail,radius,setHired(occupied){
    for(const sign of signs)sign.material.map=occupied?hired:vacant;
  }};
}
