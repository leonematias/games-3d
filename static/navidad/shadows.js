import * as T from 'three';
import {sun} from './light-field.js';
import {sunlight} from './lighting.js';

// Only the player and dog move through the sun. Project their joints into
// one soft silhouette each without rendering either rig a second time.
function silhouette(scene,uniforms,count,size){
  const joints=Array.from({length:count},()=>new T.Vector4()),width=new Float32Array(count);
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{...uniforms,joints:{value:joints},radius:{value:width}},
    vertexShader:`
      varying vec3 site;
      void main(){
        site=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(site,1.);
      }`,
    fragmentShader:`
      ${sunlight}
      varying vec3 site;
      uniform vec4 joints[${count}];
      uniform float radius[${count}], dusk;
      void main(){
        float edge=2.;
        for(int i=0;i<${count};i++){
          vec2 rel=site.xz-joints[i].xy,axis=joints[i].zw-joints[i].xy;
          float t=clamp(dot(rel,axis)/max(dot(axis,axis),.00001),0.,1.);
          edge=min(edge,length(rel-axis*t)-radius[i]);
        }
        if(edge>.055)discard;
        float shade=(1.-smoothstep(-.025,.055,edge))*sunlight(site);
        gl_FragColor=vec4(.064,.089,.136,.41*(1.-dusk)*shade);
      }`
  });
  const plane=new T.Mesh(new T.PlaneGeometry(size,size),material);
  plane.rotation.x=-Math.PI/2;scene.add(plane);
  let index;
  function place(p,offset,visible){
    plane.visible=visible&&uniforms.dusk.value<.94;
    plane.position.set(p.x-sun.slope[0]*offset,p.y+.014,p.z-sun.slope[1]*offset);
    index=0;
    return plane.visible;
  }
  function link(a,b,r){
    const h=a.y-plane.position.y,k=b.y-plane.position.y;
    joints[index].set(a.x-sun.slope[0]*h,a.z-sun.slope[1]*h,b.x-sun.slope[0]*k,b.z-sun.slope[1]*k);
    width[index++]=r;
  }
  return {place,link};
}
export function shadows(scene,uniforms,kid,dog){
  const player=silhouette(scene,uniforms,11,1.96),pet=silhouette(scene,uniforms,2,1.14);
  const a=new T.Vector3(),b=new T.Vector3();
  return ()=>{
    const p=kid.root.position;
    if(player.place(p,.65,kid.root.visible&&p.z< -4.25&&p.y>.98)){
      const bones=kid.bones;
      const limb=(from,to,r)=>player.link(bones[from].getWorldPosition(a),bones[to].getWorldPosition(b),r);
      limb('Hips','Spine2',.147);
      limb('Spine2','Head',.088);
      bones.Head.getWorldPosition(a);a.y+=.083;player.link(a,a,.117);
      for(const s of ['Left','Right']){
        limb(s+'UpLeg',s+'Leg',.073);limb(s+'Leg',s+'Foot',.052);
        limb(s+'Arm',s+'ForeArm',.051);limb(s+'ForeArm',s+'Hand',.043);
      }
    }
    if(pet.place(dog.position,.21,true)){
      pet.link(dog.localToWorld(a.set(0,.21,-.143)),dog.localToWorld(b.set(0,.232,.149)),.131);
      dog.localToWorld(a.set(0,.34,.248));pet.link(a,a,.122);
    }
  };
}
