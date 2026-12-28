import * as T from 'three';
import {grout} from './house.js';
import {filterMap} from './rendering.js';
import {outdoors} from './walk.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {box,group,rod,tube,panel,floor,shadow,bake,paint,maps,pi,white,iron} from '../navidad/mesh.js';
import {facade,motorcycle,openings} from './entrance.js';

const assets='/games-3d/static/golden-fare/assets/';
const source='/games-3d/static/huidobro/maps/street/';
async function surfaces(){
  const loader=new T.TextureLoader();
  const names=await (await fetch(source+'index.json')).json();
  const urls={road:assets+'road-surface.webp',elm:assets+'canopy/elm.webp'};
  for(const name of names)urls[name]=source+name+'.jpg';
  await Promise.all(Object.entries(urls).map(async ([name,url])=>{
    const t=await loader.loadAsync(url);
    t.colorSpace=T.SRGBColorSpace;
    t.wrapS=t.wrapT=name==='brick'||name==='road'?T.RepeatWrapping:T.MirroredRepeatWrapping;
    t.anisotropy=4;
    maps[name]=t;
  }));
  grout(maps.paving,'#6d675f',[],[0,1],.008);
  grout(maps.pebbles,'#817e75',[.25,.75],[.25,.75],.004/1.52);
}

function block(g){
  floor(g,'road',12.28,-.32,0,8.1,66,2,7);
  for(const x of [6.76,17.82]){
    floor(g,'paving',x,-.2,0,3.04,66,3.6,66);
    box(g,0x978e7f,x<10?8.23:16.35,-.26,0,.155,.13,66);
  }
  for(const x of [8.52,16.05])floor(g,0x564f46,x,-.314,0,.015,58);
  floor(g,'stucco',7.868,-.19,2.19,.894,2.77,1,2);
  box(g,0xa49d8f,8.358,-.294,2.19,.32,.076,2.77).rotation.z=-.374;
  box(g,0x604633,7.501,-.192,-3.39,1.26,.023,2.325);
  shadow(g,7.51,-.184,-3.39,2.96,3.64);
  shadow(g,9.31,-.32,-3.65,3.04,6.54);
  shadow(g,9.31,-.319,-3.65,2.6,5.25);

  // Simple neighboring houses keep the street continuous when looking back.
  for(const [x,start,end,yaw] of [[19.34,-4,4,-pi/2],[5.24,-4,-1,pi/2],[5.24,1,4,pi/2]]){
    for(let i=start;i<=end;i++){
      const z=i*6.4+(x<10?(i<0?-1.8:1.23):0);
      const a=group(g,x,0,z);a.rotation.y=yaw;
      const h=i%2?6.37:3.97;
      box(a,[0xc6aea0,0xe5d8c0,0x94a7a4][(i+6)%3],0,h/2-.2,-2.02,6.4,h,4);
      box(a,white,0,h-.34,0,6.4,.125,.16);
      box(a,0x493937,-1.8,1.02,.01,1.209,2.44,.07);
      panel(a,'cherry',-1.8,1.02,.059,1.064,2.29);
      for(const y of h>6?[1.49,4.656]:[1.49]){
        for(const u of y>2?[-1.71,.4,2.04]:[.4,2.04]){
          box(a,white,u,y,0,1.362,1.609,.137);
          panel(a,i%2?'blind':'upper',u,y,.074,1.236,1.48);
          box(a,0x998678,u,y-.776,.08,1.457,.082,.273);
        }
      }
    }
  }
  for(const z of [-27,27]){
    const a=group(g,12,0,z);a.rotation.y=z<0?0:pi;
    box(a,0xe3d6bd,0,2.81,-.23,16,6.27,.4);
    for(let j=-3;j<=3;j++)for(const y of [1.23,4.16])panel(a,'upper',2*j,y,0,1.51,1.69);
  }
  for(const z of [-11,10,21]){
    rod(g,0x70624d,[7.82,-.2,z],[7.82,7,z],.135,.088);
    rod(g,iron,[7.23,6.6,z],[8.32,6.6,z],.039);
  }
  for(let j=0;j<5;j++){
    const y=6.44-j*.258,x=7.29+j*.198;
    tube(g,iron,[[x,y,-26],[x,y,-11],[x,y-.77,0],[x,y,10],[x,y-.28,15],[x,y,21],[x,y,26]],.011,44);
  }
}

