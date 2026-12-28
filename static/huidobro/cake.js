import * as T from 'three';
import {group,mesh,cyl,oval,rod,paint,halo,pi} from '../navidad/mesh.js';

// All dimensions are metres. The origin is the underside of the serving plate.
function turned(parent,material,profile){
  const points=profile.map(([r,y])=>new T.Vector2(r,y));
  return mesh(parent,new T.LatheGeometry(points,96),material);
}

function chocolate(parent){
  let seed=57;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const icing=paint(512,(ctx,n)=>{
    ctx.fillStyle='#582917';ctx.fillRect(0,0,n,n);
    for(let i=0;i<40000;i++){
      ctx.fillStyle=i%2?'#ffbc7633':'#200a0799';
      ctx.fillRect(random()*n,random()*n,1+random()*4,1+random()*2);
    }
  });
  icing.wrapS=T.RepeatWrapping;
  const sponge=new T.MeshStandardMaterial({map:icing,bumpMap:icing,bumpScale:.0011,roughness:.84});
  const glaze=sponge.clone();
  glaze.roughness=.36;glaze.bumpScale=.0004;
  const filling=new T.MeshStandardMaterial({color:0x341306,roughness:.41});
  turned(parent,filling,[[.163,.052],[.177,.056],[.178,.061],[.163,.067]]);
  const bottom=turned(parent,sponge,[[0,.014],[.166,.014],[.176,.018],[.179,.026],[.179,.049],[.175,.057],[.162,.058]]);
  const top=turned(parent,glaze,[[.161,.059],[.177,.061],[.181,.076],[.18,.098],[.178,.106],[.171,.112],[.155,.115],[.12,.116],[.06,.117],[0,.117]]);
  for(const part of [bottom,top]){
    const {position:p,uv}=part.geometry.attributes;
    for(let i=0;i<p.count;i++){
      const t=uv.getX(i)*2*pi,r=1+.006*Math.sin(9*t)+.004*Math.sin(31*t+p.getY(i)*70);
      p.setXYZ(i,p.getX(i)*r,p.getY(i)+p.getY(i)*.009*Math.sin(t*13),p.getZ(i)*r);
      uv.setX(i,uv.getX(i)*5);
    }
    part.geometry.computeVertexNormals();
  }
  // A top-down UV projection keeps the fine shavings from pinching at the centre.
  const dust=paint(1024,(ctx,n)=>{
    ctx.drawImage(icing.image,0,0,n,n);
    for(let i=0;i<59000;i++){
      const x=random()-.5,z=random()-.5,r=Math.hypot(x,z);
      if(r>.47+random()*.03||random()<.18+.17*Math.sin(36*x)*Math.cos(28*z))continue;
      ctx.fillStyle=['#e4af71','#ffedd0','#f6d7a3','#fff8db'][i%4];
      ctx.save();ctx.translate((x+.5)*n,(z+.5)*n);ctx.rotate(random()*pi);
      ctx.fillRect(0,0,1+random()*3,1+random()*8);ctx.restore();
    }
  });
  const {position}=top.geometry.attributes;

  // Use a separate ring for the shiny edge and the sides.
  const geo=top.geometry,faces=geo.index.array;
  const side=[],cap=[];
  for(let i=0;i<faces.length;i+=3){
    const target=Math.min(position.getY(faces[i]),position.getY(faces[i+1]),position.getY(faces[i+2]))>.11?cap:side;
    target.push(faces[i],faces[i+1],faces[i+2]);
  }
  const surface=geo.clone();surface.setIndex(cap);
  const uv=surface.attributes.uv;
  for(let i=0;i<uv.count;i++)uv.setXY(i,.5+position.getX(i)/.36,.5+position.getZ(i)/.36);
  geo.setIndex(side);
  mesh(parent,surface,new T.MeshStandardMaterial({map:dust,roughness:.76,bumpMap:dust,bumpScale:.00046}));
}

