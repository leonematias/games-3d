import * as T from 'three';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
import {assembly,finish,paint,stencil} from '../finish.js';
import {bend} from './passengers.js';
import {removePersonalKit} from './field-gear.js';

const {coal,seal,iron,lip,plate,bone}=paint;
const V=T.Vector3,{PI,sin,cos}=Math;
const blue=new T.Color(.025,2.3,3.6),fire=new T.Color(4,.68,.08);
export function pivot(parent,x=0,y=0,z=0){
  const g=new T.Group();parent.add(g);g.position.set(x,y,z);return g;
}

export function marine(parent,s,pose='idle'){
  const model=clone(s.mixer.getRoot()),root=pivot(parent);
  root.add(model);
  const mixer=new T.AnimationMixer(model);
  model.getObjectByName('equip_energy_rifle').visible=pose!=='idle';
  mixer.clipAction(s.animations.find(a=>a.name===pose)).play();
  mixer.update(s.index*.19);
  const bone=name=>model.getObjectByName('mixamorig'+name);
  function seat(t){
    mixer.setTime(t);
    for(const side of ['Left','Right']){
      const dir=side==='Left'?1:-1;
      const aim=(a,b,x,y,z)=>bend(bone(side+a),bone(side+b),new V(dir*x,y,z).applyQuaternion(root.getWorldQuaternion(new T.Quaternion())));
      aim('UpLeg','Leg',.2,-.18,1);aim('Leg','Foot',0,-1,.07);
      aim('Foot','ToeBase',0,-.28,1);
      aim('Arm','ForeArm',.32,-1,.15);aim('ForeArm','Hand',-.14,.12,1);
    }
  }
  return {root,mixer,bone,seat};
}

