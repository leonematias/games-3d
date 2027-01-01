import * as T from 'three';

// A shallow three-toed print. Stamp the raised, broken lip separately
// from the dark toe pads and the wet highlight at the bottom of the cut.
function impression(){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=256;
  const ctx=canvas.getContext('2d');
  const foot=new Path2D();
  foot.moveTo(101,204);
  foot.bezierCurveTo(74,187,91,158,62,128);
  foot.quadraticCurveTo(39,112,28,67);
  foot.bezierCurveTo(72,87,67,103,98,120);
  foot.bezierCurveTo(119,125,92,65,127,16);
  foot.bezierCurveTo(154,73,132,83,147,116);
  foot.bezierCurveTo(161,135,173,76,224,62);
  foot.bezierCurveTo(217,117,170,135,167,173);
  foot.bezierCurveTo(166,215,130,229,101,204);
  ctx.lineJoin='round';
  for(const [width,color] of [[27,'#160d0766'],[18,'#442718b0'],[11,'#80542fa7'],[5,'#62422cd9']]){
    ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke(foot);
  }
  ctx.fillStyle='#100a06ef';ctx.fill(foot);
  ctx.save();ctx.clip(foot);
  ctx.translate(-3,-10);
  ctx.lineWidth=6;ctx.strokeStyle='#8f775d8a';ctx.stroke(foot);
  ctx.translate(6,20);ctx.lineWidth=13;ctx.strokeStyle='#030201dd';ctx.stroke(foot);
  for(const [x,y,r,h,a] of [[121,160,27,32,0],[123,94,9,22,0],[75,119,7,16,-.73],[174,110,8,18,.65]]){
    ctx.beginPath();ctx.ellipse(x,y,r,h,a,0,Math.PI*2);ctx.fillStyle='#241711dc';ctx.fill();
    ctx.strokeStyle='#968c7645';ctx.lineWidth=2;ctx.stroke();
  }
  ctx.restore();
  let seed=67;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  ctx.lineWidth=26;
  for(let i=0;i<8100;i++){
    const x=random()*256,y=random()*256;
    const edge=ctx.isPointInStroke(foot,x,y);
    if(!edge&&!ctx.isPointInPath(foot,x,y))continue;
    ctx.fillStyle=random()<.65?'#100c0880':'#ba8f5e50';
    ctx.fillRect(x,y,random()*(edge?6:2),random()*(edge?5:2));
  }
  const tex=new T.CanvasTexture(canvas);
  tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
  return tex;
}

let stamp;
export function tracks(scene,ground,uniforms,archiveSize=0){
  // Reuse the terrain's exact half-metre grid and triangle diagonal.
  // Each strike only changes its own 7 x 7 vertices, even on a slope.
  const cap=archiveSize||40,stride=49;
  const g=new T.BufferGeometry(),index=[];
  const attr=(key,n)=>{
    const a=new T.BufferAttribute(new Float32Array(cap*stride*n),n);
    g.setAttribute(key,a);return a;
  };
  const pos=attr('position',3),uv=attr('uv',2),birth=attr('birth',1);
  for(let i=0;i<cap;i++)for(let j=0;j<6;j++)for(let k=0;k<6;k++){
    const a=i*stride+j*7+k;
    index.push(a,a+7,a+1,a+7,a+8,a+1);
  }
  g.setIndex(index);
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2,
    uniforms:{...uniforms,stamp:{value:stamp??=impression()}},
    vertexShader:`
      attribute float birth;
      uniform float clock;
      varying float visibility;
      varying vec2 st;
      varying vec3 site;
      void main(){
        st=uv;site=position;
        float d=distance(cameraPosition,position);
        float age=clock-birth;
        float wet=1.-smoothstep(12.,18.,age);
        float density=${archiveSize?'birth < -200. ? .99 : (1.-wet)*(1.-smoothstep(52.,60.,age))*.82':'wet'};
        visibility=density*(1.-smoothstep(14.,24.,d));
        gl_Position=visibility>0.?projectionMatrix*viewMatrix*vec4(position,1.):vec4(2.,2.,2.,1.);
      }`,
    fragmentShader:`
      varying float visibility;
      varying vec2 st;
      varying vec3 site;
      uniform sampler2D stamp,shade;
      uniform vec2 slope;
      uniform float span;
      void main(){
        vec4 printColor=texture2D(stamp,st);
        if(printColor.a<.02)discard;
        float roof=texture2D(shade,(site.xz-site.y*slope)/span+.5).r*26.-1.;
        float sun=smoothstep(-.3,.18,site.y-roof);
        vec3 c=printColor.rgb*mix(vec3(.31,.37,.42),vec3(1.14,.96,.78),sun);
        gl_FragColor=vec4(c,printColor.a*visibility);
        #include <colorspace_fragment>
      }`
  });
  const mesh=new T.Mesh(g,mat);
  mesh.frustumCulled=false;scene.add(mesh);
  const centers=Array.from({length:cap},()=>({t:-100}));
  let cursor=0,last=-100;
  function reset(){
    cursor=0;last=-100;mesh.visible=false;g.setDrawRange(0,0);
    for(const c of centers)c.t=last;
    birth.array.fill(last);birth.needsUpdate=true;
  }
  reset();
  function mark(x,z,yaw,t,slot,crown){
    if(slot!==undefined)cursor=slot;
    const u=Math.cos(yaw),v=Math.sin(yaw),scale=(archiveSize&&t<0?1.65:1.41)+.067*Math.sin(cursor*13);
    const [width,length]=crown?.track||[1,1];
    let i=cursor*stride;
    for(let j=-3;j<=3;j++)for(let k=-3;k<=3;k++,i++){
      const px=(Math.round(x*2)+k)*.5,pz=(Math.round(z*2)+j)*.5;
      pos.setXYZ(i,px,ground(px,pz)+.002,pz);
      uv.setXY(i,.5+((px-x)*u+(pz-z)*v)/(scale*width),.5+((px-x)*v-(pz-z)*u)/(scale*length));
      birth.setX(i,t);
    }
    Object.assign(centers[cursor],{x,z,t});
    g.setDrawRange(0,Math.max(g.drawRange.count,(cursor+1)*216));
    cursor=(cursor+1)%cap;last=t;
    pos.needsUpdate=uv.needsUpdate=birth.needsUpdate=true;
  }
  // Read the trail without a marker. Only ease down when the prints
  // are close to the center of view and there is no target to track.
  function ahead(p,t){
    if(t-last>=18)return 0;
    const u=Math.sin(p.yaw),v=Math.cos(p.yaw);
    let weight=0;
    for(const c of centers){
      if(t-c.t>=18)continue;
      const x=c.x-p.x,z=c.z-p.z,forward=x*u-z*v;
      if(forward<0||forward>10)continue;
      const side=Math.abs(x*v+z*u);
      weight=Math.max(weight,(1-T.MathUtils.smoothstep(side,1.45,3.8))*
        (1-T.MathUtils.smoothstep(forward,7,10))*(1-T.MathUtils.smoothstep(t-c.t,12,18)));
    }
    return weight;
  }
  return {mark,reset,ahead,update(t,near=true){mesh.visible=archiveSize?near:t-last<18;}};
}
