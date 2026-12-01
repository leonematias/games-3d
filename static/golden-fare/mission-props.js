import * as T from 'three';

// The tour cases wait on the pavement outside their collection bays.
export function missionProps(scene){
  const cube=new T.BoxGeometry(1,1,1),wheel=new T.CylinderGeometry(.085,.085,.06,10);
  const metal=new T.MeshStandardMaterial({color:0xb6b8ab,metalness:.7,roughness:.32});
  const rubber=new T.MeshStandardMaterial({color:0x252522,roughness:.92});
  function part(parent,geometry,material,x,y,z,w=1,h=1,d=1){
    const mesh=new T.Mesh(geometry,material);
    mesh.position.set(x,y,z);mesh.scale.set(w,h,d);mesh.castShadow=true;mesh.receiveShadow=true;
    parent.add(mesh);return mesh;
  }
  function tourCase(w,h,d,color,lettering){
    const group=new T.Group();
    const wood=new T.MeshStandardMaterial({color,roughness:.65});
    part(group,cube,wood,0,.18+h/2,0,w,h,d);
    for(const y of [.20,h*.75+.18,h+.16])part(group,cube,metal,0,y,0,w+.03,.036,d+.03);
    for(const x of [-1,1])for(const z of [-1,1]){
      part(group,cube,metal,x*(w/2-.02),.18+h/2,z*(d/2-.02),.052,h,.052);
      part(group,wheel,rubber,x*w*.39,.085,z*d*.34).rotation.z=Math.PI/2;
    }
    const canvas=document.createElement('canvas');canvas.width=256;canvas.height=64;
    const ctx=canvas.getContext('2d');ctx.fillStyle='#ebe4cd';ctx.fillRect(0,0,256,64);
    ctx.fillStyle='#282f2d';ctx.font='bold 28px monospace';ctx.textAlign='center';ctx.fillText(lettering,128,42);
    const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
    const tag=new T.MeshLambertMaterial({map});
    for(const side of [-1,1]){
      const label=part(group,new T.PlaneGeometry(w*.73,w*.18),tag,0,.18+h*.55,side*(d/2+.004));
      label.rotation.y=side>0?0:Math.PI;
      for(const x of [-w*.31,w*.31])part(group,cube,metal,x,.18+h*.74,side*(d/2+.018),.09,.15,.035);
    }
    scene.add(group);group.visible=false;return group;
  }
  const trunk=tourCase(1.28,1.05,.70,0x455747,'WARDROBE');
  const reel=tourCase(.85,.50,.48,0x735448,'MASTER 01');
  const mast=new T.Group(),housing=new T.MeshStandardMaterial({color:0x344949});
  part(mast,cube,metal,0,1.65,0,.09,3.3,.09);
  part(mast,cube,housing,0,2.12,0,.52,.76,.4);
  part(mast,cube,new T.MeshBasicMaterial({color:0xffd56c}),0,2.18,.204,.31,.12,.018);
  for(const y of [2.72,3.02,3.32])part(mast,cube,metal,0,y,0,.60,.035,.04);
  scene.add(mast);mast.visible=false;
  return function show(fare,stop){
    trunk.visible=stop===fare.via&&fare.skill==='clock';
    reel.visible=stop===fare.via&&fare.skill==='finale';
    mast.visible=!!stop.rolling;
    if(trunk.visible)trunk.position.set(stop.x,.24,stop.z+4.5);
    if(reel.visible){reel.position.set(stop.x+4.7,.24,stop.z);reel.rotation.y=-Math.PI/2;}
    if(mast.visible)mast.position.set(stop.x+10,.24,stop.z);
  };
}
