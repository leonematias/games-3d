import * as T from 'three';
import {buildFace} from '../relay/portrait.js';
import {blend} from '../relay/faces.js';
import {randomStream} from '../relay/sculpt.js';
import {bake,group,mesh,oval,paint,halo,panel,pi,shadow,tube,V} from '../navidad/mesh.js';

const {sin,cos}=Math, smooth=T.MathUtils.smoothstep;
const skin=0xe6a27f, dark=0x20161d;
export const breath=.74, toss=1.86, encore=4.19, finish=7.25;

// Elliptical cross sections from hem to shoulders, with the UV seam down the back.
function form(parent,material,rows,folds=false){
  const pos=[],uv=[],idx=[],n=48;
  for(const [y,w,d,z=0] of rows){
    for(let i=0;i<=n;i++){
      const a=(i/n-.5)*2*pi,k=pos.length/3;
      const ripple=folds?.009*(1-smooth(y,-.5,.06))*sin(13*a+3*y):0;
      pos.push((w+ripple)*sin(a),y,z+(d+ripple)*cos(a));
      uv.push(i/n,(y+.55)/.96);
      if(i&&k>n)idx.push(k-n-2,k-n-1,k,k-n-2,k,k-1);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(idx);geo.computeVertexNormals();
  return mesh(parent,geo,material);
}

function sunset(){
  const map=paint(1024,(c,n)=>{
    const rand=randomStream(35);
    const sky=c.createLinearGradient(0,0,0,n);
    for(const [u,color] of [[0,'#770c26'],[.18,'#de2132'],[.31,'#ff7131'],[.34,'#ffc353'],[.38,'#ed3023'],[.57,'#930b22'],[.78,'#fe672b'],[1,'#ad0b26']])sky.addColorStop(u,color);
    c.fillStyle=sky;c.fillRect(0,0,n,n);
    c.fillStyle='#ffe891';c.beginPath();c.arc(446,318,40,0,2*pi);c.fill();
    for(let i=0;i<5200;i++){
      c.fillStyle=i%2?'#fff4a644':'#630e2e49';
      c.fillRect(rand()*n,rand()*n,rand()*86,rand()*3);
    }
    c.fillStyle=c.strokeStyle='#24131e';
    function palm(x,y,h,lean){
      c.save();c.translate(x,y);c.rotate(lean);c.scale(h/185,h/185);
      c.beginPath();c.moveTo(-8,0);c.quadraticCurveTo(5,-70,-3,-185);
      c.lineTo(3,-185);c.quadraticCurveTo(14,-70,8,0);c.fill();c.translate(0,-185);
      for(const angle of [-2,-1.43,-.92,-.34,.55,1.11,1.73,2.25]){
        c.save();c.rotate(angle);c.lineWidth=3;
        c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(-21,-59,14,-108);c.stroke();
        for(let j=0;j<28;j++){
          const u=j/28,x=-42*u+56*u*u,y=-118*u+10*u*u;
          for(const side of [-1,1]){
            const dx=side*(4+15*sin(pi*u));
            c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+dx,y-10,x+dx*1.2,y-29);
            c.lineTo(x,y-7);c.fill();
          }
        }
        c.restore();
      }
      c.restore();
    }
    for(const x of [0,512]){
      palm(x+65,446,215,.25);palm(x+211,395,192,-.24);
      palm(x+339,482,237,-.31);palm(x+440,847,205,.22);palm(x+188,801,194,-.19);
    }
    c.fillRect(0,485,n,37);c.fillStyle='#ffe2a8';c.textAlign='center';
    c.font='bold 19px Georgia';c.fillText('REPÚBLICA  DOMINICANA',512,511);
    c.fillStyle='#fff8e8';c.beginPath();c.moveTo(513,614);c.lineTo(513,732);c.lineTo(463,732);c.fill();
    c.beginPath();c.moveTo(518,647);c.lineTo(518,732);c.lineTo(550,732);c.fill();
    c.fillStyle='#23141c';c.fillRect(455,738,104,8);
  });
  map.anisotropy=4;
  return new T.MeshStandardMaterial({map,roughness:.87});
}

function costume(torso){
  const g=group(torso);
  form(g,skin,[[.18,.136,.087],[.29,.161,.101],[.36,.181,.087],[.39,.177,.076],
    [.413,.145,.064],[.429,.085,.058],[.446,.061,.055],[.479,.052,.051],[.545,.048,.046]]);
  for(const s of [-1,1]){
    tube(g,dark,[[s*.112,.287,.089],[s*.118,.363,.071],[s*.121,.414,.034],[s*.12,.422,-.019],[s*.114,.372,-.07],[s*.109,.276,-.082]],.009);
    oval(g,skin,s*.165,.363,0,.055,.05,.059);
  }
  bake(g);
  const dress=group(torso);
  form(dress,sunset(),[[-.55,.235,.176],[-.37,.218,.17],[-.12,.19,.145],[-.036,.18,.142],[.08,.161,.129,.008],
    [.173,.149,.118,.009],[.224,.165,.132,.013],[.269,.173,.134,.014],[.304,.17,.119,.012],
    [.331,.16,.115,.009]],true);
  // Scoop the front neckline and finish it with a narrow black binding.
  const p=dress.children[0].geometry.attributes.position;
  const rim=[];
  for(let i=p.count-49;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i),y=.326-.03*(Math.abs(x)/.17)**2-.024*Math.max(0,z/.13)**5;
    p.setY(i,y);rim.push([x,y,z]);
  }
  dress.children[0].geometry.computeVertexNormals();
  tube(dress,dark,rim,.008,64);
  return dress;
}

