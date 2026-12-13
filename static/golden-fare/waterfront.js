import * as T from 'three';
import {marinaBerths,waterShade} from './harbor-boats.js';
import {coastalModel} from './coastal-model.js';
import {library,canvasTexture} from './city.js';
export async function waterfront(scene){
  const [ferry,tower]=await Promise.all([coastalModel('bay-ferry'),library('Civic/SetbackTower')]);
  ferry.traverse(part=>{
    if(!part.isMesh)return;
    for(const m of [].concat(part.material))if(m.userData.tgc?.name.toLowerCase().includes('glazing')){
      m.color.set('#335965');m.opacity=1;m.transparent=false;m.depthWrite=true;
    }
  });
  // Sink the propeller and lower hull to the loaded draft. The imported
  // mesh uses library units; fit the lettering and water patch in metres.
  const ferryScale=.012,keel=-3.46;
  const lettering=canvasTexture(768,100,c=>{
    c.fillStyle='#f1e4c9';c.font='bold 72px serif';c.textAlign='center';
    c.fillText('SAN PALOMA',384,76);
  });
  const namePlate=new T.MeshLambertMaterial({map:lettering,transparent:true,depthWrite:false});
  for(const side of [-1,1]){
    const name=new T.Mesh(new T.PlaneGeometry(5.6/ferryScale,.73/ferryScale),namePlate);
    name.position.set(-1/ferryScale,2.95/ferryScale,side*4.51/ferryScale);
    name.rotation.y=side>0?0:Math.PI;ferry.add(name);
  }
  waterShade(ferry,30/ferryScale,9/ferryScale);
  ferry.scale.setScalar(ferryScale);ferry.position.set(-18,keel,-195);scene.add(ferry);
  for(const [x,z,s] of [[-40,-43,.0044],[40,-104,.0033],[-108,38,.0027]]){
    const office=tower.clone(true);office.scale.setScalar(s);office.position.set(x,0,z);scene.add(office);
  }
  const water=new T.ShaderMaterial({
    uniforms:{clock:{value:0},channelView:{value:null},eastView:{value:null},panorama:{value:null},skyCenter:{value:new T.Vector3()},probeReady:{value:0}},
    vertexShader:`
      varying vec3 surface;
      void main(){
        vec4 world=modelMatrix*vec4(position,1.);
        surface=world.xyz;gl_Position=projectionMatrix*viewMatrix*world;
      }`,
    fragmentShader:`
      uniform float clock,probeReady;
      uniform samplerCube channelView,eastView;
      uniform sampler2D panorama;uniform vec3 skyCenter;
      varying vec3 surface;
      float hash(vec2 cell){
        vec3 p=fract(vec3(cell.xyx)*vec3(.1031,.1030,.0973));
        p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);
      }
      float field(vec2 p){
        vec2 cell=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(hash(cell),hash(cell+vec2(1,0)),f.x),
                   mix(hash(cell+vec2(0,1)),hash(cell+1.),f.x),f.y);
      }
      // Wavelength is measured in scene metres. Attenuate subpixel ripples
      // before deriving the normal so distant water remains stable on a turn.
      vec2 wave(vec2 pos,vec2 direction,float length,float slope,float phase,float t){
        vec2 k=direction*(6.283185/length);
        float angle=dot(pos,k)-sqrt(9.81*6.283185/length)*t+phase;
        float footprint=abs(dFdx(angle))+abs(dFdy(angle));
        return direction*(slope*cos(angle)*(1.-smoothstep(.65,2.7,footprint)));
      }
      void main(){
        // The real bay ends at the photographic shore. Clip only the sea
        // behind that shore; long city sightlines still pass through the sky dome.
        float shoreDistance=length(surface.xz-skyCenter.xz);
        if(probeReady>.5&&shoreDistance>490.)discard;
        vec3 eye=normalize(cameraPosition-surface);
        vec2 pos=surface.xz;
        float t=clock;
        float breeze=field(pos*.086+vec2(t*.023,-t*.011));
        float warp=field(pos*.28-vec2(t*.087,t*.035))*2.6;
        vec2 waves=wave(pos,vec2(.88,.475),4.4,.044,breeze*2.3,t)
                  +wave(pos,vec2(-.54,.842),2.0,.035,breeze*3.2+.6,t)
                  +wave(pos,vec2(.947,-.321),.81,.042,warp,t)
                  +wave(pos,vec2(.796,.605),.43,.053,warp*1.78+1.9,t)
                  +wave(pos,vec2(.32,.947),.24,.041,breeze*6.7+warp*.8,t)
                  +wave(pos,vec2(-.61,.792),.14,.028,warp*2.6,t);
        vec3 normal=normalize(vec3(-waves.x,1.,-waves.y));
        vec3 mirror=reflect(-eye,normal);
        // Keep the sky reflection offshore; inside the channel, parallax-correct
        // its building and pier silhouettes against the corresponding shoreline.
        float bank=mirror.z<0.?-277.8:-154.2;
        float reach=clamp((bank-surface.z)/(abs(mirror.z)<.001?.001:mirror.z),0.,680.);
        vec3 view=surface+mirror*reach-vec3(18.,.25,-219.);
        vec3 sky=mix(vec3(.37,.44,.47),vec3(.19,.32,.40),smoothstep(.03,.86,mirror.y));
        vec3 shoreRay=normalize(view+vec3(0.,.0001,0.));
        vec3 shore=textureCube(channelView,shoreRay,1.6).rgb;
        float bay=smoothstep(-296.,-258.,surface.z)*(1.-smoothstep(-166.,-144.,surface.z))
                 *(1.-smoothstep(90.,171.,abs(surface.x-18.)))
                 *smoothstep(.16,.51,abs(mirror.z));
        float luminance=dot(shore,vec3(.2126,.7152,.0722));
        shore*=min(1.,.80/max(.001,luminance));
        // The broad mid-channel water scatters more sky than the narrow
        // reflection beside each quay. Keep the dark building edges at shore.
        float bankDistance=abs(surface.z-bank);
        float builtShore=(1.-smoothstep(10.,60.,bankDistance))*.60+.40;
        float brightSky=smoothstep(.22,.56,luminance);
        vec3 channel=mix(shore,sky,.70*brightSky);
        vec3 reflected=mix(sky,channel,bay*probeReady*builtShore);
        // A broad reflection carries the colour of the sky. Its fine dark
        // and light breaks still follow each wave-distorted pier and window.
        float broad=dot(textureCube(channelView,shoreRay,5.5).rgb,vec3(.2126,.7152,.0722));
        float glint=clamp(luminance-broad,-.27,.27);
        reflected=max(vec3(.0),reflected+sky*.76*glint*(1.-smoothstep(.07,.37,length(fwidth(pos))))*bay*probeReady*smoothstep(9.,36.,bankDistance));
        // This inset faces the sunset. Inshore rays meet the fixed quay;
        // offshore rays see the same original sky that is above the driver.
        float offshore=smoothstep(204.,390.,surface.x);
        float inlet=smoothstep(-580.,-546.,surface.z)*(1.-smoothstep(-362.,-332.,surface.z));
        float east=smoothstep(181.,197.,surface.x)*mix(inlet,1.,offshore);
        if(east>.001){
          float reachEast=clamp((194.5-surface.x)/min(-.015,mirror.x),0.,180.);
          vec3 eastBank=surface+mirror*reachEast-vec3(211.,.35,-432.);
          vec3 direction=mix(mirror,normalize(eastBank+vec3(0.,.001,0.)),smoothstep(.12,.55,-mirror.x)*(1.-offshore));
          vec3 estuary=textureCube(eastView,direction,1.25).rgb;
          reflected=mix(reflected,estuary,east*probeReady);
        }
        float cosine=clamp(dot(eye,normal),0.,1.);
        float fresnel=.022+.978*pow(1.-cosine,5.);
        vec3 volume=mix(vec3(.023,.082,.088),vec3(.038,.110,.113),breeze);
        vec3 color=mix(volume,reflected,clamp(.19+.79*fresnel,0.,1.));
        vec3 lightDir=normalize(vec3(-.69,.27,.67));
        float gloss=pow(max(0.,dot(normal,normalize(eye+lightDir))),295.);
        color+=vec3(.89,.68,.39)*gloss*(.25+.75*fresnel);
        gl_FragColor=vec4(color,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        if(probeReady>.5&&shoreDistance>431.){
          vec2 dir=normalize(-eye.xz),start=cameraPosition.xz-skyCenter.xz;
          float proj=dot(start,dir),toRim=-proj+sqrt(max(0.,490.*490.-dot(start,start)+proj*proj));
          vec2 hit=start+dir*toRim;
          float u=fract((1.3-atan(hit.x,hit.y))/6.283185);
          float y=cameraPosition.y-toRim*eye.y/max(.001,length(eye.xz));
          float v=clamp((y-skyCenter.y+135.)/270.,0.,1.);
          vec3 bank=linearToOutputTexel(vec4(texture2D(panorama,vec2(u*2.,v)).rgb,1.)).rgb;
          gl_FragColor.rgb=mix(gl_FragColor.rgb,bank,smoothstep(431.,490.,shoreDistance));
        }
      }`
  });
  const sea=new T.Mesh(new T.PlaneGeometry(2450,2450),water);
  sea.rotation.x=-Math.PI/2;sea.position.set(0,-1.81,-450);scene.add(sea);
  const marina=new T.Mesh(new T.PlaneGeometry(486,510),sea.material);
  marina.rotation.x=-Math.PI/2;marina.position.set(-400,-1.8,98);scene.add(marina);
  const moorings=marinaBerths(scene);
  const deck=new T.MeshLambertMaterial({color:0x837868}),pile=new T.MeshLambertMaterial({color:0x5c554a});
  for(const x of [-73,14,102]){
    const pier=new T.Mesh(new T.BoxGeometry(4.4,.65,24),deck);pier.position.set(x,-.31,-168);scene.add(pier);
    for(const dz of [-8,0,8])for(const dx of [-1.8,1.8]){
      const leg=new T.Mesh(new T.CylinderGeometry(.2,.21,3.1,7),pile);leg.position.set(x+dx,-.6,-168+dz);scene.add(leg);
    }
  }
  function capture(renderer){
    const size=256;
    const target=new T.WebGLCubeRenderTarget(size,{type:T.HalfFloatType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
    const camera=new T.CubeCamera(.24,780,target);camera.position.set(18,.25,-219);camera.updateMatrixWorld();
    // Capture only static scenery. Do this once as part of dispatch preparation.
    const hidden=[sea,marina,ferry],flags=hidden.map(o=>o.visible);
    const previous=renderer.shadowMap.autoUpdate;renderer.shadowMap.autoUpdate=false;
    try{
      hidden.forEach(o=>o.visible=false);camera.update(renderer,scene);
      water.uniforms.channelView.value=target.texture;
      const east=new T.WebGLCubeRenderTarget(128,{type:T.HalfFloatType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
      const quayCamera=new T.CubeCamera(.24,780,east),sky=scene.getObjectByName('San Paloma sky');
      const skyAt=sky?.position.clone();
      if(sky){water.uniforms.panorama.value=sky.material.map;water.uniforms.skyCenter.value=sky.position;}
      try{
        sky?.position.set(211,114,-432);
        quayCamera.position.set(211,.35,-432);quayCamera.updateMatrixWorld();quayCamera.update(renderer,scene);
        water.uniforms.eastView.value=east.texture;
      }finally{if(skyAt)sky.position.copy(skyAt);}
      water.uniforms.probeReady.value=1;
    }finally{hidden.forEach((o,i)=>o.visible=flags[i]);renderer.shadowMap.autoUpdate=previous;}
  }
  let lastT,connection=0;
  return {capture,ferry,update(t,rerouted=false,trip=null){
    const dt=Math.max(0,Math.min(.25,t-(lastT??t)));lastT=t;
    connection=Math.max(0,Math.min(1,connection+(rerouted?dt/19:-dt/32)));
    const berth=connection*connection*(3-2*connection);
    ferry.position.x=(-18+Math.sin(t*.009)*37)*(1-berth)-105*berth;
    ferry.position.y=keel+Math.sin(t*.8)*.05;
    ferry.rotation.z=Math.sin(t*.64)*.009;
    ferry.position.z=-195;ferry.rotation.y=0;
    if(trip){
      ferry.position.set(trip.x,keel,trip.z);ferry.rotation.set(0,trip.yaw,0);
    }
    water.uniforms.clock.value=t;
    moorings.forEach((boat,i)=>{
      boat.rotation.x=Math.sin(t*.72+i)*.009;
      boat.position.y=-1.8+Math.sin(t*.6+i)*.032;
    });
  }};
}
