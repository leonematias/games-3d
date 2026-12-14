import * as T from 'three';

// Materials are on a fresh GLB instance. Anchor weave and wear to the bind
// surface so the pattern travels with cloth even during large movements.
function cloth(material,alloy,panel){
  material.roughness=alloy ? .39:.73;
  material.metalness=alloy ? .5:.03;
  material.customProgramCacheKey=()=>[alloy,panel].join('/');
  material.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 clothPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nclothPoint=position;');
    shader.fragmentShader='varying vec3 clothPoint;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 fabric=clothPoint.xy+clothPoint.z*vec2(.53,.29);
      float grain=fract(sin(dot(floor(fabric*940.),vec2(7.13,53.29)))*3248.);
      float weave=sin(fabric.x*1690.)*sin(fabric.y*1670.);
      float filterCloth=1.-smoothstep(.0007,.003,length(fwidth(fabric)));
      float fold=sin(fabric.y*104.+sin(fabric.x*28.)*1.45+.41*sin(fabric.x*56.));
      float seam=smoothstep(.91,.999,cos(51.*fabric.x+.2*sin(24.*fabric.y)));
      float wear=.065*sin(48.*fabric.x+3.*sin(fabric.y*38.));
      diffuseColor.rgb*=1.+wear+filterCloth*(.22*weave+.26*(grain-.5))+
        ${alloy?'-.32*seam+.14*grain*filterCloth':'fold*.103-.19*seam+.21*seam*step(0.,sin(fabric.y*826.))'};
      ${panel?`
        float band=abs(abs(clothPoint.x)-.109-.032*sin(5.*clothPoint.y));
        float strap=1.-smoothstep(.018,.02,band);
        float stitch=step(.014,band)*step(.1,sin(800.*clothPoint.y));
        vec3 leather=vec3(.093,.049,.024)*(.87+wear+stitch*.94+.38*filterCloth*grain);
        diffuseColor.rgb=mix(diffuseColor.rgb,leather,strap);
      `:''}
    `);
  };
}

export function tailor(actor,role,deck,hand){
  const sea=['Captain','Lookout'].includes(role);
  actor.root.traverse(n=>{
    if(!n.isSkinnedMesh)return;
    const m=n.material;
    if(!sea&&/^skin_/.test(m.name)){
      const index=n.geometry.getAttribute('skinIndex');
      const bones=new Set();
      for(let i=0;i<index.count;i++)bones.add(n.skeleton.bones[index.getX(i)].name);
      if([...bones].some(b=>b.includes('Hand'))){m.color.set(0x191e29);m.map=null;}
    }
    if(n.name==='gloves'){m.color.set(0x191e29);m.map=null;}
    if(!/shirt_loose|scarf|armor|coverall|hat|helmet|bandana/.test(m.name))return;
    const alloy=/armor|helmet/.test(m.name);
    if(alloy)m.color.set(0x91a0ae);
    if(n.name==='shirt_loose')m.color.set(role==='Captain'?0xa87b4b:0xe6d6c0);
    if(n.name==='helmet_sci_visor')m.color.set(0x637d91);
    cloth(m,alloy,/shirt_loose|coverall$/.test(m.name));
  });
  const cuff=new T.Group();
  deck.add(cuff);
  for(const [y,r,h,color] of [[0,.054,.092,sea?0x58321e:0x24374c],[-.03,.056,.006,0xac783d],[.025,.056,.005,0xb69055]]){
    const m=new T.MeshStandardMaterial({color,roughness:.61,metalness:sea ? .12:.44});
    const band=new T.Mesh(new T.CylinderGeometry(r,r+.004,h,32),m);
    band.position.y=y;
    cuff.add(band);
  }
  return ()=>{
    const wrist=actor.sockets[hand];
    const pos=o=>deck.worldToLocal(o.getWorldPosition(new T.Vector3()));
    const joint=pos(wrist),axis=pos(wrist.parent).sub(joint).normalize();
    cuff.position.copy(joint).addScaledVector(axis,.017);
    cuff.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),axis);
  };
}
