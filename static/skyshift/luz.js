// Luz is fitted in the Creator bind pose. All head dimensions are eye-relative mm.
import * as T from 'three';
import {flightSuit} from './flight-suit.js';
import {faces} from '../relay/faces.js';
import {skinMaterial,skull,sheet} from '../relay/sculpt.js';
import {buildFace} from '../relay/portrait.js';
import {paint,performance} from '../solar-system/long-night/dialogue-face.js';
import {complexion} from '../character/studies/finish.js';
import {skinFinish} from '../character/studies/surfaces.js';

const luz={
  ...faces.amara,id:'luz',name:'Luz',style:'tucked',skin:0xd09a7b,iris:0x506375,
  hair:0x4a2e21,brows:0x38211c,volume:8,hairline:-4,wave:2,
  width:1.8,temple:.6,cheek:2.15,jaw:.5,chin:1.8,reach:1.6,length:.7,fullness:.52,
  gap:.65,browY:-.45,arch:1.15,slant:.42,aperture:1.04,socket:.6,
  bridge:.25,tip:1,wings:.7,noseY:-.3,muzzle:1.1,smileWidth:1,lips:1.24,
  cornerLift:-.6,laxity:.14,weather:.08,freckles:.31,neck:.8,
};
// Left square of the casting sheet, registered in the painter's 1254-unit frame.
const marks={x:642,eyes:[539,155,76,27,25],nose:779,mouth:901,chin:1117,lipWidth:130};
const {sin,cos,PI}=Math;

function finish(head,pose,image){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=image.height;
  canvas.getContext('2d').drawImage(image,0,0);
  const sculpt=head.getObjectByName('Relay sculpt');
  sculpt.material=skinMaterial(luz);
  paint(head,luz,marks,new T.CanvasTexture(canvas));
  const {castUV,position}=sculpt.geometry.attributes;
  for(let i=0;i<position.count;i++){
    const edge=Math.abs(position.getX(i))+.17*Math.max(0,-position.getY(i)-30);
    castUV.setZ(i,castUV.getZ(i)*(1-T.MathUtils.smoothstep(edge,46,60)));
  }
  const perform=performance(head,luz,pose);
  const actor={head,root:head,pose:w=>perform({brow:0,smile:0,...w})};
  complexion(head,false,true);
  skinFinish(actor,[]);
  sculpt.material.customProgramCacheKey=()=>'skyshift-luz';
  return actor.pose;
}

// A folded kerchief over the sweep, with two tapered tails behind the knot.
function wrapHair(head){
  // Compress only the strands tucked inside the scarf.
  const crop=head.getObjectByName('Short crop').geometry;
  const p=crop.attributes.position;
  for(let i=0;i<p.count;i++){
    const above=T.MathUtils.smoothstep(p.getY(i),48,100);
    p.setY(i,p.getY(i)-12*above);
    const tuck=T.MathUtils.smoothstep(-p.getZ(i),109,172);
    p.setZ(i,p.getZ(i)-10*above+13*above*tuck+4*tuck);
  }
  crop.computeVertexNormals();
  const cloth=new T.MeshStandardMaterial({color:0xb6392a,vertexColors:true,roughness:.94,side:T.DoubleSide});
  cloth.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 cotton;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n cotton=position;');
    s.fragmentShader='varying vec3 cotton;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 weave=vec2(cotton.x+cotton.y*.53,cotton.y+cotton.z*.81);
      vec2 cell=floor(weave*1.6);
      float yarn=fract(52.982*fract(dot(cell,vec2(.06711,.005837))))-.5;
      float strength=1.-smoothstep(.4,2.5,length(fwidth(weave)));
      diffuseColor.rgb*=1.+.52*yarn*strength;
      vec2 stitch=abs(fract(weave/26.)-.5);
      diffuseColor.rgb+=vec3(.26,.17,.1)*(1.-smoothstep(.01,.085,stitch.x+stitch.y))*strength;
    `);
  };
  sheet(head,'Kerchief',cloth,grid=>{
    grid(100,40,(u,t)=>{
      const a=2*PI*u,c=cos(a),rim=17+57*c+3*sin(3*a);
      const h=T.MathUtils.lerp(rim,109,t),[x,,z]=skull(h,a,luz);
      const fold=sin(30*t+3*sin(a)+1.5*sin(5*a)*t);
      const r=19+(1-t**5)*(1.5*fold+1.5*cos(13*a)*sin(t*PI)+2*Math.exp(-t*20)+3*c);
      const k=.68+.08*fold+.2*sin(a*9+t*13)*sin(t*PI);
      return t===1?[0,128,-89,.68]:[x+r*sin(a)*(1-t**5),h+r*t,z+r*c*(1-t**5),k];
    });
    // Roll the lower edge back into the hair instead of leaving a paper-thin lip.
    grid(100,4,(u,t)=>{
      const a=2*PI*u,c=cos(a),h=17+57*c+3*sin(3*a),[x,,z]=skull(h,a,luz);
      const r=21+1.5*sin(3*sin(a))+3*c-15*t;
      return [x+r*sin(a),h-3*sin(t*PI),z+r*c,.7-.4*t];
    });
    grid(28,16,(u,v)=>{
      const a=u*2*PI,b=v*PI,r=(20+2*sin(6*a+3*b))*sin(b);
      return [r*sin(a),-38+16*cos(b),-188+r*cos(a),.62+.2*sin(6*a+3*b)];
    });
    for(const side of [-1,1])grid(12,22,(u,v)=>{
      const w=(u-.5)*33*(1-v**4),d=side*6*sin(v*7+side);
      return [w+side*(8+v*38)+d,-41-(86+side*12)*v+w*side*.55,
        -192-20*sin(PI*v)+4*sin(u*7+v*3)+d,.65+.24*sin(u*7+v*3)];
    });
  });
  const hair=new T.MeshStandardMaterial({color:0x472619,roughness:.77,side:T.DoubleSide,vertexColors:true});
  hair.onBeforeCompile=s=>{
    s.vertexShader='varying vec2 lockUV;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n lockUV=uv;');
    s.fragmentShader='varying vec2 lockUV;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float fibre=sin(lockUV.x*31.+sin(10.*lockUV.y));
      diffuseColor.rgb*=1.+.37*fibre*(1.-smoothstep(.02,.15,fwidth(lockUV.x)));
    `);
  };
  sheet(head,'Temple curls',hair,grid=>{
    // Fine swept locks break up the hairline above the forehead and ears.
    for(let i=0;i<74;i++){
      const offset=(i/73-.5)*2.22;
      grid(2,10,(u,t)=>{
        const a=offset+.19*t+.074*(u-.5)*(.02+sin(t*PI*.75));
        const h=53+4*sin(offset*5)**2-21*Math.abs(offset)**4+2*sin(23*offset)+28*t;
        const [x,,z]=skull(h,a,luz);
        const r=-1+16*sin(t*PI*.72)+2*sin(5*i);
        return [x+r*sin(a),h,z+r*cos(a),.73+.36*sin(i*17)];
      });
    }
    for(const side of [-1,1])for(let i=0;i<16;i++){
      const phase=i*2.4+side,thick=i%4===0?2.7:.78;
      grid(3,34,(u,v)=>{
        const a=phase+v*(12+4*sin(i)),w=thick*(1-v*v)*sin(PI*(.12+.88*v));
        return [side*(65+8*sin(phase)+10*sin(PI*v)+5*sin(a)+w*(2*u-1)),
          42-v*(80+26*sin(phase*2)), -48+17*cos(phase)+8*cos(a)-13*v+w*sin(u*PI),
          .66+.32*sin(phase)+.3*sin(PI*u)];
      });
    }
  });
}

