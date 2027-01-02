import * as T from 'three';
import {road,entrance,exit,direction,northing,lanes,endLevel} from './interchange.js';
import {levels} from './lanes.js';

// One strip per direction and route. Interpolate metres along the road so
// chevrons keep their spacing at steep grades. Never paint through a building.
function ribbon(scene,port,route){
  const pos=[],uv=[],indices=[],v=new T.Vector3();
  const start=entrance(port,'local'),finish=exit(port,'local');
  for(let d=start-85,i=0;d<=finish+55;d+=2.5,i+=2){
    road(port,route,d,v);
    for(const side of [-1,1]){
      pos.push(v.x+side*3,v.y-1.45,v.z);uv.push(side,d);
    }
    if(i)indices.push(i-2,i-1,i,i-1,i,i+1);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(indices);
  const uniforms={clock:{value:0},strength:{value:1},tint:{value:new T.Color()}};
  const mat=new T.ShaderMaterial({
    uniforms,side:T.DoubleSide,forceSinglePass:true,transparent:true,depthWrite:false,
    vertexShader:`
      varying vec2 lane;varying float range;
      void main(){
        lane=uv;
        range=length(cameraPosition-position);
        gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 lane; varying float range;
      uniform vec3 tint; uniform float clock,strength;
      void main(){
        float x=abs(lane.x);
        float edge=smoothstep(.91,.96,x);
        float trace=exp(-abs(x-.88)*35.);
        float phase=fract((lane.y+2.4*x-clock*9.)/15.);
        float arrow=(1.-smoothstep(.034,.065,abs(phase-.5)))*(1.-smoothstep(.49,.55,x));
        float alpha=(.045+edge*.85+arrow*.68+trace*.35)*strength*(1.-smoothstep(105.,250.,range));
        gl_FragColor=vec4(mix(tint,vec3(1.),trace*.7),alpha*smoothstep(4.,10.,range));
      }`
  });
  scene.add(new T.Mesh(g,mat));
  return (j,time)=>{
    uniforms.clock.value=time;
    const chosen=j&&j.port===port&&j.route===route&&!j.bypass;
    uniforms.strength.value=chosen ? 1 : j?.port===port ? .46 : .24;
    if(chosen&&j.wait)uniforms.tint.value.setRGB(1,.48,.09);
    else if(chosen)uniforms.tint.value.setRGB(.35,1,.63);
    else if(route==='local')uniforms.tint.value.setRGB(.06,.8,1);
    else uniforms.tint.value.setRGB(1,.66,.18);
  };
}
export function rampLights(scene){
  const strips=[];
  for(const port of [0,1])for(const route of ['local','express'])strips.push(ribbon(scene,port,route));
  const frame=new T.Group(),gap=new T.Group();scene.add(frame,gap);
  const lamp=new T.MeshBasicMaterial({color:0x60ffae});
  const box=new T.BoxGeometry();
  function bar(parent,x,y,z,w,h,l){
    const o=new T.Mesh(box,lamp);
    o.scale.set(w,h,l);o.position.set(x,y,z);parent.add(o);
  }
  for(const side of [-1,1]){
    bar(frame,side*3,1.2,0,.21,5,.33);
    bar(frame,side*2.1,3.65,0,2,.23,.33);
    bar(gap,side*2.6,-1,0,.23,.18,10);
    for(const z of [-5,5])bar(gap,side*1.94,-1,z,1.5,.18,.26);
  }
  const bars=new T.Group();frame.add(bars);
  for(const y of [1,1.9])bar(bars,0,y,0,5.8,.35,.32);
  return (ship,time,traffic)=>{
    const j=ship?.junction;
    for(const update of strips)update(j,time);
    frame.visible=gap.visible=false;
    if(!j||j.bypass||j.merged||ship.landing)return;
    const route=j.route||j.lock||'local',port=j.port;
    lamp.color.set(j.wait?0xff9d31:!j.route?0xffcf43:0x5effb3);
    if(!j.committed){
      road(port,route,entrance(port,route),frame.position);
      frame.visible=true;bars.visible=j.wait;
    }else if(j.d>exit(port,route)-135){
      const {front,rear}=traffic.gap(port,j.d,true);
      const middle=(Math.min(front,144)+Math.max(rear,-144))/2;
      const center=j.d+T.MathUtils.clamp(middle,-40,72);
      gap.position.set(-direction(port)*lanes.straight,levels[endLevel(port)-1],-northing(port,center));
      gap.visible=true;
    }
  };
}
