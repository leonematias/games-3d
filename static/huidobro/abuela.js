import * as T from 'three';
import {buildFace} from '../relay/portrait.js';
import {blend} from '../relay/faces.js';
import {randomStream} from '../relay/sculpt.js';
import {bake,group,mesh,oval,paint,halo,panel,pi,shadow,tube,V} from '../navidad/mesh.js';

const {sin,cos}=Math, smooth=T.MathUtils.smoothstep;
const skin=0xe8a282, dark=0x20161d;
export const breath=.76, toss=1.74, encore=3.96, finish=8.17;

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
    // The little black rosettes where the straps meet the binding.
    for(let i=0;i<6;i++)oval(g,dark,s*.113+.01*cos(i*pi/3),.325+.01*sin(i*pi/3),.099,.007,.007,.005);
  }
  bake(g);
  // Warm contact shadows under the chin and along the neck.
  for(const o of g.children){
    const {position:p,color:c}=o.geometry.attributes;
    for(let i=0;i<p.count;i++){
      const weight=smooth(p.getY(i),.395,.51);
      c.setXYZ(i,c.getX(i)*(1-.37*weight),c.getY(i)*(1-.49*weight),c.getZ(i)*(1-.49*weight));
    }
  }
  const dress=group(torso);
  form(dress,sunset(),[[-.55,.235,.176],[-.37,.218,.17],[-.12,.19,.145],[-.036,.18,.142],[.08,.161,.129,.008],
    [.173,.149,.118,.009],[.224,.165,.132,.013],[.269,.173,.134,.014],[.287,.172,.127,.013],
    [.331,.16,.115,.009]],true);
  // Scoop the front neckline and finish it with a narrow black binding.
  const p=dress.children[0].geometry.attributes.position;
  const rim=[];
  for(let i=p.count-49;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i),y=.34-.047*(Math.abs(x)/.16)**6-.038*Math.max(0,z/.124)**5;
    p.setY(i,y);rim.push([x,y,z]);
  }
  dress.children[0].geometry.computeVertexNormals();
  tube(dress,dark,rim,.008,64);
  return dress;
}

function portrait(torso){
  const pivot=group(torso,0,.535,0),sculpt=group(pivot,0,.035,.098);
  sculpt.scale.set(.00114,.00122,.00114);
  const identity={...blend('june','freya',.35),style:'shaved',skin:0xffbb9c,brows:0x754735,
    iris:0x512e20,hair:0x3f2821,volume:2,arch:1.6,smileWidth:5,cornerLift:2.1,
    cheek:4,aperture:1.04,fullness:.65,weather:.55,thickness:.68,freckles:.35,laxity:.38};
  const face=buildFace(sculpt,new T.Group(),identity,0);
  const enamel=sculpt.getObjectByName('Enamel').material;
  enamel.color.setHex(0xfff6dc);enamel.emissive.setHex(0xaa9a86);
  const hair=group(pivot),random=randomStream(28);
  // Sweep tapered locks from an off-centre part. Offset the ends of
  // neighbouring layers so the silhouette breaks up over the shoulders.
  function lock(path,r,color){
    const strand=tube(hair,color,path,r,26).geometry;
    const p=strand.attributes.position,v=V();
    for(let i=0;i<=26;i++){
      const center=strand.parameters.path.getPointAt(i/26);
      const width=(.42+.58*smooth(i,0,4))*(1-.99*smooth(i,16,26));
      for(let j=7*i;j<7*i+7;j++){
        v.fromBufferAttribute(p,j).lerp(center,1-width);
        p.setXYZ(j,v.x,v.y,v.z);
      }
    }
  }
  const colors=[0x36221b,0x47291e,0x39211a,0x503124,0x40271d];
  for(const s of [-1,1]){
    for(let i=0;i<26;i++){
      const a=1.28+i*.075,x=s*sin(a),z=cos(a),l=.29+.087*random();
      lock([[x*.052,.128,.078*z],[x*.091,.061,.116*z-.007],
        [x*.102,-.035,.119*z-.012],[x*.112,-.134,.128*z-.023],
        [x*.144,-.223,.152*z-.046],[x*(.166+.02*sin(i)),-l,.164*z-.005]],.017,colors[i%5]);
    }
    for(let i=0;i<37;i++){
      const u=i/36,a=sin(pi*u),lift=.003*random(),edge=cos(pi*u);
      const front=smooth(edge,.24,.95),end=.224+.086*random()+.035*front;
      const path=[[-.009-s*.009,.11+.064*a+lift,.091-.156*u],
        [s*.043-.007,.105+.05*a+lift,.091-.177*u],
        [s*.076,.079+.046*a,.071-.179*u],
        [s*(.091+.012*a),.021+.044*a,.047-.16*u],
        [s*(.097+.013*a),-.06,.041-.158*u],
        [s*(.116+.012*a),-.14,.058-.195*u],
        [s*(.131+.016*sin(6*u)),-.21,.088-.24*u+.019*front],
        [s*(.14+.041*sin(8*u+s)),-end,.126-.29*u+.011*sin(i)]];
      lock(path,.011+random()*.002,colors[i%5]);
      if(i%3===0)lock(path.map(([x,y,z])=>[x+.012*s,y+.006,z+.004]),.0011,0x805036);
    }
    // Bring the fine front sections up and back from the hairline.
    for(let i=0;i<26;i++){
      const u=i/25,x=s*u*.074,z=.092-.035*u*u,y=.105-.041*u*u;
      const arc=.024+.008*random(),w=s*.019;
      lock([[x,y,z],[x+w*.33,y+arc,z+.003],
        [x+w*.72,y+.052-.01*u,z-.023],[x+w,y+.069-.025*u,.009],
        [x+w*.76,y+.04,-.066],[x+w*.5,.062,-.096]],.005+random()*.002,colors[i%5]);
    }
    oval(pivot,0xffdda1,s*.086,-.024,.043,.006,.009,.006);
  }
  // Fill the crown beneath the visible strands.
  oval(hair,0x36211c,0,.103,-.009,.093,.071,.103);
  bake(hair);
  const locks=hair.children[0];
  const rest=locks.geometry.attributes.position;
  const sway=rest.clone(),fall=rest.clone();
  for(let i=0;i<rest.count;i++){
    const w=smooth(-rest.getY(i),.046,.339);
    sway.setX(i,rest.getX(i)+w*(.053+.01*sin(40*rest.getZ(i))));
    fall.setZ(i,rest.getZ(i)+w*.085);
  }
  locks.geometry.morphAttributes.position=[sway,fall];locks.updateMorphTargets();
  return {pivot,face,hair:locks.morphTargetInfluences};
}

