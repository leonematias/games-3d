import * as THREE from 'three';
import {createSwarm} from './swarm.js';

export function createBlastSwarm(world,fort,enemies){
  const root=new THREE.Group(),population=240,swarm=createSwarm(root,population);
  const bugs=[],white=new THREE.Color(0xffffff),coal=new THREE.Color(.16,.13,.14),hot=new THREE.Color(3.9,.78,.09);
  let seed=5107;const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  // One billboard batch carries the dust, incandescent gas, flames and drifting cinders.
  const limit=population*4+320,geometry=new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry());
  const centers=new THREE.InstancedBufferAttribute(new Float32Array(limit*3),3);
  const styles=new THREE.InstancedBufferAttribute(new Float32Array(limit*4),4);
  geometry.setAttribute('center',centers);geometry.setAttribute('style',styles);geometry.instanceCount=0;
  const ink=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{time:{value:0}},vertexShader:`
    attribute vec3 center;attribute vec4 style;varying vec2 uv0;varying vec4 v;
    void main(){uv0=uv;v=style;vec4 p=modelViewMatrix*vec4(center,1.);
    p.xy+=position.xy*vec2(style.x,style.y);gl_Position=projectionMatrix*p;}`,
    fragmentShader:`varying vec2 uv0;varying vec4 v;uniform float time;
    float h(vec2 p){return fract(sin(dot(p,vec2(71.7,39.3)))*43918.21);}
    float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
      return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
    void main(){vec2 p=uv0*2.-1.,q=p*3.+vec2(v.z,-time*1.9);float n=.57*noise(q)+.28*noise(2.1*q)+.15*noise(4.1*q);
      float edge=1.-length(p)+.85*(n-.5);float a=smoothstep(0.,.55,edge);
      float heat=clamp(edge*.68+n*.7-.27*p.y,0.,1.);
      vec3 fire=mix(vec3(.52,.045,.004),vec3(1.,.43,.025),smoothstep(.18,.7,heat));
      fire=mix(fire,vec3(1.,.96,.65),smoothstep(.7,1.,heat));
      vec3 color=mix(vec3(.14,.095,.085),vec3(.57,.37,.26),n);
      gl_FragColor=vec4(mix(color,fire,v.w),a*mix(.45,.91,v.w));
      #include <colorspace_fragment>
    }`});
  const clouds=new THREE.Mesh(geometry,ink);clouds.frustumCulled=false;clouds.renderOrder=4;root.add(clouds);
  const puffs=Array.from({length:150},()=>({a:rand()*Math.PI*2,k:rand(),seed:rand()*100}));
  let count=0;
  function particle(x,y,z,w,h,phase,heat){
    centers.setXYZ(count,x,y,z);styles.setXYZW(count,w,h,phase,heat);count++;
  }
  function begin(){
    for(let i=0;i<population;i++){
      const live=enemies[i],a=rand()*Math.PI*2,r=24+rand()*32;
      const courtyard=i%6===0,x=courtyard?(rand()-.5)*30:Math.sin(a)*r,z=courtyard?(rand()-.5)*30:Math.cos(a)*r;
      const bug=swarm.make(i%5?'small':'medium',i);
      bug.active=true;bug.tint=new THREE.Color();bug.x=live?.root.position.x??x;bug.z=live?.root.position.z??z;
      bug.elevation=live?Math.max(0,live.root.position.y-world.terrain.heightAt(bug.x,bug.z)):0;
      bug.radius=Math.max(.1,Math.hypot(bug.x,bug.z));bug.heading=Math.atan2(bug.x,bug.z);bug.size=.84+rand()*.52;bug.seed=rand()*100;
      bugs.push(bug);
    }
  }
  function update(age){
    if(!bugs.length)begin();
    const radius=Math.max(0,age*12.5);count=0;ink.uniforms.time.value=age;
    for(const b of bugs){
      const travel=Math.min(age, b.radius/14.4)*1.9,after=Math.max(0,age-b.radius/14.4);
      const kick=Math.min(1,after*3),r=b.radius-travel+kick*2.8;
      const x=Math.sin(b.heading)*r,z=Math.cos(b.heading)*r;
      const ground=world.terrain.heightAt(x,z)+b.elevation*Math.max(0,1-after);
      const hop=Math.max(0,Math.sin(Math.min(1,after*1.65)*Math.PI))*1.55;
      b.root.position.set(x,ground+hop,z);b.root.rotation.set(.32*kick,b.heading,Math.sign(Math.sin(b.seed))*kick*1.72,'YXZ');
      b.root.scale.setScalar(b.size*(1-.45*kick));b.tint.copy(after?hot:white);if(after)b.tint.lerp(coal,Math.min(1,after*1.45));
      if(after>0&&after<2.6){
        const fade=Math.min(1,(2.6-after)*1.8);
        for(let j=0;j<3;j++){const f=(after*1.8+j/3)%1;
          particle(x+f*Math.sin(b.seed+j)*.65,ground+.55+hop+f*1.5,z+f*Math.cos(b.seed+j)*.5,(1.6-f*.6)*fade,(2.3-f*.3)*fade,b.seed+j,f<.71?1:.15);}
        particle(x+Math.sin(b.seed)*after,ground+after*2.7,z,.12,.29,b.seed,1);
      }
    }
    swarm.draw(bugs,age);
    for(const p of puffs){
      const r=radius*(.87+p.k*.16),x=r*Math.sin(p.a),z=r*Math.cos(p.a);
      particle(x,world.terrain.heightAt(x,z)+.35+p.k*1.2,z,3+p.k*4.5,1.2+p.k*2.4,p.seed,p.k>.55?.78:.12);
    }
    // Hot rising column coils into the underside of the rolling, cooling cap.
    for(let i=0;i<125;i++){
      const p=puffs[i],f=(p.k+age*.18)%1,height=Math.min(31,age*7);
      const r=(.9+f*2.75)*(1+.3*Math.sin(age+p.a)),w=(2.4+f*5.3)*Math.min(1,age*2);
      particle(Math.sin(p.a+age*.5)*r,fort.floor+height*f,Math.cos(p.a+age*.5)*r,w,w*1.32,p.seed,Math.max(.05,1-f*.8-age*.08));
    }
    // Wind carries incandescent fragments above the advancing dust curtain.
    for(let i=0;i<72;i++){
      const p=puffs[i],u=Math.min(1,age/(1.6+2.9*p.k)),r=u*(13+33*p.k);
      if(u<1)particle(Math.sin(p.a)*r,fort.floor+Math.sin(Math.PI*u)*(8+16*p.k),Math.cos(p.a)*r,.15,.65,p.seed,1);
    }
    geometry.instanceCount=count;centers.needsUpdate=true;styles.needsUpdate=true;
  }
  return {root,update};
}
