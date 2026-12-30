// The same ES module runs under Node for the offline trace and in the browser.
// Metres, +Y up, west windows at X = -3.5, camera faces -Z at yaw zero.
import * as T from '../nuclear-tank-mobile/vendor/three.module.js';

export const sun = [-1,.345,.57];
export const rooms = ['Living room','Dining room','Study'];
export const views = [
  [-.22,2.17,-.093,-.123],
  [2.24,-4.09,-.68,-.17],
  [2.17,4.16,-2.45,-.14],
  [1.95,-.94,-2.5,-.18]
];
export const mat = {clay:0,wood:1,linen:2,brass:3,leaf:4,floor:5,rug:6,art:7,
  shade:8,fire:9,slat:10,page:11,green:12,bulb:13,plaster:14,stone:15};
const {PI,sin,cos}=Math;
const V=(...a)=>new T.Vector3(...a);
const walnut=0x824727,teak=0xa36538,ebony=0x361f17,gold=0xce9242,cream=0xede0c9;
const bindings=[0x885040,0x353f3c,0xb49271,0x8c3220,0xc58746,0x475249,0x33292a,0xc4ae8f];

export function build(){
  let seed=117;
  const rand=()=>(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
  const points=[],normals=[],uvs=[],colors=[],indices=[],casters=[],blocks=[],lamps=[];
  const q=new T.Quaternion(),v=V(),n=V(),ink=new T.Color();
  const detail=(d,step)=>Math.max(1,Math.ceil(d/step));
  function add(g,k,color,x,y,z,rotation=0,casts=true,channel=0){
    if(rotation.isQuaternion)q.copy(rotation);
    else q.setFromEuler(new T.Euler(...(Array.isArray(rotation)?rotation:[0,rotation,0])));
    const {position,normal,uv}=g.attributes,base=points.length/3;
    ink.setHex(color);
    for(let i=0;i<position.count;i++){
      v.fromBufferAttribute(position,i).applyQuaternion(q);
      n.fromBufferAttribute(normal,i).applyQuaternion(q);
      points.push(v.x+x,v.y+y,v.z+z);
      normals.push(n.x,n.y,n.z);
      uvs.push(uv.getX(i),uv.getY(i));
      colors.push(ink.r,ink.g,ink.b,k+channel*.01);
    }
    for(const id of g.index.array){
      indices.push(base+id);
      if(casts)casters.push(base+id);
    }
    g.dispose();
  }
  function block(x,z,w,d){blocks.push([x-w/2,x+w/2,z-d/2,z+d/2]);}
  function box(k,c,x,y,z,w,h,d,r=0,step=.17,bevel=0,casts=true,channel=0){
    const count=t=>detail(t,step)+(bevel?2:0);
    const g=new T.BoxGeometry(w,h,d,count(w),count(h),count(d));
    const {position:p,normal,uv}=g.attributes;
    // Place the outer ring on the bevel, not a full grid cell from the edge.
    if(bevel){
      const half=V(w,h,d).multiplyScalar(.5),a=V(),b=V(),delta=V();
      for(let i=0;i<p.count;i++){
        a.fromBufferAttribute(p,i);
        for(const key of ['x','y','z']){
          const size=half[key],m=count(size*2);
          if(Math.abs(a[key])<size-.00001)a[key]*=(1-bevel/size)*m/(m-2);
          b[key]=T.MathUtils.clamp(a[key],bevel-size,size-bevel);
        }
        delta.subVectors(a,b);
        if(delta.lengthSq()<1e-10)continue;
        delta.normalize();
        b.addScaledVector(delta,bevel);
        if(k===mat.linen){
          const u=uv.getX(i),t=uv.getY(i);
          b.addScaledVector(delta,bevel*.54*sin(PI*u)*sin(PI*t)+.002*sin(u*35+t*14)*sin(t*53));
        }
        p.setXYZ(i,...b.toArray());normal.setXYZ(i,...delta.toArray());
      }
    }
    add(g,k,c,x,y,z,r,casts,channel);
  }
  const wood=(...args)=>box(mat.wood,...args);
  const soft=(c,x,y,z,w,h,d,r=0,b=.075)=>box(mat.linen,c,x,y,z,w,h,d,r,.057,b);
  function plane(k,c,x,y,z,w,h,r=0,step=.052,casts=true){
    add(new T.PlaneGeometry(w,h,detail(w,step),detail(h,step)),k,c,x,y,z,r,casts);
  }
  function lathe(k,c,x,y,z,profile,casts=true,ch=0,segments=32){
    const g=new T.LatheGeometry(profile.map(([a,b])=>new T.Vector2(a,b)),segments);
    add(g,k,c,x,y,z,0,casts,ch);
  }
  function drum(k,c,x,y,z,r,h,segments=24,casts=true,ch=0){
    add(new T.CylinderGeometry(r,r,h,segments,detail(h,.075)),k,c,x,y,z,0,casts,ch);
  }
  function rod(k,c,a,b,r,end=r){
    const start=V(...a),dir=V(...b).sub(start),mid=start.addScaledVector(dir,.5);
    add(new T.CylinderGeometry(end,r,dir.length(),8),k,c,...mid.toArray(),
      new T.Quaternion().setFromUnitVectors(V(0,1,0),dir.normalize()));
  }
  function ball(k,c,x,y,z,w,h,d,r=0,casts=true,ch=0){
    add(new T.SphereGeometry(1,16,10).scale(w,h,d),k,c,x,y,z,r,casts,ch);
  }
  const metal=(x,y,z,r,h)=>drum(mat.brass,gold,x,y,z,r,h);
  // Each row contains a source centre, radius, power and independent circuit.
  function source(x,y,z,r,power,ch){
    if(!Number.isInteger(ch)||ch<1||ch>4)throw Error('Expected a lighting circuit from 1 to 4');
    lamps.push([x,y,z,r,power,ch]);
  }
  const floorRot=[-PI/2,0,0];
  function picture(x,y,z,w,h,r=0){
    wood(ebony,x,y,z,w+.08,h+.08,.064,r);
    plane(mat.linen,cream,x+.034*sin(r),y,z+.034*cos(r),w,h,r,.045,false);
    plane(mat.art,cream,x+.037*sin(r),y,z+.037*cos(r),w-.13,h-.13,r,.04,false);
  }
  function shell(){
    plane(mat.floor,teak,0,0,0,7,20.4,floorRot,.045);
    plane(mat.wood,teak,0,3.25,0,7,20.4,[PI/2,0,0],.085);
    plane(mat.plaster,cream,3.5,1.625,0,20.4,3.25,-PI/2);
    for(const side of [-1,1]){
      plane(mat.plaster,cream,0,1.625,10.2*side,7,3.25,side<0?0:PI);
      const z=3.4*side;
      for(const [x,y,w,h] of [[-1.12,1.625,4.76,3.25],[3.325,1.625,.35,3.25],[2.205,2.95,1.89,.6]]){
        box(mat.plaster,cream,x,y,z,w,h,.17,0,.048);
        if(y<2.8)block(x,z,w,.18);

      }
      for(const x of [1.26,3.15])wood(ebony,x,1.32,z,.09,2.64,.23);
      wood(ebony,2.205,2.65,z,2,.105,.23);
      for(const s of [-1,1])wood(walnut,-1.12,.071,z+s*.101,4.76,.142,.036);
    }
    for(const z of [-6.8,0,6.8]){
      for(const dx of [-2.8,0,2.8])wood(ebony,dx,3.14,z,.145,.23,6.8);
      wood(walnut,3.48,.07,z,.045,.14,6.8);
      for(const dz of [-3.06,3.06])box(mat.plaster,cream,-3.57,1.625,z+dz,.14,3.25,.68,0,.065);
      for(const [y,h] of [[.16,.32],[3.11,.28]])wood(ebony,-3.56,y,z,.14,h,5.44);
      for(const dz of [-2.72,-1.36,0,1.36,2.72])wood(ebony,-3.46,1.625,z+dz,.11,2.71,.06);
      for(const y of [.32,2.97])wood(teak,-3.42,y,z,.23,.096,5.54);
      // Slats move at runtime. The same projected interval shades surfaces and air.
      for(let i=0;i<26;i++)box(mat.slat,teak,-3.35,.395+i*.1,z,.088,.012,5.4,0,.5,0,false);
      for(const dz of [-2.42,-1.58,-.88,.88,1.58,2.42])wood(ebony,-3.295,1.65,z+dz,.009,2.61,.014);
    }
  }
  function vase(x,y,z,s,c=cream){
    lathe(mat.clay,c,x,y,z,[[.001,0],[.6,0],[.76,.13],[.94,.57],[1,1],[.93,1.36],[.52,1.7],[.45,1.92],[.48,2],[.38,2],[.31,1.79],[.001,1.6]].map(([r,h])=>[r*s,h*s]));
  }
  function foliage(x,y,z,s,autumn=false){
    for(let j=0;j<10;j++){
      const a=j*2.4,h=s*(.58+.56*rand()),r=s*(.22+rand()*.45);
      let last=[x,y,z];
      for(let i=1;i<=5;i++){
        const t=i/5,p=[x+r*cos(a)*t**1.45,y+h*t,z+r*sin(a)*t**1.45];
        rod(mat.wood,0x51341d,last,p,s*.0055,s*.0036);
        if(i>=2)for(const sign of [-1,1]){
          const b=a+sign*(.55+rand()),l=s*(.068+.059*rand());
          const col=autumn?[0x9e3315,0xca6a21,0x702611]:[0x475126,0x748044,0x203520,0x59663a];
          const g=new T.SphereGeometry(1,6,4).scale(l*.61,l*.083,l);
          add(g,mat.leaf,col[Math.floor(rand()*col.length)],p[0]+l*sin(b),p[1]+l*.4,p[2]+l*cos(b),[rand()*1.5-.88,b,rand()*2-1]);
        }
        last=p;
      }
    }
  }
  function plant(x,z,s){
    vase(x,.01,z,.29*s,0xab8764);foliage(x,.55*s,z,1.17*s);block(x,z,.53*s,.53*s);
  }
  function books(x,y,z,n=3){
    for(let i=0;i<n;i++){
      const angle=rand()*.42-.21,w=.31+rand()*.065;
      box(mat.page,cream,x,y+.026,z,w,.042,.236,angle);
      for(const dy of [.003,.049])wood(bindings[(i*3+1)%8],x,y+dy,z,w+.016,.006,.255,angle);
      y+=.052;
    }
  }
  function tableLamp(x,y,z,ch){
    lathe(mat.clay,0xa24e2a,x,y,z,[[.12,0],[.1,.07],[.185,.21],[.093,.31],[.076,.38],[.105,.41],[.001,.41]]);
    metal(x,y+.45,z,.026,.105);
    drum(mat.shade,cream,x,y+.656,z,.255,.362,64,false,ch);
    for(const dy of [.475,.837])drum(mat.brass,gold,x,y+dy,z,.256,.007,48,false);
    source(x,y+.634,z,.13,1.41,ch);
  }
  function cabinet(x,z,w,r=0){
    const at=(u,y,t)=>[x+cos(r)*u+sin(r)*t,y,z+cos(r)*t-sin(r)*u];
    wood(walnut,x,.444,z,w,.616,.494,r,.08,.012);
    wood(teak,x,.776,z,w+.026,.048,.54,r,.052,.009);
    for(let j=0;j<4;j++){
      const u=(j-1.5)*w/4;
      wood(teak,...at(u,.44,.26),w/4-.012,.56,.032,r,.09,.005);
      metal(...at(u,.63,.294),.015,.024);
    }
    for(const u of [-1,1])for(const t of [-1,1])wood(ebony,...at(u*(w/2-.1),.08,t*.17),.055,.16,.055,r);
    block(x,z,r===-PI/2?.56:w,r===-PI/2?w:.56);
  }
  function chair(x,z,r,lounge=false){
    const at=(u,y,t)=>[x+cos(r)*u+sin(r)*t,y,z+cos(r)*t-sin(r)*u],s=lounge?1.48:1;
    for(const u of [-1,1])for(const t of [-1,1]){
      rod(mat.wood,walnut,at(u*.252*s,0,t*.244*s),at(u*.197*s,.465,t*.186*s),.018,.031);
    }
    const c=lounge?0x9b4725:0xb7925b;
    wood(teak,...at(0,.413,0),.52*s,.084,.493*s,r,.1,.026);
    soft(c,...at(0,.49,0),.497*s,.115,.477*s,r,.046);
    for(const side of [-1,1]){
      rod(mat.wood,teak,at(side*.219*s,.38,-.19*s),at(side*.224*s,.92,-.285*s),.024);
      if(lounge){
        wood(teak,...at(side*.278*s,.668,.008),.09,.05,.69,r,.12,.018);
        rod(mat.wood,teak,at(side*.278*s,.44,.19),at(side*.278*s,.65,.19),.024);
      }
    }
    soft(c,...at(0,.814,-.263*s),.52*s,lounge?.62:.265,.13,[0,r,0],.054);
    block(x,z,.63*s,.63*s);
  }
  shell();
  // Living room. The long wall receives the slat pattern and the olive's shadow.
  const cx=-.97;
  picture(cx,1.998,-3.277,2.17,1.47);
  plane(mat.rug,cream,-.84,.014,-1.09,4.22,2.94,floorRot,.039,false);
  wood(ebony,cx,.198,-2.643,3.04,.14,1,0,.11,.035);
  for(const side of [-1,1]){
    for(const t of [-1,1])wood(walnut,cx+side*1.32,.087,-2.64+t*.35,.074,.174,.074);
    soft(0xf6e7ce,cx+side*1.45,.503,-2.639,.246,.586,1.02);
    soft(cream,cx+side*.656,.383,-2.61,1.303,.265,.95,0,.102);
    soft(0xe6d6b9,cx+side*.659,.74,-2.964,1.33,.633,.284,[-.115,0,0],.112);
    soft(side<0?0xa34623:0x873921,cx+side*.925,.722,-2.64,.565,.53,.204,[-.21,-.23*side,.14*side],.074);
  }
  block(cx,-2.64,3.16,1.05);
  // Curved rubber plant leaves, with a folded midrib and a tapered tip.
  function broadleaf(x,z){
    vase(x,.008,z,.304,0x98704e);block(x,z,.59,.59);
    for(let i=0;i<21;i++){
      const a=i*2.399,r=.145+.325*rand(),h=.94+.953*rand();
      const center=[x+cos(a)*r,h,z+sin(a)*r];
      rod(mat.leaf,0x44502c,[x,.521,z],center,.008,.005);
      const g=new T.PlaneGeometry(1,1,8,13),v=g.attributes.position;
      const length=.29+.286*rand();
      for(let j=0;j<v.count;j++){
        const t=v.getY(j)+.5,u=v.getX(j)*2;
        const w=length*.33*sin(PI*t)**.69;
        v.setXYZ(j,t*length,length*(.9*t-1.08*t*t)+w*(.29*Math.abs(u)+.039*cos(t*45)),u*w);
      }
      g.computeVertexNormals();
      const underside=g.clone(),idx=underside.index.array;
      for(let j=0;j<idx.length;j+=3)[idx[j],idx[j+1]]=[idx[j+1],idx[j]];
      underside.computeVertexNormals();
      add(g,mat.leaf,i%2?0x34522b:0x526329,...center,-a);
      add(underside,mat.leaf,0x647338,...center,-a,false);
    }
  }
  broadleaf(-2.906,-2.53);
  // A folded throw follows the seat, rolls over its lip and hangs freely.
  const throwG=new T.PlaneGeometry(1,1,46,55),cloth=throwG.attributes.position;
  for(let i=0;i<cloth.count;i++){
    const a=cloth.getX(i),t=.5-cloth.getY(i);
    const folds=.019*sin(a*34+3*t)+.009*cos(a*52-2*t)+.01*sin(a*19);
    const u=Math.min(1,Math.max(0,(t-.46)/.17))*PI*.5;
    cloth.setXYZ(i,-1.784+a*.685+.046*sin(t*6),.594-.132*(1-cos(u))-Math.max(0,t-.63)*1.03+folds*cos(u)+.021*sin(a*21)*t,
      -2.667+Math.min(.46,t)*1.03+.132*sin(u)+folds*sin(u)+t*.066);
  }
  throwG.computeVertexNormals();
  add(throwG,mat.linen,0xccac81,0,0,0);
  for(let j=0;j<47;j++){
    const p=V().fromBufferAttribute(cloth,55*47+j);
    rod(mat.linen,0xcca779,p.toArray(),[p.x+rand()*.019,p.y-.056-rand()*.024,p.z+.008],.004);
  }
  drum(mat.wood,walnut,.951,.263,-2.664,.287,.526);
  drum(mat.wood,teak,.951,.546,-2.664,.32,.04);
  for(let j=0;j<52;j++){
    const a=2*PI*j/52;
    wood(teak,.951+.286*cos(a),.273,-2.664+.286*sin(a),.022,.51,.018,-a);
  }
  block(.95,-2.664,.62,.62);
  metal(.95,.59,-2.664,.157,.043);metal(.95,.92,-2.664,.016,.649);
  lathe(mat.brass,gold,.95,1.185,-2.664,[[.31,0],[.306,.063],[.273,.147],[.224,.196],[.13,.249],[.001,.264]],false);
  drum(mat.bulb,cream,.95,1.186,-2.664,.292,.006,36,false,1);
  source(.95,1.15,-2.664,.102,1.65,1);
  const top=new T.CylinderGeometry(1,1,.084,64,2).scale(.897,1,.523);
  add(top,mat.wood,teak,-.79,.433,-1.035);
  for(const dx of [-.486,.486])wood(walnut,-.79+dx,.21,-1.035,.126,.42,.61,dx*.58,.067,.02);
  block(-.79,-1.035,1.68,.937);
  books(-1.22,.476,-1.012,2);vase(-.45,.476,-1.165,.102,0xbd9977);
  foliage(-.45,.67,-1.165,.368,true);
  lathe(mat.brass,gold,-.814,.478,-.86,[[.058,0],[.122,.077],[.113,.079],[.055,.01],[.001,.01]]);
  chair(-2.449,.615,2.21,true);
  cabinet(3.18,-.6,2.69,-PI/2);
  tableLamp(3.14,.8,-1.394,1);
  vase(3.15,.8,.21,.158);foliage(3.15,1.1,.21,.568);
  books(3.16,.8,-.47);
  picture(3.46,1.929,-.553,1.017,1.347,-PI/2);
  // Carved stone fireplace, embers and a fluted wood wall.
  for(let i=0;i<42;i++)wood(i%3?walnut:teak,-3.36+i*.109,1.62,3.261,.096,3.24,.083);
  block(-1.11,3.242,4.62,.156);
  box(mat.stone,0x776759,-.88,2.104,3,2.45,2.267,.49);
  for(const dx of [-1,1])box(mat.stone,0x776759,-.88+dx*.951,.489,3,.548,.978,.49);
  box(mat.stone,0x61554a,-.88,.123,2.866,2.64,.246,.838);
  block(-.88,2.856,2.61,.85);
  for(let j=0;j<3;j++){
    const x=-.081+j*.097,h=.146+j*.055;
    metal(x,1.16,2.686,.052,.021);metal(x,1.16+h/2,2.686,.009,h);
    metal(x,1.16+h,2.686,.026,.046);drum(mat.clay,cream,x,1.287+h,2.686,.017,.22);
  }
  wood(ebony,-.88,1.09,2.743,2.62,.108,.342);
  box(mat.clay,0x120d0b,-.88,.601,3.171,1.44,.761,.072);
  plane(mat.fire,cream,-.88,.6,3.11,1.37,.75,PI,.15,false);
  for(let i=0;i<6;i++)rod(mat.wood,0x2a150d,[-1.414,.287+rand()*.1,2.89+rand()*.15],[-.354,.291+rand()*.126,2.925+rand()*.1],.04);
  vase(-1.695,1.15,2.71,.123);vase(-1.416,1.15,2.71,.09,0x401e16);
  source(-.88,.543,2.759,.225,1.64,4);
  // Dining room.
  const tx=-.42,tz=-6.78;
  wood(teak,tx,.776,tz,2.533,.089,1.128,0,.04,.021);
  for(const dx of [-1,1])for(const dz of [-1,1]){
    rod(mat.wood,walnut,[tx+dx*1.12,0,tz+dz*.461],[tx+dx*.94,.762,tz+dz*.37],.035,.075);
    const x=tx+dx*.636,z=tz+dz*.845;
    chair(x,z,dz>0?PI:0);
    const place=tz+dz*.368;
    for(const r of [.162,.113])lathe(mat.clay,cream,x,.824+(r<.15?.022:0),place,
      [[.001,0],[.066,0],[r,.028],[r-.006,.029],[.081,.01],[.001,.01]]);
    for(const h of [-1,1])box(mat.brass,gold,x+h*.203,.829,place,.018,.012,.211);
    drum(mat.clay,0xd9c9a3,x+.198,.89,place-dz*.181,.043,.134);
  }
  block(tx,tz,2.56,1.15);
  wood(ebony,tx,2.674,tz,.014,1.132,.014);
  lathe(mat.shade,cream,tx,1.654,tz,[[.19,0],[.318,.036],[.441,.119],[.494,.217],[.48,.305],[.374,.404],[.175,.469]],false,2,56);
  source(tx,1.865,tz,.216,4.1,2);
  vase(tx,.822,tz,.145,0x39473c);foliage(tx,1.094,tz,.435,true);
  cabinet(-.64,-9.85,3.65);
  tableLamp(-1.997,.801,-9.829,2);
  picture(-.495,1.993,-10.154,1.651,1.488);
  for(let i=0;i<3;i++)vase(.208+i*.281,.806,-9.832,.119+i*.026,[0x683c2a,cream,0x303732][i]);
  plant(2.783,-9.552,1.42);
  for(let i=0;i<3;i++)picture(3.46,1.715,-8.063+i*1.261,.914,1.33,-PI/2);
  // Study. Recessed shelves, grouped books and task lighting.
  for(let bay=0;bay<5;bay++){
    const x=2.537-bay*1.112;
    wood(ebony,x,1.561,10.122,1.121,3.117,.083);
    for(const side of [-1,1])wood(walnut,x+side*.544,1.568,9.957,.041,3.106,.366);
    for(let row=0;row<7;row++){
      const y=.163+row*.421;
      wood(teak,x,y,9.931,1.114,.052,.423);
      if((row+bay*3)%8===1){
        vase(x,y+.027,9.906,.16,0xbb9572);continue;
      }
      let u=-.495;
      while(u<.411){
        const w=.035+rand()*.064,h=.196+rand()*.162,z=9.918+rand()*.039;
        const c=bindings[Math.floor(rand()*8)];
        box(mat.clay,c,x+u+w/2,y+.027+h/2,z,w-.005,h,.236,0,.22);
        if(rand()<.64)box(mat.brass,gold,x+u+w/2,y+h-.017,z-.12,w*.8,.009,.006);
        u+=w;
      }
    }
    wood(walnut,x,3.068,9.92,1.12,.127,.466);
  }
  block(.31,9.965,5.621,.51);
  plane(mat.rug,cream,-.44,.012,7.56,3.8,2.63,floorRot,.048,false);
  wood(walnut,-.41,.794,7.267,2.535,.089,1.07,0,.041,.015);
  for(const dx of [-1,1]){
    wood(teak,-.41+dx*.962,.382,7.267,.414,.76,.892);
    for(let i=0;i<3;i++){
      wood(walnut,-.41+dx*.962,.183+i*.211,6.806,.389,.187,.045);
      metal(-.41+dx*.962,.183+i*.211,6.766,.021,.02);
    }
  }
  block(-.41,7.267,2.55,1.081);
  chair(-.41,8.34,PI,true);
  books(.373,.84,7.207,4);
  box(mat.page,cream,-.49,.846,7.383,.46,.012,.32,.18);
  rod(mat.brass,gold,[-.43,.86,7.364],[-.283,.86,7.483],.006);
  metal(-1.237,.862,7.224,.139,.044);metal(-1.237,1.076,7.224,.017,.409);
  box(mat.green,0x1c673c,-1.237,1.299,7.224,.418,.146,.21,0,.056,.065,false,3);
  box(mat.bulb,cream,-1.237,1.231,7.224,.366,.016,.162,0,.07,0,false,3);
  source(-1.237,1.218,7.224,.086,1.34,3);
  cabinet(3.175,7.24,2.97,-PI/2);tableLamp(3.195,.8,7.855,3);
  books(3.155,.8,6.623,5);picture(3.458,1.849,6.725,1.28,1.16,-PI/2);
  plant(-2.746,4.21,1.26);
  const geometry=new T.BufferGeometry();
  for(const [key,a,size] of [['position',points,3],['normal',normals,3],['uv',uvs,2],['pigment',colors,4]])
    geometry.setAttribute(key,new T.Float32BufferAttribute(a,size));
  geometry.setIndex(indices);
  return {geometry,casters:new Uint32Array(casters),blocks,lamps};
}

// Detect stale lighting even if a surface moved without changing the vertex count.
export function signature({geometry,casters,lamps}){
  let hash=2166136261;
  for(const list of [geometry.attributes.position.array,geometry.attributes.normal.array,casters,lamps.flat(),sun]){
    for(let i=0;i<list.length;i++)hash=Math.imul(hash^Math.round(list[i]*10000),16777619);
  }
  return hash>>>0;
}
