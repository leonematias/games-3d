import {studioCanvas} from './studio-artwork.js';
import * as T from 'three';
import {roomCenter} from './lantern-key.js';

function foyerPanel(site){
  const cinema=site.id==='pictures',archive=site.id==='archive',height=archive?285:512;
  const map=studioCanvas(site.id,cinema?1024:512,height,site.color,(draw,ctx)=>{
    draw('foyer',0,cinema?67:0,512,cinema?height-67:height,.006,archive?.206:.006);
    if(cinema){
      draw('secondPoster',512,67,512,445,.006,.006);
      for(const [i,title] of ['HARBOR LIGHTS','PACIFIC CLIPPER'].entries()){
        const x=i*512;ctx.fillStyle=['#30352f','#284f53'][i];ctx.fillRect(x,0,512,67);
        ctx.fillStyle='#f4e4bc';ctx.textAlign='center';ctx.font='bold 39px Georgia';ctx.fillText(title,x+256,47,476);
      }
    }
  });
  return new T.MeshBasicMaterial({map,color:cinema||archive?'#f4ecdf':'#e4dcd1'});
}

function reception(group,{block,tube,paint},site,openings){
  const deskX=site.id==='wardrobe'?-2.6:4.1;
  const door=openings.find(o=>o.axis==='z'&&o.i===4);
  const spans=door?[[-6.83,door.opening-1.8],[door.opening+1.8,6.83]]:[[-6.83,6.83]];
  const usable=spans.filter(([lo,hi])=>hi-lo>3);
  const [lo,hi]=usable.find(([lo,hi])=>deskX>lo+1.35&&deskX<hi-1.35)??usable.sort((a,b)=>(b[1]-b[0])-(a[1]-a[0]))[0];
  const couture=site.id==='wardrobe',w=Math.min(hi-lo-.32,couture?3.35:5.25);
  // The fashion plate belongs beside the monitor and the fitting card, with
  // clear plaster between its frame and the reception nameplate.
  const anchor=couture?deskX-1.95:deskX;
  const cx=Math.max(lo+w/2+.1,Math.min(hi-w/2-.1,anchor));
  const z=7.245,brass='#ad8c58',dark='#404646',ivory='#ddceb1';
  const part=(x,y,forward,sw,h,d,c)=>block(cx+x,y,z+forward,sw,h,d,c);
  const round=(x,y,forward,r,coat)=>{
    const disk=new T.Mesh(new T.CircleGeometry(r,24),paint(coat));disk.position.set(cx+x,y,z+forward);group.add(disk);
  };
  const face=foyerPanel(site);
  function print(tile,x,y,width,height,offset=.16){
    const geo=new T.PlaneGeometry(width,height);
    if(site.id==='pictures'){
      const uv=geo.attributes.uv;
      for(let i=0;i<uv.count;i++)uv.setX(i,(tile+.003+uv.getX(i)*.994)/2);
    }
    const mesh=new T.Mesh(geo,face);mesh.position.set(cx+x,y,z+offset);group.add(mesh);
  }
  const side=(dx,y,f,sw,h,d,c)=>{for(const v of [-1,1])part(v*dx,y,f,sw,h,d,c);};
  if(site.id==='radio'){
    const size=Math.min(2.48,w-.50);
    part(0,2.08,.02,w,2.82,.11,'#5e503e');
    part(0,2.08,.09,size+.14,size+.15,.10,brass);print(0,0,2.08,size,size);
    for(let i=0;i<3;i++){const span=(w-size)/2-.08;
      if(span>.08)side((w+size)/4,1.90+i*.18,.105,span,.064,.09,brass);}
    part(0,3.56,.08,w*.63,.11,.10,'#937145');
  }else if(site.id==='wardrobe'){
    const width=Math.min(w*.55,2.0);
    part(0,1.96,.01,w,2.98,.10,'#925f65');
    for(const s of [-1,1])for(let i=0;i<3;i++)part(s*(width*.61+i*.13),2.01,.09,.071,2.75-i*.19,.10,['#c79d7a','#b4916f','#ddbd90'][i]);
    part(0,2.06,.09,width+.22,2.63,.10,brass);part(0,2.06,.14,width+.11,2.51,.06,ivory);
    print(0,0,2.06,width-.03,2.36,.18);part(0,.76,.16,width+.45,.08,.28,'#ac8a6d');
  }else if(site.id==='foley'){
    const width=Math.min(2.35,w*.54);
    part(0,1.95,.02,w,2.47,.13,'#536966');
    const x=-w*.16;
    part(x,2.08,.10,width+.12,1.98,.12,brass);print(0,x,2.08,width,1.84,.176);
    const gx=w*.372;
    for(const [j,y] of [2.12,2.83].entries()){
      round(gx,y,.106,.305,dark);round(gx,y,.113,.247,'#ddcfab');
      part(gx+.04,y+.055,.13,.025,.31,.022,'#423b34').rotation.z=j?.56:-.68;
      for(let n=-2;n<=2;n++){const a=n*.50;part(gx+Math.sin(a)*.195,y+Math.cos(a)*.195,.14,.022,.06,.018,dark).rotation.z=-a;}
    }
    part(0,.75,.13,w+.16,.10,.22,'#647976');
  }else if(site.id==='pictures'){
    const width=Math.min(1.64,w*.38),spacing=width*.59;
    part(0,1.97,.02,w,2.78,.12,'#5b453d');
    for(let i=0;i<2;i++){
      const x=spacing*(i?1:-1);part(x,2,.09,width+.16,2.45,.10,brass);print(i,x,2,width,2.29);
      part(x,3.28,.16,width+.25,.105,.26,'#b69765');
    }
    part(0,.65,.10,w+.15,.12,.24,'#8d7052');
  }else{
    const width=Math.min(w-.62,4.15);
    part(0,2.03,.02,w,2.14,.14,'#556a6b');part(0,2.03,.10,width+.16,1.65,.11,brass);
    print(0,0,2.03,width,1.53,.164);
    for(const sign of [-1,1]){
      const roller=tube(cx+sign*(width/2+.13),1.99,z+.18,.073,.073,1.77,'#9c9781',12);
      roller.scale.z=.82;
    }
    part(0,1.09,.14,w+.06,.13,.28,'#879493');
    for(const y of [1.20,2.88])part(0,y,.12,width+.38,.049,.10,'#acaa96');
  }

  // These details sit within the existing reception desk and its counter.
  const deskZ=10.4;
  const body=['#625342','#895b63','#53645d','#634e49','#5d6c71'][site.index];
  block(deskX,.46,deskZ+.606,3.65,.77,.045,body);
  for(let i=-6;i<=6;i++){
    const sw=site.id==='wardrobe'?.055:.04;
    block(deskX+i*.25,.48,deskZ+.64,sw,.61,.04,i%3?body:brass);
  }
  block(deskX,.13,deskZ+.635,3.69,.065,.06,brass);
  const lampX=deskX+(site.id==='wardrobe'?-1.40:1.38);
  tube(lampX,1.10,deskZ+.06,.18,.22,.09,brass,16);
  tube(lampX,1.30,deskZ+.06,.035,.042,.36,brass,12);
  if(site.id==='wardrobe'){
    tube(lampX,1.58,deskZ+.06,.16,.31,.31,'#eed9b0',16);
  }else{
    const shade=tube(lampX,1.57,deskZ+.06,.105,.25,.17,site.id==='radio'?'#497167':'#798478',16);
    shade.scale.x=1.4;
  }
}

