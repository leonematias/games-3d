// Profiles in the 0.75 m hip-height bind pose, facing +Z. The Broodguard's
// source rig is 10% larger. The walking joints are read directly from each rig.
const hinge=0x201c2b,ivory=0xf5d398,basalt=0x45415a,copper=0xb66b45,ember=0xff5017;
const jade=0x225255,ink=0x142935,pearl=0x94bf98,acid=0xb0fa31;
const plate={layer:'plates',ridge:.84,sides:16,tip:0xb09a80};
const blade={ridge:.8,sides:12,tip:ivory};
const light={layer:'glow',ridge:0,sides:10};
const sides=[-1,1];

export function sculptBrood({section,at},type){
  const heavy=type==='large',scale=at('Hips').y/.75;
  function sweep(bone,tint,path,options){
    section(bone,tint,path.map(row=>row.map(n=>n*scale)),options);
  }
  sweep('Hips',heavy?hinge:ink,[[0,.7,-.68,0],[0,.71,-.16,.45,.31],
    [0,.724,.35,.47,.313],[0,.69,.77,0]],{sides:16});
  if(heavy)broodguard(sweep);
  else spitter(sweep);
  for(const s of sides)for(let i=1;i<=4;i++){
    const id='Leg'+i+(s>0?'Left':'Right');
    const joint=name=>at(id+name).multiplyScalar(1/scale);
    const socket=joint('Coxa'),hip=joint('Upper'),knee=joint('Lower'),heel=joint('Foot'),toe=joint('Toe');
    const front=i<=2,r=heavy?(front?.227:.157):(front?.103:.086);
    const span=(a,b)=>(t,y,w,d=w,z=0)=>{
      const p=a.clone().lerp(b,t);
      return [p.x,p.y+y*r,p.z+z*r,r*w,r*d];
    };
    const base=span(socket,hip),up=span(hip,knee),shin=span(knee,heel),foot=span(heel,toe);
    const shell=heavy?basalt:jade,edge=heavy?copper:pearl;
    sweep(id+'Coxa',hinge,[base(-.31,0,0),base(.22,0,.86),base(1,0,.78),base(1.54,0,0)]);
    sweep(id+'Upper',shell,[up(-.2,0,0),up(.11,0,.81),up(.64,.1,.61),
      up(.92,0,.91),up(1.18,0,0)],{axis:[0,1,0],tip:edge,ridge:.7});
    sweep(id+'Lower',heavy?hinge:ink,[shin(-.13,0,0),shin(0,0,.84),
      shin(.36,.01,.61),shin(.86,0,.34),shin(1.09,0,0)],{axis:[0,0,1],tip:edge});
    sweep(id+'Foot',hinge,[foot(-.55,.59,0),foot(-.14,.22,.43),foot(.42,.04,.32),
      foot(1.21,0,0)],{axis:[0,0,1],tip:ivory});
    if(heavy){
      // The forelimb underneath stays complete when the layered greaves break.
      sweep(id+'Upper',basalt,[up(-.04,.16,0),up(.24,.63,1.02,1.19),
        up(.66,.83,1.37,1.21),up(.97,.99,.87,.94),up(1.26,1.29,0,0,-.9)],{...plate,axis:[0,1,0]});
      for(let j=0;j<(front?2:1);j++){
        const k=.286*j,w=1.08-.21*j;
        sweep(id+'Lower',basalt,[shin(k-.09,.39,0),shin(k+.06,.13,w,w,.23),
          shin(k+.25,.24,.91*w,.95*w,.35),shin(k+.58,.12,0,0,.87)],{...plate,axis:[0,0,1]});
      }
    }else{
      sweep(id+'Lower',jade,[shin(-.13,.65,0),shin(.014,.03,1.14,.94),
        shin(.264,.1,.66,.5,.1),shin(.68,.1,0,0,.52)],{axis:[0,0,1],ridge:.82,tip:pearl});
      sweep(id+'Upper',acid,[up(.31,.57,0),up(.51,.705,.117),up(.7,.76,.12),up(.85,.77,0)],light);
    }
  }
}

