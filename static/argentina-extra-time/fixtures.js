// Each restart uses the score just before the play. Home attacks the far goal.
// In the final Spain attacks that end while the reader plays Argentina's keeper.
import {nationById} from '../soccer/teams.js';
import {player} from '../messi-next-pass/match.js';

export const muteKey='argentina-extra-time-muted';
const colors={Algeria:'#157749',Austria:'#cc343e',Jordan:'#e4dfd2','Cabo Verde':'#2966a1',Egypt:'#c93d38',Switzerland:'#cb343d',England:'#eeeada'};
const shirts={'Messi':10,'Lo Celso':11,'Lautaro':22,'Medina':2,'Almada':16,'Lisandro':6,'Romero':13,'Montiel':4,'Fernández':24,'Álvarez':9,'Mac Allister':20,'De Paul':7,'González':15,'Yamal':19,'Torres':7,'Porro':2,'Williams':17,'Olmo':10};
function chance(opponent,minute,score,hero,partner,name,leo,runner,options={}){
  return {opponent,minute,score,hero,partner,name,leo,runner,home:'Argentina',color:colors[opponent],
    number:shirts[hero],partnerNumber:shirts[partner],...options};
}
function finalChance(minute,hero,partner,name,leo,runner,side,options={}){
  return chance('Argentina',minute,[0,0],hero,partner,name,leo,runner,{
    home:'Spain',opponentKit:nationById('argentina').kit,keeperKit:nationById('argentina').keeper,
    keeper:'E. Martínez',keeperShot:side,positions:{goro:[0,-28]},...options,
  });
}
export const fixtures=[
  [chance('Algeria','17′',[0,0],'Messi','De Paul','Turn into space',[-3,-14],[6,-6],{delivery:'pass'}),
   chance('Algeria','60′',[1,0],'Messi','Mac Allister','Chase the rebound',[2,-19],[-7,-16],{delivery:'savedShot'}),
   chance('Algeria','76′',[2,0],'Messi','González','Complete the hat-trick',[5,-17],[-7,-13],{delivery:'pass'})],
  [chance('Austria','38′',[0,0],'Messi','Medina','The untouched pass',[2,-17],[-12,-20],{delivery:'pass',cast:{kei:{name:'Almada',number:16}},positions:{kei:[-3,-18]}})],
  [chance('Jordan','19′',[0,0],'Lo Celso','Lautaro','Lo Celso’s free kick',[-5,-15],[8,-18]),
   chance('Jordan','31′',[1,0],'Lautaro','Lo Celso','Lautaro from the spot',[0,-18],[-8,-10],{penalty:true}),
   chance('Jordan','80′',[2,1],'Messi','Lautaro','Through the wall',[2,-15],[-7,-20],{positions:{kai:[.6,-21],riku:[2.4,-21]}})],
  [chance('Cabo Verde','29′',[0,0],'Messi','Lisandro','Over Vozinha',[-2,-19],[-8,-6],{delivery:'loft',chip:true,keeper:'Vozinha'}),
   chance('Cabo Verde','92′',[1,1],'Lisandro','Messi','Loose after the corner',[-4,-20],[-15,-26],{keeper:'Vozinha'}),
   chance('Cabo Verde','111′',[2,2],'Messi','Lisandro','The crowded corner',[17,-28],[-2,-22],{assist:true,keeper:'Vozinha',cast:{kai:{name:'Diney Borges'}},positions:{kai:[-1,-25]}})],
  [chance('Egypt','79′',[0,2],'Romero','Messi','Romero joins the attack',[1,-15],[10,-13],{delivery:'loft'})],
  [chance('Egypt','83′',[1,2],'Messi','Montiel','Find the equalizer',[1,-18],[10,-13],{delivery:'pass'}),
   chance('Egypt','90+2′',[2,2],'Fernández','Lautaro','Enzo arrives',[1,-21],[10,-16],{delivery:'loft'})],
  [chance('Switzerland','10′',[0,0],'Mac Allister','Messi','The opening header',[0,-21],[-17,-27],{delivery:'loft'}),
   chance('Switzerland','112′',[1,1],'Álvarez','Almada','Shoot from distance',[-9,-14],[-6,-11])],
  [chance('England','85′',[0,1],'Messi','Fernández','Square to Enzo',[12,-22],[1,-16],{assist:true}),
   chance('England','90+2′',[1,1],'Messi','Lautaro','Far-post winner',[6,-21],[-3,-23],{assist:true,cast:{kei:{name:'Mac Allister',number:20}},positions:{kei:[1,-17]}})],
  [finalChance('5′','Yamal','Olmo','Guard the near post',[7,-19],[4,-12],1),
   finalChance('67′','Torres','Yamal','Hold the middle',[0,-22],[10,-18],0),
   finalChance('90+′','Yamal','Torres','The late free kick',[-4,-15],[8,-19],-1)],
  [finalChance('106′','Torres','Williams','Face the winning shot',[1,-22],[-5,-24],1,{owner:'kei',cast:{kei:{name:'Porro',number:2}},positions:{goro:[0,-28],kei:[13,-19]}})]
];

