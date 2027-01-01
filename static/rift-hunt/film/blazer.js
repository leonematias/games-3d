import * as T from 'three';
import {V,group,oval,hoop,finish,mesh,PI} from './craft.js';

// Work in the shirt's flat pattern, in metres below the shoulder. Both the
// visible cloth and the shadow caster have to open above the camisole.
const neckline=`
  float drop=-cut.y;
  float edge=abs(cut.x)-(.066-.19*drop);
  float hem=drop-.126+.052*abs(cut.x);
  if(cut.z>.035 && edge<0. && hem<0.)discard;
`;
const panels=`
  if(cut.z>.035 && abs(cut.x)<.16){
    // Notch in the folded collar, tapering to a single fastening.
    float width=min(.059,.216*(.34-drop));
    width-=.032*(1.-smoothstep(.0,.012,abs(drop-.062-.28*edge)));
    float seam=min(edge,width-edge);
    float aa=max(.0005,fwidth(seam));
    float lapel=smoothstep(-aa,aa,seam);
    float roll=clamp(edge/max(width,.001),0.,1.);
    float satin=1.04+.22*sin(roll*3.14);
    diffuseColor.rgb*=mix(1.,satin,lapel);
    roughnessFactor-=.15*lapel;
    if(edge<0.){
      diffuseColor.rgb*=.64+.18*smoothstep(0.,.02,hem);
      diffuseColor.rgb*=1.+.29*(1.-smoothstep(.001,.004,hem));
    }
    if(drop<.338){
      diffuseColor.rgb*=1.-.72*exp(-abs(seam)*270.);
      diffuseColor.rgb*=1.-.26*exp(-abs(seam-.004)*920.);
    }else diffuseColor.rgb*=1.-.43*exp(-abs(cut.x)*440.);
  }
`;
export function blazer(actor,m){
  const shirt=actor.shirt;
  // Straight grain on the fitted garment. Raise the rolled edge above the
  // inset and let the shoulder weights carry the folds through arm gestures.
  const {position,pattern}=shirt.geometry.attributes;
  for(let i=0;i<position.count;i++){
    const x=position.getX(i),drop=1.38-position.getY(i);
    const stand=.007*(1-T.MathUtils.smoothstep(drop,0,.052))*(1-T.MathUtils.smoothstep(Math.abs(x),.089,.16));
    position.setY(i,position.getY(i)+stand);
    if(pattern.getZ(i)<.035||Math.abs(x)>.18)continue;
    pattern.setXY(i,x,-drop);
    const offset=Math.abs(x)-(.066-.19*drop);
    const roll=Math.exp(-Math.pow((offset-.019)/.026,2));
    position.setZ(i,position.getZ(i)+.009*roll*(1-T.MathUtils.smoothstep(drop,.18,.34)));
  }

  actor.root.traverse(o=>{
    if(o.isSkinnedMesh && o.geometry.hasAttribute('nail'))shadeCollar(o.material);
  });
  const mat=shirt.material,original=mat.onBeforeCompile;
  mat.customProgramCacheKey=()=>'Mara blazer';
  mat.onBeforeCompile=(shader,renderer)=>{
    original.call(mat,shader,renderer);
    shader.fragmentShader=shader.fragmentShader.replace(/float lateral[\s\S]*?mark\*\.90\);/,'')
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>'+neckline+panels);
  };
  const depth=shirt.customDepthMaterial=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking});
  depth.onBeforeCompile=shader=>{
    shader.vertexShader='attribute vec3 pattern; varying vec3 cut;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\ncut=pattern;');
    shader.fragmentShader='varying vec3 cut;\n'+shader.fragmentShader
      .replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>'+neckline);
  };
  const pin=group(shirt),button=group(shirt);
  mat.addEventListener('dispose',()=>{
    depth.dispose();
    for(const item of [pin,button])item.traverse(o=>o.geometry?.dispose());
  });
  oval(pin,m.black,0,0,0,.015,.015,.003);
  hoop(pin,m.gold,0,0,.002,.014,.0018);
  for(const side of [-1,1]){
    const loop=hoop(pin,m.gold,.003*side,0,.004,.007,.0014);
    loop.scale.x=.7;loop.rotation.z=.55;
  }
  oval(button,m.trim,0,0,0,.011,.011,.004);
  hoop(button,m.gold,0,0,.002,.01,.0013);
  const brooch=attach(shirt,pin,.086,-.093), waist=attach(shirt,button,0,-.34);
  return ()=>{brooch();waist();};
}

