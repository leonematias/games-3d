// Surveyed centerlines of the East Basin service road and its five exits.
export const quayRoad={front:154,spine:188.8,water:194.4,north:-557.4,south:-353.8,
  gates:[-551.4,-501.6,-451.7,-404.6,-359.5],gateWidth:6.4};
export function onQuay(x,z){
  return x>quayRoad.front&&z>=quayRoad.north-2&&z<=quayRoad.south+2;
}
export function quayMouth(z){
  return quayRoad.gates.find(g=>Math.abs(z-g)<=quayRoad.gateWidth/2);
}
