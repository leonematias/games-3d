import * as T from 'three';

const sides=[-1,1],{PI}=Math;
const painted=(map,color=0xffffff)=>new T.MeshStandardMaterial({color,map,roughness:.51,metalness:.21});
function face(parent,material,x,y,z,w,h,yaw=0){
  const panel=new T.Mesh(new T.PlaneGeometry(w,h),material);
  panel.position.set(x,y,z);panel.rotation.y=yaw;parent.add(panel);return panel;
}

// Octagonal pressure frames. Each leaf retracts into its own wall pocket.
export function shipGate(kit,z,w){
  const {box,assembly,scene,solid,glow,maps,dark,black,steel,pale,amber,ice,gold}=kit;
  const leaves=[],skin=painted(maps.bayDoor),indicator=kit.bright(0xffb347);
  // Raised jambs and bevels cannot be used as landing pads.
  for(const s of sides){
    solid(s*w,2,z,.32,4,1,null,'trim');
    for(let i=0;i<4;i++)for(const t of sides){
      solid(s*(w-.14-i*.2),2+t*(1.24+i*.2),z,.33,.36,.96,null,'trim');
    }
    for(const [offset,depth,thick,m] of [[.25,.86,.33,dark],[.1,.96,.17,steel],[-.03,.87,.1,black],[-.115,.74,.09,pale]]){
      const x=w+offset;
      box(s*x,2,z,thick,2.59,depth,m);
      for(const t of sides){
        box(s*(x-.39),2+t*1.64,z,thick,1.16,depth,m,s*t*PI/4);
        box(s*(x-.77)/2,2+t*1.998,z,x-.72,thick*.58,depth,m);
      }
    }
    for(const t of sides){
      box(s*(w-.35),2+t*1.61,z,.21,.82,1,dark,s*t*PI/4);
      box(s*(w-.35),2+t*1.61,z,.073,.65,1.024,amber,s*t*PI/4);
      box(s*(w+.12),2+t*.89,z,.31,.35,1.05,steel);
      box(s*(w+.12),2+t*.89,z,.17,.21,1.066,black);
    }
    box(s*(w+.1),2,z,.22,1.28,1,dark);
    box(s*(w+.1),2,z,.075,.94,1.04,amber);
    glow(s*(w+.1),2,z+.55,.66,2.1,true);
    box(s*(w+.38),2,z,.18,3.4,.79,pale);
    for(let i=0;i<9;i++)box(s*(w+.38),.53+i*.36,z,.088,.08,.82,black);

    const leaf=new T.Group();scene.add(leaf);leaf.position.z=z;
    const batch=assembly(leaf),part=batch.box;
    part(s*w/2,2,0,w,4,.25,skin);
    for(const a of sides){
      part(s*(w-.5),2+a*1.63,0,.52,.44,.37,dark,s*a*.73);
      part(s*(w-.5),2+a*1.63,0,.21,.11,.38,gold,s*a*.73);
    }
    part(s*.064,2,0,.126,4,.33,dark);
    part(s*.15,2,0,.049,2.2,.34,indicator);
    for(let i=0;i<8;i++){
      part(s*(w-.2),.27+i*.49,0,.34,.31,.31,steel);
      part(s*(w-.2),.27+i*.49,0,.18,.14,.35,black);
    }
    for(const y of [.39,3.54]){
      part(s*w/2,y,0,w,.15,.34,dark);part(s*w/2,y,0,w*.49,.039,.36,ice);
    }
    batch.finish();
    const bounds=solid(s*w/2,2,z,w,4,.32,null,'door');
    bounds.carrier=leaf;
    leaves.push({leaf,s,bounds});
  }
  for(let i=-6;i<=6;i++)box(i*.21,.061,z,.105,.018,.58,i%2?gold:black,0,0,-.42);
  let travel=0,linger=0;
  return (dt,enabled,eye,enemy)=>{
    // Detect approaches on both sides. Keep the threshold clear until the
    // entire suit or creature has passed and avoid oscillating at the edge.
    const near=(p,depth)=>p&&Math.abs(p.z-z)<depth&&Math.abs(p.x)<w+1.5&&p.y<5.6;
    if(enabled&&(near(eye,6.6)||near(enemy,5.5)))linger=.6;
    else linger=Math.max(0,linger-dt);
    const open=enabled&&linger>0||travel>0&&(near(eye,1.9)||near(enemy,2.25));
    indicator.color.setHex(!enabled?0xff4226:open?0x61ffe2:0xffb347);
    travel=T.MathUtils.clamp(travel+(open?2.35:-1.6)*dt,0,1);
    const distance=(w+.04)*T.MathUtils.smoothstep(travel,0,1);
    for(const {leaf,s,bounds} of leaves){
      leaf.position.x=s*distance;
      // The part inside the pocket is already covered by the bulkhead.
      bounds.min.x=s<0?-w:Math.min(distance,w);
      bounds.max.x=s>0?w:-Math.min(distance,w);
      bounds.disabled=distance>=w;
    }
  };
}

