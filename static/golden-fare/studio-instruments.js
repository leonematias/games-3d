import {studioCanvas} from './studio-artwork.js';
import {batchStudioPaint} from './mesh-parts.js';
import {workshop} from './lantern-art.js';
import * as T from 'three';

const nickel='#909b99',iron='#3b4445',oak='#9a7051',brass='#bb975d',paper='#e6d8b7';

function face(group,tools,points,color){
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(points.flat(),3));
  const facets=[];for(let i=1;i<points.length-1;i++)facets.push(0,i,i+1);
  g.setIndex(facets);g.computeVertexNormals();
  const mesh=new T.Mesh(g,tools.paint(color));group.add(mesh);
  return mesh;
}

export function broadcastMic({block,tube,strut},x,z){
  // A spring-mounted ribbon microphone and a sloping presenter’s script stand.
  const baseX=x+.49;
  tube(baseX,1.16,z-.18,.24,.29,.10,iron,16);
  tube(baseX,1.55,z-.18,.038,.055,.75,nickel,10);
  strut([baseX,1.88,z-.18],[baseX+.24,2.09,z+.06],.036,brass);
  const mx=baseX+.26,mz=z+.08;
  for(const side of [-1,1]){
    block(mx+side*.205,2.14,mz,.035,.32,.06,brass);
    const pin=tube(mx+side*.205,2.26,mz,.049,.049,.06,nickel,10);pin.rotation.z=Math.PI/2;
  }
  block(mx,2.02,mz,.42,.043,.06,brass);
  const head=tube(mx,2.33,mz,.169,.157,.39,nickel,16);head.scale.z=.63;
  const cap=tube(mx,2.55,mz,.105,.165,.065,nickel,16);cap.scale.z=.63;
  for(let j=0;j<5;j++)block(mx,2.21+j*.056,mz+.105,.23,.018,.012,iron);
  const sx=x-.68,sz=z+.14;
  const stand=block(sx,1.33,sz,.91,.56,.06,'#665346');stand.rotation.x=-.49;
  const leaf=block(sx,1.34,sz+.041,.79,.48,.025,paper);leaf.rotation.x=-.49;
  for(let j=0;j<3;j++)block(sx-.06,1.40-j*.060,sz+.032+j*.03,.51-j*.065,.012,.022,'#736a57');
}

