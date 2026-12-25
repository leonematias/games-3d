import * as T from 'three';
import {group,mesh,oval,tube,paint,bake} from './mesh.js';

// The shirt uses two panels so the sailing print only appears on the chest.
function sailing(c){
  c.fillStyle='#b3202a';
  for(let y=23;y<512;y+=95)c.fillRect(0,y,512,24);
  c.beginPath();c.ellipse(256,0,69,29,0,0,Math.PI);c.fill();
  c.fillStyle=c.strokeStyle='#334c6c';c.textAlign='center';
  c.font='bold 16px Arial';
  const text='NEW SAILING CLUB';
  for(let i=0;i<text.length;i++){
    c.save();c.translate(256,222);c.rotate((i-(text.length-1)/2)*.106);
    c.fillText(text[i],0,-121);c.restore();
  }
  c.lineWidth=3;
  c.beginPath();c.arc(256,129,4,0,Math.PI*2);c.stroke();
  c.stroke(new Path2D('M256 133v26 M248 140h16 M240 149q16 21 32 0 M240 155v-6h6 M266 149h6v6'));
  c.font='900 36px Arial';c.fillText('LONG BEACH',256,197,250);
}
function fabric(shirt,polo){
  const t=paint(512,c=>{
    c.fillStyle=shirt?'#fcf9f1':polo?'#b99b74':'#243452';
    c.fillRect(0,0,512,512);
    if(shirt&&!polo)sailing(c);
    if(!shirt){
      c.strokeStyle='#38261b55';c.lineWidth=2;c.setLineDash([4,2]);
      c.stroke(new Path2D('M0 482h512 M0 488h512 M100 46l-38 88 M412 46l38 88 M256 45v104q20 0 20-20V45'));
    }
    for(let j=0;j<512;j+=3){
      c.fillStyle='#3026230a';c.fillRect(0,j,512,1);
      c.fillStyle='#ffffff16';c.fillRect(j,0,1,512);
    }
  });
  if(shirt&&!polo){
    const atlas=document.createElement('canvas');atlas.width=1024;atlas.height=512;
    const c=atlas.getContext('2d');
    c.drawImage(t.image,0,0);
    c.drawImage(t.image,0,0,90,512,512,0,512,512);
    t.image=atlas;
  }
  return t;
}
export function outfit(o,shirt,polo){
  const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry;
  o.geometry=g;
  const {position:v,uv}=g.attributes;
  // Lengthen the shorts and give the T-shirts a loose hem.
  for(let i=0;i<v.count;i++){
    const x=v.getX(i),y=v.getY(i),z=v.getZ(i);
    if(shirt){
      const hem=1-T.MathUtils.smoothstep(y,.735,.99);
      v.setXYZ(i,x*(1+.09*hem),y-.026*hem,z+.11*hem*(z-.023));
    }else{
      const hem=1-T.MathUtils.smoothstep(y,.55,.709);
      v.setXYZ(i,x+.12*hem*(x-Math.sign(x)*.091),y-(polo?.044:.095)*hem,z+.11*hem*(z-.021));
    }
  }
  g.computeBoundingBox();
  const {min,max}=g.boundingBox;
  for(let i=0;i<v.count;i+=3){
    const front=v.getZ(i)+v.getZ(i+1)+v.getZ(i+2)>1.5*(min.z+max.z);
    for(let j=i;j<i+3;j++){
      const u=.5+v.getX(j)/(max.x-min.x);
      uv.setXY(j,shirt&&!polo?(u+(front?0:1))/2:u,(v.getY(j)-min.y)/(max.y-min.y));
    }
  }
  o.material.map=fabric(shirt,polo);
}