// Skin one continuous surface over the two arm bones. Blend the cross
// sections around the bend to keep the elbow round as the hand lifts.
function armSurface(root){
  const rings=[[-.047,.004],[-.039,.029],[-.022,.047],[0,.055],[.032,.056],
    [.075,.053],[.134,.05],[.186,.045],[.226,.039],[.254,.037],[.278,.036],
    [.298,.036],[.328,.039],[.364,.038],[.415,.031],[.476,.025],[.52,.022]];
  const geo=new T.BufferGeometry(),n=20,idx=[];
  const p=new T.BufferAttribute(new Float32Array(rings.length*n*3),3);
  for(let i=1;i<rings.length;i++)for(let j=0;j<n;j++){
    const k=i*n+j,m=i*n+(j+1)%n;
    idx.push(k-n,m-n,k,k,m-n,m);
  }
  geo.setAttribute('position',p);geo.setIndex(idx);
  const arm=mesh(root,geo,skin);arm.frustumCulled=false;
  const a=V(),b=V(),center=V(),normal=V(),cross=V(),tangent=V(),v=V();
  return (shoulder,elbow,wrist)=>{
    a.subVectors(elbow,shoulder).normalize();b.subVectors(wrist,elbow).normalize();
    normal.crossVectors(a,b).normalize();
    rings.forEach(([d,r],i)=>{
      tangent.copy(a).lerp(b,smooth(d,.221,.335)).normalize();
      cross.crossVectors(tangent,normal);
      const k=d-.278,soft=Math.sqrt(k*k+.0017);
      center.copy(elbow).addScaledVector(a,(k-soft)/2).addScaledVector(b,(k+soft)/2);
      for(let j=0;j<n;j++){
        const u=2*pi*j/n;
        v.copy(center).addScaledVector(normal,r*cos(u)).addScaledVector(cross,r*sin(u));
        p.setXYZ(i*n+j,v.x,v.y,v.z);
      }
    });
    p.needsUpdate=true;geo.computeVertexNormals();
  };
}

