// Shared survey in metres. Curves, grades, collision, maps and rivals all use this centreline.
const mix=(a,b,t)=>a+(b-a)*t;
export function survey(coords){
  const points=coords.map(([x,z,y=0])=>({x,z,y})),length=(p,q)=>Math.hypot(q.x-p.x,q.z-p.z);
  const tangents=points.map((p,i)=>{
    const a=points[i-1]??p,b=points[i+1]??p;
    const slope=k=>(p[k]-a[k])/(length(a,p)||1)+(b[k]-p[k])/(length(p,b)||1);
    const norm=Math.hypot(slope('x'),slope('z'));
    return {x:slope('x')/norm,z:slope('z')/norm,y:a.y===p.y||b.y===p.y?0:slope('y')/2};
  });
  const out=[];
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],d=length(a,b),n=Math.ceil(d/2);
    for(let j=0;j<n;j++){
      const t=j/n,p={};
      for(const k of ['x','z','y'])p[k]=mix(a[k],b[k],t*t*(3-2*t))+t*(1-t)*d*((1-t)*tangents[i-1][k]-t*tangents[i][k]);
      out.push(p);
    }
  }
  out.push(points.at(-1));return measure(out);
}
export function measure(points){
  let d=0;
  points.forEach((p,i)=>{
    const a=points[i-1]??p,b=points[i+1]??p;
    d+=Math.hypot(p.x-a.x,p.z-a.z);p.at=d;
    p.yaw=Math.atan2(b.x-a.x,a.z-b.z);
    p.slope=(b.y-a.y)/Math.hypot(b.x-a.x,b.z-a.z);
  });
  return points;
}
const fork=[305,-206,27],peak=[518,-206,62],rim=[518,-132,62];
const edge=(id,name,from,to,coords)=>{const path=survey(coords);return {id,name,from,to,path,length:path.at(-1).at};};
export const ascent=edge('a','Cable Car Avenue','D','A',[
  [144,-288],[144,-276],[151,-262,1],[169,-256,2],[204,-256,4],[248,-256,6],[290,-256,6],[329,-256,6],[348,-264,6],
  [355,-282,6],[355,-302,6],[355,-336,6],[355,-360,8],[348,-379,11],[330,-386,14],[312,-379,17],
  [305,-360,20],[305,-339,21],[305,-310,21],[305,-275,24],[305,-239,26],[305,-220,27],fork]);
export const avenue=edge('b','Cable Car Avenue','A','S',[
  fork,[326,-206,27],[367,-206,30],[395,-214,33],[411,-243,36],[411,-286,40],[411,-319,40],
  [416,-368,45],[439,-398,49],[479,-402,53],[510,-376,56],[518,-340,59],[518,-274,62],[518,-227,62],peak]);
export const flowers=edge('c','Flower Street','A','S',[
  fork,[305,-190,27],[305,-144,32],[310,-124,34],[325,-117,36],[340,-125,38],[345,-144,40],
  [350,-169,42],[365,-178,44],[380,-170,46],[385,-145,48],[390,-125,50],[406,-118,52],
  [422,-126,54],[428,-150,56],[431,-184,59],[450,-204,62],[474,-206,62],peak]);
export const terrace=edge('d','Summit Terrace','S','R',[peak,[518,-185,62],[518,-152,62],rim]);
export const circle=edge('e','Observatory Circle','S','R',[peak,[556,-206,62],[583,-195,62],[592,-169,62],[581,-142,62],[556,-132,62],rim]);
export const descent=edge('f','Cypress Drive','R','H',[
  rim,[518,-109,62],[508,-60,56],[468,-16,49],[445,-3,45.5],[431,0,43.65],[422,0,42.48],[367,0,35.33],[356,0,33.9],[331,-10,30.5],[289,-49,25],[264,-103,18],
  [255,-141,13],[237,-166,9],[211,-176,6],[178,-176,3],[153,-170,1],[144,-156],[144,-144]]);
