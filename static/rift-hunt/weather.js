import * as T from 'three';
import {breeze,shadowHeight} from './light.js';

// Each quad expands in view space. Its motion follows the game clock so
// pausing, restarting and replaying a hunt also control the weather.
function sprites(scene,uniforms,attributes,vertex,fragment,copies=1){
  const plane=new T.PlaneGeometry(1,1);
  const g=new T.InstancedBufferGeometry();
  g.setIndex(plane.index);
  g.setAttribute('position',plane.attributes.position);
  for(const [name,values] of Object.entries(attributes)){
    const data=new T.InstancedBufferAttribute(new Float32Array(values),4,false,copies);
    g.setAttribute(name,data);
    g.instanceCount=data.count*copies;
  }
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms,
    vertexShader:`
      uniform vec3 animal;
      varying vec2 local;
      varying vec4 tint;
      ${breeze}
      ${shadowHeight}
      float sunlight(vec3 p){
        vec2 uv=(p.xz-slope*p.y)/span+.5;
        return smoothstep(-.22,.2,p.y-roof(uv,drift(p)));
      }
      void billboard(vec3 center,vec2 size){
        vec4 p=viewMatrix*vec4(center,1.);
        local=position.xy*2.;
        tint.a*=smoothstep(.42,1.6,-p.z)*(1.-smoothstep(18.,33.,-p.z));
        p.xy+=position.xy*size;
        gl_Position=projectionMatrix*p;
      }
      ${vertex}`,
    fragmentShader:`
      varying vec2 local;
      varying vec4 tint;
      ${fragment}`
  });
  const mesh=new T.Mesh(g,material);
  mesh.frustumCulled=false;
  scene.add(mesh);
  return mesh;
}

// Tileable low-frequency noise. Combine scales once at load time.
function vapour(rng){
  const size=128,data=new Uint8Array(size*size);
  for(const [n,gain] of [[4,114],[8,76],[16,42],[32,20]]){
    const grid=Array.from({length:n*n},rng);
    const sample=(x,y)=>grid[x%n+(y%n)*n];
    for(let i=0;i<data.length;i++){
      const x=(i%size)*n/size,y=Math.floor(i/size)*n/size,a=Math.floor(x),b=Math.floor(y);
      const u=T.MathUtils.smoothstep(x-a,0,1),v=T.MathUtils.smoothstep(y-b,0,1);
      const row=k=>T.MathUtils.lerp(sample(a,k),sample(a+1,k),u);
      data[i]+=Math.round(gain*T.MathUtils.lerp(row(b),row(b+1),v));
    }
  }
  const map=new T.DataTexture(data,size,size,T.RedFormat);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.minFilter=map.magFilter=T.LinearFilter;
  map.needsUpdate=true;
  return map;
}

export function mist(scene,rng,{uniforms,ground,gap}){
  const banks=[];
  function patch(x,z){
    const scale=rng();
    banks.push(x,ground(x,z)+.4+scale*.54,z,scale);
  }
  for(const [x,z] of [[-9,1],[-5,-6],[-8,-12],[4,8],[7,19],[-18,-6]])patch(x,z);
  const extent=uniforms.span.value===64?26:111;
  for(let i=0;i<(extent===26?140:2500);i++){
    const x=(rng()*2-1)*extent,z=(rng()*2-1)*extent;
    if(gap(x,z)>0 && ground(x,z)<.26)patch(x,z);
  }
  const fog=sprites(scene,{...uniforms,noiseMap:{value:vapour(rng)}},{bank:banks},`
    attribute vec4 bank;
    varying vec2 slide;
    void main(){
      float seed=bank.w;
      float time=clock*(.32+seed*.14);
      vec3 p=bank.xyz;
      p.xz+=vec2(.92,.44)*sin(time+bank.z);
      p.y+=.08*sin(time*1.3+seed*21.);
      slide=bank.xz*.34-vec2(time*.072,time*.012);
      float warm=sunlight(p);
      float opacity=(.088+.053*seed)*smoothstep(2.,5.,distance(p,cameraPosition));
      tint=vec4(mix(vec3(.59,.73,.73),vec3(1.,.9,.65),warm),opacity);
      billboard(p,vec2(6.+seed*5.,1.9+seed*1.2));
    }`,`
    uniform sampler2D noiseMap;
    varying vec2 slide;
    void main(){
      float edge=max(0.,1.-dot(local,local));
      vec2 uv=local*vec2(.61,.32);
      float detail=texture2D(noiseMap,uv+slide).r+
                   texture2D(noiseMap,uv*1.73+slide*.47).r*.52;
      gl_FragColor=vec4(tint.rgb,tint.a*edge*edge*smoothstep(.37,1.18,detail));
    }`);
  fog.renderOrder=2;
}

