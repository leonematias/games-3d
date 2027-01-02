import * as T from 'three';
import {sheet} from '../relay/sculpt.js';

// Bisect long garment edges. All triangles sharing an edge use the same new
// vertex, with its four strongest influences taken from both endpoints.
function tailor(mesh){
  const source=mesh.geometry,{position,skinIndex,skinWeight,uv}=source.attributes;
  const points=Array.from(position.array),tex=Array.from(uv.array);
  const joints=Array.from(skinIndex.array),weights=Array.from(skinWeight.array);
  const cache=new Map(),indices=[],delta=new T.Vector3(),p=new T.Vector3();
  function middle(a,b){
    const key=Math.min(a,b)*position.count+Math.max(a,b);
    if(cache.has(key))return cache.get(key);
    p.fromBufferAttribute(position,a);
    delta.fromBufferAttribute(position,b).sub(p);
    if(delta.lengthSq()<.039**2)return -1;
    const id=points.length/3;
    cache.set(key,id);
    points.push(...p.addScaledVector(delta,.5).toArray());
    tex.push((uv.getX(a)+uv.getX(b))/2,(uv.getY(a)+uv.getY(b))/2);
    const influence=new Map();
    for(const i of [a,b])for(let k=4*i;k<4*i+4;k++)
      influence.set(joints[k],(influence.get(joints[k])||0)+weights[k]);
    const best=[...influence].sort((a,b)=>b[1]-a[1]).slice(0,4);
    const total=best.reduce((n,[,w])=>n+w,0);
    for(let i=0;i<4;i++){
      joints.push(best[i]?.[0]||0);weights.push((best[i]?.[1]||0)/total);
    }
    return id;
  }
  function split(a,b,c,ab,bc,ca){
    if(ab<0&&bc<0&&ca<0)indices.push(a,b,c);
    else if(ab<0||bc<0&&ca>=0)split(b,c,a,bc,ca,ab);
    else if(bc<0)indices.push(a,ab,c,ab,b,c);
    else if(ca<0)indices.push(a,ab,c,ab,bc,c,ab,b,bc);
    else indices.push(a,ab,ca,ab,b,bc,ca,bc,c,ab,bc,ca);
  }
  const ids=source.index.array;
  for(let i=0;i<ids.length;i+=3){
    const [a,b,c]=ids.subarray(i,i+3);
    split(a,b,c,middle(a,b),middle(b,c),middle(c,a));
  }
  const g=mesh.geometry=new T.BufferGeometry();
  g.setIndex(indices);
  g.setAttribute('skinIndex',new T.Uint16BufferAttribute(joints,4));
  g.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
  g.setAttribute('uv',new T.Float32BufferAttribute(tex,2));
  const pos=new T.Float32BufferAttribute(points,3);
  g.setAttribute('position',pos);
  const bell=x=>Math.exp(-x*x);
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i),a=Math.abs(x);
    const arm=a>.22&&y>.96,leg=y<.76;
    const radius=arm?bell((a-.34)/.09):leg?bell((y-.46)/.13)+bell((y-.22)/.08):bell((y-1.05)/.12);
    const fold=Math.sin(86*y+31*a+15*z)+.47*Math.sin(147*y-45*z);
    const fullness=(arm||leg ? .07 : .04)+radius*(.065+.074*fold);
    const axis=leg ? .205-.15*y:arm ? .32+.72*(1.11-y):0;
    const depth=arm?.03+.9*(1.18-y):.032;
    pos.setXYZ(i,x+Math.sign(x)*(a-axis)*fullness,y,z+(z-depth)*fullness);
  }
  g.computeVertexNormals();
}

function insignia(){
  const c=document.createElement('canvas');c.width=512;c.height=224;
  const ctx=c.getContext('2d');
  ctx.fillStyle='#112637';ctx.fillRect(0,0,512,224);
  ctx.strokeStyle='#8da6a7';ctx.lineWidth=5;ctx.setLineDash([8,5]);ctx.strokeRect(9,9,494,206);
  ctx.textAlign='center';ctx.fillStyle='#ffe4a1';ctx.font='italic 900 113px Arial';
  ctx.fillText('TAXI',256,122);
  ctx.fillStyle='#e89834';
  for(let i=0;i<20;i++)ctx.fillRect(36+i*22,144+i%2*22,22,22);
  const decal=new T.CanvasTexture(c);decal.colorSpace=T.SRGBColorSpace;
  return decal;
}

