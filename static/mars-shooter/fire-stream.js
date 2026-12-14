import * as T from 'three';

// World-space billows, cinders and drifting soot share one draw. Older
// particles retain their direction when the player sweeps across the deck.
export function fireStream(scene,heavy=false){
  const count=heavy?640:260;
  const geometry=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry());
  const centers=new T.InstancedBufferAttribute(new Float32Array(count*3),3);
  const params=new T.InstancedBufferAttribute(new Float32Array(count*4),4);
  geometry.setAttribute('center',centers.setUsage(T.DynamicDrawUsage));
  geometry.setAttribute('params',params.setUsage(T.DynamicDrawUsage));
  geometry.instanceCount=0;
  const material=new T.ShaderMaterial({transparent:true,depthWrite:false,
    vertexShader:`
      attribute vec3 center; attribute vec4 params;
      varying vec2 v; varying vec3 data;
      void main(){
        v=uv*2.-1.;data=params.yzw;
        vec4 eye=modelViewMatrix*vec4(center,1.);
        float a=params.z;
        vec2 q=position.xy*params.x;
        if(params.w>2.5&&params.w<3.5)q*=vec2(.72,1.42);
        else if(params.w>1.5&&params.w<2.5)q.x*=.22;
        eye.xy+=mat2(cos(a),sin(a),-sin(a),cos(a))*q;
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`
      varying vec2 v; varying vec3 data;
      float hash(vec2 p){
        vec3 q=fract(vec3(p.xyx)*vec3(.1031,.11369,.13787));
        q+=dot(q,q.yzx+19.19);return fract((q.x+q.y)*q.z);
      }
      float noise(vec2 p){
        vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);
        return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),
                   mix(hash(i+vec2(0,1)),hash(i+1.),u.x),u.y);
      }
      void main(){
        float t=data.x,r=length(v);
        if(r>1.)discard;
        vec2 p=v*2.4+vec2(data.y,3.1*t);
        float n=noise(p);
        float churn=.51*n+.29*noise(p*2.35+n)+.14*noise(p*5.5)+.06*noise(p*12.);
        float f=1.-r+(churn-.54)*1.12;
        float hot=clamp(f*.68+churn*.9-t*.85,0.,1.);
        float a=smoothstep(.01,.61,f)*(1.-smoothstep(.64,1.,t));
        vec3 c=mix(vec3(.43,.016,.002),vec3(3.,.24,.009),smoothstep(.04,.38,hot));
        c=mix(c,vec3(4.,1.28,.08),smoothstep(.35,.74,hot));
        c=mix(c,vec3(4.,3.5,1.44),smoothstep(.74,1.,hot));
        if(data.z>3.5){
          c=mix(vec3(.12,.037,.023),vec3(1.28,.56,.21),churn+.17*v.y);
          a*=.69*(1.-t);
        }else if(data.z>2.5){
          a*=.88;
        }else if(data.z>1.5){
          c=vec3(5.,1.8,.14);a=(1.-r)*(1.-t);
        }else if(data.z>.5){
          c=mix(vec3(.021,.014,.019),vec3(.34,.19,.115),churn);
          a*=.24*sin(t*3.14159);
        }else{
          c=mix(mix(vec3(.012,.17,2.),vec3(.15,2.,4.),hot),c,smoothstep(.01,.175,t));
          a*=.59;
          c*=vec3(1.,.79,.71);
        }
        gl_FragColor=vec4(c,a*(1.-smoothstep(.76,1.,r)));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`});
  const mesh=new T.Mesh(geometry,material);mesh.frustumCulled=false;mesh.renderOrder=5;scene.add(mesh);
  const pool=Array.from({length:count},()=>({p:new T.Vector3(),v:new T.Vector3(),life:0,age:0}));
  const right=new T.Vector3(),up=new T.Vector3(),vertical=new T.Vector3(0,1,0);
  const active=[];
  let cursor=0;
  function emit(start,dir,length,dt){
    right.crossVectors(dir,vertical).normalize();up.crossVectors(right,dir);
    const rate=heavy?104:95,speed=heavy?31:24;
    const number=Math.max(1,Math.round(rate*dt));
    const end=Math.min(heavy?20:13,length);
    for(let j=0;j<number;j++){
      const id=cursor++,b=pool[id%count];
      const kind=id%5===1?1:id%3===2?2:0;
      const scale=heavy?1.49:1,spread=scale*(kind===2?4:1.35);
      b.kind=kind;b.angle=Math.random()*6.28;b.age=dt*(j/number-1);
      b.life=Math.min(end/speed,(heavy?.64:.54)*(kind===1?1.44:1));
      b.p.copy(start);
      b.v.copy(dir).multiplyScalar(speed*(kind===1?.63:.91+Math.random()*.13))
        .addScaledVector(right,(Math.random()-.5)*spread*2)
        .addScaledVector(up,(Math.random()-.5)*spread*2);

      b.size=scale*(.76+Math.random()*.44);
    }
  }
  // Mars dust and burning shells use the same turbulent edge as the jet.
  function erupt(origin,scale){
    for(let j=0;j<22;j++){
      const b=pool[cursor++%count],a=j*2.4,r=scale*(.7+Math.random()*2.8);
      b.kind=4;b.age=0;b.angle=a;b.life=.75+Math.random()*.86;
      b.p.copy(origin);b.p.y+=.16;
      b.v.set(r*Math.cos(a),scale*(j%4===0?3.8:1.1)*Math.random(),r*Math.sin(a));
      b.size=scale*(.7+Math.random()*.59);
    }
  }
  function ignite(origin,scale,dt){
    const n=Math.ceil(dt*65);
    for(let j=0;j<n;j++){
      const b=pool[cursor++%count],a=cursor*2.4,r=scale*(.23+Math.random()*.46);
      b.kind=cursor%6===1?1:cursor%4===0?2:3;
      b.age=-dt*j/n;b.angle=(Math.random()-.5)*.76;
      b.life=b.kind===1?.93:b.kind===2?.58:.32+Math.random()*.2;
      b.p.set(origin.x+r*Math.cos(a),origin.y+scale*(Math.random()*.42-.2),origin.z+r*Math.sin(a));
      b.v.set(Math.cos(a)*.52,b.kind===2?5+3*Math.random():1.2*scale,Math.sin(a)*.64);
      b.size=scale*(.73+Math.random()*.47);
    }
  }
  function update(dt,solid){
    active.length=0;
    for(const b of pool){
      if(b.age>=b.life)continue;
      b.age+=dt;
      if(b.age>=b.life)continue;
      if(b.kind===4)b.v.multiplyScalar(Math.exp(-dt*1.55));
      else b.v.y+=dt*(b.kind===2?-6:b.kind===1?5:3.6);
      b.p.addScaledVector(b.v,dt);
      if(solid?.(b.p)){b.life=0;continue;}
      active.push(b);
    }
    // Paint smoke first, leaving hot filaments visible in the foreground.
    active.sort((a,b)=>Number(b.kind===1)-Number(a.kind===1)||b.age-a.age);
    for(let i=0;i<active.length;i++){
      const b=active[i],t=b.age/b.life;
      const size=b.kind===4?.85+t*4.8:b.kind===3?.73+.72*Math.sin(t*3.14):b.kind===2?.17:b.kind===1?1.1+t*3.8:.18+3.42*t;
      centers.setXYZ(i,b.p.x,b.p.y,b.p.z);
      params.setXYZW(i,b.size*size,t,b.angle+(b.kind===3?.25:1.67)*t,b.kind);
    }
    geometry.instanceCount=active.length;
    if(active.length)centers.needsUpdate=params.needsUpdate=true;
  }
  function clear(){
    for(const b of pool)b.life=0;
    active.length=geometry.instanceCount=0;
  }
  return {emit,erupt,ignite,update,clear,active};
}
