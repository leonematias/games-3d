// Floor limits for Nova's centre. Two fixed box footprints include clearance
// for her suit. The docks sit beyond the rear boundary.
const boxes=[-2.48,2.48];
const width=1.12, depth=.97;
export const distance=(a,b)=>Math.hypot(b.x-a.x,b.z-a.z);
export const inside=p=>Math.abs(p.x)<=4.75 && p.z>=-3.02 && p.z<=3.2 &&
  !boxes.some(x=>Math.abs(p.x-x)<width && Math.abs(p.z)<depth);

function clear(a,b) {
  // Slab intersection of the movement segment with both expanded boxes.
  return !boxes.some(x=>{
    let lo=0,hi=1;
    for(const [p,v,r] of [[a.x-x,b.x-a.x,width],[a.z,b.z-a.z,depth]]){
      if(Math.abs(v)<1e-9) {if(Math.abs(p)>=r) return false; continue;}
      const t=(-r-p)/v,u=(r-p)/v;
      lo=Math.max(lo,Math.min(t,u));hi=Math.min(hi,Math.max(t,u));
    }
    return lo<hi;
  });
}

export function path(start,point) {
  const end={x:Math.max(-4.75,Math.min(4.75,point.x)),z:Math.max(-3.02,Math.min(3.2,point.z))};
  if(!inside(end)) return [];
  if(clear(start,end)) return [end];
  // Shortest path around the eight corners. No steering or bumping needed
  // when a child taps a door from directly behind a box.
  const nodes=[start,end];
  for(const x of boxes) for(const i of [-1,1]) for(const j of [-1,1])
    nodes.push({x:x+i*(width+.015),z:j*(depth+.015)});
  const cost=nodes.map(()=>Infinity), previous=[];
  const remaining=new Set(nodes.keys());
  cost[0]=0;
  while(remaining.size){
    const k=[...remaining].reduce((a,b)=>cost[a]<cost[b]?a:b);
    if(!Number.isFinite(cost[k])) return [];
    if(k===1) break;
    remaining.delete(k);
    for(const n of remaining){
      const d=cost[k]+distance(nodes[k],nodes[n]);
      if(d<cost[n] && clear(nodes[k],nodes[n])){
        cost[n]=d; previous[n]=k;
      }
    }
  }
  const result=[];
  for(let n=1;n!==0;n=previous[n]) result.unshift(nodes[n]);
  return result;
}
