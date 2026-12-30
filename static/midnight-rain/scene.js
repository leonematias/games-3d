import * as T from 'three';
import {GLTFLoader} from '../castle-siege/vendor/GLTFLoader.js';
import {build,views} from './layout.js';
import {uniform,fields,pipeline} from '../lighting/render.js';
import {actors,volume,resolve,streetMaterial} from './light.js';

export const title='Midnight Rain',place='SAN TELMO   /   BUENOS AIRES',enter='Walk the street';
export {build,views};
const loader=new GLTFLoader();
function wetActor(root,u){
  root.traverse(o=>{
    if(!o.isMesh)return;
    if(!o.material.isMeshStandardMaterial){
      const {map,color,side,name}=o.material;
      o.material=new T.MeshStandardMaterial({map,color,side,name});
    }
    const m=o.material;
    m.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,u);
      shader.vertexShader='varying vec3 site;\n'+shader.vertexShader.replace('#include <project_vertex>',
        '#include <project_vertex>\nsite=(modelMatrix*vec4(transformed,1.)).xyz;');
      shader.fragmentShader=actors+'\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
        vec3 N=inverseTransformDirection(normal,viewMatrix);
        outgoingLight=actorLight(diffuseColor.rgb,N)+totalEmissiveRadiance;
        #include <opaque_fragment>`);
    };
  });
}
async function traffic(scene,u){
  const [cab,sedan,...people]=await Promise.all([
    ...['cab','sedan'].map(name=>loader.loadAsync('/games-3d/static/golden-fare/assets/'+name+'.glb')),
    ...['mechanic-jo','sailor-ewa'].map(name=>loader.loadAsync('/games-3d/character/api/characters/'+name+'/glb'))
  ]);
  for(const car of [cab.scene,sedan.scene]){
    car.traverse(o=>{
      if(!o.isMesh)return;
      const m=o.material;
      if(m.name==='Body')m.color.set(car===cab.scene?0x272331:0x39445c);
      if(m.name==='Paint')m.color.set(car===cab.scene?0xffb023:0x354357);
      if(m.name==='Glass')m.color.set(0x172536);
      if(m.name==='Headlamp'||m.name==='Tail')m.emissive.set(0);
    });
    wetActor(car,u);
  }
  cab.scene.rotation.y=Math.PI;scene.add(cab.scene);
  for(const z of [-23,18]){
    const car=sedan.scene.clone();car.position.set(1.86,0,z);scene.add(car);
  }
  const bulbs=[];
  cab.scene.traverse(o=>{
    if(o.material?.name==='Headlamp')bulbs.push(o.material);
    if(o.material?.name==='Tail')o.material.emissive.set(0xff140a);
  });
  const walkers=people.map(({scene:body,animations},i)=>{
    body.traverse(o=>{
      if(!o.isMesh)return;
      const m=o.material;
      if(m.name.startsWith('eq_'))o.visible=false;
      if(m.name==='cloth_shirt_loose')m.color.set(0x632335);
      if(m.name==='cloth_coverall')m.color.set(0x193345);
      m.emissive?.setScalar(0);
    });
    const mixer=new T.AnimationMixer(body);
    mixer.clipAction(T.AnimationClip.findByName(animations,'walk')).play();
    const group=new T.Group();group.add(body);
    const top=new T.Mesh(new T.SphereGeometry(.59,12,7,0,Math.PI*2,0,1.45),
      new T.MeshStandardMaterial({color:i?0xba263a:0x294a59,side:T.DoubleSide}));
    top.scale.y=.334;top.position.set(.05,1.92,.056);
    const grip=new T.Mesh(new T.CylinderGeometry(.014,.014,1),new T.MeshStandardMaterial({color:0xc59062}));
    const hand=body.getObjectByName('mixamorigRightHand'),base=new T.Vector3(),axis=new T.Vector3();
    const up=new T.Vector3(0,1,0);
    group.add(top,grip);wetActor(group,u);scene.add(group);
    return t=>{
      const z=i?((t*1.12+35)%70)-35:35-((t*1.18+34)%70);
      const alongArcade=T.MathUtils.smoothstep(-z,5,7)*(1-T.MathUtils.smoothstep(-z,25,27));
      group.position.set(i?3.95:-3.53-.71*alongArcade,.11,z);
      group.rotation.y=i?0:Math.PI;
      top.position.y=1.925+.019*Math.sin(t*9.1);
      mixer.setTime(t*1.08);
      // Track the animated grip in the pedestrian's local frame.
      group.worldToLocal(hand.getWorldPosition(base));
      axis.subVectors(top.position,base);
      grip.scale.y=axis.length()+.2;
      grip.quaternion.setFromUnitVectors(up,axis.normalize());
      grip.position.lerpVectors(base,top.position,.5);
      u.walkers.value[i].copy(group.position);
    };
  });
  return (t,z)=>{
    cab.scene.position.set(.26,0,z);
    u.taxi.value.set(.26,.68,z+2.34);
    for(const m of bulbs)m.emissive.setScalar(7*u.beam.value);
    for(const walk of walkers)walk(t);
  };
}

