import * as T from 'three';
import {GLTFLoader} from '../castle-siege/vendor/GLTFLoader.js';
import {trawler,waterShade} from './harbor-boats.js';
import {library} from './city.js';
import {DOWNTOWN_Z} from './streets.js';

export function workingBasin(scene,b){
  const root=new T.Group();root.name='Western fish basin';scene.add(root);
  const Z=DOWNTOWN_Z;
  // Service road and loading aprons connect the four sheds to the pier heads.
  b.part(-168,-.058,Z+8,6.8,.07,251,'#716f67');
  for(const [offset,x,span] of [[-82,-194,47],[-36,-192,42],[18,-193,47],[63,-189,41]]){
    b.part(x,-.054,Z+offset,span,.077,18.6,'#908d7f');
    for(const side of [-1,1]){
      const px=x+side*(span/2-.28);
      b.part(px,.16,Z+offset,.52,.55,17.9,'#a29d8b');
    }
    for(const n of [-1,0,1])b.part(-177,.008,Z+offset+n*3.25,6.4,.014,.097,'#bdaf85');
  }
  for(const [x,offset,length] of [[-215,-89,28],[-214,-42,24],[-213,6,19],[-211,51,26]]){
    const z=Z+offset;
    b.part(x-length/2,-.30,z,length,.71,4.0,'#807c69');
    for(let d=2;d<length;d+=4.6){
      for(const side of [-1,1]){
        b.part(x-d,-.89,z+side*1.59,.42,2.68,.42,'#585a4f',0,{g:b.cylinder});
        b.part(x-d,.13,z+side*1.61,.43,.23,.43,'#989382',0,{g:b.cylinder});
        if(d%2<1)b.part(x-d,-.40,z+side*2.07,.62,.89,.15,'#343c3a');
      }
    }
    b.part(x-2.0,.83,z, .21,1.59,.21,'#8c8873',0,{g:b.cylinder});
  }
  // Dunnage and covered fish crates are stacked in short runs beside loading doors.
  for(const [i,offset] of [-83,-37,17,65].entries())for(let j=0;j<5;j++){
    const x=-191+(j%3)*3.25,z=Z+offset+Math.floor(j/3)*1.64;
    b.part(x,.12,z,2.95,.24,1.31,'#827258');
    const h=.56+((i+j)%3)*.48;
    b.part(x,.25+h/2,z,2.79,h,1.21,['#7b8982','#8d735e','#8c8873','#637b7a'][(i+j)%4]);
    for(const dx of [-.81,.81])b.part(x+dx,.27+h,z,.072,.04,1.24,'#c6bd9e');
  }
  // Two older masonry halls retain north-light roof monitors between the metal sheds.
  for(const [i,z] of [-58,39].entries()){
    const x=-184,ground=Z+z,len=i?23.4:27.7;
    b.part(x,2.64,ground,13.6,5.38,len,i?'#95806d':'#986f58');
    b.part(x,5.41,ground,14.0,.29,len+.32,'#9b9b8c');
    for(let k=-1;k<=1;k++){
      b.part(x,6.08,ground+k*len*.29,12.05,1.24,3.62,'#577371');
      b.part(x,6.77,ground+k*len*.29,12.6,.23,4.04,'#818c86');
    }
    for(const side of [-1,1])for(let j=-2;j<=2;j++){
      const xx=x+side*6.86,zz=ground+j*len*.17;
      b.part(xx,2.68,zz,.16,4.85,3.28,'#745e4c');
      b.part(xx+side*.10,2.33,zz,.09,3.86,2.79,j%2?'#5c6e66':'#68665a');
      for(const y of [1.8,2.3,2.8,3.3])b.part(xx+side*.16,y,zz,.06,.06,2.72,'#82857a');
      b.part(xx+side*.15,4.82,zz,.39,.25,3.46,'#b4a089');
    }
  }
  const boats=[];
  function scaled(template,span,x,y,z,yaw,name){
    const model=template.clone(true);
    const box=new T.Box3().setFromObject(model),size=box.getSize(new T.Vector3()),center=box.getCenter(new T.Vector3());
    const scale=span/Math.max(size.x,size.z);
    model.scale.setScalar(scale);model.position.set(-center.x*scale,-box.min.y*scale,-center.z*scale);
    const group=new T.Group();group.add(model);root.add(group);group.name=name;
    group.position.set(x,y,z);group.rotation.y=yaw;
    model.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});return group;
  }
  const ready=Promise.all([library('Industry/PortWarehouse'),library('Industry/HarbourCrane'),
    new GLTFLoader().loadAsync('/games-3d/static/golden-fare/assets/harbor-tug.glb')])
    .then(([shed,crane,tug])=>{
      const sheds=[[-186,-102,29],[-184,-10,32],[-179,82,24]];
      for(const [i,[x,z,span]] of sheds.entries())scaled(shed,span,x,-.07,Z+z,(i%2?-.5:.5)*Math.PI,'Cold store '+(i+1));
      for(const [x,z,yaw,span] of [[-207,-75,-Math.PI/2,12.8],[-207,23,-1.42,10.1]])
        scaled(crane,span,x,-.08,Z+z,yaw,'Quayside gantry');
      // The trawlers' long axis runs along X, parallel to the finger piers.
      for(const [i,[x,z,size,yaw]] of [[-228,-84,15.9,Math.PI],[-225,10.6,13.3,0]].entries()){
        const hull=trawler(i);waterShade(hull,10.2,3.05);
        hull.name='Moored fishing boat';hull.scale.setScalar(size/10.53);
        hull.position.set(x,-1.8,Z+z);hull.rotation.y=yaw;
        hull.userData.waterline=-1.8;root.add(hull);boats.push(hull);
      }
      for(const [x,z,size,heading] of [[-231,-48,23.3,0],[-229,57,20.5,Math.PI]]){
        const hull=scaled(tug.scene,size,x,-3.72,Z+z,heading,'Harbor tug');waterShade(hull,size,size*.32);hull.userData.waterline=-3.72;boats.push(hull);
      }
    });
  return {ready,update(time,cab){
    root.visible=Math.abs(cab.z-Z)<360;
    if(root.visible)boats.forEach((hull,i)=>{hull.position.y=hull.userData.waterline+.045*Math.sin(time*.78+i);hull.rotation.z=.012*Math.sin(time*.61+i*1.7);});
  }};
}
