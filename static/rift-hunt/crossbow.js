import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {microstructure} from './microstructure.js';
import {grip} from './grip.js';
import {capacity,cycle,reloadTime,swapTime} from './arrows.js';

const V=(...xyz)=>new T.Vector3(...xyz),tau=Math.PI*2;
const up=V(0,1,0);
const mat=(color,roughness=.58,extra={})=>new T.MeshStandardMaterial({color,roughness,...extra});
const bone=mat(0xc49f6e),horn=mat(0x301b14,.36),pitch=mat(0x130f0b),sinew=mat(0x956f48);
const flint=mat(0x7a8084,.26,{flatShading:true,metalness:.28}),jade=mat(0x4c9610,.28,{emissive:0x153c02,flatShading:true});
const cinder=mat(0xc6440a,.8,{emissive:0xb42b00});
const leather=mat(0x69321a),turquoise=mat(0x135151,.32);
const group=parent=>{const g=new T.Group();parent?.add(g);return g;};
function mesh(parent,g,m,x=0,y=0,z=0){
  const part=new T.Mesh(g,m);part.position.set(x,y,z);parent.add(part);return part;
}
function rod(root,m,a,b,r,r2=r,segments=10){
  const axis=b.clone().sub(a);
  const part=mesh(root,new T.CylinderGeometry(r2,r,axis.length(),segments),m);
  part.position.lerpVectors(a,b,.5);
  part.quaternion.setFromUnitVectors(up,axis.normalize());return part;
}
function box(root,m,x,y,z,w,h,d,b=.004){
  return mesh(root,new RoundedBoxGeometry(w,h,d,2,b),m,x,y,z);
}
function cord(root,m,points,r){
  return mesh(root,new T.TubeGeometry(new T.CatmullRomCurve3(points),points.length*2,r,6),m);
}
// Merge rigid pieces within one moving assembly, keeping a single draw per finish.
function batch(root){
  const buckets=new Map();
  for(const part of [...root.children]){
    part.updateMatrix();
    const g=part.geometry.index?part.geometry.toNonIndexed():part.geometry;
    g.applyMatrix4(part.matrix);
    if(!buckets.has(part.material))buckets.set(part.material,[]);
    buckets.get(part.material).push(g);root.remove(part);
  }
  for(const [m,parts] of buckets)mesh(root,mergeGeometries(parts),m);
  return root;
}
function timber(){
  const c=document.createElement('canvas');c.width=1024;c.height=256;
  const ctx=c.getContext('2d'),pixels=ctx.createImageData(c.width,c.height);
  let seed=31;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const fibers=microstructure().image;
  for(let j=0;j<256;j++)for(let i=0;i<1024;i++){
    const u=i/1024*tau,v=j/256*tau;
    const index=4*((i%fibers.width)+fibers.width*j);
    const ring=fibers.data[index]/255-.5,checks=fibers.data[index+2]/255;
    const t=v+.15*ring+.028*Math.sin(3*u+2*v)+.042*Math.sin(u+8*v)+.012*Math.sin(4*u+3*v);
    const grain=.74+.41*ring+.29*checks+.14*Math.sin(18*t)+.065*Math.sin(114*t)+.08*Math.sin(t*44+Math.sin(u*4))+
      .24*rand()-.29*Math.pow(.5+.5*Math.cos(36*t+Math.sin(u)),10);
    const k=4*(i+1024*j);
    const seam=Math.pow(Math.max(0,Math.cos(63*t+8*ring)),18)*.43;
    const value=grain*(1-seam);
    pixels.data.set([143*value,91*value,52*value,255],k);
  }
  ctx.putImageData(pixels,0,0);
  const map=new T.CanvasTexture(c);
  map.colorSpace=T.SRGBColorSpace;map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=4;
  return mat(0xb39078,.55,{map,bumpMap:map,bumpScale:.0012});
}

// A faceted knapped blade. The two ridges meet a chipped outline.
function blade(root,m,outline,z,thick){
  const coords=[];
  for(let i=0;i<outline.length;i++){
    const [x,a]=outline[i],[u,b]=outline[(i+1)%outline.length];
    for(const sign of [-1,1])coords.push(x,0,a,u,0,b,0,thick*sign,-.033);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(coords,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(coords.length/3*2),2));
  g.computeVertexNormals();m.side=T.DoubleSide;
  return mesh(root,g,m,0,0,z);
}

