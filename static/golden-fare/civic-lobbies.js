import * as T from 'three';
import {mergeGeometries} from '../destructable-meshes/vendor/BufferGeometryUtils.js';
import {canvasTexture} from './city.js';
import {downtownTexture} from './downtown-batches.js';

// The west parcel line is v=0. The occupied rooms extend east into the plinth.
export const lobbyDepth=4.6;
const plain=0,ashlar=1,timber=2,marble=3,brick=4,verde=5,cast=6,carved=7;

function frontageMaterials(){
  const config={map:downtownTexture('civic-finishes.webp'),vertexColors:true};
  const painted=new T.MeshLambertMaterial(config);
  // Bronze has its own stock metal shader. Its fittings all fit within one atlas tile.
  const bronze=new T.MeshStandardMaterial({...config,metalness:.8,roughness:.30});
  // Stone, wood and brick keep their metre-scaled UVs when the static room is joined.
  // The eight tiles have wrapped gutters. Derivatives come from the unwrapped UV.
  function applyAtlas(s){
    s.vertexShader='attribute float finish; varying float surfaceId;\n'+s.vertexShader.replace(
      '#include <uv_vertex>','#include <uv_vertex>\nsurfaceId=finish;');
    s.fragmentShader='varying float surfaceId;\n'+s.fragmentShader.replace('#include <map_fragment>',`
      float tile=floor(surfaceId+.5);
      vec2 cell=vec2(mod(tile,4.),1.-floor(tile/4.));
      vec2 grid=vec2(4.,2.), span=vec2(496./512.)/grid;
      vec2 atlasUv=(cell+8./512.)/grid+fract(vMapUv)*span;
      diffuseColor*=textureGrad(map,atlasUv,dFdx(vMapUv)*span,dFdy(vMapUv)*span);
    `);
  }
  painted.onBeforeCompile=applyAtlas;
  return {painted,bronze};
}

