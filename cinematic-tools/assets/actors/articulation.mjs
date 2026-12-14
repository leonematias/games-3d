import {clamp} from './performance.mjs';
export const smooth=x=>clamp(x)**2*(3-2*clamp(x));
export const beat=(t,at,inTime,outTime)=>Math.exp(-(((t-at)/(t<at?inTime:outTime))**2));
export const hold=(t,start,end,fade=.35)=>smooth((t-start)/fade)*smooth((end-t)/fade);

// Jaw, protrusion, spread, upper teeth and tongue. Time in seconds.
const shapes={};
for(const [phones,...shape] of [
  ['AA AE AH AY AW',.88,.05,.28,.43,.26],['UH UW W',.32,.96,0,.02,0],
  ['OW AO OY',.65,.82,0,.13,.05],['ER R',.34,.42,.05,.16,0],
  ['EH EY',.61,0,.66,.56,.11],['IH IY Y',.35,0,.84,.62,.04],
  ['S Z',.105,0,.54,.88,0],['F V',.085,.03,.34,1,0],
  ['SH CH JH ZH',.21,.57,.1,.57,0],['L TH DH',.32,.08,.35,.48,.88],
  ['D T N',.24,.04,.37,.52,.26],['K G NG HH',.39,.09,.27,.33,.12]
])for(const label of phones.split(' '))shapes[label]=shape;
const closed=new Set(['M','B','P']);
export function articulation(phones,t,offset=0){
  // A small lead prepares the next vowel. Bilabials take priority even when
  // the release and the following vowel land inside one video frame.
  const values=[0,0,0,0,0];
  const at=t-offset;
  let total=0,seal=0,phone='';
  for(const {phone:p,start,end} of phones){
    if(at<start-.13)break;
    if(at>end+.095)continue;
    const middle=(start+end)/2;
    const width=Math.min(.095,Math.max(.044,(end-start)*.55));
    const distance=Math.max(Math.abs(at+.021-middle)-(end-start)*.5+width,0);
    const w=Math.exp(-((distance/(width+(at<middle ? .02:0)))**2));
    if(at>=start&&at<end)phone=p;
    if(closed.has(p))seal=Math.max(seal,hold(at,start-.085,end+.067,.065));
    const pose=shapes[p];
    if(!pose)continue;
    for(let i=0;i<5;i++)values[i]+=w*pose[i];
    total+=w;
  }
  const [jaw,round,spread,teeth,tongue]=values.map(v=>v*(1-seal)/Math.max(.78,total));
  return {jaw,round,spread,teeth,tongue,seal,phone};
}
