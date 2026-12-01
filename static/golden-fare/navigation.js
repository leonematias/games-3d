import {sites} from './fleet-care.js';
import {quayRoad} from './quay-road.js';
import {coordinates,EDGE,BLOCK,nearest,streetRoute,routeFrom,DOWNTOWN_Z,BRIDGE_X,ROAD} from './streets.js';
export function drawStreets(c,w,h,scale,xx,zz){
  c.fillStyle='#487779';c.fillRect(0,0,w,h);c.fillStyle='#778b80';c.fillRect(xx(BRIDGE_X-ROAD),zz(DOWNTOWN_Z+EDGE),2*ROAD*scale,(-DOWNTOWN_Z-2*EDGE)*scale);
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

export function navigation(canvas){
  const c=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
  return function draw(cab,goal,patrols=[],lastSeen=null,road=streetRoute(cab,goal),alternative=null,subject=null){
    const path=routeFrom(cab,goal,road);
    let scale=Math.min(2.58,Math.max(1.36,265/(66+Math.hypot(cab.x-goal.x,cab.z-goal.z)*.48)));
    let centerX=cab.x,centerZ=cab.z,anchorY=.57;
    if(alternative&&Math.hypot(goal.x-cab.x,goal.z-cab.z)>60){
      const points=[...path,...alternative],xs=points.map(p=>p.x),zs=points.map(p=>p.z);
      const left=Math.min(...xs),right=Math.max(...xs),top=Math.min(...zs),bottom=Math.max(...zs);
      scale=Math.min(scale,(w-36)/Math.max(1,right-left),(h-36)/Math.max(1,bottom-top));
      centerX=(left+right)/2;centerZ=(top+bottom)/2;anchorY=.5;
    }
    const ox=w*.50-centerX*scale,oy=h*anchorY-centerZ*scale;
    const xx=x=>ox+x*scale,zz=z=>oy+z*scale;
    drawStreets(c,w,h,scale,xx,zz);
    if(alternative){
      c.save();c.strokeStyle='#afe5df';c.lineWidth=2*scale;c.setLineDash([5,4]);c.beginPath();
      alternative.forEach((p,i)=>i?c.lineTo(xx(p.x),zz(p.z)):c.moveTo(xx(p.x),zz(p.z)));c.stroke();c.restore();
    }
    c.strokeStyle='#ffd05e';c.lineWidth=3.1*scale;c.lineCap=c.lineJoin='round';c.beginPath();path.forEach((p,i)=>i?c.lineTo(xx(p.x),zz(p.z)):c.moveTo(xx(p.x),zz(p.z)));c.stroke();
    const gx=Math.max(12,Math.min(w-12,xx(goal.x))),gz=Math.max(12,Math.min(h-12,zz(goal.z)));
    c.fillStyle='#f7c64d';c.beginPath();c.arc(gx,gz,8,0,Math.PI*2);c.fill();c.strokeStyle='#263c34';c.lineWidth=3;c.stroke();
    c.save();c.textAlign='center';c.font='bold 12px monospace';
    for(const s of sites){const x=xx(s.x),z=zz(s.z);if(x<9||x>w-9||z<10||z>h-10)continue;
      c.fillStyle=s.type==='dealer'?'#a77929':'#276458';c.fillRect(x-8,z-8,16,16);c.fillStyle='#fff1c8';c.fillText(s.type==='dealer'?'D':'G',x,z+4);}
    c.restore();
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
    for(const car of patrols)if(car.chasing){
      const x=xx(car.x),z=zz(car.z);
      c.fillStyle='#172b3a';c.fillRect(x-7,z-4,14,8);
      c.fillStyle='#ff726e';c.fillRect(x-6,z-3,6,6);c.fillStyle='#79bfff';c.fillRect(x,z-3,6,6);
    }
    c.save();c.translate(xx(cab.x),zz(cab.z));c.rotate(cab.yaw);c.beginPath();c.moveTo(0,-13);c.lineTo(9.5,9);c.lineTo(0,5);c.lineTo(-9.5,9);c.closePath();c.fillStyle='#fff8da';c.fill();c.strokeStyle='#20372f';c.lineWidth=2.5;c.stroke();c.restore();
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