// The choreography is shared with Watch replay. A cut loads the actual score
// and cast of the next possession before the ball moves again.
const cut=index=>({type:'cut',index});
const run=(x,z,actor='ren')=>({type:'run',x,z,actor});
const touch=(x,z)=>({type:'settle',actor:'ren',x,z});
const kick=(actor,x,z,height=.45,receiver,extra={})=>({type:'kick',actor,x,z,height,receiver,...extra});
const goal=(actor,x,extra={})=>kick(actor,x,-29.55,.65,undefined,extra);
const header=(actor,x)=>goal(actor,x,{contactHeight:1.75,endHeight:.35});
const incoming=(x,z,height=1.8)=>({type:'receive',actor:'jun',receiver:'ren',x,z,height});
const stop=(actor,x,height)=>kick(actor,x,-28,.5,'goro',{save:true,endHeight:height});
export const sequences=[
  [[incoming(-4,-16,.4),{type:'turn',actor:'ren',x:-2,z:-19},goal('ren',2.6)],
   [cut(1),kick('jun',0,-27,1,'goro'),kick('goro',2,-23,.7,'ren'),goal('ren',1)],
   [cut(2),incoming(5,-18,.4),goal('ren',-2.6,{bend:1.6})]],
  [[kick('jun',-3,-18,.15)], [run(-4,-19,'kei'),kick('post',2,-19,.1,'ren')], [goal('ren',-2.5,{bend:1.4})]],
  [[goal('ren',-2.9,{bend:1.5})],[cut(1),goal('ren',2.7)],[cut(2),goal('ren',1.55,{endHeight:.2})]],
  [[incoming(-2,-21),goal('ren',1.5,{height:3.15})],[cut(1),touch(-4,-22),goal('ren',-2.5,{endHeight:1.9})],
   [cut(2),kick('ren',-1,-25,2.5,'kai'),goal('kai',-2,{contactHeight:1.1})]],
  [[run(1,-20)],[incoming(1,-23,2.3)],[header('ren',-2.3)]],
  [[incoming(2,-21,.4),goal('ren',.8,{endHeight:2.0})],[cut(1),incoming(1,-23,2.4)],[header('ren',2.7)]],
  [[incoming(1,-24,2.8),header('ren',2.5)],[cut(1),touch(-8,-16)],[goal('ren',2.8,{bend:-1.9,endHeight:1.95})]],
  [[kick('ren',1,-16,.3,'jun'),goal('jun',-2.4,{endHeight:1.4})],
   [cut(1),kick('kei',3.62,-29,.5),kick('post',7,-24,.5,'ren')],
   [kick('ren',-3,-24,2.4,'jun'),goal('jun',-2.5)]],
  [[kick('jun',7,-19,.4,'ren'),stop('ren',2.4,.4)],
   [cut(1),incoming(0,-23,2.3),stop('ren',0,1.2)],
   [cut(2),stop('ren',-2.7,1.9)]],
  [[kick('kei',-5,-24,2.4,'jun',{endHeight:1.8})],
   [kick('jun',1,-23,.4,'ren',{contactHeight:1.8,endHeight:.8})],
   [goal('ren',2.6,{contactHeight:.8,endHeight:2.0})]]
];
// Misses are temporary. The room restores the last correct position after
// showing the consequence, so a mistimed run never costs an earlier decision.
export function alternative(id,match){
  const hero=player(match,'ren'), mate=player(match,'jun');
  switch(id){
    case 'back':case 'return':case 'layoff':return [kick('ren',-7,-8,.5,'kei')];
    case 'wide':case 'byline':return [run(15,-25)];
    case 'loft':return [kick('jun',4,-23,3.1,'kai')];
    case 'trap':return [kick('post',-3,-18,.2,'kei')];
    case 'square':case 'short':return [kick('ren',mate.x,mate.z,.4,'jun')];
    case 'feet':case 'ground':return [kick('jun',hero.x,-17,.1,'kai')];
    case 'wait':case 'settle':return [kick(match.ball.owner || 'jun',-3,-20,.5,'kai')];
    case 'retreat':return [run(0,-7)];
    case 'up':case 'over':case 'chip':return [kick('ren',0,-29,2.1,undefined,{endHeight:3.3})];
    case 'near':return [kick('ren',2,-24,1.3,'kai')];
    case 'highSave':case 'gamble':case 'stay':return [kick('ren',id==='gamble'?0:2.5,-28.9,.6,undefined,{missedDive:id==='highSave'?-1:id==='gamble'?1:0})];
    case 'attempt':return [stop('jun',0,1.5)];
    default:return [stop('ren',0,.5)];
  }
}

