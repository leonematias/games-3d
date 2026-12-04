import * as T from 'three';
import {GLTFLoader} from '../castle-siege/vendor/GLTFLoader.js';
import {waterShade} from './harbor-boats.js';

// The launch uses the east side of the harbor pier and the south face of the
// downtown pontoon. Its two crossing legs pass east of the larger car ferry.
const course=[[0,-230.36],[16,-230.36],[22,-230.35],[28,-229.6],[34,-225.2],[46,-210],[50,-195],[43,-183],
  [33,-175],[30,-166],[27.8,-161.5],[24,-160.8],[22.3,-162.6],[21.1,-166.3],[19.2,-171.0],[18.45,-174.1],[18.45,-176.2],[18.75,-177.8],[19.67,-180.2],[21.35,-182.95],[24.8,-185.3],[29,-185.5],
  [36,-186.2],[44,-190],[50,-200],[45,-214],[29,-222],[9,-224.2],[-17,-221.3],[-28,-222.5],[-31,-226.6],[-28,-229.7],[-22,-230.32],[-16,-230.36],[-8.8,-230.36]];
export function launchSchedule(){
  const path=new T.CatmullRomCurve3(course.map(([x,z])=>new T.Vector3(x,0,z)),true,'centripetal');
  path.arcLengthDivisions=1400;const length=path.getLength(),count=480,ds=length/count;
  const speeds=[],dirs=[],phases=[];
  let harbor=0,closest=Infinity;
  for(let j=0;j<count;j++){
    const u=j/count;dirs.push(path.getTangentAt(u));const p=path.getPointAt(u);
    const d=(p.x-18.45)**2+(p.z+175.3)**2;if(d<closest){closest=d;harbor=j;}
  }
  for(let j=0;j<count;j++){
    const turn=dirs[(j+1)%count].angleTo(dirs[(j-1+count)%count])/(2*ds);
    speeds[j]=Math.min(5.4,Math.sqrt(1.2/Math.max(turn,.001)));
  }
  speeds[0]=speeds[harbor]=0;
  for(let i=0;i<2*count;i++){
    const j=i%count,k=(j+1)%count;
    speeds[k]=Math.min(speeds[k],Math.sqrt(speeds[j]**2+2*.78*ds));
  }
  for(let i=2*count;i>0;i--){
    const j=i%count,k=(j-1+count)%count;
    speeds[k]=Math.min(speeds[k],Math.sqrt(speeds[j]**2+2*.9*ds));
  }
  let period=0;
  for(let j=0;j<count;j++){
    if(j===0||j===harbor){
      const duration=j===0?11:8.5;phases.push({start:period,duration,j,v:0,a:0});period+=duration;
    }
    const v=speeds[j],next=speeds[(j+1)%count],duration=2*ds/(v+next);
    phases.push({start:period,duration,j,v,a:(next-v)/duration});period+=duration;
  }
  const point=new T.Vector3(),direction=new T.Vector3();
  return {period,pose(time){
    const t=((time%period)+period)%period;let low=0,high=phases.length-1;
    while(low<high){const mid=(low+high+1)>>1;if(phases[mid].start<=t)low=mid;else high=mid-1;}
    const phase=phases[low],dt=t-phase.start,u=(phase.j*ds+dt*(phase.v+.5*phase.a*dt))/length;
    path.getPointAt(Math.min(u,1),point);path.getTangentAt(Math.min(u,1),direction);
    return {x:point.x,z:point.z,yaw:-Math.atan2(direction.z,direction.x),speed:phase.v+phase.a*dt};
  }};
}
export function propellerWash(scene,route,stern=4.64,halfBeam=1.04){
  const rows=25,positions=new Float32Array(rows*6),state=new Float32Array(rows*2),coords=[],indices=[];
  for(let i=0;i<rows;i++){
    coords.push(-1,i/(rows-1),1,i/(rows-1));
    if(i+1<rows){const k=i*2;indices.push(k,k+1,k+2,k+2,k+1,k+3);}
  }
  const g=new T.BufferGeometry(),pos=new T.BufferAttribute(positions,3).setUsage(T.DynamicDrawUsage);
  const power=new T.BufferAttribute(state,1).setUsage(T.DynamicDrawUsage);
  g.setAttribute('position',pos);g.setAttribute('uv',new T.Float32BufferAttribute(coords,2));
  g.setAttribute('power',power);g.setIndex(indices);
  const m=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{clock:{value:0}},
    vertexShader:`attribute float power;varying float strength;varying vec2 trail,water;
      void main(){strength=power;trail=uv;water=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform float clock;varying float strength;varying vec2 trail,water;
      float h(vec2 p){return fract(sin(dot(p,vec2(21.35,78.21)))*45341.27);}
      float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+1.),f.x),f.y);}
      void main(){
        float age=trail.y,grain=.64*noise(water*1.8+clock*.15)+.36*noise(water*4.4-clock*.19);
        float rail=abs(abs(trail.x)-(.68+age*.13)+(grain-.5)*.20);
        float ridge=1.-smoothstep(.015,.23,rail);
        float prop=exp(-trail.x*trail.x*(2.6+age*2.))*(.45+.55*grain);
        float breakup=smoothstep(.1,.72,grain+.17*(1.-age));
        float propJets=exp(-rail*rail*96.)*(1.-smoothstep(.06,.51,age));
        float alpha=(ridge*.76+prop*.62+propJets*.43)*breakup*strength*pow(1.-age,1.32);
        gl_FragColor=vec4(mix(vec3(.62,.73,.70),vec3(.98,1.0,.94),grain),alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`});
  const mesh=new T.Mesh(g,m);mesh.name='Launch propeller wash';mesh.frustumCulled=false;mesh.visible=false;mesh.renderOrder=1;scene.add(mesh);
  return (t,visible)=>{
    mesh.visible=visible;if(!visible)return;
    let powerPeak=0;
    for(let i=0;i<rows;i++){
      const a=i/(rows-1),from=route.pose(t-a*5.6),fx=Math.cos(from.yaw),fz=-Math.sin(from.yaw);
      const width=halfBeam+3.55*a*(halfBeam/1.04),sx=from.x-stern*fx,sz=from.z-stern*fz;
      const throttle=T.MathUtils.smoothstep(from.speed,.13,3.8);powerPeak=Math.max(powerPeak,throttle*(1-a));
      for(let side=0;side<2;side++){
        const k=2*i+side,w=(side?1:-1)*width;
        pos.setXYZ(k,sx-fz*w,-1.775,sz+fx*w);power.setX(k,throttle);
      }
    }
    mesh.visible=powerPeak>.003;pos.needsUpdate=true;power.needsUpdate=true;m.uniforms.clock.value=t;
  };
}
export function harborLaunch(scene,residents){
  const route=launchSchedule(),frame=new T.Group(),wash=propellerWash(scene,route),cabin=new T.Group();scene.add(frame);
  frame.name='South Landing launch';frame.visible=false;
  let hull;
  const ready=new GLTFLoader().loadAsync('/games-3d/static/golden-fare/assets/harbor-launch.glb').then(asset=>{
    hull=asset.scene;hull.traverse(o=>{
      if(!o.isMesh)return;
      o.castShadow=true;o.receiveShadow=true;
      if(o.material.map){o.material.color.set('#648590');o.material.metalness=.28;o.material.roughness=.24;o.material.transparent=true;o.material.opacity=.40;o.material.depthWrite=false;}
    });
    for(const [i,x,y,z] of [[0,1.64,1.76,.41],[1,-1.18,1.60,-.43]]){
      const rider=residents[i].clone();rider.visible=true;rider.rotation.y=Math.PI/2;rider.position.set(x,y,z);cabin.add(rider);
    }
    const console=new T.Mesh(new T.BoxGeometry(.43,.34,.77),new T.MeshLambertMaterial({color:'#3c5356'}));
    console.position.set(2.22,2.06,.38);cabin.add(console);hull.add(cabin);
    hull.position.y=-.74;frame.add(hull);waterShade(frame,10.2,3);
  });
  function update(time,cab){
    if(!hull)return;
    frame.visible=cab.z< -86&&cab.z> -393;if(!frame.visible){wash(time,false);return;}
    const p=route.pose(time);frame.position.set(p.x,-1.786,p.z);frame.rotation.y=p.yaw;
    hull.position.y=-.74+.028*Math.sin(time*1.28);hull.rotation.x=.014*Math.sin(time*.91);
    cabin.visible=Math.hypot(cab.x-p.x,cab.z-p.z)<150;wash(time,true);
  }
  return {ready,update};
}