// A central depth camera covers both headlights. The body is behind the near plane.
function headlights({scene,renderer,mobile,u,targets}){
  const size=mobile?512:1024;
  const target=new T.WebGLRenderTarget(size,size,{depthTexture:new T.DepthTexture(size,size)});
  targets.push(target);
  const camera=new T.PerspectiveCamera(96,1,.11,22);
  const depth=new T.MeshDepthMaterial({side:T.DoubleSide});
  u.lampView=uniform(new T.Matrix4());u.lampDepth=uniform(target.depthTexture);
  let last=Infinity;
  return ()=>{
    if(last===u.taxi.value.z||!u.beam.value)return;
    last=u.taxi.value.z;
    camera.position.copy(u.taxi.value);
    camera.rotation.y=Math.PI;camera.updateMatrixWorld();
    u.lampView.value.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    scene.overrideMaterial=depth;renderer.setRenderTarget(target);renderer.render(scene,camera);
    scene.overrideMaterial=null;
  };
}
function shower({scene,u,mobile}){
  const geo=new T.BufferGeometry(),points=[];
  for(let j=0;j<(mobile?3600:9800);j++){
    const x=10*Math.sin(j*713.75),z=23*Math.cos(j*.764),y=9*(j*.618%1);
    points.push(x,y,z,x,y+.1,z);
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
  const lines=new T.LineSegments(geo,new T.ShaderMaterial({
    uniforms:u,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      uniform float clock;
      varying float bright;
      void main(){
        vec3 p=position;
        p.x=mod(p.x-cameraPosition.x+10.,20.)-10.+cameraPosition.x;
        p.z=mod(p.z-cameraPosition.z+23.,46.)-23.+cameraPosition.z;
        float y=mod(p.y-clock*7.,9.);
        p.y=y;p.x+=.14*y;
        bright=1.-smoothstep(3.,22.,distance(cameraPosition,p));
        if(abs(p.x)>4.96||(p.x< -2.7&&p.z<4.&&p.z> -25.6)||y<.13||y>8.86)bright=0.;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`varying float bright; void main(){gl_FragColor=vec4(.56,.76,.96,bright*.212);}`
  }));
  lines.frustumCulled=false;scene.add(lines);
  return lines;
}
export async function setup(ctx){
  const {scene,u,layout,camera,button,config}=ctx;
  scene.background=new T.Color().setRGB(.013,.043,.072);
  Object.assign(u,await fields('midnight-rain',layout),{
    circuits:uniform(new T.Vector4()),taxi:uniform(new T.Vector3()),walkers:uniform([new T.Vector3(),new T.Vector3()]),
    strike:uniform(0),beam:uniform(1),rain:uniform(1),reflections:uniform(1),
    shafts:uniform(1),probeWeight:uniform(1)
  });
  const depth=headlights(ctx);
  const [material,animate]=await Promise.all([streetMaterial(u),traffic(scene,u)]);
  scene.add(new T.Mesh(layout.g,material));
  const lines=shower(ctx),draw=pipeline(ctx,volume,resolve);
  let flash=-30,adapt=1,carZ=-10;
  Object.assign(config,{street:1,cafe:1,neon:1,blue:1,headlights:1,rain:1,reflections:1,shafts:1,probes:1,adapt:1,storm:1});
  const storm=()=>{flash=u.clock.value;};
  button('Lightning',storm);
  const taxi=()=>{carZ=Math.max(-37,camera.position.z-18);};
  button('Call taxi',taxi);
  return {
    layers:{street:'Lanterns',cafe:'Café & windows',neon:'Pink neon',blue:'Blue neon',headlights:'Headlights',shafts:'Headlight mist',probes:'Actor probes',rain:'Rain & ripples',reflections:'Wet reflections',adapt:'Eye adaptation',storm:'Thunderstorm'},
    modes:['Final','Occlusion','Headlight visibility','Baked light','Wetness','Probe grid','Depth map'],
    depth:u.lampDepth.value,
    volume:u.grid.value,
    clear:(x,z)=>(Math.abs(x-.26)>1.24||Math.abs(z-carZ)>2.62)&&Math.abs(z)<30&&(Math.abs(x)<4.73||(x<0&&x> -8.65&&z> -5.66&&z<3.66)),
    floor:x=>Math.abs(x)>3?.11:0,
    frame(t,dt,w,h){
      const flicker=.945+.039*Math.sin(t*7)-.76*Math.pow(Math.max(0,Math.sin(t*2.75)),220);
      u.circuits.value.set(config.street,config.cafe,config.neon*flicker,config.blue);
      u.beam.value=config.headlights;u.rain.value=config.rain;
      u.reflections.value=config.reflections;u.shafts.value=config.shafts;u.probeWeight.value=config.probes;
      const age=Math.min(t>=flash?t-flash:100,(t+11)%27);
      u.strike.value=config.storm*1.7*Math.exp(-age*6);
      scene.background.setRGB(.013,.043,.072).addScalar(.42*u.strike.value);
      const inside=T.MathUtils.smoothstep(-camera.position.x,4.75,6.4);
      adapt=T.MathUtils.damp(adapt,1.02-.53*inside,2.61,dt);
      u.exposure.value*=config.adapt?adapt:1.;
      // Stop short of the viewer when they step into the lane. Recalling
      // the taxi leaves the rain, storm clock and pedestrians uninterrupted.
      const dz=camera.position.z-carZ;
      const braking=Math.abs(camera.position.x-.26)<1.28&&dz>0;
      carZ+=dt*5.2*(braking?T.MathUtils.smoothstep(dz,3.09,7.):1);
      if(carZ>38)carZ-=76;
      animate(t,carZ);lines.visible=false;depth();lines.visible=!!config.rain;
      draw(w,h);
    }
  };
}
