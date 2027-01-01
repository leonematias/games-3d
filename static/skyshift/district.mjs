// Reproduce the original collision layout independently of texture generation.
// The LCG starts just after the four old canvas facades. Preserve the original
// colour draws for ledges and signs so the next tower stays in place.
export const sunDirection=[-.032,.185,-1];
export function district(){
  let seed=3975804057;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const blocks=[];
  for(let i=-5;i<5;i++)for(let j=-3;j<9;j++){
    const x=(i+.5)*150,z=-(j+.5)*150;
    const w=80+rand()*14,d=86+rand()*16,top=295+rand()*325;
    const type=Math.floor(rand()*4),accent=Math.floor(rand()*4);
    const near=Math.abs(x)<255&&z<125&&z> -1025;
    if(near){
      for(let y=24;y<top;y+=34){rand();rand();}
      if(Math.abs(x)<100)rand();
    }
    blocks.push({x,z,w,d,top,type,accent,near,id:blocks.length});
  }
  return blocks;
}

// Counterclockwise as seen from above. The corner facets face both streets.
export function outline(b,scale=1){
  const w=b.w/2,d=b.d/2,r=[9,14,6,12][b.type];
  return [[r-w,d],[w-r,d],[w,d-r],[w,r-d],[w-r,-d],[r-w,-d],[-w,r-d],[-w,d-r]]
    .map(([x,z])=>[b.x+x*scale,b.z+z*scale]);
}
export const tileWidth=6,tileHeight=40,columns=10;
