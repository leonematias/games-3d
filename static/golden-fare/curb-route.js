// A right-side passenger bay has one legal final heading. Find a route on
// the downtown grid which reaches that lane without a mid-block U-turn.
const courses=[[0,-1],[1,0],[0,1],[-1,0]];
const routeCache=new Map();
function crossing(grid,x,z){return grid.includes(x)&&grid.includes(z);}
function onward(grid,x,z,direction,bayX,bayZ,bayDirection){
  const key=[x,z,direction,bayX,bayZ,bayDirection].join(',');
  if(routeCache.has(key))return routeCache.get(key);
  const spacing=grid[1]-grid[0],queue=[{x,z,direction,cost:0,path:[]}],visited=new Set();
  while(queue.length){
    queue.sort((a,b)=>b.cost-a.cost);
    const current=queue.pop(),state=[current.x,current.z,current.direction].join(',');
    if(visited.has(state))continue;
    visited.add(state);
    if(current.x===bayX&&current.z===bayZ&&(current.direction+2)%4!==bayDirection){
      routeCache.set(key,current.path);return current.path;
    }
    for(const turn of [0,1,3]){
      const next=(current.direction+turn)%4,[dx,dz]=courses[next];
      const nx=current.x+dx*spacing,nz=current.z+dz*spacing;
      if(!crossing(grid,nx,nz))continue;
      queue.push({x:nx,z:nz,direction:next,cost:current.cost+spacing+(turn===3?2:turn),path:[...current.path,{x:nx,z:nz}]});
    }
  }
  return null;
}
export function curbRoute(cab,goal,standard,center,grid){
  const spacing=grid[1]-grid[0],snap=v=>Math.max(grid[0],Math.min(grid.at(-1),Math.round(v/spacing)*spacing));
  const z=goal.z-center,vertical=Math.abs(goal.x-snap(goal.x))<Math.abs(z-snap(z));
  const curb=vertical?goal.x-snap(goal.x):z-snap(z);
  if(Math.abs(curb)<3)return null;
  const bayDirection=vertical?(curb>0?0:2):(curb>0?1:3);
  const [bx,bz]=courses[bayDirection],gx=vertical?snap(goal.x):goal.x,gz=vertical?z:snap(z);
  const bayX=vertical?gx:(bx>0?Math.floor(gx/spacing):Math.ceil(gx/spacing))*spacing;
  const bayZ=vertical?(bz>0?Math.floor(gz/spacing):Math.ceil(gz/spacing))*spacing:gz;
  const dir=(Math.round(cab.yaw/(Math.PI/2))%4+4)%4,[dx,dz]=courses[dir];
  const cz=cab.z-center,px=dx?cab.x:snap(cab.x),pz=dz?cz:snap(cz);
  // A cab swings beyond the street centreline while turning through the
  // intersection that feeds the bay. Keep that junction available through
  // its full width until the cab has straightened onto the destination street.
  const inBayJunction=Math.abs(cab.x-bayX)<9&&Math.abs(cz-bayZ)<9;
  if(inBayJunction&&dx*bx+dz*bz===0){
    const along=(bayX-px)*dx+(bayZ-pz)*dz;
    const approach=along>.1?[{x:px,z:pz+center}]:[];
    return [...approach,{x:bayX,z:bayZ+center},{x:gx,z:gz+center}];
  }
  // Once on the final block, pull in even when the driver has passed the
  // projected center of the bay by a few metres.
  if(dir===bayDirection&&Math.abs((cab.x-gx)*bz-(cz-gz)*bx)<12&&
      (gx-cab.x)*bx+(gz-cz)*bz>=-3)return standard;
  const last=standard.at(-1),prev=standard.at(-2);
  if(prev&&last){
    const along=(last.x-prev.x)*bx+(last.z-prev.z)*bz;
    const first=standard[1],initial=standard[0];
    const continuing=(first.x-initial.x)*dx+(first.z-initial.z)*dz;
    if(along>0&&continuing>=-.1&&dir!==((bayDirection+2)%4))return standard;
  }
  // Treat the crossing occupied by the cab as available for a turn.
  const nextX=dx?(dx>0?Math.ceil((px-4)/spacing):Math.floor((px+4)/spacing))*spacing:px;
  const nextZ=dz?(dz>0?Math.ceil((pz-4)/spacing):Math.floor((pz+4)/spacing))*spacing:pz;
  if(!crossing(grid,nextX,nextZ)||!crossing(grid,bayX,bayZ))return null;
  const route=onward(grid,nextX,nextZ,dir,bayX,bayZ,bayDirection);
  if(!route)return null;
  const local=[{x:nextX,z:nextZ},...route,{x:gx,z:gz}];
  if((nextX-px)*dx+(nextZ-pz)*dz>.1)local.unshift({x:px,z:pz});
  const bends=local.filter((p,i)=>{
    if(!i||i===local.length-1)return true;
    const before=local[i-1],after=local[i+1];
    return (p.x-before.x)*(after.z-p.z)!==(p.z-before.z)*(after.x-p.x);
  });
  return bends.map(p=>({x:p.x,z:p.z+center}));
}
