import * as T from 'three';
import {gap,perimeter,floor} from './flight.js';
import {mesh,paint} from './world.js';

// Staggered sheets give the low cloud bank depth as the camera crosses it.
// Sample in world metres so the clouds stay put when the camera turns.
function harbour(scene,clock,clouds){
  const plane=new T.PlaneGeometry(2900,3100);
  for(const [height,opacity] of [[-21,1],[-9,.74],[-2,.46]]){
    const mat=new T.ShaderMaterial({
      uniforms:{clock,clouds:{value:clouds},horizon:{value:scene.fog.color},opacity:{value:opacity}},transparent:true,depthWrite:false,
      vertexShader:`
        varying vec3 world;
        void main(){
          vec4 p=modelMatrix*vec4(position,1.);
          world=p.xyz;
          gl_Position=projectionMatrix*viewMatrix*p;
        }`,
      fragmentShader:`
        uniform float clock,opacity;
        uniform vec3 horizon;
        varying vec3 world;
        uniform sampler2D clouds;
        void main(){
          vec2 uv=world.xz*.00225+world.y*.058;
          float n=.79*texture2D(clouds,uv+vec2(clock*.00275,0.)).r+
                  .21*texture2D(clouds,uv.yx*1.43+vec2(0.,clock*.0013)).r;
          vec3 c=mix(vec3(.026,.054,.158),vec3(.32,.54,.73),smoothstep(.18,.85,n));
          // Fade into the same horizon as the buildings. At the bottom
          // the visibility range is much shorter than on the upper decks.
          float low=1.-smoothstep(16.,58.,cameraPosition.y);
          float range=mix(550.,74.,low);
          float haze=smoothstep(.16*range,range,distance(world,cameraPosition));
          c=mix(c,horizon,haze);
          gl_FragColor=vec4(c,opacity==1.?1.:opacity*smoothstep(.16,.76,n));
          #include <colorspace_fragment>
        }`
    });
    const sheet=mesh(scene,plane,mat,0,floor+height,-450);
    sheet.rotation.x=-Math.PI/2;sheet.renderOrder=height;
  }
}

function warning(){
  return paint(1024,160,(c,w,h)=>{
    c.fillStyle='#101f2b';c.fillRect(0,0,w,h);
    c.fillStyle='#ffbf45';
    c.fillRect(0,0,w,7);c.fillRect(0,h-7,w,7);
    for(const side of [-1,1]){
      c.save();c.translate(side===1?0:w,0);c.scale(side,1);
      for(let i=0;i<3;i++){
        const x=i*46;
        c.beginPath();c.moveTo(x,26);c.lineTo(x+26,26);c.lineTo(x+56,80);
        c.lineTo(x+26,134);c.lineTo(x,134);c.lineTo(x+30,80);c.fill();
      }
      c.restore();
    }
    c.font='900 71px Arial';c.textAlign='center';c.textBaseline='middle';
    c.fillText('AIRSPACE CLOSED',512,84,666);
  });
}
export function airspace(scene,clouds){
  const clock={value:0},banner=warning();
  harbour(scene,clock,clouds);
  const barriers=perimeter.map(wall=>{
    // Local +Z points into town. The chase camera can look through the
    // unpainted back when the player turns around against the boundary.
    const group=new T.Group();scene.add(group);
    group.rotation.y=Math.atan2(-wall.x,-wall.z);
    const grid=new T.ShaderMaterial({
      uniforms:{clock,strength:{value:0},anchor:{value:new T.Vector2()}},
      transparent:true,depthWrite:false,
      vertexShader:`
        varying vec2 point;
        void main(){
          point=position.xy;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        uniform float clock,strength;
        uniform vec2 anchor;
        varying vec2 point;
        void main(){
          vec2 p=(point+anchor)/4.;
          vec2 tile=vec2(1.,1.73205);
          vec2 a=mod(p,tile)-tile*.5,b=mod(p+tile*.5,tile)-tile*.5;
          vec2 d=abs(dot(a,a)<dot(b,b)?a:b);
          float edge=max(dot(d,vec2(.5,.866025)),d.x);
          float width=max(.008,fwidth(p.x)+fwidth(p.y));
          float wire=smoothstep(.49-width,.5,edge);
          float band=pow(.5+.5*cos(p.y*1.35-clock*2.),10.);
          float fade=1.-smoothstep(25.,135.,length(point));
          vec3 amber=mix(vec3(1.,.24,.025),vec3(1.,.72,.19),band);
          gl_FragColor=vec4(mix(vec3(.16,.06,.024),amber,.26+wire*.74),
                            strength*fade*(.16+wire*.58+band*.19));
          #include <colorspace_fragment>
        }`
    });
    mesh(group,new T.PlaneGeometry(272,272),grid,0,0,0);
    const sign=mesh(group,new T.PlaneGeometry(1,1),
      new T.MeshBasicMaterial({map:banner,transparent:true,depthWrite:false}),0,0,.12);
    sign.renderOrder=1;
    return ship=>{
      const distance=ship?gap(wall,ship.pos):Infinity;
      group.visible=distance<185;
      if(!group.visible)return;
      const {x,y,z}=ship.pos;
      group.position.set(x+wall.x*(distance+6),y,z+wall.z*(distance+6));
      grid.uniforms.anchor.value.set(-wall.z*x+wall.x*z,y);
      const fade=1-T.MathUtils.smoothstep(distance,72,185);
      grid.uniforms.strength.value=fade;
      sign.material.opacity=fade;
      const width=Math.min(27,6+distance*.46);
      sign.scale.set(width,width*.156,1);sign.position.y=2.6+width*.17;
    };
  });
  return (ship,time)=>{
    clock.value=time;
    for(const update of barriers)update(ship);
  };
}
