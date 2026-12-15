import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

// The orbital insert shares the shuttle's cool bounce and warm sun. A long
// reflected strip breaks across the bevels as the camera passes beneath it.
export function orbitalProp(glow){
  const root=new T.Group(),skins=new Map();
  root.name='Orbital insert';
  function metal(color,shine){
    const m=new T.MeshStandardMaterial({color,roughness:.36,metalness:.56});
    m.onBeforeCompile=s=>{
      s.uniforms.sheen={value:shine};
      s.vertexShader='varying vec3 hull;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nhull=position;');
      s.fragmentShader='varying vec3 hull;uniform float sheen;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
        vec3 v=normalize(vViewPosition),r=reflect(-v,normal);
        float edge=pow(1.-max(0.,dot(normal,v)),3.);
        float grain=fract(sin(dot(floor(hull*vec3(970.,400.,970.)),vec3(12.74,72.55,4.22)))*4566.);
        float brush=sin(685.*hull.y+sin(32.*hull.z));
        vec3 reflection=vec3(.18,.38,.74)*pow(max(0.,-r.y),3.);
        reflection+=vec3(1.25,1.14,1.02)*exp(-abs(r.y-.52+.16*r.x)*7.);
        reflection+=vec3(.29,.46,.77)*exp(-abs(r.y+.22)*12.);
        reflection+=vec3(.44,.62,1.)*edge;
        outgoingLight=(outgoingLight+reflection*sheen)*(.81+.32*grain+.06*brush);
        #include <opaque_fragment>`);
    };
    return m;
  }
  const silver=metal(0x8793a0,.76),carbon=metal(0x1a212d,.12),blue=metal(0x354661,.4);
  const gold=metal(0xc3853c,.21),titanium=metal(0x54606a,.54);
  const lit=new T.MeshBasicMaterial({color:new T.Color(2.5,6,11)});
  const copper=new T.MeshBasicMaterial({color:new T.Color(2.6,.56,.04)});
  function panel(geo,mat,y=0,a=0,r=0){
    geo.translate(0,y,r);geo.rotateY(a);
    if(!skins.has(mat))skins.set(mat,[]);
    skins.get(mat).push(geo.index?geo.toNonIndexed():geo);
  }
  function lathe(mat,profile){
    panel(new T.LatheGeometry(profile.map(([y,r])=>new T.Vector2(r,y)),64),mat);
  }
  function belt(mat,y,r,h){
    lathe(mat,[[y-h/2,r-.008],[y-h*.38,r],[y+h*.38,r],[y+h/2,r-.008]]);
  }
  function plate(mat,a,r,y,w,h,d,b=.007){
    panel(new RoundedBoxGeometry(w,h,d,1,b),mat,y,a,r);
  }
  lathe(titanium,[[-1.47,.02],[-1.47,.222],[-1.32,.247],[-.93,.22],[-.39,.247],[-.34,.265],[.76,.265],
    [.84,.26],[1.1,.223],[1.37,.179],[1.48,.14],[1.54,.11],[1.56,.02]]);
  lathe(silver,[[-.41,.246],[-.38,.267],[-.36,.272],[.13,.272],[.14,.265]]);
  lathe(silver,[[.22,.265],[.23,.273],[.74,.273],[.87,.263],[1.32,.189],[1.37,.177]]);
  lathe(blue,[[1.36,.176],[1.38,.186],[1.45,.168],[1.57,.139],[1.61,.098],[1.622,0]]);
  for(const [y,r] of [[1.54,.153],[1.43,.178],[1.35,.19],[1.12,.226],[.86,.27],[.72,.275],[.24,.276],[-.34,.274],[-.47,.25],[-1.31,.25]]){
    belt(carbon,y,r,.018);belt(silver,y+.012,r,.006);
  }
  belt(carbon,.182,.279,.087);belt(titanium,.175,.284,.039);
  belt(blue,-.395,.277,.062);belt(gold,-.38,.279,.013);
  belt(carbon,-.91,.232,.76);
  for(let i=0;i<6;i++){
    const a=i*Math.PI/3;
    plate(carbon,a,.25,-.89,.165,.96,.075);
    plate(silver,a,.286,-.91,.14,.91,.03);
    plate(blue,a,.307,-1.01,.118,.54,.028);
    plate(titanium,a,.329,-1.22,.123,.48,.03);
    plate(silver,a,.35,-1.38,.122,.37,.025);
    plate(carbon,a,.367,-1.426,.109,.013,.01);
    plate(lit,a,.35,-1.566,.084,.01,.018);
    plate(carbon,a,.267,.46,.096,.35,.022);
    plate(titanium,a,.281,.475,.088,.30,.017);
    plate(blue,a,.255,.863,.042,.14,.017);
    plate(carbon,a,.186,1.34,.052,.12,.013);
    for(const sign of [-1,1]){
      plate(silver,a+sign*.31,.234,-.91,.014,.88,.024);
      plate(carbon,a+sign*.20,.271,.473,.005,.477,.003);
      for(const y of [-.31,.265,.683])plate(carbon,a+sign*.37,.274,y,.014,.014,.007);
    }
    const gap=a+Math.PI/6;
    plate(gold,gap,.237,-.62,.082,.277,.051);
    for(let j=0;j<5;j++){
      plate(j===1?copper:carbon,gap,.265,-.52-j*.049,.079,.012,.011);
      plate(j%2?gold:titanium,gap,.225,-.82-j*.089,.077,.032,.045);
    }
    for(let j=0;j<7;j++)plate(carbon,a,.292,.426+j*.022,.067,.01,.008);
    plate(copper,a,.28,-.251,.043,.009,.006);
    plate(blue,a,.274,-.052,.052,.23,.011);
    for(let j=0;j<4;j++)plate(silver,a,.282,-.131+j*.019,.032,.007,.006);
  }
  const jets=new T.Group();root.add(jets);
  const gas=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`varying vec2 v;varying float facing;
      void main(){v=uv;vec4 eye=modelViewMatrix*vec4(position,1.);
        facing=abs(dot(normalize(normalMatrix*normal),normalize(eye.xyz)));
        gl_Position=projectionMatrix*eye;}`,
    fragmentShader:`varying vec2 v;varying float facing;void main(){
      float k=v.y;
      gl_FragColor=vec4(mix(vec3(.015,.15,1.6),vec3(1.7,4.2,6.),k*k*k),k*k*.72*smoothstep(0.,.82,facing));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`});
  const flame=new T.CylinderGeometry(.091,.006,.96,20,1,true);
  for(let i=0;i<7;i++){
    const a=i*Math.PI/3,r=i===6?0:.198;
    for(const [m,y,r1,r2,h] of [[carbon,-1.441,.089,.092,.22],[silver,-1.53,.094,.099,.027],[lit,-1.55,.078,.075,.026]]){
      panel(new T.CylinderGeometry(r1,r2,h,16),m,y,a,r);
    }
    const jet=new T.Mesh(flame,gas);
    jet.position.set(Math.sin(a)*r,-.48,Math.cos(a)*r);jets.add(jet);
    const bloom=new T.Sprite(new T.SpriteMaterial({map:glow,color:0x2dbfff,blending:T.AdditiveBlending,depthWrite:false}));
    bloom.position.set(jet.position.x,-.052,jet.position.z);bloom.scale.setScalar(.72);jets.add(bloom);
  }
  jets.position.y=-1.56;
  for(const [material,geos] of skins)root.add(new T.Mesh(mergeGeometries(geos),material));
  function animate(t){
    jets.scale.y=(.87+.064*Math.sin(53*t)+.044*Math.sin(84*t))*(.05+T.MathUtils.smoothstep(t,0,.33));
  }
  return {root,animate};
}