function greenery(g,rand){
  const greens=[0x758d64,0xbcd594,0xe2e3a9].map(color=>new T.MeshBasicMaterial({
    color,map:maps.elm,side:T.DoubleSide,alphaTest:.43
  }));
  function spray(x,y,z,size,shade){
    const leaf=panel(g,greens[shade],x,y,z,size,size,rand()*pi,rand()*2.9-1.45);
    leaf.rotation.z=rand()*pi*2;
  }
  function tree(x,z,scale){
    const root=group(g,x,-.2,z);
    root.scale.setScalar(scale);
    const trunk=(a,b,r,t)=>rod(root,'bark',a,b,r,t);
    trunk([0,0,0],[.017,.57,-.017],.51,.332);
    trunk([.017,.57,-.017],[-.115,2.07,.064],.332,.256);
    for(let i=0;i<8;i++){
      const a=i*2.4,c=Math.cos(a),s=Math.sin(a);
      trunk([0,.48,0],[c*.66,.012,s*.708],.19,.044);
      const fork=[c*.81,3.27+rand(),s*.894];
      trunk([-.115,1.96,.064],fork,.156,.106);
      for(let j=-1;j<=1;j++){
        const dx=Math.cos(a+j*.38),dz=Math.sin(a+j*.38),r=1.4+rand()*2.3;
        const tip=[dx*r,4.32+rand()*2.16,dz*r];
        trunk(fork,tip,.087,.026);
        for(let k=0;k<17;k++){
          const dy=rand()*1.95-.75;
          spray(x+(tip[0]+rand()*2-1)*scale,(tip[1]+dy)*scale-.2,z+(tip[2]+rand()*2-1)*scale,
            scale*(1.17+rand()*.99),dy<-.12?0:dy>.69?2:1);
        }
      }
    }
  }
  for(const args of [[7.51,-3.39,1],[7.43,7.57,1.09],[17.01,-7,.83],[17.57,3.81,.97],[7.4,-16,1],[17,16,1]])tree(...args);
  for(let j=0;j<202;j++){
    const t=rand();
    spray(5.16+rand()*.33-.165,2.088+.56*Math.sin(t*pi)**.56+rand()*.173,.4+t*3.64,
      .19+rand()*.26,j%3);
  }
  for(let i=0;i<165;i++){
    const x=5.45+rand()*2.7,z=-5.4+rand()*12;
    if(x>6.87&&Math.abs(z+3.39)<1.17)continue;
    floor(g,[0xaf8c37,0x625034,0xa3905c][i%3],x,-.194,z,.06,.022).rotation.y=rand()*pi;
  }
}

// Project a soft canopy mask onto the walls and ground without a shadow pass.
export function daylight(g,rand,back=false){
  const mask=paint(512,(ctx,n)=>{
    ctx.fillStyle='#fff';ctx.fillRect(0,0,n,n);
    for(let i=0;i<465;i++){
      const x=rand()*n,y=rand()*n;
      ctx.fillStyle='rgba(0,0,0,.21)';
      for(let j=0;j<10;j++){
        ctx.beginPath();
        ctx.ellipse(x+rand()*44-22,y+rand()*44-22,6+rand()*10,4+rand()*5,rand()*pi,0,pi*2);
        ctx.fill();
      }
    }
  });
  mask.colorSpace=T.NoColorSpace;
  mask.wrapS=mask.wrapT=T.MirroredRepeatWrapping;
  for(const m of g.children){
    if(!m.material.isMeshStandardMaterial)continue;
    const {map,color,vertexColors}=m.material;
    m.material=new T.MeshLambertMaterial({map,color,vertexColors});
    m.material.customProgramCacheKey=()=>back?'patio':'street';
    m.material.onBeforeCompile=shader=>{
      filterMap(shader);
      shader.uniforms.shadeMap={value:mask};
      shader.vertexShader='varying vec3 site;\n'+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\nsite=position;');
      const patio=`
        float shade=texture2D(shadeMap,(site.xz-site.y*vec2(.37,.15))*.239).r;
        float openSky=smoothstep(1.85,3.59,site.y);
        float rim=min(abs(site.x+9.75),min(abs(site.x+6.08),abs(site.z+2.49)));
        float contact=1.-.54*exp(-6.*(rim+abs(site.y)));
        contact*=1.-.44*exp(-6.*(min(abs(site.x+5.94),abs(site.x+2.48))+abs(site.y-3.16)));
        vec3 vine=vec3(.54,.585,.57)+vec3(.8,.739,.49)*shade;
        outgoingLight*=contact*mix(vine,vec3(1.21,1.28,1.34),openSky);
        #include <opaque_fragment>`;
      shader.fragmentShader='varying vec3 site; uniform sampler2D shadeMap;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',back?patio:`
        vec2 projected=site.xz-site.y*vec2(.72,.34);
        float sun=texture2D(shadeMap,projected*.178).r;
        float yard=1.-smoothstep(4.8,5.45,site.x);
        float edge=min(abs(site.x-1.78),min(abs(site.z-.16),abs(site.z-4.42)));
        float contact=1.-.51*exp(-7.*(edge+abs(site.y+.105)))*yard;
        contact*=1.-.49*exp(-7.*(abs(site.x-5.24)+abs(site.y+.2)));
        float eaves=1.-.36*exp(-6.*abs(site.y-2.79))-.24*exp(-5.*abs(site.y-5.65));
        float shade=mix(.74,.44,yard)+.22*smoothstep(2.,4.7,site.y);
        outgoingLight*=contact*eaves*(vec3(.93,.981,1.06)*shade+vec3(.91,.81,.68)*sun*(1.-.85*yard));
        #include <opaque_fragment>`);
    };
  }
}

export async function loadStreet(){
  const [{scene:car}]=await Promise.all([new GLTFLoader().loadAsync(assets+'sedan.glb'),surfaces()]);
  return car;
}

export function street(scene,car){
  const outside=group(scene),g=group(outside);
  car.position.set(9.32,-.32,-3.67);
  car.rotation.y=pi;car.scale.setScalar(.885);
  car.getObjectByName('Paint').material.color.setHex(0x87aabb);
  car.getObjectByName('Glass').material.color.setHex(0x395567);
  outside.add(car);
  let seed=137;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  block(g);facade(g);motorcycle(g);greenery(g,rand);
  bake(g);
  daylight(g,rand);
  const operate=openings(outside,scene);
  scene.background=new T.Color(0xbadffb);
  scene.fog=new T.Fog(0xd5e3e9,12,32);
  return (pos,camera=pos)=>{
    // Upstairs windows and rooms sit behind this ground-floor scenery.
    const doors=pos.y>0?{open:0,gate:0}:operate(pos,camera);
    outside.visible=pos.y<=0&&(doors.open>0||outdoors(pos)||outdoors(camera));
    return doors;
  };
}
