import * as T from 'three';

const tau=2*Math.PI;
const v=(x,y,z)=>new T.Vector3(x,y,z);

// Variable-width cords run from a buttress or hanging tip back to the tree.
function cord(path,steps,sides,radius,wrap=1){
  const curve=new T.CatmullRomCurve3(path.map(p=>v(...p)));
  const tube=new T.TubeGeometry(curve,steps,1,sides);
  const {position,uv}=tube.attributes;
  const point=new T.Vector3();
  for(let i=0;i<position.count;i++){
    const t=uv.getX(i),a=tau*uv.getY(i),center=curve.getPointAt(t);
    point.fromBufferAttribute(position,i).sub(center);
    point.multiplyScalar(radius(t,a)).add(center);
    position.setXYZ(i,point.x,point.y,point.z);
    uv.setXY(i,a/tau,t*wrap);
  }
  tube.computeVertexNormals();
  return tube;
}

function snapped(){
  const g=new T.CylinderGeometry(.16,.43,1,18,6,false);
  const p=g.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i)+.5,z=p.getZ(i);
    const a=Math.atan2(z,x);
    const split=Math.sin(a*13)*.13+Math.cos(a*7)*.085+.23*z;
    const r=1+.09*Math.sin(a*5+3*y)+.14*Math.sin(a*7);
    p.setXYZ(i,r*x+.08*Math.sin(y*5),y+split*y**6,r*z+.34*y);
  }
  g.computeVertexNormals();
  return g;
}

// Each broad blade has a midrib, folds on either side, a turned tip
// and small uneven tears. The fern variant arches over the trunk roots.
function blade(fern){
  const g=new T.PlaneGeometry(1,1,6,14);
  const {position:p,uv}=g.attributes;
  const flex=new Float32Array(p.count);
  for(let i=0;i<p.count;i++){
    const u=uv.getX(i),t=uv.getY(i),s=(u-.5)*2;
    const curl=(.025*Math.sin(42*t+s)+.066)*Math.abs(s);
    const fold=.032*Math.sin(15*t+2*s)*s;
    const tip=fern?1.36:1.05;
    const tear=!fern&&Math.sin(46*t+5*s)>.75 ? .83 : 1;
    p.setXYZ(i,s*.5*tear+.081*Math.sin(4*t),
      t*(1.8-tip*t)+curl+fold-.14*Math.abs(s)*t*t,t*(.35+.55*t)-.07*s*s);
    flex[i]=t*t*(1+s*.1);
    uv.setXY(i,(fern?0:.5)+.004+.492*u,.504+.492*t);
  }
  g.setAttribute('flex',new T.BufferAttribute(flex,1));
  g.computeVertexNormals();
  return g;
}

