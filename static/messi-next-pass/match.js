import { GRAVITY, PITCH, createMatch, placeDribble, launchPass, releaseShot, segmentBlocked, yawToward, stepMatch } from '../soccer/logic.js';
import { createPenalties, stepPenalties } from '../soccer/penalties.js';
import { nationById } from '../soccer/teams.js';

const colors = {'Switzerland':'#cb3237','South Korea':'#ce3549','Nigeria':'#237741','Croatia':'#c63541',
  'France':'#203c87','Algeria':'#176d48','Serbia and Montenegro':'#263e83','Albacete':'#edeadf'};
const strip = (shirt, stripe, shorts='#263044') => ({shirt,stripe,pattern:stripe?'stripes':'plain',
  short:shorts,sock:shirt,boot:'#20242b',ink:'#192635'});
export const player = (m,id) => m.players.find(p=>p.id===id);

export function startMatch(cup,f,page,live=false) {
  const argentina = f.home==='Argentina' || (!f.home && (page===3 || page>=5));
  const homeKit = f.home ? nationById(f.home.toLowerCase()).kit : argentina ? nationById('argentina').kit : page===0 ? strip('#c33a37','#242329') : strip('#193e79','#9e314b');
  const awayKit = f.opponentKit || strip(f.color || colors[f.opponent] || '#edbe68');
  const roster={homeName:f.home || (argentina?'Argentina':page===0?'Rosario':'Barcelona'),awayName:f.opponent,
    ren:{name:f.hero || 'Messi',number:f.number ?? (page===3?19:page===2?30:10),kit:homeKit},
    jun:{name:f.partner||'Teammate',number:f.partnerNumber ?? ({Rodrigo:7,Ronaldinho:10,Crespo:9,Tevez:11,'Higuaín':9,'Álvarez':9,'Mac Allister':20})[f.partner]??7,kit:homeKit,hair:'brown'},kei:{name:'Teammate',kit:homeKit,hair:'black'},
    kai:{name:'Marker',kit:awayKit,hair:'brown'},riku:{name:'Defender',kit:awayKit},daichi:{name:'Defender',kit:awayKit,hair:'brown'},
    goro:{name:f.keeper || 'Goalkeeper',kit:f.keeperKit || 'yellow',hair:'black'},tetsu:{name:'Keeper',kit:'black',hair:'brown'}};
  for(const [id,description] of Object.entries(f.cast || {}))Object.assign(roster[id],description);
  const penaltyMode=f.penalty && (live || !f.home);
  const m=penaltyMode ? createPenalties(cup,roster,2022,true) : createMatch({...cup,challenge:true,firstTo:Infinity},page+10,roster);
  [m.scoreHome,m.scoreAway]=f.score;
  if(penaltyMode) return m;
  m.phase='play';
  const [x,z]=f.leo;
  const incoming=f.delivery==='loft'||f.delivery==='pass';
  const positions={ren:f.leo,jun:f.runner,kei:[-11,-9],kai:incoming?[x+4,z+2]:[x+2,z-4],riku:[-10,-20],daichi:[13,-8]};
  Object.assign(positions,f.positions);
  if(f.chip)positions.goro=[-.8,-24];
  for(const p of m.players){
    if(positions[p.id]) [p.x,p.z]=positions[p.id];
    p.yaw = p.team==='home'?yawToward(p,{x:0,z:-29}):Math.PI;
  }
  const leo=player(m,'ren'),mate=player(m,'jun');
  const owner=player(m,f.owner || (f.delivery==='loft'||f.delivery==='pass'?'jun':'ren'));
  m.ball.owner=owner.id;placeDribble(m,owner);
  if(live && ['pass','loft'].includes(f.delivery)){
    launchPass(m,mate,{x:leo.x,z:leo.z-1.1},'ren');
    if(f.delivery==='loft'){
      const t=Math.hypot(m.ball.x-leo.x,m.ball.z-leo.z+1.1)/20.5;
      m.ball.vy=7*t+.4;
    }
  } else if(live && f.delivery==='savedShot'){
    // Enter just as the save rebounds off the goalkeeper into Messi's path.
    const keeper=player(m,'goro');
    launchPass(m,keeper,{x,z:z-1},null);
    m.ball.vx*=.6;m.ball.vz*=.6;m.ball.vy=2;m.ball.kind='loose';m.ball.grace=.3;
  }
  return m;
}

export function advanceLive(m,f,input,dt) {
  if(f.penalty) stepPenalties(m,input,dt);
  else {
    // In the book's assist fixtures, the arriving runner finishes first time.
    // The pass must actually reach him through the shared interception rules.
    const mate=player(m,'jun');
    if(f.assist && m.ball.owner==='jun' && mate.passFrom==='ren' && mate.z < -13){
      mate.holdPass=0;mate.passFrom=null;
      mate.yaw=yawToward(mate,{x:mate.x>0?-2.6:2.6,z:-29});
      releaseFinish(m,mate);
    }
    if(f.reboundFinish && m.postRebound && m.ball.owner==='jun'){
      mate.yaw=yawToward(mate,{x:0,z:-29});releaseFinish(m,mate);m.postRebound=false;
    }
    const before=m.stats.shots;
    stepMatch(m,input,dt);
    const b=m.ball;
    if(m.stats.shots>before && b.from==='ren' && !b.owner && b.vz < -3){
      const flight=(-PITCH.halfL-b.z)/b.vz;
      const crossX=b.x+b.vx*flight;
      if(f.chip && Math.abs(crossX)<PITCH.goalHalf){
        // Clear an advancing keeper and drop under the bar. Steering and
        // release power still determine whether the shot is on target.
        b.vy=(1.05-b.y)/flight+GRAVITY*flight/2;
      }
      if(f.reboundFinish && crossX>0 && crossX<PITCH.goalHalf+1){
        b.vx=(PITCH.goalHalf-b.x)/flight;b.ax=0;
        m.towardPost=true;
      }
    }
    if(f.reboundFinish && m.towardPost){
      if(b.owner||m.phase!=='play'||b.vz>=0)m.towardPost=false;
      else if(b.z < -28 && b.x>2.8){
        const post={id:'post',x:PITCH.goalHalf,z:-28.9};
        launchPass(m,post,mate,'jun');m.postRebound=true;m.towardPost=false;
      }
    }
  }
}
function releaseFinish(m,mate){
  releaseShot(m,mate,.85,0);
  const goal={x:mate.x>0?-2.6:2.6,z:-29};
  const defenders=m.players.filter(p=>p.team==='away' && !p.keeper);
  // Reward creating the clear far-post finish described in the passage.
  // Defenders can still cut out the pass or block the shot in flight.
  if(!segmentBlocked(mate,goal,defenders,1.1))m.ball.beaten=true;
  mate.action={name:'kick',t:0,dur:.34};
}
