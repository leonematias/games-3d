import {solidsInBounds} from './traffic-space.js';

// Fit a straight walk along a block face once, after the buildings and shelters
// are installed. Keep a shoulder and a sidestep clear for the whole route.
export function fitSidewalkRoute(path,solids){
  const along=path.axis,across=along==='x'?'z':'x';
  const length=along==='x'?'w':'d',width=along==='x'?'d':'w';
  const start=path[along]-path.span/2,end=path[along]+path.span/2;
  const lanes=[path[across]];
  if(path.curb!==undefined){
    for(const inset of [1.05,1.4,1.75,2.1,2.45])lanes.push(path.curb+path.side*inset);
  }
  const left=Math.min(...lanes),right=Math.max(...lanes);
  const obstacles=[];
  const room=.75+path.sideRoom;
  const candidates=along==='x'?solidsInBounds(solids,start-.75,left-room,end+.75,right+room)
    :solidsInBounds(solids,left-room,start-.75,right+room,end+.75);
  for(const b of candidates){
    const margin=b.kind==='building'?.75:.42;
    const lo=b[along]-b[length]/2-margin,hi=b[along]+b[length]/2+margin;
    if(hi<=start||lo>=end)continue;
    const clearance=b[width]/2+margin+path.sideRoom;
    if(b[across]+clearance>left&&b[across]-clearance<right)
      obstacles.push({lo,hi,left:b[across]-clearance,right:b[across]+clearance});
  }
  obstacles.sort((a,b)=>a.lo-b.lo);
  let bestLength=0,bestStart=start,bestLane=path[across];
  for(const lane of lanes){
    let from=start;
    function consider(to){
      if(to-from>bestLength){bestLength=to-from;bestStart=from;bestLane=lane;}
    }
    for(const b of obstacles){
      if(lane<=b.left||lane>=b.right)continue;
      consider(b.lo);from=Math.max(from,b.hi);
    }
    consider(end);
    if(bestLength===end-start)break;
  }
  if(bestLength<6)return false;
  path[across]=bestLane;path[along]=bestStart+bestLength/2;
  path.span=bestLength;
  return true;
}

// Route anchors stay fixed after the sidewalk survey. Rank only nearby cells,
// keeping source order for residents whose routes have identical anchors.
export function indexSidewalkRoutes(paths){
  const size=32,buckets=new Map();
  let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
  paths.forEach((p,i)=>{
    const x=Math.floor(p.x/size),z=Math.floor(p.z/size);
    let column=buckets.get(x);
    if(!column){column=new Map();buckets.set(x,column);}
    if(!column.has(z))column.set(z,[]);
    column.get(z).push(i);
    left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,z);bottom=Math.max(bottom,z);
  });
  return function nearestRoutes(x,z,count){
    count=Math.min(count,paths.length);
    if(count<=0)return [];
    const cx=Math.max(left,Math.min(right,Math.floor(x/size)));
    const cz=Math.max(top,Math.min(bottom,Math.floor(z/size)));
    const found=[];
    function visit(ix,iz){
      const bucket=buckets.get(ix)?.get(iz);
      if(bucket)for(const i of bucket){
        const p=paths[i];
        found.push({i,distance:(p.x-x)**2+(p.z-z)**2});
      }
    }
    for(let ring=0;;ring++){
      const x0=cx-ring,x1=cx+ring,z0=cz-ring,z1=cz+ring;
      for(let ix=Math.max(left,x0);ix<=Math.min(right,x1);ix++){
        if(z0>=top)visit(ix,z0);
        if(ring&&z1<=bottom)visit(ix,z1);
      }
      for(let iz=Math.max(top,z0+1);iz<=Math.min(bottom,z1-1);iz++){
        if(x0>=left)visit(x0,iz);
        if(x1<=right)visit(x1,iz);
      }
      if(found.length<count)continue;
      found.sort((a,b)=>a.distance-b.distance||a.i-b.i);
      // A tie in the next ring can precede the kth route in source order.
      const unseenDistance=Math.min(x0>left?x-x0*size:Infinity,x1<right?(x1+1)*size-x:Infinity,
        z0>top?z-z0*size:Infinity,z1<bottom?(z1+1)*size-z:Infinity);
      if(unseenDistance>Math.sqrt(found[count-1].distance))
        return found.slice(0,count).map(row=>paths[row.i]);
    }
  };
}
