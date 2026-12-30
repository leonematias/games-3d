import {kit} from '../lighting/mesh.js';
export const views=[
  ['Café corner',-1.23,9.35,-.132,-.028],
  ['Inside',-7.35,2.47,.35,-.05],
  ['Arcade',-4.19,-9.4,.012,-.07],
  ['Neon',2.34,-11.8,2.73,.04]
];
const {PI,sin,cos}=Math;
const iron=0x353136,oak=0x865036,stone=0xd6c2aa,gold=0xffbb60;
export function build(){
  const {box,plane,tube,ball,rod,block,lamp,random,finish}=kit();
  const floor=[-PI/2,0,0];
  plane(0x858480,0,0,0,6,96,floor,1,.18,true);
  for(const s of [-1,1]){
    const x=5*s,r=-s*PI/2;
    plane(0xa69d91,s*4,.11,0,2,94,floor,2,.13,true);
    for(let z=-46;z<46;z++)box(0xb9ab9b,s*3,.045,z,.2,.14,.98,0,0,.26);
    for(let i=-4;i<=4;i++){
      const z=i*10-1;
      const cafe=s<0&&i===0;
      const h=8+Math.floor(random()*4)*1.4;
      const c=[0xd9cabb,0xe4b894,0xaab6ad,0xb7a89f][Math.floor(random()*4)];
      box(c,x+s*2,4+h/2,z,4,h,10,0,0,1.2);
      plane(c,x-s*.013,4+h/2,z,9.99,h,r,10+((i+5+s)%4),.48);
      for(const y of [3.96,4.23,4+h,4.3+h])box(stone,x,y,z,.57,.17,10,0,0,.55);
      for(const dz of [-4.82,4.82]){
        box(stone,x,4+h/2,z+dz,.38,h,.33);
        for(let j=0;j<8;j++)box(c,x-s*.16,4.4+j*.44,z+dz,.2,.42,.42);
      }
      // Projecting iron balconies and carved corbels silhouette against the windows.
      for(const dz of [-2.87,0,2.87]){
        box(stone,x-s*.36,4.61,z+dz,.92,.145,2.04);
        for(const a of [-1,1]){
          box(c,x-s*.35,4.43,z+dz+a*.67,.71,.31,.14);
          box(iron,x-s*.44,5.49,z+dz+a,.85,.047,.045);
        }
        for(const y of [4.78,5.19,5.49])box(iron,x-s*.866,y,z+dz,.048,.047,2.06);
        for(let j=-8;j<=8;j++)box(iron,x-s*.87,5.09,z+dz+j*.125,.022,.85,.022);
        if(random()<.56){
          box(0x995334,x-s*.58,4.81,z+dz,.36,.29,1.38);
          for(let j=0;j<18;j++)ball(j%4?0x345331:0x782331,x-s*(.48+.44*random()),4.98+random()*.27,z+dz+1.4*random()-.7,.09+.14*random());
        }
      }
      if(!cafe){
        box(c,x+s*1.25,2,z,2.5,4,10,0,0,.72);
        plane(0xffffff,x-s*.012,1.84,z,9.95,3.6,r,8,.26);
        if(i%2===0)lamp(x-s*.6,1.4,z,.36,1.8,1);
        for(const dz of [-4.81,-1.64,1.64,4.81]){
          box(stone,x-s*.09,1.95,z+dz,.33,3.9,.28,0,0,.38);
          for(const y of [.35,3.51])box(c,x-s*.12,y,z+dz,.45,.47,.43);
        }
      }
      // Suspended lantern on an iron bracket.
      const p=x-s*1.07,q=z+4.14;
      rod(iron,[x,3.69,q],[p,3.69,q],.046);
      rod(iron,[x,3.04,q],[p,3.69,q],.025);
      tube(iron,p,3.43,q,.029,.54,4);
      tube(iron,p,3.26,q,.294,.18,4,0,.071);
      tube(iron,p,2.75,q,.114,.11,4,0,.21);
      tube(0xffbf67,p,2.993,q,.155,.381,6,0,.225,false,8);
      for(const a of [-1,1])for(const b of [-1,1])
        rod(iron,[p+a*.11,2.78,q+b*.11],[p+a*.16,3.2,q+b*.16],.016);
      lamp(p,2.947,q,.102,5.7,0);
    }
    for(let z=-37;z<33;z+=3.8){
      const at=s*3.21;
      tube(iron,at,.52,z,.081,.82,4,0,.051);
      for(const y of [.2,.76,.9])tube(iron,at,y,z,.092,.05,4);
      ball(iron,at,.968,z,.092,4);
      block(at,z,.14,.14);
    }
  }
  // Covered portico immediately beyond the café.
  box(stone,-4.05,3.615,-15.8,2.65,.28,19.55,0,0,.4);
  for(let i=0;i<6;i++){
    const z=-6.44-i*3.72;
    tube(stone,-3.51,1.762,z,.209,3.32,0,0,.155);
    for(const y of [.32,3.25])box(stone,-3.51,y,z,.535,.42,.535,0,0,.16);
    block(-3.51,z,.52,.52);
    ball(gold,-4.3,3.29,z-1.34,.12,6);
    lamp(-4.3,3.18,z-1.34,.16,1.96,1);
  }
  // The café is open between Z -2.05 and +.05. Window glass is omitted from
  // the caster list. Frames, lintels and furniture interrupt the spill.
  plane(0xdbbfa2,-7.5,.11,-1,5,10,floor,15,.098,true);
  box(oak,-7.5,3.92,-1,5,.2,10,3,0,.27);
  box(stone,-10,1.98,-1,.17,3.86,10,0,0,.135);
  for(const z of [-6,4])box(0xb99872,-7.54,2,z,5,4,.14,0,0,.18);
  for(const z of [-5.89,-2.1,.1,3.89]){
    box(oak,-5,2,z,.23,4,.16,3,0,.18);
    for(const y of [.39,3.29])box(stone,-4.99,y,z,.32,.24,.315);
  }
  for(const z of [-4,2]){
    block(-5,z,.18,3.91);
    box(oak,-5,.49,z,.18,.82,3.97,3,0,.17);
    for(const y of [1,2.64,3.2])box(oak,-5,y,z,.18,.094,3.98,3);
    for(let j=-1;j<=1;j++)box(oak,-5,2.02,z+j,.104,2.26,.055,3);
    for(const y of [1.42,2.62]){
      box(oak,-9.68,y,z,.52,.083,3.55,3);
      for(let j=0;j<22;j++){
        const h=.15+random()*.259,b=j*.151+z-1.59;
        const c=[0x275138,0x8e421b,0xb69055,0x363d2a][j%4];
        tube(c,-9.55,y+.045+h*.5,b,.054,h);
        tube(c,-9.55,y+.087+h,b,.024,.105);
        tube(stone,-9.55,y+.067+h*.43,b,.055,.082);
      }
    }
  }
  box(oak,-9.1,.63,-1,1.04,1.05,8.54,3,0,.21);
  box(stone,-9.1,1.18,-1,1.21,.089,8.63,0,0,.14);
  block(-9.1,-1,1.2,8.62);
  for(const z of [-4.21,-1,2.21]){
    tube(iron,-7.51,3.21,z,.018,1.17);
    tube(0x926831,-7.51,2.72,z,.396,.245,4,0,.09);
    ball(0xffc776,-7.51,2.51,z,.185,6);
    lamp(-7.51,2.416,z,.17,7,1);
    for(const dz of [-.69,.69]){
      tube(oak,-8.13,.52,z+dz,.08,.82,3);
      tube(0x942f22,-8.13,.932,z+dz,.226,.11);
      tube(iron,-8.13,.16,z+dz,.238,.072);
    }
    block(-8.13,z,.46,1.86);
  }
  for(const z of [-4.56,2.48]){
    for(const x of [-6.02,-4.22]){
      tube(iron,x,.46,z,.051,.72,4);
      tube(iron,x,.15,z,.244,.069,4);
      tube(oak,x,.853,z,.424,.069,3);
      tube(stone,x,.95,z,.058,.115);
      ball(gold,x,1.06,z,.033,6);
      for(const d of [-1,1]){
        const q=z+d*.687;
        tube(0xa05e39,x,.54,q,.214,.079,3);
        for(const a of [-1,1]){
          for(const b of [-1,1])rod(iron,[x+a*.18,.12,q+b*.17],[x+a*.127,.54,q+b*.13],.019);
          rod(iron,[x+a*.153,.54,q+d*.146],[x+a*.153,.995,q+d*.212],.019);
        }
        for(const y of [.88,.99])box(oak,x,y,q+d*.198,.36,.078,.044,3);
      }
      block(x,z,.85,1.86);
    }
    lamp(-4.81,1.88,z,.41,2.84,1);
  }
  for(let j=0;j<51;j++){
    const z=-5.91+j*.196;
    const c=j%2?0x841323:0xaa2831;
    box(c,-4.23,3.103,z,1.79,.052,.197,0,[0,0,-.32],.21);
    box(c,-3.386,2.727,z,.042,.217,.197);
    tube(c,-3.386,2.626,z,.098,.046,0,[0,0,PI/2]);
  }
  // Street-facing blade sign
  box(0x291a19,-3.72,4.19,2.46,2.24,.87,.13,3);
  for(const s of [-1,1])plane(0xffffff,-3.72,4.19,2.46+s*.074,2.21,.82,s<0?PI:0,16);
  for(const y of [3.71,4.65])box(iron,-3.8,y,2.46,2.49,.064,.075);
  lamp(-3.68,4.27,2.71,.19,2.45,2);
  box(0x391d1a,-4.81,3.85,-1,.26,1.045,6.91,3);
  plane(0xffffff,-4.658,3.885,-1,6.7,.919,PI/2,9,.25);
  lamp(-4.44,3.86,-.94,.26,2.66,2);
  for(const [z,id] of [[-5,7],[-19,14],[13,14]]){
    for(const y of [2.93,5.22])box(iron,4.25,y,z,1.55,.071,.075);
    box(0x191925,3.8,4.072,z,1.13,2.42,.192);
    for(const s of [-1,1])plane(0xffffff,3.8,4.07,z+s*.106,1.044,2.34,s<0?PI:0,id);
    for(const dz of [-.35,.35])lamp(3.51,3.81,z+dz,.21,13,id===7?2:3);
  }
  // A distant bell tower closes the vanishing point.
  for(const z of [-42,40]){
    box(stone,0,3,z,12,6,5,0,0,.41);
    box(stone,.84,7,z,4,8,4);
    for(const y of [7,10.8,14.1])box(stone,.84,y,z,4.49,.36,4.49);
    for(const dx of [-1.55,1.55])for(const dz of [-1.55,1.55])
      tube(stone,.84+dx,12.55,z+dz,.29,3.1);
    lamp(.84,12.55,z,.25,14,0);
    ball(0xb07641,.84,14.18,z,1.94,4,true);
    tube(iron,.84,16.65,z,.153,2.4,4,0,.058);
    box(iron,.84,17.29,z,1.18,.079,.081);
  }
  // Storm drains just below the curb.
  for(const [x,z] of [[-2.57,-2],[2.66,4]]){
    box(iron,x,.007,z,.58,.012,.92,4);
    for(let j=0;j<11;j++)box(0x807d71,x,.018,z+j*.079-.39,.566,.015,.03,4);
  }
  for(let i=0;i<11;i++){
    const z=i*6-32;
    for(let j=0;j<12;j++){
      const y=k=>5.86+.025*(k-6)**2;
      rod(iron,[j*.84-5,y(j),z],[j*.84-4.16,y(j+1),z],.013);
    }
  }
  for(const z of [-23,18])block(1.86,z,2.09,4.74);
  return finish();
}
