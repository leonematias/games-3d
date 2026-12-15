// Vesper's two common runners. The source rigs have proportional bind poses.
// All profiles use the Skitter's .6 m hip height and point forward along +Z.
// Sweep into two shared skinned surfaces (cuticle and bioluminescent tissue).
export function vesperRunner({section,at},type){
  const obsidian=type==='medium',scale=at('Hips').y/.6;
  const shell=obsidian?0x414565:0xa3482f,edge=obsidian?0xb29467:0xef9252;
  const horn=obsidian?0x272a45:0x493039,joint=0x221927,ivory=0xecd7a8;
  const ember=obsidian?0xa3ee49:0xff4b0b,core=obsidian?0xe5ffae:0xffdd78;
  function sweep(bone,tint,path,options){
    section(bone,tint,path.map(p=>p.map(v=>v*scale)),options);
  }
  const vein=(bone,path,tint=ember)=>sweep(bone,tint,path,{layer:'glow',ridge:0,sides:8});
  const carapace={ridge:.88,tip:edge,sides:16};
  const keel={ridge:.72,tip:edge,sides:12};

  sweep('Hips',joint,[[0,.64,-.6,0],[0,.61,-.15,.33,.24],[0,.62,.31,.38,.26],[0,.65,.58,0]],{sides:16});
  sweep('Abdomen',horn,[[0,.6,.19,0],[0,.64,-.28,.36,.24],[0,.73,-.79,.27,.17],[0,.87,-1.31,0]],keel);
  // A vaulted, tapering spine. Ribs sweep away from a bright, recessed flank.
  const arch=obsidian?.19:0;
  for(let i=0;i<5;i++){
    const z=.34-i*.284,y=.79+.045*i+arch*Math.sin((i+1)*.57);
    const w=(obsidian?.53:.45)*[.93,1,.9,.72,.5][i];
    const bone=i<2?'Hips':'Abdomen';
    sweep(bone,shell,[[0,y-.21,z+.17,0],[0,y-.085,z+.08,w*.79,.17],
      [0,y,z-.09,w,.193],[0,y+.066,z-.28,w*.63,.118],[0,y+.166,z-.54,0]],carapace);
    for(const s of [-1,1]){
      const x=s*w;
      vein(bone,[[x*.48,y+.109,z+.008,0],[x*.815,y+.096,z-.066,.038,.04],
        [x*1.004,y+.035,z-.148,.045,.059],[x*1.075,y-.05,z-.265,0]]);
      sweep(bone,horn,[[x*.61,y+.02,z+.09,.055],[x*.91,y-.025,z-.03,.091,.104],
        [x*1.08,y-.055,z-.21,.064,.069],[x*1.22,y+.003,z-.43,0]],keel);
      if(obsidian&&i>0){
        sweep(bone,horn,[[x*.24,y+.015,z+.078,0],[x*.48,y+.113,z-.115,.123,.071],
          [x*.61,y+.207,z-.25,.094,.06],[x*.81,y+.331,z-.554,0]],keel);
      }
    }
  }

  // No paired eyes. The two lobes of the mask shelter a single luminous
  // cleft which turns over the forehead to stay visible from the parapet.
  sweep('Head',joint,[[0,.64,.23,0],[0,.67,.48,.343,.264],[0,.66,.759,.241,.194],[0,.63,.91,0]],{sides:16});
  vein('Head',[[0,.59,.896,0],[0,.682,.909,.051,.046],[0,.795,.853,.068,.062],
    [0,.902,.72,.048,.052],[0,.957,.535,.029,.042],[0,.97,.31,0]]);
  vein('Head',[[0,.61,.923,0],[0,.703,.954,.014,.013],[0,.796,.911,.022,.013],[0,.89,.793,0]],core);
  for(const s of [-1,1]){
    const side=s>0?'Left':'Right';
    sweep('Head',shell,[[s*.16,.75,.024,0],[s*.222,.819,.276,.242,.192],
      [s*.219,.823,.563,.202,.177],[s*.158,.788,.793,.118,.119],
      [s*.095,.663,.986,.059,.062],[s*.038,.526,1.051,0]],carapace);
    // Low lateral fins on the Skitter, a high bifurcated crown on the Obsidian.
    const rise=obsidian?.46:.02,spread=obsidian?.48:.73;
    sweep('Head',shell,[[s*.168,.73,.829,0],[s*.287,.825,.634,.116,.082],
      [s*.362,.944,.394,.163,.125],[s*spread*.83,1.022+rise*.47,.14,.107,.068],
      [s*spread,1.071+rise,-.209,0]],carapace);
    sweep('Head',joint,[[s*.2,.648,.453,0],[s*.271,.699,.571,.091,.097],
      [s*.195,.69,.744,.066,.084],[s*.144,.658,.837,0]]);
    for(let i=0;i<3;i++){
      const x=s*(.19+i*.066),z=.84-i*.082,y=.694+.022*i;
      vein('Head',[[x,y-.079,z,0],[x,y,z,.03,.033],[x+s*.035,y+.036,z-.04,.018],[x+s*.084,y+.056,z-.147,0]]);
    }
    // Independently animated mouthparts. The inner pair folds down while
    // the outer sickles wrap around the face, exposing a comb of denticles.
    sweep(side+'Fang',horn,[[s*.09,.598,.54,.068],[s*.105,.53,.729,.089],
      [s*.081,.422,.853,.056],[s*.019,.299,.951,0]],{tip:ivory,ridge:.92});
    const flare=obsidian?.108:0;
    sweep(side+'Palp',horn,[[s*.112,.58,.43,.052],[s*.293,.57,.658,.128,.118],
      [s*(.357+flare),.484,.927,.099,.121],[s*(.267+flare),.397,1.126,.053,.076],
      [s*.118,.445,1.242+flare,0]],{tip:ivory,ridge:1,sides:14});
    for(let i=0;i<5;i++){
      const x=s*(.283+flare-.014*i),y=.51-.025*i,z=.852+.063*i;
      sweep(side+'Palp',edge,[[x,y,z,.032],[x-s*.051,y+.017,z-.011,.019],
        [x-s*.083,y+.046,z-.043,0]],{sides:6,tip:ivory});
    }
    for(let i=1;i<=4;i++)limb('Leg'+i+side,i);
  }

  function limb(id,i){
    const point=suffix=>at(id+suffix).multiplyScalar(1/scale);
    const socket=point('Coxa'),hip=point('Upper'),knee=point('Lower'),ankle=point('Foot'),toe=point('Toe');
    const fore=i===1,r=fore?(obsidian?.161:.138):i===4?.107:.091;
    // Offsets in radii allow the overlapping guards to cover each hinge
    // throughout the run without a rigid piece spanning a moving joint.
    const along=(a,b)=>(t,lift,width,depth=width,dz=0)=>{
      const p=a.clone().lerp(b,t);
      return [p.x,p.y+r*lift,p.z+r*dz,r*width,r*depth];
    };
    const base=along(socket,hip),upper=along(hip,knee),lower=along(knee,ankle),tip=along(ankle,toe);
    sweep(id+'Coxa',joint,[base(-.3,0,0),base(.37,0,.94),base(.96,0,.82),base(1.5,0,0)]);
    sweep(id+'Upper',horn,[upper(-.16,0,0),upper(.09,0,.79),upper(.52,.03,.614),
      upper(.91,0,.83),upper(1.12,0,0)],{axis:[0,1,0],tip:shell});
    sweep(id+'Upper',shell,[upper(.01,.16,0),upper(.33,.38,.49,.78),upper(.76,.43,.76,1),
      upper(.96,.73,.59,.78,-.23),upper(1.19,1.37,0,0,-.94)],{axis:[0,1,0],...keel});
    sweep(id+'Lower',joint,[lower(-.09,0,0),lower(.008,0,.857),lower(.44,0,.55),
      lower(.87,0,.34),lower(1.055,0,0)],{axis:[0,0,1],ridge:.56});
    sweep(id+'Lower',shell,[lower(-.037,.43,0),lower(.117,.24,.91,.847,.24),
      lower(.341,.186,.716,.634,.19),lower(.66,.09,.427,.33,.065),
      lower(.954,0,0,0,.32)],{axis:[0,0,1],...keel});
    if(fore){
      sweep(id+'Lower',horn,[lower(.034,0,.45),lower(.236,0,.78,.53,.51),
        lower(.47,-.25,.47,.25,1.39),lower(.57,-.74,0,0,2.11)],{axis:[0,0,1],tip:ivory,ridge:1});
      vein(id+'Lower',[lower(.07,.3,0,0,.65),lower(.16,.21,.11,.32,1.05),
        lower(.28,.04,.08,.19,1.15),lower(.422,-.21,0,0,1.39)]);
    }
    sweep(id+'Foot',horn,[tip(-.64,.69,0),tip(-.21,.27,.33),tip(.13,.06,.30),
      tip(.62,.15,.162),tip(1.08,0,0)],{axis:[0,0,1],tip:edge,ridge:.87});
  }
}