function portrait(torso){
  const pivot=group(torso,0,.535,0),sculpt=group(pivot,0,.035,.098);
  sculpt.scale.set(.00114,.00122,.00114);
  const identity={...blend('june','freya',.35),style:'crop',skin:0xffb38d,brows:0x643928,
    iris:0x512e20,hair:0x3f2821,volume:2,arch:1.6,smileWidth:4,cornerLift:1.8,
    cheek:3,aperture:.98,fullness:.57,weather:.72,thickness:.78,freckles:.25};
  const face=buildFace(sculpt,new T.Group(),identity,1);
  const enamel=sculpt.getObjectByName('Enamel').material;
  enamel.color.setHex(0xfff6dc);enamel.emissive.setHex(0xaa9a86);
  // Layer long tapered locks underneath the swept crown.
  const hair=group(pivot);
  const random=randomStream(28);
  for(let i=0;i<55;i++){
    const a=1.06+i*4.16/54,x=sin(a),z=cos(a),length=.245+.069*random();
    const color=[0x33201b,0x472b1d,0x38211b,0x563526][i%4];
    const path=[[.066*x,.115,.073*z],[.095*x,.029,.093*z],[.105*x,-.051,.106*z],
      [.117*x,-.132,.122*z-.004],[.157*x,-length,.156*z-.021+.012*sin(i)]];
    tube(hair,color,path,.013,14);
    tube(hair,0x704630,path.map(([u,v,w])=>[u+x*.013,v,w+.013*z]),.001,14);
  }
  for(const s of [-1,1])for(let i=0;i<21;i++){
    const u=i/20;
    tube(hair,[0x3e2720,0x34201a,0x492e22][i%3],[
      [s*.002,.105+.052*u,.091-.072*u],[s*.058,.092+.051*u,.084-.06*u],
      [s*(.085+.014*u),.052+.031*u,.046-.072*u],[s*.099,.007,.032-.086*u],
      [s*.106,-.081,.025-.108*u],[s*.13,-.172,.055-.166*u],
      [s*(.136+.024*sin(u*6)),-.248-.043*cos(u*5),.084-.176*u]
    ],.0065,20);
  }
  oval(hair,0x36211c,0,.115,.072,.067,.014,.019);
  for(const s of [-1,1])oval(hair,0xffe1a2,s*.082,-.016,.034,.005,.007,.005);
  bake(hair);
  return {pivot,face,hair};
}

const up=V(0,1,0);
function arm(root,s){
  const upper=form(root,skin,[[0,.05,.05],[.041,.053,.052],[.143,.048,.047],[.239,.035,.033],[.278,.035,.035]]);
  const lower=form(root,skin,[[0,.035,.035],[.067,.039,.037],[.173,.028,.027],[.235,.024,.019]]);
  const elbow=oval(root,skin,0,0,0,.036,.036,.036);
  const hand=group(root);
  oval(hand,skin,0,.034,0,.041,.057,.022);
  for(let j=0;j<4;j++){
    const x=(j-1.5)*.018,h=[.128,.149,.155,.144][j];
    tube(hand,skin,[[x,.06,0],[x*1.16,.096,.003],[x*1.28,h,.018]],.009,8);
    oval(hand,skin,x*1.28,h,.018,.009,.009,.009);
  }
  tube(hand,skin,[[-s*.023,.017,0],[-s*.053,.046,.007],[-s*.062,.072,.023]],.013,8);
  oval(hand,skin,-s*.062,.072,.023,.013,.013,.013);
  bake(hand);
  function span(o,start,end,len){
    const v=end.clone().sub(start);
    o.position.copy(start);o.scale.y=v.length()/len;
    o.quaternion.setFromUnitVectors(up,v.normalize());
  }
  function reach(shoulder,wrist,lift,lean){
    // Solve the two links with the elbow pointing out and below the wrist.
    const axis=wrist.clone().sub(shoulder),d=Math.min(.512,axis.length());
    axis.normalize();wrist.copy(shoulder).addScaledVector(axis,d);
    const bend=V(s*(.52+.68*lean),-1+.86*lean,-.52-.95*lean);
    bend.addScaledVector(axis,-bend.dot(axis)).normalize();
    const along=(d*d+.278**2-.235**2)/(2*d);
    elbow.position.copy(shoulder).addScaledVector(axis,along).addScaledVector(bend,Math.sqrt(Math.max(0,.278**2-along**2)));
    span(upper,shoulder,elbow.position,.278);span(lower,elbow.position,wrist,.235);
    hand.position.copy(wrist);hand.rotation.set(2.05-1.95*lift,s*.22,-s*.24*lift,'YXZ');
  }
  return {hand,reach};
}

