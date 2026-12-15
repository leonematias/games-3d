import * as THREE from 'three';
import {createSwarm} from './swarm.js';

// Both the flame curtain and dust advance along the same road.
export const frontRadius=age=>age*12.5+Math.max(0,age-2.4)*7;

export function createBlastSwarm(world,fort,enemies){
  const root=new THREE.Group(),population=240,swarm=createSwarm(root,population);
  const bugs=[],white=new THREE.Color(0xffffff),coal=new THREE.Color(.16,.13,.14),hot=new THREE.Color(3.9,.78,.09);
  let seed=5107;const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  // One billboard batch carries the dust, incandescent gas, flames and drifting cinders.
  const limit=population*4+640,geometry=new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry());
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
    void main(){vec2 p=uv0*2.-1.,q=p*3.+vec2(v.z,-time*1.9);q+=.76*noise(q*1.85);
      float n=.48*noise(q)+.28*noise(2.1*q)+.15*noise(4.1*q)+.09*noise(9.4*q);
      float edge=1.-length(p)+.85*(n-.5);float a=smoothstep(0.,.67,edge)*(1.-smoothstep(.78,1.,max(abs(p.x),abs(p.y))));
      float heat=clamp(edge*.68+n*.7-.27*p.y,0.,1.);
      vec3 fire=mix(vec3(.52,.045,.004),vec3(1.,.43,.025),smoothstep(.18,.7,heat));
      fire=mix(fire,vec3(1.,.96,.65),smoothstep(.7,1.,heat));
      vec3 color=mix(vec3(.025,.013,.019),vec3(.32,.18,.091),n*n);
      float ember=pow(smoothstep(.15,.84,heat)*v.w,3.);
      color+=vec3(2.74,.31,.014)*ember;
      gl_FragColor=vec4(mix(color,fire,pow(v.w,3.7)),a*.89);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`});
  const clouds=new THREE.Mesh(geometry,ink);clouds.frustumCulled=false;clouds.renderOrder=4;root.add(clouds);
  const puffs=Array.from({length:540},()=>({a:rand()*Math.PI*2,k:rand(),seed:rand()*100}));
  let count=0;
  function particle(x,y,z,w,h,phase,heat){
    centers.setXYZ(count,x,y,z);styles.setXYZW(count,w,h,phase,heat);count++;
  }
  // Allocate the cast, including instance colors, before the very first draw.
  function populate(){
    for(let i=0;i<population;i++){
      const a=rand()*Math.PI*2,r=24+rand()*32;
      const courtyard=i%6===0,x=courtyard?(rand()-.5)*30:Math.sin(a)*r,z=courtyard?(rand()-.5)*30:Math.cos(a)*r;
      const bug=swarm.make(i%5?'small':'medium',i);
      bug.active=true;bug.tint=new THREE.Color();bug.x=x;bug.z=z;
      bug.elevation=0;
      bug.radius=Math.max(.1,Math.hypot(bug.x,bug.z));bug.heading=Math.atan2(bug.x,bug.z);bug.size=.84+rand()*.52;bug.seed=rand()*100;
      bugs.push(bug);
    }
  }
  populate();
  let placed=false;
  function update(age,preview=false){
    // In campaign play the live swarm is only known at impact. A loading
    // draw must not capture their positions or consume that one-time cue.
    if(!preview&&!placed){
      placed=true;
      for(let i=0;i<Math.min(enemies.length,bugs.length);i++){
        const b=bugs[i],{x,y,z}=enemies[i].root.position;
        b.elevation=Math.max(0,y-world.terrain.heightAt(x,z));b.x=x;b.z=z;
        b.radius=Math.max(.1,Math.hypot(x,z));b.heading=Math.atan2(x,z);
      }
    }
    const radius=frontRadius(age);count=0;ink.uniforms.time.value=age;
    for(const b of bugs){
      const contact=b.radius<34.56?b.radius/14.4:(b.radius+16.8)/21.4;
      const travel=Math.min(age,contact)*1.9,after=Math.max(0,age-contact);
      const kick=Math.min(1,after*3),r=b.radius-travel+kick*2.8;
      const x=Math.sin(b.heading)*r,z=Math.cos(b.heading)*r;
      const ground=world.terrain.heightAt(x,z)+b.elevation*Math.max(0,1-after);
      const hop=Math.max(0,Math.sin(Math.min(1,after*1.65)*Math.PI))*1.55;
      b.root.position.set(x,ground+hop,z);b.root.rotation.set(.32*kick,b.heading,Math.sign(Math.sin(b.seed))*kick*1.72,'YXZ');
      b.root.scale.setScalar(b.size*(1-.45*kick));b.tint.copy(after?hot:white);if(after)b.tint.lerp(coal,Math.min(1,after*1.45));
      const duration=.56+(b.seed%2.84);
      if(after>0&&after<duration){
        const fade=Math.min(1,(duration-after)*1.8)*b.size;
        for(let j=0;j<3;j++){const f=(after*1.8+j/3)%1;
          particle(x+f*Math.sin(b.seed+j)*.65,ground+.55+hop+f*1.5,z+f*Math.cos(b.seed+j)*.5,(2.1-f*.6)*fade,(2.1-f*.5)*fade,b.seed+j,f<.63?.91:.17);}
        particle(x+Math.sin(b.seed)*after,ground+after*2.7,z,.12,.29,b.seed,1);
      }
    }
    swarm.draw(bugs,age);
    for(const p of puffs){
      const density=Math.min(1,age*.76);
      const curl=Math.sin(age*1.5+p.seed);
      const r=radius*(.73+p.k*.29)+density*(curl+1.47*Math.sin(13*p.a));
      const x=r*Math.sin(p.a),z=r*Math.cos(p.a);
      const size=(4+age*1.27+3.8*Math.cos(p.seed*.2))*density;
      const lift=2.55*(1+curl)*(1-p.k);
      particle(x,world.terrain.heightAt(x,z)+lift,z,size*1.6,size*(.72+.32*p.k),p.seed,
        p.k>.86?.12:.25+.62*p.k+.11*curl);
    }
    // Wind carries incandescent fragments above the advancing dust curtain.
    for(let i=0;i<72;i++){
      const p=puffs[i],u=Math.min(1,age/(1.6+2.9*p.k)),r=u*(13+33*p.k);
      if(u<1)particle(Math.sin(p.a)*r,fort.floor+Math.sin(Math.PI*u)*(8+16*p.k),Math.cos(p.a)*r,.15,.65,p.seed,1);
    }
    geometry.instanceCount=count;centers.needsUpdate=true;styles.needsUpdate=true;
  }
  update(1.2,true);
  return {root,update};
}
