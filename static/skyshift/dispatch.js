// Flight-plan coordinates in metres, relative to Flower Market. Keep the two
// original array indices stable for the short shifts and training missions.
const list=[
  ['01','Flower Market',0,360,0,'#ffba40','Nico','Flower stalls','The florist has a late delivery. Can you make the first ferry?',11],
  ['03','Northline',0,64,-900,'#57ffdf','Bea','Clock hall','The crane at West Slip needs a lift mechanic.',3],
  ['02','Tideworks',-1500,55,-750,'#ff7946','Ada','Turbine hall','The floodgates are holding. Get me to the studio for the weather bulletin.',7],
  ['04','West Slip',-900,105,-150,'#58baff','Rio','Crane shed','I left my flight bag at the dealership. Take me up there.',13],
  ['05','Lantern Yard',-900,190,-1200,'#ff6245','Mei','Night kitchen','My shift is over. A friend is waiting at the bar.',12],
  ['06','Glasshouse',1050,326,-600,'#71ffc2','Iris','Citrus nursery','This red case contains a rare cutting for the hospital lab.',8],
  ['07','Cloud Court',1350,405,-1200,'#cebcff','Alba','Garden lobby','I promised my son we would catch the match.',10],
  ['08','Radio Crown',450,470,-1500,'#ff5977','Leon','Studio A','Off the air at last. Take me home to the white rings.',6],
  ['09','Meridian Hospital',600,232,-150,'#55e4ff','Dani','Transfer hall','Night shift is done. I need to catch the Northline train.',1],
  ['10','Rain Arcade',-450,148,450,'#f488fd','Noa','Cinema foyer','I have a reservation at Lantern Yard. The kitchen closes soon.',4],
  ['11','Grand Bowl',1200,108,450,'#a4ff82','Rafa','Press tunnel','I have the winning shot. The studio needs it on air.',7],
  ['12','Ferry Hall',-1350,34,450,'#60dbff','Elia','Arrivals','Take me to the floodgates. The morning crew needs relief.',2],
  ['13','Afterglow Bar',-450,213,0,'#ff699c','Val','Bartender','The late crowd pays extra. Who are you taking tonight?',13],
  ['14','Vector Motors',-600,278,-600,'#5ffbea','Sol','Cars & parts','A fresh charge, a new hull, or a little more thrust?',12]
];
export const docks=list.map(([id,name,x,y,z,color,host,room,line,next])=>
  ({id,name,x,y,z,color,host,room,line,next,sign:z<=-450?-1:1}));
export const BAR=12,SHOP=13;
export const specials=[
  {name:'Pacific',model:'Vesper GT',color:'#15e6b1',max:94,id:'620',price:150,turn:2.35,x:0},
  {name:'Comet',model:'Solaris RS',color:'#ea3f79',max:108,id:'911',price:285,turn:2.08,x:0}
];
export const parts=[
  ['drive','Flux drive',50,'+10 m/s top speed'],
  ['motor','Launch coils',35,'+12 m/s² acceleration'],
  ['brake','Air brakes',30,'+22 m/s² braking']
];
const key='skyshift.garage.v1';
const fresh=()=>({cash:120,owned:[],selected:'018',mods:{}});
function read(){
  try{
    const p=JSON.parse(localStorage.getItem(key));
    if(Number.isSafeInteger(p?.cash)&&p.cash>=0&&Array.isArray(p.owned)&&p.mods)return p;
  }catch{}
  return fresh();
}
export const wallet=read();
export function credit(amount){
  wallet.cash+=amount;
  try{localStorage.setItem(key,JSON.stringify(wallet));return true;}catch{return false;}
}
export const ownedCar=()=>specials.find(c=>c.id===wallet.selected&&wallet.owned.includes(c.id));
export const tier=(car,k)=>[1,2].includes(wallet.mods[car.id]?.[k])?wallet.mods[car.id][k]:0;
export function specs(car){
  return {max:car.max+10*tier(car,'drive'),accel:30+12*tier(car,'motor'),brake:64+22*tier(car,'brake'),turn:car.turn};
}
export function fare(from,to,bonus=0){
  const a=docks[from],b=docks[to];
  return {to,bonus,pay:bonus+35+5*Math.ceil((Math.hypot(a.x-b.x,a.z-b.z)+2*Math.abs(a.y-b.y))/200)};
}