function hull(kit,H,cars){
  const {scene,solid,box,glow,label,maps,steel,black,dark,gold,pale,ice,amber}=kit;
  const wall=painted(maps.side,0xc9dcea),number=painted(maps.number);
  const ceiling=painted(maps.side,0x74849a);
  solid(0,-.5,-30,32,1,60,null);
  solid(0,H+.5,-30,32,1,60,null);
  // One-sided plating keeps the mirrored view unobstructed from below.
  for(const [x,w,grate] of [[-11,10,false],[-5,2,true],[0,8,false],[5,2,true],[11,10,false]]){
    const map=(grate?maps.walkway:maps.deck).clone();
    map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(w/(grate?2:4),12);
    if(x>0&&grate)map.repeat.x*=-1;
    const deck=face(scene,painted(map),x,0,-30,w,60);deck.rotation.x=-PI/2;
  }
  for(let i=0;i<12;i++){
    const z=-2.5-5*i;
    for(let x=-14;x<=14;x+=4)box(x,H+.09,z,4,.18,5,ceiling);
    for(const s of sides){
      const glass=s>0&&i>=3&&i<9;
      for(const [y,h] of [[2,4],[8,8],[16,8],[24,8]]){
        const port=glass&&(y===8||y===16);
        solid(s*16.5,y,z,1,h,5,null,port?'glass':'steel');
        if(!port)box(s*16.12,y,z,.24,h,5,wall);
      }
      for(const y of [.37,3.81,11.93,19.91,26.68]){
        if(glass&&y===11.93)continue;
        solid(s*15.79,y,z,.42,.43,5,null,'trim');
        box(s*15.88,y,z,.24,.42,5,dark);
        box(s*15.74,y,z,.09,.29,3.62,black);
        box(s*15.65,y,z,.12,.18,3.19,ice);
        for(const t of sides){
          box(s*15.62,y,z+t*1.67,.24,.46,.31,steel);
          box(s*15.55,y,z+t*1.67,.18,.26,.16,dark);
        }
        if(y===.37||y===19.91||i%2===0)glow(s*15.26,y,z,5.6,2.45);
      }
      for(const y of [1.34,1.55,20.6,21,25.65]){
        box(s*15.89,y,z,.2,.15,5,y===1.34?gold:dark);
      }
      box(s*3.55,.006,z,.09,.01,4.35,gold);
      for(let j=-1;j<=1;j++)box(s*3.24,.007,z+j*1.61,.26,.012,.085,pale);
      box(s*14.63,.009,z,1.9,.015,4.95,black);
      box(s*13.92,.035,z,.13,.066,3.3,ice);
      box(s*10.4,H-.08,z,1.07,.17,5,black);
      box(s*10.4,H-.19,z,.28,.07,3.9,ice);
      for(let j=0;j<3;j++)box(s*(3.71+j*.23),H-.11,z,.16,.21,5,j===1?gold:steel);
      if(i%2)continue;
      const station=-i*5;
      solid(s*15.71,H/2,station,.58,H,.88,null,'trim');
      solid(s*15.62,1.08,station,.76,2.16,1.55,null,'trim');
      for(let j=0;j<6;j++){
        solid(s*(15.75-j*.5),H-.25-j*.5,station,1.12,.52,.82,null,'trim');
      }
      box(s*15.86,H/2,station,.4,H,.73,dark);
      box(s*15.6,H/2,station,.19,H,.33,steel);
      for(const t of sides)box(s*15.72,H/2,station+t*.43,.26,H,.088,pale);
      for(let j=0;j<7;j++){
        box(s*15.61,j*4+1,station,.33,1.18,.71,dark);
        if(j<2||j>4)box(s*15.37,j*4+1,station,.11,.68,.17,amber);
      }
      for(const t of sides){
        box(s*15.76,1.01,station+t*.61,.53,2.09,.32,dark,s*-.34);
        box(s*15.64,1.08,station+t*.61,.34,1.73,.37,steel,s*-.34);
        box(s*15.36,.65,station+t*.61,.18,.53,.24,gold,s*-.34);
      }
      box(s*14.39,H-1.46,station,.5,4.2,.8,steel,s*.785);
      box(s*14.15,H-1.69,station,.16,3.8,.82,dark,s*.785);
      box(s*14.02,H-1.8,station,.06,2.12,.84,ice,s*.785);
      // Skirt the overhead boot pad and leave the glazing frame in place.
      const beam=i===6?-27:station;
      // Leave a slot for the trolley motors and suspension cables in each
      // transverse beam. The visible truss and the collision box end together.
      const slots=cars.filter(({sweep})=>beam+.36>=sweep.min.z&&beam-.36<=sweep.max.z)
        .map(({sweep})=>[s*sweep.min.x,s*sweep.max.x].sort((a,b)=>a-b))
        .filter(([,end])=>end>0).sort(([a],[b])=>a-b);
      let start=0;
      for(const [stop,next] of [...slots,[15.5,15.5]]){
        const span=stop-.1-start,center=s*(start+span/2);
        if(span>.1){
          solid(center,H-.55,beam,span,1.1,.65,null,'trim');
          box(center,H-.26,beam,span,.48,.65,steel);
          box(center,H-.95,beam,span,.14,.35,dark);
          if(span>3){
            box(center,H-1.05,beam,3,.09,.2,ice);
            glow(center,H-1.18,beam,6,3);
          }
          const count=Math.ceil(span/1.75),pitch=span/count;
          for(let j=0;j<count;j++)box(s*(start+(j+.5)*pitch),H-.66,beam,.16,Math.hypot(pitch,.62),.3,dark,
            (j%2?1:-1)*Math.atan2(pitch,.62));
        }
        start=next+.1;
      }
    }
  }
  // Tall stencilled bay numbers, with separate artwork facing the return route.
  for(const z of [-10,-40]){
    solid(-15.65,12.4,z,.7,9,10,null,'trim');
    face(scene,number,-15.36,12.4,z,9.8,8.7,PI/2);
    for(const y of [8.02,16.78])box(-15.39,y,z,.24,.21,10,steel);
  }
  solid(15.67,16,-51,.66,7.7,9,null,'trim');
  face(scene,number,15.36,16,-51,9,7.7,-PI/2);
  for(const z of [0,-60]){
    const front=z<0,side=front?1:-1;
    for(const s of sides){
      solid(s*9.25,2,z-side*.5,13.5,4,1,wall);
      solid(s*9.1,4.94,z,13.8,2,1,wall,'trim');
      for(let i=0;i<3;i++){
        box(s*(4.6+i*4.1),5.52,z+side*.58,3.68,.19,.19,ice);
        glow(s*(4.6+i*4.1),5.52,z+side*.77,4,1.65);
      }
    }
    solid(0,5,z-side*.5,32,2,1,null);
    solid(0,5,z,5,2,.63,dark,'trim');
    solid(0,(H+6)/2,z-side*.5,32,H-6,1,null,front?'glass':'steel');
    if(!front){
      for(let i=0;i<6;i++)box(0,8+i*4,.15,32,4,.28,wall);
      face(scene,number,0,15,-.05,12,10,PI);
      continue;
    }
    for(const s of sides){
      solid(s*15.5,17,-60,1,22,1,steel,'trim');
      for(const t of sides)for(let i=0;i<6;i++){
        solid(s*(14.9-i*.53),17+t*(8.1+i*.53),-59.61,1.15,.55,.78,null,'trim');
      }
      for(const t of sides){
        box(s*13.6,17+t*9.5,-59.78,.78,4.4,.84,steel,s*t*.785);
        box(s*13.4,17+t*9.3,-59.28,.13,3.9,.11,ice,s*t*.785);
        solid(s*7.75,17+t*10.6,-59.7,15.5,.66,.65,dark,'trim');
      }
      box(s*14.84,17,-59.8,.19,15.35,.68,ice);
      box(s*9.99,17,-60.2,.095,22,.17,steel);
    }
    label('EVACUATION',0,5,-59.47,4.7,.81,0,'#ffcc76');
  }
  // Outboard radiator spars behind the long starboard glazing.
  for(const s of sides){
    const y=s===1?23:-3;
    box(27,y,-30,2.4,2.9,64,dark);
    for(let i=0;i<12;i++){
      const z=-2.5-5*i;
      box(25.65,y,z,.4,1.5,4.67,steel);
      box(25.4,y,z,.16,.28,3,ice);
      box(27,y-s*1.61,z,2.9,.36,.51,gold);
      box(23,y+s*1.2,z,14,.66,.64,steel,s*.21);
      box(28,y-s*1.98,z,1.6,.73,3.3,black);
      box(28,y-s*2.4,z,.8,.13,2,amber);
    }
  }
  // Short lit evacuation passage beyond the pressure gate.
  solid(0,-.5,-63,5,1,6,steel);solid(0,4.5,-63,5,1,6,dark);
  for(const s of sides){
    solid(s*3,2,-63,1,4,6,wall);
    box(s*2.4,2,-65.2,.12,3.6,.14,ice);
    box(s*1.8,.02,-63,.06,.035,6,amber);
  }
  solid(0,2,-66,5,4,1,dark);label('LIFEBOAT   2',0,2,-65.4,4,.85);
}

