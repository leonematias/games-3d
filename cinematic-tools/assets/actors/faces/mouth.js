import {surface,pigment,bell,mix,clamp} from './surface.js';
import {depth} from './sculpt.js';

export function mouth(group,p){
  const lips=pigment(p.lip,.54);
  lips.emissive.copy(lips.color).multiplyScalar(.24);
  const upper=surface(group,'upper_lip',48,8,lips);
  const lower=surface(group,'lower_lip',48,8,lips,true);
  const cavity=surface(group,'oral_cavity',48,5,pigment(0x3d1118));
  const teeth=surface(group,'enamel',48,3,pigment(0xffead0,.42),true);
  const tongue=surface(group,'tongue',48,3,pigment(0xb44f52,.4));
  const columns=Array.from({length:49},(_,i)=>{
    const u=i/24-1,arc=Math.max(0,1-u*u);
    return {u,arc};
  });
  return s=>{
    const jaw=clamp(s.jaw),width=24+3.2*s.spread-5.8*s.round;
    for(const col of columns){
      const {u,arc}=col,a=Math.abs(u);
      const smile=s.smile*1000;
      const y=-65+1.3*u*u+smile*(.05+1.24*u*u)+s.asymmetric*185*u+.52*bell(u/.3)-.44*bell((a-.41)/.25);
      const top=y+1.7*jaw*arc, bottom=y-(.58+10*jaw)*Math.pow(arc,.78);
      const z=depth(p,u*width,y)+.5+arc*(1.28+1.85*s.round)-1.06*jaw;
      Object.assign(col,{x:u*width,y,top,bottom,z});
    }
    for(const isLower of [false,true]){
      const lip=isLower?lower:upper;
      lip.plot((v,t,i)=>{
        const {u,x,z,top,bottom,arc}=columns[i];
        const cupid=1.35*bell((Math.abs(u)-.25)/.17)-.8*bell(u/.13);
        const h=(isLower?6.4:4.75+cupid)*p.fullness*Math.sqrt(arc);
        const shade=(isLower?1.21:.91)*(.89+.21*Math.sin(t*2.87))*
          (1-.21*Math.abs(u))*(.98+.036*Math.sin(u*36+t));
        return [x,(isLower?bottom:top)+(isLower?-1:1)*h*t,
          z+arc*(.31+1.35*Math.sin(t*3.14))-(isLower?6.7:5.6)*t*t,shade,shade*.9,shade*.91];
      });
    }
    cavity.plot((v,t,i)=>{
      const {x,top,bottom,z}=columns[i];
      return [x,mix(bottom,top,t),z-.12,.42];
    });
    teeth.obj.visible=jaw>.04;
    tongue.obj.visible=jaw>.11;
    if(teeth.obj.visible)teeth.plot((v,t,i)=>{
      const {x,u,top,bottom,z,arc}=columns[i];
      const edge=clamp(1.45-1.6*Math.abs(u));
      const teeth=Math.min(.53*(top-bottom),3.25*s.teeth)*edge;
      const shade=((p.finish?.69:.56)-(p.finish?.25:.12)*Math.pow(Math.cos(x*.4),10))*arc;
      return [x,top-teeth*t,z+.07,shade];
    });
    if(tongue.obj.visible)tongue.plot((v,t,i)=>{
      const {x,bottom,top,z,arc}=columns[i];
      return [x,bottom+(top-bottom)*(.13+.38*s.tongue)*t*arc,z+.06,.68*arc];
    });
  };
}
