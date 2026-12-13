// Each possession starts at the score immediately before its historical goal.
// Coordinates use Soccer Player's reduced pitch, with Argentina attacking -Z.
const chance = (name, opponent, minute, score, leo, runner, options = {}) => ({
  name, opponent, minute, score, leo, runner, ...options
});
export const fixtures = [
  [chance('The neighborhood game', 'Neighborhood XI', 'Practice', [0,0], [-6,-5], [7,-16], {partner:'Rodrigo', target:'pass'})],
  [chance('The academy one-two', 'Training side', 'Practice', [0,0], [2,-8], [-8,-14], {owner:'jun', target:'oneTwo'})],
  [chance('Ronaldinho’s pass', 'Albacete', 'Stoppage time', [1,0], [-2,-15], [-8,-10], {partner:'Ronaldinho', delivery:'loft', chip:true})],
  [chance('Find Crespo', 'Serbia and Montenegro', '78′', [3,0], [-8,-18], [3,-21], {partner:'Crespo', assist:true}),
   chance('Meet Tevez’s pass', 'Serbia and Montenegro', '88′', [5,0], [6,-17], [-3,-14], {partner:'Tevez', delivery:'pass'})],
  [chance('The Barcelona one-two', 'Training side', 'Practice', [0,0], [-4,-9], [8,-16], {target:'oneTwo'})],
  [chance('Follow the rebound', 'South Korea', '76′', [2,1], [-8,-19], [3,-23], {partner:'Higuaín', delivery:'savedShot', reboundFinish:true})],
  [chance('Find Di María', 'Switzerland', '118′', [0,0], [-3,-9], [9,-16], {partner:'Di María', assist:true})],
  [chance('Control the long pass', 'Nigeria', '14′', [0,0], [5,-14], [-5,1], {partner:'Banega', delivery:'loft'})],
  [chance('The cutback', 'Croatia', '69′', [2,0], [12,-18], [2,-19], {partner:'Álvarez', assist:true}),
   chance('Messi’s shootout kick', 'France', 'Shootout', [3,3], [0,-19], [10,0], {penalty:true})],
  [chance('Turn the marker', 'Algeria', '17′', [0,0], [-4,-14], [9,-12]),
   chance('Mac Allister’s rebound', 'Algeria', '60′', [1,0], [2,-19], [-7,-16], {partner:'Mac Allister', delivery:'savedShot'}),
   chance('Complete the hat-trick', 'Algeria', '76′', [2,0], [5,-17], [-6,-12])]
];

// A guided beat specifies the ball's route and the people involved. Consecutive
// beats carry their positions forward unless the story cuts to another fixture.
const run = (x,z,actor='ren') => ({type:'run',x,z,actor});
const kick = (x,z,height=.6, actor='ren', receiver) => ({type:'kick',x,z,height,actor,receiver});
const catchBall = (x,z,height=1.7) => ({type:'receive',x,z,height,actor:'jun',receiver:'ren'});
const turn = (x,z) => ({type:'turn',x,z,actor:'ren'});
const settle = (x,z) => ({type:'settle',x,z,actor:'ren'});
const goal = (x=2,height=.6,actor='ren') => kick(x,-29.55,height,actor);
const curler = x => ({...goal(x,1.35),bend:x>0?-1.7:1.7});
const cut = index => ({type:'cut',index});
export const sequences = [
  [[run(-12,-9)],[settle(-12,-13)],[kick(5,-20,.45,'ren','jun')]],
  [[run(7,-12)],[catchBall(7,-13,.8),settle(7,-14)],[kick(-3,-20,.5,'ren','jun')]],
  [[run(-2,-17)],[catchBall(-2,-21,2.5)],[goal(-1,3.5)]],
  [[kick(2,-24,.5,'ren','jun'),goal(1,.55,'jun')],[cut(1),run(6,-21)],[catchBall(6,-22,.7),goal(1.8)]],
  [[run(0,-13)],[kick(8,-18,.45,'ren','jun')],[run(2,-21),catchBall(2,-22,.5)]],
  [[kick(-1.6,-27,.8),kick(-6,-24,.7,'goro','ren')],[run(-6,-24),kick(3.6,-29,.7)],[kick(2,-26,.4,'post','jun'),goal(1.4,.4,'jun')]],
  [[run(1,-16)],[kick(8,-21,.5,'ren','jun')],[goal(-2.8,.65,'jun')]],
  [[run(7,-18)],[{...catchBall(7,-20,3),thigh:true},{...settle(7,-22),leftBoot:true}],[goal(-2.7)]],
  [[turn(10,-25)],[kick(2,-22,.45,'ren','jun'),goal(-2,.7,'jun')],[cut(1),goal(-1.2,.4)]],
  [[turn(-2,-18),curler(2.7)],[cut(1),kick(0,-27,1,'jun'),kick(2,-24,.7,'goro','ren'),goal(1,.4)],[cut(2),curler(-2.6)]]
];
export function alternative(id, match) {
  const leo = match.players[0], {x,z} = leo;
  switch(id){
    case 'near': case 'low': case 'shoot': return [kick(0,-27,.4,'ren','goro')];
    case 'long': return [kick(Math.min(x+3,18),Math.max(z-9,-28),1.1)];
    case 'leftPass': case 'backpass': case 'feet': return [kick(id==='feet'?4:-8,z+2,.6,'ren',id==='feet'?'jun':'kei')];
    case 'early': return [run(x,Math.max(-27,match.players.find(p=>p.id==='kai').z-1))];
    case 'straight': case 'middle': case 'carry': return [run(0,Math.max(-27,z-4))];
    case 'right': case 'wide': return [run(Math.min(17,x+5),z)];
    case 'switch': return [settle(x-2,z)];
    case 'square': return [kick(8,z,.45,'ren','jun')];
    case 'last': return [run(0,-6)];
    case 'back': return [run(x,z+4)];
    default: return [{type:'hold',actor:'ren',x,z}];
  }
}