export function drips(scene,rng,{uniforms,ground,gap,batches}){
  const roots=[],tips=[],timing=[];
  const foot=new T.Vector3(),point=foot.clone();
  // Sample the end vertex of individual curved blades and hanging vines.
  for(const {k,items} of batches.values()){
    if(k!==5&&(k<10||k>13))continue;
    for(const [matrix] of items){
      foot.setFromMatrixPosition(matrix);
      point.set(0,k===5?-1:.4,k===5?0:.89).applyMatrix4(matrix);
      const floor=ground(point.x,point.z);
      if(point.y-floor<.45||gap(point.x,point.z)<-.45||rng()>.39)continue;
      const h=Math.hypot(...matrix.elements.slice(4,7));
      roots.push(foot.x,foot.y,foot.z,Math.min(h,3));
      tips.push(point.x,point.y,point.z,floor);
      timing.push(rng(),3.3+5.6*rng(),foot.x*1.71+foot.z+matrix.elements[0]*4,h*h>=2?.67:0);
    }
  }
  const drops=sprites(scene,uniforms,{root:roots,tip:tips,timing},`
    attribute vec4 root,tip,timing;
    void main(){
      int part=gl_InstanceID%4;
      float age=mod(clock+timing.x*timing.y,timing.y)-.44;
      // Most emitters are waiting for their next bead.
      if(age>1.8 || (part>0 && age<0.)){
        gl_Position=vec4(2.,2.,2.,1.);
        return;
      }
      // Follow the moving tip until release. Freeze the origin during fall.
      vec3 source=tip.xyz+bend(root.xyz,clock-max(0.,age),root.w,timing.z,timing.w);
      float impact=sqrt(max(0.,source.y-tip.w)/4.905);
      vec3 p=source;
      vec2 size;
      float fade;
      if(part==0){
        float travel=max(0.,age);
        p.y-=4.905*travel*travel;
        size=vec2(.016,.022+travel*.159);
        fade=smoothstep(-.44,0.,age)*step(age,impact);
      }else{
        float t=clamp(age-impact,0.,.24);
        float angle=float(part)*2.094+timing.z;
        p.y=tip.w+.012+t*(1.12-4.905*t);
        p.xz+=vec2(sin(angle),cos(angle))*t*.47;
        size=vec2(.013,.017);
        fade=step(impact,age)*(1.-smoothstep(.1,.24,t));
      }
      tint=vec4(mix(vec3(.74,.87,.94),vec3(1.,.98,.8),sunlight(p)),.89*fade);
      billboard(p,size*step(.001,fade));
    }`,`
    void main(){
      gl_FragColor=vec4(tint.rgb,tint.a*(1.-smoothstep(.08,1.,dot(local,local))));
    }`,4);
  drops.renderOrder=3;
}

export function pollen(scene,rng,uniforms){
  const points=[];
  for(let i=0;i<2300;i++)points.push(rng()*56-28,rng()*7.4+.37,rng()*56-28,rng());
  const dust=sprites(scene,uniforms,{mote:points},`
    attribute vec4 mote;
    void main(){
      float phase=mote.w*27.;
      float time=clock*(.6+.8*mote.w)+phase;
      float lift=gust(mote.xz,clock);
      vec3 p=mote.xyz+vec3(.52*sin(time*.48)+.28*lift,
        .19*sin(time+phase)+.12*lift,.26*cos(time*.62));
      p.xz=cameraPosition.xz+mod(p.xz-cameraPosition.xz+28.,56.)-28.;
      float bright=sunlight(p);
      tint=vec4(1.,.91,.64,(.043+.7*bright)*(.74+.23*sin(time*3.)));
      billboard(p,vec2(.025+.062*mote.w));
    }`,`
    void main(){
      float r=dot(local,local);
      gl_FragColor=vec4(tint.rgb,tint.a*(.71*exp(-18.*r)+.29*exp(-3.5*r)));
    }`);
  dust.material.blending=T.AdditiveBlending;
  dust.renderOrder=3;
}
