// Speeds are mph, curb weights kg, and cornerGrip is the lateral acceleration
// at which the front tires start to scrub (m/s²).
export const citySedan = {
  id:'sedan', name:'City Sedan', price:0, paint:'#ffb012', finish:'Cab yellow',
  topMph:100, nitroMph:125, massKg:1660,
  engineScale:1, brakeScale:1, roadGrip:9.2, cornerGrip:12, impactWear:1
};
export const veloceGT = {
  id:'gt', name:'Veloce GT', price:185, paint:'#ffb012', finish:'Racing yellow',
  topMph:155, nitroMph:182, massKg:1395,
  engineScale:1.9, brakeScale:1.52, roadGrip:11, cornerGrip:14.4, impactWear:1.25
};
export const fleetModels = [
  citySedan,
  {id:'parcel', name:'Parcel LX', price:45, paint:'#ebd599', finish:'Champagne',
    topMph:112, nitroMph:137, massKg:1605, engineScale:1.18, brakeScale:1.12, roadGrip:9.6, cornerGrip:12.5, impactWear:1.05},
  {id:'marina', name:'Marina Sport', price:90, paint:'#89b9a9', finish:'Sea glass',
    topMph:125, nitroMph:150, massKg:1540, engineScale:1.39, brakeScale:1.24, roadGrip:10.05, cornerGrip:13.1, impactWear:1.11},
  {id:'meridian', name:'Meridian RS', price:135, paint:'#cc7855', finish:'Burnished copper',
    topMph:140, nitroMph:165, massKg:1470, engineScale:1.62, brakeScale:1.38, roadGrip:10.5, cornerGrip:13.7, impactWear:1.18},
  veloceGT,
  {id:'ion', name:'Aster Ion', price:265, paint:'#1677ed', finish:'Cobalt pearl',
    topMph:180, nitroMph:210, massKg:1350, engineScale:2.25, brakeScale:1.72, roadGrip:11.9, cornerGrip:15.8, impactWear:1.14},
  {id:'vxr', name:'Strada VXR', price:385, paint:'#e93238', finish:'Corsa red',
    topMph:205, nitroMph:235, massKg:1285, engineScale:2.65, brakeScale:1.96, roadGrip:12.8, cornerGrip:17.2, impactWear:1.09}
];
const byId=new Map(fleetModels.map(spec=>[spec.id,spec]));
// Boolean selectors were used by the original sedan and GT driving API.
export const cabSpecs = model => model===true ? veloceGT : byId.get(model)??citySedan;
export const MPS_PER_MPH = .44704;
