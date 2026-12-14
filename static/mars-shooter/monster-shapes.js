// Character-local coordinates in metres. +Z faces forward. A section is
// [x, y, z, half width, half depth] along a curved mandible, plate or spine.
const black=0x191621,steel=0x454056,bone=0xe9c9a1,amber=0xff5616,acid=0xbcff33;
const sides=[-1,1];

export function spider({section,bulb,at},type){
  const heavy=type==='large',bile=type==='spitter';
  const scale=at('Hips').y/.75;
  const shell=heavy?0x444964:bile?0x234441:0x853c29;
  const edge=heavy?0xa5998b:bile?0x96b794:0xcb7340;
  const light=bile?acid:amber;
  const plate=(name,tint,path,opts)=>section(name,tint,path.map(p=>p.map(v=>v*scale)),opts);
  const pearl=(name,tint,p,layer)=>bulb(name,tint,...p.map(v=>v*scale),layer);
  const upper=heavy?1.28:bile?1.37:1.13;
  // Split dorsal shield with overlapping serrated tips. The large shields
  // form one breakaway layer, exposing the orange flanks underneath.
  const layer=heavy?'plates':'shell';
  for(let i=0;i<5;i++){
    const z=.52-i*.41,k=Math.sin((i+.38)*Math.PI/5);
    const w=(heavy?.79:bile?.66:.52)*(.72+.35*k),h=upper*(.81+.19*k);
    const joint=i<2?'Hips':'Abdomen';
    plate(joint,shell,[[0,h-.31,z+.21,0],[0,h-.25,z+.12,w*.87,.19],
      [0,h-.22,z-.09,w,.25],[0,h-.21,z-.27,w*.92,.205],[0,h-.095,z-.47,w*.32,.09],
      [0,h+.008,z-.56,0]],{ridge:1,tip:edge,sides:16,layer});
    for(const s of sides){
      plate(joint,black,[[s*w*.66,h-.28,z+.18,0],[s*w*.89,h-.24,z,.105,.14],
        [s*w*1.03,h-.15,z-.19,.074,.09],[s*w*1.14,h-.04,z-.46,0]],{tip:edge,layer});
      pearl(joint,light,[s*w*.93,h-.3,z-.013,.064,.078,.175],'glow');
      if(bile&&i>0){
        // Exposed sacs tucked under the dark ribs.
        pearl(joint,0x415c19,[s*w*.76,h-.085,z-.06,.212,.226,.256]);
        pearl(joint,0x92d227,[s*w*.8,h-.056,z-.067,.196,.211,.214],'glow');
        plate(joint,black,[[s*w*.72,h-.23,z+.17,.08],[s*w*.93,h+.02,z+.04,.048],
          [s*w*.93,h+.21,z-.16,.021],[s*w*.86,h+.28,z-.29,0]],{tip:edge});
      }
    }
  }
  for(const s of sides){
    const side=s>0?'Left':'Right';
    // Raised brows shelter a cluster of hot, recessed eyes.
    plate('Head',shell,[[s*.28,.84,.24,.055],[s*.32,.97,.46,.19,.13],
      [s*.215,1.016,.78,.19,.087],[s*.116,.945,.975,.115,.055],
      [s*.045,.876,1.075,0]],{tip:edge,ridge:1});
    for(let i=0;i<3;i++){
      const x=s*(.114+.112*i),y=.85+.023*i,z=.959-.065*i,r=.071-.013*i;
      pearl('Head',black,[x,y,z-.042,r*1.64,r*1.49,r*1.62]);
      pearl('Head',light,[x,y,z+.016,r,r*.8,r*.76],'glow');
      pearl('Head',bile?0xf4ffad:0xffeabb,[x,y+.006,z+.058,r*.53,r*.39,r*.34],'glow');
    }
    plate(side+'Fang',black,[[s*.12,.665,.71,.095],[s*.187,.584,.903,.104],
      [s*.19,.51,1.066,.074],[s*.125,.381,1.18,.043],[s*.033,.292,1.238,0]],{tip:bone,ridge:.9});
    plate(side+'Palp',shell,[[s*.21,.58,.64,.104],[s*.375,.624,.878,.108],
      [s*.481,.585,1.135,.066],[s*.391,.567,1.32,.037],[s*.25,.637,1.43,0]],{tip:bone,ridge:.85});
    for(let j=0;j<3;j++){
      const z=1.03+.091*j;
      plate(side+'Palp',bone,[[s*.441,.58,z,.044],[s*.34,.58,z+.02,.022],[s*.31,.6,z+.06,0]]);
    }
    if(heavy){
      // The Broodguard's fan of breakable cheek plates is visible head-on.
      for(let j=0;j<3;j++){
        const z=.768-j*.24,y=1.065+.058*j;
        plate('Head',shell,[[s*.152,y-.231,z+.08,.101],[s*.304,y-.055,z+.032,.167,.115],
          [s*.573,y+.098,z-.078,.183,.09],[s*.738,y+.218,z-.24,.107,.063],
          [s*.906,y+.292,z-.437,0]],{tip:bone,layer,ridge:1.12});
        pearl('Head',light,[s*(.34+.073*j),y-.129,z+.078,.034,.023,.085],'glow');
      }
    }
    if(heavy||bile){
      const reach=bile?1.58:1.32;
      plate('Head',shell,[[s*.225,.88,.36,.135],[s*.421,1.09,.37,.177],
        [s*.497,reach,.25,.109],[s*.481,reach+.17,.05,.053],[s*.398,reach+.24,-.18,0]],{tip:edge,ridge:1});
    }
    // Each leg guard follows its own IK bone rather than the torso.
    for(let i=1;i<=4;i++){
      const id='Leg'+i+side,hip=at(id+'Upper'),knee=at(id+'Lower'),foot=at(id+'Foot');
      const r=scale*(heavy?.17:bile?.123:.111);
      const path=(p,q,t,u,w)=>[...p.clone().lerp(q,t).toArray().map((a,k)=>k===1?a+r*u:a),r*w];
      const axis=[0,.96,.28];
      section(id+'Upper',shell,[path(hip,knee,-.11,0,0),path(hip,knee,.12,.13,1.05),
        path(hip,knee,.66,.13,.91),path(hip,knee,.88,.27,1.02),path(hip,knee,1.16,.68,0)],{axis,tip:edge,ridge:.78});
      section(id+'Lower',black,[path(knee,foot,-.17,.46,0),path(knee,foot,-.03,.15,1.01),
        path(knee,foot,.19,.26,.91),path(knee,foot,.47,.18,.63),path(knee,foot,.95,0,.13)],
        {axis:[0,0,1],ridge:1,tip:edge});
      if(heavy){
        for(let j=0;j<2;j++){
          const p=knee.clone().lerp(foot,.14+j*.22);
          const guard=(dx,dy,r)=>[p.x+s*dx,p.y+dy,p.z-.08,r];
          section(id+'Lower',shell,[guard(-.11,.201,.06),guard(.065,.067,.224),
            guard(.142,-.107,.193),guard(.272,-.279,0)],{layer,axis:[0,0,1],tip:edge,ridge:1});
        }
      }
      for(let j=0;j<2;j++){
        const p=knee.clone().lerp(foot,.12+.19*j);
        section(id+'Lower',shell,[[...p.toArray(),r*.73],[p.x+s*r*.89,p.y+r*.69,p.z-r*.34,r*.41],
          [p.x+s*r*1.43,p.y+r*(j?1.13:2.17),p.z-r*.99,0]],{tip:edge,sides:7});
      }
    }
  }
  plate('Head',black,[[0,.86,.39,.14],[0,1,.58,.16,.095],[0,.98,.88,.106,.088],
    [0,.857,1.054,.043],[0,.69,1.103,0]],{tip:edge,ridge:.8});
  if(heavy){
    plate('Head',shell,[[0,.994,.467,.183],[0,1.167,.668,.19,.134],
      [0,1.216,.969,.112,.088],[0,1.26,1.151,.069],[0,1.409,1.38,0]],
      {tip:bone,ridge:1,layer});
  }
  if(bile){
    for(const s of sides){
      pearl('Head',0x497700,[s*.086,.646,1.008,.094,.094,.077]);
      const drop=s===1?.187:.09;
      plate(s>0?'LeftFang':'RightFang',acid,[[s*.164,.534,1.164,.015],[s*.131,.44,1.197,.027],
        [s*.126,.389-drop*.4,1.22,.008],[s*.126,.39-drop,1.216,.021],
        [s*.126,.365-drop,1.216,0]],{layer:'glow'});
    }
  }
}