function broodguard(sweep){
  // A ribbed, vascular inner trunk is revealed when the outer mantle drops.
  sweep('Abdomen',0x682733,[[0,.76,.33,0],[0,.77,-.15,.565,.381],
    [0,.822,-.85,.461,.363],[0,.85,-1.47,0]],{sides:16});
  sweep('Head',hinge,[[0,.73,.12,0],[0,.75,.562,.486,.327],
    [0,.697,.937,.324,.263],[0,.604,1.168,0]],{sides:16});
  for(let i=0;i<5;i++){
    const z=.45-.369*i,k=[.88,1,.94,.83,.57][i],w=.84*k,y=1.01+.228*k;
    const bone=i<2?'Hips':'Abdomen';
    sweep(bone,basalt,[[0,y-.375,z+.214,0],[0,y-.187,z+.106,w*.81,.238],
      [0,y-.023,z-.132,w,.298],[0,y+.025,z-.348,w*.82,.188],[0,y+.126,z-.63,0]],plate);
    sweep(bone,0x723e39,[[0,y+.125,z+.089,0],[0,y+.26,z-.072,.159,.095],
      [0,y+.317,z-.258,.113,.085],[0,y+.341,z-.479,0]],{...blade,layer:'plates'});
    for(const s of sides){
      const x=s*k;
      sweep(bone,0x923b35,[[x*.22,.58,z+.15,0],[x*.51,.822,z,.156,.146],
        [x*.333,1.056,z-.067,.098],[0,1.14,z-.12,.033]],{tip:copper,ridge:.59});
      sweep(bone,ember,[[x*.19,1.116,z-.021,0],[x*.47,1.03,z-.114,.049],
        [x*.589,.884,z-.138,.039],[x*.576,.711,z-.137,0]],light);
      sweep(bone,basalt,[[x*.285,y+.026,z+.044,0],[x*.582,y+.04,z-.096,.24,.164],
        [x*.775,y+.109,z-.23,.161,.128],[x*.938,y+.255,z-.545,0]],plate);
    }
  }
  // A central prow and overlapping shields give the head a low, broad face.
  sweep('Head',basalt,[[0,1.11,.096,0],[0,1.265,.423,.536,.261],
    [0,1.138,.949,.414,.218],[0,.97,1.232,.242,.146],[0,.67,1.421,0]],plate);
  sweep('Head',copper,[[0,1.356,.318,0],[0,1.531,.551,.133,.118],
    [0,1.419,1.053,.127,.099],[0,1.138,1.352,.068,.064],[0,.732,1.457,0]],{...blade,layer:'plates'});
  sweep('Head',ember,[[0,1.169,.55,0],[0,1.017,.975,.067,.061],
    [0,.789,1.129,.098,.068],[0,.566,1.182,0]],light);
  for(const s of sides){
    const side=s>0?'Left':'Right';
    for(let j=0;j<3;j++){
      const z=1.096-.167*j,y=.808+j*.104;
      sweep('Head',basalt,[[s*.113,y,z+.183,0],[s*.389,y+.071,z,.227,.144],
        [s*.61,y+.157,z-.17,.227,.189],[s*.877,y+.344,z-.39,.14,.087],
        [s*1.014,y+.422,z-.666,0]],plate);
      sweep('Head',ember,[[s*.106,y-.047,z+.131,0],[s*.284,y+.003,z+.077,.053,.055],
        [s*.465,y+.038,z-.059,.043,.04],[s*.574,y+.1,z-.178,0]],light);
    }
    // These three ridges follow the removable cheek shield.
    for(let j=0;j<3;j++){
      const x=s*(.37+.139*j),y=1.134+.106*j,z=1.008-.153*j;
      sweep('Head',0xff8a23,[[x*.85,y-.124,z+.107,0],[x,y,z,.046,.061],
        [x+s*.073,y+.079,z-.131,.039,.041],[x+s*.117,y+.113,z-.267,0]],
        {layer:'plates',tip:ivory});
    }
    const retract=(p,t)=>{p.z-=.235*t;p.x+=s*.091*t;return p;};
    sweep(side+'Palp',hinge,[[s*.187,.697,.524,.074],[s*.426,.595,.853,.193,.17],
      [s*.511,.505,1.153,.134,.139],[s*.423,.591,1.397,.082,.085],
      [s*.254,.792,1.559,0]],{...blade,flex:retract});
    sweep(side+'Fang',copper,[[s*.121,.709,.788,.082],[s*.184,.532,1.019,.091],
      [s*.11,.375,1.171,.059],[s*.043,.334,1.324,0]],{...blade,flex:retract});
    // Rammer horns follow the skull. Egg clusters follow the carrier's spine.
    sweep('Head',copper,[[s*.416,1.022,.568,.059],[s*.44,1.251,.971,.197],
      [s*.381,1.35,1.415,.124],[s*.212,1.227,2.026,0]],{...blade,layer:'ram'});
    for(let i=0;i<3;i++){
      const z=-.173-i*.409,x=s*(.474-.041*i),h=1.47+(i===1?.145:0);
      sweep('Abdomen',0xff4c15,[[x*.73,h-.43,z+.112,0],[x,h-.136,z,.262,.233],
        [x*1.08,h+.177,z-.062,.222,.219],[x,h+.386,z-.104,0]],
        {layer:'carrier',tip:0xffbd47,ridge:.16,sides:16});
      for(const d of sides){
        sweep('Abdomen',hinge,[[x*.72,h-.384,z,.094],[x+s*.226,h-.069,z+d*.154,.087],
          [x+s*.197,h+.159,z+d*.165-.054,.046],[x,h+.361,z-.083,0]],
          {...blade,layer:'carrier'});
      }
    }
  }
}

