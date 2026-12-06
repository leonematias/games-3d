// Packaged takes only. No synthesis service or credentials during play.
import script from './voice/script.json' with {type:'json'};
import timing from './voice/timing.json' with {type:'json'};

export function take(id){
  return {
    ...script[id],src:new URL('./voice/'+id+'.mp3',import.meta.url).href,
    rate:id==='ending'?.89:1
  };
}

export function pageVoice(index,lines){
  const id='page-'+(index+1), page=timing[id];
  // Never read an old recording over a newly edited page.
  if(page?.text!==lines.join(' ')) return null;
  return {...take(id),rate:.80,...page};
}