export function flame(){
  const material=new T.ShaderMaterial({
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,
    uniforms:{clock:{value:0}},
    vertexShader:`varying vec2 st;
      void main(){st=uv;vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);
        p.xy+=position.xy*length(modelViewMatrix[0].xyz);gl_Position=projectionMatrix*p;}`,
    fragmentShader:`
      varying vec2 st;uniform float clock;
      float hash(vec2 p){return fract(sin(dot(p,vec2(23.21,49.6)))*30487.);}
      float fuzz(vec2 p){
        vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }
      void main(){
        vec2 p=(st-vec2(.5,.26))*vec2(2.6,1.65);
        float t=clock*3.7;
        float n=fuzz(p*vec2(5.,3.)-vec2(0,t))+.45*fuzz(12.*p-vec2(0.,t*2.));
        p.x+=p.y*(.22*sin(11.*p.y-t)+.36*(n-.7));
        float d=length(p*vec2(2.4,1.2))+.65*p.y+.44*(.6-n);
        float f=(1.-smoothstep(.15,.97,d))*smoothstep(-.22,.04,p.y);
        vec3 c=mix(vec3(1.,.15,.012),vec3(1.,.93,.38),f*f);
        gl_FragColor=vec4(c,clamp(f*1.6+.38*exp(-dot(p,p)*6.),0.,1.)*smoothstep(0.,.17,st.y));
      }`
  });
  return new T.Mesh(new T.PlaneGeometry(.20,.216),material);
}

export function arrow(type){
  const root=group(),body=group(root);
  rod(body,bone,V(0,0,.065),V(0,0,-.642),.0078,.006);
  const trim=[bone,jade,leather][type];
  for(const angle of [.21,2.3,4.4]){
    const fin=blade(body,trim,[[-.002,0],[.023,.012],[.021,-.062],[.004,-.123],[-.002,-.119]],.038,.002);
    fin.rotation.z=angle;
  }
  rod(body,horn,V(0,0,-.54),V(0,0,-.637),.011,.009);
  for(let i=0;i<8;i++)rod(body,i%3?sinew:trim,V(0,0,-.57-i*.006),V(0,0,-.575-i*.006),.012-i*.0003);
  // Roll the edges slightly for visibility, keeping the tip on the shaft's -Z axis.
  const head=(m,outline,z,thick)=>{blade(body,m,outline,z,thick).rotation.z=.24;};
  if(type===0){
    head(flint,[[0,-.148],[.028,-.074],[.022,-.069],[.046,-.002],[.01,-.018],[0,.008],
      [-.011,-.019],[-.046,-.002],[-.032,-.056],[-.036,-.06]],-.61,.013);
  }else if(type===1){
    head(jade,[[0,-.18],[.018,-.085],[.038,-.11],[.027,-.042],[.048,-.072],[.028,-.014],
      [0,.004],[-.028,-.014],[-.048,-.072],[-.027,-.042],[-.038,-.11],[-.018,-.085]],-.612,.014);
    for(let i=0;i<3;i++)rod(body,jade,V(0,0,-.538-i*.01),V(0,0,-.545-i*.01),.015);
  }else{
    rod(body,flint,V(0,0,-.64),V(0,0,-.758),.028,.0004);
    for(let i=0;i<8;i++)rod(body,i%2?leather:cinder,
      V(0,0,-.61-i*.009),V(0,0,-.62-i*.009),.023+.007*Math.sin(i*.46));
    const fire=flame();fire.position.set(0,.061,-.664);root.add(fire);
    root.userData.flame=fire;
  }
  batch(body);return root;
}

