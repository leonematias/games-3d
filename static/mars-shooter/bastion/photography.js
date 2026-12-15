import {frontRadius} from '../blast-swarm.js';
import {gravityShader} from './gravity.js';
import * as THREE from 'three';

// A small, tileable wind field. Lighting, perspective and occlusion are
// calculated from the current camera and scene depth, including in combat.
function windField(){
  const n=128,data=new Uint8Array(n*n);
  let seed=4813;
  for(let i=0;i<data.length;i++)data[i]=(seed=Math.imul(1664525,seed)+1013904223>>>0)>>>24;
  const map=new THREE.DataTexture(data,n,n,THREE.RedFormat);
  map.magFilter=map.minFilter=THREE.LinearFilter;
  map.wrapS=map.wrapT=THREE.RepeatWrapping;map.needsUpdate=true;
  return map;
}

export function lens(renderer,field,floor,night){
  const frame=new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType,depthTexture:new THREE.DepthTexture(1,1)});
  const screen=new THREE.Scene(),ortho=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
  const projected=new THREE.Vector3();
  const u={hole:{value:new THREE.Vector4(0,0,0,0)},gravityTime:{value:0},plate:{value:frame.texture},zMap:{value:frame.depthTexture},pixel:{value:new THREE.Vector2()},
    focus:{value:6},clock:{value:0},near:{value:.1},far:{value:1100},flash:{value:0},fade:{value:1},
    rays:{value:new THREE.Matrix4()},previous:{value:new THREE.Matrix4()},eye:{value:new THREE.Vector3()},
    field:{value:false},combat:{value:false},wind:{value:windField()},floorY:{value:floor},night};
  const mat=new THREE.ShaderMaterial({uniforms:u,depthWrite:false,depthTest:false,
    vertexShader:`
      varying vec2 st;varying vec3 ray;uniform mat4 rays;
      void main(){st=uv;ray=(rays*vec4(position.xy,1.,1.)).xyz;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`
    varying vec2 st;varying vec3 ray;
    uniform sampler2D plate,zMap,wind;
    uniform vec2 pixel;
    uniform vec3 eye;
    uniform mat4 previous;
    uniform bool combat,field;
    uniform float focus,clock,near,far,flash,fade,floorY,night;
    ${gravityShader}
    // Integrate sunlit dust along the view ray, stopping at opaque surfaces.
    // The low layer stays below the parapet. A second, finer drift crosses it.
    vec3 dust(vec3 color,float depth){
      float distanceToEnd=min(depth,92.);
      float opacity=0.;
      float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
      for(int i=0;i<7;i++){
        vec3 p=eye+ray*(distanceToEnd*(float(i)+.42+jitter*.19)/7.);
        float height=abs(p.y-floorY-.82);
        float mask=smoothstep(22.,29.,max(abs(p.x),abs(p.z)))*(1.-smoothstep(1.,5.8,height));
        vec2 uv=(p.xz+vec2(-clock*1.23,p.y*2.8+clock*.28))/1600.;
        float w=texture2D(wind,uv).r*.66+texture2D(wind,uv*3.77).r*.34;
        // The towers interrupt the low sun and cast long shafts in the haze.
        float sunX=p.x-.173*(p.z+54.);
        float shadow=(1.-smoothstep(1.7,4.8,abs(abs(sunX)-20.4)))*smoothstep(-55.,-49.,p.z);
        opacity+=mask*smoothstep(.22,.86,w)*exp(-height*.54)*(1.-.73*shadow*(1.-night));
      }
      float scatter=1.-exp(-opacity*distanceToEnd*.0048);
      float sunward=pow(max(0.,dot(normalize(ray),normalize(vec3(-.173,.1,-1.)))),6.);
      vec3 sand=mix(vec3(.46,.135,.078)+sunward*vec3(.41,.16,.07),vec3(.15,.089,.077),night);
      return mix(color,sand,scatter);
    }
    void main(){
      vec2 q=st-.5;
      float depth=near*far/(far-texture2D(zMap,st).x*(far-near));
      vec3 c=texture2D(plate,st).rgb,glow=vec3(0.);
      if(combat){
        // Resolve high contrast silhouettes before adding bloom.
        vec3 h=texture2D(plate,st+vec2(.6*pixel.x,0.)).rgb+texture2D(plate,st-vec2(.6*pixel.x,0.)).rgb;
        vec3 v=texture2D(plate,st+vec2(0.,.6*pixel.y)).rgb+texture2D(plate,st-vec2(0.,.6*pixel.y)).rgb;
        vec3 edge=abs(h+v-4.*c);
        c=mix(c,(h+v)*.25,.54*smoothstep(.12,.65,max(edge.r,max(edge.g,edge.b))));
        // Keep sights sharp and bloom only the brightest lights.
        for(int i=0;i<6;i++){
          float a=float(i)*2.4;
          vec2 dir=vec2(cos(a),sin(a))*pixel;
          vec3 tap=texture2D(plate,st+dir*(2.+float(i)*1.84)).rgb;
          glow+=clamp(tap-1.,0.,3.);
        }
        c+=glow*.049;
        if(hole.z>0.)c=gravity(c,depth);
      }else{
        float coc=min(1.,abs(1.-focus/depth))*min(1.,4./focus);
        vec4 old=previous*vec4(eye+ray*depth,1.);
        vec2 drag=(old.xy/max(.01,old.w)*.5-q);
        drag*=.23*(1.-smoothstep(.025,.074,length(drag)));
        for(int i=0;i<14;i++){
          float k=float(i)+.5;
          vec2 offset=vec2(cos(k*2.4),sin(k*2.4))*sqrt(k/14.)*pixel;
          c+=texture2D(plate,st+offset*(.74+5.6*coc)+drag*(k/14.-.5)).rgb;
          vec3 light=texture2D(plate,st+offset*vec2(25.,13.)).rgb;
          glow+=clamp(light-.78,0.,4.);
        }
        c=c/15.+glow*.036;
      }
      if(field)c=dust(c,depth);
      float l=dot(c,vec3(.21,.72,.07));
      c=mix(vec3(l),c,field?.93:1.1);
      c+=vec3(.003,.011,.021)*(1.-smoothstep(.82,1.21,l));
      c*=1.-dot(q,q)*(combat?.67:.98);
      c+=vec3(2.3,1.6,.83)*flash;
      gl_FragColor=vec4(max(c,vec3(0.)),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      float grain=fract(52.982*fract(dot(gl_FragCoord.xy+floor(clock*24.),vec2(.06711,.005837))));
      gl_FragColor.rgb=(gl_FragColor.rgb+(grain-.5)*(combat?.021:.037))*fade;
    }`});
  screen.add(new THREE.Mesh(new THREE.PlaneGeometry(2,2),mat));
  return (scene,camera,focus,time,flash,fade,combat=false,effect=null)=>{
    const w=Math.min(renderer.domElement.width,1920),h=Math.round(w/camera.aspect);
    frame.setSize(w,h);u.pixel.value.set(1/w,1/h);
    u.focus.value=focus;u.clock.value=time;u.flash.value=flash;u.fade.value=fade;
    u.near.value=camera.near;u.far.value=camera.far;u.field.value=scene===field;u.combat.value=combat;
    // The first-person camera lives in the fort. Three will not update a
    // parented camera when rendering a different scene (cabin, photo, Atlas).
    if(camera.parent&&camera.parent!==scene)camera.updateWorldMatrix(true,false);
    renderer.autoClear=true;renderer.setRenderTarget(frame);renderer.render(scene,camera);
    const hole=u.hole.value;
    hole.z=0;
    if(effect?.field.visible){
      projected.copy(effect.field.position).applyMatrix4(camera.matrixWorldInverse);
      const distance=-projected.z;
      if(distance>.25){
        projected.applyMatrix4(camera.projectionMatrix);
        hole.set(.5+.5*projected.x,.5+.5*projected.y,.52*camera.projectionMatrix.elements[5]/distance,distance);
        u.gravityTime.value=effect.age;
      }
    }
    u.eye.value.setFromMatrixPosition(camera.matrixWorld);
    u.rays.value.copy(camera.matrixWorld).setPosition(0,0,0).multiply(camera.projectionMatrixInverse);
    renderer.setRenderTarget(null);renderer.render(screen,ortho);
    u.previous.value.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
  };
}

export const noise=`
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
float noise(vec2 p){
  vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);
  return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+1.),u.x),u.y);
}
float fbm(vec2 p){return .52*noise(p)+.27*noise(p*2.14)+.14*noise(p*4.33)+.07*noise(p*9.12);}
`;

export function atmosphere(scene,world,panorama,soil,night,landing){
  const sun=scene.children.find(n=>n.isDirectionalLight),sky=world.sky.material;
  const hemi=scene.children.find(n=>n.isHemisphereLight);
  hemi.color.setHex(0x9cc2e9);hemi.groundColor.setHex(0x66392d);hemi.intensity=1.45;
  sun.color.setHex(0xffaa64);sun.shadow.normalBias=.055;
  const rim=new THREE.DirectionalLight(0x93cafa,1.4);rim.position.set(10,6,15);scene.add(rim);
  const clock={value:0};
  world.terrain.group.children.find(n=>n.geometry?.type==='CircleGeometry').visible=false;
  const ground=world.terrain.mesh.material,baseShader=ground.onBeforeCompile;
  ground.onBeforeCompile=shader=>{
    baseShader(shader);
    shader.uniforms.soil={value:soil};
    shader.uniforms.night=night;shader.uniforms.clock=clock;
    shader.fragmentShader='uniform float night,clock;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      // Flickering reflected light at the feet of the two burning wrecks.
      vec2 a=vRockPosition.xz-vec2(-14.,-44.),b=vRockPosition.xz-vec2(16.,-38.);
      float heat=exp(-min(dot(a,a),dot(b,b))*.038);
      float flicker=.89+.09*sin(clock*11.)+.14*sin(clock*19.);
      totalEmissiveRadiance+=heat*vec3(.63,.095,.012)*flicker*step(.9,night);
    `);
    shader.fragmentShader='uniform sampler2D soil;\n'+shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      vec2 uvRock=vRockPosition.xz;
      vec3 dirt=texture2D(soil,uvRock*.112).rgb;
      vec3 sand=texture2D(soil,mat2(.83,.56,-.56,.83)*uvRock*.029).rgb;
      vec3 gravel=texture2D(soil,uvRock*.49).rgb;
      float drift=sin(uvRock.x*.63+uvRock.y*1.1+sin(uvRock.x*.82)+sand.r*6.);
      float crust=smoothstep(.21,.41,sand.r+.087*drift);
      float crack=1.-smoothstep(.012,.043+fwidth(dirt.r),abs(gravel.r*.32+dirt.r-.32));
      diffuseColor.rgb=mix(dirt,sand,.19+crust*.42)*vec3(.88,.94,1.11)
        *(.72+.82*gravel.r+.09*drift-.49*crack);
    `);
  };
  Object.assign(sky.uniforms,{clock,night,panorama:{value:panorama}});
  sky.fragmentShader=noise+`
    varying vec3 vDirection;uniform vec3 sun;uniform float clock,night;
    uniform sampler2D panorama;
    void main(){
      vec3 d=normalize(vDirection);
      float azimuth=atan(d.x,-d.z)/3.141593;
      float u=.48+azimuth;
      float v=.389+asin(d.y)*.955+night*.112;
      vec3 col=texture2D(panorama,vec2(u,v)).rgb;
      // Continue the mountain ridges around the southern horizon, omitting a second sun.
      float back=mod(u,2.);
      vec3 east=texture2D(panorama,vec2(1.-.82*(back-1.),v)).rgb;
      vec3 west=texture2D(panorama,vec2((2.-back)*.6,v)).rgb;
      if(u<0.||u>1.)col=mix(east,west,smoothstep(1.44,1.56,back));
      col*=vec3(.78,.67,.7);
      // Distant mountain folds form separate layers behind the playable ridge.
      for(int i=0;i<3;i++){
        float k=float(i);
        float ridge=.097-.034*k+.166*(fbm(d.xz*(6.+3.*k)+k*26.)-.5);
        float edge=1.-smoothstep(ridge-.016,ridge+.003,d.y);
        col=mix(col,vec3(.23,.066,.044)-vec3(.063,.012,.005)*k,edge*(.39+.145*k));
      }
      float sunset=1.-smoothstep(.005,.137,d.y);
      col=mix(col,vec3(.41,.11,.065),.31*sunset);
      col=mix(col,col*vec3(.096,.13,.23)+vec3(.005,.01,.027),night);
      float haze=fbm(vec2(d.x*2.+clock*.014,v*16.+d.z*2.));
      col=mix(col,vec3(.026,.012,.023),smoothstep(.82,1.19,v));
      col+=vec3(.045,.011,.007)*haze*(.4+night*.28);
      col+=vec3(1.,.28,.042)*pow(max(0.,dot(d,sun)),420.)*.39*(1.-night);
      // Vesper's crescent pair tracks the skyline through sunset.
      for(int i=0;i<2;i++){
        vec2 m=(d.xy-vec2(-.46+.083*float(i),.232-.041*float(i)))/(.027-.015*float(i));
        float crescent=(1.-smoothstep(.93,1.,length(m)))*smoothstep(.98,1.04,length(m+vec2(.3,.06)));
        col+=vec3(1.2,.67,.35)*crescent*step(d.z,0.);
      }
      gl_FragColor=vec4(col,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`;
  world.sunSprite.visible=false;
  const base=world.colony.floor,fire=new THREE.Group();scene.add(fire);
  // A moving veil of suspended fines bridges the lit terrain and distant plate.
  const veil=new THREE.Mesh(new THREE.CylinderGeometry(84,84,20,128,1,true),
    new THREE.ShaderMaterial({side:THREE.BackSide,transparent:true,depthWrite:false,
      uniforms:{clock,night},vertexShader:`
      varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
      fragmentShader:noise+`
      uniform float clock,night;varying vec3 p;
      void main(){
        vec2 uv=vec2(p.x*.083+clock*.08,p.y*.37+p.z*.083);
        float wind=fbm(uv+fbm(uv*1.2+clock*.05));
        vec3 col=mix(vec3(.39,.118,.072),vec3(.084,.04,.046),night);
        float a=(1.-smoothstep(.5,6.+wind*4.,abs(p.y)))*(.57+.5*wind);
        gl_FragColor=vec4(col,a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`}));
  veil.position.y=base+1.8;world.terrain.group.add(veil);
  const burners=[[55,-39,1],[-52,-46,1],[17,-11,2],[-20,-4,3],[-7,20,3],[10,-20,4],
    [42,15,2],[-14,-44,4],[16,-38,4],[-12,-19,4],[21,12,3],[-28,49,3],[8,13,4]];
  const light=new THREE.PointLight(0xff5511,0,23);scene.add(light);
  // Wind bends the tops of lit columns. Several azimuths avoid edge-on flames.
  const plumes=burners.map(([x,z,start],i)=>{
    const group=new THREE.Group();fire.add(group);const height=[3,4,5,9,10].includes(i)?base+5:world.terrain.heightAt(x,z);
    group.position.set(x,height-.24,z);
    const material=new THREE.ShaderMaterial({side:THREE.DoubleSide,transparent:true,depthWrite:false,
      uniforms:{clock,seed:{value:i*16.2}},vertexShader:`
      varying vec2 v;void main(){v=uv;vec3 p=position;p.x+=v.y*v.y*6.;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
      fragmentShader:noise+`
      varying vec2 v;uniform float clock,seed;
      void main(){
        vec2 uv=vec2(v.x*4.,v.y*7.-clock*.72+seed);
        float n=fbm(uv+fbm(uv*1.8));
        float edge=abs(v.x-.5)*2.+(.5-n)*1.2;
        float a=(1.-smoothstep(.09+.32*v.y,.44+.55*v.y,edge))*(1.-smoothstep(.43,1.,v.y));
        float hot=1.-smoothstep(.01,.44,v.y+.49*(.53-n)+edge*.18);
        vec3 c=mix(vec3(.008,.01,.016),vec3(.14,.062,.044),n);
        c+=vec3(3.8,.37,.018)*hot*hot+vec3(3.,1.55,.31)*pow(hot,8.);
        float rim=1.-smoothstep(.68,1.,abs(v.x-.5)*2.);
        gl_FragColor=vec4(c,a*.73*rim);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`});
    for(let k=0;k<3;k++){
      const mesh=new THREE.Mesh(new THREE.PlaneGeometry(9,20,1,12),material);
      mesh.position.y=9.85;mesh.rotation.y=k*1.04;group.add(mesh);
    }
    group.scale.setScalar(i<2?1.76:i===9?.45:i===7||i===8?1.31:.74);
    return {group,start};
  });
  const spread=[-14,-11,-8,-5,5,8,11,14].map(x=>{
    const plume=plumes[4].group.clone();
    plume.visible=false;fire.add(plume);plume.position.set(x,base+4.86,20);return plume;
  });
  world.colony.spread=spread;
  const embers=new Float32Array(2700);
  for(let i=0;i<embers.length;i++)embers[i]=(Math.abs(Math.sin(i*43.3+17)*43872.2)%1-.5)*64;
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(embers,3));
  const sparks=new THREE.Points(geo,new THREE.ShaderMaterial({uniforms:{clock},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    vertexShader:`uniform float clock;varying float heat;
    void main(){vec3 p=position;p.x=mod(p.x+clock*2.,64.)-32.;p.y=mod(p.y+clock*1.4,19.);
      heat=.5+.5*sin(p.x*17.);vec4 v=modelViewMatrix*vec4(p,1.);
      gl_PointSize=clamp(80./(-v.z),1.,6.);gl_Position=projectionMatrix*v;}`,
    fragmentShader:`varying float heat;void main(){gl_FragColor=vec4(1.,.36,.062,heat*(1.-smoothstep(.1,.5,length(gl_PointCoord-.5))));}`}));
  sparks.position.y=base;fire.add(sparks);
  const dusk=new THREE.Color(0x534053);
  const flare=new THREE.PointLight(0xff4413,0,19,1.6);
  scene.add(landing,flare);
  return (t,stage)=>{
    const k=night.value=[0,.155,.39,.68,.925,1,1][stage];
    clock.value=t;
    world.sunDirection.set(-.173,.119-.096*k,-1).normalize();
    sun.intensity=5.4*(1-k)+.28;
    sun.color.setHex(0xffaa64).lerp(dusk,k*.73);
    rim.intensity=1.14+.63*k;
    hemi.intensity=1.23-.36*k;
    if(world.colony.outage){rim.intensity*=.17;sun.intensity*=.14;hemi.intensity*=.2;}
    scene.fog.density=.013+.003*k;
    scene.fog.color.setHex(0xaf5841).lerp(dusk,k);
    sparks.visible=stage>=1;
    for(const p of plumes)p.group.visible=stage>=p.start;
    const flicker=1+.12*Math.sin(t*11)+.08*Math.sin(t*25.1);
    for(const [source,slot,power] of [[light,stage<3?2:stage===3?4:5,220],[flare,stage===3?3:9,164]]){
      source.position.copy(plumes[slot].group.position);source.position.y+=2.5;
      source.intensity=stage<plumes[slot].start?0:power*flicker;
    }
    landing.position.copy(world.colony.ship.position);landing.position.y+=2.4;landing.position.z+=4.2;
    landing.intensity=world.colony.ship.visible?186:0;
  };
}

// A rolling sheet of fire around the advancing dust ring. Keep the front in
// world space so the camera can drop to bug height and watch it pass overhead.
export function firestorm(surface,orbit,floor,column){
  const age={value:0},radius={value:0};
  const front=new THREE.Mesh(new THREE.CylinderGeometry(1,1,1,128,20,true),
    new THREE.ShaderMaterial({uniforms:{age,radius},transparent:true,side:THREE.DoubleSide,depthWrite:false,
      vertexShader:`
        uniform float age,radius;varying vec3 p;
        void main(){
          float a=atan(position.x,position.z);
          float f=uv.y;
          float r=radius-2.9+2.7*sin(f*3.14)+.92*sin(a*31.+age*3.)+1.4*sin(13.*a);
          float h=12.+sin(17.*a+age)*2.3+sin(7.*a)*2.6;
          p=vec3(position.x*r,(h+5.)*f-5.,position.z*r);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        }`,
      fragmentShader:noise+`
        uniform float age;varying vec3 p;
        void main(){
          vec2 st=vec2(atan(p.x,p.z)*15.,p.y*.65-age*3.);
          float n=fbm(st+fbm(st*2.));
          float heat=smoothstep(.26,.92,n+.36-abs(p.y)*.102);
          vec3 c=mix(vec3(.075,.038,.026),vec3(3.,.27,.005),heat);
          c+=pow(heat,4.)*vec3(5.,2.8,.6);
          float a=smoothstep(.05,.46,n+.52-abs(p.y)*.11)*(1.-smoothstep(6.,6.65,age));
          gl_FragColor=vec4(c,a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`}));
  front.frustumCulled=false;front.position.y=floor-.2;front.renderOrder=3;surface.add(front);
  const planet=orbit.children.find(n=>n.geometry?.type==='SphereGeometry');
  const air=new THREE.Mesh(new THREE.SphereGeometry(34.65,96,64),new THREE.ShaderMaterial({
    side:THREE.BackSide,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,
    vertexShader:`varying float edge;void main(){vec4 p=modelViewMatrix*vec4(position,1.);
      edge=1.-abs(dot(normalize(normalMatrix*normal),normalize(p.xyz)));gl_Position=projectionMatrix*p;}`,
    fragmentShader:`varying float edge;void main(){gl_FragColor=vec4(1.,.37,.12,pow(edge,5.));}`}));
  air.position.copy(planet.position);orbit.add(air);
  return value=>{
    age.value=value;radius.value=frontRadius(value);
    column.color.setHex(0xff620c);column.distance=90;column.decay=1.45;
    column.position.set(0,floor+Math.min(26,value*5.5),0);
    column.intensity=4800*Math.max(0,1-value/7)*(1+.13*Math.cos(value*13.));
  };
}
