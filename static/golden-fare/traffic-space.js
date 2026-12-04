// Sixteen-metre cells fit a city bus and a taxi nose to tail.
const cell=16;
const key=(ix,iz)=>ix*4096+iz;
const solidCache=new WeakMap();
function solidIndex(solids){
  let cache=solidCache.get(solids);
  // The bridge barrier is inserted or removed when its state changes.
  if(cache&&cache.count===solids.length&&cache.last===solids.at(-1))return cache;
  const grid=new Map();
  let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
  solids.forEach((b,index)=>{
    const w=(b.w??2*b.postRadius)/2,d=(b.d??2*b.postRadius)/2;
    const x0=Math.floor((b.x-w)/cell),x1=Math.floor((b.x+w)/cell);
    const z0=Math.floor((b.z-d)/cell),z1=Math.floor((b.z+d)/cell);
    left=Math.min(left,x0);right=Math.max(right,x1);
    top=Math.min(top,z0);bottom=Math.max(bottom,z1);
    for(let x=x0;x<=x1;x++)for(let z=z0;z<=z1;z++){
      const id=key(x,z);
      if(!grid.has(id))grid.set(id,[]);
      grid.get(id).push(index);
    }
  });
  cache={grid,left,right,top,bottom,count:solids.length,last:solids.at(-1),neighborhood:new Map()};
  solidCache.set(solids,cache);
  return cache;
}

function collectCells(solids,cache,x0,z0,x1,z1){
  const indices=new Set();
  for(let x=Math.max(cache.left,x0);x<=Math.min(cache.right,x1);x++)
    for(let z=Math.max(cache.top,z0);z<=Math.min(cache.bottom,z1);z++){
      const bucket=cache.grid.get(key(x,z));
      if(bucket)for(const index of bucket)indices.add(index);
    }
  return [...indices].sort((a,b)=>a-b).map(i=>solids[i]);
}

// Conservative candidates, in original solver order. The caller tests exact geometry.
export function solidsInBounds(solids,left,top,right,bottom){
  return collectCells(solids,solidIndex(solids),Math.floor(left/cell),Math.floor(top/cell),
    Math.floor(right/cell),Math.floor(bottom/cell));
}
export function streetSolids(solids,x,z,radius){
  if(radius>cell)return solidsInBounds(solids,x-radius,z-radius,x+radius,z+radius);
  const cache=solidIndex(solids),i=Math.floor(x/cell),j=Math.floor(z/cell),id=key(i,j);
  if(!cache.neighborhood.has(id))
    cache.neighborhood.set(id,collectCells(solids,cache,i-1,j-1,i+1,j+1));
  return cache.neighborhood.get(id);
}

// Visit the portion of the segment in each column. Padding includes the cells
// on both sides of a street-grid edge, including a diagonal touching a corner.
export function segmentBlocked(solids,from,to,blocks){
  const cache=solidIndex(solids),dx=to.x-from.x,dz=to.z-from.z;
  const pad=.0001;
  const first=Math.max(cache.left,Math.floor((Math.min(from.x,to.x)-pad)/cell));
  const last=Math.min(cache.right,Math.floor((Math.max(from.x,to.x)+pad)/cell));
  for(let x=first;x<=last;x++){
    let a=from.z,b=to.z;
    if(Math.abs(dx)>pad){
      const near=Math.max(Math.min(from.x,to.x),x*cell-pad);
      const far=Math.min(Math.max(from.x,to.x),(x+1)*cell+pad);
      a=from.z+dz*((near-from.x)/dx);
      b=from.z+dz*((far-from.x)/dx);
    }
    const top=Math.max(cache.top,Math.floor((Math.min(a,b)-pad)/cell));
    const bottom=Math.min(cache.bottom,Math.floor((Math.max(a,b)+pad)/cell));
    for(let z=top;z<=bottom;z++){
      const bucket=cache.grid.get(key(x,z));
      if(bucket)for(const i of bucket)if(blocks(solids[i]))return true;
    }
  }
  return false;
}
// Each bucket contains the roster indices visible from that cell, in solver
// order. Moving inside a cell changes the actual pose but not this membership.
const offsets=[-1,0,1].flatMap(x=>[-1,0,1].map(z=>key(x,z)));
export function neighborhoodIndex(size){
  const buckets=new Map(),keys=[],views=[];
  function move(index,body){
    const next=key(Math.floor(body.x/size),Math.floor(body.z/size));
    const prev=keys[index];
    if(prev===next)return;
    if(prev!==undefined)for(const offset of offsets){
      const id=prev+offset,list=buckets.get(id);
      list.splice(list.indexOf(index),1);
      if(!list.length)buckets.delete(id);
    }
    for(const offset of offsets){
      const id=next+offset;
      let list=buckets.get(id);
      if(!list){list=[];buckets.set(id,list);}
      let at=list.length;
      while(at>0&&list[at-1]>index)at--;
      list.splice(at,0,index);
    }
    keys[index]=next;
    views[index]=buckets.get(next);
  }
  return {views,move,sync(bodies,extra){
    const count=bodies.length+(extra?1:0);
    if(count!==keys.length){keys.length=0;views.length=0;buckets.clear();}
    for(let i=0;i<bodies.length;i++)move(i,bodies[i]);
    if(extra)move(bodies.length,extra);
  }};
}

const contactIndices=new WeakMap();
export function trafficPairs(bodies){
  let grid=contactIndices.get(bodies);
  if(!grid){grid=neighborhoodIndex(cell);contactIndices.set(bodies,grid);}
  // Take a snapshot for this pass. A contact can move a body during resolution.
  grid.sync(bodies);
  const pairs=[];
  for(let i=0;i<bodies.length;i++){
    for(const j of grid.views[i])if(j>i)pairs.push(i,j);
  }
  return pairs;
}

// Clip a finite sight line to a rectangle, in the block or vehicle's frame.
export function boxEntry(x,z,dx,dz,w,d){
  let near=0,far=1;
  if(Math.abs(dx)<.0001){if(Math.abs(x)>w)return Infinity;}
  else{
    const a=(-w-x)/dx,b=(w-x)/dx;
    near=Math.max(near,Math.min(a,b));far=Math.min(far,Math.max(a,b));
  }
  if(Math.abs(dz)<.0001){if(Math.abs(z)>d)return Infinity;}
  else{
    const a=(-d-z)/dz,b=(d-z)/dz;
    near=Math.max(near,Math.min(a,b));far=Math.min(far,Math.max(a,b));
  }
  return near<=far?near:Infinity;
}
export function crossesBox(x,z,dx,dz,w,d){
  return boxEntry(x,z,dx,dz,w,d)!==Infinity;
}
