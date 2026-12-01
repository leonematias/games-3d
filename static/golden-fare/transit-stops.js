import * as T from 'three';
import {canvasTexture} from './city.js';
import {busStops,boardingPhase} from './bus-service.js';

const flat=new T.PlaneGeometry(1,1),cube=new T.BoxGeometry(1,1,1);
const enamel=new T.MeshLambertMaterial({color:'#285b59'}),metal=new T.MeshLambertMaterial({color:'#8b9693'});
const paper=(w,h,draw)=>new T.MeshLambertMaterial({map:canvasTexture(w,h,draw)});
function lettering(g,label,x,y,size,color,width,weight=700){
  g.fillStyle=color;g.font=weight+' '+size+'px sans-serif';g.fillText(label,x,y,width);
}
function signs(stop){
  const harbor=stop.line==='17',ink=harbor?'#155955':'#354c68',gold='#ffd683',white='#fff8e4';
  const route=busStops.filter(s=>s.service===stop.service);
  const flag=paper(256,320,g=>{
    g.fillStyle=ink;g.fillRect(0,0,256,320);g.fillStyle=gold;g.fillRect(0,0,256,58);
    g.textAlign='center';lettering(g,'BUS STOP',128,43,39,'#223834',240);
    lettering(g,stop.line,128,225,194,white,233);lettering(g,'SAN PALOMA',128,284,29,white,228);
  });
  const fascia=paper(1024,96,g=>{
    g.fillStyle=ink;g.fillRect(0,0,1024,96);g.fillStyle=gold;g.fillRect(0,0,111,96);
    g.textAlign='center';lettering(g,stop.line,56,75,76,'#223834',98);
    g.textAlign='left';lettering(g,stop.name.toUpperCase(),133,75,75,white,865);
  });
  const schedule=paper(384,640,g=>{
    g.fillStyle=white;g.fillRect(0,0,384,640);g.fillStyle=ink;g.fillRect(0,0,384,132);
    lettering(g,'SAN PALOMA TRANSIT',19,37,24,white,346);
    lettering(g,stop.line+'  Local',18,108,66,white,350);
    lettering(g,'STOP SEQUENCE',19,186,32,ink,350);
    g.fillStyle=ink;g.fillRect(34,238,5,(route.length-1)*63);
    route.forEach((station,i)=>{
      const y=240+i*63;g.fillStyle=station===stop?'#c17631':ink;g.beginPath();g.arc(37,y,10,0,Math.PI*2);g.fill();
      lettering(g,station.name,62,y+9,29,ink,306,station===stop?750:500);
    });
    g.fillStyle=ink;g.fillRect(20,454,344,3);
    lettering(g,'DEPARTURES',20,501,30,ink,343);
    lettering(g,'Continuous loop service',20,548,27,ink,344,500);
    lettering(g,'Board at the front door',20,602,25,ink,345,500);
  });
  return {flag,fascia,schedule};
}
function piece(root,geo,mat,x,y,z,w,h,d,angle=0){
  const obj=new T.Mesh(geo,mat);obj.position.set(x,y,z);obj.scale.set(w,h,d);obj.rotation.y=angle;
  obj.receiveShadow=true;root.add(obj);return obj;
}
// Shelter +Z opens onto the roadway. The flag stands just forward of the
// entrance, leaving a clear path from the waiting area to the bus floor.
export function transitStops(scene,source,seats,solids,buses){
  const stops=busStops.map((s,i)=>{
    const root=new T.Group();root.name='Bus stop '+s.line+' · '+s.name;
    root.position.set(s.curbX+s.rx*s.shelterDepth-s.fx*3.8,.233,s.curbZ+s.rz*s.shelterDepth-s.fz*3.8);
    root.rotation.y=Math.atan2(-s.rx,-s.rz);scene.add(root);
    const shelter=source.clone(true);shelter.traverse(o=>{if(o.isMesh){o.castShadow=!o.material.transparent;o.receiveShadow=true;}});
    root.add(shelter);
    const {flag,fascia,schedule}=signs(s);
    piece(root,cube,enamel,0,2.88,.834,4.88,.45,.096);
    piece(root,flat,fascia,0,2.88,.884,4.84,.447,1);
    // The stone arcades leave less shelter depth. Keep the flag at the
    // same setback from the kerb independently of the back wall.
    const postX=-4.52,postZ=s.shelterDepth-.84;
    piece(root,cube,metal,postX,1.66,postZ,.078,3.32,.078).castShadow=true;
    piece(root,cube,enamel,postX,2.91,postZ,.078,.99,.80).castShadow=true;
    for(const side of [-1,1])piece(root,flat,flag,postX+side*.041,2.91,postZ,.79,.985,1,side*Math.PI/2);
    // Timetable case faces the street and can be read while waiting under cover.
    piece(root,cube,enamel,-.68,1.63,-.60,.75,1.18,.065);
    piece(root,flat,schedule,-.68,1.63,-.564,.71,1.14,1);
    const rider=seats[(i+1)%seats.length].clone();rider.position.set(.43,.57,-.46);rider.rotation.y=.06;root.add(rider);
    const p=new T.Vector3();
    for(const [x,z,w,d] of [[0,-.73,4.52,.09],[2.23,-.10,.13,1.38],[-1.69,-.11,.09,1.29],[postX,postZ,.09,.09]]){
      p.set(x,0,z);root.localToWorld(p);
      solids.push({x:p.x,z:p.z,w:s.axis==='x'?w:d,d:s.axis==='x'?d:w});
    }
    return {root,rider,stop:s,schedule,message:''};
  });
  return (c,time)=>{
    for(const board of stops){
      const {root,rider,stop,schedule}=board;
      const range=Math.hypot(root.position.x-c.x,root.position.z-c.z);
      root.visible=range<111;rider.visible=range<55;
      if(range>42)continue;
      const current=buses.find(a=>a.line===stop.line&&a.axis===stop.axis&&a.dir===stop.dir&&a.road===stop.road&&
        (a.position-stop.position)*a.dir<=.1&&Math.abs(a.position-stop.position)<26);
      const phase=current?.lastStop===stop?boardingPhase(current,time):null;
      let message=current?'Due at this stop':'Continuous loop service';
      if(phase!==null){
        const remaining=current.departure-time;
        message=remaining<.85?'Doors closing':'Boarding  ·  '+Math.ceil(remaining)+' s';
      }
      if(message===board.message)continue;
      board.message=message;
      const canvas=schedule.map.image,g=canvas.getContext('2d');
      g.fillStyle='#fff8e4';g.fillRect(14,513,360,49);
      lettering(g,message,20,548,27,'#223834',344,500);schedule.map.needsUpdate=true;
    }
  };
}

