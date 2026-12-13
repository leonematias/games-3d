import {avenues as studioAvenues,lanes as studioLanes,island} from './lantern-key.js';
import {chaseRange,sightOutline} from './police-sight.js';
import {hills,heightsBoundary} from './heights-road.js';
import {sites} from './fleet-care.js';
import {quayRoad} from './quay-road.js';
import {coordinates,EDGE,BLOCK,nearest,districtZ,streetRoute,routeFrom,DOWNTOWN_Z,BRIDGE_X,ROAD} from './streets.js';
export function drawStreets(c,w,h,scale,xx,zz){
  c.fillStyle='#487779';c.fillRect(0,0,w,h);c.fillStyle='#778b80';c.fillRect(xx(BRIDGE_X-ROAD),zz(DOWNTOWN_Z+EDGE),2*ROAD*scale,(-DOWNTOWN_Z-2*EDGE)*scale);
  if(xx(-144)>0&&xx(island.west)<w){
    c.fillStyle='#827769';c.fillRect(xx(island.west),zz(island.north),(island.east-island.west)*scale,172*scale);
    c.lineWidth=8.5*scale;c.strokeStyle='#ded0ab';c.beginPath();
    for(const x of studioAvenues){c.moveTo(xx(x),zz(-72));c.lineTo(xx(x),zz(72));}
    for(const z of studioLanes){c.moveTo(xx(-504),zz(z));c.lineTo(xx(z===0?-144:-288),zz(z));}c.stroke();
  }
  if(xx(610)>0&&xx(135)<w){
    c.fillStyle='#49604a';c.beginPath();c.ellipse(xx(420),zz(-209),204*scale,237*scale,0,0,2*Math.PI);c.fill();
    c.lineJoin='round';
    for(const road of hills){
      c.beginPath();
      road.path.forEach((p,i)=>{if(i%3===0||i===road.path.length-1)c.lineTo(xx(p.x),zz(p.z));});
      c.lineWidth=11*scale;c.strokeStyle='#36413b';c.stroke();
      c.lineWidth=7*scale;c.strokeStyle=road.id==='c'?'#ebb4a2':'#c7bc93';c.stroke();
    }
  }
  for(const center of [0,DOWNTOWN_Z]){
    if(zz(center+EDGE+12)<0||zz(center-EDGE-12)>h)continue;
    c.fillStyle=center?'#3e5052':'#41534c';c.fillRect(xx(-EDGE-12),zz(center-EDGE-12),(2*EDGE+24)*scale,(2*EDGE+24)*scale);
    for(let i=0;i<4;i++)for(let j=0;j<4;j++){
      const x=coordinates[i],z=coordinates[j]+center;c.fillStyle=(i+j)%3?'#53645a':'#596c59';
      c.fillRect(xx(x+9),zz(z+9),(BLOCK-18)*scale,(BLOCK-18)*scale);
      c.strokeStyle='#6d7969';c.lineWidth=.85*scale;
      for(const f of [.34,.66]){c.beginPath();c.moveTo(xx(x+BLOCK*f),zz(z+10));c.lineTo(xx(x+BLOCK*f),zz(z+BLOCK-10));c.stroke();}
      c.beginPath();c.moveTo(xx(x+10),zz(z+36));c.lineTo(xx(x+BLOCK-10),zz(z+36));c.stroke();
    }
    function lines(col,width){
      c.lineWidth=width*scale;c.strokeStyle=col;c.beginPath();
      for(const v of coordinates){c.moveTo(xx(v),zz(center-EDGE-4));c.lineTo(xx(v),zz(center+EDGE+4));c.moveTo(xx(-EDGE-4),zz(center+v));c.lineTo(xx(EDGE+4),zz(center+v));}
      c.stroke();
    }
    lines('#33473f',9);lines('#a6ad91',6.5);
  }
  if(zz(quayRoad.south)>=0&&zz(quayRoad.north)<=h&&xx(quayRoad.water)>0&&xx(EDGE)<w){
    c.fillStyle='#53615a';c.fillRect(xx(quayRoad.front),zz(quayRoad.north),(quayRoad.water-quayRoad.front)*scale,(quayRoad.south-quayRoad.north)*scale);
    c.lineWidth=3.8*scale;c.strokeStyle='#a6ad91';c.beginPath();
    c.moveTo(xx(quayRoad.spine),zz(quayRoad.north+2));c.lineTo(xx(quayRoad.spine),zz(quayRoad.south-2));
    for(const z of quayRoad.gates){c.moveTo(xx(EDGE),zz(z));c.lineTo(xx(quayRoad.spine),zz(z));}c.stroke();
  }
}