// Recurved laminated limbs. Follow each taper with strips of horn, bone
// edging and raised lashings. All coordinates are in the hand camera.
function limb(frame,wood,sign){
  const center=t=>V(sign*(.036+t*.51),.005+.022*Math.sin(Math.PI*t)+.005*t,
    -.496+.31*t*t-.062*Math.pow(t,10));
  const point=(t,a,scale=1)=>{
    const p=center(t),h=(.042-.026*t)*scale,w=(.048-.032*t)*scale;
    const f=v=>Math.sign(v)*Math.pow(Math.abs(v),.46);
    p.y+=h*f(Math.sin(a));p.z+=w*f(Math.cos(a));return p;
  };
  const g=new T.PlaneGeometry(1,1,44,16),{position,uv}=g.attributes;
  for(let i=0;i<position.count;i++){
    const u=uv.getX(i),v=uv.getY(i);
    const p=point(u,v*tau*sign);
    position.setXYZ(i,p.x,p.y,p.z);uv.setXY(i,u,v*1.28);
  }
  g.computeVertexNormals();wood.side=T.DoubleSide;mesh(frame,g,wood);
  for(const a of [.54,1.86,2.4]){
    cord(frame,a===1.86?horn:bone,Array.from({length:26},(_,i)=>point(i/25,a)),.0024);
  }
  for(const [u,count] of [[.045,9],[.39,6],[.76,5],[.95,5]]){
    for(let i=0;i<count;i++){
      const t=u+i*.011;
      cord(frame,i===1||i===count-2?turquoise:i%2?leather:sinew,
        Array.from({length:17},(_,j)=>point(t,tau*j/16,1.05)),.0038);
    }
  }
  // Dark incised chevrons fade out toward the recurve.
  for(let i=0;i<8;i++){
    const u=.16+.026*i;
    for(const a of [-1,1]){
      cord(frame,horn,[point(u,a*.49,1.015),point(u+.012,a*.26,1.015),point(u+.024,0,1.015)],.0016);
    }
  }
  const tip=center(1);rod(frame,horn,center(.948),tip,.022,.018);
  rod(frame,bone,tip,tip.clone().add(V(sign*.019,.012,-.041)),.018,.002);
  return tip;
}