function arm(root,s){
  const skinArm=armSurface(root),elbow=V(),hand=group(root),palm=group(hand);
  oval(palm,skin,0,.035,0,.04,.055,.021);
  tube(palm,skin,[[-s*.022,.019,0],[-s*.044,.042,.007],[-s*.055,.072,.024]],.012,8);
  oval(palm,skin,-s*.055,.072,.024,.012,.012,.012);
  if(s<0)mesh(palm,new T.TorusGeometry(.025,.0025,6,28),0xe4ae5d,0,0,0).rotation.x=pi/2;
  bake(palm);
  const fingers=[];
  for(let j=0;j<4;j++){
    const x=s*(j-1.5)*.0175,h=[.079,.086,.081,.062][j];
    const finger=group(hand,x,.062,0);
    tube(finger,skin,[[0,0,0],[0,h*.47,0],[0,h*.78,.004],[0,h,.012]],.0085,8);
    oval(finger,skin,0,h,.012,.0085,.0088,.0085);
    oval(finger,0xf4b5a7,0,h-.005,.0028,.0055,.007,.002).rotation.x=.36;
    bake(finger);fingers.push(finger);
  }
  function reach(shoulder,wrist,lift,lean,open,turn){
    const axis=wrist.clone().sub(shoulder),d=Math.min(.512,axis.length());
    axis.normalize();wrist.copy(shoulder).addScaledVector(axis,d);
    const bend=V(s*.63,-1+.57*lean,-.52-1.2*lean);
    bend.addScaledVector(axis,-bend.dot(axis)).normalize();
    const along=(d*d+.278**2-.235**2)/(2*d);
    elbow.copy(shoulder).addScaledVector(axis,along).addScaledVector(bend,Math.sqrt(Math.max(0,.278**2-along**2)));
    skinArm(shoulder,elbow,wrist);
    hand.position.copy(wrist);
    hand.rotation.set(1.99-1.91*Math.sqrt(lift)+turn*.25,s*(.19+.57*lift),-s*(.16*lift+.33*turn),'YXZ');
    fingers.forEach((f,j)=>{
      f.rotation.x=.34+.045*j+.42*lift-.79*open;
      f.rotation.z=-s*(j-1.5)*(.089+.14*open);
    });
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
    const pulse=(start,peak,hold,end)=>smooth(t,start,peak)*(1-smooth(t,hold,end));
    const inhale=pulse(0,.23,.25,.52),lean=pulse(.18,breath,1.05,1.59);
    const blow=pulse(.38,.7,1.09,1.37),dance=pulse(1.26,toss,6.84,finish);
    pose=dance>0?'dance':t>=0&&t<1.4?'blow':'smile';
    // The accordion pickup leads into two four-beat phrases, then the last chord.
    const beat=(Math.min(t,6.73)-toss)*2*pi/(encore-toss);
    const groove=dance*(1-smooth(t,5.92,6.81));
    const sway=sin(beat*2)*groove,bounce=cos(beat*4-.4)*groove;
    const throwAt=u=>pulse(u-.37,u+.044,u+.12,u+.66);
    const fling=throwAt(toss)+throwAt(encore),finale=pulse(5.8,6.22,6.84,7.94);
    const spreadAt=u=>pulse(u-.14,u+.06,u+.32,u+.7);
    const release=spreadAt(toss)+spreadAt(encore);
    const second=smooth(t,encore-.16,encore+.16);
    const wave=sin((t-6.22)*13)*pulse(6,6.24,6.97,7.53);
    const laugh=pulse(1.16,1.64,2.08,2.59)+finale;
    shade.position.x=.11*sway;
    fill.intensity=.46+.36*Number(stage===3||stage===4&&t<1.07);
    torso.position.set(.069*sway,.93-.044*lean+.017*bounce+.014*inhale+.003*sin(3*time),.042*lean);
    torso.rotation.set(.016+.83*lean-.063*inhale+.038*bounce-.05*finale,
      .21*sin(beat*2+.55)*groove,-.098*sway+.043*finale,'YXZ');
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
    const glance=.5+.5*sin(time*1.62),idle=1-Math.max(dance,lean);
    pivot.rotation.set(.035+.101*glance*idle-.54*lean-.104*dance+.047*bounce-.078*laugh,
      .043*sin(time*2)*idle-.32*sin(beat*2+.83)*groove,.106*sway+.047*idle*sin(time*1.8)-.135*finale);
    hair[0]=-.94*sin(beat*2-.61)*groove-.19*idle*sin(time*1.8);
    hair[1]=lean+.23*bounce;
    const blink=Math.max(0,cos(time*1.77+.42*sin(time)))**146;
    face.pose({smile:(1.15+.09*dance+.08*laugh+.05*sin(3*time))*(1-blow),
      jaw:.49+.17*dance+.19*laugh-.29*blow+.06*bounce+.1*inhale,
      spread:.67*(1-blow),round:1.43*blow,teeth:1-blow,brow:.16+.34*fling+.31*inhale,
      tilt:.32+1.06*blow,raiseRight:.19*finale,eyes:.22*sin(beat*2+1)*groove,lift:-.61*glance*idle-.63*lean+.08*dance,
      blink:Math.min(1,.14+.56*blow+.25*laugh+.92*blink)});
    torso.updateMatrix();
    arms.forEach(({reach},i)=>{
      const s=i?1:-1,shoulder=V(s*(.163-.01*lean),.363,.006).applyMatrix4(torso.matrix);
      // Reverse the leading arm for the second phrase, then wave goodbye.
      const swing=s*sin(beat*2+.31+pi*second);
      const turn=s*sin(beat*2-.4)*groove*(1-.7*fling)+(i?.87*wave:0);
      const wrist=V(s*.41,1.002,.119).lerp(V(s*.402,1.014,.174),lean);
      wrist.lerp(V(s*(.386+.065*cos(beat*2)+.071*second*sin(beat*4))+.059*sway,1.355+.162*swing+.024*bounce,
        .236+.074*s*sin(beat*2)),dance);
      wrist.lerp(V(s*.419,1.612,.182),fling);
      wrist.lerp(V(s*(.436+.035*s)+(i?.038*wave:0),1.491+.098*s,.19),finale);
      reach(shoulder,wrist,.84*dance+.16*fling,lean,release+.53*finale+.29*groove*(1-fling),turn+.19*finale);
    });
  }
  const x=root.position.x;
  return {animate,get pose(){return pose},bounds:[x-.16,x+.16,z-.25,z+.25,1.67],
    hit:ray=>ray.intersectObject(torso,true).length>0,
    hand:i=>arms[i].hand.localToWorld(V(0,.104,0))};
}
