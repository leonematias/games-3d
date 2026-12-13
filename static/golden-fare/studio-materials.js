import {studioCanvas} from './studio-artwork.js';
import {bakeStudioFloor,floorLightingUV} from './studio-lighting.js';
import * as T from 'three';
import {roomCenter} from './lantern-key.js';

function swatch(site,layer,fallback){
  const map=studioCanvas(layer==='plaster'?'plaster':site.id,512,512,fallback,draw=>draw(layer));
  const wrap=site.id==='pictures'&&layer==='floor'?T.RepeatWrapping:T.MirroredRepeatWrapping;
  map.wrapS=map.wrapT=wrap;
  return map;
}
const finishes={
  radio:{floor:'#647774',panel:'#8d7653',wall:'#d5c7aa',trim:'#786445',metal:'#846742',glass:'#ffdf9e',scale:1.85},
  wardrobe:{floor:'#a48166',panel:'#9b6c77',wall:'#efd2c7',trim:'#985c60',metal:'#976e4b',glass:'#ffe8c6',scale:2.25},
  foley:{floor:'#707c82',panel:'#849c8a',wall:'#cbdad1',trim:'#61796b',metal:'#566568',glass:'#f7e9b8',scale:3.0},
  pictures:{floor:'#98755a',panel:'#7c6150',wall:'#aab9b9',trim:'#555d60',metal:'#4b545a',glass:'#ffcb83',scale:3.5},
  archive:{floor:'#c1b9a7',panel:'#929da4',wall:'#cedadd',trim:'#667681',metal:'#747568',glass:'#fff3cb',scale:2.5}
};
const ease=(n,lo,hi)=>T.MathUtils.smoothstep(n,lo,hi);
const local=n=>n-14*Math.round(n/14);

function nameplates(site){
  const sheet=document.createElement('canvas');sheet.width=1024;sheet.height=640;
  const ctx=sheet.getContext('2d'),cellW=512,cellH=128;
  const skin=finishes[site.id],ink=site.color;
  ctx.textAlign='center';ctx.textBaseline='middle';
  const labels=site.id==='radio'?[...site.rooms,'To Voice Booth']:site.rooms;
  labels.forEach((name,i)=>{
    const x=(i%2)*cellW,y=Math.floor(i/2)*cellH;
    ctx.fillStyle='#433d32';ctx.fillRect(x,y,cellW,cellH);
    ctx.fillStyle='#ceb88a';ctx.fillRect(x+4,y+4,504,120);
    const enamel=ctx.createLinearGradient(0,y,0,y+cellH);enamel.addColorStop(0,ink);enamel.addColorStop(1,skin.trim);
    ctx.fillStyle=enamel;ctx.fillRect(x+8,y+8,496,112);ctx.strokeStyle='#d0be94';ctx.lineWidth=1.8;ctx.strokeRect(x+14,y+14,484,100);
    ctx.fillStyle='#fff1ce';ctx.font='bold 61px Georgia';ctx.fillText(name,x+256,y+66,448);
    for(const side of [x+23,x+489]){ctx.beginPath();ctx.arc(side,y+64,3.4,0,2*Math.PI);ctx.fill();}
  });
  const map=new T.CanvasTexture(sheet);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  const mat=new T.MeshBasicMaterial({map});
  return (group,i,x,y,z,width=5.0,height=.87)=>{
    const face=new T.PlaneGeometry(width,height),uv=face.attributes.uv,col=i%2,row=Math.floor(i/2);
    for(let v=0;v<uv.count;v++)uv.setXY(v,(col+.004+uv.getX(v)*.992)/2,1-(row+.008+(1-uv.getY(v))*.984)/5);
    const plate=new T.Mesh(face,mat);plate.position.set(x,y,z);group.add(plate);return plate;
  };
}

