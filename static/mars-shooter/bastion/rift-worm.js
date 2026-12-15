// The Rift Worm's circular bite uses the animated head as its local frame.
// Sweep the throat from the lip inwards so the viewer sees the inside wall.
const basalt=0x332a3b,clay=0x873831,ridge=0xb55936,tip=0xeacea3;
const membrane=0x721931,fire=0xff5217;
const glow={layer:'glow',ridge:0,sides:8};
export function riftBurrower({section,at}){
  const head=(c,path,opts)=>section('Head',c,path,opts);
  const y=.113;
  head(basalt,[[0,y,1.564,0],[0,y,1.711,.153],[0,y,1.908,.208],[0,y,2.031,.212]],{sides:32});
  head(membrane,[[0,y,2.081,.199],[0,y,2.026,.185],[0,y,1.947,.128],
    [0,y,1.892,.093],[0,y,1.868,0]],{sides:32,ridge:.46,inward:true});
  head(0x220817,[[0,y,1.881,.058],[0,y,1.898,.046],[0,y,1.899,0]],{sides:24});
  // Offset the two feeding rings by half a tooth and uncurl them in opposite
  // directions. The longer outer hooks peel away to expose the inner bite.
  for(let i=0;i<12;i++){
    const angle=i*Math.PI/6;
    const polar=(r,z,w,turn=0,h=w)=>[r*Math.cos(angle+turn),y+r*Math.sin(angle+turn),z,w,h];
    head(0xf43612,[polar(.029,1.899,0,-.19),polar(.053,1.907,.011),
      polar(.082,1.909,.008,.087),polar(.121,1.94,0,.16)],glow);
    const open=(p,t)=>{
      const k=t*t;
      p.x+=Math.cos(angle)*.164*k;
      p.y+=Math.sin(angle)*.164*k;
      p.z-=.046*k;
      return p;
    };
    head(i%2?clay:basalt,[polar(.093,1.743,.035),polar(.182,1.867,.061),
      polar(.214,2.008,.063),polar(.188,2.138,.049,.054),
      polar(.121,2.218,.028,.152),polar(.07,2.231,0,.24)],{tip,ridge:.94,flex:open,sides:12});
    head(basalt,[polar(.151,1.953,.032),polar(.232,1.941,.041),
      polar(.294,1.862,.024),polar(i%2?.318:.357,1.724,0)],{ridge:.76,tip});
    head(fire,[polar(.241,1.952,0),polar(.253,1.998,.018),polar(.247,2.042,.016),
      polar(.224,2.088,0)],{...glow,flex:(p,t)=>open(p,.43+.15*t)});
    for(let j=0;j<2;j++){
      const r=.174-j*.057,z=2.019-j*.069,a=j*Math.PI/12;
      const bite=(p,t)=>{
        const reach=t*(j?.028:.055);
        p.x+=Math.cos(angle+a)*reach;
        p.y+=Math.sin(angle+a)*reach;
        p.z+=t*.067;
        return p;
      };
      head(j?ridge:0xb88767,[polar(r,z-.062,.018,a),polar(r,z,.031-j*.009,a),
        polar(r*.72,z+.051,.017-j*.004,a),polar(r*.28,z+.069,0,a+(j?-.63:.31))],
        {sides:8,tip:0xffdf9a,flex:bite});
    }
  }

  // Hips and Tail1 share a pivot. Use just one collar there. Overlap the
  // segments so the musculature stays covered at the tightest bend.
  const joints=['Neck',...Array.from({length:9},(_,i)=>'Spine'+(9-i)),
    ...Array.from({length:10},(_,i)=>'Tail'+(i+1)),'TailTip'];
  for(const [i,bone] of joints.entries()){
    const z=at(bone).z,k=Math.min(1,(z+2.055)*1.14),r=.146*k;
    const h=.042+.052*k,w=r*(1.06+.052*Math.cos(i*1.37));
    // Four staggered groups produce a contraction travelling toward the tail.
    const flex=p=>{p.x*=1.19;p.y+=(p.y-h)*.21;return p;};
    const skin={layer:'coil'+i%4,flex,ridge:.36,sides:12};
    section(bone,membrane,[[0,h,z+.149,.046*k],[0,h,z+.066,w*.87,r*.82],
      [0,h,z-.077,w*.89,r*.84],[0,h,z-.16,.042*k]],skin);
    section(bone,i%3?clay:ridge,[[0,h,z+.104,w*.759,r*.71],[0,h,z+.035,w,r],
      [0,h+.01,z-.049,w*1.087,r*1.023],[0,h+.024,z-.096,w*.91,r*.836]],
      {...skin,tip:0xc67a46,ridge:.55});
    section(bone,basalt,[[0,h+r*.83,z+.079,0],[0,h+r,z+.002,.092*k,.048*k],
      [0,h+r*1.36,z-.097,.052*k,.041*k],[0,h+r*1.57,z-.213,0]],
      {...skin,tip:ridge,ridge:.85,sides:8});
    for(const s of [-1,1]){
      section(bone,basalt,[[s*w*.63,h+.021,z+.078,.028*k],[s*w,h+.043,z,.041*k],
        [s*w*1.29,h+.069,z-.079,.024*k],[s*w*1.57,h+.052,z-.176,0]],
        {...skin,tip,sides:7});
      section(bone,fire,[[s*w*.64,h+r*.53,z+.099,0],[s*w*.86,h+r*.664,z+.068,.018*k],
        [s*w*.94,h+r*.557,z+.016,0]],glow);
    }
  }
}