// Narrow service bridges and the transverse crane at the far end of the hall.
function catwalk(kit,x,y,z,width){
  const {box,solid,glow,steel,dark,gold,pale,amber}=kit;
  solid(x,y,z,width,.52,2.6,steel);
  for(const s of sides){
    const edge=z+s*1.23;
    solid(x,y+.76,edge,width,1.01,.08,null,'rail');
    solid(x,y-.59,edge,width,.68,.16,null,'rail');
    box(x,y,edge,width,.52,.19,gold);
    box(x,y-.84,edge,width,.17,.18,dark);
    for(const h of [.72,1.23])box(x,y+h,edge,width,.067,.062,gold);
    for(let j=-width/2+.5;j<width/2;j++){
      box(x+j,y+.69,edge,.068,1.15,.068,pale);
      box(x+j,y-.54,edge,.096,1.18,.12,steel,Math.round(j*2)%4===1?1.11:-1.11);
    }
    for(let i=-width/2+2;i<width/2;i+=4){
      solid(x+i,y,edge+s*.15,1,.55,.29,dark,'rail');
      box(x+i,y,edge+s*.32,.69,.14,.075,amber);
      glow(x+i,y,edge+s*.39,2,1,true);
    }
  }
}
function pallet(kit,wrap,x,z,rows,count){
  const {box,solid,shade,dark,steel,gold,black,amber}=kit;
  const w=rows*2.25+.4,h=count*1.95+.4;
  solid(x,h/2,z,w,h,4.62,null);
  shade(x,z,w+.6,5.5);
  box(x,.21,z,w,.42,4.62,dark);
  for(const s of sides){
    box(x,.39,z+s*2.31,w,.12,.13,gold);
    for(const t of sides){
      box(x+t*(w/2-.2),.22,z+s*2.32,.35,.11,.076,amber);
      box(x+t*(w/2-.05),.93,z+s*2.21,.09,1.2,.09,gold);
    }
    box(x+s*(w/2-.05),1.5,z,.082,.085,4.51,gold);
  }
  for(let i=0;i<rows;i++)for(let j=0;j<count;j++)for(const s of sides){
    const cx=x+(i-(rows-1)/2)*2.25,cy=1.38+j*1.95,cz=z+s*1.1;
    box(cx,cy,cz,2.19,1.89,2.15,wrap);
    for(const t of sides){
      box(cx+t*.68,cy,cz,.12,1.94,2.18,dark);
      box(cx+t*.68,cy,cz,.046,1.951,2.21,gold);
      box(cx,cy,cz+t*1.11,.074,2.8,.048,black,.83*t);
      box(cx,cy,cz+t*1.14,.045,2.8,.05,gold,.83*t);
      box(cx,cy,cz+t*1.14,.053,2.8,.053,dark,-.83*t);
      box(cx,cy,cz+t*1.16,.21,.18,.078,steel);
      box(cx+t*1.1,cy,cz,.04,.086,2.86,gold,0,t*.73);
      box(cx+t*1.1,cy,cz,.04,.086,2.86,dark,0,-t*.73);
      box(cx,cy+t*.86,cz,2.22,.14,2.24,dark);
    }
  }
}

