// The Titan shares the campaign quadruped's bind pose. Keep the skull and
// weight-bearing limbs intact as the shoulder mantle and flank plates fall away.
const coal=0x201a29,iron=0x434158,slate=0x343346,rust=0x963f30;
const rim=0xb48768,ivory=0xffdc93,heat=0xff3b0a;
const plate={tip:rim,ridge:.9,sides:16};
const tusk={tip:ivory,ridge:.69,sides:16};
const light={layer:'glow',ridge:0,sides:10};
const sides=[-1,1];

export function siegeBehemoth({section,at}){
  const head=(color,path,opts=plate)=>section('Head',color,path,opts);
  // The upper face overhangs a deep split mouth. The lower bite and the
  // lateral pincers swing on different arcs during a bellow or a strike.
  const gape=p=>{
    const t=Math.max(0,Math.min(1,(p.z-1.92)/1.28));
    p.y-=.73*t;p.z-=.29*t*t;return p;
  };
  const jaw=(color,path,opts=plate)=>section('Jaw',color,path,{...opts,flex:gape});
  head(coal,[[0,1.94,.94,0],[0,1.988,1.57,.826,.645],[0,1.97,2.28,.863,.472],
    [0,1.832,2.829,.548,.295],[0,1.653,3.127,0]],{sides:22});
  head(0x521b26,[[0,1.66,1.65,0],[0,1.523,2.06,.675,.542],[0,1.488,2.426,.597,.372],
    [0,1.447,2.573,0]],{sides:20,flex:p=>{p.y-=(1.89-p.y)*.54;return p;}});
  jaw(slate,[[0,1.53,1.821,.134],[0,1.305,2.217,.717,.26],
    [0,1.184,2.714,.595,.174],[0,1.185,3.02,.311,.116],[0,1.035,3.183,0]]);
  jaw(0x7c1921,[[0,1.52,1.961,.174],[0,1.424,2.349,.514,.196],
    [0,1.297,2.68,.448,.134],[0,1.204,3.054,0]],{sides:16});
  for(let j=0;j<4;j++){
    const z=2.48+j*.112,y=1.49-.063*j;
    jaw(heat,[[0,y,2.083,0],[0,y,z,.27-.046*j,.11],[0,y-.033,z+.128,0]],light);
  }
  for(const s of sides){
    const side=s>0?'Left':'Right';
    // Broken, inward-sloping bands stay legible even at the foot of the wall.
    head(iron,[[s*.242,2.067,1.096,.137],[s*.553,2.277,1.721,.508,.411],
      [s*.578,2.245,2.305,.411,.276],[s*.31,1.993,2.898,.224,.164],
      [s*.052,1.587,3.278,0]]);
    head(coal,[[s*.478,1.91,1.682,.143],[s*.761,1.837,2.209,.245,.183],
      [s*.465,1.699,2.823,.203,.127],[s*.138,1.49,3.081,0]]);
    for(let j=0;j<3;j++){
      const x=s*(.294+.232*j),z=3.101-.246*j,y=1.801+.123*j;
      head(heat,[[x-s*.093,y-.103,z+.018,0],[x,y,z,.067,.094],
        [x+s*.142,y+.079,z-.117,.097,.091],[x+s*.227,y+.15,z-.254,0]],light);
      head(0xffed9f,[[x,y,z+.066,0],[x+s*.095,y+.056,z+.003,.044,.036],
        [x+s*.181,y+.114,z-.116,0]],light);
    }
    // The crown grows backward from the temples, clear of the eyes.
    head(slate,[[s*.377,2.029,2.423,.177],[s*.761,2.418,1.972,.392,.371],
      [s*1.151,2.691,1.649,.303,.277],[s*1.46,3.207,1.469,.196,.16],
      [s*1.547,3.714,1.518,.083],[s*1.506,4.049,1.761,0]],tusk);
    head(iron,[[s*.598,1.898,2.284,.151],[s*.911,2.137,2.001,.291,.247],
      [s*1.296,2.308,1.756,.206,.134],[s*1.787,2.672,1.462,0]]);
    // Four huge outside hooks frame the smaller, interleaved teeth.
    const flare=(p,t)=>{p.x+=s*.37*t;p.y+=.24*t;return p;};
    head(coal,[[s*.661,1.845,1.854,.183],[s*.877,1.761,2.303,.236,.278],
      [s*.988,1.478,2.827,.184,.202],[s*.887,1.089,3.298,.112,.114],
      [s*.65,.841,3.558,0]],{...tusk,flex:flare});
    jaw(rust,[[s*.404,1.498,1.973,.113],[s*.711,1.193,2.341,.244,.232],
      [s*.756,1.061,2.936,.154,.153],[s*.641,1.269,3.413,.098,.114],
      [s*.392,1.755,3.683,0]],tusk);
    for(let j=0;j<6;j++){
      const x=s*(.598-.091*j),z=2.424+.117*j,y=1.72-.023*j;
      const l=j===3?.462:j%2?.334:.26;
      head(0xab6340,[[x,y,z,.092],[x*.99,y-.152,z+.021,.066],
        [x*.918,y-l,z+.128,0]],{...tusk,sides:9});
      const rise=.135+.112*(j%2);
      jaw(0xd89655,[[x,1.344,z-.065,.083],[x*.924,1.407,z,.047],
        [x*.838,1.407+rise,z+.07,0]],{...tusk,sides:9});
    }
    for(const leg of ['Front','Hind'])pillar(section,at,leg+side,s,leg==='Front');
  }
  // Offset the nose crest from the paired horns for a distinctive front view.
  head(iron,[[0,2.41,1.241,.17],[0,2.57,1.923,.351,.239],[0,2.362,2.577,.26,.203],
    [0,2.022,3.028,.135,.142],[0,1.584,3.356,0]]);
  head(heat,[[0,2.718,2.175,0],[0,2.642,2.598,.062,.048],
    [0,2.365,2.927,.052,.048],[0,2.089,3.203,.046,.038],[0,1.728,3.31,0]],light);
  trunk(section);
}