// Static geometry is joined in frontage coordinates, preserving the two visibility
// distances and keeping transparent windows independent from the opaque fittings.
function roomParts(b,x,z,materials,glass,lamp,wallArt){
  const shell=[],room=[],metal=[],panes=[],pose=new T.Object3D();
  const lamps=[],walls=[],signs=[];
  function add(u,y,v,w,h,d,color,options={},angle=0){
    const {g=b.cube,finish=plain,m,nearby=true,shadow=true}=options;
    const lettering=m?.map?.isCanvasTexture;
    if(m && m!==glass && m!==lamp && m!==wallArt && !lettering){
      b.part(x-v,y,z+u,w,h,d,color,angle-Math.PI/2,{g,m,nearby,shadow});return;
    }
    const geo=g.clone();
    // Keep the shared corner/ring vertices of indexed primitives through the merge.
    if(!geo.index)geo.setIndex(Array.from({length:geo.attributes.position.count},(_,i)=>i));
    pose.position.set(u,y,v);pose.rotation.set(0,angle,0);pose.scale.set(w,h,d);pose.updateMatrix();
    geo.applyMatrix4(pose.matrix);
    if(lettering){signs.push({geo,image:m.map.image});return;}
    if(m===lamp){lamps.push(geo);return;}
    if(m===wallArt){walls.push(geo);return;}
    const {position:p,normal:n,uv}=geo.attributes;
    const tint=new T.Color(m===glass && !options.stained?'#a4c3ba':color);
    const rgb=new T.Uint16BufferAttribute(new Uint16Array(p.count*3),3,true);
    for(let i=0;i<p.count;i++)rgb.setXYZ(i,tint.r,tint.g,tint.b);
    if(finish!==plain && finish!==cast){
      const tileWidth=finish>=verde?1.85:3.8,tileHeight=finish>=verde?1.72:3.2;
      for(let i=0;i<p.count;i++){
        const horizontal=Math.abs(n.getY(i))>.75;
        const across=horizontal||Math.abs(n.getX(i))>Math.abs(n.getZ(i))?x-p.getZ(i):z+p.getX(i);
        uv.setXY(i,across/tileWidth,(horizontal?z+p.getX(i):p.getY(i))/tileHeight);
      }
    }
    geo.setAttribute('color',rgb);
    if(m===glass){
      geo.setAttribute('stained',new T.BufferAttribute(new Float32Array(p.count).fill(options.stained?1:0),1));
      panes.push(geo);return;
    }
    if(finish===cast){
      // Authored fittings use 0..1 UVs. Leadwork uses its original local coordinates.
      for(let i=0;i<p.count;i++){
        const u=T.MathUtils.clamp(uv.getX(i),0,1),v=T.MathUtils.clamp(uv.getY(i),0,1);
        uv.setXY(i,(2+(8+496*u)/512)/4,(8+496*v)/1024);
      }
      metal.push(geo);return;
    }
    geo.setAttribute('finish',new T.Uint8BufferAttribute(new Uint8Array(p.count).fill(finish),1));
    (nearby?room:shell).push(geo);
  }
  function submit(parts,m,nearby=true,shadow=true){
    if(!parts.length)return;
    const g=mergeGeometries(parts);
    b.part(x,0,z,1,1,1,'white',-Math.PI/2,{g,m,nearby,shadow});
    parts.forEach(p=>p.dispose());
  }
  function finish(){
    submit(shell,materials.painted,false);
    submit(room,materials.painted);
    submit(metal,materials.bronze);
    submit(panes,glass,true,false);
    submit(lamps,lamp,true,false);
    submit(walls,wallArt,true,false);
    // Keep the district's original lettering and batch the three signs at this address.
    const row=128,height=signs.length*row;
    const map=canvasTexture(640,height,ctx=>signs.forEach(({geo,image},i)=>{
      ctx.drawImage(image,0,i*row,640,row);
      const uv=geo.attributes.uv;
      for(let j=0;j<uv.count;j++)uv.setY(j,1-(i*row+2+(1-uv.getY(j))*(row-4))/height);
    }));
    submit(signs.map(s=>s.geo),new T.MeshLambertMaterial({map}),true,false);
  }
  return {add,finish};
}

// Each light has a shallow crown and a raised half-round lead came at its edge.
function paneGeometry(points,rise,leading=false){
  const cx=points.reduce((sum,p)=>sum+p[0],0)/points.length;
  const cy=points.reduce((sum,p)=>sum+p[1],0)/points.length;
  const inset=points.map(([x,y])=>[cx+(x-cx)*.945,cy+(y-cy)*.945]);
  const positions=[];
  for(let i=0;i<points.length;i++){
    const j=(i+1)%points.length;
    if(leading){
      positions.push(...points[i],.026,...points[j],.026,...inset[j],0,
        ...points[i],.026,...inset[j],0,...inset[i],0);
    }else positions.push(...inset[i],0,...inset[j],0,cx,cy,rise);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(positions.filter((_,i)=>i%3!==2),2));
  g.computeVertexNormals();return g;
}

function upperSpandrel(){
  const outline=new T.Shape();
  outline.moveTo(-9.95,5.00);
  for(const u of [-4.7,0,4.7]){
    outline.lineTo(u-2.08,5.00);
    outline.lineTo(u-2.08,5.12);
    outline.absellipse(u,5.12,2.08,2.61,Math.PI,0,true);
    outline.lineTo(u+2.08,5.00);
  }
  outline.lineTo(9.95,5.00);outline.lineTo(9.95,8.11);outline.lineTo(-9.95,8.11);outline.closePath();
  return new T.ExtrudeGeometry(outline,{depth:.42,curveSegments:14,bevelEnabled:false});
}

