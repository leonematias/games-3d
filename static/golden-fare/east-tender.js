import * as T from 'three';
import {GLTFLoader} from '../castle-siege/vendor/GLTFLoader.js';
import {mergeGeometries} from '../destructable-meshes/vendor/BufferGeometryUtils.js';
import {propellerWash} from './harbor-launch.js';
import {waterShade} from './harbor-boats.js';

export function tenderRoute(){
  const points=[[207.13,-433],[207.13,-445],[211,-457],[222,-468],[237,-476],
    [252,-468],[261,-444],[256,-414],[247,-391],[231,-382],[218,-388],[210,-405],[207.13,-421]];
  const path=new T.CatmullRomCurve3(points.map(([x,z])=>new T.Vector3(x,0,z)),true,'centripetal');
  const length=path.getLength(),cruise=4.55,ramp=5.8,dwell=28,travel=length/cruise+ramp,period=travel+dwell;
  const p=new T.Vector3(),tangent=new T.Vector3();
  return {period,dwell,pose(time){
    const t=Math.max(0,((time%period)+period)%period-dwell),remaining=travel-t;
    const speed=cruise*Math.min(1,t/ramp,remaining/ramp);
    const distance=t<ramp?.5*cruise*t*t/ramp:remaining<ramp?length-.5*cruise*remaining*remaining/ramp:cruise*(t-ramp/2);
    const u=Math.max(0,Math.min(1,distance/length));
    path.getPointAt(u,p);path.getTangentAt(u,tangent);
    return {x:p.x,z:p.z,yaw:-Math.atan2(tangent.z,tangent.x),speed};
  }};
}

