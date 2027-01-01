import * as T from 'three';
import {createStage} from './stage.js';
import {landing} from './landing.js';
import {tunnel} from './transit.js';
import {ease,windowed} from './craft.js';

const $=id=>document.getElementById(id);
const url=file=>new URL(file,import.meta.url);

const exit=118,firstPerson=127,end=144;

export async function buildFilm({renderer,scene,hands,drawForest,audio}){
  const {context,output}=audio;
  // The delivery photograph and the view through the bore come from this level.
  function capture(clean){
    drawForest(end,clean);
    const picture=document.createElement('canvas');
    picture.width=1024;picture.height=576;
    picture.getContext('2d').drawImage(renderer.domElement,0,0,1024,576);
    const forest=new T.CanvasTexture(picture);forest.colorSpace=T.SRGBColorSpace;
    return forest;
  }
  const [stage,lines,buffer,arrival]=await Promise.all([createStage(renderer,hands.environment,capture(true),capture(false)),
    fetch(url('lines.json')).then(r=>r.json()),
    fetch(url('three-hours.mp3')).then(r=>r.arrayBuffer()).then(bytes=>context.decodeAudioData(bytes)),landing(scene,hands)]);
  const passage=tunnel(renderer);
  const label=$('filmWords'),film=$('cinema');
  let source,origin,holding=0,raf,playing=false,ended=false,trail=false;
  function draw(t){
    const line=lines.find(([a,b])=>t>=a&&t<b);
    const words=line?line[2]+'   ·   '+line[3]:'';
    if(label.textContent!==words)label.textContent=words;
    arrival.hide();
    if(t<109.2)stage.shoot(t,line);
    else if(t<exit)passage.draw(t-109.2);
    else if(t<firstPerson)drawForest(t,true,(...args)=>arrival.place(t-exit,...args));
    else {
      arrival.wrist(t);
      drawForest(t);
    }
    const flare=windowed(t,108.82,109.19,109.24,109.78)+windowed(t,117.22,117.96,118.02,118.61)
      +.75*windowed(t,122.03,122.28,122.33,122.74);
    $('exposure').style.opacity=flare;
    $('filmShade').style.opacity=1-ease(t,0,.62)+windowed(t,91.53,92,92.4,93.77)+windowed(t,126.71,127,127.1,127.72);
    film.style.setProperty('--matte',Math.max(0,(innerHeight-innerWidth/2)*.5)*(1-ease(t,end-2,end))+'px');
  }
  function stop(){
    cancelAnimationFrame(raf);
    if(source){source.stop();source.disconnect();source=null;}
  }
  function run(){
    const t=context.currentTime-origin;
    if(t>=end){$('skipFilm').click();return;}
    if(t>=end-6&&!trail){audio.start();trail=true;}
    draw(Math.max(0,t));
    raf=requestAnimationFrame(run);
  }
  function resume(){
    playing=true;context.resume();
    source=context.createBufferSource();source.buffer=buffer;source.connect(output);
    origin=context.currentTime-holding;
    source.start(0,holding);
    $('pauseFilm').textContent='Pause';
    run();
  }
  function pause(){
    if(!playing)return;
    holding=Math.max(0,context.currentTime-origin);
    playing=false;stop();
    if(trail)audio.pause(true);
    $('pauseFilm').textContent='Resume';
  }
  return {start(){draw(0);resume();},pause,toggle(){if(playing)pause();else resume();},
    get time(){return playing?context.currentTime-origin:holding;},
    get paused(){return !playing;},
    inspect(t){pause();holding=t;draw(t);},
    dispose(){
      if(ended)return;
      ended=true;stop();arrival.dispose();passage.dispose();stage.dispose();
      if(trail)audio.pause(false);
    }};
}
