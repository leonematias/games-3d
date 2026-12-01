import {fleetModels} from './cab-specs.js';
export const sites=[
  {id:'harbor',name:'Ocean Motor Works',x:-150.4,z:34,type:'garage'},
  {id:'downtown',name:'Pier Avenue Service',x:-150.4,z:-390,type:'garage'},
  {id:'dealer',name:'Foundry Motor Club',x:150.4,z:36,type:'dealer'}
];
export const gtRuns=[
  {id:'quay-dash',title:'Quay Dash',rider:'Remy',cast:2,pickup:{name:'Quay timing stand',x:-123,z:-143.35},brief:'Face east on Quay Street. Stop at the stand with nitro ready.',drop:{name:'Foundry timing gate',x:42,z:-144,finish:'east'},seconds:5.1,base:75,bonus:0,line:'“Flying finish. Hit the stripe before the clock runs out.”'},
  {id:'meridian-mile',title:'Meridian Flyer',rider:'Luca',cast:4,pickup:{name:'Mercer South',x:77.3,z:122},brief:'Face north on Mercer Street. Line up for the bridge with nitro ready.',drop:{name:'Meridian timing gate',x:72,z:-407,finish:'north'},seconds:12,base:125,bonus:0,line:'“Straight across the bridge. The clock stops at the far gate.”'}
].map(run=>({...run,deadline:run.seconds}));
export const inBay=(cab,s)=>Math.abs(cab.x-s.x)<2.65&&Math.abs(cab.z-s.z)<4.8;
export function garageFor(cab){return cab.z< -216?sites[1]:sites[0];}
export function fleetAccount(raw={},legacyPay=0){
  const legacy=raw?.owned===true?['sedan','gt']:['sedan'];
  const saved=Array.isArray(raw?.owned)?raw.owned:legacy;
  const owned=fleetModels.filter(s=>s.id==='sedan'||saved.includes(s.id)).map(s=>s.id);
  const model=raw?.model??(raw?.sport?'gt':'sedan');
  return {cash:Number.isFinite(raw?.cash)?Math.max(0,Math.round(raw.cash)):Math.max(0,Math.round(legacyPay*100)),
    bodywork:raw?.bodywork,stored:raw?.stored??{},owned,model:owned.includes(model)?model:'sedan',
    damage:Math.min(100,Math.max(0,Number(raw?.damage)||0)),last:raw?.last??'',scars:Array.isArray(raw?.scars)?raw.scars:[]};
}
export function payAccount(a,id,amount){
  if(a.last===id)return;
  a.cash+=Math.round(amount*100);a.last=id;
}
export function buyCab(account,id){
  const spec=fleetModels.find(s=>s.id===id);
  if(!spec||account.owned.includes(id)||account.cash<spec.price*100)return false;
  account.cash-=spec.price*100;
  account.owned.push(id);
  return true;
}
