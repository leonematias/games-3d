import {idleInput} from '../soccer/logic.js';
import * as messiBook from './fixtures.js';
import {advanceLive,startMatch,player} from './match.js';
import {action} from './choreography.js';
import {pitch} from './pitch.js';
import {pitchAudio,guidedCue} from './audio.js';

const $=id=>document.getElementById(id);
const copy=m=>structuredClone({...m,rng:null});
function snapshot(match){return {...copy(match),rng:match.rng};}
const codes=new Set(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyW','KeyA','KeyS','KeyD','Space','KeyC','KeyX','KeyV']);

export function room({step,decide,notice,availability}, book=messiBook){
  const {fixtures,sequences,alternative}=book;
  let keeperDrill;
  const field=$('room'),canvas=field.querySelector('canvas'),guidePanel=field.querySelector('.guide-panel');
  const livePanel=field.querySelector('.live-panel'),keys=new Set();
  let edges=idleInput(), page,index=0,fixtureIndex=0,match,view,cup,mode='guide',guidedState;
  let loadingMessage='Preparing the pitch…';
  let queue=[],segment,elapsed=0,after,delay=0,attempt=0,paused=false,finished=false,dirty=true;
  let passed=false;
  let grassReady=0;
  let last=performance.now(), replayEnd=0,history=[],recordTime=0;
  const audio=pitchAudio($('pitch-sound'),book.muteKey);
  const startAudio=()=>audio.start(index,page.ground);
  let currentMove;
  const current=()=>fixtures[index][fixtureIndex];
  const option=$('possession'),play=$('play'),watch=$('watch'),back=$('guide'),pause=$('pause');
  function setMode(next){
    keeperDrill=null;
    if($('keeper-pad'))$('keeper-pad').hidden=true;
    audio.reset();
    mode=field.dataset.mode=next;
    const guide=next==='guide';
    guidePanel.hidden=!guide;livePanel.hidden=guide;
    livePanel.querySelector('.pad').hidden=next!=='live';
    livePanel.querySelector('.keys').hidden=next!=='live';
    $('power').hidden=next!=='live';
    back.hidden=guide;pause.hidden=guide;pause.textContent='Pause';
    option.hidden=fixtures[index].length===1||next==='watch';
    play.textContent=next==='live'?'Retry this moment':'Play the moment';
    watch.textContent='Watch replay';
    clearInput();paused=false;finished=false;dirty=true;replayEnd=0;
  }
  function clearInput(){keys.clear();edges=idleInput();}
  function stopSequence(){queue=[];segment=null;after=null;delay=0;}
  function kickoff(i,live=false){
    fixtureIndex=i;option.value=String(i);match=startMatch(cup,current(),index,live);
    view.setup(match,index,page.ground);updateBoard();view.draw(match,0,live,true);
    history=[];recordTime=0;replayEnd=0;dirty=true;
  }
  function updateBoard(){
    const f=current();$('fixture').textContent=f.minute+' · '+f.name;
    $('power').value=0;
    $('score').textContent=match.homeName+'  '+match.scoreHome+' – '+match.scoreAway+'  '+f.opponent;
    if(match.penalty && !f.home)$('score').textContent='Argentina 3 – 3 France · Shootout';
  }
  function restoreGuide(){
    stopSequence();setMode('guide');fixtureIndex=guidedState.index;option.value=String(fixtureIndex);
    match=snapshot(guidedState.match);view.setup(match,index,page.ground);updateBoard();view.draw(match,0,false,true);
  }
  function leaveGuide(){stopSequence();}
  function startLive(){
    const i=Number(option.value);leaveGuide();setMode('live');kickoff(i,true);attempt=0;passed=false;
    startAudio();
    const f=current();
    audio.cue(f.delivery==='savedShot'?'save':f.delivery?'pass':'whistle');
    $('live-status').textContent=f.penalty?'Aim with Left or Right. Hold Shoot, then release.':
      f.target==='pass'?'Find Rodrigo with a pass.':f.target==='oneTwo'?'Pass to a teammate, then sprint or call for the return.':
      f.reboundFinish?'Chase the save and shoot toward the far post for Higuaín.':f.assist?'Find '+f.partner+' for a finish inside the box.':f.delivery==='savedShot'?'Reach the loose rebound and score.':
      f.delivery?'Meet the incoming ball and score.':'Play the possession and score.';
    if(f.home)$('live-status').prepend('You are '+f.hero+'. ');
    if(f.keeperShot !== undefined){
      keeperDrill=book.keeperPractice(match,f);
      $('live-status').textContent=keeperDrill.prompt;
      livePanel.querySelector('.pad').hidden=true;
      livePanel.querySelector('.keys').hidden=true;
      $('power').hidden=true;$('keeper-pad').hidden=false;
    }
    canvas.focus({preventScroll:true});
  }
  function animate(moves,done){queue=[...moves];segment=null;after=done;delay=0;}
  function startWatch(){
    leaveGuide();setMode('watch');kickoff(0);startAudio();audio.cue('whistle');let beat=0;
    function nextBeat(){
      if(beat===page.steps.length){finished=true;audio.finish();pause.hidden=true;$('live-status').textContent=page.result;return;}
      const s=page.steps[beat];$('live-status').textContent=s.choices.find(c=>c.id===s.answer).label;
      animate(sequences[index][beat++],nextBeat);
    }
    nextBeat();
  }
  function reset(p,n){
    stopSequence();page=p;index=n;fixtureIndex=0;guidedState=null;
    $('place').textContent=page.scene;
    $('art').alt=page.scene+' · illustrated chapter scene';
    $('history').textContent= page.history ?? (n===0||n===1||n===4?'The practice is imagined. The biographical details come from the accounts below.':
      'The score and sequence come from the match record. Player positions and the four-a-side pitch are adapted for play.');
    if($('round')){ $('round').textContent=p.round; $('full-time').textContent=p.record; $('full-time').title='Final match result'; }
    $('sources').replaceChildren(...p.sources.map(([name,url])=>{const a=document.createElement('a');a.href=url;a.target='_blank';a.rel='noopener';a.textContent=name;return a;}));
    option.replaceChildren(...fixtures[n].map((f,i)=>new Option(f.name,i)));
    setMode('guide');
    if(!view||!cup){availability(false,loadingMessage);return;}
    kickoff(0);guidedState={match:snapshot(match),index:0};
    play.disabled=watch.disabled=false;availability(true);
  }
  function select(id){
    if(mode!=='guide'||!guidedState||after||!step())return;
    startAudio();
    const s=step(), ok=id===s.answer;
    const moves=ok?sequences[index][page.steps.indexOf(s)]:alternative(id,match,s);
    if(id==='early'){
      const defender=player(match,'kai');
      view.offside(defender.z);audio.cue('whistle');
      moves.push({type:'hold',actor:'ren',x:defender.x,z:defender.z});
    }
    animate(moves,()=>{
      if(!decide(id)){
        match=snapshot(guidedState.match);fixtureIndex=guidedState.index;
      }else{guidedState={match:snapshot(match),index:fixtureIndex};}
      if(!step())audio.finish();
      view.offside(null);updateBoard();dirty=true;
    });
  }
  function progress(dt){
    if(!after)return;
    if(delay>0){delay-=dt;return;}
    if(!segment){
      let move=queue.shift();
      while(move?.type==='cut'){kickoff(move.index);move=queue.shift();}
      if(!move){const done=after;after=null;done();return;}
      currentMove=move;
      const cue=guidedCue(move,false);
      if(cue)audio.cue(cue);
      segment=action(match,move);elapsed=0;
    }
    elapsed+=dt;
    const t=Math.min(1,elapsed/(mode==='watch'?.98:.52));
    segment(t);
    if(t===1){
      const cue=guidedCue(currentMove,true);
      if(cue)audio.cue(cue);
      updateBoard();segment=null;delay=mode==='watch'?.32:.08;
    }
  }
  function takeInput(){
    const on=(a,b)=>Number(keys.has(a)||keys.has(b));
    const input={...edges,turn:on('ArrowRight','KeyD')-on('ArrowLeft','KeyA'),forward:on('ArrowUp','KeyW')-on('ArrowDown','KeyS'),
      sprint:keys.has('KeyX'),shootHeld:keys.has('Space')};
    edges=idleInput();return input;
  }
  function edge(code,down){
    if(down===keys.has(code))return;
    if(down)keys.add(code);else keys.delete(code);
    if(code==='Space')edges[down?'shootDown':'shootUp']=true;
    if(down && code==='KeyC')edges.passDown=true;
    if(down && code==='KeyV')edges.elasticoDown=true;
  }
  function togglePause(){
    if(mode==='guide'||finished)return;
    clearInput();paused=!paused;pause.textContent=paused?'Resume':'Pause';
    if(paused)audio.quiet();
    else {startAudio();canvas.focus({preventScroll:true});}
  }
  function finish(text){
    finished=true;audio.finish();clearInput();pause.hidden=true;$('live-status').textContent=text;updateBoard();
  }
  function liveTick(dt){
    if(keeperDrill){
      const result=keeperDrill.tick(dt);
      if(result){audio.cue(result.saved?'save':'goal');finish(result.message);$('keeper-pad').hidden=true;}
      return;
    }
    const f=current(), owner=match.ball.owner, phase=match.phase, saves=match.stats.saves;
    const oldPower=match.penalty?.charge || player(match,'ren').action?.power || 0;
    advanceLive(match,f,takeInput(),dt);attempt+=dt;
    if((owner && !match.ball.owner) || (phase==='penalty-ready' && match.phase==='penalty-flight')){
      audio.cue(match.ball.kind==='drive'?'drive':match.ball.kind==='pass'?'pass':'kick');
    }
    if(match.stats.saves>saves || (f.penalty && match.phase==='goal' && match.penalty.home[0]==='save'))audio.cue('save');
    const hero=player(match,'ren');$('power').value=match.penalty?.charge||hero.action?.power||0;
    if(oldPower<.92 && $('power').value>=.92)audio.cue('charge');
    recordTime+=dt;
    if(recordTime>=.09){recordTime=0;history.push(snapshot(match));if(history.length>25)history.shift();}
    if(match.ball.kind==='pass' && match.ball.from==='ren')passed=true;
    if(f.target==='pass' && match.ball.owner==='jun' && passed){finish('Rodrigo receives the pass.');return;}
    if(f.target==='oneTwo' && passed && match.ball.owner==='ren' && ['jun','kei'].includes(hero.passFrom)){
      finish('One-two complete. You met the return pass.');return;
    }
    if(match.phase==='goal'){
      const scored=f.penalty?match.penalty.home[0]==='goal':match.scoreHome>f.score[0];
      if(scored || match.scoreAway>f.score[1])audio.cue('goal');
      const success=scored&&(!(f.assist||f.reboundFinish)||match.ball.from==='jun')&&!f.target;
      finish(success?'Goal! Watch your finish again.':scored?(f.target?'Goal! Try the team passing move.':'Goal! Try again to set up '+f.partner+' for the finish.'):
        f.penalty?'The kick stayed out. Pick your corner and try again.':'The other side scored. Try this possession again.');
      if(scored)replayEnd=performance.now()+2100;
    }else if(attempt>=45){finish('Time. Retry from the original position or watch the historical replay.');}
  }
  function frame(now){
    requestAnimationFrame(frame);
    const dt=Math.min(.05,(now-last)/1000);last=now;
    if(!view||!match||document.hidden)return;
    if(window.__grassReady && grassReady!==window.__grassReady){
      grassReady=window.__grassReady;dirty=true;
    }
    if(!paused&&!finished){
      if(mode==='live')liveTick(dt);
      else if(after){progress(dt);match.time+=dt;}
      else if(!dirty)return;
    }else if(!dirty&&!replayEnd)return;
    let shown=match;
    if(replayEnd){
      const progress=1-(replayEnd-now)/2100;
      if(progress>=1)replayEnd=0;
      else if(history.length)shown=history[Math.min(history.length-1,Math.floor(Math.max(0,progress)*history.length))];
    }
    view.draw(shown,dt,mode==='live'&&!keeperDrill,false,Boolean(keeperDrill));dirty=false;
  }
  play.onclick=startLive;watch.onclick=startWatch;back.onclick=restoreGuide;pause.onclick=togglePause;
  option.onchange=()=>{if(mode==='live')startLive();};
  canvas.onclick=()=>canvas.focus({preventScroll:true});
  field.addEventListener('keydown',e=>{
    if(mode!=='live'||e.target.closest('select')||(e.target.closest('button')&&!keeperDrill))return;
    if(e.code==='Escape'){togglePause();return;}
    if(keeperDrill && ['ArrowLeft','ArrowRight','KeyA','KeyD'].includes(e.code)){
      e.preventDefault();if(!paused&&!finished)keeperDrill.dive(['ArrowLeft','KeyA'].includes(e.code)?-1:1);return;
    }
    if(!codes.has(e.code))return;
    e.preventDefault();if(!paused&&!finished)edge(e.code,true);
  });
  window.addEventListener('keyup',e=>{if(keys.has(e.code))edge(e.code,false);});
  for(const b of field.querySelectorAll('[data-dive]'))b.onclick=()=>{if(!paused&&!finished)keeperDrill?.dive(Number(b.dataset.dive));};
  for(const b of field.querySelectorAll('[data-key]')){
    b.onpointerdown=e=>{if(paused||finished)return;e.preventDefault();b.setPointerCapture(e.pointerId);edge(b.dataset.key,true);};
    b.onpointerup=b.onpointercancel=b.onlostpointercapture=()=>edge(b.dataset.key,false);
  }
  function suspend(){clearInput();if(mode!=='guide'&&!paused&&!finished)togglePause();else audio.quiet();}
  window.addEventListener('pagehide',suspend);
  document.querySelector('article').addEventListener('pointerdown',suspend);
  window.addEventListener('blur',suspend);document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend();});
  field.addEventListener('focusout',e=>{if(e.relatedTarget&&!field.contains(e.relatedTarget))suspend();});
  new IntersectionObserver(([e])=>{if(!e.isIntersecting)suspend();}).observe(field);
  new ResizeObserver(()=>{dirty=true;}).observe(canvas);
  Promise.all([pitch(canvas),fetch('/games-3d/soccer-player/api/cups').then(r=>{if(!r.ok)throw Error(r.status);return r.json();})])
    .then(([v,cups])=>{view=v;cup=cups.find(c=>c.id==='harbor-friendly');reset(page,index);})
    .catch(error=>{console.error(error);loadingMessage='The WebGL pitch could not load. All chapters are available to read.';availability(false,loadingMessage);});
  requestAnimationFrame(frame);
  return {reset,select};
}