export function details({shapes,byTile,add,ground,level,range,materials,moss}){
  function register(g,m,distance=30){
    g.userData.range=distance;
    byTile.push(m);
    return shapes.push(g)-1;
  }
  const root=register(cord([[.1,-.13,1],[.07,.032,.83],[-.06,.07,.56],
    [.025,.16,.34],[.062,.44,.19],[.01,1,0]],20,10,(t,a)=>
    (.035+.106*Math.sin(Math.PI*t)**1.5+.026*t)*(1+.15*Math.cos(5*a+7*t)+.06*Math.sin(13*a-t)),4),materials[1]);
  const rope=register(cord([[0,0,0],[.18,.31,.12],[-.1,.55,.14],[.1,.67,0],
    [.15,.87,.13],[0,1,0]],20,6,t=>.043+.012*Math.cos(6*t),7),materials[0]);
  const loop=register(cord([[0,1,0],[.025,.38,.015],[.08,.09,.06],
    [.18,0,.08],[.36,.15,.04],[.9,1,0]],22,6,t=>.011+.004*Math.sin(18*t),6),materials[1]);
  const broken=register(snapped(),materials[1]);
  const tuft=new T.IcosahedronGeometry(1,1),p=tuft.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const r=1+.19*Math.sin(16*x-9*y)*Math.sin(22*z+5*y);
    p.setXYZ(i,x*r,y*r,z*r);
  }
  tuft.computeVertexNormals();
  const pad=register(tuft,moss,19);
  const fern=register(blade(true),materials[4],19);
  const leaf=register(blade(false),materials[4],19);
  const vine=register(cord([[0,0,0],[.073,.27,.04],[-.04,.49,.03],
    [.013,.86,.078],[0,1,0]],22,5,(t,a)=>.015+.003*Math.sin(23*t+a),8),materials[1]);
  const log=register(cord([[0,.2,0],[.1,.29,.28],[-.05,.19,.69],
    [-.12,.05,1]],18,10,(t,a)=>(.27-.15*t)*(1+.12*Math.sin(a*4+t*8)),3),materials[1]);
  function fan(x,y,z,r,tile,n){
    for(let i=0;i<n;i++){
      const l=r*range(.7,1.18);
      add(tile,x,y,z,l*range(.31,.58),l,l,i*2.4,range(.43,.98),range(-.45,.5));
    }
  }
  function kapok(x,z,a,r){
    const y=ground(x,z);
    add(0,x,y-.09,z,r*1.13,17*r,r*1.13,a,.96,-.04);
    for(let i=0;i<7;i++){
      const angle=a+tau*(i+.21*Math.sin(5*i))/7;
      const w=Math.sin(angle),d=Math.cos(angle),length=r*range(2.3,3.28);
      const sx=x+w*r*.55,sz=z+d*r*.55;
      const h=r*range(3.1,5.3);
      add(root,sx,y,sz,r*1.81,h,length,angle,range(.83,1.4));
      add(rope,x+w*r*1.24,y,z+d*r*1.24,r*range(.38,1.46),r*range(5,10),r,angle,.86);
      if(i%2===0){
        const reach=length*.43;
        fan(sx+w*reach,y+.25,sz+d*reach,range(.51,1.18),fern,6);
      }
      for(let j=0;j<9;j++){
        const row=11*Math.floor(range(3,15)),l=r*range(.047,.105);
        const ring=shapes[root].attributes.position;
        let top=row;
        for(let k=row+1;k<row+10;k++)if(ring.getY(k)>ring.getY(top))top=k;
        const along=ring.getZ(top)*length,side=ring.getX(top)*r*1.81;
        add(pad,sx+w*along+d*side,y+ring.getY(top)*h,sz+d*along-w*side,
          l,l*.85,l*1.6,angle,range(.89,2.32));
      }
    }
    for(let i=0;i<5;i++){
      const angle=a+range(-1.3,1.3),h=range(3,5.8)*r;
      const sx=x+Math.sin(angle)*1.17*r,sz=z+Math.cos(angle)*1.17*r;
      add(loop,sx,y+range(1.1,3.4),sz,r*range(1.4,3.6),h,r,angle+1.31,.81);
    }
    // Loose lianas trail down the outer faces. Leaves follow the actual
    // curved stem, using its centre line at each attachment ring.
    for(let i=0;i<11;i++){
      const angle=a+range(-1.46,1.46),ca=Math.cos(angle),sa=Math.sin(angle);
      const h=range(4.8,8.4),w=range(.63,1.84);
      const sx=x+sa*r*1.39,sz=z+ca*r*1.39;
      add(vine,sx,y,sz,w,h,w,angle,.83);
      if(i%3!==1)continue;
      const path=shapes[vine].parameters.path;
      for(let j=0;j<19;j++){
        const along=range(.15,.73),stem=path.getPointAt(along);
        const size=range(.16,.41);
        add(leaf,sx+w*(ca*stem.x+sa*stem.z),y+h*stem.y,sz+w*(ca*stem.z-sa*stem.x),
          size*.64,size,size,angle+(j%2?1:-1)*range(.5,1.18),.76,range(.85,1.79));
      }
    }
  }
  // Prominent silhouettes marking bends, always inside a solid island.
  for(const [i,a,r] of level.kapoks||[]){
    const [x,z,size]=level.thickets[i];
    kapok(x+Math.sin(a)*(size-.85),z+Math.cos(a)*(size-.85),a,r);
  }
  for(const [i,a] of level.snags||[]){
    const [x,z,size]=level.thickets[i];
    const sx=x+Math.sin(a)*(size-.42),sz=z+Math.cos(a)*(size-.42);
    add(broken,sx,ground(sx,sz)-.18,sz,1.27,range(3.4,5.3),1.9,a,1.44,.24);
    add(log,sx,ground(sx,sz),sz,.93,.76,2.8,a+1.28,.92);
    for(let j=0;j<6;j++){
      const side=a+range(-1.3,1.3);
      add(pad,sx+.36*Math.sin(side),ground(sx,sz)+range(.37,1.45),sz+.36*Math.cos(side),
        .16,.045,.19,side,1.4);
    }
  }
  for(const [x,z,r] of level.thickets){
    for(let j=0;j<15;j++){
      const a=range(0,tau),l=r+range(.08,1.4);
      const sx=x+Math.sin(a)*l,sz=z+Math.cos(a)*l;
      fan(sx,ground(sx,sz)-.06,sz,range(.62,1.48),j%3?fern:leaf,6);
    }
  }
  for(const [x,z,r] of level.broadleaves||[]){
    fan(x,ground(x,z)-.11,z,r,leaf,8);
  }
  for(const [x,z,h,w] of level.rootFerns||[]){
    fan(x,ground(x,z)+h,z,w,fern,7);
  }
  return {fern,leaf};
}

