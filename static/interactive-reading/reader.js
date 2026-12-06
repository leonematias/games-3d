// One controller and room per book. load() retires the previous reading
// before switching the text, assessment reference and game together.
export function reader({room,paragraphs,coach,availability,listen,assess,
                        readyTitle,instruction,unlockHint,help,pageVoice,pagePractice,practiceVoice}) {
  const $=id=>document.getElementById(id);
  const dialog=document.querySelector('dialog');
  const synth=window.speechSynthesis;
  synth?.getVoices();
  let ready=false, reading=false, session, finish, recording, speech, lines, buttons, promptId=0;
  let clip, pending, voice, highlightFrame;
  let clues, mode, clipMode;
  const automatic=m=>m==='arcade'||m==='azure-auto';
  const micReady=()=>navigator.mediaDevices?.getUserMedia && window.MediaRecorder;
  async function checkMode(){
    $('read').disabled=true;
    $('coachMode').textContent='Checking voice coach…';
    mode=micReady()?await availability():false;
    $('read').disabled=false;
    const loopback=['localhost','127.0.0.1','[::1]'].includes(location.hostname);
    $('coachMode').textContent=mode==='arcade'?'Mic on Start · Checked on this Mac':
      mode==='azure-auto'?'Mic on Start · Done sends audio to Azure Speech':
      mode?'Optional Azure voice check':
      !loopback?'For voice checks, open localhost:10008 on the arcade Mac':
      !micReady()?'Mic unavailable · Read on your own':
      'Mic on Start · Voice check unavailable';
    $('noMic').hidden=!micReady()||reading;
  }
  if(pagePractice){
    checkMode();
    $('noMic').onclick=begin;
  }
  const game=room(canPlay,stopAudio,take=>{
    if(typeof take==='string') return message('Scene voice unavailable.');
    speak(take);
  },()=>reading||dialog.open);

  function message(text) { $('note').textContent=text; }
  function label(id,text) { $(id).querySelector('span').textContent=text; }
  function mark(index) { buttons.forEach((b,i)=>b.classList.toggle('lit',i===index)); }
  function stopAudio() {
    cancelAnimationFrame(highlightFrame);
    if(voice){
      voice.onended=voice.onerror=null;
      voice.pause();
      voice=null;
    }
    speech=null;
    synth?.cancel();
    if(recording) {recording.pause();recording.currentTime=0;}
    $('review').textContent='Hear my reading';
    label('hear','Read to me');
    mark(-1);
  }
  // Books can supply local audio for a page or scene. Tap-to-hear words
  // and dynamic practice cues still use the existing speech synthesizer.
  function playVoice(take,story,rest=[]) {
    if(Array.isArray(take)) [take,...rest]=take;
    const unavailable=()=>message('Voice unavailable. Try again or keep reading.');
    if(!take) return unavailable();
    const audio=voice=new Audio(take.src);
    audio.playbackRate=take.rate??1;
    audio.preservesPitch=true;
    if(take.from) audio.currentTime=take.from;
    if(story) label('hear','Stop voice');
    audio.onended=()=>{
      if(voice!==audio) return;
      cancelAnimationFrame(highlightFrame);
      if(rest.length) playVoice(rest,story);
      else stopAudio();
    };
    function failed(){
      if(voice!==audio) return;
      stopAudio();unavailable();
    }
    audio.onerror=failed;
    audio.play().then(()=>{
      if(voice!==audio) return;
      if($('note').textContent.startsWith('Voice unavailable.')) message('Tap any word to hear it.');
      if(!story||!take.starts) return;
      let last=-1;
      function highlight(){
        if(voice!==audio) return;
        if(audio.currentTime>=take.to) return stopAudio();
        const i=(take.offset??0)+take.starts.findLastIndex(t=>t<=audio.currentTime);
        if(i!==last){mark(i);last=i;}
        highlightFrame=requestAnimationFrame(highlight);
      }
      highlight();
    }).catch(failed);
  }
  function speak(text, first=-1, story=false) {
    if(session) return message('Tap Done to hear the voice.');
    stopAudio();
    if(story) return playVoice(pageVoice?.(clues,lines),true);
    if(typeof text!=='string') return playVoice(text,false);
    if(!synth) return message($('note').textContent+' Voice playback is unavailable.');
    const u=new SpeechSynthesisUtterance(text);
    speech=u;
    u.lang='en-US';
    const voices=synth.getVoices().filter(v=>v.localService && v.lang==='en-US');
    u.voice=voices.find(v=>v.name.includes('Samantha')) || voices.find(v=>v.default) || voices[0] || null;
    u.rate=.82;
    mark(first);
    u.onend=()=>{if(speech===u) stopAudio();};
    u.onerror=()=>{
      if(speech!==u) return;
      stopAudio();
      if(!$('note').textContent.includes('Voice unavailable'))
        message($('note').textContent+' Voice unavailable on this device.');
    };
    synth.speak(u);
  }
  function stopCheck() {
    pending?.abort();
    pending=null;
  }
  function discard() {
    stopCheck();
    clip=clipMode=null;
    $('assess').hidden=true;
    stopAudio();
    if(recording) URL.revokeObjectURL(recording.src);
    recording=null;
    $('review').hidden=true;
  }
  function cancelMic() {
    session?.abort();
    session=finish=null;
    reading=false;
    $('room').dataset.reading=ready?'done':'locked';
    if(pagePractice) $('noMic').hidden=!micReady();
    $('read').classList.remove('recording');
    $('hear').disabled=false;
    label('read',ready?'Read again':'Start reading');
  }
  function load(data) {
    ++promptId;
    clues=data;
    if(dialog.open) dialog.close();
    ready=false;
    cancelMic();
    buttons=[];
    discard();
    lines=paragraphs(clues);
    game.reset(clues);
    $('story').replaceChildren();
    for(const line of lines) {
      const p=document.createElement('p');
      for(const token of line.split(' ')) {
        const b=document.createElement('button'), index=buttons.length;
        b.className='word'; b.textContent=token;
        b.onclick=()=>session ? message('Tap Done to hear a word.') :
          speak(token.replace(/[^\p{L}]/gu,''),index);
        buttons.push(b);
        p.append(b,' ');
      }
      $('story').append(p);
    }
    if(pagePractice) feedback();
    message('Tap any word to hear it.');
    document.querySelector('article').scrollTop=0;
    window.scrollTo(0,0);
  }

  function modal(title,html,choices) {
    game.pause();
    stopAudio();
    $('heading').textContent=title;
    $('details').innerHTML=html;
    $('choices').replaceChildren();
    for(const [name,action] of choices) {
      const b=document.createElement('button');
      b.className='big'+($('choices').children.length?'':' primary');
      b.textContent=name;
      b.onclick=()=>{dialog.close();action();};
      $('choices').append(b);
    }
    if(!dialog.open) dialog.showModal();
    return ++promptId;
  }
  $('close').onclick=()=>dialog.close();
  function unlock() {
    ready=true;
    cancelMic();
    game.hint(unlockHint(clues));
  }
  function canPlay() {
    if(reading) {
      game.hint('Finish reading, then tap Done.');
      return false;
    }
    if(ready) return true;
    if(pagePractice&&$('read').disabled) return false;
    const info=automatic(mode)?instruction+' '+$('coachMode').textContent+'.':instruction;
    modal(readyTitle, info,[
      ['Start reading',chooseMode],alone
    ]);
    return false;
  }
  function begin() {
    ++promptId;
    ready=false;
    reading=true;
    $('room').dataset.reading='reading';
    if(pagePractice) $('noMic').hidden=true;
    discard();
    game.pause();
    if(pagePractice) feedback();
    else buttons.forEach(b=>b.classList.remove('practice'));
    label('read','Done');
    message('Read at your own pace. Tap Done to play.');
  }
  // Retain the provider chosen before recording. A server-side change
  // must never reroute a clip to a different service.
  async function record(enabled) {
    let donePressed=false;
    begin();
    session=new AbortController();
    const {signal}=session;
    $('hear').disabled=true;
    label('read','Cancel');
    message('Waiting for microphone permission…');
    try {
      const end=await listen(signal,blob=>{
        if(!donePressed){
          // Capture can stop before the reader finishes. Keep play locked.
          cancelMic();
          begin();
          finish=()=>complete(blob);
          message('The mic stopped. Finish the page, then tap Done.');
        } else complete(blob);
      });
      function complete(blob){
        stopAudio();unlock();
        if(!blob){
          if(pagePractice) feedback('No recording came through',[],false);
          else message('I couldn’t record that. You can still play!');
          return;
        }
        clip=blob;clipMode=enabled;
        recording=new Audio(URL.createObjectURL(blob));
        recording.onended=stopAudio;
        $('review').hidden=false;
        $('assess').hidden=!enabled;
        if(automatic(clipMode)){
          $('assess').textContent='Check my reading';
          getTips();
        } else if(pagePractice&&!enabled) feedback('Voice check unavailable',[],false);
        else message('Thanks for reading! Time to play.');
      }
      if(!signal.aborted) {
        finish=()=>{donePressed=true;end();};
        message('Recording… Take your time. Tap Done when you finish.');
        label('read','Done');
        $('read').classList.add('recording');
      }
    } catch {
      if(!signal.aborted) {
        cancelMic();
        begin();
        message('The mic could not start. Read on your own, then tap Done.');
      }
    }
  }
  const alone=['Read without a mic',begin];
  async function chooseMode() {
    if(pagePractice&&!mode){
      if(!micReady()) return begin();
      const id=promptId;
      await checkMode();
      if(id!==promptId||document.hidden) return;
      // Only resume automatically with a local check or playback.
      if(mode==='azure-auto') return message('Voice checks now use Azure. Tap Start reading to continue.');
      if(!mode) return record(false);
    }
    if(automatic(mode)) return record(mode);
    if(!micReady())
      return modal('Read on your own','This browser can’t record here. Tap words for help as you read.',[alone]);
    const id=modal('How will you read?', 'Checking for reading tips…',[alone]);
    const enabled=pagePractice?mode:await availability();
    if(!dialog.open || id!==promptId) return;
    const info=enabled?'After reading, a grown-up can send this recording to Microsoft Azure Speech for tips.':
      'Cloud tips are off. You can still hear your own reading.';
    modal('How will you read?',info+
      '<small>Ask a grown-up before using the mic. Recording alone sends nothing. The mic stops after three minutes. Your copy clears when you read again, restart or leave.</small>',
      [['Record my reading',()=>record(enabled)],alone]);
  }
  $('assess').onclick=()=>{
    if(automatic(clipMode)) return getTips();
    modal('For a grown-up',
      'Send this whole recording and the story to Microsoft Azure Speech for up to two tips? Background voices may be included. You can listen first. Usage may incur charges.'+
      '<small>Once sent, the audio cannot be recalled. The coach can mishear children. No score affects play.</small>',
      [['Keep on this device',()=>{}],['Send this reading',getTips]]);
  };
  function feedback(status='',tips=[],aloud=true){
    const panel=$('feedback'), title=document.createElement('strong');
    title.textContent=[status,tips.length?'':'Page practice'].filter(Boolean).join(' · ');
    tips=(tips.length?tips:pagePractice(clues)).slice(0,2);
    buttons.forEach(b=>b.classList.remove('practice'));
    panel.replaceChildren(title);
    for(const tip of tips){
      if(status) buttons[tip.i].classList.add('practice');
      const b=document.createElement('button');
      b.append($('hear').querySelector('svg').cloneNode(true),tip.tip);
      b.onclick=()=>speak(tip.tip,tip.i);
      const row=document.createElement('div');
      row.className='cue';
      row.append(b);
      const take=practiceVoice?.(clues,lines,tip.i);
      if(take){
        const play=document.createElement('button');
        play.textContent='Hear sentence';
        play.setAttribute('aria-label','Hear sentence with '+tip.word);
        play.onclick=()=>{
          if(session) return message('Tap Done to hear the sentence.');
          stopAudio();playVoice(take,true);
        };
        row.append(play);
      }
      panel.append(row);
    }
    panel.hidden=false;
    if(!status) return;
    message('');
    // Reveal results inside the reading pane without pulling a player away from the game.
    const article=document.querySelector('article');
    if(panel.getBoundingClientRect().top<article.getBoundingClientRect().top)
      article.scrollTop=0;
    if(aloud&&!voice&&!speech&&(!recording||recording.paused))
      speak(title.textContent+'. '+tips.map(t=>t.tip).join(' '));
  }
  async function getTips() {
    if(pending || !clip) return;
    const check=pending=new AbortController();
    $('assess').hidden=true;
    if(pagePractice) feedback();
    message('Checking your reading. You can play now!');
    const timeout=setTimeout(()=>check.abort(),250000);
    try {
      const result=await assess(clip,clues,check.signal,clipMode);
      if(pending!==check) return;
      const tips=result.status==='unclear'?[]:coach(lines.join(' '),result);
      if(pagePractice){
        const status=result.status==='unclear'?'I couldn’t match enough of the page':
          tips.length?'From your reading':'Reading checked';
        feedback(status,tips);
        return;
      }
      for(const tip of tips) buttons[tip.i].classList.add('practice');
      const praise=tips.length?'Nice work! '+tips.map(t=>t.tip).join(' '):
        'Thanks for reading! No tips this time.';
      message(praise);
      speak(praise);
    } catch {
      if(pending===check) {
        if(pagePractice) feedback('Couldn’t check this reading',[],false);
        else message('Tips are unavailable. You can still listen and play.');
        $('assess').hidden=false;
      }
    } finally {
      clearTimeout(timeout);
      if(pending===check) pending=null;
    }
  }
  $('read').onclick=()=>{
    if(finish) return finish();
    if(session) {cancelMic();message('Mic cancelled.');return;}
    if(reading) {
      stopAudio();unlock();
      if(pagePractice) feedback('Read without a mic',[],false);
      else message('Time to play! Tap a word if you need help.');
      $('room').focus();
    } else chooseMode();
  };
  $('hear').onclick=()=>{
    if((speech||voice) && $('hear').textContent.trim()==='Stop voice') stopAudio();
    else speak(lines.join('\n\n'),-1,true);
  };
  $('review').onclick=()=>{
    const playing=!recording.paused;
    stopAudio();
    if(!playing) {
      $('review').textContent='Stop playback';
      recording.play().catch(()=>{stopAudio();message('Playback is unavailable.');});
    }
  };
  function interrupt() {
    ++promptId;
    if(pending) {
      stopCheck();
      message('Stopped waiting for tips. You can still play.');
      $('assess').hidden=false;
    }
    game.pause();
    stopAudio();
    if(session) {cancelMic();message('Mic stopped. Start again when you’re ready.');}
  }
  $('help').onclick=()=>{
    interrupt();
    const info=mode==='arcade'?'Done checks this recording on the local arcade.':
      mode==='azure-auto'?'Done sends the recording, including background sounds, to Azure Speech.':
      pagePractice&&!mode?'Tap Page practice to hear a word from this page.':
      'A grown-up can choose whether to send a recording for Azure tips.';
    modal('How to play',help(clues)+
      '<small>'+info+' Tips can be wrong. You never need a perfect reading to play.</small>',[['Got it',()=>{}]]);
  };
  $('reset').onclick=()=>{
    interrupt();
    modal('Restart the page?', 'This clears your recording and starts the scene again.',[['Keep playing',()=>{}],['Restart',()=>load(clues)]]);
  };
  document.addEventListener('visibilitychange',()=>{if(document.hidden) interrupt();});
  window.addEventListener('pagehide',()=>{
    interrupt();cancelMic();discard();
    if(pagePractice) feedback();
  });
  return {load,modal,interrupt,message,speak};
}