// One waiting rider per stop uses the same metre-scale walk and idle rigs as
// the street population. A completed boarding stays consumed until the coach
// has left and the player has moved out of sight.
export function stopQueues(person,buses){
  const lines=buses.filter(b=>b.line);
  const queues=busStops.map((s,i)=>{
    const rider=person(i+3,'idle',true);rider.pivot.name='Waiting at '+s.name;
    const walk=rider.mix.clipAction(T.AnimationClip.findByName(rider.clips,'walk'));walk.play().setEffectiveWeight(0);
    return {s,rider,walk,boarded:false};
  });
  // Simulation and rendering share a surveyed foot position. A rider under the
  // shelter is present even while the driver's view points down the other street.
  function locate(q,cab,time){
    const {s}=q,bus=lines.find(b=>b.lastStop===s);
    const phase=bus?boardingPhase(bus,time):null;
    const range=Math.hypot(s.curbX-cab.x,s.curbZ-cab.z);
    if(!bus&&range>65){
      q.boarded=false;
      q.touched=false;
    }
    q.progress=phase===null?0:T.MathUtils.clamp((phase-.98)/1.70,0,1);
    if(q.progress===1)q.boarded=true;
    const inward=.97-1.94*q.progress,back=.48*(1-q.progress);
    q.x=s.curbX+s.rx*inward-s.fx*back;
    q.z=s.curbZ+s.rz*inward-s.fz*back;
    return range;
  }
  return {
    contacts(cab,time,check,firstIndex){
      for(const [i,q] of queues.entries()){
        locate(q,cab,time);
        if(!q.boarded)check(q,q.x,q.z,firstIndex+i);
      }
    },
    update(cab,time,dt,frustum,bounds){
      for(const q of queues){
        const {s,rider,walk}=q,range=locate(q,cab,time);
        bounds.center.set(q.x,1,q.z);
        rider.pivot.visible=!q.boarded&&range<55&&(!frustum||frustum.intersectsSphere(bounds));
        if(!rider.pivot.visible)continue;
        rider.pivot.position.set(q.x,.233+.17*T.MathUtils.smoothstep(q.progress,.46,.67),q.z);
        rider.pivot.rotation.y=Math.atan2(-s.rx+.247*s.fx,-s.rz+.247*s.fz);
        const moving=q.progress>0&&q.progress<1;
        rider.action.setEffectiveWeight(moving?0:1);walk.setEffectiveWeight(moving?1:0);
        rider.animate(dt*(moving?.74:1),range*range,dt);
      }
    }
  };
}