export function birthdayCake(scene){
  const tray=group(scene);
  turned(tray,new T.MeshStandardMaterial({color:0x214421,roughness:.24}),
    [[0,0],[.143,0],[.15,.003],[.193,.01],[.205,.019],[.205,.023],[.201,.024],[.186,.015],[0,.014]]);
  chocolate(tray);
  const wax=paint(128,(ctx,n)=>{
    ctx.fillStyle='#fff6cd';ctx.fillRect(0,0,n,n);
    ctx.strokeStyle='#f2a154';ctx.lineWidth=29;
    for(let i=-1;i<=1;i++){
      ctx.beginPath();ctx.moveTo(0,i*n);ctx.lineTo(n,n+i*n);ctx.stroke();
    }
  });
  wax.wrapT=T.RepeatWrapping;wax.repeat.y=5;
  const stick=new T.MeshStandardMaterial({map:wax,roughness:.58});
  const yellow=new T.MeshBasicMaterial({color:0xffc442});
  const white=new T.MeshBasicMaterial({color:0xfffee0});
  const glow=new T.SpriteMaterial({map:halo,transparent:true,depthWrite:false,color:0xff8111,opacity:.39});
  const smoke=new T.SpriteMaterial({map:halo,depthWrite:false,color:0xe1dce5,transparent:true});
  const candles=[];
  for(let i=0;i<5;i++){
    const angle=2*pi*i/5+.18;
    const a=group(tray,.067*Math.cos(angle),.116,.067*Math.sin(angle));
    a.rotation.z=.039*Math.cos(i*5);
    cyl(a,stick,0,.04,0,.0048,.082);
    rod(a,0x402417,[0,.081,0],[.001,.087,0],.00094);
    const flame=group(a,0,.085,0);
    turned(flame,yellow,[[0,0],[.004,.002],[.006,.009],[.005,.016],[0,.029]]);
    oval(flame,white,0,.01,0,.0062,.01,.0062);
    const aura=new T.Sprite(glow);aura.position.y=.014;aura.scale.setScalar(.106);flame.add(aura);
    const puff=new T.Sprite(smoke.clone());a.add(puff);
    candles.push({flame,puff});
  }
  const light=new T.PointLight(0xff8327,0,.61);
  light.position.y=.215;tray.add(light);
  function update(time,lit,blown){
    let strength=0;
    candles.forEach(({flame,puff},i)=>{
      const t=blown-i*.046;
      const life=blown>=0?1-T.MathUtils.smoothstep(t,0,.15):T.MathUtils.smoothstep(lit-i*.073,0,.12);
      flame.visible=life>0;
      const sway=time*11+i*26;
      flame.rotation.z=.14*Math.sin(sway)+.075*Math.sin(sway*2.36)+(blown>=0?1-life:0);
      flame.scale.setScalar(life*(1+.09*Math.sin(sway*1.21)));
      strength+=flame.scale.x;
      puff.visible=t>.08&&t<1.55;
      if(puff.visible){
        puff.position.set(-t*.073,.09+t*.153,.015*Math.sin(t*7+i));
        puff.scale.set(.04+t*.058,.045+t*.11,1);
        puff.material.opacity=.52*(1-t/1.55);
      }
    });
    light.intensity=.011*strength;
    return strength/5;
  }
  return {tray,update};
}

// A small place setting in the colours of the reference photo.
export function setting(room,center){
  const table=group(room,...center.toArray());
  const linen=new T.MeshStandardMaterial({color:0xfff8ec,roughness:.95});
  mesh(table,new T.PlaneGeometry(.50,.5),linen).rotation.x=-pi/2;
  const flower=paint(256,(c,n)=>{
    c.fillStyle='#fff7df';c.fillRect(0,0,n,n);c.translate(128,128);
    for(let i=0;i<8;i++){
      c.fillStyle='#f6a619';c.beginPath();c.ellipse(71,0,57,22,0,0,pi*2);c.fill();c.rotate(pi/4);
    }
    c.fillStyle='#b74e12';c.beginPath();c.arc(0,0,16,0,pi*2);c.fill();
  });
  const china=new T.MeshStandardMaterial({map:flower,roughness:.29});
  const silver=new T.MeshStandardMaterial({color:0xaca197,metalness:.45,roughness:.27});
  for(const s of [-1,1]){
    const dish=group(table,.205,0,s*.381);dish.rotation.y=s*.34;
    cyl(dish,linen,0,.006,0,.102,.014);
    mesh(dish,new T.CircleGeometry(.1,64),china,0,.014,0).rotation.x=-pi/2;
    oval(dish,silver,-.037,.021,0,.027,.006,.018);
    rod(dish,silver,[-.017,.021,0],[.091,.021,0],.004);
    rod(dish,linen,[.034,.021,0],[.123,.021,0],.007);
  }
  return table;
}
