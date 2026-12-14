import * as T from 'three';

// Anchor contact patches to the receiving surface, not the bobbing abdomen.
// Footfall dust is a separate camera-facing batch so the feet stay visible.
export function createTracks(scene,world,night){
  const capacity=640;
  function batch(shadow){
    const geometry=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(2,2));
    const center=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4);
    const style=new T.InstancedBufferAttribute(new Float32Array(capacity*3),3);
    geometry.setAttribute('center',center);geometry.setAttribute('style',style);
    geometry.instanceCount=0;
    const m=new T.ShaderMaterial({uniforms:{night},transparent:true,depthWrite:false,
      vertexShader:`
        attribute vec4 center;attribute vec3 style;
        varying vec2 v;varying float weight;
        void main(){
          v=position.xy;weight=style.z;
          ${shadow?`
          vec2 offs=v*center.w;
          vec3 p=center.xyz+vec3(offs.x,dot(offs,style.xy),offs.y);
          gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);`:`
          vec4 pos=viewMatrix*vec4(center.xyz,1.);
          pos.xy+=v*center.w*vec2(1.4,.44);
          gl_Position=projectionMatrix*pos;
          v.y+=style.x*.28;v.x+=style.y;`}
        }`,
      fragmentShader:`
        uniform float night;
        varying vec2 v;varying float weight;
        void main(){
          ${shadow?`
          gl_FragColor=vec4(.006,.003,.009,weight*pow(max(0.,1.-dot(v,v)),2.));`:`
          float shape=length(v)+.105*sin(v.x*12.+v.y*8.)+.055*sin(v.y*15.-v.x*5.);
          vec3 col=mix(vec3(.67,.24,.12),vec3(.16,.093,.083),night);
          gl_FragColor=vec4(col,weight*(1.-smoothstep(.08,.81,shape)));`}
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`});
    const mesh=new T.Mesh(geometry,m);
    mesh.frustumCulled=false;mesh.renderOrder=shadow?-2:-1;scene.add(mesh);
    return {
      add(x,y,z,size,a,b,opacity){
        const i=geometry.instanceCount;
        if(i>=capacity)return;
        center.setXYZW(i,x,y,z,size);style.setXYZ(i,a,b,opacity);geometry.instanceCount++;
      },
      reset(){geometry.instanceCount=0;center.needsUpdate=style.needsUpdate=true;}
    };
  }
  const contact=batch(true),dust=batch(false);
  const {surface}=world.colony,{heightAt}=world.terrain;
  const forward=new T.Vector3();
  function print(e,t,i,far){
    const {x,y,z}=e.root.position,r=Math.max(Math.abs(x),Math.abs(z)),outside=r>23.6;
    const h=outside?heightAt(x,z):surface(x,z);
    if(Math.abs(h-y)>2||e.stage==='climb')return;
    if(far&&e.root.scale.x<.15)return;
    const size=e.type==='boss'?4.3:e.type==='reaver'?2.4:e.span*.413;
    const dx=outside?heightAt(x+.5,z)-heightAt(x-.5,z):0;
    const dz=outside?heightAt(x,z+.5)-heightAt(x,z-.5):0;
    contact.add(x,h+.086,z,size,dx,dz,far?.55:.85);
    if(!outside||far&&i%3)return;
    forward.set(0,0,1).applyQuaternion(e.root.quaternion);
    for(let j=0;j<(far?1:3);j++){
      const age=(i*.39+j/3+t*1.31)%1,k=age*2.4+.32;
      const shift=Math.sin(13*i+j*3.14)*size*.57;
      dust.add(x+forward.x*k+forward.z*shift+age*.74,h+.17+.44*age,z+forward.z*k-forward.x*shift,
        (.63+age*1.25)*Math.sqrt(size),Math.sin(i+t),age*.21-.1,(far?.26:.45)*Math.sin(age*Math.PI));
    }
  }
  function reset(){contact.reset();dust.reset();}
  function group(bugs,t,count=bugs.length,far=false){
    for(let i=0;i<count;i++)if(bugs[i].hp!==0&&bugs[i].root.visible)print(bugs[i],t,i,far);
  }
  return {group,reset};
}
