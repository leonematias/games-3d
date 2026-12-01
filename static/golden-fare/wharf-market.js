import * as T from 'three';
import {mergeGeometries} from '../destructable-meshes/vendor/BufferGeometryUtils.js';
import {downtownTexture} from './downtown-batches.js';

const height=.27;
const paint=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});

// Assemble each piece of street furniture into one instanced mesh.
function assembly(){
  const parts=[],pose=new T.Object3D(),color=new T.Color();
  function part(source,x,y,z,sx,sy,sz,finish,yaw=0){
    const g=source.index?source.toNonIndexed():source.clone();
    pose.position.set(x,y,z);pose.scale.set(sx,sy,sz);pose.rotation.set(0,yaw,0);pose.updateMatrix();g.applyMatrix4(pose.matrix);
    color.set(finish);const rgb=new Float32Array(g.attributes.position.count*3);
    for(let i=0;i<g.attributes.position.count;i++)color.toArray(rgb,i*3);
    g.setAttribute('color',new T.BufferAttribute(rgb,3));parts.push(g);
  }
  function finish(){
    const merged=mergeGeometries(parts);parts.forEach(g=>g.dispose());return merged;
  }
  return {part,finish};
}
function furniture(){
  const cyl=new T.CylinderGeometry(.5,.5,1,18),sphere=new T.SphereGeometry(.5,12,8),box=new T.BoxGeometry(1,1,1);
  const table=assembly(),chair=assembly(),steel='#455852',timber='#916746',china='#eee7ce';
  table.part(cyl,0,.034,0,.48,.065,.48,steel);table.part(cyl,0,.366,0,.089,.69,.089,steel);
  table.part(cyl,0,.702,0,.78,.052,.78,steel);table.part(cyl,0,.733,0,.77,.035,.77,'#b69572');
  for(const [x,z] of [[-.20,-.09],[.16,.12]]){
    table.part(cyl,x,.759,z,.126,.012,.126,china);table.part(cyl,x,.793,z,.084,.067,.084,china);
    table.part(cyl,x,.828,z,.069,.004,.069,'#553c2e');table.part(sphere,x+.047,.799,z,.026,.029,.042,china);
  }
  table.part(box,.09,.761,-.17,.13,.012,.082,'#d6c5a6',.3);
  for(const x of [-.183,.183])for(const z of [-.17,.17])
    chair.part(cyl,x,.218,z,.034,.435,.034,steel);
  for(const x of [-.142,-.047,.047,.142])chair.part(box,x,.452,0,.084,.038,.389,timber);
  for(const x of [-.18,.18])chair.part(cyl,x,.622,-.173,.032,.401,.032,steel);
  for(const y of [.69,.793])chair.part(box,0,y,-.181,.396,.078,.029,timber);
  const finished=chair.finish(),vertices=finished.attributes.position;
  // These are low bentwood café seats. Lower the seat and back together,
  // preserving the curved back height and the feet on the paving.
  for(let i=0;i<vertices.count;i++){const y=vertices.getY(i);vertices.setY(i,y-.055*Math.min(1,y/.43));}
  finished.computeVertexNormals();
  return {table:table.finish(),chair:finished};
}
function canopy(accent){
  const roof=assembly(),p=[],c=[],uv=[];
  function tri(a,b,d,col){
    const v=new T.Color(col);for(const pt of [a,b,d]){p.push(...pt);c.push(v.r,v.g,v.b);uv.push(.5+pt[0]/3,.5+pt[2]/3);}
  }
  function point(r,y,a){return [r*Math.cos(a),y,r*Math.sin(a)];}
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4,e=(i+1)*Math.PI/4,m=(a+e)/2,cloth=i%2?accent:'#dfd5b7';
    const top=[0,2.62,0],lo=point(1.40,2.17,a),hi=point(1.40,2.17,e),sag=point(1.34,2.12,m);
    const loK=point(.69,2.49,a),hiK=point(.69,2.49,e),midK=point(.66,2.46,m);
    tri(top,loK,midK,cloth);tri(top,midK,hiK,cloth);
    for(const [l,r,le,re] of [[loK,midK,lo,sag],[midK,hiK,sag,hi]]){
      tri(l,le,re,cloth);tri(l,re,r,cloth);
      tri(le,[le[0],le[1]-.10,le[2]],re,cloth);
      tri([le[0],le[1]-.10,le[2]],[re[0],re[1]-.10,re[2]],re,cloth);
    }
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(c,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.computeVertexNormals();
  const pole=new T.CylinderGeometry(.5,.5,1,12);
  roof.part(pole,0,1.28,0,.054,2.56,.054,'#8f7253');roof.part(pole,0,2.652,0,.079,.07,.079,'#846e52');
  const base=roof.finish(),complete=mergeGeometries([base,geo]);base.dispose();geo.dispose();return complete;
}
function spriteRegion(mesh,column,row,inset=0,flip=false,offset=0){
  const geo=mesh.clone(),uv=geo.attributes.uv;
  for(let i=0;i<uv.count;i++){
    const u=uv.getX(i),v=uv.getY(i),span=.976-inset;
    uv.setXY(i,(column+.012+inset*offset+span*(flip?1-u:u))/2,
      (1-row+.012+inset*(1-offset)+span*v)/2);
  }
  return geo;
}

// Loose stock breaks the silhouette of the photographic crate surfaces.
function countertopGoods(){
  const orange=assembly(),bread=assembly(),fish=assembly();
  const oval=new T.SphereGeometry(.5,10,6),ice=new T.IcosahedronGeometry(.5,0);
  for(const [i,[x,z]] of [[-.27,-.08],[-.16,-.12],[-.23,.021],[-.12,-.02],[-.192,-.047]].entries()){
    const y=i===4?.116:.062;
    orange.part(oval,x,y,z,.119,.109,.116,['#d68c36','#d99a45','#c48134'][i%3],i);
    if(i===2||i===4)orange.part(oval,x+.014,y+.052,z,.043,.011,.015,'#637548',.65);
  }
  for(const [i,[x,z,a]] of [[-.19,.018,-.30],[-.095,-.002,-.24],[.13,-.09,.55]].entries()){
    bread.part(oval,x,.048,z,.102,.083,.33,i===2?'#b9834e':'#c38c51',a);
    for(const t of [-.081,0,.081])
      bread.part(oval,x+Math.sin(a)*t,.087,z+Math.cos(a)*t,.053,.006,.012,'#e1bb86',a+.39);
  }
  for(const [i,[x,z]] of [[-.31,-.21],[-.18,-.23],[-.26,-.18],[.28,.23],[.34,.16],[.23,.18],[.37,-.18]].entries())
    fish.part(ice,x,.032,z,.063,.045,.059,i%2?'#c8d4d0':'#dbe0d5',i*.7);
  for(const [x,z,a] of [[-.03,-.08,.72],[.12,.032,.77]]){
    fish.part(oval,x,.041,z,.081,.047,.256,'#a3afa9',a);
    const finX=x+Math.sin(a)*.138,finZ=z+Math.cos(a)*.138;
    for(const side of [-1,1])fish.part(oval,finX+side*.010,.035,finZ,.027,.013,.081,'#6f827d',a+side*.45);
    fish.part(oval,x-Math.sin(a)*.082,.063,z-Math.cos(a)*.082,.013,.007,.013,'#354843');
  }
  return [orange.finish(),bread.finish(),fish.finish()];
}

function customsRoof(b,x,z){
  const iron='#466a62',painted='#83968a',near={nearby:true};
  const folded=new T.BoxGeometry(4.52,.087,8.28),position=folded.attributes.position;
  for(let i=0;i<position.count;i++)position.setY(i,position.getY(i)+position.getX(i)*.154);
  folded.computeVertexNormals();
  for(const side of [-1,1]){
    b.part(x,3.92,z+side*3.5,32.42,.23,.21,iron);
    for(let i=-3;i<=3;i++){
      const px=x+i*4.5;
      b.part(px,.34,z+side*3.5,.39,.14,.41,'#8e897a',0,near);
      b.part(px,2.1,z+side*3.5,.14,3.61,.20,iron,0,near);
      for(const dir of [-1,1])b.beam(px,3.21,z+side*3.5,px+dir*.77,3.84,z+side*3.5,.074,.10,painted,true);
    }
  }
  for(let i=-3;i<=3;i++){
    const px=x+i*4.5;
    b.part(px,4.38,z,1,1,1,i%2?'#82938c':'#9da69b',0,{g:folded,nearby:true});
    const end=px+2.23;
    b.part(end,4.38,z,.08,.63,8.22,'#729395',0,near);
    for(let j=-3;j<=3;j++)b.part(end+.052,4.39,z+j*1.16,.032,.65,.042,'#58685f',0,near);
    for(const side of [-1,1]){
      b.beam(px-2.25,4.015,z+side*4.14,px+2.25,4.705,z+side*4.14,.105,.09,painted,true);
      b.part(px,3.99,z+side*4.11,4.51,.13,.10,iron,0,near);
    }
  }
  const sign=b.label('WHARF MARKET','FISH  •  PRODUCE  •  BREAD','#345650','#f6ead1','serif');
  b.part(x,3.68,z+4.18,8.95,.80,.11,'#544b3b',0,near);
  b.part(x,3.68,z+4.241,8.82,.75,1,'white',0,{g:b.flat,m:sign,nearby:true});
}

export function wharfMarket(b,solids,x,z,riders){
  customsRoof(b,x,z);
  const near={nearby:true},food=new T.MeshLambertMaterial({map:downtownTexture('wharf-produce.webp')});
  const top=new T.PlaneGeometry(1,1,8,4);
  top.rotateX(-Math.PI/2);const pos=top.attributes.position;
  for(let i=0;i<pos.count;i++){
    const u=pos.getX(i)+.5,v=pos.getZ(i)+.5;
    pos.setY(i,.034*Math.sin(u*Math.PI)*Math.sin(v*Math.PI)-.115*(v-.5));
  }
  top.computeVertexNormals();
  const wood={m:food,g:spriteRegion(b.cube,1,1),nearby:true};
  const goods=countertopGoods(),guests=[];
  const counters=[['LUNA CITRUS','#a16735',0,0],['TIDELINE BAKERY','#854e40',1,0],['BAY FISH CO.','#426a72',0,1]];
  for(const [i,[name,col,column,row]] of counters.entries()){
    const sx=x+(i-1)*9.4;
    // Different sections of each photographed display supply adjacent bins.
    const bins=assembly();
    b.part(sx,.71,z,4.2,.86,1.72,'#d2b295',0,wood);
    b.part(sx,1.147,z,4.35,.085,1.85,'#9c8e78',0,near);
    solids.push({x:sx,z,w:4.35,d:1.85});
    for(let j=0;j<4;j++)for(let k=0;k<2;k++){
      const bx=sx+(j-1.5)*1.02,bz=z+(k-.5)*.82;
      b.part(bx,1.263,bz,.95,.15,.76,i===2?'#a5afab':'#d1b18a',0,i===2?near:wood);
      const variation=(j*3+k*5+i)%8;
      const face=spriteRegion(top,column,row,.10+.065*variation,variation%2===0,((j+2*k)%4)/3);
      bins.part(face,bx-sx,.0,bz-z,.91,1,.71,'white');face.dispose();
      const angle=(variation%2?Math.PI:0)+(variation-3.5)*.081,size=.76+.048*variation;
      b.part(bx+.043*Math.sin(variation*4.1),1.384,bz+.029*Math.cos(variation),
        size,1,size,'white',angle,{g:goods[i],m:paint,nearby:true});
      for(const side of [-1,1])b.part(bx+side*.469,1.37,bz,.034,.11,.76,i===2?'#c3c9c4':'#ab8863',0,near);
    }
    b.part(sx,1.357,z,1,1,1,'white',0,{g:bins.finish(),m:food,nearby:true});
    guests.push({x:sx+(i-1)*.18,z:z-1.27,counter:i});
    b.part(sx,2.87,z+2.85,4.95,.49,.12,col,0,near);
    b.part(sx,2.87,z+2.918,4.79,.425,1,'white',0,{g:b.flat,m:b.label(name,'WHARF MARKET',col,'#fff1d0'),nearby:true});
    for(const side of [-1,1])b.part(sx+side*2.17,3.47,z+2.85,.036,.76,.036,'#52615b',0,near);
  }
  // A double-faced enamel blade marks the walk-in entrance from both lanes.
  const entry=x+4.25,front=z+22.68;
  b.part(entry,.35,front,.45,.17,.52,'#aea58d',0,near);
  b.part(entry,2.18,front,.15,3.63,.17,'#455e58',0,near);
  b.part(entry,4.10,front-.69,.15,.16,1.75,'#526961',0,near);
  b.beam(entry,3.61,front,entry,4.01,front-1.12,.075,.08,'#526961',true);
  b.part(entry,3.56,front-.97,.13,.89,2.98,'#876f50',0,near);
  const letters=b.label('WHARF MARKET','','#31554e','#fff0d0','serif');
  for(const side of [-1,1])
    b.part(entry+side*.074,3.56,front-.97,2.90,.79,1,'white',side*Math.PI/2,{g:b.flat,m:letters,nearby:true});
  solids.push({x:entry,z:front,w:.26,d:.28});
  const furnitureSet=furniture(),umbrellas=[canopy('#965d4d'),canopy('#667967')];
  const seated=riders.map(person=>{
    // The authored taxi seat is low and reclined. Open the knees slightly for
    // the terrace chairs, keeping the shoes and upper body's proportions.
    const g=person.geometry.clone();g.computeBoundingBox();const sole=g.boundingBox.min.y,vertices=g.attributes.position;
    for(let i=0;i<vertices.count;i++){
      const y=vertices.getY(i),t=Math.max(0,Math.min(1,(y-sole-.045)/.260));
      vertices.setY(i,y+.113*t*t*(3-2*t));
    }
    g.computeVertexNormals();g.computeBoundingBox();return {geometry:g,material:person.material,sole};
  });
  const chairs=[[-2.73,13.0,.19],[2.66,13.5,-.28],[-2.68,19.1,-.25],[2.70,19.4,.18]];
  for(const [i,[dx,dz,angle]] of chairs.entries()){
    const tx=x+dx,tz=z+dz;
    b.part(tx,height,tz,1,1,1,'white',angle,{g:furnitureSet.table,m:paint,nearby:true});
    if(i===0||i===3)b.part(tx,height,tz,1,1,1,'white',angle,{g:umbrellas[i===0?0:1],m:paint,nearby:true});
    for(const side of [-1,1]){
      const a=angle+side*Math.PI/2,cx=tx+.75*Math.sin(a),cz=tz+.75*Math.cos(a),yaw=a+Math.PI;
      b.part(cx,height,cz,1,1,1,'white',yaw,{g:furnitureSet.chair,m:paint,nearby:true});
      if((i+Number(side>0))%3===1||!riders.length)continue;
      const person=seated[(i+Number(side>0))%seated.length];
      b.part(cx+.035*Math.sin(yaw),height-person.sole+.003,cz+.035*Math.cos(yaw),1,1,1,'white',yaw,{g:person.geometry,m:person.material,nearby:true});
      guests.push({x:cx,z:cz});
    }
    solids.push({x:tx,z:tz,w:2.14,d:.95});
  }
  return guests;
}
