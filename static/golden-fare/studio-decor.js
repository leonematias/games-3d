import {studioBackwall} from './studio-backwalls.js';
import * as T from 'three';
import {roomCenter} from './lantern-key.js';
import {canvasTexture} from './city.js';

// All six lithographs share one GPU texture. Individual quads select a print via UVs.
const finishes=new Map();
function print(group,atlas,tile,x,y,z,width,height,yaw=0){
  if(!finishes.has(atlas)){
    const sheet=new T.TextureLoader().load('/games-3d/static/golden-fare/assets/lantern-'+atlas+'.webp');
    sheet.colorSpace=T.SRGBColorSpace;sheet.anisotropy=8;
    const material=new T.MeshLambertMaterial({map:sheet,color:'#fff8e9'});
    material.userData.sharedMap=true;finishes.set(atlas,material);
  }
  const face=new T.PlaneGeometry(width,height),uv=face.getAttribute('uv');
  const col=tile%3,row=Math.floor(tile/3);
  for(let i=0;i<uv.count;i++)uv.setXY(i,(col+.006+uv.getX(i)*.988)/3,(1-row+.004+uv.getY(i)*.992)/2);
  const image=new T.Mesh(face,finishes.get(atlas));image.rotation.y=yaw;image.position.set(x,y,z);group.add(image);
}
function poster(group,tools,tile,x,y,z,width,yaw=0){
  const height=width*1.5;
  tools.block(x,y,z,width+.12,height+.12,.09,'#795e3d').rotation.y=yaw;
  print(group,'posters',tile,x+.055*Math.sin(yaw),y,z+.055*Math.cos(yaw),width,height,yaw);
}
// An open-front touring wardrobe. Its back and ends mask the same span and
// depth used by the patrol and minimap, including in oblique views.
export function fittingWardrobe(group,{block,strut,tube,paint},rack,wine){
  const {x:rackX,z,w,d,h}=rack;
  const ivory='#f2deb4',ink='#354649',brass='#c69d55',hanger='#926f50';
  const board=.09,innerWidth=w-2*board,drawerInset=.055;
  block(rackX,h/2,z-(d-board)/2,innerWidth,h,board,'#718e90');
  for(const side of [-1,1]){
    block(rackX+side*(w-board)/2,h/2,z,board,h,d,'#63483d');
    const drawerX=rackX+side*innerWidth/4;
    block(drawerX,.14,z+(board-drawerInset)/2,innerWidth/2-.018,.28,d-board-drawerInset,hanger);
    block(drawerX,.16,z+d/2-drawerInset+.021,.32,.045,.045,brass);
  }
  const gownX=rackX-1.22,jacketX=rackX,pageX=rackX+1.22;
  for(const x of [gownX,jacketX,pageX]){
    strut([x,2.14,z],[x,1.94,z],.022,ink);
    for(const side of [-1,1])strut([x,1.94,z],[x+side*.31,1.78,z],.038,hanger);
  }

  // A pinched waist and scalloped taffeta skirt give the gown a silhouette at aisle distance.
  const profile=[[.53,.30],[.53,.34],[.30,1.02],[.17,1.36],[.25,1.60],[.24,1.68]];
  const skirt=new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),32);
  const vertices=skirt.attributes.position;
  for(let i=0;i<vertices.count;i++){
    const x=vertices.getX(i),y=vertices.getY(i),depth=vertices.getZ(i);
    const pleat=1+.10*Math.cos(8*Math.atan2(x,depth))*Math.max(0,1.36-y);
    vertices.setXYZ(i,x*pleat,y,depth*pleat*.54);
  }
  skirt.computeVertexNormals();
  const gown=new T.Mesh(skirt,paint('#38736e'));gown.position.set(gownX,0,z);group.add(gown);
  for(const side of [-1,1])strut([gownX+side*.19,1.65,z],[gownX+side*.21,1.84,z],.035,'#38736e');
  tube(gownX,1.36,z,.18,.19,.07,brass).scale.z=.56;

  // Cut the jackets and their contrasting facings from shallow, bevelled panels.
  function panel(x,outline,back,depth,color){
    const shape=new T.Shape(outline.map(([u,v])=>new T.Vector2(u,v)));
    const cut=new T.ExtrudeGeometry(shape,{depth,bevelSegments:1,bevelSize:.009,bevelThickness:.008});
    const piece=new T.Mesh(cut,paint(color));piece.position.set(x,0,z+back);group.add(piece);
  }
  const coat=[[0,1.87],[.32,1.79],[.42,1.69],[.51,1.08],[.38,1.05],[.28,1.46],
    [.25,1.25],[.30,.91],[.06,.88],[0,.97],[-.06,.88],[-.30,.91],[-.25,1.25],
    [-.28,1.46],[-.38,1.05],[-.51,1.08],[-.42,1.69],[-.32,1.79]];
  panel(jacketX,coat,-.09,.18,ivory);
  panel(pageX,coat,-.09,.18,wine);
  for(const s of [-1,1]){
    panel(jacketX,[[s*.09,1.86],[s*.25,1.78],[s*.17,1.67],[s*.22,1.65],[0,1.32]],.10,.012,ink);
    panel(jacketX,[[0,1.79],[s*.085,1.83],[s*.085,1.74]],.12,.014,ink);
    block(pageX+s*.20,1.80,z+.035,.19,.044,.15,brass).rotation.z=-s*.20;
    block(pageX+s*.45,1.14,z+.104,.125,.046,.022,brass).rotation.z=s*.18;
    for(const y of [1.61,1.44,1.27]){
      tube(pageX+s*.105,y,z+.112,.028,.028,.023,brass,10).rotation.x=Math.PI/2;
    }
  }
  block(pageX,1.85,z,.24,.10,.18,ink);
}

