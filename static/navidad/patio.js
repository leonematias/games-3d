import * as T from 'three';
import {group,mesh,box,oval,rod,tube,pi,panel,floor,quad,bake,shadow,white,iron,mat,maps,rand} from './mesh.js';
import {pot,bush,palm,chair,table,lights,fence} from './garden.js';
import {sunlight} from './lighting.js';

export const step=(n,r=2.2,h=n/6)=>[-1.7+r*Math.cos(n*.18),h,-1.95-r*Math.sin(n*.18)];
export const grill=[-2.53,2.038,-12.46],dinner=[-1.72,1.971,-8.88];
function steps(p){
  const red=mat('rojo');red.side=T.DoubleSide;red.color.setRGB(.84,.6,.59);
  const base=0x952e25;
  const stone=mat('lajas');stone.side=T.DoubleSide;
  floor(p,red,.915,0,-.975,9.15,1.95,9,2);
  floor(p,'felpudo',.368,.006,-1.473,.94,.512);
  box(p,base,-2.68,.49,-3.21,1.962,.98,2.52);
  floor(p,stone,-2.68,1,-3.21,1.965,2.52,1,1.3);
  box(p,base,-1.941,.518,-1.966,3.443,1.036,.17);
  panel(p,red,-1.941,.518,-1.879,3.443,1.036,0,0,3,1);
  floor(p,base,.5,-.012,-2.345,2.08,1.14);
  for(let i=0;i<6;i++){
    const h=(i+1)/6;
    quad(p,red,[step(i+1,1.48,h),step(i+1,2.92,h),step(i,2.92,h),step(i,1.48,h)],1.55,.4);
    quad(p,red,[step(i,1.48,h),step(i,2.92,h),step(i,2.92,h-1/6),step(i,1.48,h-1/6)],1.55,.2);
    rod(p,0xb34335,step(i,1.48,h),step(i,2.92,h),.009);
    quad(p,red,[step(i+1,1.48,1.04),step(i,1.48,1.04),step(i,1.48,0),step(i+1,1.48,0)]);
    quad(p,red,[step(i+1,1.29,1.04),step(i+1,1.48,1.04),step(i,1.48,1.04),step(i,1.29,1.04)],.2,.29);
    const a=step(i,2.92,.4+i*.11),b=step(i+1,2.92,.51+i*.11);
    quad(p,red,[a,b,step(i+1,2.92,0),step(i,2.92,0)]);
    quad(p,red,[step(i+1,3.12,b[1]),b,a,step(i,3.12,a[1])],.25,.45);
    const left=step(i,3.12,a[1]+.08),right=step(i+1,3.12,b[1]+.08);
    rod(p,0x97786a,left,right,.086);
    quad(p,'cesped',[right,[5.49,right[1],right[2]],[5.49,left[1],left[2]],left],3.7,.52);
    if(i%2===0)pot(p,...step(i,1.39,1.04),i===4?1.48:1.1);
    const inner=step(i,1.48,1),next=step(i+1,1.48,1);
    quad(p,stone,[[-1.7,1,next[2]],next,inner,[-1.7,1,inner[2]]],.691,.111);
  }
  box(p,red,3.35,.244,-2.026,4.26,.484,.196);
  const a=step(6,1.48,1),b=step(6,2.92,1);
  quad(p,stone,[[-1.7,1,b[2]],b,a,[-1.7,1,a[2]]],.745,.615);
  quad(p,stone,[[-3.66,1,b[2]],[-1.7,1,b[2]],[-1.7,1,-4.47],[-3.66,1,-4.47]],1,.035);
  floor(p,stone,-1.61,1,-5.41,4.09,1.803,2,1);
  floor(p,'cesped',2.955,1.025,-5.41,5.05,1.89,3,1);
  box(p,0x988b7e,-1.593,1.08,-6.32,4.106,.159,.096);

  for(let i=0;i<4;i++){
    const z=-2.72-i*.87;
    bush(p,-3.232,1.46,z,.472,.437,.61,false,i===2);shadow(p,-3.21,1,z,1.414,1.37);
  }
  for(const [x,z,s,pale] of [[-3.19,-5.26,.69,false],[.85,-5.72,.67,true],[4.83,-5.52,.82,false],[4.99,-3.47,.53,false]]){
    rod(p,0x503a2a,[x,1,z],[x+.07,2.56,z],.095,.036);
    bush(p,x,2.38,z,s,.91,s,pale,!pale);shadow(p,x,1.03,z,1.81,1.81);
    bush(p,x,1.29,z,.448,.432,.533);
  }
  palm(p,2.28,1,-5.73);
  for(let i=0;i<6;i++)bush(p,1.112+i*.68,1.38,-5.97,.38,.5,.27,i%3===0,i%2===1);
}
function awning(scene){
  const g=group(scene),green=mat('lona');green.side=T.DoubleSide;
  panel(g,green,2.286,2.906,-1.292,6.27,2.643,0,-pi/2-.122,4,1);
  for(let i=0;i<18;i++){
    const x=-.85+i*.35;
    box(g,0x06765f,x+.175,2.68,-2.595,.352,.157,.027);
    for(const [y,c] of [[2.608,white],[2.637,0x076a56]])
      oval(g,c,x+.175,y,-2.596,.182,.095,c===white?.012:.022);
  }
  for(const x of [-.81,4.92])rod(g,white,[x,3,0],[x,2.716,-2.6],.028);
  box(g,white,2.3,2.747,-2.594,6.39,.058,.055);
  lights(g,-.79,-2.62,5.35,-2.62,2.639,23,.146);
  bake(g);
  return g;
}
function masonry(p){
  const g=group(p,-2.53,1.17,-12.72);
  box(g,0xcac3b5,0,.055,0,1.903,.11,.926);
  for(let s of [-1,1]){
    for(let j=0;j<19;j++)box(g,0xe6e3db,s*.837,.142+.075*j,0,.148,.072,.858);
    box(g,iron,s*.749,.953,.437,.051,.865,.058);
    const hinge=group(g,s*.764,.966,.462);hinge.rotation.y=s*2.08;
    box(hinge,'chapa',-s*.359,0,0,.726,.764,.032);
    box(hinge,iron,-s*.673,.018,s*.038,.033,.212,.039);
  }
  box(g,'chapa',0,.347,.362,1.54,.521,.081);
  box(g,iron,0,.613,0,1.62,.05,.938);
  panel(g,'brasero',0,.969,-.38,1.581,.754);
  for(let i=0;i<32;i++)rod(g,0x494447,[-.736+i*.047,.846,-.338],[-.736+i*.047,.846,.415],.01);
  box(g,iron,0,.821,.395,1.514,.046,.06);
  for(let j=0;j<62;j++)oval(g,0x332b27,rand()*1.32-.66,.665+rand()*.046,.36-rand()*.56,.062,.045,.052);
  box(g,iron,0,1.424,0,1.891,.134,.947);
  for(let i=0;i<11;i++){
    const w=1.855-.097*i,d=.934-i*.041;
    box(g,'ladrillo',0,1.524+.071*i,-i*.021,w,.071,d);
  }
  box(g,'muro',0,2.521,-.21,.825,.548,.475);
  for(const s of [-1,1]){
    box(g,white,.29*s,2.892,-.209,.052,.241,.396);
    box(g,iron,.264*s,3.037,-.202,.565,.04,.697).rotation.z=-s*.279;
  }
  tube(g,iron,[[.939,1.41,.4],[1.018,1.41,.4],[1.036,1.32,.47],[1.227,1.32,.47]],.019);
  for(let i=0;i<3;i++){
    const bag=group(g,.565+.239*i,0,.652+rand()*.118);
    rod(bag,0x156399,[0,.024,0],[0,.384,0],.139,.098);
    tube(bag,0x1676aa,[[-.085,.38,0],[0,.489,0],[.085,.38,0]],.012);
    shadow(bag,0,0,0,.46,.42);
  }
  pot(g,1.283,0,.1,1.8,0x8b8477);
  rod(g,0x96999c,[1.722,0,.22],[2.036,1.944,-.364],.018);
  box(g,0x17749c,2.049,2,-.344,.318,.422,.031).rotation.z=-.13;
  box(g,0xd8dee4,2.05,2,-.324,.292,.373,.023).rotation.z=-.13;
}
function pool(p,scene,fields){
  fence(p,.46,-6.33,3.01,pi/2);
  fence(p,.46,-10.44,2.7,pi/2);
  const gate=bake(fence(scene,.46,-9.34,1.1,pi/2));fence(p,.46,-6.33,5,0);
  gate.userData.moving=true;
  const sand=0xddd5bd;
  box(p,sand,.79,1.101,-9.764,.674,.134,6.924);
  box(p,sand,5.158,1.101,-9.764,.681,.134,6.924);
  for(const z of [-6.676,-12.877])box(p,sand,2.995,1.101,z,3.811,.134,.681);
  const water=new T.ShaderMaterial({
    uniforms:{clock:{value:0},night:{value:0},sunMap:fields.sunMap},
    vertexShader:'varying vec2 v;varying vec3 site;void main(){v=uv;site=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`${sunlight}
    varying vec2 v;varying vec3 site;uniform float clock,night;
    void main(){
      vec2 p=v*vec2(24.,42.); float t=clock*.8;
      vec2 q=p;
      for(int j=1;j<5;j++){float f=float(j);q+=vec2(sin(q.y*f+t),cos(q.x*f-t/f))*.55/f;}
      float ripple=sin(q.x*2.8+cos(q.y*1.7))+cos(3.7*q.y+sin(q.x*2.+t));
      float edge=min(min(v.x,1.-v.x),min(v.y,1.-v.y));
      vec3 c=mix(vec3(.014,.22,.276),vec3(.044,.565,.617),smoothstep(0.,.21,edge));
      float reflection=smoothstep(.24,.32,v.x+.038*ripple+.076*sin(v.y*5.));
      c+=vec3(.053,.111,.108)*reflection;
      c+=vec3(.15,.14,.12)*pow(.5+.5*sin(q.y*4.4+q.x*1.65),19.)*reflection;
      c+=ripple*.044+pow(abs(ripple)*.5,16.)*.3;
      c*=mix(.69,1.,sunlight(site))*(1.-.53*night);gl_FragColor=vec4(c,1.);
    }`
  });
  floor(scene,water,2.96,1.073,-9.77,3.85,5.6);
  const toys=group(scene,3.68,1.114,-11.14);
  for(let i=0;i<6;i++)mesh(toys,new T.TorusGeometry(.329,.093,10,13,pi/3),i%2?0xf9b51c:0xf45136,0,0,0).rotation.set(pi/2,0,i*pi/3);
  for(let j=0;j<6;j++)oval(toys,0x57bffa,.365+j*.107,.009,.05,.066,.066,.805);
  bake(toys);
  toys.userData.moving=true;
  return (t,night,opening)=>{gate.rotation.y=pi/2-opening*pi/2;water.uniforms.clock.value=t;water.uniforms.night.value=night;toys.position.y=1.112+.024*Math.sin(t*2);toys.rotation.y=.16*Math.sin(t)};
}
export function patio(scene,fields={}){
  const lower=group(scene);steps(lower);
  table(lower,3.56,0,-.543,false);
  chair(lower,3.54,0,-1.229,0);chair(lower,4.29,0,-1.24,-.25);chair(lower,4.84,0,-.514,-pi/2);
  box(lower,'muro',4.56,1.54,.054,1.91,3.1,.11);
  box(lower,0x91352c,4.56,.15,-.013,1.91,.3,.045);
  box(lower,white,5.473,1.5,-.98,.08,3,1.96);
  // Dark grille and the star lights outside the kitchen windows.
  for(let i=0;i<15;i++)box(lower,0x57352b,.68+i*.203,1.309,-.109,.014,2.429,.016);
  for(let i=0;i<7;i++){
    const x=.813+i*.452,y=1.743+.246*Math.sin(4*i);
    rod(lower,0xb69869,[x,2.478,-.131],[x,y,-.131],.003);
    const star=Array.from({length:11},(_,j)=>{
      const r=j%2?.038:.078;
      return [x+r*Math.sin(j*pi/5),y+r*Math.cos(j*pi/5),-.139];
    });
    for(let j=1;j<star.length;j++)rod(lower,0xffde98,star[j-1],star[j],.007);
  }
  // Fern fronds on the oval table.
  for(let j=0;j<21;j++){
    const a=j*2.4,r=.241+.112*Math.sin(j*7);
    const frond=group(lower,3.91,1.043,-.463);frond.rotation.y=a;
    const points=[];
    for(let i=0;i<=10;i++){
      const u=i/10,y=.163*Math.sin(u*2.61)+(.277-r)*u;
      points.push([r*u,y,0]);
      if(i>1)for(const sign of [-1,1]){
        oval(frond,j%3?0x567828:0x88a338,r*u,y,.023*sign,.013,.006,.052-.022*u).rotation.y=sign*.5;
      }
    }
    tube(frond,0x486122,points,.003);
  }
  for(let j=0;j<6;j++)pot(lower,1.79+j*.237,.488,-2.008,.77,0x824632);
  rod(lower,iron,[1.58,.514,-1.968],[1.58,1.017,-1.968],.028);
  rod(lower,iron,[1.58,1.017,-1.968],[1.58,1.017,-1.718],.028);
  for(let j=0;j<4;j++)mesh(lower,new T.TorusGeometry(.289+j*.019,.014,6,35),0x174536,5.357,1.092,-1.426-j*.014).rotation.y=-pi/2;
  bake(lower);
  const roof=awning(scene),g=group(scene);
  const glass=new T.MeshStandardMaterial({color:0xffedc3,emissive:0xffbb61});
  const bulbs=g.userData.bulbs=[];
  floor(g,'piedra',-1.6,1.17,-9.78,4.12,6.962,2,3);
  for(const side of [-1,1]){
    const x=side<0?-3.692:5.521;
    panel(g,'muro',x,2.14,-6.6,13.2,4.4,-side*pi/2,0,5,2);
    for(let j=0;j<4;j++){
      const z=-2-j*3.1;
      box(g,0xe5e4dc,x-side*.048,1.97,z,.111,4,.156);
      box(g,iron,x-side*.135,2.974,z,.126,.294,.168);
      box(g,glass,x-side*.183,2.974,z,.081,.254,.139);
      bulbs.push(x-side*.244,2.974,z);
    }
  }
  panel(g,'muro',.92,2.045,-13.181,9.3,3.13,0,0,4,1);
  for(let j=0;j<3;j++){
    const x=-.56+j*2.42;
    box(g,iron,x,2.93,-13.125,.158,.298,.096);box(g,glass,x,2.93,-13.064,.121,.253,.052);
    bulbs.push(x,2.93,-13.021);
  }
  table(g,-2.09,1.17,-8.88,true);
  chair(g,-3.055,1.17,-8.557,1.87);chair(g,-2.834,1.17,-9.58,.83);chair(g,-2.29,1.17,-7.802,2.99);
  for(let j=0;j<2;j++){
    const s=group(g,-2.959+j*.255,1.181,-7.456+j*.208);s.rotation.y=j-.375;
    oval(s,white,0,.014,0,.062,.014,.149);oval(s,0x68aeca,0,.038,-.061,.063,.038,.041);
  }
  masonry(g);
  shadow(g,-2.52,1.17,-12.425,3.74,1.42);
  for(let i=0;i<4;i++)shadow(g,-3.64,1.17,-7.17-i*1.76,.96,3.86);
  const ripple=pool(g,scene,fields);
  const strings=group(scene);
  lights(strings,-3.61,-10.76,5.44,-10.69,4.173,28,.287);
  lights(strings,-3.61,-6.92,5.44,-7.28,4.158,27,.372);
  bake(strings);bake(g);
  const city=group(scene);
  for(const [x,y,z,w] of [[-4,11,-24,15],[15,12,-22,14],[-14,8,-17,10]]){
    panel(city,'edificio',x,y,z,w,2*y);box(city,0x868380,x,y,z-3,w,2*y,5.97);
  }
  const canopy=mat('hojas').clone();canopy.map=maps.hojas.clone();canopy.map.repeat.set(7,4);
  for(let i=0;i<27;i++)oval(city,canopy,i*.64-4,2.6,-17+rand(),1.23,1.22+rand()*1.18,1.325);
  bake(city);
  return {roof,lower,strings,ripple(t,night,gate){
    glass.emissiveIntensity=night*1.55;
    ripple(t,night,gate);
  }};
}