// Keeper practice uses the same screen-left/screen-right dive decision as
// Penalty Showdown, with an open-play shooter and the documented starting score.
export function keeperPractice(match,f){
  const keeper=player(match,'goro'), shooter=player(match,'ren'), ball=match.ball;
  const side=f.keeperShot, target=side*2.75, start={x:shooter.x,z:shooter.z};
  const cue=side===0?'straight down the middle':side>0?'toward screen right':'toward screen left';
  ball.owner='ren';ball.x=start.x;ball.z=start.z-.4;ball.y=.22;
  let time=0,choice=0,kicked=false;
  return {
    prompt:'You are Emiliano Martínez. The shot is coming '+cue+'. Use ← or → to dive, or hold the middle.',
    dive(dir){if(!choice){choice=dir;keeper.action={name:'dive',t:0,dur:1,dir};}},
    tick(dt){
      time+=dt;match.time+=dt;
      if(keeper.action)keeper.action.t=Math.min(.95,keeper.action.t+dt);
      keeper.x+=Math.sign(choice*2.8-keeper.x)*Math.min(Math.abs(choice*2.8-keeper.x),dt*6);
      if(time<1.75)return;
      if(!kicked){kicked=true;ball.owner=null;shooter.action={name:'kick',t:0,dur:.4};}
      const t=Math.min(1,(time-1.75)/.8);
      shooter.action.t=t;
      ball.x=start.x+(target-start.x)*t;ball.z=start.z+(-28.5-start.z)*t;
      ball.y=.25+Math.sin(t*Math.PI)*1.55+.6*t;
      if(t<1)return;
      const saved=Math.abs(target-keeper.x)<1.12;
      if(saved)ball.owner='goro';
      else {match.scoreHome++;ball.z=-29.7;}
      return {saved,message:saved?'Save! Martínez reaches the ball.':'Spain scores in your replay. Try the shot again.'};
    }
  };
}
