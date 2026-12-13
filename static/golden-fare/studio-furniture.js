import * as T from 'three';
import {coastalModel} from './coastal-model.js';
import {roomCenter} from './lantern-key.js';

// Props from the arcade mesh library. Widths are in metres and include their physical footprint.
const decor={
  radio:['Bookshelf','Boombox','VintageTv','ClassicSofa','Ukulele','OfficeDesk','CassettePlayer','LoungeChair','VintageTv'],
  wardrobe:['HandTruck','Bookshelf','OrnateMirror','OfficeDesk','OrnateMirror','HandTruck','Bookshelf','ClassicSofa','LoungeChair'],
  foley:['HandTruck','Boombox','CassettePlayer','HandTruck','Ukulele','OfficeDesk','LoungeChair','ClassicSofa','Bookshelf'],
  pictures:['VintageTv','HandTruck','LoungeChair','OfficeDesk','Chalkboard','Chalkboard','HandTruck','ClassicSofa','Bookshelf'],
  archive:['OfficeDesk','VintageTv','HandTruck','OfficeDesk','Bookshelf','CassettePlayer','HandTruck','LoungeChair','OfficeDesk']
};
const widths={ClassicSofa:2.25,Bookshelf:2.2,OfficeDesk:2.05,OrnateMirror:1.28,LoungeChair:.96,Chalkboard:1.12,
  VintageTv:.95,CassettePlayer:.26,Boombox:.66,Ukulele:.31,HandTruck:.63};
const tableProps=new Set(['VintageTv','CassettePlayer','Boombox','Ukulele']);
let library;
export function furnishStudio(scene,site,tools,obstacles,hidden){
  const collection=new T.Group();collection.name='Studio furnishings';scene.add(collection);
  const furniture=[];
  let previousX,previousZ;
  function setView(eye){
    if(previousX===eye.x&&previousZ===eye.z)return;
    previousX=eye.x;previousZ=eye.z;
    for(const slot of furniture){
      slot.prop.visible=!hidden(eye,slot);
    }
  }
  let unloaded=false;
  const slots=decor[site.id].map((name,i)=>{
    const {x,z}=roomCenter(i),table=tableProps.has(name),width=widths[name];
    const spot={name,x:x+(i===7?-4.5:(i%2?4.3:-4.3)),z:z+3.6,width,base:table?.89:0};
    if(table){
      tools.block(spot.x,.84,spot.z,1.65,.10,1.03,'#99785b');
      for(const a of [-.68,.68])for(const b of [-.39,.39])tools.block(spot.x+a,.40,spot.z+b,.075,.80,.075,'#4d5354');
    }
    // Blocking remains stable while the decorative meshes arrive from cache.
    obstacles.push({x:spot.x,z:spot.z,w:table?1.65:width,d:table?1.03:1.35,h:table?1.35:name==='Bookshelf'||name==='OrnateMirror'?2.2:1});
    return spot;
  });
  library??=coastalModel('studio-furniture').catch(error=>{library=null;throw error;});
  library.then(source=>{
    if(unloaded)return;
    for(const {name,x,z,width,base} of slots){
      const prop=source.getObjectByName(name).clone();
      const bounds=new T.Box3().setFromObject(prop),size=bounds.getSize(new T.Vector3()),center=bounds.getCenter(new T.Vector3());
      const scale=width/size.x;
      prop.scale.setScalar(scale);
      prop.position.set(x-center.x*scale,base-bounds.min.y*scale,z-center.z*scale);
      collection.add(prop);
      bounds.setFromObject(prop);
      if(bounds.max.y<4.95){
        furniture.push({prop,minX:bounds.min.x-.04,maxX:bounds.max.x+.04,minZ:bounds.min.z-.04,maxZ:bounds.max.z+.04});
        previousX=undefined;
      }
    }
  }).catch(error=>console.warn('Studio props could not load',error));
  return {setView,dispose(){unloaded=true;collection.removeFromParent();collection.clear();furniture.length=0;}};
}
