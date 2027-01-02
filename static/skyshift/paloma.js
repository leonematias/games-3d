import * as T from 'three';
import {docks,mesh,paint,label} from './world.js';
import {exterior} from './hangars.js';
import {heavens} from './skyline.js';
import {roadLights,streets} from './routes.js';
import {BAR,SHOP} from './dispatch.js';

const pi=Math.PI;
function facade(){
  return paint(512,1024,(c,w,h)=>{
    c.fillStyle='#182038';c.fillRect(0,0,w,h);
    for(let j=0;j<62;j++)for(let i=0;i<24;i++){
      const n=(i*177+j*29+j*i*3)%23,x=i*21+4,y=j*16+9;
      c.fillStyle=n<15?'#293b54':n<19?'#536987':n<21?'#b8c9ec':'#ffbd80';
      c.fillRect(x,y,17,10);
      c.fillStyle='#8198b2';c.fillRect(x,y+12,17,1);
    }
  });
}
function basin(scene){
  const water=new T.ShaderMaterial({
    uniforms:{clock:{value:0},mist:{value:scene.fog.color}},
    vertexShader:`varying vec3 wp;void main(){vec4 p=modelMatrix*vec4(position,1.);wp=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`,
    fragmentShader:`varying vec3 wp;uniform float clock;uniform vec3 mist;
    void main(){
      vec3 v=normalize(cameraPosition-wp);
      float ripple=sin(wp.z*2.3+clock+sin(wp.x*.45+wp.z*.17)*2.6)+sin(wp.z*.73-clock)*sin(wp.x*.21);
      ripple+=.53*sin(dot(wp.xz,vec2(.37,3.41))+sin(wp.x*.86+clock)*1.7);
      vec3 n=normalize(vec3(.07*ripple,1.,.09*sin(wp.z+clock*.8)));
      vec3 r=reflect(-v,n);
      float sun=pow(max(0.,dot(r,normalize(vec3(0.,.28,-1.)))),85.);
      vec3 color=mix(vec3(.009,.072,.112),vec3(.135,.21,.32),pow(1.-v.y,3.));
      color+=vec3(.95,.49,.16)*sun+.008*ripple;
      color+=vec3(.38,.18,.11)*pow(max(0.,dot(r,normalize(vec3(-.25,.16,-1.)))),16.);
      float river=abs(wp.x-1190.-179.*sin(wp.z*.006));
      if(wp.x>560.&&wp.z<320.&&wp.z>-1210.){
        color=mix(color,vec3(.018,.098,.065)+.008*ripple,smoothstep(49.,54.,river));
      }
      gl_FragColor=vec4(mix(color,mist,smoothstep(430.,1430.,distance(cameraPosition,wp))),1.);
      #include <colorspace_fragment>
    }`
  });
  mesh(scene,new T.PlaneGeometry(9800,9600),water,0,0,-450).rotation.x=-pi/2;
  return water.uniforms.clock;
}
export function paloma(textures){
  const scene=new T.Scene();scene.name='San Paloma · City';
  scene.fog=new T.FogExp2('#657a9b',.00125);
  heavens(scene,textures.clouds);
  const sun=new T.DirectionalLight('#ffd9b4',2.05);sun.position.set(-170,180,-380);
  scene.add(sun,new T.HemisphereLight('#c3d7ff','#9d8396',1.52));
  const clock=basin(scene),lights=roadLights(scene);
  let seed=47;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  // Reserve the road corridors and the empty view across the river.
  const reserved=streets.flatMap(p=>p.getSpacedPoints(Math.ceil(p.getLength()/9)));
  const sets=new Map(),o=new T.Object3D(),solids=[];
  const glass=new T.MeshBasicMaterial({map:facade()});
  // Fade tower bases into shadow and light the faces aimed toward the sun.
  glass.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 face; varying float alt;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n face=normalize(mat3(instanceMatrix)*normal);alt=(instanceMatrix*vec4(position,1.)).y;');
    shader.fragmentShader='varying vec3 face; varying float alt;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      float sunlit=max(dot(face,normalize(vec3(-.4,.2,-1.))),0.);
      outgoingLight*=.33+.37*smoothstep(0.,260.,alt)+.6*sunlit;
      outgoingLight+=vec3(.12,.043,.024)*sunlit*smoothstep(130.,400.,alt);
      #include <opaque_fragment>`);
  };
  const base=new T.MeshStandardMaterial({roughness:.74}),bright=new T.MeshBasicMaterial();
  const cube=new T.BoxGeometry(),cyl=new T.CylinderGeometry(.5,.5,1,24);
  const ring=new T.TorusGeometry(1,.068,6,38),tree=new T.IcosahedronGeometry(.5,0);
  function piece(geo,mat,color,x,y,z,w,h,d,rx=0,ry=0,rz=0){
    o.position.set(x,y,z);o.scale.set(w,h,d);o.rotation.set(rx,ry,rz);o.updateMatrix();
    if(!sets.has(geo))sets.set(geo,new Map());
    const list=sets.get(geo);
    if(!list.has(mat))list.set(mat,[]);
    list.get(mat).push([o.matrix.clone(),new T.Color(color)]);
  }
  const block=(...a)=>piece(cube,base,...a),neon=(...a)=>piece(cube,bright,...a);
  for(let i=-14;i<14;i++)for(let j=-14;j<8;j++){
    const x=i*150+75,z=j*150+75;
    const park=x>570&&z<300&&z> -1190;
    if(x< -955&&z> -1260)continue;
    if(park&&Math.abs(x-1190-179*Math.sin(z*.006))<96)continue;
    if(!park){
      block('#182638',x,.21,z,151,1.3,151);
      block('#273449',x,2,z,128,3.6,128);
      neon('#ffa75f',x,4,z+60,104,.35,.95);
      neon('#61b8dc',x+62,4,z,.93,.35,124);
      // Low podiums keep the streets legible underneath the high lanes.
      const tier=8+Math.abs((i*33+j*79)%14);
      piece(cube,glass,'#9dacc4',x,tier/2+3,z,108,tier,98);
      block('#233348',x,tier+3,z,111,1.5,102);
    }
    if(park){
      for(let k=0;k<34;k++){
        const w=9+rand()*19;
        piece(tree,base,k%2?'#36875e':'#185c51',x+rand()*148-74,6,z+rand()*148-74,w,w*.8,w);
      }
      continue;
    }
    const w=rand()*25+62,depth=rand()*22+70;
    if(reserved.some(p=>Math.abs(p.x-x)<w/2+57&&Math.abs(p.z-z)<depth/2+57))continue;
    if(docks.some(p=>Math.abs(p.x-x)<145&&Math.abs(p.z-z)<150))continue;
    const high=Math.abs(x)<420,top=(high?280:57)+rand()*(high?327:230);
    const tone=['#88baff','#dc8dfa','#fb9651','#5fffe6'][Math.floor(rand()*4)];
    const shape=i%4===0&&!high?cyl:cube;
    piece(shape,glass,rand()<.46?'#a8bde0':'#f8e2d2',x,top/2,z,w,top,depth);
    block('#243549',x,top+4,z,w*.85,8,depth*.85);
    block('#263045',x,top+13,z,24,12,20);
    neon(tone,x,top+9,z,w*.8,1,depth*.8);
    if(!high){
      for(const sign of [-1,1])neon(tone,x+sign*w*.45,top*.65,z-depth*.5,.72,top*.55,.73);
    }
    if(high){
      for(let n=1;n<5;n++)neon(tone,x,top*n/5,z,w+1,1.15,depth+1);
      block('#162437',x,top+34,z,2,38,2);neon('#ff4539',x,top+54,z,3,2,3);
    }
    solids.push({x,z,w:w/2,d:depth/2,low:0,top:top+16});
  }
  // Freight piers, harbour tugs and bands of lights under the river bridges.
  for(let n=0;n<4;n++){
    const x=-1250+n*56,z=125+n*8;
    block('#253444',x,2,z,48,5,139);
    for(let j=0;j<6;j++){
      block(j%2?'#a24538':'#446483',x,8,z+j*19-50,36,8,16);
      neon('#ffc477',x+21,5,z+j*19-50,.75,.61,10);
    }
  }
  for(let n=0;n<7;n++){
    const x=-1720+((n*263)%593),z=-404+(n*317)%432;
    block('#18203b',x,2,z,16,5,51);
    block('#aa5940',x,5,z,15,2,48);
    block('#b8ced4',x,9,z+13,12,9,11);
    neon('#ffd390',x,12,z+13,13,1.28,12);
    for(let k=0;k<3;k++)block('#375785',x,7,z-17+k*8,12,4,6);
  }
  for(const z of [-990,-242,142]){
    const x=1190+179*Math.sin(z*.006);
    block('#51587a',x,28,z,286,4,18);
    for(const sign of [-1,1]){
      block('#213452',x+sign*76,14,z,12,28,14);
      neon('#ffcb7d',x,31,z+sign*9,286,.74,.61);
    }
  }
  // Landmarks are built around the recessed aperture. Coordinates in
  // this loop are local to the terminal with +Z behind the back wall.
  for(const [i,p] of docks.entries()){
    exterior(scene,i,solids);
    const {x,y,z,sign,color}=p;
    const slab=(c,u,h,t,w,a,d)=>block(c,x+u,h,z+t*sign,w,a,d);
    const strip=(u,h,t,w,a,d)=>neon(color,x+u,h,z+t*sign,w,a,d);
    const hoop=(u,h,t,r,flat=false,c=color)=>piece(ring,bright,c,x+u,h,z+t*sign,r,r,r,flat?pi/2:0);
    const steel='#27364c';
    if(i===2){
      for(const s of [-1,1]){
        slab(steel,s*138,37,13,233,76,40);strip(s*138,76,-7,234,2,2);
        for(let k=0;k<3;k++){
          const u=s*(60+k*72);
          hoop(u,39,-10,30,false,'#ff723b');
          for(let n=0;n<8;n++)piece(cube,base,'#c04623',x+u,39,z-9*sign,59,2,4,0,0,n*pi/8);
          slab('#69c3dd',u,9,-12,34,17,4);
        }
      }
    }else if(i===6||i===7||i===8){
      for(let j=0;j<(i===7?2:5);j++){
        const h=y-26-j*(i===8?38:51);
        const w=i===7?38:i===6?66:44;
        piece(cyl,glass,'#ccd7df',x,h,z,w*2,14,w*2);
        hoop(0,h+7,0,w,true);
      }
      if(i===7){slab('#903349',0,y+48,0,4,68,4);hoop(0,y+43,0,42,true);strip(0,y+80,0,5,6,5);}
    }else if(i===5||i===11){
      for(const u of [-68,0,68]){
        const top=y+16;
        slab(steel,u,top/2,37,65,top,79);
        for(let j=0;j<7;j++)hoop(u,top-1,1+j*12,31,false,'#cfa974');
        piece(cyl,glass,'#c7ffff',x+u,top,z+37*sign,60,76,60,pi/2);
      }
    }else if(i===10){
      piece(cyl,glass,'#c4cdff',x,42,z+77,188,84,177);
      for(let j=0;j<5;j++)hoop(0,69+j*4,77,86+j*2,true);
      slab('#37734a',0,85,77,102,1,65);
    }else{
      for(const s of [-1,1]){
        const h=y+(i===3?0:59);
        solids.push({x:x+s*48,z:z+19*sign,w:26,d:23,low:0,top:h});
        piece(cube,glass,'#e8edff',x+s*48,h/2,z+19*sign,51,h,45);
        strip(24*s,h*.51,-5,2,h*.97,2);
        if(i===3){
          slab('#c67636',s*48,h+20,0,6,62,6);slab('#ef983a',s*48,h+51,0,92,4,7);
          slab(steel,s*76,h+24,0,1,53,1);
        }else if(i===4||i===9){
          for(let j=0;j<6;j++)strip(s*49,25+j*35,-5,57,2.3,3);
        }else if(i===BAR||i===SHOP){
          for(let j=0;j<3;j++)hoop(s*48,y+12,-5,19-j*4);
        }
      }
    }
    slab(steel,0,y+29,0,54,10,24);
    strip(0,y+34,-12.2,53,.64,.43);
    const face=new T.Group();face.position.set(x,y,z);face.rotation.y=sign<0?pi:0;scene.add(face);
    label(face,p.name.toUpperCase(),'#091729',color,0,29, -12.6,53,8.5,pi);
    for(const s of [-1,1])strip(21*s,y+11,-15.6,1,27,1);
  }
  for(const [g,mats] of sets)for(const [mat,items] of mats){
    const group=new T.InstancedMesh(g,mat,items.length);
    items.forEach(([matrix,c],i)=>{group.setMatrixAt(i,matrix);group.setColorAt(i,c);});
    scene.add(group);
  }
  return {scene,solids,update:(r,t)=>{clock.value=t;lights(r,t);}};
}