export function crossbow(){
  const root=group(),frame=group(root),wood=timber();
  // A coarse, low-contrast version of the grain breaks up the bindings.
  const hide=wood.map.clone();
  hide.repeat.set(1,2);hide.needsUpdate=true;
  for(const surface of [leather,bone,horn,sinew,turquoise]){
    surface.bumpMap=hide;
    surface.bumpScale=.00038;
    surface.roughnessMap=hide;
  }
  // Bind all wear to the original piece, including while the barrel turns.
  for(const part of [wood,leather,bone,horn,sinew,turquoise]){
    part.customProgramCacheKey=()=>'carved-'+part.color.getHex();
    part.onBeforeCompile=shader=>{
      shader.uniforms.grainTile={value:microstructure()};
      shader.vertexShader='varying vec3 localBow;\n'+shader.vertexShader.replace(
        '#include <begin_vertex>','#include <begin_vertex>\n localBow=position;');
      shader.fragmentShader='varying vec3 localBow;uniform sampler2D grainTile;\n'+shader.fragmentShader.replace(
        '#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        vec2 grainST=localBow.xy+localBow.z*vec2(.32,.72);
        vec4 pores=texture2D(grainTile,grainST*6.4);
        vec4 rub=texture2D(grainTile,grainST*2.6);
        float ingrained=smoothstep(.28,.68,rub.r+.18*(pores.b-.5));
        float nicks=smoothstep(.74,.94,pores.a)*smoothstep(.55,.77,rub.r);
        float split=sin(1532.*localBow.y+83.*localBow.x+7.*rub.r);
        diffuseColor.rgb*=.43+.61*ingrained+.4*pores.b;
        diffuseColor.rgb+=vec3(.14,.086,.039)*(nicks+.42*smoothstep(.94,1.,split)*ingrained);
        roughnessFactor=clamp(roughnessFactor+.32*(1.-ingrained)+.12*pores.b,.25,.88);
        `);
    };
  }
  const drum=group(root),barrel=group(drum),shafts=[],strings=[];
  drum.position.set(0,-.047,0);
  box(frame,wood,0,-.063,-.38,.115,.113,.39,.023);
  box(frame,wood,0,-.142,-.04,.096,.075,.63,.025);
  box(frame,horn,0,.005,-.388,.093,.04,.404);
  for(const s of [-1,1]){
    box(frame,bone,s*.022,.024,-.383,.009,.012,.398);
    box(frame,wood,s*.047,.009,-.373,.025,.051,.392);
    for(let j=0;j<6;j++){
      const z=-.27-j*.041;
      box(frame,bone,s*.047,.035,z,.012,.002,.012,.001).rotation.y=.785;
    }
    box(frame,horn,s*.065,-.003,-.486,.048,.118,.139,.018);
    const stud=(m,z,r)=>rod(frame,m,V(s*.074,.029,z),V(s*.074,.029,z+.005),r,r,16);
    stud(bone,-.419,.009);
    stud(turquoise,-.415,.006);
    for(let j=0;j<6;j++)box(frame,j%2?leather:sinew,s*.066,-.007,-.53+j*.014,.054,.134,.009);
    // Cross-lashed risers with two strands of contrasting sinew.
    for(const sign of [-1,1])for(let i=0;i<3;i++){
      const z=-.523+.023*i;
      rod(frame,sinew,V(s*.039,.061,z),V(s*.091,.061,z+sign*.021),.0026);
    }
    const tip=limb(frame,wood,s);
    const string=mesh(root,new T.CylinderGeometry(.0027,.0027,1,7),sinew);
    strings.push({tip,string});
    rod(frame,wood,V(.101*s,-.068,-.226),V(.101*s,-.068,.138),.013);
    rod(frame,bone,V(.103*s,-.057,-.226),V(.103*s,-.057,.138),.003);
  }
  const slide=group(root);
  box(slide,wood,0,-.112,-.337,.143,.082,.139,.019);
  for(let i=0;i<5;i++)box(slide,i===2?turquoise:leather,0,-.112,-.38+i*.022,.15,.09,.014,.006);
  rod(slide,horn,V(-.076,-.081,-.394),V(-.076,-.081,-.28),.023);
  batch(slide);
  rod(frame,wood,V(.036,-.063,.055),V(.05,-.22,.105),.043,.036);
  rod(frame,horn,V(.06,-.068,-.022),V(.065,-.122,-.005),.009);
  rod(frame,wood,V(.081,-.049,.051),V(.084,-.059,-.048),.022);
  for(let i=0;i<5;i++)rod(frame,leather,V(.081,-.049,.036-i*.016),V(.081,-.049,.044-i*.016),.024);
  // Open rear notch and a tapered ivory post set just below the sight line.
  // The bridge straddles the bolt so the string can pass underneath it.
  for(const side of [-1,1]){
    rod(frame,wood,V(.054*side,.024,-.496),V(.021*side,.087,-.496),.014,.008);
    rod(frame,horn,V(.051*side,.031,.047),V(.031*side,.093,.047),.014,.009);
    rod(frame,wood,V(.031*side,.093,.047),V(.016*side,.082,.047),.009,.007);
    rod(frame,bone,V(.031*side,.098,.047),V(.018*side,.089,.047),.004,.003);
    rod(frame,turquoise,V(.045*side,.058,.047),V(.043*side,.064,.047),.013);
  }
  box(frame,wood,0,.083,-.496,.048,.01,.019);
  rod(frame,bone,V(0,.085,-.496),V(0,.104,-.496),.006,.001);
  batch(frame);
  // A single relative morph on each merged finish bends the laminate,
  // inlays and lashings together without one draw call per binding.
  const bend=x=>Math.pow(Math.max(0,(Math.abs(x)-.11)/.436),1.7);
  for(const m of frame.children){
    const p=m.geometry.attributes.position,delta=new T.BufferAttribute(new Float32Array(p.count*3),3);
    for(let i=0;i<p.count;i++)delta.setZ(i,-.125*bend(p.getX(i)));
    m.geometry.morphTargetsRelative=true;
    m.geometry.morphAttributes.position=[delta];
    m.updateMorphTargets();
  }
  const axle=(m,z,d,r)=>rod(barrel,m,V(0,0,z),V(0,0,z+d),r,r,44);
  axle(wood,-.194,.292,.077);
  axle(horn,.098,.005,.065);
  axle(wood,.103,.004,.061);
  axle(bone,.107,.003,.041);
  axle(horn,.11,.004,.036);
  // A raised sun wheel, carved horn recesses and lashings over the end grain.
  axle(leather,.114,.002,.03);
  axle(horn,.116,.004,.024);
  axle(bone,.12,.002,.016);
  const gem=mesh(barrel,new T.IcosahedronGeometry(.014,1),turquoise,0,0,.122);
  gem.scale.z=.49;
  for(const [r,z,w,m] of [[.064,.105,.0021,sinew],[.059,.107,.0013,horn],
    [.046,.107,.0016,bone],[.034,.115,.0018,sinew],[.018,.121,.0018,sinew]]){
    mesh(barrel,new T.TorusGeometry(r,w,6,56),m,0,0,z);
  }
  for(const z of [-.19,.046]){
    axle(horn,z,.037,.097);
    for(const offset of [.003,.026])axle(bone,z+offset,.006,.098);
  }
  for(let i=0;i<capacity;i++){
    const a=i*tau/capacity;
    const polar=(r,z)=>V(Math.sin(a)*r,Math.cos(a)*r,z);
    const angle=(a+.314);
    const spoke=(r,off,z)=>V(Math.sin(angle+off)*r,Math.cos(angle+off)*r,z);
    for(const side of [-1,1]){
      rod(barrel,bone,spoke(.022,side*.17,.119),spoke(.033,0,.117),.0025,.0006);
      rod(barrel,horn,spoke(.048,side*.17,.108),spoke(.059,0,.108),.0016,.0007);
      rod(barrel,leather,spoke(.09,side*.092,.081),spoke(.093,-side*.09,.041),.0029);
    }
    // Horn-lined sockets expose the missing shafts as the drum empties.
    rod(barrel,horn,polar(.084,.08),polar(.084,.092),.012);
    rod(barrel,pitch,polar(.084,.092),polar(.084,.093),.009);
    rod(barrel,horn,polar(.054,.107),polar(.054,.11),.0052);
    rod(barrel,bone,polar(.054,.11),polar(.054,.113),.0036,.0023);
    const shaft=group(drum);
    shaft.position.copy(polar(.084,0));
    rod(shaft,wood,V(0,0,-.23),V(0,0,.102),.007);
    rod(shaft,bone,V(0,0,.095),V(0,0,.114),.0078);
    box(shaft,i%2?leather:turquoise,0,.008,-.007,.005,.022,.077);
    shaft.rotation.z=-a;
    shafts.push(shaft);
    rod(barrel,horn,polar(.077,-.17),polar(.077,.065),.005);
    const pin=polar(.098,-.172);
    rod(barrel,bone,pin,polar(.103,-.172),.004);
  }
  batch(barrel);
  const loaded=[0,1,2].map(i=>{const a=arrow(i);root.add(a);return a;});
  const light=new T.PointLight(0xff6a16,0,.79,1.65);
  root.add(light);light.position.set(0,.135,-.63);
  const lever=group(root);lever.position.set(.096,-.073,.076);
  rod(lever,horn,V(),V(.022,.105,-.038),.014,.009);
  rod(lever,wood,V(.022,.105,-.038),V(.092,.105,-.038),.016,.021);
  for(let i=0;i<3;i++)rod(lever,bone,V(.04+i*.017,.105,-.038),V(.045+i*.017,.105,-.038),.019);

  const smooth=T.MathUtils.smoothstep;
  let pose;
  const ready=grip(root).then(fn=>{pose=fn;});
  function update(s,bob,lower,holding=1){
    const t=s.time+s.fall;
    const exchange=s.swap?1-s.swap/swapTime:s.reload?1-s.reload/reloadTime:0;
    const roll=Math.sin(Math.PI*exchange);
    const take=smooth(exchange,.13,.35)-smooth(exchange,.65,.87);
    const away=smooth(exchange,.29,.47)-smooth(exchange,.53,.71);
    const grab=smooth(exchange,0,.175)-smooth(exchange,.825,1);
    const f=1-Math.max(0,s.shot-s.fall)/cycle;
    const release=smooth(f,0,.092),draw=smooth(f,.32,.89);
    const returning=smooth(f,.59,.95);
    const index=smooth(f,.34,.71);
    const kick=smooth(f,0,.133)*(1-smooth(f,.133,.62));
    const pump=smooth(f,.24,.54)-smooth(f,.55,.91);
    const vibration=Math.sin(48*f)*Math.exp(-6*f)*release;
    const zoom=smooth(s.aim.zoom,0,1),pull=s.aim.charge;
    const flex=release*(1-draw)+vibration*.32-.12*pull;
    const rock=Math.sin(s.shots*12.17)*kick;
    const run=s.moving&&!s.crouched&&s.shot<=0&&!roll?1:0;
    const sway=Math.sin(s.pace*.5);
    root.position.set(.134+(.009+.013*run)*sway+.011*rock+.043*roll+.024*lower,
      -.189+(.48+.3*run)*bob+.026*kick-.013*pump+.041*roll-.046*lower*(1-roll),
      -.605+.078*kick-.015*pump-.04*roll);
    root.rotation.set(-.047+.114*kick-.032*pump-.055*lower*(1-roll)+.16*roll,
      .146+.021*rock+.23*roll,-.053+.034*rock-.48*roll-.038*sway*run,'YXZ');
    root.scale.setScalar(Math.min(1,.4+.48*innerWidth/innerHeight));
    if(zoom){
      const blend=T.MathUtils.lerp;
      root.position.lerp(V(.006*rock,-.106*root.scale.y+.014*kick,-.58+.064*kick),zoom);
      root.rotation.set(blend(root.rotation.x,.082*kick-.026*pump,zoom),
        blend(root.rotation.y,.014*rock,zoom),blend(root.rotation.z,.03*rock,zoom),'YXZ');
    }
    // Lift the drum clear on the support side, carry it out of frame and
    // return with a full one. Swap the contents only while below the frame.
    drum.position.set(-.235*take-.17*away,-.047+.063*take-.68*away,.041*take);
    drum.rotation.z=(s.shots-1+index+.037*Math.sin(26*f)*(1-returning)*index)*tau/capacity+.5*take;
    slide.position.z=.104*pump;
    lever.rotation.x=1.12*pump-.69*roll;
    const count=exchange>.5?(s.swap?s.drums[s.next]:Math.min(capacity,s.mag+s.reserve)):s.mag;
    const feeding=!!count&&f>.56&&(!exchange||exchange<.1||exchange>.86);
    shafts.forEach((shaft,i)=>{
      const slot=(i-s.shots%capacity+capacity)%capacity;
      shaft.visible=slot<count&&!(slot===0&&feeding);
    });
    for(const m of frame.children)m.morphTargetInfluences[0]=flex;
    const nock=V(.006*vibration,.053,.066-.477*release*(1-draw)+.026*vibration+.032*pull);
    for(const {tip,string} of strings){
      const end=tip.clone();end.z-=.125*flex;
      string.position.lerpVectors(end,nock,.5);
      string.scale.y=end.distanceTo(nock);
      string.quaternion.setFromUnitVectors(up,nock.clone().sub(end).normalize());
    }
    loaded.forEach((a,i)=>{
      const launch=f<.092;
      const feed=exchange>.86?smooth(exchange,.86,.98):returning;
      a.visible=i===(s.swap&&exchange>.5?s.next:s.type)&&(launch||feeding);
      a.position.set(0,.052-(launch?0:.039*(1-feed)),launch?-.477*release:.066*(1-feed)+.032*pull);
      a.rotation.x=.007*Math.sin(f*62)*(1-smooth(f,.78,1))*feed;
      if(i===2){
        a.userData.flame.material.uniforms.clock.value=t;
        a.userData.flame.scale.setScalar(1-.72*zoom);
        a.userData.flame.position.y=.061-.041*zoom;
        light.intensity=a.visible?.047+.012*Math.sin(t*39):0;
      }
    });
    pose?.(drum,grab,pump,kick,holding,pull);
  }
  return {root,ready,update};
}
