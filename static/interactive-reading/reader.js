const $=id=>document.getElementById(id);

export function reader(pages,createRoom){
  let index=0, stepIndex=0, game, ready=false, clip, spoken, highlighted;
  const page=()=>pages[index];
  const step=()=>page().steps[stepIndex];
  const notice=text=>{ $('hint').textContent=text; $('hint').hidden=!text; };
  function stopSound(){
    clip?.pause(); clip=null;
    window.speechSynthesis?.cancel();
    spoken=null; highlighted?.classList.remove('lit');
  }
  function pronounce(button){
    stopSound();
    if(!window.speechSynthesis || !window.SpeechSynthesisUtterance){
      $('note').textContent='Word audio is unavailable in this browser.';return;
    }
    const text=button.textContent.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu,'');
    if(!text) return;
    const u=new SpeechSynthesisUtterance(text);
    u.lang='en-US'; u.rate=.85;
    const local=speechSynthesis.getVoices().filter(v=>v.localService && /^en\b/i.test(v.lang));
    u.voice=local.find(v=>v.name==='Samantha')??local.find(v=>v.lang==='en-US')??local[0]??null;
    highlighted=button; spoken=u; button.classList.add('lit');
    u.onend=u.onerror=()=>{if(spoken===u) button.classList.remove('lit');};
    speechSynthesis.speak(u);
  }
  function status(){
    const s=step(), moveFocused=$('moves').contains(document.activeElement);
    $('room').dataset.state=s?'playing':'won';
    $('room').dataset.step=String(stepIndex);
    $('stage').textContent=s?'MOVE '+(stepIndex+1)+' OF '+page().steps.length:'SCENE COMPLETE';
    $('mission').textContent=s?.prompt??page().title;
    $('moves').replaceChildren();
    for(const option of s?.choices??[]){
      const b=document.createElement('button');
      b.type='button';b.dataset.move=option.id;b.textContent=option.label;b.disabled=!ready;
      b.onclick=()=>game.select(option.id);
      $('moves').append(b);
    }
    $('next').hidden=!!s;
    if(moveFocused)($('moves').firstElementChild??$('next')).focus({preventScroll:true});
    $('next').textContent=index+1===pages.length?'Back to bookshelf':'Next page →';
  }
  function decide(id){
    const s=step();
    if(!s||!s.choices.some(c=>c.id===id)) return false;
    if(id!==s.answer){
      notice('Look again at paragraph '+(page().lines.findIndex(line=>line.includes(s.clue))+1)+'. Try another move.');
      return false;
    }
    ++stepIndex;status();
    notice(step()?(s.caption??''):page().result);
    const voice=step()?s.voice:page().voice;
    if(voice){
      stopSound();clip=new Audio('voice/'+voice+'.mp3');clip.play().catch(()=>{});
    }
    return true;
  }
  function availability(value,message=''){
    ready=value;$('room').dataset.ready=String(value);status();notice(message);
  }
  for(const [i,p] of pages.entries()){
    const option=document.createElement('option');
    option.value=i;option.textContent=(i+1)+' / '+pages.length+' · '+p.title;$('pages').append(option);
  }
  function load(){
    const match=/^#page-(\d+)$/.exec(location.hash);
    index=Math.min(pages.length-1,Math.max(0,Number(match?.[1]??1)-1));
    stepIndex=0;stopSound();notice('');
    $('note').textContent='Tap a word to hear it.';
    $('art').src=page().art;$('pages').value=index;
    $('prev').disabled=!index;$('forward').disabled=index===pages.length-1;
    $('story').replaceChildren(...page().lines.map(line=>{
      const p=document.createElement('p');
      line.split(/\s+/).forEach((word,i)=>{
        if(i)p.append(' ');
        const b=document.createElement('button');b.className='word';b.textContent=word;
        b.tabIndex=i===0?0:-1;
        b.onclick=()=>pronounce(b);
        b.onkeydown=e=>{
          if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return;
          e.preventDefault();e.stopPropagation();
          const sibling=e.key==='ArrowLeft'?b.previousElementSibling:b.nextElementSibling;
          if(sibling){b.tabIndex=-1;sibling.tabIndex=0;sibling.focus();}
        };
        p.append(b);
      });return p;
    }));
    status();game.reset(page(),index); document.querySelector('article').scrollTop=0;
    if(matchMedia('(max-width:680px) and (orientation:portrait)').matches)window.scrollTo(0,0);
  }
  function turn(n){location.hash='page-'+(n+1);}
  game=createRoom({step,decide,notice,availability});
  $('pages').onchange=e=>turn(Number(e.target.value));
  $('prev').onclick=()=>turn(index-1);$('forward').onclick=()=>turn(index+1);
  $('reset').onclick=load;
  $('next').onclick=()=>index+1<pages.length?turn(index+1):location.assign('/games-3d/interactive-reading');
  addEventListener('hashchange',load);
  addEventListener('pagehide',stopSound);
  load();
}
