// Capture and assessment are separate. The server verifies the selected mode.
export async function availability(url) {
  if(document.querySelector('meta[name="static-export"]')) return false;
  try {
    const r=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(3000)});
    const config=await r.json();
    if(!r.ok || config.enabled!==true || !window.OfflineAudioContext) return false;
    return config.mode || 'azure';
  } catch { return false; }
}

export async function assessAudio(url, consentHeader, blob, signal, mode='azure') {
  // Decode and resample only. There is no speech recognition in the browser.
  const audio=await new OfflineAudioContext(1,16000,16000).decodeAudioData(await blob.arrayBuffer());
  const pcm=new DataView(new ArrayBuffer(audio.length*2));
  audio.getChannelData(0).forEach((sample,i)=>{
    pcm.setInt16(i*2,Math.round(Math.max(-1,Math.min(1,sample))*32767),true);
  });
  const r=await fetch(url,{
    method:'POST',signal,redirect:'error',body:pcm,
    headers:{'Content-Type':'application/octet-stream',[consentHeader]:mode}
  });
  if(!r.ok) throw new Error('Assessment unavailable');
  return r.json();
}

export async function listen(signal, done) {
  const stream=await navigator.mediaDevices.getUserMedia({audio:true});
  const release=()=>stream.getTracks().forEach(t=>t.stop());
  if(signal.aborted) {release();return;}
  let recorder, timer;
  const chunks=[];
  function finish() {
    clearTimeout(timer);
    if(recorder?.state==='recording') recorder.stop();
    release();
  }
  try {
    recorder=new MediaRecorder(stream);
    recorder.ondataavailable=e=>{if(e.data.size) chunks.push(e.data);};
    recorder.onstop=()=>{
      finish();
      signal.removeEventListener('abort',finish);
      if(!signal.aborted) done(chunks.length ? new Blob(chunks,{type:chunks[0].type}) : null);
    };
    recorder.start();
  } catch(error) {
    finish();
    throw error;
  }
  signal.addEventListener('abort',finish,{once:true});
  timer=setTimeout(finish,180000);
  return finish;
}
