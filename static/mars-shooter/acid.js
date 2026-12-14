import * as T from 'three';

// A thick leading sheet pinches into three thin, independently moving
// filaments. All share one draw. Local +Z follows the simulated shot.
function jetGeometry(){
  const position=[],indices=[];
  for(let branch=0;branch<4;branch++){
    const sides=branch?8:24,rings=branch?28:48;
    for(let j=0;j<=rings;j++){
      const row=position.length/3;
      for(let i=0;i<sides;i++){
        position.push(i*2*Math.PI/sides,j/rings,branch);
        if(j===rings)continue;
        const a=row+i,b=row+(i+1)%sides;
        indices.push(a,a+sides,b,b,a+sides,b+sides);
      }
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(position,3));
  geometry.setIndex(indices);
  return geometry;
}

function jetMaterial(){
  return new T.ShaderMaterial({
    uniforms:{age:{value:0},phase:{value:0}},
    vertexShader:`
      uniform float age,phase;
      varying vec3 N,P;
      varying float flow;
      varying vec3 skin;
      vec3 jet(float a,float u,float branch){
        float t=phase+age*10.,s=u*3.141593;
        float wave=t-12.*u+branch;
        float r=.223*sqrt(max(0.,1.-exp(-52.*u)))*pow(1.-u,1.53);
        r*=1.+.22*sin(3.*a+wave)+.14*cos(5.*a-t+u*9.)+.18*sin(29.*u-t);
        vec2 bend=vec2(sin(wave*.7),cos(wave*.84))*(.028+.09*u);
        float z=.23-2.52*u;
        if(branch>.5){
          float dir=branch*2.094+.22*sin(wave);
          bend+=vec2(cos(dir),sin(dir))*(.095+.51*sin(s*.73));
          r=(.026+.024*cos(23.*u-t*1.3+branch))*pow(max(0.,sin(s)),.45);
          z=.02-u*(1.47+branch*.48+.31*sin(t*.71+branch));
        }
        float stretch=smoothstep(0.,.19,age);
        return vec3(bend+vec2(cos(a),sin(a))*r,z*mix(.22,1.,stretch));
      }
      void main(){
        float a=position.x,u=position.y,b=position.z;
        vec3 p=jet(a,u,b);
        vec3 du=jet(a,min(1.,u+.004),b)-jet(a,max(0.,u-.004),b);
        vec3 da=jet(a+.015,clamp(u,.003,.997),b)-jet(a-.015,clamp(u,.003,.997),b);
        N=normalMatrix*normalize(cross(du,da));
        P=(modelViewMatrix*vec4(p,1.)).xyz;
        flow=u;
        skin=vec3(p.xy,u*1.7-age*.83);
        gl_Position=projectionMatrix*vec4(P,1.);
      }`,
    fragmentShader:`
      varying vec3 N,P;
      varying float flow;
      varying vec3 skin;
      void main(){
        vec3 n=normalize(N),eye=normalize(-P);
        float edge=1.-max(0.,dot(n,eye));
        vec3 reflected=reflect(-eye,n);
        float sky=smoothstep(-.15,.85,reflected.y);
        float gloss=pow(max(0.,dot(reflected,normalize(vec3(-.5,.67,.54)))),24.);
        float film=smoothstep(.58,.73,reflected.y)*(1.-smoothstep(.73,.82,reflected.y));
        vec3 c=mix(vec3(.018,.11,.003),vec3(.44,1.05,.012),.20+.34*n.y+.24*sky);
        c+=vec3(.53,1.1,.02)*(edge*edge+.24*flow);
        // Dark translucent folds and suspended gas pockets move through
        // the fluid beneath the reflection, even when seen head-on.
        vec2 q=skin.xy*18.+skin.z*vec2(2.9,4.8);
        float vein=sin(q.y*2.4+sin(q.x*1.8)+sin(q.y+skin.z*12.));
        vec2 cell=floor(q),offset=fract(q)-.5;
        float seed=fract(sin(dot(cell,vec2(49.1,27.3)))*43758.5);
        vec2 bubble=offset+.31*vec2(seed-.5,fract(seed*37.)-.5);
        float d=length(bubble);
        float cavity=(1.-smoothstep(.08,.25,d))*smoothstep(.4,.8,seed);
        c*=.76+.22*vein-.47*cavity;
        c+=vec3(.81,1.,.36)*cavity*smoothstep(.04,.12,bubble.y-bubble.x);
        c+=vec3(.94,1.,.75)*(gloss*2.8+film*.72);
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
}

// A wet fringe on the glass leaves the reticle clear. Painted once at
// load time, then moved and faded by the same clock as the damage tint.
function visor(){
  const layer=document.createElement('canvas');
  layer.width=1440;layer.height=900;
  const c=layer.getContext('2d');
  for(let i=0;i<34;i++){
    const a=i*2.4,x=Math.cos(a),y=Math.sin(a);
    for(let j=0;j<11;j++){
      const r=.24+Math.random()*.88,k=j===0?1:Math.random()*.34;
      c.save();
      c.translate(720+x*r*762+(Math.random()-.5)*132,450+y*r*501+(Math.random()-.5)*113);
      c.rotate(a);
      const size=(6+Math.random()*20)*k;
      c.scale(size*(1+Math.random()*1.7),size);
      if(j===0){
        c.fillStyle='#93cd3466';c.beginPath();c.moveTo(.34,-.48);
        c.quadraticCurveTo(-.63,-.32,-2.55,.15);
        c.quadraticCurveTo(-.56,.04,.24,.53);c.fill();
      }
      const bead=c.createRadialGradient(.12,0,0,0,0,1);
      for(const [at,color] of [[0,'#82991244'],[.63,'#bbee34a6'],[.84,'#5b8f0ae0'],[.95,'#243a07'],[1,'#425c0011']])bead.addColorStop(at,color);
      c.fillStyle=bead;c.fillRect(-1,-1,2,2);
      c.strokeStyle='#edffa7';c.lineWidth=.087;c.beginPath();
      c.arc(0,0,.79,-2.2-a,-1.51-a);c.stroke();c.restore();
    }
  }
  layer.style.cssText='position:absolute;inset:0;width:100%;height:100%;transform:translateY(var(--drip,0))';
  document.getElementById('slime').append(layer);
}

export function acidSpit(scene,world,camera){
  visor();
  const geometry=jetGeometry(),material=jetMaterial(),warmup=new T.Mesh(geometry,material);
  const cap=512,drops=new T.InstancedMesh(new T.SphereGeometry(1,10,7),
    new T.MeshStandardMaterial({color:0x99dc08,roughness:.12,emissive:0x396405}),cap);
  const mist=new T.InstancedMesh(new T.PlaneGeometry(),new T.MeshBasicMaterial({
    color:0x98ee5d,map:world.glow,transparent:true,depthWrite:false,opacity:.19
  }),cap);
  for(const mesh of [drops,mist]){
    mesh.frustumCulled=false;mesh.count=0;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(mesh);
  }
  const axis=new T.Vector3(0,0,1),pose=new T.Object3D(),direction=new T.Vector3();
  const spray=Array.from({length:cap},()=>({p:new T.Vector3(),v:new T.Vector3(),remaining:0}));
  const shots=[],spares=[];
  let cursor=0;
  function sprayAt(p,v,count,burst=false){
    for(let i=0;i<count;i++){
      const d=spray[cursor++%cap],a=i*2.4+cursor,r=(.55+Math.random())*(burst?4.6:2.4);
      d.p.copy(p);
      d.v.set(Math.cos(a)*r,(Math.random()-.32)*r*2,Math.sin(a)*r);
      if(burst)d.v.y+=1.4;
      else d.v.addScaledVector(v,.32+Math.random()*.47);
      d.fog=cursor%5===0;
      if(d.fog)d.v.multiplyScalar(.46);
      d.remaining=d.life=(.23+Math.random()*.32)*(burst?1.5:1);
      d.size=.009+Math.random()*(burst?.046:.035);
    }
  }
  function launch(e,target,speed,station=null,arc=0){
    const mesh=spares.pop()||new T.Mesh(geometry,material);
    const position=e.aimPoint(),velocity=target.clone().sub(position).normalize().multiplyScalar(speed);
    const mouth=e.mouthPoint(),offset=mouth.clone().sub(position);
    const duration=target.distanceTo(position)/speed;
    if(arc)velocity.y+=arc*duration*.5;
    const shot={mesh,position,velocity,offset,station,arc,duration,ttl:Math.max(4,duration+.5),age:0,carry:0};
    mesh.frustumCulled=false;mesh.name='Spitter acid';
    mesh.quaternion.setFromUnitVectors(axis,direction.copy(velocity).normalize());
    mesh.position.copy(mouth);
    const phase=Math.random()*6.28;
    mesh.onBeforeRender=()=>{
      material.uniforms.age.value=shot.age;material.uniforms.phase.value=phase;
      material.uniformsNeedUpdate=true;
    };
    shots.push(shot);scene.add(mesh);sprayAt(mouth,velocity,26);
  }
  function update(dt,onContact){
    for(let i=shots.length-1;i>=0;i--){
      const b=shots[i],{position,velocity,mesh}=b;
      b.age+=dt;b.ttl-=dt;position.addScaledVector(velocity,dt);
      if(b.arc){
        position.y-=.5*b.arc*dt*dt;velocity.y-=b.arc*dt;
        mesh.quaternion.setFromUnitVectors(axis,direction.copy(velocity).normalize());
      }
      // Start at the animated mouth, then converge on the original hit path.
      mesh.position.copy(position).addScaledVector(b.offset,1-T.MathUtils.smoothstep(b.age,0,.16));
      const hit=onContact(b,world.isSolid(position));
      if(hit||b.ttl<=0){
        if(hit)sprayAt(position,velocity,86,true);
        scene.remove(mesh);spares.push(mesh);shots.splice(i,1);
      }else{
        b.carry+=dt*105;
        const n=Math.floor(b.carry);b.carry-=n;
        sprayAt(mesh.position,velocity,n);
      }
    }
    drops.count=mist.count=0;
    for(const d of spray){
      if(d.remaining<=0)continue;
      d.remaining-=dt;
      if(d.remaining<=0)continue;
      d.v.y+=dt*(d.fog?2.4:-10);
      d.p.addScaledVector(d.v,dt);
      if(d.p.y<world.colony.surface(d.p.x,d.p.z)){d.remaining=0;continue;}
      // The last few centimetres transition to the visor splash. Prevent
      // individual droplets from filling the camera as they pass the eye.
      const proximity=T.MathUtils.smoothstep(d.p.distanceToSquared(camera.position),.09,1.62);
      if(!proximity)continue;
      const t=d.remaining/d.life;
      pose.position.copy(d.p);
      if(d.fog){
        pose.quaternion.copy(camera.quaternion);
        pose.scale.setScalar(proximity*d.size*47*(.32+Math.sin(t*3.14))*t);
        pose.updateMatrix();mist.setMatrixAt(mist.count++,pose.matrix);
      }else{
        const r=proximity*d.size*Math.min(1,3*t);
        pose.quaternion.setFromUnitVectors(axis,direction.copy(d.v).normalize());
        pose.scale.set(r,r,r*(1+.29*d.v.length()*t));
        pose.updateMatrix();drops.setMatrixAt(drops.count++,pose.matrix);
      }
    }
    if(drops.count)drops.instanceMatrix.needsUpdate=true;
    if(mist.count)mist.instanceMatrix.needsUpdate=true;
  }
  function clear(){
    for(const {mesh} of shots){scene.remove(mesh);spares.push(mesh);}
    for(const d of spray)d.remaining=0;
    shots.length=drops.count=mist.count=0;
  }
  return {launch,update,clear,warmup};
}