export function behemoth({section,bulb}){
  const obsidian=0x343345,edge=0x948982,red=0x9b3824;
  for(const s of sides){
    const side=s===1?'Left':'Right';
    // Interlocking cheek, eye sockets and swept crown.
    section('Head',obsidian,[[s*.21,1.87,1.59,.07],[s*.53,2.08,1.75,.359,.32],
      [s*.49,2.085,2.13,.32,.237],[s*.336,1.884,2.51,.25,.149],
      [s*.246,1.69,2.79,.15,.099],[s*.093,1.39,3.027,0]],{ridge:1,tip:edge,sides:16});
    section('Head',black,[[s*.26,1.638,1.81,.24],[s*.57,1.62,2.063,.222,.275],
      [s*.454,1.505,2.446,.223,.185],[s*.32,1.397,2.767,.126,.119],
      [s*.073,1.231,3.051,0]],{ridge:1,tip:edge});
    for(let i=0;i<3;i++){
      const x=s*(.381+.122*i),y=1.69+.081*i,z=2.576-.172*i;
      bulb('Head',black,x,y,z,.141,.124,.155);
      bulb('Head',amber,x+.05*s,y,z+.085,.084,.059,.087,'glow');
      bulb('Head',0xffdf9b,x+.069*s,y,z+.134,.062,.024,.049,'glow');
    }
    section('Head',obsidian,[[s*.35,2,2.05,.21],[s*.63,2.257,1.88,.246],
      [s*.92,2.534,1.811,.149],[s*1.101,2.841,1.59,.081],[s*1.241,3.079,1.23,0]],{tip:bone,ridge:1,sides:14});
    // Forward-facing crescent tusks with a second row on the lower jaw.
    section('Jaw',red,[[s*.342,1.443,2.053,.168],[s*.598,1.215,2.343,.19],
      [s*.694,1.122,2.722,.146],[s*.683,1.231,3.065,.109],
      [s*.55,1.474,3.269,.063],[s*.384,1.774,3.398,0]],{tip:bone,ridge:.84,sides:14});
    for(let i=0;i<6;i++){
      const z=2.286+i*.12,x=s*(.54-i*.062),y=1.434-i*.025;
      section('Head',bone,[[x,y,z,.078],[x*.96,y-.144,z+.041,.04],
        [x*.83,y-.23-(i%2)*.105,z+.102,0]],{sides:8});
    }
    for(const [leg,z] of [['Front',1.174],['Hind',-.955]]){
      const joint=leg+side+'Lower';
      for(let i=0;i<3;i++){
        const y=1.17-i*.224;
        section(joint,obsidian,[[s*.48,y,z-.3,.04],[s*.589,y,z-.098,.43,.291],
          [s*.597,y-.03,z+.232,.406,.272],[s*.58,y-.131,z+.42,.253,.126],
          [s*.54,y-.334,z+.538,0]],{ridge:.75,tip:edge});
      }
    }
  }
  for(let i=0;i<4;i++){
    const z=2.78-.244*i,y=1.72+.212*i-.017*i*i,w=.212+i*.088;
    section('Head',obsidian,[[0,y-.186,z-.33,.12],[0,y+.044,z-.127,w,.157],
      [0,y+.061,z,w*.85,.119],[0,y-.181,z+.226,0]],{ridge:1.21,tip:edge,sides:16});
  }
  for(let i=0;i<8;i++){
    const joint=i<3?'Spine2':i<5?'Spine1':'Spine',z=1.55-i*.423;
    const k=Math.sin((i+.21)*Math.PI/8),y=2.62+.26*k;
    section(joint,obsidian,[[0,y-.537,z+.31,.21],[0,y-.36,z+.195,.857,.345],
      [0,y-.31,z-.033,1.076,.379],[0,y-.287,z-.31,.973,.28],[0,y+.04,z-.58,0]],
      {ridge:1,sides:20,tip:edge});
    for(const s of sides){
      const x=s*(.915+.185*k),span=.72+.28*k-.09*(i%2);
      section(joint,obsidian,[[x*.56,y-.781,z,.19],[x,y-.615,z,.27],
        [x*(1+.32*span),y-.454,z-.125,.18],[x*(1+.62*span),y-.24,z-.401,.077],
        [x*(1+.72*span),y-.12,z-.803,0]],{ridge:1,tip:bone});
      section(joint,black,[[x*.76,y-.323,z,.254],[x*.973,y-.059,z-.106,.193],
        [x*1.144,y+.265*span,z-.394,.108],[x*1.263,y+.479*span,z-.76,0]],{ridge:1,tip:edge});
      bulb(joint,red,x,y-.844,z,.114,.278,.159);
      bulb(joint,amber,x*1.076,y-.844,z,.057,.178,.046,'glow');
    }
  }
}