export function fitDriver(driver,image){
  const {body}=driver;
  body.traverse(o=>{
    if(!o.isSkinnedMesh)return;
    if(/^(Eyes|Brows|Lashes|hair_short|bandana)/.test(o.name))o.visible=false;
    if(o.name!=='BodyLow')return;
    // BodyLow also contains extremities. Keep those and cut inside the collar.
    const g=o.geometry=o.geometry.clone(),p=g.attributes.position,ids=[];
    for(let i=0;i<g.index.count;i+=3){
      const tri=g.index.array.subarray(i,i+3);
      if(tri.every(j=>p.getY(j)<1.39||Math.abs(p.getX(j))>.12))ids.push(...tri);
    }
    g.setIndex(ids);o.material.color.setHex(luz.skin);
  });
  const head=driver.head=new T.Group(),neck=new T.Group();
  const rig=buildFace(head,neck,luz,1);
  driver.pose=finish(head,rig.pose,image);
  wrapHair(head);
  flightSuit(body);
  const skeleton=body.getObjectByName('coverall').skeleton;
  for(const [name,part] of [['Head',head],['Neck',neck]]){
    const bone=body.getObjectByName('mixamorig'+name);
    part.position.set(0,1.537,.142);
    part.scale.setScalar(.001);
    part.applyMatrix4(skeleton.boneInverses[skeleton.bones.indexOf(bone)]);
    bone.add(part);
  }
  // The walking camera stays behind the driver. Put the central, occluded
  // part of the face last in the index buffer. The outline, ears and neck
  // stay intact. Restore all triangles before the inspection camera orbits.
  const face=head.getObjectByName('Relay sculpt').geometry;
  const p=face.attributes.position,back=[],front=[];
  for(let i=0;i<face.index.count;i+=3){
    const tri=face.index.array.subarray(i,i+3);
    const hidden=tri.every(j=>p.getZ(j)>-30&&Math.abs(p.getX(j))<51&&p.getY(j)>-75&&p.getY(j)<46);
    (hidden?front:back).push(...tri);
  }
  const count=back.length;
  face.setIndex(back.concat(front));
  const inserts=head.children.filter(o=>['Cornea','Lash line','Enamel','Palate'].includes(o.name)
    ||o.geometry?.type==='SphereGeometry');
  head.getObjectByName('Short crop').castShadow=true;
  let time=0;
  driver.animate=(dt,close)=>{
    face.setDrawRange(0,close?Infinity:count);
    for(const mesh of inserts)mesh.visible=close;
    time+=dt;
    const blink=1-T.MathUtils.smoothstep(Math.abs(time%4.4-2.55),.022,.124);
    driver.pose({blink,eyes:.15*sin(time*1.35),lift:-.045,smile:.056+.04*sin(time*1.9)});
  };
}
