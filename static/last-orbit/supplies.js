import * as T from 'three';

// Bolt each case to its local walking plane. A visit lasts until the pilot
// moves clear, so standing here and firing cannot feed an endless magazine.
export function ammoCases(kit,mounts){
  const {scene,assembly,solid,label,dark,black,pale,gold,bright}=kit;
  const enamel=new T.MeshStandardMaterial({color:0x147967,metalness:.36,roughness:.46});
  const light=bright(0x62ffbf);
  return mounts.map(([x,y,z,nx=0,ny=1])=>{
    const frame=new T.Group(),{box,finish}=assembly(frame);
    const normal=new T.Vector3(nx,ny,0);
    frame.rotation.z=Math.atan2(-nx,ny);
    frame.position.set(x,y,z);scene.add(frame);
    box(0,.45,0,1.54,.84,.91,enamel);
    for(const h of [.08,.82])box(0,h,0,1.63,.14,1,dark);
    box(0,.92,0,1.56,.07,.95,light);
    for(const s of [-1,1]){
      box(.64*s,.5,0,.13,.97,1.02,pale);
      box(.64*s,.54,0,.15,.26,1.05,gold);
      box(0,.47,s*.46,1.1,.49,.04,black);
      frame.add(label('AMMO',0,.46,s*.485,1.04,.32,s<0?Math.PI:0,'#7effc8'));
      box(.78*s,.45,0,.05,.44,.7,black);
      for(let i=-1;i<=1;i++)box(.81*s,.46,i*.16,.02,.3,.085,light);
    }
    box(0,.964,0,1.07,.03,.79,black);
    frame.add(label('AMMO',0,.988,0,1,.35,0,'#7effc8',-Math.PI/2));
    finish();
    const p=frame.position.clone().addScaledVector(normal,.5);
    const b=solid(...p,nx?1:1.64,nx?1.64:1,1.05,null,'supply');
    return {p,b,frame,visited:false};
  });
}
