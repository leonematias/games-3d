import * as T from 'three';
import {noise} from './photography.js';

// The brighter advancing lip tracks the hazardous radius. Small pockets of
// gas open in the liquid, each leaving a ripple as it collapses.
function acidFilm(){
  return new T.ShaderMaterial({
    uniforms:{clock:{value:0}},transparent:true,depthWrite:false,
    vertexShader:`
      varying vec2 local,seed;
      void main(){
        local=uv*2.-1.;seed=modelMatrix[3].xz;
        vec4 p=modelMatrix*vec4(position,1.);
        // Float the film over the raised resupply plate without moving
        // the pool's collision center or changing the radius.
        p.y+=.1*(1.-smoothstep(2.85,3.2,length(p.xz)));
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader:noise+`
      varying vec2 local,seed;
      uniform float clock;
      void main(){
        vec2 p=local+seed;
        float t=clock*.7;
        float swirl=fbm(p*4.+vec2(t*.4,-t*.7));
        float veins=fbm(p*9.+swirl*3.+t*.32);
        float r=length(local)+.19*(swirl-.42)+.077*(veins-.42);
        if(r>1.02)discard;
        float rim=smoothstep(.82,.96,r);
        float oil=smoothstep(.18,.86,veins+.14*sin(29.*swirl+t));
        vec3 col=mix(vec3(.018,.068,.002),vec3(.36,.72,.009),oil);
        col+=vec3(.63,1.08,.09)*(rim+.48*pow(oil,4.));
        vec2 cell=p*8.,id=floor(cell);
        float h=hash(id);
        vec2 q=fract(cell)-.5+.3*vec2(h-.5,hash(id+.1)-.5);
        float phase=fract(h*31.+clock*(.69+h));
        float radius=.035+phase*(.11+.21*h),d=length(q);
        float ring=(1.-smoothstep(.008,.059,abs(d-radius)))*(1.-phase*phase);
        col*=1.-.58*(1.-smoothstep(.0,radius,d));
        col+=ring*vec3(.89,1.2,.12)+vec3(1.6)*smoothstep(.6,1.,ring)*step(.0,q.y-q.x);
        gl_FragColor=vec4(col,.91*(1.-smoothstep(.969,1.02,r)));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
}

// Every visible pool owns its damage radius. Pool and fragment meshes are reused.
export function hazards(g){
  const {scene,world,player,state,fx,sounds,hurt}=g,fort=world.colony;
  const green=acidFilm(),poolShape=new T.PlaneGeometry(2.15,2.15,16,16).rotateX(-Math.PI/2);
  const pools=Array.from({length:14},()=>{
    const body=new T.Mesh(poolShape,green);
    body.name='Acid pool';body.visible=false;scene.add(body);return body;
  });
  let next=0,cool=0;
  function spill(p){
    const pool=pools[next++%pools.length],height=fort.surface(p.x,p.z);
    if(Math.abs(height-p.y)>3.1)return;
    pool.position.set(p.x,height+.122,p.z);pool.visible=true;pool.life=4;
    pool.rotation.set(0,0,0);
    if(height>fort.floor+.01&&height<fort.deck){
      if(Math.abs(p.x)>Math.abs(p.z))pool.rotation.z=Math.sign(p.x)*.464;
      else pool.rotation.x=-Math.sign(p.z)*.464;
    }
  }
  const fragments=[],chip=new T.DodecahedronGeometry(1);
  const shell=new T.MeshStandardMaterial({color:0x4d2921,roughness:.33,metalness:.39});
  for(let i=0;i<32;i++){
    const part=new T.Mesh(chip,shell);part.v=new T.Vector3();part.visible=false;
    scene.add(part);fragments.push(part);
  }
  let shard=0;
  function shatter(p,n){
    for(let i=0;i<n;i++){
      const bit=fragments[shard++%fragments.length],angle=i*2.4;
      bit.visible=true;bit.position.copy(p);bit.life=1.24;
      bit.scale.set(.12+i%3*.06,.041,.17+i%4*.05);
      bit.v.set(Math.cos(angle)*4,3+i%5,Math.sin(angle)*4);
    }
  }
  const mast=new T.Group();mast.position.set(12,5,18.5);fort.root.add(mast);
  const steel=new T.MeshStandardMaterial({color:0x654d41,metalness:.56});
  const warning=new T.MeshBasicMaterial({color:0xff5222});
  for(const x of [-.66,.66]){
    for(const z of [-.56,.56]){
      const beam=new T.Mesh(new T.BoxGeometry(.18,9,.18),steel);
      beam.position.set(x,4.5,z);mast.add(beam);
    }
    for(let i=0;i<6;i++){
      const brace=new T.Mesh(new T.BoxGeometry(.16,2,.16),steel);
      brace.position.set(x,.75+1.5*i,0);brace.rotation.x=i%2?.64:-.64;mast.add(brace);
    }
  }
  for(let i=0;i<7;i++){
    const rail=new T.Mesh(new T.BoxGeometry(1.62,.13,1.52),i===6?warning:steel);
    rail.position.y=i*1.5;mast.add(rail);
  }
  const blocked=world.walkable;
  world.walkable=(x,z,r)=>blocked(x,z,r)&&!(mast.rotation.z>1.1&&x>3.1&&x<13&&z>17.9&&z<20.1);
  function crash(p){
    sounds.explosion();state.blastShake=1;shatter(p,20);fx.burst(p,32,'spark');
  }
  function clear(){
    for(const mesh of [...pools,...fragments])mesh.visible=false;
    fort.outage=false;cool=0;
  }
  function damage(stage,t){
    const elapsed=stage>4?200:stage===4?t:0;
    mast.rotation.z=T.MathUtils.smoothstep(elapsed,82,84)*1.42;
    fort.outage=elapsed>=85&&elapsed<92;
    for(const flame of fort.spread){
      const strength=T.MathUtils.smoothstep(elapsed,100-Math.abs(flame.position.x),112-Math.abs(flame.position.x));
      flame.visible=strength>0;flame.scale.setScalar(.38*strength);
    }
  }
  function update(dt){
    green.uniforms.clock.value=state.time;cool-=dt;
    for(const bit of fragments)if(bit.visible){
      bit.v.y-=15*dt;bit.position.addScaledVector(bit.v,dt);
      bit.rotation.x+=dt*7;bit.rotation.z+=dt*5;bit.visible=(bit.life-=dt)>0;
    }
    for(const pool of pools)if(pool.visible){
      pool.life-=dt;
      pool.scale.setScalar(Math.min(1,pool.life,4-pool.life)*(1.83+.09*Math.sin(state.time*6)));
      pool.visible=pool.life>0;
      if(cool<=0&&player.distanceToSquared(pool.position)<pool.scale.x**2+2.65){
        hurt(2,pool.position);g.toast('ACID · C TO DODGE');state.slime=.48;cool=.82;
      }
    }
    if(cool<=0&&fort.spread.some(f=>f.visible&&f.position.distanceToSquared(player)<6)){
      hurt(4);cool=.75;g.toast('DECK ON FIRE · MOVE');
    }
  }
  return {update,damage,spill,shatter,crash,clear};
}
