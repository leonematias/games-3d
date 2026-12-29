import * as T from 'three';

// Local +Z points toward the beak. The wing folds at the wrist during
// recovery, with the outer primaries trailing the inner feathers.
function plumage(){
  const p=[],color=[],flex=[];
  const vertex=(x,y,z,tint,moving=0)=>{
    p.push(x,y,z);color.push(tint,.72*tint,.45*tint);flex.push(moving);
  };
  function oval(x,y,z,w,h,d,tint){
    const g=new T.SphereGeometry(1,8,5).scale(w,h,d).translate(x,y,z).toNonIndexed();
    const a=g.attributes.position;
    for(let i=0;i<a.count;i++)vertex(a.getX(i),a.getY(i),a.getZ(i),tint*(a.getY(i)<y?1.7:1));
  }
  oval(0,0,0,.058,.062,.17,.042);oval(0,.036,.143,.046,.05,.058,.061);
  const tri=(a,b,c,t,m)=>{for(const v of [a,b,c])vertex(...v,t,m);};
  for(const side of [-1,1]){
    tri([side*.031,.021,.16],[0,.046,.16],[0,.018,.28],.29);
    tri([side*.054,0,-.06],[side*.089,.014,-.34],[0,.01,-.29],.024);
    tri([side*.054,0,-.06],[0,.01,-.29],[0,0,0],.024);
    const root=[0,0,.085],elbow=[side*.21,.035,.14],wrist=[side*.32,.014,.089];
    tri(root,elbow,[0,0,-.116],.047,1);
    tri(elbow,wrist,[0,0,-.116],.05,1);
    for(let j=0;j<10;j++){
      const a=j/9;
      const x=side*(.04+.44*a),y=-.04*a*a,z=-.145+.177*a**4;
      tri([side*.025,0,-.106],wrist,[x,y,z],.036,1);
      tri([side*(.05+.25*a),.02,.1],[x,y,z],[x+side*.072,y-.01,z+.014],.064-.003*j,1);
    }
  }
  const g=new T.BufferGeometry();
  for(const [k,a,n] of [['position',p,3],['color',color,3],['wing',flex,1]])g.setAttribute(k,new T.Float32BufferAttribute(a,n));
  return g;
}

export function flight(scene,clock){
  const size=16;
  const mat=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true});
  mat.onBeforeCompile=shader=>{
    shader.uniforms.clock=clock;
    shader.vertexShader='attribute float wing;uniform float clock;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>',`
      vec3 transformed=position;
      if(wing>.5){
        float id=float(gl_InstanceID);
        float phase=clock*(28.+3.*sin(id))+id*4.;
        float r=abs(position.x);
        float beat=sin(phase-r*1.64+position.z*1.9);
        float a=.13+beat*.96;
        transformed.x*=cos(a);
        transformed.y+=r*sin(a);
        transformed.z-=smoothstep(.18,.52,r)*max(0.,cos(phase))*.105;
      }`);
  };
  const flock=new T.InstancedMesh(plumage(),mat,size);
  flock.frustumCulled=false;flock.instanceMatrix.setUsage(T.DynamicDrawUsage);
  scene.add(flock);
  const spots=Array.from({length:size},()=>({start:-100}));
  const actor=new T.Object3D();
  let cursor=0;
  function flush(x,y,z,r,p,t){
    // Dive through the gap above the trail before climbing out of sight.
    const angle=Math.atan2(r.x-x+.24*(p.x-r.x),r.z-z+.24*(p.z-r.z));
    for(let j=0;j<7;j++){
      const side=j%2?1:-1;
      const a=angle+side*(.06+.44*Math.abs(Math.cos(j*1.89)));
      const b=spots[cursor++%size];
      const speed=7.1+.54*j;
      Object.assign(b,{x:x+Math.sin(j*11),y:Math.min(y,6.5)+.68*Math.cos(j),z:z+Math.sin(j*2),
        start:t+.054*j+.047*Math.sin(j*4),vx:speed*Math.sin(a),vz:speed*Math.cos(a),
        lift:-.34+.87*Math.cos(j*4),side,scale:1.06+.24*Math.sin(j*3.5)});
    }
  }
  function update(t){
    flock.count=0;
    for(const b of spots){
      const a=t-b.start;
      if(a<0||a>2.94)continue;
      const bend=a*a*b.side*.129;
      actor.position.set(b.x+b.vx*a-b.vz*bend,b.y+a*(b.lift+1.32*a)+.09*Math.sin(a*15),
        b.z+b.vz*a+b.vx*bend);
      actor.rotation.set(-.07-.17*a,Math.atan2(b.vx,b.vz)-Math.atan(2*b.side*a*.129),
        b.side*(.2+.28*Math.sin(a*5)),'YXZ');
      actor.scale.setScalar(b.scale*Math.min(1,a*12,(2.94-a)*3));
      actor.updateMatrix();flock.setMatrixAt(flock.count++,actor.matrix);
    }
    flock.visible=flock.count>0;
    if(flock.visible)flock.instanceMatrix.needsUpdate=true;
  }
  return {flush,update,reset(){cursor=0;for(const b of spots)b.start=-100;}};
}