export const hills=[ascent,avenue,flowers,terrace,circle,descent];
export const width=7.4;
export const jump={from:187,to:197,lane:-4.65,height:1.2};
// Cypress Drive runs due west on the ramp. Its slope adds to the road grade.
export const rampSlope=yaw=>-Math.sin(yaw)*jump.height/(jump.to-jump.from);
export function stepJump(c,p,dt,oldHeight,x,z){
  if(c.flight){
    // Integrate in world coordinates. The road can fall away beneath the car.
    c.lift=Math.max(0,oldHeight+c.lift+c.upSpeed*dt-.5*9.81*dt*dt-c.y);
    c.upSpeed-=9.81*dt;
    if(!c.lift){c.flight=false;c.shock=.25;c.upSpeed=0;}
    return;
  }
  const line=p?.road===descent&&Math.abs((x-p.x)*Math.cos(p.yaw)+(z-p.z)*Math.sin(p.yaw)-jump.lane)<1.55;
  const gradient=jump.height/(jump.to-jump.from);
  if(line&&p.at>=jump.from&&p.at<=jump.to)c.lift=gradient*(p.at-jump.from);
  else if(c.lift>0){
    if(line&&p.at<jump.from){c.lift=0;return;}
    const along=(x-c.x)*Math.sin(p.yaw)-(z-c.z)*Math.cos(p.yaw);
    const tail=line&&along>0?dt*Math.min(1,(p.at-jump.to)/along):dt;
    c.flight=true;c.upSpeed=(c.y-oldHeight+along*gradient)/dt-9.81*tail;
    c.lift=Math.max(0,c.lift+along*gradient-.5*9.81*tail*tail);
  }
}
export const heightsBoundary={hillX:234,gateX:134,south:-153.19,north:-278.81};
export const inHeights=(x,z)=>x>=heightsBoundary.hillX||
  x>=heightsBoundary.gateX&&z<heightsBoundary.south&&z>heightsBoundary.north;
