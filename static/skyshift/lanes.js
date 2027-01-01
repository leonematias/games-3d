import * as T from 'three';

export const levels=Array.from({length:9},(_,i)=>39+43*i);
export const streams=levels.flatMap((y,layer)=>Array.from({length:6},(_,j)=>{
  const along=layer%2===0;
  const track=along?(j<2?0:j<4?150:-150)+(j%2?17:-17):-j*150+(layer%4===1?18:-18);
  return {layer,j,y,along,track,dir:(j+layer)%2?1:-1};
}));

// Choose the stream closest to the taxi, including the opposing side of a pair.
export function laneLabel(index,p){
  const y=levels[index];
  if(y==null)return '—';
  let nearest,dist=Infinity;
  for(const lane of streams){
    if(lane.layer!==index)continue;
    const d=Math.abs((lane.along?p.x:p.z)-lane.track);
    if(d<dist){nearest=lane;dist=d;}
  }
  const {along,dir}=nearest;
  return 'L'+(index+1)+' · '+y+' m '+(along?(dir<0?'N':'S'):(dir<0?'W':'E'));
}
export function nextLane(ship,dir){
  const altitude=levels[ship.level]??ship.pos.y;
  return dir>0?levels.findIndex(y=>y>altitude+1):levels.findLastIndex(y=>y<altitude-1);
}
export function changeLane(ship,dir){
  const level=nextLane(ship,dir);
  if(level>=0)ship.level=level;
}

// One batch for the nearby routes. Local +V points in the stream's actual
// travel direction. Fade by altitude and distance before reaching the horizon.
export function laneLights(scene){
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    uniforms:{time:{value:0}},
    vertexShader:`
      varying vec2 st;
      varying vec3 delta;
      void main(){
        vec4 world=modelMatrix*instanceMatrix*vec4(position,1.);
        delta=world.xyz-cameraPosition;
        st=uv;
        gl_Position=projectionMatrix*viewMatrix*world;
      }`,
    fragmentShader:`
      uniform float time;
      varying vec2 st;
      varying vec3 delta;
      void main(){
        float x=abs(st.x*2.-1.);
        float v=fract(st.y*60.-time*.55);
        float stripe=abs(x-.89);
        float line=(1.-smoothstep(.027,.065,stripe))*(v<.78?.9:.26);
        float tip=abs(fract(v*2.)-.70+x*.43);
        float arrow=(1.-smoothstep(.06,.11,tip))*(1.-smoothstep(.46,.54,x))*step(.5,v);
        float fade=(1.-smoothstep(27.,82.,abs(delta.y)))*(1.-smoothstep(85.,230.,length(delta)));
        vec3 tint=mix(vec3(.08,.82,.95),vec3(.72,1.,.99),arrow);
        gl_FragColor=vec4(tint,fade*(line+arrow+.08));
      }`
  });
  const routes=new T.InstancedMesh(new T.PlaneGeometry(8,1500).rotateX(-Math.PI/2),material,streams.length);
  routes.frustumCulled=false;scene.add(routes);
  const matrix=new T.Matrix4();
  return (ship,time)=>{
    routes.visible=!!ship;
    if(!ship)return;
    material.uniforms.time.value=time;
    let count=0;
    for(const {along,dir,y,track} of streams){
      if(Math.abs(y-ship.pos.y)>84||Math.abs((along?ship.pos.x:ship.pos.z)-track)>235)continue;
      matrix.makeRotationY(along?(dir===1?Math.PI:0):-dir*Math.PI/2);
      matrix.setPosition(along?track:0,y-1.15,along?-450:track);
      routes.setMatrixAt(count++,matrix);
    }
    routes.count=count;routes.instanceMatrix.needsUpdate=true;
  };
}
