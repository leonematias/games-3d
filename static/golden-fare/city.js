import * as T from 'three';
import {baySky} from './bay-sky.js';
import {cityVisibility} from './city-visibility.js';
import {streetSun} from './street-sun.js';
import {loadStreetTrees} from './tree-library.js';
import {facadeGeometry,makeTrees,makeRoadDetails} from './street-detail.js';
import {makeSidewalks,signalSetback} from './sidewalks.js';
import {contactPlane,supportShadow} from './contact-shadows.js';
import {TgcLoader} from '../meshviewer/tgc-loader.js';
import {BLOCK,EDGE,ROAD,coordinates,lightState,BRIDGE_X} from './streets.js';
const A='/games-3d/static/golden-fare/assets/';
const geo=new T.BoxGeometry(1,1,1), poleGeo=new T.CylinderGeometry(.5,.58,1,9);
const tr=new T.TextureLoader();
function texture(url,repeat,aniso=8){
  const t=tr.load(url);t.colorSpace=T.SRGBColorSpace;t.anisotropy=aniso;
  if(repeat){t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(...repeat);}
  return t;
}
export function canvasTexture(w,h,draw){
  const el=document.createElement('canvas');el.width=w;el.height=h;draw(el.getContext('2d'));
  const tex=new T.CanvasTexture(el);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8;return tex;
}
export async function library(path,leafTexture){
  const dir='Meshes/'+path, name=path.split('/').pop(),url='/games-3d/meshes/files/'+dir+'/'+name+'-TgcScene.xml';
  const r=await fetch(url);if(!r.ok)throw Error('Unable to load '+name);
  const loader=new TgcLoader({anisotropy:6});
  if(leafTexture){
    const fileUrl=loader.fileUrl.bind(loader);
    loader.fileUrl=rel=>rel.endsWith('/leaves.png')?A+'canopy/'+leafTexture+'.webp':fileUrl(rel);
  }
  const {object}=await loader.load(await r.text(),{xmlDir:dir});
  return object;
}
export async function buildCity(scene){
  scene.fog=new T.FogExp2(0xc4c3b6,.0041);
  const skyMap=texture(A+'bay.webp',[2,1]);
  skyMap.wrapS=T.MirroredRepeatWrapping;
  skyMap.wrapT=T.ClampToEdgeWrapping;
  const sky=baySky(skyMap);scene.add(sky);
  scene.background=new T.Color(0x8fb8ce);
  scene.add(new T.HemisphereLight(0xe7eff7,0x998b7e,1.49));
  const trackSun=streetSun(scene),visibility=cityVisibility(scene);
  const batches=new Map(),materialCache=new Map(),dummy=new T.Object3D(),solids=[],signals=[];
  function mat(color){if(!materialCache.has(color))materialCache.set(color,new T.MeshLambertMaterial({color}));return materialCache.get(color);}
  function stamp(g,m,x,y,z,w,h,d,ry=0,rx=0,rz=0){
    const key=g.uuid+m.uuid;
    if(!batches.has(key))batches.set(key,{g,m,matrices:[]});
    dummy.position.set(x,y,z);dummy.rotation.set(rx,ry,rz,'YXZ');dummy.scale.set(w,h,d);dummy.updateMatrix();
    batches.get(key).matrices.push(dummy.matrix.clone());
  }
  function box(x,y,z,w,h,d,m,ry=0){stamp(geo,m.isMaterial?m:mat(m),x,y,z,w,h,d,ry);}
  function post(x,y,z,r,h,col){stamp(poleGeo,mat(col),x,y,z,r,h,r);}
  function footShade(x,z,width,depth,y=.242){
    stamp(contactPlane,supportShadow,x,y,z,width,1,depth);
  }
  function solid(x,z,w,d){solids.push({x,z,w,d});}
  const concrete=mat('#a7a092'),trim=mat('#9f9182'),roof=mat('#766e62'),tarmac=texture('/games-3d/meshes/files/Textures/Generated/city-asphalt.png',[86,86]);
  const road=new T.Mesh(new T.PlaneGeometry(315,315),new T.MeshLambertMaterial({map:tarmac}));road.rotation.x=-Math.PI/2;road.receiveShadow=true;scene.add(road);
  const {white,yellow,iron,cover}=makeRoadDetails(canvasTexture);
  const steel=mat('#465457'),lightSteel=mat('#687475');
  const fronts=Array.from({length:8},(_,i)=>facadeGeometry(i));
  const facemat=['frontages.webp','neighborhoods.webp'].map(file=>new T.MeshLambertMaterial({map:texture(A+file),color:0xece5d8}));
  const roadTex=texture(A+'road-surface.webp');
  const streetSkin=new T.MeshLambertMaterial({map:roadTex,color:0xcac5bb});
  const roadPatch=new T.PlaneGeometry(1,1);roadPatch.rotateX(-Math.PI/2);
  // Feather the scan into the intersection surface so the survey edges never show.
  streetSkin.onBeforeCompile=shader=>{
    shader.uniforms.aggregate={value:tarmac};
    shader.vertexShader='varying vec2 vRoadUv; varying vec2 vRoadWorld;\n'+shader.vertexShader
      .replace('#include <uv_vertex>','#include <uv_vertex>\n vRoadUv=uv; vRoadWorld=(modelMatrix*instanceMatrix*vec4(position,1.)).xz;');
    shader.fragmentShader='varying vec2 vRoadUv; varying vec2 vRoadWorld; uniform sampler2D aggregate;\n'+shader.fragmentShader
      .replace('#include <map_fragment>',`
        vec3 scan=texture2D(map,vRoadUv).rgb;
        // The same aggregate continues into junctions, at the same metre scale.
        vec2 roadUv=(vRoadWorld*vec2(1.,-1.)/315.+.5)*86.;
        vec3 stones=texture2D(aggregate,roadUv).rgb;
        float wear=clamp(.85+dot(scan,vec3(.299,.587,.114))*2.9,.87,1.38);
        diffuseColor.rgb=stones*wear;
        diffuseColor.a*=smoothstep(0.,.09,min(vRoadUv.y,1.-vRoadUv.y));
      `);
  };
  streetSkin.transparent=true;streetSkin.depthWrite=false;
  for(const [i,v] of coordinates.entries())for(let j=0;j<4;j++){
    const c=coordinates[j]+BLOCK/2,turn=(i+j)%2*Math.PI;
    for(const a of [0,Math.PI/2]){
      const vertical=a===0,x=vertical?v:c,z=vertical?c:v;
      stamp(roadPatch,streetSkin,x,.004,z,ROAD*2,1,BLOCK-2*ROAD,a+turn);
      const dx=vertical?2.8:12-(i+j)%3*8,dz=vertical?12-(i+j)%3*8:2.8;
      stamp(iron,cover,x+dx,.026,z+dz,.83,1,.83,turn+.53);
      for(const side of [-1,1]){
        const g=ROAD-.15;
        // The sidewalk mesh carries the gutter around each interior block.
        if(Math.abs(v+side*ROAD)>EDGE)
          box(x+(vertical?side*g:0),.006,z+(vertical?0:side*g),vertical?.51:BLOCK-2*ROAD,.012,vertical?BLOCK-2*ROAD:.51,'#898477');
        const gx=x+(vertical?side*g:side*18),gz=z+(vertical?side*18:side*g);
        box(gx,.014,gz,vertical?.34:.81,.012,vertical?.81:.34,'#464844');
        for(let k=-3;k<=3;k++)box(gx+(vertical?0:k*.102),.024,gz+(vertical?k*.102:0),vertical?.29:.038,.009,vertical?.038:.29,'#7b796e');
      }
    }
  }
  const tileMap=texture(A+'concrete-walk.webp',[22,22]);
  const pavement=new T.MeshLambertMaterial({map:tileMap});
  const sidewalk=makeSidewalks(pavement);scene.add(sidewalk.mesh);
  const treeSpots=[], pale=mat('#cebd9e');
  function frontage(x,z,w,d,h,kind,seed,axis,side){
    const length=axis==='z'?w:d,depth=axis==='z'?d:w;
    const face=axis==='z'?(side>0?0:Math.PI):(side>0?Math.PI/2:-Math.PI/2);
    const sn=Math.sin(face),cs=Math.cos(face);
    const pos=(u,y,out)=>[x+cs*u+sn*(depth/2+out),y+.22,z-sn*u+cs*(depth/2+out)];
    const piece=(u,y,out,width,height,deep,m)=>box(...pos(u,y,out),width,height,deep,m,face);
    if(kind===0)piece(0,h*.318,.054,length+.05,.10,.14,pale);
    if(kind===1||kind===5){
      const u=kind===1?length*.04:length*.115,levels=kind===1?3:2;
      for(let i=0;i<levels;i++){
        const y=h*(.346+i*.203);
        piece(u,y,.47,3.85,.1,.98,steel);piece(u,y+.86,.92,3.88,.067,.06,steel);
        for(let k=-4;k<=4;k++)piece(u+k*.45,y+.43,.92,.043,.86,.043,steel);
        for(const edge of [-1,1])piece(u+edge*1.9,y+.85,.49,.047,.05,.83,steel);
        const span=h*.203;
        for(const n of [-.26,.26])piece(u+.98+n,y-span/2,.86,.058,span,.055,steel);
        for(let q=.35;q<span;q+=.36)piece(u+.98,y-q,.85,.57,.036,.055,steel);
      }
    }
    if(kind===2||kind===7){
      const y=h*(kind===2?.39:.286);
      piece(0,y,.16,length+.05,.18,.42,kind===2?pale:trim);
      for(const u of [-.3,0,.3])piece(u*length,1.79,.13,.22,3.07,.26,kind===2?trim:pale);
    }
    if(seed%3===1){
      piece(-length*.43,1.46,.14,.47,.67,.24,lightSteel);
      piece(-length*.43,2.48,.079,.044,1.7,.06,steel);
    }
  }
  function building(x,z,w,d,type,h,seed,sx,sz){
    stamp(fronts[type],facemat[type>>2],x,.22,z,w,h,d);
    box(x,h+.26,z,w+.36,.35,d+.36,type===1||type===5?roof:pale);
    box(x,h+.38,z,w-.3,.19,d-.3,roof);
    for(const side of [-1,1]){
      box(x,h+.59,z+side*(d/2-.08),w,.44,.2,trim);
      box(x+side*(w/2-.08),h+.59,z,.2,.44,d,trim);
    }
    box(x+1,h+1.01,z-1,2.7,.96,1.8,lightSteel);
    for(const k of [-.7,.7])post(x+1+k,h+1.54,z-1,.73,.11,'#525856');
    if(seed%3===0){box(x-3,h+1.57,z+2,3.4,2.3,3.8,concrete);box(x-3,h+2.78,z+2,3.55,.15,3.93,roof);}
    frontage(x,z,w,d,h,type,seed,'x',sx);frontage(x,z,w,d,h,type,seed,'z',sz);
    solids.push({x,z,w,d,kind:'building'});
  }
  const bulbGeSmall=new T.SphereGeometry(.5,10,7);
  for(let ix=0;ix<4;ix++)for(let iz=0;iz<4;iz++){
    const x=coordinates[ix]+BLOCK/2,z=coordinates[iz]+BLOCK/2,seed=ix*13+iz*7;
    const w=BLOCK-2*ROAD;
    // Sidewalk expansion joints and slotted storm drains define the curb at driving height.
    for(let j=-20;j<=20;j+=8)for(const side of [-1,1]){
      box(x+j,.237,z+side*(w/2-1.55),.032,.005,3,'#817c71');
      box(x+side*(w/2-1.55),.237,z+j,3,.005,.032,'#817c71');
    }
    for(const side of [-1,1]){
      box(x+side*11,.243,z+w/2-.13,5.8,.012,.16,'#b76951');
      box(x+w/2-.13,.243,z+side*11,.16,.012,5.8,'#b76951');
    }
    for(let sx=0;sx<2;sx++)for(let sz=0;sz<2;sz++){
      const serial=seed+sx*3+sz*5;
      const palette=iz===0?[5,1,2,7,6,5,3,1]:ix===0?[4,6,3,2,4,1,5,6]:ix===3?[1,7,5,0,3,7,2,5]:[4,3,7,6,2,0,5,1];
      let kind=palette[(ix*5+iz*3+sx*2+sz*5+ix*iz)%8];
      if(ix===2&&iz===2&&sx===0)kind=sz===0?0:6;
      const h=[15.2,17.6,10.7,21.5,16.6,14.4,12.1,23.7][kind]+(serial%3)*.7;
      building(x+(sx-.5)*22.7,z+(sz-.5)*22.7,21.8-(serial%3)*.55,21.8-(serial%2)*.8,kind,h,serial,sx*2-1,sz*2-1);
    }
    for(const side of [-1,1]){
      // Leave the blade sign visible from the approach under the hotel palm.
      const hotelPalm=ix===2&&iz===2&&side===-1;
      // Keep the Foundry Works door landing and shelter clear of the tree pit.
      const foundryStop=ix===3&&iz===2&&side===1;
      const treeZ=foundryStop?z-9:z+(seed%9)-6+(hotelPalm?2.8:0);
      treeSpots.push([x+side*(w/2-1.5)+(hotelPalm?1.48:0),treeZ,7.3+seed%5+(hotelPalm?.9:0),hotelPalm?.78:1]);
      treeSpots.push([x+side*(w/2-1.5),z+14+(seed%3),8.6+seed%4]);
      treeSpots.push([x+side*10,z+side*(w/2-1.5),7.4+seed%4]);
    }
    for(const side of [-1,1]){
      const xx=x+side*(w/2-1);
      // Keep the ferry-plaza lamp beyond the waiting passenger from the taxi approach.
      const ferryEntrance=ix===2&&iz===0&&side===-1;
      const zz=z-(ferryEntrance?22:15);
      footShade(xx,zz,.62,.62);
      post(xx,2.95,zz,.15,5.9,'#52605d');box(xx+side*.67,5.87,zz,1.45,.11,.13,steel);
      box(xx+side*1.38,5.82,zz,.67,.15,.33,lightSteel);box(xx+side*1.38,5.72,zz,.54,.06,.27,'#ffdfab');solid(xx,zz,.25,.25);
      const bx=x+side*(w/2-2),bz=z+7;
      footShade(bx,bz,1.04,2.36);
      for(let k=-1;k<=1;k++)box(bx+k*.17,.67,bz,.148,.065,1.88,'#77614f');
      for(let k=0;k<3;k++)box(bx-side*(.212+k*.022),.82+k*.126,bz,.073,.096,1.88,'#896f54');
      for(const leg of [-.69,.69]){
        footShade(bx,bz+leg,.76,.45);
        box(bx,.44,bz+leg,.38,.416,.075,steel);
        box(bx-side*.237,.82,bz+leg,.049,.57,.065,steel);
      }
      const hz=z+11;
      footShade(xx,hz,.89,.89);
      post(xx,.65,hz,.24,.79,'#ad5831');post(xx,.31,hz,.35,.156,'#744831');
      post(xx,.99,hz,.33,.09,'#b55f35');stamp(bulbGeSmall,mat('#a95932'),xx,1.045,hz,.29,.19,.29);
      box(xx,.76,hz,.46,.15,.17,'#9e5433');
      for(const e of [-1,1])box(xx+e*.22,.76,hz,.06,.2,.2,'#ba7247');
    }
  }
  // Paint is laid only between junctions. Crosswalk bars run across each approach.
  for(const v of coordinates)for(let b=0;b<4;b++){
    const c=coordinates[b]+BLOCK/2,len=BLOCK-25;
    for(const sign of [-1,1]){
      box(v+sign*.16,.012,c,.115,.012,len,yellow);box(c,.012,v+sign*.16,len,.012,.115,yellow);
      for(let j=-18;j<=18;j+=9){
        box(v+sign*4.7,.014,c+j,.13,.014,3.25,white);box(c+j,.014,v+sign*4.7,3.25,.014,.13,white);
      }
    }
  }
  const bulbGe=new T.SphereGeometry(.112,8,6);
  const lightMats={red:new T.MeshBasicMaterial({color:0xff462f}),amber:new T.MeshBasicMaterial({color:0xffb728}),green:new T.MeshBasicMaterial({color:0x56f7a6})};
  const darkbulb=mat('#222d29');
  for(const x of coordinates)for(const z of coordinates){
    for(const dir of [-1,1]){
      for(let k=-7.6;k<=8;k+=1.54){
        box(x+k,.022,z+dir*10.1,.73,.015,2.3,white);box(x+dir*10.1,.022,z+k,2.3,.015,.73,white);
      }
      box(x+dir*4.65,.022,z+dir*12.3,8.55,.016,.22,white);
      box(x-dir*12.3,.022,z+dir*4.65,.22,.016,8.55,white);
    }
    for(const axis of ['x','z'])for(const dir of [-1,1]){
      const sign=dir,sx=axis==='z'?sign:-sign,sz=-sign;
      const setback=signalSetback(x,z,sx,sz),pX=x+sx*setback,pZ=z+sz*setback;
      const hx=x+(axis==='z'?3.4:-9.65)*sign,hz=z-(axis==='x'?3.4:9.65)*sign;
      // The outer approaches stand on grade. Interior corners have a raised walk.
      const onSidewalk=Math.abs(pX)<EDGE && Math.abs(pZ)<EDGE;
      const baseY=onSidewalk ? .2325 : 0;
      footShade(pX,pZ,.64,.64,baseY+.004);
      // A low mounting flange and tapered socket catch the sun around the shaft.
      solids.push({x:pX,z:pZ,w:.24,d:.24,postRadius:.12});
      post(pX,baseY+.026,pZ,.32,.052,'#53605c');
      post(pX,baseY+.121,pZ,.24,.14,'#53605c');
      post(pX,2.77,pZ,.19,5.54,'#53605c');
      // Cant the mast arm from the level landing to the original signal head.
      const armX=hx-pX,armZ=hz-pZ;
      box((hx+pX)/2,5.42,(hz+pZ)/2,Math.hypot(armX,armZ)+.12,.13,.12,steel,Math.atan2(-armZ,armX));
      const face=axis==='z'?sign:sign,dx=axis==='x'?face:0,dz=axis==='z'?face:0;
      box(hx,4.98,hz,axis==='z'?.44:.27,1.15,axis==='z'?.27:.44,'#bd922c');
      for(const [i,col] of ['red','amber','green'].entries()){
        const by=5.31-i*.325;
        stamp(bulbGe,darkbulb,hx+dx*.146,by,hz+dz*.146,1,1,1);
        signals.push({x:hx+dx*.17,y:by,z:hz+dz*.17,ix:x,iz:z,axis,col,gate:x===BRIDGE_X&&z===-EDGE&&axis==='z'&&sign===1});
      }
    }
  }
  // Landmark blades are visible edge-on down the avenues and on both approaches.
  function blade(word,x,z,h,bg,fg,angle=0){
    const letters=word.split(''),image=canvasTexture(144,768,c=>{
      c.fillStyle=bg;c.fillRect(0,0,144,768);c.strokeStyle=fg;c.lineWidth=3;c.strokeRect(8,8,128,752);
      c.fillStyle=fg;c.textAlign='center';c.textBaseline='middle';c.font='bold 88px Georgia';
      letters.forEach((l,i)=>c.fillText(l,72,53+i*(665/(letters.length-1))));
    });
    const m=new T.MeshLambertMaterial({map:image});
    box(x,h,z,1.45,7.9,.43,bg,angle);
    for(const side of [-1,1])box(x+Math.sin(angle)*side*.226,h,z+Math.cos(angle)*side*.226,1.42,7.85,.012,m,angle+(side<0?Math.PI:0));
  }
  blade('HOTEL',12.7,21,7.9,'#244845','#f6d38e');
  blade('RIALTO',-13,43,7.9,'#974e35','#ffdfa0');
  blade('RECORDS',-111,-84.6,7.2,'#365b54','#f7ce69',Math.PI/2);
  blade('MARLOWE',106,84.6,7.2,'#813c37','#f5cf94',Math.PI/2);
  blade('FERRY',12.7,-111,7.4,'#345d61','#fcdda1');
  // A skyline of stepped offices rises behind the street-level masonry.
  // The northern ferry channel meets a western marina. The two inland edges
  // continue into low-rise neighborhoods at the base of the distant towers.
  box(122,-1.45,89,558,2.5,492,'#847f73');
  const outer=[];
  for(let i=-5;i<=6;i++){
    outer.push([181,i*28,Math.abs(i*7+6)%8]);
    outer.push([214+Math.abs(i*3)%9,i*29,(i+13)%8]);
  }
  for(let i=-5;i<=6;i++)for(const z of [183,217])outer.push([i*28,z,(i+10+z)%8]);
  for(const [x,z,k] of outer){
    const w=19+Math.abs(Math.round(x+z))%5,d=17+(k%4)*1.8,h=[16,18,11,24,17,16,13,26][k];
    stamp(fronts[k],facemat[k>>2],x,-.2,z,w,h,d);
    box(x,h-.09,z,w+.3,.34,d+.3,trim);
    if(k%3===0)box(x+1,h+.86,z-1,w*.43,1.87,d*.38,roof);
  }
  const border=EDGE+ROAD+1.2;
  box(border+3.5,-.081,0,7,.17,border*2,'#a69e8e');
  box(border+8.3,-.098,0,2.6,.15,border*2,'#76746c');
  box(0,-.081,border+3.5,border*2+14,.17,7,'#a69e8e');
  const officeTex=canvasTexture(256,512,c=>{
    c.fillStyle='#525c63';c.fillRect(0,0,256,512);
    for(let row=0;row<32;row++)for(let col=0;col<12;col++){
      const v=(row*19+col*37)%27;
      c.fillStyle='rgb('+(86+v)+','+(104+v)+','+(112+v)+')';c.fillRect(col*21.33+2,row*16+1,17,12);
      c.fillStyle='rgba(224,203,165,.35)';c.fillRect(col*21.33+1,row*16,1,14);
    }
  });
  const office=new T.MeshLambertMaterial({map:officeTex});
  const officeFloors=geo.clone(),floorUV=officeFloors.attributes.uv;
  for(let i=0;i<floorUV.count;i++)floorUV.setXY(i,.51+floorUV.getX(i)*.48,.16+floorUV.getY(i)*.29);
  for(let i=0;i<38;i++){
    const angle=i*2.39996,rad=216+(i%4)*24,x=Math.sin(angle)*rad,z=Math.cos(angle)*rad;
    if(z<-130||x<-145)continue;
    const h=30+(i*29)%84,w=14+(i*7)%16;
    // Two setback towers terminate Ocean Drive behind the south-side street wall.
    if(x<-95&&z>155){
      const base=23,upper=i%2?13:17;
      stamp(fronts[7],facemat[1],x,0,z,w,base,w*.77);
      box(x,base+.19,z,w+1,.6,w*.77+1,pale);
      for(let tier=0;tier<2;tier++){
        const span=w*(.83-tier*.19),y=base+upper*tier;
        stamp(officeFloors,facemat[1],x,y+upper/2,z,span,upper,span*.76);
        box(x,y+upper+.16,z,span+.45,.55,span*.76+.4,pale);
      }
      box(x,base+upper*2+1.4,z,w*.31,2.5,w*.24,roof);continue;
    }
    box(x,h/2,z,w,h,w*.76,office);box(x,h+1.8,z,w*.78,3.6,w*.57,trim);
    if(i%3===0){box(x,h+5.4,z,w*.52,3.7,w*.43,office);post(x,h+11,z,.23,11,'#92908a');}
  }
  const streetTrees=await loadStreetTrees(library);
  const trees=makeTrees(texture(A+'street-foliage.webp'),canvasTexture);
  for(const [i,[x,z,h,spread=1]] of treeSpots.entries()){
    const palm=Math.abs(x)<14||Math.abs(z)>120||i%7===0;
    const form=(palm?trees.palm:trees.plane)[spread!==1?0:(i+Math.floor(i/3))%2],height=palm?h:h*.86;
    box(x,.245,z,1.35,.02,1.35,'#696456');solid(x,z,.36,.36);
    if(!palm&&i%5!==0){
      const species=z>40?0:i%4===1?2:3;
      const size=height*(species===2?.76:1);
      for(const {g,m} of streetTrees[species]){g.userData.streetTree=true;stamp(g,m,x,.24,z,size,size,size,i*1.78);}
      continue;
    }
    form.wood.userData.streetTree=form.leaves.userData.streetTree=true;
    stamp(form.wood,form.bark,x,.24,z,height*spread,height,height*spread,i*1.78);
    stamp(form.leaves,trees.leaf,x,.24,z,height*spread,height,height*spread,i*1.78);
  }
  // Guarded waterfront edges close the driveable grid. Open railings keep the bay visible.
  for(const side of [-1,1])for(const axis of ['x','z']){
    for(let t=-154;t<=154;t+=4){
      if(side===-1&&axis==='x'&&Math.abs(t-BRIDGE_X)<ROAD+1.8)continue;
      const coord=side*(EDGE+ROAD+.3),x=axis==='z'?coord:t,z=axis==='z'?t:coord;
      post(x,.55,z,.13,1.1,'#596b68');
      box(x,.89,z,axis==='z'?.08:4,.09,axis==='z'?4:.08,steel);
      box(x,.42,z,axis==='z'?.06:4,.06,axis==='z'?4:.06,steel);
    }
  }
  function submit(g,m,matrices){
    const mesh=new T.InstancedMesh(g,m,matrices.length);
    matrices.forEach((matrix,i)=>mesh.setMatrixAt(i,matrix));
    mesh.computeBoundingBox();
    mesh.castShadow=mesh.boundingBox.max.y>.28;
    // Draw the transparent street scan first, then contact masks, then the glazing.
    if(m===streetSkin)mesh.renderOrder=-2;
    if(m===supportShadow)mesh.renderOrder=-1;
    mesh.receiveShadow=m!==supportShadow;mesh.computeBoundingSphere();
    // Long rows of lights and railings inflate the incremental sphere as
    // instances are added. A box around the complete batch also encloses them.
    const enclosing=mesh.boundingBox.getBoundingSphere(new T.Sphere());
    if(enclosing.radius<mesh.boundingSphere.radius)mesh.boundingSphere.copy(enclosing);
    scene.add(mesh);visibility.add(mesh);
  }
  for(const {g,m,matrices} of batches.values()){
    if(!g.userData.streetTree&&((g.index?.count??0)<950||matrices.length<9)){submit(g,m,matrices);continue;}
    const clusters=new Map();
    for(const matrix of matrices){
      const e=matrix.elements,span=g.userData.streetTree?48:84,key=Math.floor(e[12]/span)+','+Math.floor(e[14]/span);
      if(!clusters.has(key))clusters.set(key,[]);clusters.get(key).push(matrix);
    }
    for(const group of clusters.values())submit(g,m,group);
  }
  const lit={};
  for(const col of Object.keys(lightMats)){
    const mesh=new T.InstancedMesh(bulbGe,lightMats[col],signals.length/3);mesh.frustumCulled=false;scene.add(mesh);lit[col]=mesh;
  }
  let phase=-1;
  function update(c,time,camera,bridgeOpen=false){
    sidewalk.update(camera);
    trackSun(c.x,c.z);
    if(Math.floor(time*5)===phase)return;phase=Math.floor(time*5);
    const counts={red:0,amber:0,green:0};
    for(const s of signals)if((s.gate&&!bridgeOpen?'red':lightState(s.ix,s.iz,s.axis,time))===s.col){
      dummy.position.set(s.x,s.y,s.z);dummy.rotation.set(0,0,0);dummy.scale.setScalar(1);dummy.updateMatrix();
      lit[s.col].setMatrixAt(counts[s.col]++,dummy.matrix);
    }
    for(const [col,m] of Object.entries(lit)){m.count=counts[col];m.instanceMatrix.needsUpdate=true;}
  }
  return {solids,update,streetTrees,trees};
}
