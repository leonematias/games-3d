import * as T from 'three';
import {clone as cloneRig} from '../castle-siege/vendor/SkeletonUtils.js';

export function wheelPose(){
  const shoulder=new T.Vector3(),elbow=new T.Vector3(),wrist=new T.Vector3(),reach=new T.Vector3(),bend=new T.Vector3();
  const desired=new T.Vector3(),from=new T.Vector3(),towards=new T.Vector3(),turnJoint=new T.Quaternion(),parentRotation=new T.Quaternion();
  function aim(bone,tip,target,amount){
    bone.getWorldPosition(shoulder);tip.getWorldPosition(from).sub(shoulder).normalize();
    towards.copy(target).sub(shoulder).normalize();turnJoint.setFromUnitVectors(from,towards);
    bone.getWorldQuaternion(parentRotation);turnJoint.multiply(parentRotation);
    bone.parent.getWorldQuaternion(parentRotation).invert();turnJoint.premultiply(parentRotation);
    bone.quaternion.slerp(turnJoint,amount);bone.updateWorldMatrix(false,true);
  }
  function reachWheel(arm,target,weight,pole){
    const [upper,lower,palm]=arm;
    upper.getWorldPosition(shoulder);lower.getWorldPosition(elbow);palm.getWorldPosition(wrist);
    const upperLength=shoulder.distanceTo(elbow),lowerLength=elbow.distanceTo(wrist);
    reach.copy(target).sub(shoulder);const d=Math.min(reach.length(),upperLength+lowerLength-.0001);reach.normalize();
    const along=(d*d+upperLength*upperLength-lowerLength*lowerLength)/(2*d);
    if(pole)bend.copy(pole);else bend.copy(elbow).sub(shoulder);
    bend.addScaledVector(reach,-bend.dot(reach)).normalize();
    desired.copy(shoulder).addScaledVector(reach,along).addScaledVector(bend,Math.sqrt(Math.max(0,upperLength*upperLength-along*along)));
    aim(upper,lower,desired,weight);aim(lower,palm,target,weight);
  }
  return {reachWheel,aim};
}

// All anchors are at the crown. The feet and hidden lower body are omitted.
export const seatAnchor={
  sedan:[-.437,1.435,-.42],cab:[-.426,1.46,-.39],hatch:[-.412,1.375,-.30],suv:[-.443,1.516,-.364],
  van:[-.467,1.507,-.505],courier:[-.46,1.815,-1.255],bus:[-.575,1.80,-4.79],
  parcel:[-.38,1.45,-.21],marina:[-.38,1.37,-.19],meridian:[-.38,1.41,-.20]
};
const rimY=-.415,rimZ=-.395;
export function steering(type){
  const [x,y,z]=seatAnchor[type],g=new T.Group();
  const leather=new T.MeshStandardMaterial({color:0x373936,roughness:.72});
  g.add(new T.Mesh(new T.TorusGeometry(.154,.016,6,24),leather));
  const spokes=new T.Mesh(new T.BoxGeometry(.29,.04,.045),leather);
  const hub=new T.Mesh(new T.BoxGeometry(.12,.08,.11),leather);
  g.add(spokes,hub);g.rotation.x=-.32;g.position.set(x,y+rimY,z+rimZ);
  return g;
}