// Place each fastening on its own cloth triangle, so the pin follows the
// lapel instead of swinging with the neck when Mara turns or reaches.
function attach(shirt,item,x,y){
  const {index,attributes:{pattern}}=shirt.geometry;
  const triangle=new T.Triangle(),weights=V(),target=V(x,y,0),normal=V(),front=V(0,0,1);
  for(let i=0;i<index.count;i+=3){
    const ids=index.array.subarray(i,i+3);
    if(pattern.getZ(ids[0])<.06)continue;
    triangle.setFromAttributeAndIndices(pattern,...ids);
    triangle.a.z=triangle.b.z=triangle.c.z=0;
    if(!triangle.containsPoint(target))continue;
    triangle.getBarycoord(target,weights);
    return ()=>{
      shirt.getVertexPosition(ids[0],triangle.a);
      shirt.getVertexPosition(ids[1],triangle.b);
      shirt.getVertexPosition(ids[2],triangle.c);
      triangle.getNormal(normal);
      if(normal.z<0)normal.negate();
      item.position.copy(triangle.a).multiplyScalar(weights.x)
        .addScaledVector(triangle.b,weights.y).addScaledVector(triangle.c,weights.z)
        .addScaledVector(normal,.005);
      item.quaternion.setFromUnitVectors(front,normal);
    };
  }
  item.visible=false;
  return ()=>{};
}

function shadeCollar(mat){
  const original=mat.onBeforeCompile;
  mat.customProgramCacheKey=()=>'Mara collar';
  mat.onBeforeCompile=(shader,renderer)=>{
    original.call(mat,shader,renderer);
    // The skin shader already passes the bind position as palm. Add contact
    // shade under the scarf, the facing and the top edge of the camisole.
    shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      if(palm.y>1.19 && abs(palm.x)<.14){
        float x=abs(palm.x),y=1.38-palm.y;
        float gap=min(.062-.19*y-x,.123-y);
        float recess=smoothstep(-.012,.022,gap)*smoothstep(-.016,.044,y);
        float clavicle=y-.042+.28*x;
        float bone=exp(-pow(abs(clavicle)/.009,2.))*smoothstep(.004,.025,x);
        float hollow=exp(-x*88.)*smoothstep(.068,.13,y);
        diffuseColor.rgb*=vec3(.65,.54,.47)*(.48+.52*recess+.24*bone-.41*hollow);
        roughnessFactor+=.14;
      }
    `);
  };
}

export function scarf(chest){
  // The standing collar wraps behind the scarf and folds into the lapels.
  const collar=new T.PlaneGeometry(1,1,52,8),v=collar.attributes.position;
  for(let i=0;i<v.count;i++){
    const a=v.getX(i)*4.65,h=.5+v.getY(i);
    const x=Math.sin(a),z=-Math.cos(a);
    const spread=.045*(1-h);
    v.setXYZ(i,(.08+spread)*x,-.071+h*(.084-.041*z),.012+(.084+spread)*z);
  }
  collar.computeVertexNormals();
  const wool=finish(0x172d2d,0,.78);
  wool.side=T.DoubleSide;
  mesh(chest,collar,wool);
  const silk=finish(0xa35920,.14,.61);
  silk.side=T.DoubleSide;
  // Bias-cut silk wraps diagonally, gathering at the knot at her left.
  const wrap=new T.PlaneGeometry(1,1,80,28),p=wrap.attributes.position;
  for(let i=0;i<p.count;i++){
    const a=p.getX(i)*2*PI,h=p.getY(i);
    const x=Math.sin(a),z=Math.cos(a);
    const pleat=14*h+4*x+1.5*Math.sin(4*h-2*x);
    const r=.003*Math.sin(pleat)+.001*Math.sin(2*pleat)-.012*h-.002*Math.cos(4*a);
    p.setXYZ(i,(.078+r)*x,.001+.056*h-.023*z+.009*x+.007*Math.sin(3*a+3*h),
      .015+(.091+r)*z);
  }
  wrap.computeVertexNormals();
  mesh(chest,wrap,silk);
  const knot=group(chest,.065,-.012,.071);
  knot.rotation.z=-.57;
  oval(knot,silk,0,0,0,.028,.026,.019);
  for(const s of [-1,1]){
    const fold=hoop(knot,silk,.006*s,0,0,.019,.005);
    fold.rotation.y=PI/2+s*.17;fold.scale.y=1.28;
  }
  const tail=group(chest,.067,-.019,.055);
  const ribbon=new T.PlaneGeometry(.33,.068,32,12);
  const attr=ribbon.attributes.position;
  for(let i=0;i<attr.count;i++){
    const x=attr.getX(i)+.165,y=attr.getY(i);
    attr.setXYZ(i,x+y*.36,y+.023*Math.sin(34*x),.009*Math.cos(139*y+8*x)+.009*Math.cos(23*x));
  }
  ribbon.computeVertexNormals();
  mesh(tail,ribbon,silk);
  return tail;
}
