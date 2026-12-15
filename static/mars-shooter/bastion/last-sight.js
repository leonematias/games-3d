import * as T from 'three';

// The camera rides just above a skitter's mouth. Curved chitin, palps and
// serrations share the live light from the fire front.
export function lastSight(camera,terrain){
  const head=new T.Group();head.name='Skitter eyes';camera.add(head);head.visible=false;
  const shell=new T.MeshStandardMaterial({color:0x38242a,metalness:.36,roughness:.28,side:T.DoubleSide});
  const tooth=new T.MeshStandardMaterial({color:0x95603d,metalness:.23,roughness:.41,side:T.DoubleSide});
  const hinge=new T.MeshStandardMaterial({color:0xa84315,roughness:.46,emissive:0x340600});
  function horn(group,mat,points){
    const path=new T.CatmullRomCurve3(points.map(([x,y,z])=>new T.Vector3(x,y,z)));
    const geo=new T.TubeGeometry(path,28,1,10,false),v=geo.attributes.position;
    const p=new T.Vector3();
    for(let i=0;i<=28;i++){
      const u=i/28,c=path.getPointAt(u),k=u*(points.length-1),j=Math.min(points.length-2,Math.floor(k));
      const r=T.MathUtils.lerp(points[j][3],points[j+1][3],k-j);
      for(let a=0;a<=10;a++){
        const index=i*11+a;
        p.fromBufferAttribute(v,index).sub(c).multiplyScalar(r*(1+.046*Math.sin(i*1.87)));
        p.x*=.68;p.add(c);v.setXYZ(index,p.x,p.y,p.z);
      }
    }
    geo.computeVertexNormals();group.add(new T.Mesh(geo,mat));
  }
  const sides=[-1,1].map(sign=>{
    const jaw=new T.Group(),palp=new T.Group();head.add(jaw,palp);
    jaw.scale.x=palp.scale.x=sign;
    horn(jaw,shell,[[.22,-.22,-.17,.092],[.33,-.165,-.365,.058],[.35,-.107,-.52,.046],[.29,-.058,-.66,.028],[.168,-.036,-.746,.001]]);
    horn(jaw,hinge,[[.215,-.185,-.18,.022],[.315,-.121,-.38,.013],[.35,-.065,-.5,.01],[.317,-.049,-.6,.001]]);
    for(let k=0;k<4;k++){
      const z=-.388-.063*k,y=-.166+k*.029,x=.32-.008*k;
      horn(jaw,tooth,[[x,y,z,.023],[x-.037,y+.006,z-.04,.015],[x-.096+.014*k,y+.032,z-.105,.001]]);
    }
    horn(palp,shell,[[.16,-.16,-.14,.037],[.17,-.117,-.29,.024],[.105,-.138,-.389,.02],[.097,-.09,-.51,.001]]);
    horn(palp,shell,[[.28,.18,-.145,.031],[.37,.19,-.356,.015],[.34,.24,-.69,.008],[.21,.32,-.96,.002]]);
    return {sign,jaw,palp};
  });
  // Fragments expand from the vanishing point, crossing the lens just
  // ahead of the dust. Their staggered trajectories end behind the eyes.
  const shards=new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial(),184);
  const shard=new T.Object3D(),ash=new T.Color(.025,.009,.004),spark=new T.Color(5.2,1.4,.076);
  for(let i=0;i<shards.count;i++)shards.setColorAt(i,i%3?ash:spark);
  shards.frustumCulled=false;head.add(shards);
  return function perform(age,frame){
    head.visible=age>=1.42&&age<3.35;
    if(!head.visible)return;
    const t=age-1.42,beat=t*14,k=T.MathUtils.smoothstep(age,2.84,3.29);
    const x=7+.086*Math.sin(beat),z=43-t*2.5+k*2.8,y=terrain.heightAt(x,z)+.89+.067*Math.sin(beat*2);
    const tilt=T.MathUtils.smoothstep(age,1.65,2.68);
    frame([x,y+k*1.8,z],[x*.36+.4*Math.sin(beat),y+2.3+tilt*3.8+k*12,18],76+k*12,.032*Math.sin(beat)+k*k*.68);
    head.scale.x=Math.min(1,camera.aspect/1.54);
    for(let i=0;i<shards.count;i++){
      const u=(age-2.41)-(i*37%179)*.0023;
      const a=i*2.4,r=.3+(i*71%113)*.041;
      const d=(i%3?.034:.012)*(1+.42*Math.sin(i));
      shard.position.set(Math.cos(a)*r,Math.sin(a)*r+2*u-1.8*u*u,-18+u*28);
      shard.rotation.set(i+u*4,i*.31+u*5,a);
      shard.scale.set(d,d*.55,i%3?d*1.45:d*8);shard.updateMatrix();
      shards.setMatrixAt(i,shard.matrix);
    }
    shards.instanceMatrix.needsUpdate=true;
    for(const {sign,jaw,palp} of sides){
      jaw.rotation.y=sign*(.065*Math.sin(beat*.57+sign*.28)+.10*tilt-.41*k);
      jaw.rotation.x=.028*Math.cos(beat+sign)+k*.23;
      palp.rotation.z=sign*(.09*Math.sin(beat*1.4+sign)+.18*k);
      palp.rotation.y=sign*.073*Math.sin(beat);
    }
  };
}
