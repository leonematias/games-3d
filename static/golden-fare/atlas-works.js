import * as T from 'three';
import {eastPodium,worksGalleryWidth} from './north-bank.js';
import {canvasTexture} from './city.js';
import {downtownTexture,facadeMaterial} from './downtown-batches.js';

const floor=3.78,base=6.36;
const concrete='#b4aba0',slabEdge='#a59c8c',iron='#595852',primer='#986e50';
const safety='#d09358',mastPaint='#b38b48',jibPaint='#ccab64';

const hoistX=lot=>lot.x-lot.w/2+1.93;

function superstructure(b,lot,solids){
  const {x,z,w,d}=lot,podium=eastPodium(lot);
  const curtain=facadeMaterial('meridian-glass.webp',14.6,20.4,true);
  const poured=new T.MeshLambertMaterial({map:downtownTexture('/games-3d/meshes/files/Textures/Generated/city-floor-concrete.png')});
  poured.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
      vec3 surface=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
      vec3 n=abs(normalize(mat3(instanceMatrix)*normal));
      vMapUv=(n.y>.7?surface.xz:vec2(n.x>n.z?surface.z:surface.x,surface.y))/4.;`);
  };
  const finished=15,upper=23,level=i=>base+i*floor,skinY=level(finished);
  const west=x-w/2,seam=west+worksGalleryWidth;
  const east=podium.x+podium.w/2;
  // The west structural bay is open from one end of the floorplate to the other.
  // The completed wing carries the loading doors on the opposite elevation.
  b.part((seam+east)/2,3.12,z,east-seam,6.48,podium.d,'#bcb8a5',0,{m:poured});
  const skin={m:curtain},galleryTop=level(8);
  b.part((seam+x+w/2)/2,(base+galleryTop)/2,z,w-worksGalleryWidth,galleryTop-base,d,'#a8bcc2',0,skin);
  b.part(x,(galleryTop+skinY)/2,z,w,skinY-galleryTop,d,'#a8bcc2',0,skin);
  for(const side of [-1,1]){
    for(let i=0;i<=4;i++){
      const px=x+w*(i/4-.5),bottom=px<seam?galleryTop:base;
      b.part(px,(bottom+skinY)/2,z+side*d/2,.16,skinY-bottom,.22,'#9caba9');
      const edgeBottom=side<0?galleryTop:base;
      b.part(x+side*w/2,(edgeBottom+skinY)/2,z+d*(i/4-.5),.22,skinY-edgeBottom,.16,'#9caba9');
    }
  }
  const columnX=west+.32;
  for(let n=0;n<=8;n++){
    const y=level(n);
    b.part((west+seam)/2,y-.12,z,worksGalleryWidth,.24,d,slabEdge,0,{m:poured});
    const below=n?level(n-1):-.05;
    for(const dz of [-d/2+.32,0,d/2-.32]){
      b.part(columnX,(below+y)/2,z+dz,.42,y-below,.42,concrete,0,{m:poured});
      if(!n)solids.push({x:columnX,z:z+dz,w:.42,d:.42,kind:'building'});
    }
    if(n===8)break;
    // Twin rails and a kickboard return around the exposed slab, leaving
    // just the guarded hoist aperture on its court-facing end.
    for(const [height,thick] of [[.12,.18],[.57,.065],[1.08,.075]]){
      b.part(west+.10,y+height,z,.08,thick,d,safety);
      b.part((west+seam)/2,y+height,z-d/2,worksGalleryWidth,thick,.08,safety);
      const cx=hoistX(lot);
      for(const [left,right] of [[west,cx-1.28],[cx+1.28,seam]])
        b.part((left+right)/2,y+height,z+d/2,right-left,thick,.08,safety);
    }
    for(let j=0;j<=6;j++)b.part(west+.10,y+.54,z+d*(j/6-.5),.07,1.08,.07,primer);
    for(const end of [-1,1])b.part(seam-.08,y+.54,z+end*d/2,.07,1.08,.07,primer);
  }
  for(let i=finished;i<=upper;i++){
    const y=level(i);
    b.part(x,y,z,w+.20,.24,d+.22,i%3===0?'#b0b0a6':'#989b90',0,{m:poured});
    if(i===upper)break;
    for(const u of [-.47,0,.47])for(const v of [-.47,0,.47])
      b.part(x+w*u,y+floor*.5,z+d*v,.47,floor,.45,i<18?concrete:iron);
    for(const side of [-1,1]){
      b.part(x,y+floor-.32,z+side*(d*.47),w,.40,.22,iron);
      b.part(x+side*(w*.47),y+floor-.32,z,.22,.40,d,iron);
      if(i>=upper-2){
        b.part(x,y+.98,z+side*d/2,w,.064,.077,safety);
        b.part(x+side*w/2,y+.98,z,.077,.064,d,safety);
        for(let j=-2;j<=2;j++){
          b.part(x+j*w*.23,y+.53,z+side*d/2,.078,1.02,.08,primer);
          b.part(x+side*w/2,y+.53,z+j*d*.23,.08,1.02,.078,primer);
        }
        b.part(x,y+.13,z+side*d/2,w,.20,.074,'#a7805e');
        b.part(x+side*w/2,y+.13,z,.074,.20,d,'#a7805e');
      }
    }
    if(i<19){
      // The glazing crew has reached different bays on the two elevations.
      for(let bay=0;bay<5;bay++)for(const side of [-1,1]){
        const gx=x+(bay-2)*w/5,gz=z+(bay-2)*d/5;
        if(i<17||bay<(side>0?19-i:20-i))
          b.part(gx,y+floor*.5,z+side*d/2,w/5-.15,floor-.23,.13,'#91a8ae',0,{m:curtain});
        if(i<17||bay>i-16)
          b.part(x+side*w/2,y+floor*.5,gz,.13,floor-.23,d/5-.15,'#a4bcc1',0,{m:curtain});
      }
    }
  }
  const cap=level(upper),coreX=x+1.9,coreZ=z-4.2,coreTop=cap+6.13;
  b.part(coreX,(coreTop+skinY)*.5,coreZ,5.8,coreTop-skinY,6.7,'#c1bdae',0,{m:poured});
  // Lift openings and formwork leave a rough top to the concrete core.
  for(let levelNo=16;levelNo<25;levelNo++){
    const y=level(levelNo)+1.32;
    if(y+.98>coreTop)break;
    for(const dx of [-1.37,1.37])b.part(coreX+dx,y,coreZ+3.37,1.40,2.36,.06,'#544f45');
  }
  for(const side of [-1,1]){
    b.part(coreX,coreTop-.56,coreZ+side*3.42,6,.98,.15,'#997652');
    for(let k=-2;k<=2;k++)
      b.part(coreX+k*1.13,coreTop+.69,coreZ+side*3.19,.067,1.68,.067,'#705b48');
  }
  const netting=canvasTexture(96,96,c=>{
    c.fillStyle='rgba(166,91,50,.32)';c.fillRect(0,0,96,96);
    c.strokeStyle='rgba(212,139,87,.84)';c.lineWidth=1.6;c.beginPath();
    for(let i=-96;i<192;i+=8){c.moveTo(i,0);c.lineTo(i+96,96);c.moveTo(i,0);c.lineTo(i-96,96);}c.stroke();
    c.fillStyle='#8b755b';c.fillRect(0,0,96,3);c.fillRect(0,93,96,3);
  });
  netting.wrapS=netting.wrapT=T.RepeatWrapping;netting.repeat.set(5,1);
  const meshGuard=new T.MeshLambertMaterial({map:netting,transparent:true,opacity:.89,side:T.DoubleSide,depthWrite:false});
  for(const [side,dx,dz] of [[1,w*.22,d*.5+.13],[-1,-w*.5-.13,-d*.20]]){
    const yaw=side===1?0:-Math.PI/2,width=side===1?w*.55:d*.56;
    for(const levelNo of [21,22])
      b.part(x+dx,level(levelNo)+.67,z+dz,width,1.27,1,'#e8bd9a',yaw,{g:b.flat,m:meshGuard,shadow:false});
  }
  for(let i=0;i<6;i++)b.part(x-5.8,cap+.18+i*.085,z-6.3,5.2,.08,.84,i%2?'#82837a':'#aaa698');
  return cap+.12;
}

// A pedestrian shed, loading gate and hoist make the same parcel identifiable
// to a driver who is too close to see the rooftop crane.
function streetWorks(b,lot,solids){
  const podium=eastPodium(lot),z=lot.z,gate=podium.x-podium.w/2-.24,street=154.58;
  const span=gate-street;
  const dark='#40544c',deck='#708077',posts='#a8ada0',near={nearby:true};
  for(let i=-3;i<=3;i++){
    const pz=z+i*4.1;
    for(const px of [street,gate]){
      b.part(px,1.85,pz,.12,3.4,.12,posts,0,near);
      solids.push({x:px,z:pz,w:.12,d:.12,postRadius:.078});
    }
    b.part((street+gate)/2,3.44,pz,span+.25,.18,.14,dark,0,near);
    if(i<3){
      b.beam(street,2.82,pz,street,3.46,pz+.72,.078,.085,posts,true);
      b.beam(street,3.46,pz+3.38,street,2.82,pz+4.1,.078,.085,posts,true);
      const col=i%2?'#666e58':'#737762';
      b.part(gate,1.59,pz+2.05,.15,2.64,4.07,col,0,near);
      b.part(gate-.083,2.36,pz+2.05,.035,.071,4.07,dark,0,near);
    }
  }
  b.part((street+gate)/2,3.63,z,span+.50,.22,25.65,deck);
  b.part(street-.09,3.82,z,.14,.69,25.76,dark);
  solids.push({x:gate,z,w:.15,d:24.60,kind:'building'});
  passageSurface(b,(street+gate)/2,z,span+.36);
  const sign=b.label('ATLAS WORKS','EAST BANK   /   SITE OFFICE','#41594e','#e6d9b4','sans-serif');
  b.part(street-.17,3.82,z,6.0,.63,1,'white',-Math.PI/2,{g:b.flat,m:sign,nearby:true});
}

// A single continuous casting with graded aprons. The toes run a few
// millimetres below the adjacent paving so the surfaces meet on the grade.
function passageSurface(b,x,z,width){
  const positions=[],uv=[],index=[];
  const sections=[[-22.6,-.003],[-21.8,.024],[-17.5,.163],[-13.2,.304],
    [13.2,.304],[16.5,.158],[19.55,.024],[20.2,-.003]];
  for(const [along,y] of sections){
    for(const [side,h] of [[-1,-.09],[-1,y],[1,y],[1,-.09]]){
      positions.push(side*width/2,h,along);
      uv.push((side+1)/2,(along+22.6)/42.8);
    }
  }
  for(let k=0;k<sections.length-1;k++)for(let j=0;j<3;j++){
    const a=k*4+j;index.push(a,a+4,a+1,a+1,a+4,a+5);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(index);g.computeVertexNormals();
  // The grade and its two neighbouring surfaces are baked in world metres.
  // Reuse the regular pavement program when the street first comes into view.
  const finish=downtownTexture('atlas-aprons.webp');
  finish.wrapS=finish.wrapT=T.ClampToEdgeWrapping;
  const m=new T.MeshLambertMaterial({map:finish});
  b.part(x,0,z,1,1,1,'white',0,{g,m,nearby:true,shadow:false});
}
// Dynamic truss pieces share an instanced mesh. Static mast sections use
// the district's existing steel and street batching.
function framework(){
  const pieces=[],pose=new T.Object3D(),up=new T.Vector3(0,1,0);
  function box(x,y,z,w,h,d,color){
    pose.position.set(x,y,z);pose.scale.set(w,h,d);pose.rotation.set(0,0,0);save(color);
  }
  function save(color){pose.updateMatrix();pieces.push([pose.matrix.clone(),color]);}
  function beam(a,b,width,color,depth=width){
    const delta=new T.Vector3().subVectors(b,a);
    pose.position.copy(a).addScaledVector(delta,.5);
    pose.scale.set(width,delta.length(),depth);pose.quaternion.setFromUnitVectors(up,delta.normalize());save(color);
  }
  function finish(){
    const mesh=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshLambertMaterial(),pieces.length);
    pieces.forEach(([m,col],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,new T.Color(col));});
    mesh.castShadow=mesh.receiveShadow=true;mesh.computeBoundingSphere();return mesh;
  }
  return {box,beam,finish};
}
const v=(x,y,z)=>new T.Vector3(x,y,z);

// Each half-door has three rigid leaves on parallel tracks. They stack
// behind the jambs. All landing and car leaves share one instanced draw.
function hoistGates(scene,x,z,doors,top){
  const geometry=new T.BoxGeometry(),material=new T.MeshLambertMaterial();
  const parts=[],pose=new T.Object3D();
  for(const door of doors){
    door.first=parts.length;
    for(const side of [-1,1])for(let leaf=0;leaf<3;leaf++){
      const panel=.42,cx=side*(leaf+.5)*panel;
      const track=door.z+door.inward*(.034+leaf*.059);
      function piece(dx,y,w,h,col){
        pose.position.set(cx+dx,door.y+y,track);
        pose.scale.set(w,h,.043);pose.updateMatrix();
        parts.push({matrix:pose.matrix.clone(),shift:side*((2-leaf)*panel+.47),col});
      }
      // Warm external leaves face the construction court. The closed gallery
      // face is blue steel, distinguishable through the occupied cabin.
      const court=door.cabin?door.ground:door.stop===0;
      const coat=court?'#d69c48':'#526f79';
      piece(0,.26,panel-.012,.46,coat);
      for(const y of [.53,1.06,1.92])piece(0,y,panel-.008,.058,coat);
      for(const dx of [-.18,0,.18])piece(dx,1.21,.033,1.43,court?'#985f31':'#455860');
      if(leaf===0&&side===1)piece(-panel/2,.97,.036,1.93,coat);
    }
    if(!door.cabin){
      // A landing interlock shows release only when its own leaves are stacked.
      pose.position.set(-1.38,door.y+2.06,door.z-door.inward*.13);
      pose.scale.set(.23,.25,.11);pose.updateMatrix();
      door.indicator=parts.length;
      parts.push({matrix:pose.matrix.clone(),shift:0,col:'#986b40'});
    }
    if(door.cabin){
      // Retract the nosing before travel. At full release it spans the
      // running joint and rests 4 mm above both finished floor surfaces.
      pose.position.set(0,.002,door.z+door.inward*.048);
      pose.scale.set(1.65,.004,.083);pose.updateMatrix();
      parts.push({matrix:pose.matrix.clone(),shift:0,depthShift:-door.inward*.065,col:'#dec477'});
    }
    door.end=parts.length;
  }
  const mesh=new T.InstancedMesh(geometry,material,parts.length);
  mesh.name='Atlas Works telescoping gates';mesh.position.set(x,0,z);
  parts.forEach(({matrix,col},i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,new T.Color(col));});
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.boundingSphere=new T.Sphere(v(0,top/2,0),top/2+3);
  mesh.castShadow=mesh.receiveShadow=true;scene.add(mesh);
  const released=new T.Color('#b8e387'),locked=new T.Color('#93683e');
  return (height,stop,open)=>{
    const data=mesh.instanceMatrix.array;
    for(const door of doors){
      const lift=door.cabin?height:0;
      const opening=(door.cabin?(stop===0)===door.ground:door.stop===stop)?open:0;
      if(door.lastLift===lift&&door.lastOpen===opening)continue;
      if(door.indicator!==undefined&&(door.lastOpen>.97)!==(opening>.97)){
        mesh.setColorAt(door.indicator,opening>.97?released:locked);mesh.instanceColor.needsUpdate=true;
      }
      door.lastLift=lift;door.lastOpen=opening;
      for(let i=door.first;i<door.end;i++){
        const {matrix,shift,depthShift}=parts[i];
        data[i*16+12]=matrix.elements[12]+opening*shift;
        data[i*16+13]=matrix.elements[13]+lift;
        if(depthShift)data[i*16+14]=matrix.elements[14]+opening*depthShift;
      }
      mesh.instanceMatrix.needsUpdate=true;
    }
  };
}

function streetHoist(scene,b,lot,solids){
  const x=hoistX(lot),face=lot.z+lot.d/2,z=face+2.82;
  const ground=.115,levels=[ground,base,base+2*floor,base+4*floor,base+6*floor];
  const halfDepth=.9,jamb=1.28,mast=x+1.86,top=levels.at(-1)+3.22;
  const carFront=z-halfDepth,carBack=z+halfDepth;
  const enamel='#c77b47',metal='#625d50';
  // Side-mounted rack and two cross-braced mast faces. Only the guide
  // shoes run against the rail, outside the roof and both door pockets.
  for(const dx of [-.22,.22])for(const dz of [-.29,.29])
    b.part(mast+dx,top/2,z+dz,.085,top,.085,mastPaint);
  for(let y=.15;y<top-1;y+=1.4){
    for(const dz of [-.29,.29])b.beam(mast-.22,y,z+dz,mast+.22,y+1.36,z+dz,.067,.07,mastPaint);
    b.beam(mast+.22,y,z-.29,mast+.22,y+1.36,z+.29,.067,.07,mastPaint);
    b.part(mast,y,z,.49,.083,.64,primer);
  }
  b.part(mast-.29,top/2,z,.095,top,.14,iron);
  b.part(mast,.045,z,.76,.18,.91,slabEdge);
  solids.push({x:mast,z,w:.76,d:.91,kind:'building'});
  const doors=[{cabin:true,ground:true,z:halfDepth,y:0,inward:-1},
    {cabin:true,ground:false,z:-halfDepth,y:0,inward:1}];
  // The exterior entry faces the court. Its toe intersects the actual
  // service asphalt (top .015), beyond the parking stripe's west end.
  const padStart=carBack+.009,padEnd=padStart+.87,toe=-407.21;
  b.part(x,ground-.10,(padStart+padEnd)/2,2.73,.20,padEnd-padStart,slabEdge);
  const apron=b.cube.clone(),pts=apron.attributes.position;
  for(let i=0;i<pts.count;i++)if(pts.getY(i)>0)pts.setY(i,pts.getZ(i)>0?.013:ground);
  for(let i=0;i<pts.count;i++)if(pts.getY(i)<0)pts.setY(i,-.08);
  apron.computeVertexNormals();
  b.part(x,0,(padEnd+toe)/2,2.73,1,toe-padEnd,'#999689',0,{g:apron,shadow:false});
  doors.push({stop:0,z:padStart-z,y:ground,inward:1});
  const guardLeft=x-1.54,guardRight=mast+.33,guardBack=carFront-.18;
  for(const px of [guardLeft,guardRight]){
    for(const pz of [guardBack,padStart+.13])b.part(px,.63,pz,.075,1.36,.075,primer);
    for(const h of [.21,.68,1.25])b.part(px,h,z,.073,.08,2.11,safety);
    solids.push({x:px,z,w:.075,d:2.11,kind:'building'});
  }
  for(const h of [.21,.68,1.25])b.part((guardLeft+guardRight)/2,h,guardBack,guardRight-guardLeft,.08,.073,safety);
  solids.push({x:(guardLeft+guardRight)/2,z:guardBack,w:guardRight-guardLeft,d:.073,kind:'building'});
  b.part(x,ground+2.08,padStart+.11,2.67,.12,.22,metal);
  for(const side of [-1,1]){
    b.part(x+side*jamb,ground+1.04,padStart+.14,.084,2.08,.09,primer);
    b.part(x+side*jamb,ground+.66,padStart+.44,.067,.075,.87,safety);
  }
  for(let n=0;n<8;n++){
    const y=base+n*floor,edge=carFront-.009,length=edge-face;
    b.part(x,y-.09,(edge+face)/2,jamb*2+.10,.18,length,'#928572');
    for(const side of [-1,1]){
      for(const h of [.53,1.07])b.part(x+side*jamb,y+h,(edge+face)/2,.064,.066,length,safety);
      for(const pz of [face+.04,edge-.16])
        b.part(x+side*jamb,y+.55,pz,.08,1.10,.078,primer);
    }
    if(n%2===0){
      doors.push({stop:n/2+1,z:edge-z,y,inward:-1});
      b.part(x,y+2.08,edge-.11,2.67,.12,.22,metal);
      for(const side of [-1,1])b.part(x+side*jamb,y+1.04,edge-.16,.085,2.08,.085,primer);
      b.beam(mast+.21,y-.24,z-.3,mast+.21,y-.14,face-.30,.14,.16,iron);
    }else{
      for(const [h,thickness] of [[.11,.17],[.53,.066],[1.07,.07]])
        b.part(x,y+h,edge-.045,jamb*2,thickness,.084,safety);
    }
  }
  const cage=framework();
  cage.box(0,-.09,0,2.72,.18,2*halfDepth,'#9b967c');
  cage.box(0,2.27,0,2.85,.16,1.76,enamel);
  for(const side of [-1,1]){
    for(const dz of [-halfDepth+.05,halfDepth-.05])cage.box(side*1.34,1.10,dz,.088,2.2,.083,enamel);
    cage.box(side*1.34,.39,0,.074,.75,1.80,enamel);
    for(let k=-3;k<=3;k++)cage.box(side*1.34,1.43,k*.23,.045,1.40,.042,metal);
    cage.box(side*1.34,1.27,0,.083,.074,1.8,enamel);
    for(const h of [.25,1.94])cage.box(1.44,h,side*.084,.23,.17,.074,iron);
  }
  cage.box(.74,2.53,0,.80,.36,.69,'#748078');
  const car=cage.finish();car.name='Atlas Works builders hoist';scene.add(car);
  const setDoors=hoistGates(scene,x,z,doors,top);
  const stops=[0,1,2,3,4,3,2,1];
  const ease=t=>{const u=Math.max(0,Math.min(1,t));return u*u*(3-2*u);};
  return time=>{
    const leg=Math.floor(time/22)%stops.length,at=stops[leg],next=stops[(leg+1)%stops.length],t=time%22;
    const open=ease((t-.7)/1.4)*(1-ease((t-6.5)/1.4));
    const height=levels[at]+(levels[next]-levels[at])*ease((t-8.6)/12.7);
    car.position.set(x,height,z);setDoors(height,at,open);
  };
}
export function atlasWorks(scene,b,lot,solids){
  streetWorks(b,lot,solids);
  const updateStreetHoist=streetHoist(scene,b,lot,solids);
  const roof=superstructure(b,lot,solids),mastX=lot.x+lot.w/2+1.16,mastZ=lot.z+5.5;
  const hubY=roof+14.6,foot=6.45,width=1.53;
  for(const side of [-1,1])for(const edge of [-1,1])
    b.part(mastX+side*width/2,(foot+hubY)/2,mastZ+edge*width/2,.21,hubY-foot,.21,mastPaint);
  for(let y=foot;y<hubY-2.8;y+=3.31){
    for(const side of [-1,1]){
      b.beam(mastX-width/2,y,mastZ+side*width/2,mastX+width/2,y+3.31,mastZ+side*width/2,.104,.11,mastPaint);
      b.beam(mastX+side*width/2,y,mastZ-width/2,mastX+side*width/2,y+3.31,mastZ+width/2,.104,.11,mastPaint);
      b.part(mastX,y,mastZ+side*width/2,width,.14,.15,mastPaint);
      b.part(mastX+side*width/2,y,mastZ,.15,.14,width,mastPaint);
    }
  }
  for(const y of [32,56,78]){
    for(const side of [-1,1])b.beam(mastX,y,mastZ+side*.74,lot.x+lot.w*.47,y-1.0,mastZ+side*3.15,.24,.20,iron);
  }
  const head=new T.Group();head.name='Atlas Works slewing jib';head.position.set(mastX,hubY,mastZ);scene.add(head);
  const steel=framework();
  steel.box(0,.22,0,2.3,.44,2.3,iron);
  for(const side of [-1,1]){
    steel.beam(v(-9,.90,side*.73),v(30,.90,side*.73),.15,jibPaint);
    steel.beam(v(-9,.9,side*.73),v(0,6.7,0),.11,iron);
    steel.beam(v(0,6.7,0),v(21,2.1,0),.13,iron);
    steel.beam(v(0,.31,side*.66),v(0,6.7,0),.14,mastPaint);
  }
  steel.beam(v(-9,2.32,0),v(30,2.12,0),.17,jibPaint);
  for(let j=-9;j<30;j+=1.5){
    for(const side of [-1,1]){
      steel.beam(v(j,.90,side*.73),v(j+.75,2.19,0),.085,jibPaint);
      steel.beam(v(j+.75,2.19,0),v(j+1.5,.90,side*.73),.085,jibPaint);
    }
    steel.beam(v(j,.9,-.73),v(j,.9,.73),.085,jibPaint);
  }
  steel.box(-6.67,.68,0,4.45,.25,2.05,mastPaint);
  for(let i=0;i<5;i++)steel.box(-8.3+i*.59,1.68,0,.53,1.88,1.77,i%2?'#a6a69b':'#888b84');
  steel.box(-3.33,1.40,0,1.76,1.15,1.53,'#7d8176');
  steel.box(.76,.96,1.39,1.62,1.75,1.17,'#bdaf83');
  steel.box(1.09,1.13,2.001,.88,.98,.038,'#6e8788');
  steel.box(1.59,1.13,1.40,.044,.98,.78,'#516867');
  const rig=steel.finish();head.add(rig);
  const trolley=new T.Mesh(new T.BoxGeometry(.93,.38,1.12),new T.MeshLambertMaterial({color:'#735f47'}));
  trolley.position.y=.77;head.add(trolley);
  const rope=new T.Mesh(new T.BoxGeometry(.045,1,.045),new T.MeshLambertMaterial({color:'#585951'}));
  head.add(rope);
  const hook=new T.Mesh(new T.TorusGeometry(.102,.039,6,12,Math.PI*1.75),new T.MeshLambertMaterial({color:'#715d47'}));head.add(hook);
  const bundle=framework();
  for(let i=-2;i<=2;i++)for(let layer=0;layer<2;layer++)
    bundle.box(0,.12+layer*.195,i*.218,4.2,.18,.185,i%2?'#81877d':'#8b9084');
  for(const x of [-1.43,1.43]){
    bundle.box(x,.062,0,.17,.123,1.34,'#917e5b');
    for(const side of [-1,1])bundle.beam(v(x,.32,side*.49),v(0,1.65,0),.044,'#605e51');
  }
  const load=bundle.finish();load.name='Atlas Works suspended deck bundle';scene.add(load);
  const from={a:Math.PI-.25,r:15.75},to={a:Math.PI+.24,r:18.5};
  function ease(v){const t=Math.min(1,Math.max(0,v));return t*t*(3-2*t);}
  function between(a,b,f){return a+(b-a)*f;}
  return time=>{
    // The crane places a reusable deck bundle, travels away empty, then
    // picks up the same bundle on its next lift. Both landings sit on the slab.
    updateStreetHoist(time);
    const cycle=(time+8)%144,reverse=cycle>=72,t=cycle%72;
    const a=reverse?to:from,c=reverse?from:to;
    const move=ease((t-13)/21),up=ease((t-3)/10),down=ease((t-34)/9);
    const empty=ease((t-45)/7)*(1-ease((t-63)/7));
    const cruise=(up-down)*5.9,azimuth=between(a.a,c.a,move),rad=between(a.r,c.r,move);
    head.rotation.y=azimuth+.12*empty;trolley.position.x=rad-2.8*empty;
    load.position.set(mastX+Math.cos(azimuth)*rad,roof+cruise,mastZ-Math.sin(azimuth)*rad);
    load.rotation.y=azimuth;
    const bottom=load.position.y+1.74+4.1*empty-hubY,length=trolley.position.y-.19-bottom;
    rope.position.set(trolley.position.x,bottom+length/2,0);rope.scale.y=length;
    hook.position.set(trolley.position.x,bottom,0);
  };
}