// Apply fabric panels in undeformed body coordinates so seams move with
// the skinned surface even across the original GLB's mirrored UV islands.
function panel(mesh,pattern){
  const mat=mesh.material;
  mat.color.setHex(0x356882);mat.roughness=.83;
  mat.customProgramCacheKey=()=>mesh.name+'-luz';
  const decal=mesh.name==='coverall'?insignia():null;
  const lighting=mat.onBeforeCompile;
  mat.onBeforeCompile=s=>{
    lighting(s);
    s.uniforms.badge={value:decal};
    s.vertexShader='varying vec3 suit;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n suit=position;');
    s.fragmentShader='varying vec3 suit;uniform sampler2D badge;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      float x=abs(suit.x), y=suit.y, z=suit.z;
      vec3 dark=vec3(.012,.029,.046), gold=vec3(.87,.35,.046), pale=vec3(.82,.77,.56);
      vec3 cloth=diffuseColor.rgb;
      ${pattern}
      float thread=sin(2350.*(suit.x+y+z))*sin(1920.*(y-z));
      diffuseColor.rgb=cloth*(1.+.08*thread*(1.-smoothstep(.001,.003,fwidth(y))));
      #include <color_fragment>
    `);
  };
}

export function flightSuit(body){
  const suit=body.getObjectByName('coverall');
  tailor(suit);
  panel(suit,`
    bool sleeve=x>.212&&y>.96;
    float shoulder=y+.28*x;
    float band=y-.73*x;
    float seam=abs(x-.105-.22*(y-1.14));
    if(sleeve){
      if(band<.92)cloth=dark*1.6;
      if(abs(band-.997)<.025||abs(band-.742)<.012)cloth=gold;
      if(abs(band-.946)<.007)cloth=pale;
      if(band<.69)cloth=dark;
    }else if(y>.82){
      if(shoulder>1.318||seam<.005&&y>.975)cloth=dark;
      if(seam<.002&&y>1.02&&shoulder<1.28)cloth*=2.2;
      if(abs(shoulder-1.314)<.009)cloth=gold;
      if(abs(shoulder-1.291)<.003)cloth=pale;
      if(z>0.&&x<.022&&y>.97)cloth=dark;
      if(z>0.&&x<.008&&y>1.)cloth=mix(dark,pale*.4,step(.2,sin(y*1260.)));

      if(z>0.&&suit.x<-.044&&x<.129&&abs(y-1.239)<.014)cloth=gold;
      if(z<0.&&x<.105&&abs(y-1.217)<.046)
        cloth=texture2D(badge,vec2(.5-suit.x/.21,.5+(y-1.217)/.092)).rgb;
      if(abs(y-.986)<.032)cloth=dark*(1.+.25*step(.028,abs(y-.986)));
      if(z>0.&&x<.034&&abs(y-.986)<.024)cloth=abs(y-.986)<.015&&x<.024?dark:gold;
    }else{
      float leg=abs(x-.141+.15*(y-.45));
      if(leg>.062||y<.245)cloth=dark*1.6;
      float pad=length(vec2(leg*1.23,y-.456));
      if(pad<.083&&z>.05)cloth=dark*(1.+.5*smoothstep(.1,.8,sin(345.*y)));
      if(abs(y-.231)<.009)cloth=gold;
    }
  `);
  panel(body.getObjectByName('gloves'),`
    cloth=dark*(1.4+.38*sin(185.*z));
    if(z<.179)cloth=gold;
    if(z>.29)cloth=dark;
  `);
  for(const name of ['work_boots','work_boots_sole'])panel(body.getObjectByName(name),`
    cloth=dark*(1.15+.44*sin(y*186.));
    if(y<.042||z>.146)cloth=dark*.55;
    if(abs(y-.149)<.006)cloth=gold;
  `);
  const zip=body.getObjectByName('coverall_zip');
  zip.visible=false; // The binding and teeth now follow the deformed coverall.
  const collar=new T.Group();
  const canvas=new T.MeshStandardMaterial({color:0x183044,roughness:.88,side:T.DoubleSide,vertexColors:true});
  sheet(collar,'Stand collar',canvas,grid=>{
    grid(44,10,(u,v)=>{
      const a=.15+u*(Math.PI*2-.3),c=Math.cos(a),r=.092-.028*v+.003*Math.sin(v*9);
      const edge=T.MathUtils.smoothstep(v,.78,.9);
      return [r*Math.sin(a),1.363+v*.069-.025*c-.031*Math.max(0,c)**8,
        .026+c*r*1.07,1+edge*2,1+edge,1+edge*.42];
    });
  });
  const spine=body.getObjectByName('mixamorigSpine2'),s=suit.skeleton;
  collar.applyMatrix4(s.boneInverses[s.bones.indexOf(spine)]);
  spine.add(collar);
}
