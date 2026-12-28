export const capacity=10,reloadTime=1.85,swapTime=.62,cycle=.38;
export const arrows=[
  {name:'Flint',plant:'Shaft reed',color:'#ffdc99',yield:20,damage:5},
  {name:'Venom',plant:'Venom lily',color:'#b2f260',yield:10,damage:3},
  {name:'Fire',plant:'Ember palm',color:'#ff9054',yield:10,damage:6}
];

// Place patches just off the center of walkable paths. Leave the ford and
// main firing lanes open. The first three teach all recipes before pursuit.
export function patches(level){
  const entries=level.paths?[
    [[-90,100],[-70,73],[-46,64],[3,46],[-28,20],[28,20],[-3,-27],
     [-66,9],[67,9],[-98,-30],[99,-30],[-43,-56],[43,-58],[18,-56],[37,-17],[-42,-18]],
    [[-85,94],[-99,76],[-21,80],[-5,21],[23,-10],[-24,-9],
     [-86,-34],[86,-34],[-27,-72],[27,-72],[17,62],[-58,-11],[57,-11]],
    [[-68,48],[-13,66],[-35,96],[6,22],[-46,8],[48,7],[4,-49],
     [-100,-12],[102,-11],[-62,-52],[65,-53],[9,-93],[-10,-91]]
  ]:[
    [[-9,10],[7,23],[9,-19],[-19,-5]],
    [[-5,4],[19,12],[-8,-21]],
    [[-10,21],[6,4],[18,-7]]
  ];
  return entries.flatMap((points,type)=>points.map(([x,z])=>({x,z,type,ready:0})));
}