export function eastTender(scene,b){
  const timber='#84755e',iron='#4a5a56',paint='#c7b689',near={nearby:true};
  // The fixed landing stays at street level. The gangway slopes down to the floating finger.
  b.part(196.30,-.12,-431,4.29,.44,7.20,timber);
  for(const x of [194.64,197.98])for(const z of [-434.25,-427.76])
    b.part(x,-1.45,z,.24,2.65,.24,'#55594e',0,{g:b.cylinder});
  b.beam(197.95,.02,-431,203.35,-.88,-431,.18,1.78,'#86958d');
  for(const z of [-431.86,-430.14]){
    b.beam(197.95,.99,z,203.35,.10,z,.05,.05,iron);
    for(let j=0;j<=4;j++){const t=j/4;b.part(197.95+5.40*t,.48-.90*t,z,.05,.98,.05,iron);}
  }
  b.part(204.5,-.98,-432,2.47,.34,22.3,timber);
  for(let i=0;i<64;i++)b.part(204.5,-.798,-442.82+i*.344,2.43,.027,.308,i%5===0?'#9c8e73':i%3===0?'#9a8a74':'#a99a80',0,near);
  for(const x of [203.33,205.68])b.part(x,-1.21,-432,.19,.53,22.4,iron);
  for(const z of [-441,-434,-424]){
    b.part(205.81,-1.26,z,.26,.82,.36,'#323d39');
    b.part(203.31,-1.59,z,.29,3.12,.29,'#5c6056',0,{g:b.cylinder});
    b.part(203.31,.02,z,.34,.15,.34,paint,0,{g:b.cylinder});
    b.part(205.23,-.69,z,.13,.20,.34,'#49514d');
  }
  const ring=new T.TorusGeometry(.32,.075,7,21),ringBand=new T.TorusGeometry(.32,.081,7,3,.38);
  const flat={g:ring,nearby:true};b.part(194.53,.63,-429.61,1,1,1,'#c45533',Math.PI/2,flat);
  b.part(194.47,.63,-429.61,.085,.81,.81,'#8a8170',0,near);
  b.part(194.59,.63,-429.61,1,1,1,'#e9dbc4',Math.PI/2,{g:ringBand,nearby:true});
  const name=b.label('BASIN TENDERS','HARBOUR OFFICE','#254f50','#f0e5c6','sans-serif');
  for(const x of [195.25,197.35])b.part(x,1.64,-434.1,.12,3.31,.12,'#64766e');
  b.part(196.3,2.68,-434.1,2.43,.91,.14,iron);
  b.part(196.3,2.68,-434.00,2.38,.83,1,'white',0,{g:b.flat,m:name});
  b.part(196.3,2.68,-434.20,2.38,.83,1,'white',Math.PI,{g:b.flat,m:name});
  // The gate opens away from the sidewalk. The narrow fixed posts
  // protect the water edge at every position of its leaf.
  const hinge=new T.Group();hinge.name='Tender landing gate';hinge.position.set(194.26,0,-431.71);scene.add(hinge);
  const bars=[],bar=(x,y,z,w,h,d)=>{
    const g=new T.BoxGeometry(w,h,d);g.translate(x,y,z);bars.push(g);
  };
  for(const h of [.29,.64,.98])bar(0,h,.69,.076,.070,1.37);
  for(const z of [.09,1.30])bar(0,.63,z,.078,.78,.078);
  const leaf=new T.Mesh(mergeGeometries(bars),new T.MeshLambertMaterial({color:'#789085'}));
  leaf.castShadow=leaf.receiveShadow=true;hinge.add(leaf);bars.forEach(g=>g.dispose());
  const route=tenderRoute(),boat=new T.Group(),wash=propellerWash(scene,route,2.62,.75);
  boat.name='East Basin duty tender';boat.visible=false;scene.add(boat);
  const ready=new GLTFLoader().loadAsync('/games-3d/static/golden-fare/assets/basin-tender.glb').then(asset=>{
    const hull=asset.scene;hull.traverse(o=>{
      if(!o.isMesh)return;o.castShadow=o.receiveShadow=true;
      if(o.material.map){o.material.transparent=true;o.material.opacity=.54;o.material.color.set('#92a3a3');o.material.roughness=.21;o.material.metalness=.22;o.material.depthWrite=false;}
    });
    boat.add(hull);waterShade(boat,6,2.35);
  });
  // A bow profile and outboard silhouette keep the launch visible when its
  // cockpit hardware is smaller than a pixel in the normal driving lens.
  const lodParts=[];
  function piece(g,color){
    const geo=g.index?g.toNonIndexed():g,p=geo.getAttribute('position'),rgb=new T.Color(color),data=[];
    for(let i=0;i<p.count;i++)data.push(rgb.r,rgb.g,rgb.b);
    geo.setAttribute('color',new T.Float32BufferAttribute(data,3));geo.deleteAttribute('uv');lodParts.push(geo);
  }
  const shell=[],sections=[[-2.57,.77,.66],[-1.60,1.05,.74],[0,1.15,.79],[1.24,.90,.89],[2.37,.45,1.00],[2.98,.055,1.09]];
  function plate(a,b,c){shell.push(...a,...b,...c);}
  for(let k=1;k<sections.length;k++){
    const [x,w,y]=sections[k-1],[xx,ww,yy]=sections[k];
    for(const sign of [-1,1]){
      const a=[x,y,w*sign],b=[xx,yy,ww*sign],c=[x,.15,w*.56*sign],e=[xx,.16,ww*.55*sign];
      if(sign>0){plate(a,c,b);plate(b,c,e);}else{plate(a,b,c);plate(b,e,c);}
    }
    plate([x,y,-w],[x,y,w],[xx,yy,ww]);plate([x,y,-w],[xx,yy,ww],[xx,yy,-ww]);
  }
  const hullGeo=new T.BufferGeometry();hullGeo.setAttribute('position',new T.Float32BufferAttribute(shell,3));hullGeo.computeVertexNormals();piece(hullGeo,'#d57537');
  for(const [x,y,z,w,h,depth,color] of [[.39,1.11,0,1.1,.71,1.58,'#586965'],[-.92,.92,0,.64,.36,1.52,'#d4c4ac'],[-2.74,.75,0,.46,.95,.48,'#343c3a']]){
    const g=new T.BoxGeometry(w,h,depth);g.translate(x,y,z);piece(g,color);
  }
  const coarse=new T.Mesh(mergeGeometries(lodParts),new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
  lodParts.forEach(g=>g.dispose());coarse.name='Distant basin tender';scene.add(coarse);
  const forwardSeat=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),Math.PI/2);
  const helmAnchor=new T.Vector3(), helmRotation=new T.Quaternion(), wheelLeft=new T.Vector3(),wheelRight=new T.Vector3();
  const duty={hand:null},dock=[
    [192.87,.245,-431],[194.20,.18,-431],[197.95,.115,-431],
    [203.35,-.787,-431],[204.65,-.797,-431],[205.36,-.797,-432.64],
    [206.04,-.96,-432.73],[206.48,-1.39,-432.73],[206.98,-1.407,-432.71]
  ];
  const lengths=[0];for(let j=1;j<dock.length;j++)lengths.push(lengths[j-1]+Math.hypot(...dock[j].map((v,i)=>v-dock[j-1][i])));
  const distance=lengths.at(-1),walkTime=10,blend=T.MathUtils.smoothstep;
  function service(t){
    // Walk off, inspect the berth, return to the same helm, then cast off.
    const outward=t<13.0,pace=outward?-1:1;
    const walk=outward?Math.max(0,Math.min(1,(t-1.35)/walkTime)):Math.max(0,Math.min(1,(t-15.0)/walkTime));
    const travelled=(outward?1-walk:walk)*distance;
    let j=1;while(j<dock.length-1&&lengths[j]<travelled)j++;
    const a=dock[j-1],c=dock[j],u=(travelled-lengths[j-1])/(lengths[j]-lengths[j-1]);
    return {x:a[0]+(c[0]-a[0])*u,y:a[1]+(c[1]-a[1])*u,z:a[2]+(c[2]-a[2])*u,
      yaw:t>=11.35&&t<=15?Math.atan2(c[0]-a[0],c[2]-a[2])+Math.PI*(1-blend(t,11.35,14.85)):
        Math.atan2((c[0]-a[0])*pace,(c[2]-a[2])*pace),
      gait:walk>0&&walk<1?distance/walkTime:0,walked:outward?distance-travelled:travelled,
      sit:outward?1-blend(t,.18,1.35):blend(t,25,26.3),distance:travelled};
  }
  let full=false;
  return {ready,duty,update(time,cab){
    if(cab.x<12||cab.z> -190||cab.z< -668){
      boat.visible=coarse.visible=false;if(duty.hand)duty.hand(false);wash(time,false);return;
    }
    const t=((time%route.period)+route.period)%route.period,p=route.pose(time);
    const range=Math.hypot(cab.x-p.x,cab.z-p.z),active=range<190,onDeck=t>route.dwell;
    full=range<(full?86:78);boat.visible=full&&boat.children.length>0;coarse.visible=active&&!full;
    const bob=.032*Math.sin(time*1.41);
    if(active){
      const body=full?boat:coarse;body.position.set(p.x,-2.18+bob,p.z);
      body.rotation.set(.009*Math.sin(time*.95),p.yaw,.013*Math.sin(time*.73));
    }
    wash(time,active&&range<130);
    const position=service(Math.min(t,route.dwell));
    // Only swing while the attendant is within the gate approach.
    const open=Math.max(blend(t,8.0,9.1)*(1-blend(t,10.7,11.8)),blend(t,14.5,15.4)*(1-blend(t,17.3,18.3)));
    hinge.rotation.y=(cab.sightseeing?1:open)*Math.PI*.48;
    if(duty.hand){
      boat.updateMatrixWorld(true);
      helmAnchor.set(-.042,1.31,0).applyMatrix4(boat.matrixWorld);
      wheelLeft.set(.184,1.335,-.115).applyMatrix4(boat.matrixWorld);
      wheelRight.set(.184,1.335,.115).applyMatrix4(boat.matrixWorld);
      helmRotation.copy(boat.quaternion).multiply(forwardSeat);
      const seat={x:helmAnchor.x,y:helmAnchor.y,z:helmAnchor.z,yaw:p.yaw+Math.PI/2,rotation:helmRotation,left:wheelLeft,right:wheelRight,boat};
      duty.hand(full,position,seat,time,onDeck);
    }
  }};
}