export const turn=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
export function sample(path,d,lane=0){
  d=Math.min(Math.max(d,0),path.at(-1).at);
  let lo=0,hi=path.length-1;
  while(hi-lo>1){const mid=(lo+hi)>>1;if(path[mid].at>d)hi=mid;else lo=mid;}
  const a=path[lo],b=path[hi],t=(d-a.at)/(b.at-a.at);
  const yaw=a.yaw+t*turn(a.yaw,b.yaw);
  return {x:mix(a.x,b.x,t)+Math.cos(yaw)*lane,z:mix(a.z,b.z,t)+Math.sin(yaw)*lane,
    y:mix(a.y,b.y,t),slope:mix(a.slope,b.slope,t),yaw,at:d};
}
const cells=new Map(),key=(x,z)=>Math.floor(x/24)*256+Math.floor(z/24);
for(const road of hills)for(let i=1;i<road.path.length;i++){
  const a=road.path[i-1],b=road.path[i],seg={a,b,road,dx:b.x-a.x,dz:b.z-a.z,len:b.at-a.at};
  for(let j=-1;j<=1;j++)for(let k=-1;k<=1;k++){
    const cell=key(a.x+j*24,a.z+k*24);
    if(!cells.has(cell))cells.set(cell,[]);
    cells.get(cell).push(seg);
  }
}
export function project(x,z,y,only){
  let best=Infinity,nearest,fraction;
  for(const s of cells.get(key(x,z))??[]){
    if(only&&only!==s.road)continue;
    const u=x-s.a.x,v=z-s.a.z,t=Math.max(0,Math.min(1,(u*s.dx+v*s.dz)/(s.len*s.len)));
    const error=(u-t*s.dx)**2+(v-t*s.dz)**2;
    // Vertical separation matters at the viaduct, never bias projection along a slope.
    const score=error+(Number.isFinite(y)&&Math.abs(y-mix(s.a.y,s.b.y,t))>9?400:0);
    if(score<best){best=score;nearest=s;fraction=t;}
  }
  if(!nearest)return null;
  const {road,a,len}=nearest,p=sample(road.path,a.at+fraction*len);
  p.road=road;p.dist=Math.hypot(x-p.x,z-p.z);return p;
}
// Use the renderer's triangle diagonal and cross-sections. On a hairpin
// the inner lane climbs the same height over a shorter distance.
export const asphaltBands=6;
// Clip the ramp to the 315 m city pavement and feather it flush over 2 m.
export function asphaltPoint(r,p,t){
  const x=p.x+t*Math.cos(p.yaw);
  let z=p.z+t*Math.sin(p.yaw),y=p.y;
  if(p.x<154){
    const edge=r===ascent?-274.5:-157.5,dist=r===ascent?z-edge:edge-z;
    const f=Math.max(0,Math.min(1,dist/2));
    y*=f*f*(3-2*f);
    if(dist<0)z=edge;
  }
  return {x,y,z};
}
const asphalt=new Map(),bucket=(i,j)=>i*256+j;
for(const r of hills){
  let prev;
  for(const p of r.path){
    const row=Array.from({length:asphaltBands+1},(_,i)=>{
      const t=width*(2*i/asphaltBands-1);
      return asphaltPoint(r,p,t);
    });
    if(prev)for(let i=0;i<asphaltBands;i++){
      for(const [a,b,c] of [[prev[i],prev[i+1],row[i+1]],[prev[i],row[i+1],row[i]]]){
        const bx=b.x-a.x,bz=b.z-a.z,cx=c.x-a.x,cz=c.z-a.z,det=bx*cz-bz*cx;
        if(Math.abs(det)<1e-7)continue;
        const tri={a,ux:cz/det,uz:-cx/det,vx:-bz/det,vz:bx/det,by:b.y-a.y,cy:c.y-a.y};
        for(let x=Math.floor(Math.min(a.x,b.x,c.x)/6);x<=Math.floor(Math.max(a.x,b.x,c.x)/6);x++)
          for(let z=Math.floor(Math.min(a.z,b.z,c.z)/6);z<=Math.floor(Math.max(a.z,b.z,c.z)/6);z++){
            const k=bucket(x,z);
            if(!asphalt.has(k))asphalt.set(k,[]);
            asphalt.get(k).push(tri);
          }
      }
    }
    prev=row;
  }
}
export function roadHeight(x,z,hint){
  if(x<157.5&&(z<=-274.5||z>=-157.5))return 0;
  let best=Infinity,y;
  for(const t of asphalt.get(bucket(Math.floor(x/6),Math.floor(z/6)))??[]){
    const dx=x-t.a.x,dz=z-t.a.z,u=t.ux*dx+t.uz*dz,v=t.vx*dx+t.vz*dz;
    if(u<-.00001||v<-.00001||u+v>1.00001)continue;
    const h=t.a.y+u*t.by+v*t.cy,d=Math.abs(h-(hint??0));
    if(d<best){best=d;y=h;}
  }
  return y??project(x,z,hint)?.y??0;
}
export function hillPose(c){
  if(!inHeights(c.x,c.z))return {y:0,pitch:0,roll:0};
  const s=Math.sin(c.yaw),k=Math.cos(c.yaw);
  const height=(u,v)=>roadHeight(c.x+u*k+v*s,c.z+u*s-v*k,c.y);
  const a=height(-.8,1.36),b=height(.8,1.36),d=height(-.8,-1.36),e=height(.8,-1.36);
  const pitch=Math.atan((a+b-d-e)/5.44);
  return {y:(a+b+d+e)/4,pitch,roll:Math.atan((b+e-a-d)*Math.cos(pitch)/3.2)};
}
// Split the two endpoint roads at their projected distances, then find a
// shortest path on the small junction graph. The viaduct is not a junction.
export function hillRoute(start,goal,grid){
  const graph={};
  const add=(a,b,pts)=>{
    const length=pts.reduce((s,p,i)=>i?s+Math.hypot(p.x-pts[i-1].x,p.z-pts[i-1].z):0,0);
    (graph[a]??=[]).push({b,pts,length});
    (graph[b]??=[]).push({b:a,pts:pts.slice().reverse(),length});
  };
  const cuts=[];
  for(const [id,p] of [['from',start],['to',goal]]){
    if(inHeights(p.x,p.z)){const q=project(p.x,p.z,p.y);if(q)cuts.push({...q,id});}
    else for(const [node,mouth] of [['D',ascent.path[0]],['H',descent.path.at(-1)]])
      add(id,node,[p,...grid(p,mouth),mouth]);
  }
  for(const road of hills){
    const stops=[{id:road.from,at:0},...cuts.filter(c=>c.road===road).sort((a,b)=>a.at-b.at),{id:road.to,at:road.length}];
    for(let i=1;i<stops.length;i++){
      const a=stops[i-1],b=stops[i];
      add(a.id,b.id,[sample(road.path,a.at),...road.path.filter((p,j)=>!(j%3)&&p.at>a.at&&p.at<b.at),sample(road.path,b.at)]);
    }
  }
  const queue=[{b:'from',length:0,pts:[]}],seen=new Set();
  while(queue.length){
    const next=queue.sort((a,b)=>b.length-a.length).pop();
    if(next.b==='to')return next.pts.filter((p,i,a)=>!i||Math.hypot(p.x-a[i-1].x,p.z-a[i-1].z)>.05);
    if(seen.has(next.b))continue;
    seen.add(next.b);
    for(const e of graph[next.b]??[])if(!seen.has(e.b))
      queue.push({b:e.b,length:next.length+e.length,pts:next.pts.concat(e.pts)});
  }
  return [];
}