export function riftWorm({section,bulb,at}){
  // Keep the existing jaw aperture clear. Each segment can flex independently.
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6,x=Math.cos(a),y=Math.sin(a),d=i%2?.192:.152;
    const p=(r,z,w)=>[x*r,.083+y*r,z,w];
    section('Head',steel,[p(.081,1.838,.03),p(.114,1.946,.048),p(.12,2.042,.041),
      p(.109,2.122,.018),p(.069,2.16,0)],{tip:bone,ridge:.91});
    section('Head',black,[p(.075,1.963,.031),p(.138,1.942,.033),p(d,1.844,0)],{tip:bone});
    bulb('Head',amber,x*.121,.083+y*.121,2.087,.012,.012,.016,'glow');
  }
  for(const joint of ['Neck',...Array.from({length:9},(_,i)=>'Spine'+(9-i)),'Hips',
    ...Array.from({length:10},(_,i)=>'Tail'+(i+1))]){
    const z=at(joint).z,k=Math.min(1,(z+2.07)*1.05);
    section(joint,0x692f30,[[0,.136,z+.125,.042],[0,.145,z+.08,.119*k,.056],
      [0,.164,z-.023,.132*k,.073],[0,.201,z-.123,.084*k,.037],[0,.247,z-.173,0]],
      {ridge:.87,tip:0xbf7352});
    for(const s of sides){
      section(joint,black,[[s*.06,.107,z+.1,.046],[s*.114*k,.125,z+.049,.047],
        [s*.153*k,.143,z-.057,.026],[s*.174*k,.152,z-.153,0]],{tip:bone});
      bulb(joint,amber,s*.124*k,.133,z+.079,.012,.012,.033,'glow');
    }
  }
}