function spitter(sweep){
  // A high pressure organ with luminous cores behind wet, translucent skin.
  // The bladder and its ribs deform together as the throat distends.
  const swell=p=>{p.x*=1.14;p.y+=.16*(p.y-.79);return p;};
  const rib={tip:pearl,ridge:.83,flex:swell};
  sweep('Abdomen',ink,[[0,.687,.219,0],[0,.92,-.415,.423,.33],
    [0,1.257,-.862,.416,.505],[0,1.456,-1.435,0]],{...rib,sides:16});
  sweep('Head',ink,[[0,.704,.097,0],[0,.779,.513,.381,.288],
    [0,.776,.89,.277,.283],[0,.753,1.088,.154,.171],[0,.776,1.114,0]],{sides:16});
  sweep('Head',0xe1ff61,[[0,.778,1.037,0],[0,.778,1.12,.069,.125],
    [0,.778,1.16,.052,.11],[0,.778,1.179,0]],
    {...light,sides:16,flex:p=>{p.x*=1.59;p.y+=(p.y-.78)*.48;return p;}});
  for(const s of sides){
    const side=s>0?'Left':'Right';
    for(let i=0;i<3;i++){
      const z=-.23-i*.41,y=[1.153,1.413,1.448][i],x=s*[.385,.45,.33][i];
      const profile=k=>[[x*.72,y-.526,z+.103,0],[x*.97,y-.227,z+.072,.252*k,.205*k],
        [x,y+.151,z-.033,.273*k,.249*k],[x*.76,y+.411,z-.159,.145*k,.158*k],
        [x*.49,y+.517,z-.21,0]];
      sweep('Abdomen',0x5ea511,profile(.86),{...light,tip:0xf1ff87,flex:swell,sides:16});
      sweep('Abdomen',0x8aa537,profile(1),{...rib,layer:'membrane',sides:16});
      sweep('Abdomen',jade,[[x*.73,y-.415,z+.061,.048],[x*1.51,y-.19,z+.124,.113,.091],
        [x*1.449,y+.18,z+.096,.071,.063],[x*.788,y+.47,z-.039,.057],
        [0,y+.548,z-.249,0]],rib);
      sweep('Abdomen',ink,[[x*.561,y+.05,z-.031,.091],[x*.47,y+.464,z-.165,.127,.082],
        [x*.21,y+.665,z-.352,.069],[0,y+.745,z-.649,0]],rib);
    }
    // Siege Beetles have two extra fluted sails around the pressure organ.
    sweep('Abdomen',jade,[[s*.23,.764,.08,.061],[s*.683,1.131,-.228,.194,.145],
      [s*.846,1.717,-.462,.18,.086],[s*.753,2.157,-.818,.113,.067],
      [s*.516,2.43,-1.349,0]],{...rib,layer:'siege',sides:16});
    sweep('Head',jade,[[s*.053,.944,1.071,0],[s*.171,1.026,.804,.172,.099],
      [s*.324,1.134,.502,.174,.099],[s*.475,1.272,.14,.081,.057],
      [s*.574,1.497,-.081,0]],{tip:pearl,ridge:.8,sides:14});
    sweep('Head',acid,[[s*.053,.901,1.044,0],[s*.183,.966,.905,.034,.038],
      [s*.296,.995,.741,.038],[s*.398,1.083,.505,0]],light);
    sweep('Head',acid,[[s*.039,.936,1.025,0],[s*.155,1.095,.863,.049,.043],
      [s*.27,1.177,.634,.033,.034],[s*.414,1.297,.369,0]],light);
    sweep('Head',ink,[[s*.23,.713,.476,.083],[s*.429,.691,.734,.093,.079],
      [s*.47,.531,1.008,.049,.041],[s*.423,.35,1.146,.028],[s*.312,.18,1.301,0]],blade);
    // Upper and lower petals peel away from a vertical luminous throat.
    for(const d of [-1,1]){
      const bone=side+(d>0?'Fang':'Palp');
      const open=(p,t)=>{p.x+=s*.112*t;p.y+=d*.237*t;p.z-=.108*t*t;return p;};
      sweep(bone,jade,[[s*.167,.68,.601,.097],[s*.268,.755+d*.117,.858,.136,.102],
        [s*.189,.764+d*.145,1.095,.104,.093],[s*.071,.769+d*.099,1.269,.054,.044],
        [s*.029,.773+d*.017,1.345,0]],{...blade,flex:open});
    }
    const drop=s>0?.087:0;
    sweep(side+'Palp',acid,[[s*.226,.684,.958,0],[s*.203,.55,1.012,.033],
      [s*.19,.443+drop*.5,1.056,.009],[s*.184,.343+drop,1.077,.025],[s*.18,.316+drop,1.08,0]],
      {...light,flex:p=>{p.y-=.14;p.x+=s*.061;return p;}});
  }
}