// Overlapping shelves grow out of fissures in the lower trunk. Model the
// scalloped lip and dark underside with rings of different radii.
function bracket(){
  const g=new T.PlaneGeometry(1,1,14,7);
  const {position:p,uv}=g.attributes,colors=[];
  const rings=[[.03,0,0x4d2615],[.42,.094,0x7c3414],[.7,.11,0xb3531e],[.86,.09,0x8f3811],
    [.968,.058,0xdc8230],[1,.03,0xf8cd83],[.95,-.055,0xbe864f],[.02,-.19,0x572910]];
  for(let i=0;i<p.count;i++){
    const a=(uv.getX(i)-.5)*3.45,[r,h,tint]=rings[Math.floor(i/15)];
    const d=r*(1+.049*Math.sin(7*a)+.04*Math.cos(13*a));
    p.setXYZ(i,Math.sin(a)*d,h+.058*r*Math.cos(7*a),Math.cos(a)*d*.84);
    colors.push(...new T.Color(tint).multiplyScalar(.83+.22*Math.cos(5*a)).toArray());
  }
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.computeVertexNormals();
  return g;
}

export function understory({batches,shapes,byTile,ground,gap,add,range,fern,leaf,forestMaterial}){
  const white=new T.DataTexture(new Uint8Array([255,255,255,255]),1,1);
  white.needsUpdate=true;
  const cap=shapes.length,capGeo=bracket();
  capGeo.userData.range=21;
  shapes.push(capGeo);
  byTile.push(forestMaterial(new T.MeshPhongMaterial({map:white,vertexColors:true,
    side:T.DoubleSide,shininess:34,specular:0x361e0d}),'shelf'));
  const runner=shapes.length;
  const trail=cord([[0,.03,0],[.09,.18,.18],[-.06,.04,.48],[.05,.021,.71],
    [.055,-.105,1]],13,6,(t,a)=>(.086-.066*t)*(1+.17*Math.sin(3*a+t*11)),2);
  trail.userData.range=19;shapes.push(trail);byTile.push(byTile[1]);
  const surface=shapes[0].attributes.position,point=new T.Vector3(),tip=new T.Vector3();
  // Grow around existing trees facing a clearing. Read the trunk rings so
  // the shelves follow the fluting and lean, even on a sloped river bank.
  for(const {k,items} of [...batches.values()]){
    if(k!==0)continue;
    for(const [m] of items){
      const e=m.elements,x=e[12],z=e[14];
      const r=Math.hypot(e[0],e[1],e[2]);
      if(r<.45||gap(x,z)<-2.6||range(0,1)>.64)continue;
      const a=Math.atan2(gap(x+.24,z)-gap(x-.24,z),gap(x,z+.24)-gap(x,z-.24));
      const col=(Math.round((a-Math.atan2(e[8],e[10]))*20/tau)+20)%20;
      function anchor(row,f){
        point.fromBufferAttribute(surface,row*21+col)
          .lerp(tip.fromBufferAttribute(surface,(row+1)*21+col),f);
        point.x*=.96;point.z*=.96;point.applyMatrix4(m);
      }
      if(range(0,1)<.48){
        const row=Math.floor(range(1,4)),offset=range(.03,.4);
        for(let j=0;j<6;j++){
          anchor(row,offset+j*.106);
          const size=range(.11,.29)*(1-.084*j),turn=a+.64*Math.sin(2.5*j);
          add(cap,point.x,point.y,point.z,size,size,size*1.23,turn,range(.68,1.21),range(-.16,.16));
        }
      }
      anchor(4,range(.1,.86));
      const length=range(1.3,3.7);
      for(let i=0;i<4;i++){
        const w=range(.31,.77);
        add(5,point.x+Math.cos(a)*.19*i,point.y,point.z-Math.sin(a)*.19*i,
          w,Math.min(point.y-ground(point.x,point.z),length*range(.47,1)),w,a+1.57+i*.35,.84);
      }
      anchor(1,.18);
      const y=ground(point.x,point.z);
      for(let j=0;j<3;j++){
        const turn=a+range(-1,1),l=range(1,2.35);
        const end=ground(point.x+l*Math.sin(turn),point.z+l*Math.cos(turn));
        add(runner,point.x,y+.02,point.z,l*.84,l*.68,l,turn,.95,Math.atan2(y-end,l));
      }
      for(let j=0;j<9;j++){
        const turn=a+range(-1.46,1.46),size=range(.38,1.14);
        const px=point.x+.42*Math.sin(turn),pz=point.z+.42*Math.cos(turn);
        add(j%4?fern:leaf,px,ground(px,pz)-.036,pz,.51*size,size,size,turn,range(.88,1.56),range(-.42,.16));
      }
      for(let j=0;j<19;j++){
        const u=range(0,tau),d=range(.3,1.43),l=range(.11,.39);
        const px=point.x+d*Math.cos(u),pz=point.z+d*Math.sin(u);
        add(15,px,ground(px,pz)+.016,pz,l*.41,l,l,u+.5,range(.48,1.93));
      }
    }
  }
}