function fanWindow(part,u,style,glazing){
  const y=5.12,v=1.07,rx=2.08,ry=2.61;
  const polar=(r,a)=>[rx*r*Math.cos(a),ry*r*Math.sin(a)];
  const radial=(lo,hi,a,b)=>[polar(lo,a),polar(hi,a),polar(hi,b),polar(lo,b)];
  function panel(points,depth,color,finish,rise=0){
    part(u,y,v+depth,1,1,1,color,{g:paneGeometry(points,rise),finish});
  }
  // A beaded reveal and individually bedded voussoirs project past the spandrel.
  for(let k=0;k<16;k++){
    const a=k*Math.PI/16,b=(k+1)*Math.PI/16;
    panel(radial(1.005,1.045,a,b),.067,'#dfc080',cast,.019);
    panel(radial(1.053,1.124,a,b),.085,k%3===1?'#dcc8a8':'#c5b49c',carved,.037);
  }
  const palettes=[
    ['#99bca6','#729b88','#c7a679','#a8b6a2'],
    ['#be935b','#dfbc8b','#acb69c','#caa679'],
    ['#799c9f','#abbcae','#bea57c','#799d90']
  ];
  function glaze(points,tint,rise){
    part(u,y,v+.024,1,1,1,tint,{g:paneGeometry(points,rise),m:glazing,stained:true,shadow:false});
    part(u,y,v+.025,1,1,1,'#655c4e',{g:paneGeometry(points,0,true),finish:cast});
  }
  const bands=[[.015,.24,.61,.84,1],[.015,.32,.41,.78,1],[.015,.20,.49,.65,1]][style];
  const counts=[[5,7,13,13],[5,9,9,9],[3,5,9,11]][style];
  for(let j=0;j<counts.length;j++){
    const n=counts[j];
    for(let k=0;k<n;k++){
      const a=k*Math.PI/n,b=(k+1)*Math.PI/n,c=(a+b)/2;
      const lo=bands[j],hi=bands[j+1],pal=palettes[style];
      // The left light has pointed leaves, the centre a sunburst, the right stepped chevrons.
      const valley=style===0 && j===1 || style===2 && j===3;
      const pts=radial(lo,hi,a,b);
      if(valley)pts.splice(2,0,polar(hi-(hi-lo)*.53,c));
      else pts.splice(2,0,polar(hi,c));
      glaze(pts,pal[(k+j+(style===1?Math.abs(k-4):0))%4],.007+((k+style)%3)*.005);
      if(valley)glaze([polar(hi,a),polar(hi,c),polar(hi,b),polar(hi-(hi-lo)*.53,c)],pal[(j+2)%4],.016);
    }
  }
  part(u,5.067,v+.06,4.62,.12,.24,'#9a7750',{finish:cast});
}