export function studioFinishes(site){
  const skin=finishes[site.id];
  function material(layer,base,tint='#ffffff'){
    return new T.MeshLambertMaterial({map:swatch(site,layer,base),color:tint,vertexColors:true});
  }
  let floor,panel,upper;
  const signage=nameplates(site);
  function destinations(group,openings){
    for(const door of openings){
      const next=door.i+(door.axis==='x'?1:3);
      for(const side of [-1,1]){
        const target=side<0?next:door.i;
        // The Tape Library has a full-size name on this face of its entrance.
        if(site.id==='radio'&&target===1&&door.i===0)continue;
        const source=side<0?door.i:next,room=roomCenter(source);
        // At the primary decision rooms, the nearest solid jamb is in frame
        // even on a narrow phone. Separate it vertically from the room plaque.
        const radioHeader=site.id==='radio'&&source===4&&target===1;
        const archiveHeader=site.id==='archive'&&source===7&&target===4;
        if(!radioHeader&&source!==7&&source!==4&&source!==site.target)continue;
        const wide=source===7&&target===4,width=radioHeader?2.32:wide?1.91:1.64;
        const alongCenter=door.axis==='x'?room.z:room.x;
        const step=door.opening>=alongCenter?-1:1;
        const along=radioHeader||archiveHeader?door.opening:door.opening+step*(1.68+width*.5+.055);
        const cross=door.across+side*(radioHeader||archiveHeader?.285:.205);
        const x=door.axis==='x'?cross:along,z=door.axis==='x'?along:cross;
        const label=site.id==='radio'&&target===1?9:target;
        const face=signage(group,label,x,radioHeader||archiveHeader?3.32:2.71,z,width,radioHeader?.28:wide?.35:.30);
        face.rotation.y=door.axis==='x'?side*Math.PI/2:side>0?0:Math.PI;
      }
    }
  }

  function apply(mesh){
    const mat=mesh.material;
    if(mat!==floor&&mat!==upper&&mat!==panel)return;
    const {width:w,height:h,depth:d}=mesh.geometry.parameters;
    const isFloor=mat===floor;
    let geo;
    if(isFloor){
      geo=new T.PlaneGeometry(w,d,7,7).rotateX(-Math.PI/2).translate(0,h/2,0);
    }else if(mat===upper){
      // Vertices carry the light wash. There are no extra per-pixel lights.
      geo=new T.BoxGeometry(w,h,d,Math.max(1,Math.ceil(w/3)),Math.max(1,Math.ceil(h/1.5)),Math.max(1,Math.ceil(d/3)));
    }else{
      geo=mesh.geometry;
    }
    if(isFloor)floorLightingUV(geo,mesh.position);
    if(mesh.geometry!==geo){mesh.geometry.dispose();mesh.geometry=geo;}
    const pos=geo.attributes.position,normal=geo.attributes.normal,uv=geo.attributes.uv,colors=[];
    for(let i=0;i<pos.count;i++){
      const x=mesh.position.x+pos.getX(i),y=mesh.position.y+pos.getY(i),z=mesh.position.z+pos.getZ(i);
      const lx=local(x),lz=local(z);
      let value,warm=0;
      if(isFloor){
        uv.setXY(i,x/skin.scale,-z/skin.scale);
        const edge=Math.min(7-Math.abs(lx),7-Math.abs(lz));
        const pool=Math.max(0,1-((lx+1.0)/6.7)**2-((lz+.4)/7.6)**2);
        value=.68+.22*ease(edge,0,2.4)+.13*pool;
        warm=pool*.054;
      }else{
        const isX=Math.abs(normal.getX(i))>.5;
        const span=mat===panel?2.20:4.5;
        uv.setXY(i,(isX?z:x)/span,y/span);
        if(Math.abs(normal.getY(i))>.5)uv.setXY(i,x/span,-z/span);
        value=.70+.26*ease(y,0,2.1)-.15*ease(y,3.7,5);
        // Pool of warm light from the north-wall practical in each room.
        if(normal.getZ(i)>.5&&Math.abs(lz)>6.7){
          const dy=y-3.25,dx=lx+4.85;
          const wash=Math.exp(-dx*dx*.52-dy*dy*.39);
          value+=.29*wash;warm=.11*wash;
        }
      }
      colors.push(value+warm,value,value-warm*.75);
    }
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  }

  const cabinetColor=['#536761','#92735a','#66736f','#625c54','#74848c'][site.index];
  function cabinetFront({block},x,z,customFace=false){
    // Handles are on the face of the solid cabinet used for cover.
    if(!customFace)for(let i=0;i<3;i++){
      const y=.39+i*.68;
      block(x,y,z,2.13,.60,.045,cabinetColor);
      block(x,y+.24,z+.027,2.10,.022,.025,skin.metal);
      block(x,y+.08,z+.075,.42,.062,.10,'#bcad8d');
    }
    for(const side of [-1,1]){
      // Exposed side panels have a recessed field, cap and vertical corner bead.
      const sx=x+side*1.21;
      block(sx,1.15,z-.67,.036,1.93,.99,skin.trim);
      block(sx+side*.021,1.15,z-.67,.018,1.80,.87,cabinetColor);
      block(sx,1.15,z-.08,.043,2.10,.036,skin.metal);
      if(site.id==='radio'||site.id==='foley'||site.id==='pictures'){
        for(let n=0;n<5;n++)block(sx+side*.034,1.47+n*.072,z-.69,.025,.029,.54,'#4c5653');
      }else{
        for(const offset of [-.29,.29])block(sx+side*.032,1.15,z-.67+offset,.024,1.69,.035,skin.trim);
      }
    }
    block(x,2.29,z-.65,2.43,.06,1.32,skin.metal);
    block(x,.09,z,2.21,.12,.055,'#434a48');
  }

  function practicals(group,tools,light,obstacles){
    if(floor)bakeStudioFloor(site,obstacles,floor);
    const glow=upper?light():null;
    for(let i=0;upper&&i<9;i++){
      // These bays already have a lighttable or a framed reception exhibit.
      if(site.id==='archive'&&(i===4||i===7)||site.id==='wardrobe'&&i===7)continue;
      const room=roomCenter(i),x=room.x-4.85,z=room.z-6.78;
      // Keep the fixture on solid plaster, clear of every opening and room sign.
      tools.block(x,3.27,z,.42,.72,.11,skin.metal);
      if(site.id==='radio'||site.id==='archive'){
        for(const [n,w] of [.32,.48,.62].entries())tools.block(x,3.08+n*.18,z+.09,w,.145,.16,glow);
        tools.block(x,3.53,z+.08,.68,.055,.22,skin.metal);
      }else if(site.id==='wardrobe'){
        const bowl=tools.tube(x,3.30,z+.11,.31,.13,.36,glow,16);bowl.scale.z=.55;
        tools.block(x,3.49,z+.12,.64,.04,.23,skin.metal);
      }else{
        tools.block(x,3.28,z+.09,.27,.48,.16,glow);
        for(const dy of [-.20,0,.20])tools.block(x,3.28+dy,z+.19,.32,.027,.04,skin.metal);
      }
    }
    group.traverse(o=>{if(o.isMesh)apply(o);});
  }
  return {
    get floor(){return floor??=material('floor',skin.floor);},
    get panel(){return panel??=material('panel',skin.panel);},
    get upper(){return upper??=material('plaster','#ddd9cd',skin.wall);},
    signage,destinations,practicals,cabinetColor,cabinetFront
  };
}