// Both Atlas frames use the same hip sockets, ejection rails and armour mounts.
export function walker(stage,g,s,reed){
  const mat=finish(g.environment),build=(parent,fn)=>{
    const a=assembly(mat,1.05);fn(a);const mesh=a.done();parent.add(mesh);return mesh;
  };
  const hull=reed?0xd25623:0x34465b,trim=reed?0xff9138:0x647994,id=reed?'02':'01',light=reed?fire:blue;
  const root=pivot(stage),hip=pivot(root,0,2.48),body=pivot(hip,0,.31);
  const core=mat.lit.clone();core.color.setScalar(.015);
  const tubes=(a,points,r,color,material)=>a.add(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>new V(...p))),14,r,9,false),color,0,0,0,undefined,material);
  const sides=[-1,1],legs=[],arms=[],plates=[],stacks=[];
  build(hip,a=>{
    a.drum(iron,0,0,0,.49,1.66,'x',10);
    a.box(hull,0,0,.26,.84,.74,.71,.14,[.15,0,0]);
    a.drum(seal,0,.37,0,.68,.36,'y',12);
    for(let i=0;i<4;i++)a.drum(i%2?iron:plate,0,.24+i*.086,0,.72,.045,'y');
    for(const d of sides){
      a.box(coal,d*.62,.04,.34,.38,.51,.52,.061);
      a.box(hull,d*.62,.14,.58,.33,.35,.14,.05,[.34,0,0]);
    }
  });
  for(const d of sides){
    const thigh=pivot(hip,.87*d),shin=pivot(thigh,0,-1.12),foot=pivot(shin,0,-1.18);
    legs.push({d,thigh,shin,foot});
    build(thigh,a=>{
      a.drum(seal,0,0,0,.46,.76,'x',12);
      a.drum(plate,d*.405,0,0,.33,.1,'x',10);
      a.drum(coal,d*.47,0,0,.22,.068,'x',10);
      a.box(iron,0,-.53,0,.61,.82,.63,.12);
      a.box(hull,0,-.49,-.2,.83,.72,.69,.11,[-.19,0,0]);
      for(const k of sides){
        a.drum(lip,k*.21,-.59,.32,.091,.88,'y');
        a.drum(seal,k*.21,-.77,.32,.132,.58,'y');
      }
      a.box(trim,d*.407,-.56,-.22,.05,.12,.46,.015);
    });
    build(shin,a=>{
      a.drum(coal,0,0,0,.38,.87,'x');
      for(const [r,x,c] of [[.3,.46,iron],[.21,.5,seal],[.16,.54,plate]])a.drum(c,d*x,0,0,r,.08,'x',10);
      a.box(iron,0,-.67,0,.62,1.06,.52,.09);
      a.box(hull,0,-.49,-.12,1.022,.94,.78,.105,[.12,0,0]);
      a.box(hull,0,-.03,-.39,.67,.57,.3,.07,[-.21,0,0]);
      a.box(coal,0,-.46,.29,.91,.51,.28,.065);
      a.box(hull,0,-.35,.424,.896,.46,.17,.045);
      for(const k of sides){
        a.box(trim,k*.406,-.49,.416,.147,.53,.21,.035);
        a.drum(lip,k*.318,-.33,.516,.044,.03,'z',6);
      }
      a.box(iron,0,-1.042,.237,.751,.228,.4,.043);
      for(const k of sides){
        a.drum(lip,k*.186,-.8,.31,.099,.74,'y');
        for(const y of [-.6,-1.04])a.drum(iron,k*.186,y,.31,.133,.17,'y');
        a.box(hull,k*.407,-.54,.25,.18,.59,.4,.041);
      }
      for(let j=0;j<4;j++)a.box(seal,d*.459,-.31-j*.085,-.2,.032,.043,.29,0,[.2,0,0]);
    });
    build(foot,a=>{
      a.drum(iron,0,0,0,.265,.8,'x');
      a.box(seal,0,-.24,-.09,1.03,.26,1.41,.07);
      a.box(hull,0,-.068,-.02,.94,.31,1.05,.08);
      for(const k of sides){
        a.box(iron,.26*k,-.137,-.58,.47,.33,.67,.06,[-.26,0,0]);
        a.box(coal,.28*k,-.088,.53,.43,.295,.44,.05);
        for(let i=0;i<5;i++)a.box(iron,k*.51,-.267,.41-i*.26,.08,.19,.145,.016);
      }
    });
  }

  const frame=build(body,a=>{
    a.box(coal,0,1.37,.14,2.16,1.96,1.17,.31);
    a.box(iron,0,1.98,-.17,1.87,.66,1.41,.21);
    // Open footwell. The tray slides over this sill with the seat.
    a.box(hull,0,.364,-.38,1.97,.272,2.12,.083);
    a.box(iron,0,.388,-1.366,1.416,.249,.586,.056);
    a.box(seal,0,1.36,-.289,1.24,1.736,.461,.087);
    a.box(hull,0,2.28,-.41,1.45,.26,1.19,.09);
    a.box(iron,0,1.45,.89,1.21,1.69,.53,.15);
    a.drum(light,0,1.5,1.118,.325,1.06,'y',12,.325,core);
    for(let i=-2;i<=2;i++)a.drum(iron,i*.118,1.5,1.463-Math.abs(i)*.034,.016,1.2,'y',7);
    for(let i=0;i<5;i++)a.drum(i===0||i===4?iron:coal,0,.947+i*.273,1.118,.447,.074,'y',12);
    for(const d of sides){
      a.box(hull,d*.878,1.51,-.48,.58,1.44,1.19,.11,[.19,d*-.12,0]);
      a.box(iron,d*.74,1.47,-1.017,.14,1.27,.21,.035,[.26,0,0]);
      a.box(trim,d*.94,.84,-1.058,.39,.33,.31,.06);
      a.box(light,d*.94,.91,-1.22,.26,.071,.03,0,undefined,core);
      a.drum(plate,d*.323,1.49,1.434,.036,1.22,'y',8);
      a.box(hull,d*.853,1.34,.697,.59,1.59,.54,.116);
      for(let j=0;j<7;j++)a.box(seal,d*.853,1.59+j*.065,.975,.37,.04,.08,.01);
      const path=[[.89,1.09,.948],[.94,.84,1.133],[.76,.56,1.24],[.42,.48,1.23],[.32,.63,1.03]].map(([x,y,z])=>[d*x,y,z]);
      tubes(a,path,.101,iron);tubes(a,path.slice(1,-1),.11,light,core);
      for(const [x,y,z] of [path[0],path[4]])a.drum(iron,x,y,z,.175,.26);
      for(let k=0;k<3;k++)tubes(a,[[d*(.63+k*.079),1.56,1],[d*(.62+k*.076),1.29,1.15],[d*.48,.83,1.03]],.044,coal);
      a.box(seal,d*.85,2.244,.589,.57,.53,1.06,.07,[-.22,0,0]);
      for(let j=0;j<5;j++){
        a.box(plate,d*.85,2.14+.094*j,1.108+j*.022,.55,.036,.19,.008);
        a.box(fire,d*.85,2.185+.094*j,1.112+j*.022,.436,.048,.039,0,undefined,core);
      }
      stacks.push(pivot(body,d*.85,2.37,1.22));
    }
  });
  stencil(frame,reed?'DESTROYER':'STORMBREAKER',1.01,.115,0,2.237,1.01);
  const seat=pivot(body,0,.524,-.858),pilot=marine(seat,s);
  if(!reed)removePersonalKit(pilot.root);
  pilot.root.rotation.y=PI;pilot.root.position.y=-.23;
  build(seat,a=>{
    a.box(iron,0,1,.279,.78,1.31,.21,.074);
    a.box(seal,0,.56,-.01,.84,.21,.62,.056);
    a.box(iron,0,.06,-.407,.88,.134,.96,.034);
    for(const d of sides){
      a.box(seal,d*.197,.138,-.543,.285,.032,.539,.012);
      a.box(iron,d*.425,.249,-.544,.055,.33,.66,.018);
    }
    for(const d of sides){
      a.box(plate,.423*d,1,.21,.078,1.39,.17,.024);
      a.box(coal,.41*d,.79,-.077,.165,.17,.75,.053);
      a.box(trim,.426*d,.918,-.402,.11,.23,.135,.03);
    }
  });
  const canopy=pivot(body,0,2.205,-.94);
  const glass=new T.MeshPhysicalMaterial({color:reed?0xbf6232:0x347083,roughness:.18,metalness:.34,transparent:true,opacity:.44,envMap:g.environment,emissive:reed?0x53240b:0x04232d});
  build(canopy,a=>{
    a.box(0xffffff,0,-.62,-.398,1.362,1.28,.58,.22,[.34,0,0],glass);
    for(const k of [-1,0,1])a.box(iron,k*.602,-.62,-.64,k?.116:.045,1.45,.129,.023,[.34,0,0]);
    // The chin clears the toes along the entire hinge arc and wraps
    // underneath the extended tray when the cockpit is sealed.
    a.box(hull,0,-1.451,-1.013,1.55,.85,.257,.067,[.12,0,0]);
    a.box(iron,0,-1.83,-.763,1.461,.163,.777,.048);
    for(const d of sides)a.box(hull,d*.676,-1.43,-.652,.158,.805,.82,.059);
    a.box(trim,0,-.04,-.25,1.47,.14,.57,.038);
    for(let i=0;i<8;i++)a.box(seal,(i-3.5)*.105,-1.39,-1.147,.071,.31,.044);
  });

  let nozzle,rotor;
  for(const d of sides){
    const arm=pivot(body,1.63*d,1.646,0),elbow=pivot(arm,0,-1.054),gun=pivot(elbow);
    arms.push({d,arm,elbow,gun});
    const plateGroup=pivot(arm,.15*d,.129,0);
    plates.push(plateGroup);
    const pad=build(plateGroup,a=>{
      a.box(iron,0,0,0,1.11,.91,1.417,.146,[0,0,-d*.31]);
      a.box(hull,0,.171,0,1.26,.85,1.56,.124,[0,0,-d*.31]);
      a.box(hull,d*.559,-.133,0,.276,.84,1.33,.062,[0,0,-d*.31]);
      for(const z of [-.779,.779]){
        a.box(trim,0,.382,z,.983,.102,.068,.02,[0,0,-d*.31]);
        for(const k of sides)a.drum(lip,k*.47,-.142-.145*k*d,z,.045,.086,'z',6);
      }
      if(reed){
        a.box(iron,0,.724,.214,.974,.558,1.372,.077,[-.22,0,0]);
        for(let j=0;j<4;j++)for(const y of [.526,.744])a.drum(seal,(j-1.5)*.217,y,-.479,.09,.084);
      }
    });
    for(const z of sides)stencil(pad,id,.68,.52,0,.021,z*.801,[0,z<0?PI:0,-d*z*.31]);
    stencil(pad,id,.728,.491,d*.705,-.169,0,[0,d*PI/2,-.31]);
    build(arm,a=>{
      a.drum(iron,0,-.593,0,.307,.842,'y',10);
      for(let j=0;j<5;j++)a.drum(j===2?trim:coal,0,-.408-j*.106,0,.362,.07,'y',10);
      a.drum(lip,.215*d,-.66,.222,.095,.769,'y');
      a.drum(coal,0,-1.049,0,.31,.81,'x',10);
      a.drum(plate,.414*d,-1.049,0,.211,.093,'x',10);
    });
    // Tools lie along local -Z. The elbow can raise a hanging forearm to horizontal.
    build(gun,a=>{
      a.drum(iron,0,0,-.552,.413,1.047,'z',10);
      for(const z of [-.26,-.93])a.drum(seal,0,0,z,.467,.125,'z',10);
      a.box(hull,0,.322,-.632,.764,.346,.924,.072);
      for(const k of sides){
        a.box(hull,k*.376,0,-.634,.219,.616,.805,.057);
        a.box(trim,k*.481,0,-.583,.028,.094,.529,.009);
      }
      if(d<0){
        for(let i=0;i<2;i++)for(const k of sides)a.box(bone,k*.124,.505,-.442-i*.285,.297,.022,.088,0,[0,-k*.51,0]);
        a.drum(coal,0,0,-1.174,.31,.498);
        for(let j=0;j<4;j++){
          a.box(iron,(j-1.5)*.167,.046,-1.41,.154,.4,.397,.051);
          a.box(coal,(j-1.5)*.167,-.126,-1.547,.154,.28,.22,.039);
        }
        a.box(iron,.31,-.22,-1.28,.216,.21,.427,.04);
      }else if(!reed){
        a.drum(blue,0,0,-1.09,.346,.14,'z',12,.346,core);
        for(const k of sides){
          const path=[[0,k*.191,-1.09],[0,k*.366,-1.41],[0,k*.307,-1.84],[0,k*.148,-1.958]];
          tubes(a,path,.149,iron);
          tubes(a,path.map(([x,y,z])=>[x,y-k*.108,z-.03]),.069,blue,core);
          a.drum(plate,0,k*.347,-1.497,.172,.404,'z',8);
          a.drum(blue,0,k*.347,-1.514,.175,.071,'z',8,.175,core);
        }
        for(let i=0;i<3;i++)a.box(blue,.486,.128,-.431-i*.15,.04,.137,.061,0,undefined,core);
      }
    });
    if(d>0){
      if(reed){
        rotor=pivot(gun);
        build(rotor,a=>{
          for(const z of [-1.18,-1.81,-2.348])a.drum(iron,0,0,z,.347,.157);
          for(let j=0;j<6;j++){
            const x=cos(j*PI/3)*.216,y=sin(j*PI/3)*.216;
            a.drum(coal,x,y,-1.758,.095,1.607);
            a.drum(plate,x,y,-2.51,.104,.152);
            a.drum(seal,x,y,-2.59,.079,.016);
          }
        });
      }
      nozzle=pivot(gun,0,0,reed?-2.61:-1.935);
    }
  }
  let phase=0;
  function move(dt,time,{speed=0,lateral=0,advance=1,crouch=0,aim=0,kick=0,hit=0,tilt=0,energy=1,damage=0,onPlant}={}){
    const prevPhase=phase;
    phase+=dt*speed*1.3;
    const moving=Math.min(1,Math.abs(speed)*.6);
    hip.position.y=2.32-.58*crouch-.104*moving*Math.abs(sin(phase));
    hip.rotation.y=.098*sin(phase)*moving;
    body.rotation.set(-.052-.122*moving+.143*kick+hit,-hip.rotation.y+.062*sin(time*1.8),tilt-.053*cos(phase)*moving);
    body.position.y=.31+.017*sin(time*2.64);
    for(const {thigh,shin,foot,d} of legs){
      const lift=Math.max(0,d*cos(phase))*moving*.43;
      const stride=d*sin(phase)*moving;
      const y=hip.position.y-.373-lift,z=.05-stride*advance+.274*d*(1-moving);
      thigh.rotation.z=d*.213+stride*lateral*.34;
      const reach=y/Math.cos(thigh.rotation.z);
      const angle=Math.acos(T.MathUtils.clamp((reach**2+z*z-1.12**2-1.18**2)/(2*1.12*1.18),-1,1));
      thigh.rotation.x=Math.atan2(-z,reach)+Math.atan2(1.18*sin(angle),1.12+1.18*cos(angle));
      shin.rotation.x=-angle;foot.rotation.set(angle-thigh.rotation.x,0,-thigh.rotation.z);
      if(onPlant&&moving>.4&&d*cos(prevPhase)>0&&d*cos(phase)<=0){
        onPlant(foot.getWorldPosition(new V()).setY(0));
      }
    }
    for(const {d,arm,elbow} of arms){
      arm.rotation.z=(d<0?.42:.57)*d;
      arm.rotation.x=d<0?.23+.26*sin(phase)*moving:.18-.26*kick;
      elbow.rotation.x=d<0?-.985:aim-arm.rotation.x+.107*kick;
      elbow.rotation.y=d<0?0:reed?-.39:0;
    }
    if(rotor)rotor.rotation.z+=dt*(kick?41:1);
    core.color.setScalar(.027+energy*(.513+.137*sin(time*9)));
    plates[0].rotation.z=damage*.42+.55;plates[1].rotation.z=-.64;plates[0].position.y=.129-.436*damage;
    plates[0].visible=damage<.93;
  }
  return {root,body,hip,seat,canopy,nozzle,pilot,move,stacks,plates};
}