function sight(c,xx,zz,units,cab,{walls,tallVehicles,bridgeOpen}){
  const {hillX,gateX,north,south}=heightsBoundary;
  c.save();
  // Patrols only cover the two original districts and Meridian Bridge.
  c.beginPath();
  c.moveTo(xx(-300),zz(-720));c.lineTo(xx(hillX),zz(-720));
  for(const [x,z] of [[hillX,north],[gateX,north],[gateX,south],[hillX,south],[hillX,300],[-300,300]])
    c.lineTo(xx(x),zz(z));
  c.closePath();c.clip();
  c.lineJoin='round';c.lineWidth=2.6;
  for(const unit of units){
    if(!bridgeOpen&&districtZ(unit.z)!==districtZ(cab.z))continue;
    if(xx(unit.x+chaseRange)<0||xx(unit.x-chaseRange)>c.canvas.width||
       zz(unit.z+chaseRange)<0||zz(unit.z-chaseRange)>c.canvas.height)continue;
    c.beginPath();
    for(const p of sightOutline(unit,walls,tallVehicles))c.lineTo(xx(p.x),zz(p.z));
    c.closePath();
    c.fillStyle=unit.chasing?'rgba(255,44,68,.53)':'rgba(255,67,85,.34)';c.fill();
    c.strokeStyle=unit.chasing?'#ff9b9f':'#f58998';c.stroke();
  }
  c.restore();
}
function cruiser(c,unit,x,y,tx,ty){
  if(x<-15||x>c.canvas.width+15||y<-15||y>c.canvas.height+15)return;
  c.save();
  // Separate the light bar from the taxi arrow at bumper distance.
  const dx=x-tx,dy=y-ty,d=Math.hypot(dx,dy);
  if(d<30){
    const px=tx+30*(d?dx/d:1),py=ty+30*(d?dy/d:0);
    c.beginPath();c.moveTo(x,y);c.lineTo(px,py);c.strokeStyle='#ffe8d8';c.lineWidth=2;c.stroke();
    x=px;y=py;
  }
  c.translate(x,y);c.rotate(unit.yaw);
  c.lineJoin='round';c.lineWidth=2.5;c.strokeStyle=unit.chasing?'#fff2ef':'#bfe6ff';
  c.beginPath();c.moveTo(0,-14);c.lineTo(11,-5);c.lineTo(11,8);c.lineTo(-11,8);c.lineTo(-11,-5);c.closePath();
  c.fillStyle='#132741';c.fill();c.stroke();
  c.fillStyle='#ff394e';c.fillRect(-9,-3,8,8);
  c.fillStyle='#40baff';c.fillRect(1,-3,8,8);
  c.restore();
}
export function navigation(canvas){
  const c=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
  return function draw(cab,goal,patrols=[],lastSeen=null,road=goal&&streetRoute(cab,goal),alternative=null,subject=null,pursuit=null,overlay=null){
    const path=goal?routeFrom(cab,goal,road):null;
    let scale=!goal?1.45:Math.min(2.58,Math.max(1.36,265/(66+Math.hypot(cab.x-goal.x,cab.z-goal.z)*.48)));
    if(cab.sightseeing&&overlay)scale=4;
    let centerX=cab.x,centerZ=cab.z,anchorY=.57;
    if(alternative&&Math.hypot(goal.x-cab.x,goal.z-cab.z)>60){
      const points=[...path,...alternative],xs=points.map(p=>p.x),zs=points.map(p=>p.z);
      const left=Math.min(...xs),right=Math.max(...xs),top=Math.min(...zs),bottom=Math.max(...zs);
      scale=Math.min(scale,(w-36)/Math.max(1,right-left),(h-36)/Math.max(1,bottom-top));
      centerX=(left+right)/2;centerZ=(top+bottom)/2;anchorY=.5;
    }
    if(pursuit){
      centerX=cab.x;centerZ=cab.z;anchorY=.5;scale=(h-18)/(2*chaseRange);
    }
    const ox=w*.50-centerX*scale,oy=h*anchorY-centerZ*scale;
    const xx=x=>ox+x*scale,zz=z=>oy+z*scale;
    drawStreets(c,w,h,scale,xx,zz);
    if(pursuit)sight(c,xx,zz,patrols,cab,pursuit);
    if(alternative){
      c.save();c.strokeStyle='#afe5df';c.lineWidth=2*scale;c.setLineDash([5,4]);c.beginPath();
      alternative.forEach((p,i)=>i?c.lineTo(xx(p.x),zz(p.z)):c.moveTo(xx(p.x),zz(p.z)));c.stroke();c.restore();
    }
    if(goal){
      c.strokeStyle='#ffd05e';c.lineWidth=3.1*scale;c.lineCap=c.lineJoin='round';c.beginPath();path.forEach((p,i)=>i?c.lineTo(xx(p.x),zz(p.z)):c.moveTo(xx(p.x),zz(p.z)));c.stroke();
      const gx=Math.max(12,Math.min(w-12,xx(goal.x))),gz=Math.max(12,Math.min(h-12,zz(goal.z)));
      c.fillStyle='#f7c64d';c.beginPath();c.arc(gx,gz,8,0,Math.PI*2);c.fill();c.strokeStyle='#263c34';c.lineWidth=3;c.stroke();
      c.save();c.textAlign='center';c.font='bold 12px monospace';
      for(const s of sites){const x=xx(s.x),z=zz(s.z);if(x<9||x>w-9||z<10||z>h-10)continue;
        c.fillStyle=s.type==='dealer'?'#a77929':'#276458';c.fillRect(x-8,z-8,16,16);c.fillStyle='#fff1c8';c.fillText(s.type==='dealer'?'D':'G',x,z+4);}
      c.restore();
    }
    if(lastSeen){
      const x=Math.max(16,Math.min(w-16,xx(lastSeen.x))),z=Math.max(16,Math.min(h-16,zz(lastSeen.z)));
      c.save();c.translate(x,z);c.strokeStyle='#ffbf62';c.fillStyle='rgba(248,167,55,.22)';
      c.lineWidth=3;c.setLineDash([5,3]);c.beginPath();c.arc(0,0,14,0,Math.PI*2);c.fill();c.stroke();
      c.setLineDash([]);c.beginPath();c.moveTo(-4,-4);c.lineTo(4,4);c.moveTo(-4,4);c.lineTo(4,-4);c.stroke();c.restore();
    }
    if(subject){
      c.save();c.translate(xx(subject.x),zz(subject.z));c.rotate(Math.PI/4);
      c.fillStyle='#9de4f2';c.strokeStyle='#183742';c.lineWidth=2;
      c.fillRect(-5,-5,10,10);c.strokeRect(-5,-5,10,10);c.restore();
    }
    overlay?.(c,xx,zz);
    for(const unit of patrols)cruiser(c,unit,xx(unit.x),zz(unit.z),xx(cab.x),zz(cab.z));
    c.save();c.translate(xx(cab.x),zz(cab.z));c.rotate(cab.yaw);c.beginPath();c.moveTo(0,-13);c.lineTo(9.5,9);c.lineTo(0,5);c.lineTo(-9.5,9);c.closePath();c.fillStyle='#fff8da';c.fill();c.strokeStyle='#20372f';c.lineWidth=2.5;c.stroke();c.restore();
    if(!goal)return 0;
    const total=path.reduce((v,p,i)=>i?v+Math.hypot(p.x-path[i-1].x,p.z-path[i-1].z):0,0);
    if(road.length!==2)return total;
    // Blend the two centreline projections out of the estimate as the
    // cab straightens onto the last street and draws alongside the bay.
    const [from,to]=road,dx=to.x-from.x,dz=to.z-from.z,length=Math.hypot(dx,dz);
    if(!length)return total;
    const alignment=(dx*Math.sin(cab.yaw)-dz*Math.cos(cab.yaw))/length;
    const direct=Math.hypot(goal.x-cab.x,goal.z-cab.z);
    const blend=Math.max(0,Math.min(1,(64-direct)/32))*Math.max(0,Math.min(1,(alignment-.48)/.48));
    return total+(direct-total)*blend;
  };
}