function ceilingCanvas(site){
  const size=640,c=document.createElement('canvas');c.width=c.height=size;
  const ctx=c.getContext('2d');
  const colors={
    radio:['#555a50','#8c806b','#494d43','#b29464'],
    wardrobe:['#b8ab99','#ddcbb1','#9e8d80','#c2a687'],
    foley:['#68766e','#96a091','#43544f','#71847a'],
    pictures:['#333e47','#47535a','#29353b','#616869'],
    archive:['#91a19d','#bac4b6','#748682','#9aa590']
  }[site.id];
  const [shade,base,deep,trim]=colors;
  ctx.fillStyle=shade;ctx.fillRect(0,0,size,size);
  const grad=ctx.createRadialGradient(318,286,24,320,320,438);
  grad.addColorStop(0,base);grad.addColorStop(.78,shade);grad.addColorStop(1,deep);
  ctx.fillStyle=grad;ctx.fillRect(0,0,size,size);
  function outline(x,y,w,h,color,line){
    ctx.lineWidth=line;ctx.strokeStyle=color;ctx.strokeRect(x,y,w,h);
  }
  function beam(x,y,w,h){
    ctx.fillStyle=deep;ctx.fillRect(x-2,y-2,w+5,h+5);
    ctx.fillStyle=trim;ctx.fillRect(x,y,w,h);
    ctx.fillStyle=base;ctx.fillRect(x,y,w,1);
  }
  if(site.id==='radio'){
    for(let i=0;i<3;i++)outline(21+i*10,21+i*10,598-i*20,598-i*20,i===1?trim:deep,i===1?3:5);
    for(const x of [106,320,534])for(const y of [126,320,514]){
      ctx.beginPath();ctx.ellipse(x,y,65,42,0,0,Math.PI*2);ctx.strokeStyle=deep;ctx.lineWidth=4;ctx.stroke();
    }
  }else if(site.id==='wardrobe'){
    // Small pressed-tin rosettes soften the terrace without more meshes.
    for(let y=40;y<size;y+=80)for(let x=40;x<size;x+=80){
      for(let i=0;i<4;i++){
        const a=i*Math.PI/2;ctx.save();ctx.translate(x,y);ctx.rotate(a);
        ctx.beginPath();ctx.ellipse(0,-8,4,7,0,0,2*Math.PI);ctx.strokeStyle='rgba(92,74,67,.23)';ctx.lineWidth=1.5;ctx.stroke();ctx.restore();
      }
    }
    for(const inset of [18,30,48])outline(inset,inset,size-2*inset,size-2*inset,trim,3);
  }else if(site.id==='foley'||site.id==='pictures'){
    for(let i=0;i<640;i+=19){ctx.fillStyle='rgba(18,34,34,.17)';ctx.fillRect(0,i,640,2);}
    for(const y of [97,320,543])beam(0,y,640,7);
    if(site.id==='pictures')for(const x of [94,319,544])beam(x,0,6,640);
  }else{
    for(let col=0;col<3;col++)for(let row=0;row<3;row++){
      const x=col*208+16,y=row*208+16;
      outline(x,y,192,192,deep,7);outline(x+7,y+7,178,178,trim,3);
    }
  }
  // Fine stipple in the plaster breaks up broad bands when the camera tilts up.
  let seed=147;const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  for(let n=0;n<10500;n++){
    ctx.fillStyle=n%2?'rgba(236,232,212,.06)':'rgba(22,28,24,.07)';
    ctx.fillRect(rand()*size,rand()*size,1+rand()*1.4,1);
  }
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  return new T.MeshBasicMaterial({map});
}