export function abuela(room,z){
  const root=group(room,2.15,0,z);root.rotation.y=-pi/2;root.visible=false;
  const torso=group(root,0,.93,0),dress=costume(torso);
  const {pivot,face,hair}=portrait(torso);
  const arms=[arm(root,-1),arm(root,1)];
  const skirt=group(root);
  for(const s of [-1,1]){
    form(skirt,skin,[[.055,.032,.038],[.16,.038,.041],[.31,.056,.058],[.52,.067,.071]]).position.x=s*.095;
    oval(skirt,dark,s*.095,.05,.044,.054,.048,.111);
  }
  bake(skirt);shadow(root,0,0,0,.78,.56);
  const fill=new T.PointLight(0xffe5cf,.5,2.4);
  fill.position.set(-.43,1.83,1.12);root.add(fill);
  const shade=panel(root,new T.MeshBasicMaterial({map:halo,color:0x421a08,transparent:true,opacity:.33,depthWrite:false}),0,.91,-.653,1.51,2.06);
  const original=dress.children[0].geometry.attributes.position.clone();
  let pose=null;
  function animate(stage,time,t){
    root.visible=stage>=2;
    if(!root.visible){pose=null;return}
    if(!room.visible)return;
    const lean=smooth(t,0,breath)*(1-smooth(t,.99,1.59));
    const blow=smooth(t,.32,.7)*(1-smooth(t,1.04,1.32));
    const dance=smooth(t,1.28,1.83)*(1-smooth(t,finish-.61,finish));
    pose=dance>0?'dance':lean>0?'blow':'smile';
    const beat=(t-toss)*2*pi/(encore-toss),sway=sin(beat*2)*dance;
    const bounce=sin(beat*4)*dance;
    const wave=u=>smooth(t,u-.33,u+.08)*(1-smooth(t,u+.17,u+.73));
    const fling=wave(toss)+wave(encore);
    shade.position.x=.11*sway;
    fill.intensity=.46+.36*Number(stage===3||stage===4&&t<1.07);
    torso.position.set(.076*sway,.93-.044*lean+.022*bounce+.003*sin(3*time),.042*lean);
    torso.rotation.set(.016+.92*lean+.037*bounce,.17*sway,-.104*sway,'YXZ');
    // Keep the lower skirt hanging from the hips as she leans forward.
    const geo=dress.children[0].geometry,p=geo.attributes.position;
    const inv=torso.quaternion.clone().invert(),v=V(),local=V();
    for(let i=0;i<p.count;i++){
      v.fromBufferAttribute(original,i);
      if(v.y<0){
        const amount=smooth(-v.y,0,.51);
        v.lerp(local.copy(v).applyQuaternion(inv),amount);
        v.x-=.04*sway*amount;p.setXYZ(i,v.x,v.y,v.z);
      }
    }
    p.needsUpdate=true;geo.computeVertexNormals();
    pivot.rotation.set(.065-.62*lean-.13*dance+.039*bounce,.055*sin(time*2)-.26*sway,.14*sway);
    hair.rotation.z=-.12*sway;
    face.pose({smile:(1.2+.095*dance)*(1-blow),jaw:.56+.22*dance-.32*blow,
      spread:.6*(1-blow),round:1.36*blow,teeth:1-blow,brow:.25+.18*fling,
      lift:-.42-.48*lean+.48*dance,blink:.23+.43*blow+.73*Math.max(0,cos(time*2.4))**80});
    torso.updateMatrix();
    arms.forEach(({reach},i)=>{
      const s=i?1:-1,shoulder=V(s*.165,.363,0).applyMatrix4(torso.matrix);
      const raise=dance*(.55+s*.31*sin(beat*3+.2));
      const wrist=V(s*.41,1.002,.119);
      wrist.lerp(V(s*.402,1.014,.174),lean);
      wrist.lerp(V(s*(.41+.08*cos(beat*2))+.065*sway,1.18+.49*raise,.235+.082*s*sin(beat*2)),dance);
      wrist.lerp(V(s*.45,1.624,.184),fling);
      reach(shoulder,wrist,Math.max(dance*.87,fling),lean);
    });
  }
  const x=root.position.x;
  return {animate,get pose(){return pose},bounds:[x-.16,x+.16,z-.25,z+.25,1.67],
    hit:ray=>ray.intersectObject(torso,true).length>0,
    hand:i=>arms[i].hand.localToWorld(V(0,.104,0))};
}