export function civicLobbies(b,_ashlar,arch){
  // The cab already owns the three baked seat models when the district is built.
  // Borrow their geometry and material without moving the rider meshes.
  const seats=[0,1,2].map(index=>b.scene.getObjectByName('Seated '+index));
  const finishes=frontageMaterials();
  const lamp=new T.MeshLambertMaterial({color:'#ffdfae',emissive:'#ffc67c',emissiveIntensity:.65});
  const outside={nearby:false};
  const brass='#b49258';
  // Reflections gather at the grazing angle of a passing cab. Keep the
  // face-on view clear enough to see the counter and the waiting passenger.
  const glazing=new T.MeshStandardMaterial({vertexColors:true,metalness:.43,roughness:.095,
    envMapIntensity:1.35,transparent:true,opacity:.105,depthWrite:false,side:T.DoubleSide});
  glazing.forceSinglePass=true;
  glazing.onBeforeCompile=shader=>{
    shader.vertexShader='attribute float stained; varying float isStained;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nisStained=stained;');
    shader.fragmentShader='varying float isStained;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',
      'diffuseColor.a += .54*isStained + .34 * pow(clamp(1. - abs(dot(normalize(vViewPosition), normal)), 0., 1.), 3.);\n#include <opaque_fragment>');
  };
  const roomMap=downtownTexture('civic-interiors.webp');
  const wallArt=new T.MeshLambertMaterial({map:roomMap,emissiveMap:roomMap,emissive:'#594b3a'});
  const roomPanels=[false,true].map(station=>{
    const panel=b.flat.clone(),uv=panel.attributes.uv;
    for(let i=0;i<uv.count;i++)uv.setY(i,(station?0:.5)+.003+uv.getY(i)*.494);
    return panel;
  });
  // One turned profile describes the fascia, its undercut and the rolled top bead.
  const crown=new T.LatheGeometry([[0,-.22],[1.58,-.22],[1.71,-.205],[1.76,-.16],
    [1.76,-.11],[1.68,-.085],[1.69,.145],[1.75,.166],[1.77,.203],[1.73,.232],[0,.232]]
    .map(([r,h])=>new T.Vector2(r,h)),28);
  const drum=new T.CylinderGeometry(.5,.5,1,16);
  const stile=new T.CylinderGeometry(.54,.54,1,6,1,true,Math.PI/8);
  const shaft=new T.CylinderGeometry(.5,.5,1,64,1,true);
  const vertices=shaft.attributes.position;
  for(let i=0;i<vertices.count;i++){
    const x=vertices.getX(i),z=vertices.getZ(i),angle=Math.atan2(x,z);
    const r=1-.085*Math.pow(.5+.5*Math.cos(angle*16),1.35);
    vertices.setXYZ(i,x*r,vertices.getY(i),z*r);
  }
  shaft.computeVertexNormals();
  // The ribs stand slightly proud of the fascia. Only their outward faces are exposed.
  const rib=new T.PlaneGeometry(1,1);
  const sweptGlass=new T.CylinderGeometry(.5,.5,1,12,1,true,-.57,1.14);
  const cream='#e0c8a6',terra='#b16d4e',bronze='#776046',iron='#325952',oak='#80543c';

  return function build(station,x,z,width,returnWidth){
    const assembly=roomParts(b,x,z,finishes,glazing,lamp,wallArt),part=assembly.add;
    function plaque(u,y,v,w,h,title,sub,bg){
      part(u,y,v,w,h,1,'white',{g:b.flat,m:b.label(title,sub,bg,'#f5e1ba'),shadow:false});
    }
    function door(u,v,w,h,angle,metal,bank=false){
      const casing={finish:bank?cast:plain};
      const c=Math.cos(angle),s=Math.sin(angle);
      const frame=(du,y,dv,breadth,height,depth,color,options)=>
        part(u+du*c+dv*s,y,v-du*s+dv*c,breadth,height,depth,color,options,angle);
      const base=.25;
      frame(0,base+h/2,0,w-.09,h-.12,1,'white',{g:b.flat,m:glazing,shadow:false});
      for(const edge of [-1,1]){
        frame(edge*(w-.07)/2,base+h/2,0,.085,h,.12,metal,bank?{g:stile,finish:cast}:casing);
      }
      for(const y of [base+.12,base+1,base+h-.06])frame(0,y,0,w,.11,.12,metal,casing);
      frame(w*.32,base+1.08,.095,.055,.40,.065,'#f1d39b',casing);
      if(bank){
        frame(0,base+.19,0,w-.10,.30,.065,'#8e6e4d',casing);
        frame(0,base+.35,.044,w-.10,.028,.04,'#e5c99a',casing);
        frame(0,base+1.06,.088,w-.18,.063,.095,'#f2dea6',casing);
      }
    }
    const end=width/2, middle=station?9.65:10.1;
    const rooms=[[-end,-middle],[middle,end]];
    const frame=station?iron:bronze;

    // One continuous terrazzo floor, the party walls and the ceiling close the recess.
    part(0,.23,-2.0,width,.055,lobbyDepth+.65,station?'#c9bba2':'#dcc8ac',{finish:marble});
    part(0,5.12,-2.0,width,.22,lobbyDepth+.6,'#e8d9b9');
    part(0,2.66,-lobbyDepth+.06,width,4.85,.15,station?'#c9bd94':'#d3b393');
    part(0,.80,-lobbyDepth+.17,width,1.12,.19,station?'#718c75':'#b09372',{finish:timber});
    part(0,1.37,-lobbyDepth+.20,width,.10,.23,frame);
    part(0,2.72,-4.39,middle*2-.50,2.62,1,'white',{g:roomPanels[Number(station)],m:wallArt,shadow:false});
    for(const u of [-end+.18,-middle,middle]){
      part(u,2.66,-1.94,.36,4.84,5.27,'#c1a789',{finish:ashlar,...outside});
    }
    // This return faces an arriving cab across Hollis or Union. Its window looks
    // sideways into the waiting room or the tellers' hall, through the same recess.
    const cornerHead=station?7.32:9.18;
    const returnFront=.67,returnMid=(returnFront-returnWidth)/2,returnSpan=returnWidth+returnFront;
    const returnPart=(v,y,offset,w,h,d,color,options)=>
      part(end+offset,y,v,w,h,d,color,options,Math.PI/2);
    returnPart(returnMid,(cornerHead+3.95)/2,.04,returnSpan,cornerHead-3.95,.56,'#f4d2b9',{finish:brick,...outside});
    returnPart(returnMid,cornerHead+.20,.08,returnSpan+.15,.19,.79,cream,outside);
    returnPart(returnMid,4.16,.16,returnSpan+.12,.33,.80,terra,outside);
    returnPart(returnMid,.69,.05,returnSpan,1.0,.55,cream,{finish:ashlar,...outside});
    const windowLeft=-lobbyDepth+.35,windowRight=-.10;
    for(const [a,bayEnd] of [[-returnWidth,windowLeft],[windowRight,returnFront]]){
      returnPart((a+bayEnd)/2,2.63,.06,bayEnd-a,3.08,.53,'#f4d2b9',{finish:brick,...outside});
    }
    const opening=windowRight-windowLeft,windowMid=(windowLeft+windowRight)/2;
    returnPart(windowMid,2.58,-.18,opening,2.76,1,'white',{g:b.flat,m:glazing,shadow:false});
    for(const v of [windowLeft,windowMid,windowRight])returnPart(v,2.58,-.08,.12,2.88,.29,frame);
    returnPart(windowMid,3.24,-.055,opening,.11,.34,frame);
    returnPart(windowMid,1.15,.12,opening+.42,.14,.79,cream);
    const cap=station?'WAITING ROOM':'EXCHANGE';
    returnPart(returnMid,cornerHead-1.57,.34,returnSpan-.90,1.32,.25,frame);
    returnPart(returnMid,cornerHead-1.57,.48,returnSpan-1.02,1.20,1,'white',
      {g:b.flat,m:b.label(cap,'',station?'#31534b':'#594535','#f2dcaf'),shadow:false});
    for(const [side,[left,right]] of rooms.entries()){
      const span=right-left,center=(left+right)/2,count=station?(side?2:3):(side?3:2);
      const bay=span/count;
      const crown=station?(side?7.32:6.52):(side?9.18:12.36);
      const v=side?.54:.18;
      // The narrower parcel projects past its neighbor, with its own parapet and cornice returns.
      const rear=station?-lobbyDepth:-1.4,front=v+.13;
      part(center,(crown+4.48)/2,(front+rear)/2,span,crown-4.48,front-rear,'#f4d2b9',{finish:brick,...outside});
      part(center,crown+.03,v-.29,span+.12,.23,1.54,terra,outside);
      part(center,crown+.22,v-.31,span+.28,.16,1.68,cream,outside);
      for(let j=0;j<count;j++){
        const u=left+(j+.5)*bay;
        if(!station){
          part(u,2.58,v,bay,4.65,.84,cream,{g:arch,finish:ashlar,...outside});
        }else{
          part(u-bay*.46,2.52,v,bay*.10,4.56,.76,'#f4d2b9',{finish:brick,...outside});
          part(u,4.45,v+.05,bay,.40,1.02,terra);
          part(u,4.70,v+.11,bay+.12,.14,1.17,cream);
        }
        part(u,.55,v-.15,bay,.60,.68,station?iron:terra);
        part(u,.88,v+.04,bay+.06,.12,.84,cream);
        // Back-set sash, transom and deep mullions leave a view across the room.
        part(u,2.57,v-.55,bay-.34,3.35,1,'white',{g:b.flat,m:glazing,shadow:false});
        for(const du of [-.37,0,.37])part(u+bay*du,2.58,v-.42,.105,3.31,.27,frame);
        part(u,3.41,v-.40,bay-.16,.12,.31,frame);
        if(!station){
          const h=crown-5.62;
          part(u,5.31+h/2,v+.15,bay-.80,h,.09,'#434e49');
          for(const du of [-.25,0,.25])part(u+du*(bay-.80),5.31+h/2,v+.24,.10,h,.22,terra);
          part(u,5.31+h*.7,v+.23,bay-.72,.13,.25,cream);
          part(u,5.23,v+.18,bay-.52,.19,.36,cream);
        }else{
          part(u,crown-.67,v+.15,bay-.72,.67,.13,iron);
          for(const du of [-.28,0,.28])part(u+du*bay,crown-.67,v+.25,.09,.73,.21,terra);
        }
        part(u,4.91,-2.28,1.38,.16,.59,frame);
        part(u,4.81,-2.28,1.23,.08,.48,'white',{m:lamp,shadow:false});
      }
      if(side===1){
        part(center,2.70,-4.39,span-.46,3.28,1,'white',{g:roomPanels[Number(station)],m:wallArt,shadow:false});
      }
      if(station){
        // Oak slatted benches face the street beneath a framed departures board.
        part(center,.68,-2.64,span-.95,.15,.64,'#d0a37a',{finish:timber});
        for(const du of [-.34,.34])part(center+du*span,.46,-2.64,.17,.45,.58,iron);
        for(const y of [.99,1.19])part(center,y,-3.0,span-.95,.16,.11,'#c69c76',{finish:timber});
        if(side===0)plaque(center,2.95,-4.42,span*.73,1.0,'BAGGAGE','PARCELS    •    COLLECTION','#29483f');
      }else{
        part(center,.57,-2.05,span-1.12,.63,.65,'#c99d77',{finish:timber});
        part(center,.94,-2.03,span-.92,.11,.84,'#ddcbb0',{finish:marble});
        for(const du of [-.28,.28])part(center+du*span,1.19,-2.13,.68,.38,.13,'#353e3b');
        if(side===0)plaque(center,2.97,-4.42,span*.72,.88,'CASHIERS','ACCOUNTS  •  SETTLEMENT','#594d3e');
        for(const du of [-.15,.16]){
          part(center+du*span,1.18,-1.98,.067,.41,.067,brass);
          part(center+du*span,1.42,-1.98,.56,.22,.28,'#39715b');
          part(center+du*span,1.30,-1.98,.50,.04,.23,'white',{m:lamp,shadow:false});
        }
      }
      // Share the seated residents already baked for this shift's cab and transit.
      const sitter=seats?.[station?1:0];
      if(sitter&&side===1){
        const u=center+bay*.09,seatV=station?-2.48:-2.88;
        if(station){
          const bag=u-1.13;
          part(bag,.54,seatV+.71,.80,.56,.33,'#8e6347');
          for(const dx of [-.23,.23])part(bag+dx,.54,seatV+.71,.047,.58,.35,brass);
          part(bag,.85,seatV+.71,.23,.055,.095,oak);
        }
        if(!station)part(u,.68,seatV,.56,.14,.53,oak);
        part(u,.75,seatV,1,1,1,'white',{g:sitter.geometry,m:sitter.material,shadow:false},station?-.22:.14);
      }
    }
    // A real concourse and a bronze revolving-door banking hall have different thresholds.
    if(station){
      for(const u of [-5.8,0,5.8]){
        for(const side of [-1,1])door(u+side*.78,-.59,1.52,2.74,side*.16,iron);
        part(u,3.24,-.62,3.22,.31,.53,iron);
        part(u,3.83,-.66,3.20,.88,1,'white',{g:b.flat,m:glazing,shadow:false});
        for(const du of [-.82,0,.82])part(u+du,3.83,-.54,.075,.91,.20,iron);
        for(const side of [-1,1]){
          const jamb=u+side*1.79;
          part(jamb,2.59,-.49,.49,4.73,.76,cream,{finish:ashlar});
          part(jamb,.57,-.45,.65,.66,.91,'#b8a789',{finish:ashlar});
          part(jamb,3.93,-.45,.69,.24,.95,terra);
        }
        part(u,4.35,-.53,3.75,.22,.78,cream,{finish:ashlar});
        part(u,4.83,-2.24,1.7,.15,.68,'#4e675c');
        part(u,4.72,-2.24,1.52,.08,.52,'white',{m:lamp,shadow:false});
      }
      // A shallow, lit ticket office sits across the concourse, behind the
      // street-side doors. Its hatch, shutters and clerestory have real depth.
      for(const u of [-4.10,1.70]){
        part(u,1.02,-3.34,4.34,1.48,.47,'#7d926e',{finish:timber});
        part(u,1.85,-3.04,4.56,.17,.80,'#c8b894',{finish:marble});
        part(u,2.65,-3.51,4.21,1.40,.14,'#544f3f');
        part(u,3.38,-3.39,4.28,.19,.39,iron);
        for(const edge of [-1,1]){
          part(u+edge*2.08,2.69,-3.27,.13,1.58,.25,brass);
          part(u+edge*1.38,2.66,-3.35,.055,1.44,.16,iron);
        }
        part(u,3.60,-3.38,4.33,.29,.33,iron);
        part(u,3.60,-3.19,4.08,.17,.075,'white',{m:lamp,shadow:false});
        part(u+.50,2.00,-3.10,.48,.10,.33,brass);
      }
      // Twin opal lamps and the green shade project far enough below the
      // canopy to mark the attended bay at the curb in either direction.
      for(const u of [-6.80,5.80]){
        part(u,3.91,-.88,.082,.83,.084,brass);
        part(u,3.48,-.88,.91,.16,.59,'#355b4b');
        part(u,3.34,-.88,.69,.19,.45,'white',{m:lamp,shadow:false});
      }
      plaque(0,4.52,-4.34,10.3,.75,'TO THE TRAINS','PLATFORMS  1 – 4','#305648');
    }else{
      for(const u of [-7.65,-2.35,2.35,7.65]){
        part(u,2.62,-3.96,.88,4.73,.76,'#e4d3b9',{finish:marble});
        part(u,2.79,-3.42,.33,.85,.24,brass);
        part(u,2.87,-3.22,.25,.64,.20,'white',{m:lamp,shadow:false});
      }
      part(0,.78,-2.75,3.85,1.02,.73,'#bf956d',{finish:timber});
      part(0,1.33,-2.74,4.02,.11,.88,cream,{finish:marble});
      if(seats?.[2]){
        part(.72,.64,-3.52,.57,.14,.51,oak);
        part(.72,.78,-3.52,1,1,1,'white',{g:seats[2].geometry,m:seats[2].material,shadow:false});
      }
      for(const [bay,u] of [-4.7,0,4.7].entries()){
        part(u,3.38,-.48,1,1,1,'#ccaa7c',{g:crown,finish:cast});
        part(u,.286,-.48,3.48,.072,3.48,'#b49773',{g:drum,finish:cast});
        part(u,1.71,-.48,.17,2.85,.17,'#b99561',{g:drum,finish:cast});
        for(const turn of [-Math.PI/2,Math.PI/2]){
          part(u,1.76,-.48,3.29,2.96,3.29,'white',{g:sweptGlass,m:glazing,shadow:false},turn);
          for(const a of [turn-.57,turn+.57]){
            part(u+1.645*Math.sin(a),1.76,-.48+1.645*Math.cos(a),.09,2.96,.12,'#c5ae89',{g:stile,finish:cast},a);
          }
          part(u,.46,-.48,3.30,.27,3.30,'#997854',{g:sweptGlass,finish:cast},turn);
        }
        for(let k=0;k<3;k++){
          const a=.30+bay*.52+k*2*Math.PI/3;
          door(u+.78*Math.cos(a),-.48-.78*Math.sin(a),1.52,2.87,a,'#ceb894',true);
        }
        // Cast ribs catch the light around the circular fascia above the leaves.
        for(let j=0;j<24;j++){
          const a=j*Math.PI/12;
          part(u+1.708*Math.sin(a),3.41,-.48+1.708*Math.cos(a),.032,.196,1,'#e1c595',{g:rib,finish:cast},a);
        }
        // The fanlight opens onto a second, shallow clerestory behind the stone lip.
        part(u,6.55,-1.09,4.44,2.98,.11,'#73573d',{finish:timber});
        part(u,7.79,-.36,4.45,.14,1.68,'#a58c65');
        for(const du of [-2.20,2.20])part(u+du,6.50,-.34,.17,3.0,1.71,'#846c4d');
        const pendant=u+(bay-1)*.41;
        part(pendant,6.99,-.45,.042,1.42,.042,'#997952',{finish:cast});
        part(pendant,6.19,-.45,.48,.37,.48,'#ffd3a0',{g:drum,m:lamp,shadow:false});
        for(const y of [5.99,6.39])part(pendant,y,-.45,.52,.06,.52,'#b69357',{g:drum,finish:cast});
        fanWindow(part,u,bay,glazing);
      }
      part(0,0,.60,1,1,1,'#d1d4c2',{g:upperSpandrel(),finish:verde});
      for(const u of [-7.05,-2.35,2.35,7.05]){
        part(u,2.72,-.42,.58,4.97,.88,'#e4d0b4',{finish:carved});
        part(u,.77,-.36,.74,1.05,.99,'#f0f0da',{finish:verde});
        part(u,1.32,-.34,.78,.10,1.04,'#cfbfa5',{finish:carved});
        part(u,4.90,-.37,.87,.37,1.04,cream,{finish:carved});
        for(const du of [-.18,0,.18])
          part(u+du,3.08,.04,.073,3.44,.12,'#dfd0b7',{finish:carved});
        part(u,2.59,.18,.20,.63,.17,'#725a43',{finish:cast});
        part(u,2.63,.28,.14,.44,.12,'white',{m:lamp,shadow:false});
      }
      // Fitted fluted stone sleeves follow the four portico columns at the curb.
      for(const u of [-9.3,-6.5,6.5,9.3]){
        part(u,.57,2.48,1.35,.65,1.37,'#cdd3c8',{finish:verde});
        part(u,.98,2.48,1.20,.19,1.20,'#e5d7c3',{g:drum,finish:carved});
        part(u,4.44,2.48,1.028,6.82,1.028,'#ecdfc8',{g:shaft,finish:carved});
        for(const y of [1.10,7.72])part(u,y,2.48,1.09,.13,1.09,'#d6c2a6',{g:drum,finish:carved});
      }
      plaque(0,4.52,-4.34,9.6,.78,'TRADING HALL','MEMBERS  •  VISITORS','#554a3a');
    }
    assembly.finish();
  };
}
