export const avenues=[-504,-432,-360,-288],lanes=[-72,0,72];
const names=['Premiere Drive','Costume Lane','Cutting Way','Studio Gate'];
export const island={west:-518,east:-274,north:-86,south:86};
export const onKey=(x,z)=>x<-153 && x>=island.west-4 && Math.abs(z)<=island.south+4;
export const onIsland=(x,z)=>x>=island.west&&x<=island.east&&Math.abs(z)<=island.south;
const closest=(values,n)=>values.reduce((a,b)=>Math.abs(n-b)<Math.abs(n-a)?b:a);
export function keyLane(x,z){
  const avenue=closest(avenues,x),lane=closest(lanes,z);
  if(x>island.east)return {x,z:0,name:'Lantern Causeway',vertical:false};
  if(Math.abs(x-avenue)<Math.abs(z-lane))return {x:avenue,z,name:names[avenues.indexOf(avenue)],vertical:true};
  return {x,z:lane,name:['Matinee Road','Lantern Boulevard','Sunset Row'][lanes.indexOf(lane)],vertical:false};
}
export const keyGate={x:-144,z:0};
export function keyRoute(a,b){
  const project=p=>keyLane(p.x,p.z);
  let from=project(a),to=project(b);
  if(a.x>island.east&&b.x>island.east)return [from,to];
  if(b.x>island.east)return keyRoute(b,a).reverse();
  if(a.x>island.east)return [from,...keyRoute({x:-288,z:0},b)];
  if(from.vertical===to.vertical){
    if(from.vertical&&from.x===to.x||!from.vertical&&from.z===to.z)return [from,to];
    const j=from.vertical?closest(lanes,(from.z+to.z)/2):closest(avenues,(from.x+to.x)/2);
    return from.vertical?[from,{x:from.x,z:j},{x:to.x,z:j},to]:[from,{x:j,z:from.z},{x:j,z:to.z},to];
  }
  return [from,from.vertical?{x:from.x,z:to.z}:{x:to.x,z:from.z},to];
}
const studios=[
  ['radio','Radio House',-324,-36,'#38777b','Dead Air','master tape','Recover the missing broadcast tape before the station goes on air.',
    ['Tape Library','Voice Booth','Broadcast Control','Green Room','Live Studio','News Desk','Switchboard','Reception','Edit Bay'],0],
  ['wardrobe','Wardrobe Hall',-396,-36,'#985662','The Last Fitting','golden cape','The lead needs her cape for tonight’s premiere. Find it in the fitting suite.',
    ['Dye Room','Pattern Library','Fitting Suite','Tailor Shop','Costume Gallery','Laundry','Fabric Store','Reception','Dressing Room'],2],
  ['foley','Foley Works',-468,-36,'#667d4e','Footsteps on Wax','sound cylinder','Collect the original rain recording from the effects workshop.',
    ['Prop Library','Rain Room','Mix Booth','Machine Shop','Scoring Stage','Sound Lock','Listening Room','Reception','Tape Store'],1],
  ['pictures','Lantern Pictures',-324,36,'#a3623f','The Lost Take','slate','Retrieve the director’s signed slate from the midnight set.',
    ['Midnight Set','Scene Dock','Projection Room','Camera Store','Stage A','Paint Shop','Rigging Bay','Reception','Script Room'],0],
  ['archive','Film Archive',-468,36,'#52668a','Silver Negative','negative can','A silent film’s only negative is in the cold vault. Bring it back past the archive patrol.',
    ['Restoration','Screening Room','Cold Vault','Catalog Office','Reading Room','Inspection','Intake','Reception','Copy Room'],2]
];
// Close different pairs of adjoining rooms in each building. Remaining doors form loops.
const partitions=[['0z','4x'],['1x','3z'],['0x','4z'],['1z','3x','5z'],['1x','4x','3z']];
export const buildings=studios.map(([id,name,x,z,color,job,item,brief,rooms,target],i)=>({
  id,name,x,z,color,job,item,brief,rooms,target,partitions:partitions[i],index:i,door:{x,z:z+21},curb:{x,z:z+36,y:0,yaw:Math.PI/2}
}));
export const nearDoor=p=>buildings.find(b=>Math.hypot(p.x-b.door.x,p.z-b.door.z)<3.1);
export const roomCenter=i=>({x:(i%3-1)*14,z:(Math.floor(i/3)-1)*14});
export const roomAt=(x,z)=>Math.max(0,Math.min(2,Math.floor((x+21)/14)))+3*Math.max(0,Math.min(2,Math.floor((z+21)/14)));


export function studioGround(x,z){
  if(!onIsland(x,z))return x< -150&&x>=island.east&&Math.abs(z)<8.8?.03:null;
  if(buildings.some(b=>Math.abs(b.x-x)<25&&Math.abs(b.z-z)<24.5))return .19;
  const lane=keyLane(x,z);
  return Math.hypot(x-lane.x,z-lane.z)<8.7?.048:.01;
}
