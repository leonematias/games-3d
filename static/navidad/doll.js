import {group,bake,oval,cyl,rod,tube,white,iron} from './mesh.js';

// Cloth cowgirl, centred at the belt. The bow and plait sit to one side
// so the red yarn reads against the white playhouse as the lid opens.
export function doll(scene){
  const g=group(scene);
  const yarn=0xb32117,skin=0xf1ba8a,gold=0xffbd18,boot=0x693723;
  oval(g,white,0,.045,0,.052,.078,.037);
  oval(g,gold,0,.082,0,.057,.035,.04);
  cyl(g,boot,0,-.009,0,.052,.022,.039);
  oval(g,gold,0,-.008,.04,.019,.015,.006);
  for(let j=0;j<3;j++)oval(g,0xbd3124,0,.024+j*.021,.038,.004,.004,.004);
  for(const s of [-1,1]){
    const leg=group(g,s*.027,-.014,0);leg.rotation.z=s*.15;
    rod(leg,white,[0,0,0],[0,-.15,0],.025,.031);
    for(let j=0;j<9;j++){
      const a=j*2.4;
      oval(leg,iron,.022*Math.cos(a),-.012-j*.016,.023*Math.sin(a),.013,.015,.012);
    }
    cyl(leg,boot,0,-.166,0,.025,.048);
    oval(leg,boot,0,-.194,.013,.027,.019,.048);
    oval(leg,iron,0,-.206,.014,.027,.007,.048);
    rod(g,white,[s*.042,.079,0],[s*.124,.026,.016],.021,.015);
    rod(g,gold,[s*.117,.03,.015],[s*.145,.011,.018],.021,.02);
    oval(g,skin,s*.158,.002,.019,.021,.014,.014).rotation.z=-s*.49;
    oval(g,skin,s*.152,.012,.031,.007,.011,.007);
  }
  oval(g,yarn,0,.163,-.018,.079,.085,.069);
  oval(g,skin,0,.151,.013,.069,.072,.06);
  for(const s of [-1,1]){
    oval(g,skin,s*.067,.145,.011,.013,.017,.011);
    oval(g,white,s*.025,.156,.066,.014,.018,.006);
    oval(g,0x3d5d40,s*.025,.156,.071,.009,.013,.004);
    oval(g,iron,s*.025,.156,.073,.006,.01,.003);
    oval(g,white,s*.025-.003,.161,.076,.003,.004,.001);
    tube(g,boot,[[s*.012,.181,.066],[s*.026,.186,.064],[s*.039,.18,.056]],.002,8);
    oval(g,0xe58e6e,s*.041,.132,.059,.01,.006,.004);
    for(let j=0;j<13;j++){
      const t=j/12;
      tube(g,[yarn,0xd93620,0x9f170f][j%3],[
        [.011,.198+.043*t,.065-.09*t],[s*.043,.191+.034*t,.059-.101*t],
        [s*.066,.174+.014*t,.03-.092*t],[s*.053,.13,-.042]
      ],.006,12);
    }
  }
  oval(g,skin,0,.14,.072,.007,.006,.006);
  tube(g,0x82241d,[[-.019,.122,.066],[0,.115,.065],[.019,.122,.066]],.0027);
  for(let j=0;j<10;j++){
    const x=.056+.011*j,y=.177-.0011*j*j;
    oval(g,j%2?yarn:0xcf2619,x,y,-.04,.024,.018,.022).rotation.z=j%2?.62:-.62;
  }
  for(const s of [-1,1]){
    oval(g,gold,.151+s*.019,.094,-.021,.027,.014,.009).rotation.z=s*.48;
    rod(g,gold,[.151,.095,-.02],[.156+.019*s,.055,-.021],.006,.01);
  }
  oval(g,yarn,.167,.071,-.043,.026,.033,.021);
  return bake(g);
}