// Bake the already-loaded residents once. Keep facial landmarks at high
// precision, clustering vertices more aggressively on clothes and hands.
export function cabinPeople(rigs){
  const paint=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  const riderPaint=paint.clone();
  // An instance tint changes only the outfit, preserving the rider's skin and hair.
  riderPaint.onBeforeCompile=shader=>{
    shader.vertexShader='attribute float outfit;\n'+shader.vertexShader.replace('#include <color_vertex>',
      '#include <color_vertex>\n vColor.rgb=mix(color.rgb,vColor.rgb,outfit);');
  };
  const {reachWheel,aim}=wheelPose();
  function bake(src,id,driving,wheelY=rimY){
    const root=cloneRig(src.scene),clip=src.animations.find(a=>a.name==='sit_idle')??rigs[1].animations.find(a=>a.name==='sit_idle');
    const mixer=new T.AnimationMixer(root);mixer.clipAction(clip).play();mixer.setTime(.26);
    const frame=new T.Group();frame.add(root);frame.rotation.y=Math.PI;frame.updateMatrixWorld(true);
    const bone=n=>root.getObjectByName('mixamorig'+n);
    const anchor=bone('Head').getWorldPosition(new T.Vector3()),v=new T.Vector3();
    const pieces=[];
    root.traverse(o=>{
      if(driving&&o.name==='bandana')return;
      if(o.isSkinnedMesh&&!/toolbox|wrench|clipboard|boots|sneakers/.test(o.name))pieces.push(o);
    });
    for(const o of pieces)if(/hair|cap|bandana|BodyLow/.test(o.name)){
      for(let i=0;i<o.geometry.attributes.position.count;i++)
        anchor.y=Math.max(anchor.y,o.getVertexPosition(i,v).applyMatrix4(o.matrixWorld).y);
    }
    if(driving)for(const [side,s] of [['Left',-1],['Right',1]]){
      const joints=['Arm','ForeArm','Hand'].map(j=>bone(side+j));
      const wrist=anchor.clone().add(new T.Vector3(.169*s,wheelY-.021,rimZ+.081));
      reachWheel(joints,wrist,1,new T.Vector3(.28*s,-1,0));
      const tip=bone(side+'HandMiddle1');
      if(tip){
        aim(joints[2],tip,anchor.clone().add(new T.Vector3(.172*s,wheelY+.022,rimZ-.009)),1);
        // Curl the fingers around the outer edge rather than through the rim.
        for(const name of ['Index','Middle','Ring','Pinky']){
          const [a,b,c]=[1,2,3].map(i=>bone(side+'Hand'+name+i));
          if(!a||!b||!c)continue;
          aim(a,b,a.getWorldPosition(v).add(new T.Vector3(-s*.67,.05,-.74)),.83);
          aim(b,c,b.getWorldPosition(v).add(new T.Vector3(-s*.83,-.26,.50)),.86);
        }
      }
    }
    const positions=[],colors=[],indices=[],outfits=[];
    for(const o of pieces){
      const g=o.geometry,n=o.name,merged=new Map(),ids=[];
      const outfit=/^(jacket|hoodie|coverall)$/.test(n);
      const tint=outfit?(driving?['#bb7246','#317875','#385575'][id]:'#ffffff'):
        n==='hair_long_wavy'?'#733c2a':null;
      const base=tint?new T.Color(tint):o.material.color,vc=g.attributes.color;
      for(let i=0;i<g.attributes.position.count;i++){
        o.getVertexPosition(i,v).applyMatrix4(o.matrixWorld).sub(anchor);
        if(v.y<-.84){ids.push(-1);continue;}
        const precision=/Brows|Eyes|Lashes/.test(n)?2500:v.y>-.28?118:driving&&v.z<-.28&&v.y>-.72?130:32;
        const key=[precision,Math.round(v.x*precision),Math.round(v.y*precision),Math.round(v.z*precision)].join('/');
        if(!merged.has(key)){
          merged.set(key,positions.length/3);
          positions.push(v.x,v.y,v.z);
          if(!driving)outfits.push(Number(outfit));
          colors.push(base.r*(vc?.getX(i)??1),base.g*(vc?.getY(i)??1),base.b*(vc?.getZ(i)??1));
        }
        ids.push(merged.get(key));
      }
      const ix=g.index?.array,at=i=>ids[ix?ix[i]:i];
      for(let i=0;i<(ix?.length??ids.length);i+=3){
        const a=at(i),b=at(i+1),c=at(i+2);
        if(Math.min(a,b,c)>=0&&a!==b&&a!==c&&b!==c)indices.push(a,b,c);
      }
    }
    const g=new T.BufferGeometry();g.setIndex(indices);
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();
    mixer.stopAllAction();mixer.uncacheRoot(root);
    if(!driving)g.setAttribute('outfit',new T.Float32BufferAttribute(outfits,1));
    const person=new T.Mesh(g,driving?paint:riderPaint);person.name=(driving?'Driver ':'Rider ')+id;
    return person;
  }
  return {operator:bake(rigs[2],2,true,-.595),drivers:rigs.map((src,i)=>bake(src,i,true)),riders:rigs.map((src,i)=>bake(src,i,false))};
}
