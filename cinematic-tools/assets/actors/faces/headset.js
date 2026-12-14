import * as T from 'three';

// Sized to the new skull. Keep the boom clear of the lip line in profile.
export function headset(parent){
  const group=new T.Group();
  group.name='portrait_headset';
  parent.add(group);
  const rubber=new T.MeshStandardMaterial({color:0x15191e,roughness:.64});
  const alloy=new T.MeshStandardMaterial({color:0x667885,metalness:.62,roughness:.28});
  const panel=new T.MeshStandardMaterial({color:0x263444,metalness:.24,roughness:.36});
  const light=new T.MeshBasicMaterial({color:new T.Color(.09,1.45,1.9)});
  function add(geo,mat,x=0,y=0,z=0){
    const obj=new T.Mesh(geo,mat);
    obj.position.set(x,y,z);
    group.add(obj);
    return obj;
  }
  for(const side of [-1,1]){
    const cup=(x,r1,r2,d,mat)=>{
      const part=add(new T.CylinderGeometry(r1,r2,d,40),mat,side*x,-13,-89);
      part.rotation.z=-side*Math.PI/2;
      part.scale.x=1.15;
    };
    cup(82,31,29,18,rubber);
    cup(95,31,32,8,alloy);
    cup(101,27,31,6,panel);
    cup(104,22,22,1,rubber);
    cup(105,18,18,1,alloy);
    const ring=add(new T.TorusGeometry(23,1,8,48),light,105*side,-13,-89);
    ring.rotation.y=Math.PI/2;
    ring.scale.y=1.15;
  }
  const tube=(path,r,m)=>add(new T.TubeGeometry(new T.CatmullRomCurve3(
    path.map(x=>new T.Vector3(...x))),48,r,9,false),m);
  const band=[[-96,-4,-89],[-91,58,-94],[-60,108,-99],[0,130,-100],
    [60,108,-99],[91,58,-94],[96,-4,-89]];
  tube(band,5,panel).scale.z=1.07;
  tube(band,2.8,alloy);
  tube([[97,-24,-73],[96,-53,-41],[76,-72,2],[43,-75,24]],2.55,alloy);
  const mic=add(new T.SphereGeometry(7,24,12),rubber,40,-75,26);
  mic.scale.x=1.68;
  add(new T.SphereGeometry(1.75,16,8),light,43,-74,32.8);
  return group;
}
