import {availability as available, assessAudio} from '../interactive-reading/mic.js';
export {listen} from '../interactive-reading/mic.js';

export const availability=()=>available('/moon-pup/coach');
export const assess=(blob,clues,signal,mode)=>assessAudio(
  '/moon-pup/assess/'+clues.box+'/'+clues.door+'/'+clues.beats,'X-Moon-Pup-Consent',blob,signal,mode);
