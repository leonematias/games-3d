import * as T from 'three';
import {approach} from '../../last-orbit/approach.js';

// Object-space, so the cloud bands and coastlines survive the change in
// focal length and the return to orbit at the end of the story.
function surface(){
  return new T.ShaderMaterial({
    vertexShader:`
      varying vec3 land,normalW,view;
      void main(){
        land=position;
        normalW=mat3(modelMatrix)*normal;
        vec4 p=modelMatrix*vec4(position,1.);
        view=cameraPosition-p.xyz;
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader:`
      varying vec3 land,normalW,view;
      float hash(vec3 p){
        p=fract(p*.1031);
        p+=dot(p,p.yzx+33.33);
        return fract((p.x+p.y)*p.z);
      }
      float noise(vec3 p){
        vec3 a=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        vec3 s=vec3(1.,0.,0.);
        return mix(mix(mix(hash(a),hash(a+s),f.x),mix(hash(a+s.yxz),hash(a+s.xyx),f.x),f.y),
                   mix(mix(hash(a+s.yzx),hash(a+s.xxy),f.x),mix(hash(a+s.yxx),hash(a+1.),f.x),f.y),f.z);
      }
      float fbm(vec3 p){
        float k=.51,v=0.;
        for(int i=0;i<7;i++){v+=noise(p)*k;p=p.yzx*2.09+17.5;k*=.5;}
        return v;
      }
      void main(){
        vec3 n=normalize(normalW),v=normalize(view),l=normalize(vec3(.91,.29,.17));
        vec3 p=normalize(land);
        float lit=dot(n,l),rim=1.-max(0.,dot(n,v));
        float h=fbm(p*4.8+fbm(p*6.)*.96);
        float coast=smoothstep(.491,.506,h);
        float rock=fbm(p*84.);
        vec3 sea=vec3(.007,.044,.066)+vec3(.95,.67,.33)*pow(max(0.,dot(n,normalize(l+v))),38.);
        vec3 landColor=mix(vec3(.24,.054,.022),vec3(.78,.39,.196),rock*rock*1.6+smoothstep(.53,.8,h)*.35);
        vec3 color=mix(sea,landColor,coast)+vec3(.3,.21,.11)*exp(-abs(h-.5)*230.);
        vec3 uv=p*vec3(10.,22.,10.);
        float cloud=fbm(uv+2.1*fbm(uv*.79)+vec3(sin(p.y*16.),0.,0.));
        color=mix(color,vec3(1.,.92,.82),smoothstep(.505,.725,cloud)*.93);
        color*=vec3(.019,.033,.066)+vec3(1.5,1.21,1.)*max(0.,lit);
        color+=vec3(.08,.44,1.)*pow(rim,4.)*(.32+max(0.,lit));
        color+=vec3(1.,.34,.09)*pow(rim,2.)*smoothstep(.48,.95,lit)*2.;
        gl_FragColor=vec4(color,1.);
      }`
  });
}

function moons(scene,x,y,z,r){
  const group=new T.Group();scene.add(group);group.position.set(x,y,z);
  const mat=new T.ShaderMaterial({
    vertexShader:`varying vec3 n;void main(){n=normalMatrix*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 n;void main(){gl_FragColor=vec4(vec3(.004,.006,.01)+vec3(1.6,.87,.49)*max(0.,dot(normalize(n),vec3(.8,.08,-.62))),1.);}`
  });
  for(const i of [0,1]){
    const orb=new T.Mesh(new T.SphereGeometry(r*(1-.53*i),48,32),mat);
    orb.position.set(i*3*r,-i*1.75*r,0);group.add(orb);
  }
  return group;
}

export function orbitalApproach(fort,departure,glow){
  const {scene,camera,doors,clamps,sun,rim,hangar}=approach({carrierOnly:true});
  const material=surface();
  departure.planet.material=material;
  moons(departure.orbit,26,11,-57,1.8);
  const globe=new T.Mesh(new T.SphereGeometry(1,160,96),material);
  const pair=moons(scene,0,0,0,76);
  scene.add(globe);
  const pts=new Float32Array(4500);
  for(let j=0;j<pts.length;j+=3){
    const a=j*13.7,y=Math.sin(j*71.37),r=Math.sqrt(1-y*y);
    pts.set([Math.cos(a)*r*11500,y*11500,Math.sin(a)*r*11500],j);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.BufferAttribute(pts,3));
  scene.add(new T.Points(geometry,new T.PointsMaterial({size:1.25,sizeAttenuation:false,color:0x94a9c7})));
  sun.position.set(6,2,1);sun.color.set(0xffad68);sun.intensity=5;
  rim.position.set(-1,-.25,-1);rim.intensity=.92;
  camera.near=.35;
  const craft=fort.ship.clone(true);
  craft.getObjectByName('CargoRamp').rotation.x=-Math.PI/2;
  craft.traverse(o=>{if(o.geometry?.type==='ConeGeometry'&&o.position.y<0)o.visible=false;});
  scene.add(craft);
  const jets=[-1,1].map(sign=>{
    const jet=new T.Sprite(new T.SpriteMaterial({map:glow,color:0x5edfff,blending:T.AdditiveBlending,depthWrite:false}));
    craft.add(jet);jet.position.set(sign*4.46,1.52,2.92);return jet;
  });
  const s=T.MathUtils.smoothstep;
  function shoot(t,aspect){
    camera.aspect=aspect;
    let focus;
    function view(pos,at,fov,roll){
      camera.position.set(...pos);camera.lookAt(...at);camera.rotateZ(roll);camera.fov=fov;
      camera.updateProjectionMatrix();focus=camera.position.distanceTo(new T.Vector3(...at));
    }
    const door=s(t,8.9,10.5);
    doors[0].position.x=-9.5-19*door;doors[1].position.x=-doors[0].position.x;
    for(const {arm,s:side} of clamps)arm.position.x=side*10;
    hangar.intensity=1700+900*door;
    craft.visible=t>=9;
    globe.rotation.y=.3+t*.009;
    pair.visible=t<9||t>=13.6;
    if(t<5.9){
      globe.position.set(400,-5280,-3760);globe.scale.setScalar(4490);
      pair.position.set(3060,790,-3700);
      view([-560+76*t,-254+8*t,796-33*t],[197,-122,-85],42,-.1+.009*t);
    }else if(t<9){
      // Clear the carrier. Look across the full disc, then return to bay 07.
      globe.position.set(120,-110,-4090);globe.scale.setScalar(1270);
      pair.position.set(2030,640,-3500);
      view([50,-20,-620-(t-6)*56],[425,-130,-4090],51,.075);
    }else if(t<13.6){
      globe.position.set(0,-5400,-3100);globe.scale.setScalar(4310);
      const a=t-9;
      craft.position.set(0,-2,-15+1.6*a+1.47*a*a);craft.rotation.set(0,Math.PI,0);
      view([11+a,1.5+a*.77,32+4.8*a],[0,4-a*.99,craft.position.z],48,-.045);
    }else{
      const u=(t-13.6)/5.4;
      globe.position.set(0,-3880,4340);globe.scale.setScalar(4050);
      pair.position.set(-1520,780,4090);
      craft.position.set(-7-u*42,-2-u*u*68,24+102*u);
      craft.rotation.set(-.55*u,Math.PI-.32,-.38*u,'YXZ');
      for(const jet of jets)jet.scale.setScalar(4+.28*Math.sin(t*51));
      const p=craft.position;
      view([p.x+13+u*12,p.y+5+u*10,p.z-16-27*u],[p.x-4,p.y-1-u*11,p.z+5],46,.12+.23*u);
    }
    return {scene,camera,focus};
  }
  return shoot;
}