const fabrics=['#873f59','#425e69','#c29a66','#926954','#657061','#a67279'];
function hangingGarment(group,tools,x,z,kind,tint){
  const evening=kind===0,coat=kind===1;
  const shoulder=1.89,bottom=evening?.42:coat?.58:.87;
  const rings=[
    [bottom,evening?.36:.29,.145],[bottom+.085,evening?.35:.28,.139],
    [1.30,evening?.188:.245,.120],[1.61,evening?.18:.25,.13],
    [1.78,.262,.145],[shoulder,.205,.119],[1.96,.085,.071]
  ];
  const pos=[],idx=[],count=14;
  for(const [height,width,depth] of rings){
    const fall=(shoulder-height)/(shoulder-bottom);
    for(let j=0;j<count;j++){
      const a=j/count*Math.PI*2,fold=Math.cos(a*6+.28)*Math.max(0,fall)*.19;
      pos.push(x+Math.cos(a)*width*(1+fold*.36),height+Math.max(0,fall)*.017*Math.sin(a*3),
        z+Math.sin(a)*depth*(1+fold)+Math.max(0,fall)*.025*Math.cos(a));
    }
  }
  for(let row=0;row<rings.length-1;row++)for(let j=0;j<count;j++){
    const a=row*count+j,b=row*count+(j+1)%count;idx.push(a,a+count,b,b,a+count,b+count);
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();
  group.add(new T.Mesh(g,tools.paint(tint)));
  if(!evening){
    for(const s of [-1,1]){
      const sleeve=tools.tube(x+s*.263,1.62,z+.01,.091,.061,coat?.52:.37,tint,8);
      sleeve.rotation.z=s*.20;
      // Folded ivory shirt collar or a self-fabric notch lapel.
      const fold=[[x+s*.065,1.93,z+.064],[x+s*.19,1.82,z+.11],[x+s*.06,1.67,z+.138]];
      face(group,tools,s>0?fold.reverse():fold,coat?'#b2a08b':'#d4c6b5');
    }
    tools.block(x,1.57,z+.140,.019,.48,.012,coat?'#544f4b':'#807568');
  }else{
    tools.block(x,1.33,z+.002,.385,.044,.242,'#ac8c64');
  }
  const {strut}=tools;
  strut([x-.21,1.85,z],[x,1.99,z],.015,oak);
  strut([x,1.99,z],[x+.21,1.85,z],.015,oak);
  strut([x,1.99,z],[x+.027,2.158,z],.012,brass);
}

export function costumeRail(group,tools,x,z,room){
  for(let n=0;n<5;n++){
    const at=x-1.53+n*.765;
    hangingGarment(group,tools,at,z+(n%2)*.052,(n+room)%3,fabrics[(n+room*2)%fabrics.length]);
  }
}

export function foleyBench(scene,{block,tube,strut},x,z,hero){
  if(hero){
    // A hand-cranked wind machine. Timber slats scrape a canvas apron as the
    // drum is turned. The projecting crank and axle show how it is operated.
    const cy=1.35,r=.63;
    const rotor=new T.Group();rotor.name='Foley wind drum';scene.add(rotor);
    const moving=workshop(rotor);

    for(const s of [-1,1]){
      const ax=x+s*1.04;
      strut([ax,.38,z-.48],[ax,cy,z],.067,iron);
      strut([ax,.38,z+.48],[ax,cy,z],.067,iron);
      const end=moving.tube(s*1.04,0,0,r,r,.09,'#665440',24);end.rotation.z=Math.PI/2;
    }
    for(let n=0;n<16;n++){
      const a=n*Math.PI/8,slat=moving.block(0,Math.cos(a)*r,Math.sin(a)*r,2.11,.068,.20,n%3?'#aa8260':'#94714f');
      slat.rotation.x=a;
    }
    const axle=moving.tube(0,0,0,.07,.07,2.75,nickel,12);axle.rotation.z=Math.PI/2;
    moving.strut([1.37,0,0],[1.37,-.22,.26],.049,brass);
    const crank=moving.tube(1.53,-.22,.26,.052,.065,.32,oak,10);crank.rotation.z=Math.PI/2;
    // The loose apron spans the back half of the slatted cylinder.
    for(let n=0;n<5;n++){
      const a=-1.12+n*.229;
      const cloth=block(x,cy+Math.cos(a)*.69,z+Math.sin(a)*.69,1.45,.037,.18,'#d1bea0');cloth.rotation.x=a;
    }
    block(x,2.10,z-.72,2.35,.09,.10,iron);
    batchStudioPaint(rotor);rotor.position.set(x,cy,z);
    return time=>{rotor.rotation.x=time*1.08;};
  }else{
    // Tuned chimes hang free above the wooden stage. Dark bores remain visible.
    for(const s of [-1,1]){
      block(x+s*1.60,1.33,z,.09,1.92,.12,iron);
      block(x+s*1.60,.4,z,.37,.09,.74,iron);
    }
    block(x,2.33,z,3.32,.105,.12,oak);
    for(let n=0;n<7;n++){
      const cx=x-1.30+n*.433,len=.62+n*.123;
      strut([cx,2.30,z],[cx,2.03,z],.013,'#635b50');
      tube(cx,2.04-len/2,z,.082,.082,len,n%2?'#ab9875':nickel,12);
      const rim=tube(cx,2.054,z,.077,.077,.018,iron,12);rim.scale.setScalar(.78);
    }
  }
}

function stageLamp(tools,x,z,target){
  const {block,tube}=tools;
  const steel='#384549',brass='#ac8658';
  const pivot=new T.Vector3(x,3.82,z);
  const aim=new T.Vector3(...target).sub(pivot).normalize();
  const rotation=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),aim);
  const barrel=(distance,front,back,length,coat)=>{
    const part=tube(x,0,z,front,back,length,coat,16);
    part.position.copy(pivot).addScaledVector(aim,distance);
    part.quaternion.copy(rotation);
  };
  // The stirrup hangs from the lower chord. A stepped rim holds the Fresnel lens.
  block(x,4.14,z,.55,.075,.10,steel);
  for(const side of [-1,1])block(x+side*.266,3.98,z,.055,.36,.10,brass);
  barrel(0,.24,.19,.47,steel);
  barrel(.224,.265,.245,.085,brass);
  barrel(.267,.227,.227,.026,'#ffe4a3');
  barrel(.284,.161,.169,.016,'#fff1c4');
}