// The header, strike plate and enamel record cradle share a single painted batch.
export function rainRig(group,{block,tube,strut},x,z,record,recordYaw){
  const material=new T.MeshLambertMaterial({vertexColors:true});
  const clock={value:0};
  const headerZ=z-.30,headerY=2.34,plateY=.50,waterTop=headerY-.21;
  material.onBeforeCompile=shader=>{
    shader.uniforms.rainTime=clock;
    shader.vertexShader='uniform float rainTime;\nattribute float dropPhase;\n'+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      if(dropPhase >= 0.0){
        float fall=fract(rainTime+dropPhase);
        float halfLength=mix(0.050,0.158,fall);
        float travel=fall*(0.30+0.70*fall);
        float center=mix(${waterTop}-halfLength,${plateY+.0275}+halfLength,travel);
        transformed.y=center+(position.y-${waterTop})*(halfLength/0.158);
      }`);
  };
  function finish(piece,color){
    const geometry=piece.geometry,count=geometry.attributes.position.count;
    const tint=new T.Color(color),colors=new Float32Array(count*3);
    for(let i=0;i<count;i++)tint.toArray(colors,i*3);
    geometry.setAttribute('color',new T.BufferAttribute(colors,3));
    geometry.setAttribute('dropPhase',new T.BufferAttribute(new Float32Array(count).fill(-1),1));
    return piece;
  }
  const pipe='#ad7552',steel='#51636b',enamel='#35574e',brass='#dbab5e',red='#9f4e39';
  finish(block(record.x,.92,record.z,.99,.06,.66,material),enamel).rotation.y=recordYaw;
  finish(block(x,.41,z,3.55,.12,1.45,material),enamel);
  finish(block(x,plateY-.03,z,3.29,.08,1.16,material),steel);
  for(let i=-7;i<=7;i++)finish(block(x+i*.215,plateY,z,.065,.055,1.12,material),'#99aaa0');
  for(const side of [-1,1]){
    finish(block(x,.52,z+side*.67,3.55,.18,.08,material),enamel);
    finish(block(x+side*1.73,.52,z,.09,.18,1.32,material),enamel);
    const post=x+side*1.56;
    finish(strut([post,.45,headerZ],[post,headerY,headerZ],.069,material),pipe);
    finish(tube(post,.64,headerZ,.12,.12,.16,material,12),brass);
  }
  finish(strut([x-1.63,headerY,headerZ],[x+1.63,headerY,headerZ],.085,material),pipe);

  const valveX=x+1.56,valveY=1.41,valveZ=z+.02;
  finish(strut([valveX,valveY,headerZ],[valveX,valveY,valveZ],.08,material),brass);
  const wheel=finish(new T.Mesh(new T.TorusGeometry(.235,.035,6,20),material),red);
  wheel.position.set(valveX,valveY,valveZ);group.add(wheel);
  finish(tube(valveX,valveY,valveZ,.065,.065,.09,material,12),brass).rotation.x=Math.PI/2;
  for(let i=0;i<3;i++){
    const angle=i*Math.PI*2/3;
    finish(strut([valveX,valveY,valveZ],[valveX+.23*Math.cos(angle),valveY+.23*Math.sin(angle),valveZ],.023,material),red);
  }

  // A dark belly reads against the plaster; a pale glint catches the light over the wainscot.
  const profile=[[0,-1],[.039,-.79],[.051,-.46],[.044,-.09],[.014,.67],[0,1]];
  const bead=new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y*.158)),8);
  const positions=bead.attributes.position,colors=new Float32Array(positions.count*3);
  const glass=new T.Color('#398396'),glint=new T.Color('#dcf8fa');
  for(let v=0;v<positions.count;v++){
    const bright=positions.getZ(v)>0 && positions.getX(v)<=0 && positions.getY(v)>-.10;
    (bright?glint:glass).toArray(colors,3*v);
  }
  bead.setAttribute('color',new T.BufferAttribute(colors,3));
  for(let i=0;i<7;i++){
    const outletX=x+(i-3)*.42;
    finish(tube(outletX,headerY-.12,headerZ,.08,.045,.17,material,12),brass);
    for(let j=0;j<3;j++){
      const geometry=bead.clone();
      geometry.setAttribute('dropPhase',new T.BufferAttribute(new Float32Array(positions.count).fill(j/3+i*.381),1));
      const drop=new T.Mesh(geometry,material);
      drop.position.set(outletX,waterTop,headerZ);group.add(drop);
    }
  }
  return time=>{clock.value=(time*1.73)%1;};
}

export function moonlightBooth(group,tools,x,z){
  const {block,strut}=tools;
  const wood='#926f50',trim='#f2deb4';
  block(x,1.425,z-.065,4.2,2.85,.39,wood);
  // One painted face carries both signs. Leave the patrol-side bay in plain enamel.
  const map=canvasTexture(640,432,c=>{
    c.fillStyle='#87a39d';c.fillRect(0,0,640,432);
    c.fillStyle='#183a3d';c.fillRect(0,0,640,120);
    c.strokeStyle='#d6ba86';c.lineWidth=3;c.strokeRect(7,7,626,106);
    c.fillStyle='#fff0cd';c.font='bold 74px Georgia';c.textAlign='center';
    c.fillText('MOONLIGHT',320,87,578);
    // Recessed glass and a dark kick panel below the counter.
    c.fillStyle='#334e51';c.fillRect(202,132,218,174);
    c.fillStyle='#6d9291';c.fillRect(211,180,200,119);
    c.fillStyle='#fff0cd';c.font='bold 31px Georgia';c.fillText('TICKETS',311,166);
    c.fillStyle='#355956';c.fillRect(202,305,218,127);
    c.fillStyle='#9baea0';
    for(let u=218;u<415;u+=23)c.fillRect(u,323,4,94);
  });
  const face=new T.Mesh(new T.PlaneGeometry(4.16,2.81),new T.MeshBasicMaterial({map}));
  face.position.set(x,1.425,z+.133);group.add(face);
  poster(group,tools,3,x-1.47,1.07,z+.182,.82);
  const windowX=x-.06,sillY=.86;
  block(windowX,sillY,z+.18,1.58,.09,.16,trim);
  for(const dx of [-.71,.71])block(windowX+dx,1.43,z+.16,.055,1.14,.05,wood);
  for(let i=0;i<=6;i++){
    const angle=i*Math.PI/6;
    strut([windowX,sillY+.05,z+.18],
      [windowX+.39*Math.cos(angle),sillY+.05+.39*Math.sin(angle),z+.18],.018,trim);
  }
}
function studioLoadingDock(group,{block,sign},b){
  const stage=b.id==='pictures';
  if(!stage&&b.id!=='archive')return;
  const x=b.x,z=b.z-19.5,steel='#48636a',stone='#f1ddbb',brass='#dbab5e';
  const width=stage?8.8:5.8,height=stage?5.0:3.8,doorX=x+7.6;
  // The north walls face the causeway approach. Freight enters on this side of the lot.
  block(doorX,height/2+.17,z-.09,width+.6,height+.25,.16,steel);
  print(group,'scenery',2,doorX,height/2+.16,z-.19,width,height,Math.PI);
  for(const s of [-1,1]){
    block(doorX+s*(width/2+.24),height/2+.17,z-.20,.27,height+.3,.26,stone);
    block(doorX+s*(width/2-.35),.36,z-.30,.24,.62,.32,steel);
  }
  block(doorX,height+.40,z-.37,width+1.0,.18,.8,steel);
  for(const s of [-1,1])block(doorX+s*(width/2-.42),height+.28,z-.61,.58,.08,.28,'#ffe4ae');
  sign(stage?'SOUNDSTAGE  A':'FILM  RECEIVING',x-8.7,4.31,z-.17,stage?11.5:10.9,1.35,stage?'#744b3d':'#465976',stone).rotation.y=Math.PI;
  for(const dx of [-16,-8,0,8,16]){
    const at=x+dx,y=stage?9.0:7.4;
    print(group,'scenery',stage?0:4,at,y,z-.14,4.8,1.62,Math.PI);
    block(at,y-.86,z-.24,5.09,.13,.31,brass);
  }
  for(const dx of [-19,-1.8,19])block(x+dx,stage?5.55:4.78,z-.11,.39,stage?10.75:9.15,.25,steel);
}

export function studioFrontArt(group,tools,b){
  studioLoadingDock(group,tools,b);
  const front=b.z+19.5;
  const glazing=[0,1,0,4,4][b.index];
  for(const bay of [-2,-1,1,2]){
    for(const pane of [-1,1])print(group,'scenery',glazing,b.x+bay*8+pane*1.4,4.1,front+.25,2.65,3.59);
  }
  print(group,'scenery',3,b.x,1.70,front+.42,3.26,3.12);
  for(const side of [-1,1]){
    for(const offset of [-12,12]){
      const loading=b.index===2||b.index===3;
      print(group,'scenery',loading?2:glazing,b.x+side*22.05,loading?3.3:4.2,b.z+offset,loading?6.5:4.1,loading?6.2:4.4,side*Math.PI/2);
    }
    poster(group,tools,side<0?b.index:5,b.x+side*4.55,2.39,front+.34,2.28);
  }
  // The loading side faces drivers arriving from the causeway.
  poster(group,tools,b.index,b.x+22.08,5.62,b.z,5.8,Math.PI/2);
}
export function studioRoomArt(group,tools,b){
  studioBackwall(group,tools,b);
  // A projection still at the back of the lobby gives the visitor a visual landmark on return.
  poster(group,tools,b.index,4.2,2.45,20.77,2.26,Math.PI);
  for(const i of [0,2,6,8]){
    const {x,z}=roomCenter(i);
    if(i===0||i===2)print(group,'scenery',b.id==='pictures'?5:b.id==='archive'?4:0,x+4.35,2.25,z-6.75,3.1,2.53);
    // End walls of the corner rooms have no inner doorways.
    const side=i%3===2?1:-1;
    poster(group,tools,(i===b.target?b.index:(i+b.index+1)%6),x+side*6.77,2.55,z+.6,2.55,-side*Math.PI/2);
  }
}