function rail(kit,x,H,start,end){
  const {box,steel,gold,dark,amber}=kit;
  const z=(start+end)/2,length=start-end;
  for(const s of sides){
    const track=x+s*1.65;
    kit.solid(track,H-.27,z,.55,.54,length,null,'trim');
    box(track,H-.21,z,.22,.42,length,steel);
    box(track,H-.35,z,.55,.16,length,dark);
    box(track,H-.46,z,.39,.07,length,gold);
    for(let i=end+1;i<start;i+=2){
      box(track,H-.26,i,.24,.08,2.13,dark,0,Math.PI*.04);
      box(track,H-.52,i,.1,.05,.48,amber);
    }
  }
}

function trolley(kit,H,skin,x,y,near,far,speed,phase){
  const {scene,solid,assembly,steel,gold,dark,orange,amber,ice,black}=kit;
  const crane=new T.Group();scene.add(crane);
  const {box,finish}=assembly(crane);
  const top=H-.67-y;
  box(0,0,0,4,3.6,7.5,orange);
  for(const s of sides){
    face(crane,skin,0,0,s*3.758,3.86,3.5,s<0?PI:0);
    box(0,1.99,s*3.37,4.3,.3,.52,gold);
    box(0,2.01,s*3.68,1.48,.19,.13,amber);
    const lamp=kit.glow(0,2.01,s*3.85,3.9,1.48,true);
    crane.add(lamp);
    for(let i=-1;i<=1;i++){
      box(i*1.53,2.43,s*3.63,.061,.87,.064,gold);
      box(i*1.53,2.17,s*3.63,.18,.19,.19,steel);
    }
    box(0,2.85,s*3.63,3.1,.055,.061,gold);
    box(0,2.61,s*3.63,3.1,.046,.048,steel);
    box(0,top,s*3.37,4.1,.51,.64,steel);
    box(0,top-.21,s*3.37,2.44,.15,.73,amber);
    for(const t of sides){
      box(s*1.65,top,t*3.35,.82,.68,1.04,dark);
      box(s*1.65,top,t*3.35,.88,.21,.8,gold);
      box(s*1.65,(2+top)*.5,t*3.35,.068,top-2,.074,steel);
      box(s*1.47,(2+top)*.5,t*3.35,.045,top-2,.048,gold);
      box(s*1.65,2.34,t*3.35,.29,.51,.3,dark);
      box(s*1.96,t*1.76,0,.28,.27,7.92,dark);
      box(s*1.96,0,t*3.77,.28,3.65,.25,dark);
      box(s*1.74,0,t*3.78,.095,3.22,.13,steel);
      box(0,s*1.7,t*3.77,3.9,.25,.21,dark);
      for(const a of sides){
        box(s*1.67,a*1.45,t*3.82,.73,.31,.3,steel,s*a*.785);
        box(s*1.92,a*1.72,t*3.79,.47,.51,.37,dark);
        box(s*1.92,a*1.72,t*3.99,.19,.19,.075,black);
      }
      box(s*1.17,1.62,t*3.9,.68,.097,.06,ice);
    }
    for(let j=-3;j<=3;j++){
      box(s*.87,-1.828,j*1.06,.9,.062,.15,steel);
      box(s*.94,-1.831,j*1.06+.41,.57,.067,.32,black);
      box(s*.94,-1.87,j*1.06+.41,.34,.042,.1,j%3?steel:amber);
      box(s*2,0,j*1.06,.19,3.47,.16,dark);
      box(s*2.07,.1,j*1.06,.102,1.84,.25,steel);
      box(s*2,1.58,j*1.06,.16,.1,.54,amber);
      box(s*.96,-1.81,j*1.06,1.92,.17,.13,dark);
    }
    box(s*1.65,top,0,.36,.37,6.7,gold);
    box(s*1.65,1.93,0,.39,.3,6.7,dark);
  }
  finish();
  rail(kit,x,H,near+4,far-4);
  // Bounds move with the same local offsets as the visible carriage.
  const parts=[];
  function part(dx,dy,dz,w,h,d){
    const b=solid(x+dx,y+dy,dz,w,h,d,null,'freight');
    b.carrier=crane;parts.push({b,dz,half:d/2});
    return b;
  }
  const bounds=part(0,.12,0,4.24,4.06,8);
  for(const s of sides){
    part(0,2.5,s*3.63,3.14,.78,.1);
    part(0,top,s*3.37,4.1,.56,.73);
    part(s*1.65,top,0,.37,.37,6.7);
    for(const t of sides){
      part(s*1.56,(2+top)/2,t*3.35,.25,top-2,.08);
      part(s*1.65,top,t*3.35,.86,.68,1.04);
    }
  }
  const initial=phase;
  function place(){
    const z=T.MathUtils.lerp(far,near,.5+.5*Math.cos(phase));
    crane.position.set(x,y,z);
    for(const {b,dz,half} of parts){b.min.z=z+dz-half;b.max.z=z+dz+half;}
  }
  place();
  function move(dt,time,eye,enemy){
    // Proximity interlock keeps a moving load from trapping a suit against a wall.
    if(time<=dt)phase=initial;
    else if(!parts.some(({b})=>b.distanceToPoint(eye)<=1.85||(enemy&&b.distanceToPoint(enemy)<=2.3)))phase+=dt*speed;
    place();
  }
  // The entire path, including both end stops, must clear all static geometry.
  const sweep=bounds.clone();sweep.min.z=far-4;sweep.max.z=near+4;
  const hoistSweep=sweep.clone();hoistSweep.max.y=H-.55;
  return {crane,bounds,parts,sweep,hoistSweep,move};
}

export function buildBay(kit,H){
  const wrap=painted(kit.maps.side,0x8998a4);
  for(const args of [[10,-10,2,2],[-11,-21,2,1],[8,-35,3,1],[-9,-44,2,2],[-5,-51,1,1],[11,-55,2,2]])pallet(kit,wrap,...args);
  catwalk(kit,-11,8,-29,10);
  catwalk(kit,11,14,-35,10);
  catwalk(kit,0,21,-48,32);
  const skin=painted(kit.maps.pod);
  const cars=[
    trolley(kit,H,skin,-5.6,9.1,-9,-23,.33,-1.22),
    trolley(kit,H,skin,8.4,8.45,-13,-29,.29,-.45),
    trolley(kit,H,skin,-9.4,13,-32,-42,.41,.32)
  ];
  hull(kit,H,cars);
  return {cars,update(...args){for(const car of cars)car.move(...args);}};
}