function stagePracticals(group,tools,x,z){
  const {block}=tools;
  // Warm windows belong to the practical facade in front of the painted bay.
  const tile=studioCanvas('pictures',256,168,'#798680',draw=>draw('hotel'));
  const face=new T.Mesh(new T.PlaneGeometry(4.12,2.65),new T.MeshBasicMaterial({map:tile,color:'#ebdfc9'}));
  face.position.set(x,1.41,z+.29);group.add(face);
  for(const dx of [-1.02,1.04])block(x+dx,.88,z+.327,1.46,.075,.14,'#b49e78');
  block(x,2.78,z+.33,4.24,.14,.15,'#ad946d');
  const truss=z+1.88;
  for(const y of [4.03,4.33])block(0,y,truss,13.68,.066,.09,'#485457');
  for(let i=0;i<14;i++){
    const span=13.5/14;
    block(-6.75+(i+.5)*span,4.18,truss,.050,Math.hypot(span,.30),.068,'#877c61')
      .rotation.z=(i%2?1:-1)*Math.atan2(span,.30);
  }
  stageLamp(tools,-3.5,truss,[x,1.20,z]);
  stageLamp(tools,3.65,truss,[1.4,.05,z+3.85]);
}
export function scenicCamera(group,tools,x,z){
  const {block,tube,strut}=tools;
  stagePracticals(group,tools,x,z);
  const cx=x+3.50,cz=z+.76;
  for(const [dx,dz] of [[-.45,-.11],[.37,-.23],[.09,.32]]){
    strut([cx+dx,.06,cz+dz],[cx,1.27,cz],.052,'#4f5048');
    strut([cx+dx*.76,.34,cz+dz*.76],[cx+dx*.18,1.06,cz+dz*.18],.068,'#ac8861');
  }
  tube(cx,1.31,cz,.129,.18,.13,nickel,12);
  block(cx,1.56,cz,.76,.48,.35,'#354043');
  block(cx,1.79,cz,.78,.046,.36,'#8f998c');
  block(cx-.20,1.64,cz+.188,.17,.14,.046,'#837966');
  for(const dx of [-.19,.20]){
    const reel=tube(cx+dx,1.91,cz,.21,.21,.20,iron,20);reel.rotation.x=Math.PI/2;
    const cap=tube(cx+dx,1.91,cz+.112,.169,.169,.025,'#647276',20);cap.rotation.x=Math.PI/2;
    for(let k=0;k<3;k++){
      const a=k*Math.PI*2/3;const hole=tube(cx+dx+Math.cos(a)*.079,1.91+Math.sin(a)*.079,cz+.13,.029,.029,.01,iron,8);
      hole.rotation.x=Math.PI/2;
    }
  }
  const lens=tube(cx+.47,1.56,cz,.15,.12,.32,'#485256',12);lens.rotation.z=-Math.PI/2;
  const ring=tube(cx+.52,1.56,cz,.139,.139,.05,brass,16);ring.rotation.z=-Math.PI/2;
  const hood=tube(cx+.65,1.56,cz,.25,.13,.18,iron,4);hood.rotation.z=-Math.PI/2;hood.rotation.x=Math.PI/4;
  strut([cx-.02,1.48,cz+.23],[cx+.13,1.36,cz+.24],.024,nickel);
  const knob=tube(cx+.13,1.36,cz+.27,.038,.038,.10,oak,12);knob.rotation.x=Math.PI/2;
}

// The retrieval surface stays at the solver's original height in every room.
// The fittings beneath it belong to the recording, costume or film it carries.
export function pickupStand({block,tube},site,x,z){
  const finish=['#496363','#8e626b','#88694f','#424a4c','#71857f'][site.index];
  const lip=['#987955','#bc9a75','#a58961','#909894','#bac6b6'][site.index];
  const top=['#79877d','#b09a83','#666e61','#586064','#ccd4c3'][site.index];
  block(x,.11,z,1.30,.15,1.10,site.id==='wardrobe'?lip:'#47514f');
  block(x,.47,z,1.24,.64,1.04,finish);
  block(x,.802,z,1.35,.085,1.15,lip);
  block(x,.858,z,1.31,.065,1.11,top);
  if(site.id==='radio'){
    block(x,.54,z+.526,.96,.28,.034,'#39494a');
    for(const dx of [-.27,.19]){
      block(x+dx,.57,z+.552,.29,.15,.03,'#e2ce9e');
      block(x+dx,.56,z+.573,.014,.095,.012,'#574d3e').rotation.z=dx<0?-.55:.30;
    }
  }else if(site.id==='wardrobe'){
    block(x,.47,z+.524,1.12,.50,.025,'#a57779');
    for(const dx of [-.49,.49])block(x+dx,.47,z+.55,.041,.51,.035,lip);
    for(const dy of [.25,.68])block(x,dy,z+.55,1.02,.028,.035,lip);
  }else if(site.id==='foley'){
    for(const dx of [-.46,.46])for(const dz of [-.33,.33]){
      const wheel=tube(x+dx,.115,z+dz,.095,.095,.075,'#3c4342',12);wheel.rotation.z=Math.PI/2;
    }
    for(const y of [.40,.64]){
      block(x,y,z+.532,.91,.20,.032,'#7f674f');
      block(x-.42,y+.015,z+.57,.17,.047,.06,'#af9e80');
    }
  }else if(site.id==='pictures'){
    for(const dx of [-.59,.59])for(const dz of [-.5,.5])block(x+dx,.46,z+dz,.071,.62,.075,lip);
    for(const dx of [-.41,.41])block(x+dx,.62,z+.55,.113,.17,.052,'#abb1a6');
    block(x,.47,z+.539,.37,.16,.039,'#2d3738');
    block(x,.50,z+.568,.28,.04,.055,lip);
  }else{
    for(const y of [.39,.64]){
      block(x,y,z+.541,1.05,.205,.038,'#93a49c');
      block(x-.16,y+.03,z+.572,.29,.043,.062,'#67756f');
    }
    block(x,.895,z,1.13,.012,.95,'#465e5b');
  }
}