export function studioArchitecture(group,tools,site,openings,walls,customFoyer){
  const {block,tube}=tools;
  if(!customFoyer)reception(group,tools,site,openings);
  const bronze='#a18962',ivory='#dfd2b7',dark='#4a5250';
  const frame=['#806749','#aa8278','#667972','#4d555a','#86928e'][site.index];
  for(const {axis,across,opening} of openings){
    function molding(offset,y,length,h,depth,coat){
      if(axis==='x')return block(across,y,opening+offset,depth,h,length,coat);
      return block(opening+offset,y,across,length,h,depth,coat);
    }
    for(const sign of [-1,1]){
      molding(sign*1.73,1.61,.14,3.2,.42,frame);
      if(site.id==='foley'||site.id==='pictures'){
        molding(sign*1.80,.25,.25,.5,.47,dark);
      }else{
        molding(sign*1.80,.21,.25,.42,.49,frame);
        molding(sign*1.72,3.0,.23,.19,.47,bronze);
      }
    }
    molding(0,3.23,3.62,.14,.47,frame);
    if(site.id==='radio'||site.id==='wardrobe'){
      molding(0,3.34,3.80,.073,.46,bronze);
      molding(0,3.40,3.30,.056,.43,frame);
    }else if(site.id==='archive')molding(0,3.34,3.85,.10,.47,'#acb2a5');
  }
  // Extruded trim at the plaster/ceiling joint gives the rooms a readable
  // perimeter. The applied bands follow the exact solid partition spans.
  const crownColors=[
    ['#776c5c','#a5916f'],['#b59b87','#d6bfa1'],['#536962','#76877c'],
    ['#3b484c','#697477'],['#80908d','#a9afa4']
  ][site.index];
  for(const wall of walls){
    const crossX=wall.w<wall.d;
    const span=Math.max(wall.w,wall.d),thick=Math.min(wall.w,wall.d);
    function rail(y,rise,projection,tint,length=span,offset=0){
      block(wall.x+(crossX?0:offset),y,wall.z+(crossX?offset:0),
        crossX?thick+projection*2:length,rise,crossX?length:thick+projection*2,tint);
    }
    rail(4.46,.14,.072,crownColors[0]);rail(4.56,.078,.12,crownColors[1]);
    if(site.id==='foley'){
      rail(4.16,.082,.046,crownColors[0]);
      for(let at=-span*.5+1.3;at<span*.5-.2;at+=3.4)rail(4.16,.15,.064,crownColors[1],.073,at);
    }else if(site.id==='pictures'){
      rail(4.25,.29,.045,crownColors[0]);
    }else if(site.id==='radio'||site.id==='wardrobe'){
      rail(4.29,.035,.05,crownColors[1]);
    }
  }
  let ceilingMat,glazing;
  function light(){return glazing??=new T.MeshBasicMaterial({color:site.id==='archive'?'#eeeede':'#ffebc0'});}
  function ceiling(i){
    const {x,z}=roomCenter(i),major=i===4||i===7;
    ceilingMat??=ceilingCanvas(site);
    const lid=new T.Mesh(new T.PlaneGeometry(14,14).rotateX(Math.PI/2),ceilingMat);
    lid.position.set(x,4.63,z);group.add(lid);
    if(site.id==='radio'){
      // Low drum lights sit in bronze stepped trays.
      for(const d of [-3.6,3.6]){
        tube(x,4.54,z+d,.65,.73,.13,bronze,16);
        tube(x,4.42,z+d,.58,.49,.15,light(),16);
        if(major)tube(x,4.31,z+d,.31,.27,.065,'#cbb08a',16);
      }
    }else if(site.id==='wardrobe'||site.id==='archive'){
      const frameColor=site.id==='wardrobe'?'#b29275':'#70847c';
      const length=major?5.1:3.8;
      block(x,4.53,z,2.67,.17,length+.19,frameColor);
      block(x,4.427,z,2.43,.065,length-.04,light());
      for(const sx of [-.75,0,.75])block(x+sx,4.38,z,.054,.044,length+.04,frameColor);
      for(const dz of [-length*.30,0,length*.30])block(x,4.38,z+dz,2.53,.044,.054,frameColor);
      if(site.id==='wardrobe'&&major)for(const sx of [-1.49,1.49])block(x+sx,4.56,z,.075,.08,length+.44,ivory);
    }else if(site.id==='foley'){
      for(const dz of [-3.6,3.6]){
        block(x,4.49,z+dz,13.7,.19,.18,'#55675f');
        for(const dx of [-2.45,2.45]){
          tube(x+dx,4.29,z+dz,.032,.042,.34,dark,8);
          tube(x+dx,4.01,z+dz,.095,.34,.22,'#536f61',12);
          tube(x+dx,3.89,z+dz,.286,.246,.056,light(),12);
        }
      }
    }else{
      for(const dz of [-3.6,3.6]){
        block(x,4.47,z+dz,13.6,.12,.12,dark);
        for(const dx of [-2.7,2.7]){
          const lamp=tube(x+dx,4.23,z+dz,.14,.20,.39,'#343e43',10);
          lamp.rotation.z=dx<0?-.24:.24;
          const lens=tube(x+dx+(dx<0?-.049:.049),4.03,z+dz,.165,.165,.035,light(),10);
          lens.rotation.z=lamp.rotation.z;
        }
      }
    }
  }
  return {ceiling,light};
}