function trunk(section){
  section('Spine1',coal,[[0,1.875,1.966,0],[0,1.84,1.148,1.086,.857],
    [0,1.792,-.224,1.043,.792],[0,1.856,-1.248,.83,.636],[0,1.881,-1.838,0]],{sides:22});
  for(let j=0;j<7;j++){
    const id=j<3?'Spine2':j<5?'Spine1':'Spine',z=1.423-.435*j;
    const w=[1.02,1.14,1.19,1.09,1.01,.93,.74][j],y=2.12+w*.474;
    section(id,iron,[[0,y-.543,z+.377,.146],[0,y-.2,z+.15,w*.88,.31],
      [0,y-.007,z-.12,w,.353],[0,y+.104,z-.361,w*.743,.242],
      [0,y+.246,z-.651,0]],{...plate,sides:20});
    section(id,slate,[[0,y-.17,z+.183,.18],[0,y+.293,z-.036,.289,.264],
      [0,y+.552,z-.307,.181,.162],[0,y+.41+w*.416,z-.81,0]],plate);
    for(const s of sides){
      // Flexible ribs frame the vents underneath the two breakaway layers.
      const x=s*w,breath=p=>{p.x*=1.078;p.y+=.054;return p;};
      section(id,rust,[[x*.507,1.215,z+.056,.08],[x*.884,1.498,z,.201,.188],
        [x,1.968,z-.041,.205,.218],[x*.661,y+.033,z-.193,0]],{...plate,flex:breath});
      section(id,heat,[[x*.956,1.393,z,0],[x*1.088,1.664,z,.068,.111],
        [x*1.139,1.981,z-.129,.086,.083],[x,2.353,z-.231,0]],{...light,flex:breath});
      const front=j<3,layer=front?'mantle':'flanks';
      section(id,iron,[[x*.31,y-.121,z+.226,.13],[x*.811,y-.084,z+.041,.421,.392],
        [x*1.187,y-.352,z-.1,.256,.441],[x*1.292,y-.621,z-.321,.144,.302],
        [x*1.203,y-.91,z-.642,0]],{...plate,layer});
      const lift=front?1.23-j*.174:.61-(j-3)*.107;
      section(id,slate,[[x*.576,y-.294,z+.141,.128],[x*.973,y+.009,z,.296,.321],
        [x*1.349,y+lift*.262,z-.174,.221,.191],[x*1.667,y+lift*.647,z-.496,.125],
        [x*1.802,y+lift,z-.914,0]],{...tusk,layer});
    }
  }
  for(let j=0;j<4;j++){
    const z=-1.273-j*.269,y=1.946-.087*j,w=.674-.128*j;
    section('Tail'+(1+2*j),slate,[[0,y,z+.373,.093],[0,y,z+.066,w,w*.86],
      [0,y,z-.147,w*.81,w*.74],[0,y+.052,z-.496,0]],plate);
  }
}

function pillar(section,at,id,s,front){
  const hip=at(id+'Upper'),knee=at(id+'Lower'),foot=at(id+'Foot');
  const x=s*(front?.733:.637),r=front?.543:.424;
  section(id+'Upper',coal,[[hip.x,hip.y+.683,hip.z,.19],[x,hip.y+.27,hip.z,r*1.14],
    [x,hip.y-.309,hip.z,r],[x,knee.y-.259,knee.z,.29]],{sides:16,tip:rust});
  section(id+'Lower',coal,[[x,knee.y+.345,knee.z,.119],[x,knee.y,knee.z,r*.845],
    [x,foot.y+.19,foot.z,r*.648],[x,foot.y-.127,foot.z,.153]],{sides:16,tip:rust});
  for(let j=0;j<3;j++){
    const y=knee.y+.555-j*.361,z=knee.z,w=r*(1.17-.139*j);
    section(id+(j?'Lower':'Upper'),iron,[[x,y,z-.517,0],[x,y+.043,z-.216,w,.347],
      [x,y,z+.174,w*1.075,.416],[x,y-.041,z+.465,w*.668,.251],
      [x,y-.305,z+.624,0]],plate);
  }
  section(id+'Foot',slate,[[x,.232,foot.z-.468,0],[x,.264,foot.z-.147,r*.866,.222],
    [x,.235,foot.z+.217,r*.915,.201],[x,.144,foot.z+.47,0]],plate);
  for(let j=-1;j<=1;j++){
    const a=x+j*r*.526,z=foot.z+.715-.101*Math.abs(j);
    section(id+'Foot',coal,[[a,.208,foot.z+.043,.111],[a,.247,z-.36,.157,.163],
      [a+j*.043,.171,z-.139,.113,.094],[a+j*.076,.046,z,0]],tusk);
  }
}