function collar(g,polo){
  const white=0xfaf7ef;
  const rim=[];
  for(let i=0;i<=32;i++){
    const a=i*Math.PI/16;
    rim.push([.068*Math.sin(a),1.146-.018*Math.max(0,Math.cos(a))**2,.034+.066*Math.cos(a)]);
  }
  tube(g,polo?white:0xb22027,rim,.0055,40);
  if(!polo)return;
  for(const s of [-1,1]){
    const points=[[.005,1.066,.146],[.029,1.121,.119],[.056,1.157,.058],[.077,1.158,.005],
      [.1,1.128,.037],[.087,1.112,.109],[.067,1.057,.149],[.04,1.094,.142]];
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(points.flatMap(([x,y,z])=>[s*x,y,z]),3));
    geo.setIndex([0,1,7,1,2,7,2,3,4,2,4,5,2,5,7,7,5,6,0,7,6]);
    geo.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(points.length*2),2));
    if(s>0)geo.setIndex(Array.from(geo.index.array).reverse());
    geo.computeVertexNormals();
    mesh(g,geo,white);
    tube(g,0xd6cfc4,[5,6,7,1].map(i=>points[i]).map(([x,y,z])=>[x*s,y,z+.001]),.0016,10);
    tube(g,0xe8e3d8,[[.015*s,1.085,.131],[.012*s,1.05,.14],[.012*s,1.011,.143]],.002);
  }
  for(const y of [1.026,1.056])oval(g,0xd6cbb8,0,y,.143,.006,.006,.002);
}
function sandals(g,x,polo){
  const strap=polo?0x25334d:0x464638;
  oval(g,0x201f1e,x,-.003,.064,.049,.013,.115);
  oval(g,polo?0xb0a796:0x383329,x,.002,.064,.05,.009,.115);
  for(const [z,h,w] of [[.109,.038,.042],[.023,.085,.037]]){
    for(let i=-2;i<=2;i++){
      const depth=z+.006*i;
      tube(g,i===2?0x656460:strap,[[x-w,.009,depth],[x-w*.86,h*.8,depth],
        [x,h,depth],[x+w*.86,h*.8,depth],[x+w,.009,depth]],.005,12);
    }
  }
  tube(g,strap,[[x-.034,.052,.018],[x-.028,.053,-.029],[x,.055,-.043],[x+.028,.053,-.029],[x+.034,.052,.018]],.01);
}
function fringe(g,polo){
  const palette=polo?[0x392821,0x472f23,0x32221b]:[0x261914,0x201715,0x35211c];
  for(let i=0;i<65;i++){
    const u=(i-32)/33,x=.076*u,d=.048*u*u;
    const tip=(polo?1.311:1.316)+.009*Math.sin(i*.52)+.006*Math.cos(i*1.7);
    const bend=polo?-.008:.008*Math.cos(8*u);
    const lock=tube(g,palette[i%3],[[x*.73,1.389-d*.5,.067],[x*.92,1.37-d*.38,.125-d],
      [x+bend,1.34,.15-d],[x+bend*.63,tip,.146-d]],(polo?.003:.0041)+.0008*Math.cos(i*3),9);
    // Taper the strands toward their tips.
    const v=lock.geometry.attributes.position,curve=lock.geometry.parameters.path;
    for(let j=6;j<=9;j++){
      const center=curve.getPointAt(j/9);
      for(let k=j*7;k<(j+1)*7;k++){
        const pt=new T.Vector3().fromBufferAttribute(v,k).lerp(center,(j-6)*.32);
        v.setXYZ(k,pt.x,pt.y,pt.z);
      }
    }
  }
}
// Detail coordinates are in the character's bind pose. The bones carry them
// through the same idle, walking, swimming and story clips as the skin.
export function details(model,bones,polo){
  function fit(bone,draw){
    const g=group(model.getObjectByName('Character'));
    draw(g);bake(g);bone.attach(g);
  }
  fit(bones.Head,g=>{
    fringe(g,polo);
    const lip=polo?1.217:1.215;
    tube(g,0x8b4940,[[-.022,lip+.003,.14],[-.012,lip,.146],[0,lip-.001,.149],[.012,lip,.146],[.022,lip+.003,.14]],.0016);
  });
  fit(bones.Spine2,g=>collar(g,polo));
  fit(bones.LeftFoot,g=>sandals(g,.165,polo));
  fit(bones.RightFoot,g=>sandals(g,-.165,polo));
}
