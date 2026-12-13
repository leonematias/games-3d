import * as T from 'three';

// Two upright rewind heads feed a short length of stock through a bench viewer.
function inspectionBench(group,{block,tube,paint,strut},picture,x,z){
  const enamel='#49616a',ink='#293a40',nickel='#b2bebc',bronze='#b19766';
  block(x,.10,z,3.46,.20,1.13,ink);
  block(x,.63,z,3.48,.94,1.17,enamel);
  picture([1024,252,512,208],x,.64,z+.59,3.40,.89);
  block(x,1.14,z,3.60,.13,1.25,nickel);
  block(x,1.226,z,3.53,.048,1.19,ink);

  // Punched flanges leave the film pack visible. The take-up reel is nearly empty.
  const flange=new T.Shape();
  flange.absarc(0,0,.52,0,Math.PI*2,false);
  for(let i=0;i<5;i++){
    const angle=i*Math.PI*2/5,hole=new T.Path();
    hole.absellipse(.307*Math.cos(angle),.307*Math.sin(angle),.139,.107,
      0,Math.PI*2,true,angle+Math.PI/2);
    flange.holes.push(hole);
  }
  const plate=new T.ShapeGeometry(flange,16);
  for(const side of [-1,1]){
    const spindle=x+side*1.15,y=1.97;
    block(spindle,1.29,z-.17,.42,.10,.52,enamel);
    strut([spindle-side*.14,1.34,z-.27],[spindle,y,z-.21],.096,enamel);
    const pack=tube(spindle,y,z+.01,side<0?.427:.21,side<0?.427:.21,.16,'#624738',32);
    pack.rotation.x=Math.PI/2;
    for(const face of [-1,1]){
      // The paint batch writes each face's color into its vertex buffer.
      const disc=new T.Mesh(plate.clone(),paint(face<0?'#84969a':nickel));
      disc.position.set(spindle,y,z+.01+face*.096);
      disc.rotation.y=face<0?Math.PI:0;
      group.add(disc);
    }
    tube(spindle,y,z+.13,.10,.10,.10,bronze,16).rotation.x=Math.PI/2;
    block(spindle+side*.10,y-.08,z+.19,.055,.28,.045,ink).rotation.z=side*.80;
    tube(spindle+side*.19,y-.17,z+.24,.047,.047,.16,bronze,12).rotation.x=Math.PI/2;
  }

  // The binocular hood and inclined opal screen sit between the film guides.
  block(x,1.31,z+.02,.84,.12,.77,enamel);
  block(x,1.53,z-.08,.65,.38,.42,ink).rotation.x=-.18;
  const hood=block(x,1.71,z+.01,.69,.52,.20,enamel);
  hood.rotation.x=-.29;
  const screen=picture([1292,33,211,172],x,1.73,z+.124,.51,.34);
  screen.rotation.x=hood.rotation.x;
  block(x,1.97,z+.07,.73,.073,.29,ink).rotation.x=-.29;
  for(const side of [-1,1]){
    const guide=x+side*.45,roll=x+side*1.15;
    tube(guide,1.43,z+.028,.082,.082,.23,nickel,16).rotation.x=Math.PI/2;
    const bottom=side<0?1.55:1.76;
    const film=block((roll+guide)/2,(bottom+1.45)/2,z+.017,
      Math.hypot(roll-guide,bottom-1.45),.021,.13,'#8b6447');
    film.rotation.z=Math.atan((bottom-1.45)/(roll-guide));
  }

  // A spun enamel shade, with its pale underside visible from the aisle.
  tube(x,4.35,z-.12,.022,.022,.56,ink,8);
  tube(x,4.07,z-.12,.12,.13,.19,bronze,16);
  tube(x,3.86,z-.12,.14,.49,.26,enamel,24);
  tube(x,3.71,z-.12,.50,.48,.053,nickel,24);
  tube(x,3.677,z-.12,.45,.41,.031,'#eff8e9',24);
}

export function filmReadingRoom(group,tools,walls,x,z,benchX,benchZ){
  const map=new T.TextureLoader().load('/games-3d/static/golden-fare/assets/studio-panel-atlas.webp');
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;
  // These opaque prints include the light on the glass, its spill on the tile,
  // and the reflected light in the linoleum. All are owned by the loaded scene.
  const surface=new T.MeshBasicMaterial({map,toneMapped:false});
  function picture([left,top,width,height],cx,cy,cz,w,h,yaw=0){
    const geometry=new T.PlaneGeometry(w,h),uv=geometry.attributes.uv;
    for(let i=0;i<uv.count;i++){
      uv.setXY(i,(left+1+(width-2)*uv.getX(i))/1536,1-(top+1+(height-2)*(1-uv.getY(i)))/1536);
    }
    const mesh=new T.Mesh(geometry,surface);
    mesh.position.set(cx,cy,cz);mesh.rotation.y=yaw;group.add(mesh);
    return mesh;
  }
  const floor=picture([0,0,1024,1024],x,0,z,14,14);
  floor.rotation.x=-Math.PI/2;

  // Use the real wall segments so the glazed dado stops at every door jamb.
  const height=4.67;
  for(const wall of walls){
    const alongX=wall.w>wall.d;
    const offset=alongX?wall.z-z:wall.x-x;
    if(Math.abs(Math.abs(offset)-7)>.01)continue;
    const mid=alongX?wall.x-x:wall.z-z,span=alongX?wall.w:wall.d;
    const lo=Math.max(-7,mid-span/2),hi=Math.min(7,mid+span/2);
    if(hi<=lo)continue;
    const side=Math.sign(offset),along=(lo+hi)/2;
    const yaw=alongX?(side<0?0:Math.PI):-side*Math.PI/2;
    const reverse=alongX?side>0:side<0;
    const start=reverse?-hi:lo;
    const inset=side*(7-.157);
    picture([(start+7)*1536/14,1024,(hi-lo)*1536/14,512],
      x+(alongX?along:inset),height/2,z+(alongX?inset:along),hi-lo,height,yaw);
  }

  const {block}=tools;
  // A wall illuminator holds the negative and its matching silver print.
  const frameX=x-4.73,frameZ=z-6.73;
  block(frameX,2.91,frameZ,4.06,1.91,.16,'#34464b');
  block(frameX,2.91,frameZ+.09,3.96,1.80,.04,'#a0afaa');
  picture([1024,0,512,242],frameX,2.91,frameZ+.118,3.83,1.70);
  // The conservator can read both environmental gauges from the rewind bench.
  block(x+5.33,2.38,frameZ,2.12,1.22,.18,'#40575c');
  picture([1024,480,512,288],x+5.33,2.38,frameZ+.095,2.07,1.166);
  for(const dz of [-4.12,4.12]){
    block(x,4.51,z+dz,13.69,.23,.18,'#63777d');
    block(x,4.39,z+dz,13.69,.048,.24,'#92a7aa');
  }
  inspectionBench(group,tools,picture,benchX,benchZ);
}
