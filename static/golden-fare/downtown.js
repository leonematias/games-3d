import {quayRoad} from './quay-road.js';
import * as T from 'three';
import {BLOCK,DOWNTOWN_Z,EDGE,ROAD,coordinates,lightState,downtownAvenues,downtownStreets} from './streets.js';
import {canvasTexture} from './city.js';
import {makeSidewalks,signalSetback} from './sidewalks.js';
import {makeRoadDetails} from './street-detail.js';
import {streetLabels} from './street-labels.js';
import {downtownTexture,districtBatches} from './downtown-batches.js';
import {buildFinancialDistrict} from './financial-district.js';
import {atlasWorks} from './atlas-works.js';
import {eastBankLots} from './north-bank.js';
import {outerStreets} from './outer-streets.js';
import {ferryLanding} from './ferry-landing.js';
import {northQuay} from './downtown-quay.js';
import {financialPavement} from './financial-pavement.js';
import {meridianBridge,marineConcrete} from './meridian-bridge.js';

// Paired pedestrian heads use the signal poles already planted behind each ramp.
function pedestrianHeads(scene,b,sites){
  const faces=[false,true].map(walk=>new T.MeshBasicMaterial({map:canvasTexture(96,112,g=>{
    g.fillStyle='#17201e';g.fillRect(0,0,96,112);
    g.strokeStyle=g.fillStyle=walk?'#9bffcb':'#ff975a';g.lineCap='round';g.lineJoin='round';
    if(walk){
      g.beginPath();g.arc(56,22,8,0,Math.PI*2);g.fill();
      g.lineWidth=9;g.beginPath();
      g.moveTo(31,57);g.lineTo(39,40);g.lineTo(51,35);g.lineTo(62,49);g.lineTo(72,53);
      g.moveTo(51,37);g.lineTo(44,62);g.lineTo(61,79);g.lineTo(67,94);
      g.moveTo(44,62);g.lineTo(32,83);g.lineTo(23,94);g.stroke();
    }else{
      g.beginPath();g.roundRect(31,49,39,39,12);g.fill();
      g.lineWidth=8;g.beginPath();
      for(const [x,y] of [[35,33],[45,23],[55,20],[65,29]]){g.moveTo(x,y);g.lineTo(x,56);}
      g.moveTo(22,54);g.lineTo(37,77);g.stroke();
    }
  })}));
  const panel=new T.PlaneGeometry(.58,.69),heads=[];
  for(const site of sites)for(const side of [-1,1]){
    const along=site.axis==='x',back=ROAD+3.4;
    const nx=along?-side*.96:.28,nz=along?.28:-side*.96,yaw=Math.atan2(nx,nz);
    const x=site.x+(along?side:1)*back,z=site.z+(along?1:side)*back;
    b.part(x+nx*.21,2.62,z+nz*.21,.67,.79,.27,'#454740',yaw,{nearby:true});
    const head=new T.Mesh(panel,faces[0]);head.rotation.y=yaw;
    head.position.set(x+nx*.35,2.62,z+nz*.35);scene.add(head);heads.push({head,site});
  }
  return cab=>{
    for(const {head,site} of heads){
      head.visible=Math.abs(cab.z-site.z)<105&&Math.abs(cab.x-site.x)<105;
      head.material=faces[Number(site.walk)];
    }
  };
}

export function buildDowntown(scene,solids,streetTrees,tram,transitRiders,crossingSites=[],trees){
  const b=districtBatches(scene),near={nearby:true};
  const marketGuests=buildFinancialDistrict(b,solids,transitRiders);
  const updateWorks=atlasWorks(scene,b,eastBankLots[1],solids);
  const caisson=marineConcrete();
  const setOpen=meridianBridge(scene,b,solids,caisson);
  const asphalt=downtownTexture('/games-3d/meshes/files/Textures/Generated/city-asphalt.png');asphalt.repeat.set(85,85);
  scene.add(financialPavement(asphalt,b));
  b.part(0,-1.9,DOWNTOWN_Z-44,332,3.7,402,'#c5bdb0',0,{m:caisson});
  const tile=downtownTexture('concrete-walk.webp');tile.repeat.set(22,22);
  const walk=makeSidewalks(new T.MeshLambertMaterial({map:tile,color:'#dcd8ca'}),DOWNTOWN_Z);scene.add(walk.mesh);
  const markings=makeRoadDetails(canvasTexture),stripe={nearby:true,m:markings.white,shadow:false},centerline={nearby:true,m:markings.yellow,shadow:false};
  const paint='#ece8d9',yellow='#c6a44d',iron='#475754',signalCases='#ae8b45';
  const signals=[],labels=streetLabels(scene,downtownAvenues,downtownStreets);
  for(const [i,x] of coordinates.entries())for(const [j,line] of coordinates.entries()){
    const z=line+DOWNTOWN_Z;
    for(const direction of [-1,1]){
      for(let k=-7.6;k<8;k+=1.56){
        b.part(x+k,.014,z+direction*10.25,.68,.014,2.10,paint,0,stripe);
        b.part(x+direction*10.25,.014,z+k,2.10,.014,.68,paint,0,stripe);
      }
      for(const vertical of [true,false]){
        const flip=vertical?direction:-direction;
        const setback=signalSetback(x,line,flip,-direction);
        const px=x+flip*setback,pz=z-direction*setback;
        const hx=x+(vertical?3.35:-9.7)*direction,hz=z-(vertical?9.7:-3.35)*direction;
        b.part(px,2.72,pz,.23,5.44,.23,iron,0,{g:b.cylinder,nearby:true});
        b.beam(px,5.2,pz,hx,5.5,hz,.15,.14,iron,true);
        solids.push({x:px,z:pz,w:.24,d:.24,postRadius:.12});
        b.part(hx,4.96,hz,vertical?.42:.32,1.03,vertical?.32:.42,signalCases,0,near);
        for(const [k,col] of ['red','amber','green'].entries()){
          const sx=hx+(vertical?0:direction*.187),sz=hz+(vertical?direction*.187:0),sy=5.25-k*.30;
          b.part(sx,sy,sz,vertical?.233:.065,.232,vertical?.065:.233,'#252b28',0,near);
          signals.push({x:sx+(vertical?0:direction*.031),y:sy,z:sz+(vertical?direction*.031:0),ix:x,iz:z,axis:vertical?'z':'x',col});
        }
        if(direction===1&&i>0&&i<4&&j>0&&j<4){
          const angle=Math.atan2(-(hz-pz),hx-px),tx=px+(hx-px)*.69,tz=pz+(hz-pz)*.69;
          const name=vertical?downtownStreets[j]:downtownAvenues[i];
          b.part(tx,4.91,tz,3.5,.65,.085,'#28544d',angle,near);
          for(const side of [-1,1])labels.add('mast/'+name,tx+Math.sin(angle)*side*.046,4.91,tz+Math.cos(angle)*side*.046,3.43,.60,angle+(side<0?Math.PI:0));
        }
      }
    }
    if(i<4||j<4)for(const vertical of [true,false]){
      if(vertical?j===4:i===4)continue;
      const sx=vertical?x:x+36,sz=vertical?z+36:z,yaw=vertical?0:Math.PI/2;
      for(const side of [-1,1]){
        b.part(sx+Math.cos(yaw)*side*.15,.014,sz-Math.sin(yaw)*side*.15,.108,.014,47.0,yellow,yaw,centerline);
        for(let l=-18;l<=18;l+=9)
          b.part(sx+Math.cos(yaw)*side*4.75+Math.sin(yaw)*l,.014,sz-Math.sin(yaw)*side*4.75+Math.cos(yaw)*l,.13,.014,3.2,paint,yaw,stripe);
      }
      b.part(sx+4,.024,sz+7,.77,1,.77,'white',0,{g:markings.iron,m:markings.cover,nearby:true,shadow:false});
    }
  }
  labels.finish();
  function tree(x,z,h,variant){
    const form=trees.plane[variant%2],sw=variant%3?.69:.84;
    b.part(x,.24,z,1.62,.024,1.62,'#675e50',0,near);
    for(let k=-3;k<=3;k++)b.part(x+k*.19,.273,z,.038,.03,1.50,iron,0,near);
    if(variant%5!==0){
      const species=x>72?1:z>DOWNTOWN_Z+35?0:variant%3===0?2:3;
      const height=h*(species===2?.77:species===1?1.25:1);
      for(const {g,m,downtownGeometry} of streetTrees[species]){
        (downtownGeometry??g).userData.streetTree=true;
        b.part(x,.24,z,height,height,height,'#ffffff',variant,{m,g:downtownGeometry??g,nearby:true});
      }
      // The driving footprint is the trunk. The chase camera also needs the
      // lower crown when the cab pulls diagonally underneath a street tree.
      solids.push({x,z,w:.33,d:.33,cameraCrown:height*[.37,.13,.42,.38][species]});return;
    }
    form.wood.userData.streetTree=form.leaves.userData.streetTree=true;
    b.part(x,.24,z,h*sw,h,h*sw,'#d7c8ad',variant, {m:form.bark,g:form.wood,nearby:true});
    b.part(x,.24,z,h*sw,h,h*sw,variant%3?'#bbc39b':'#dbcb86',variant,{m:trees.leaf,g:form.leaves,nearby:true});
    solids.push({x,z,w:.33,d:.33});
  }
  function bench(x,z,yaw){
    for(const u of [-.62,.62])b.part(x+Math.cos(yaw)*u,.36,z-Math.sin(yaw)*u,.13,.27,.58,iron,yaw,near);
    for(const v of [-.20,0,.20])b.part(x+Math.sin(yaw)*v,.56,z+Math.cos(yaw)*v,1.84,.085,.15,'#8a7056',yaw,near);
    b.part(x+Math.sin(yaw)*.31,.86,z+Math.cos(yaw)*.31,1.84,.29,.079,'#92795e',yaw,near);
  }
  for(let i=0;i<4;i++)for(let j=0;j<4;j++){
    const cx=coordinates[i]+36,cz=DOWNTOWN_Z+coordinates[j]+36,seed=i*7+j*11;
    for(const sign of [-1,1]){
      for(const along of [-12,12]){
        tree(cx+sign*24.65,cz+along,6.1+((seed+along+20)%3)*.9,seed+along+20);
        tree(cx+along,cz+sign*24.65,6.6+((seed+along+20)%4)*.8,seed+along+24);
      }
      bench(cx+sign*24.0,cz+4,Math.PI/2);bench(cx-5,cz+sign*24.0,0);
      b.part(cx+sign*24.2,.78,cz+7,.54,1.06,.54,iron,0,{g:b.cylinder,nearby:true});
      b.part(cx+sign*24.2,1.33,cz+7,.57,.1,.57,'#89938a',0,{g:b.cylinder,nearby:true});
    }
  }
  // North Esplanade's station gardens sit between the low wall and the
  // viaduct. Leave both stair approaches and the rail envelope open.
  const stationWalks=[];
  function footpath(x,z,span,count){
    b.part(x,.046,z,span+1,.28,2.25,'#d7c7b1',0,{m:caisson});
    for(let i=0;i<count;i++)stationWalks.push({axis:'x',x,z:z+(i%2?.42:-.42),
      span,ground:.19,sideRoom:.1,offset:span*(.18+i*.49),speed:.97+.14*(i%3)});
  }
  for(const [a,c] of [[-148,-98],[-76,-43],[-39,3],[5,47],[50,87],[90,117],[128,152]])
    footpath((a+c)/2,-587.55,c-a,4);
  for(const x of [-139,-118,-64,-49,-30,-8,18,31,61,83,102,142]){
    const low=x>-104&&x<-40;
    b.part(x,.08,-590,6.35,.42,1.93,'#a5947e');
    b.part(x,.28,-590,6.11,.035,1.72,'#5b5137');
    tree(x,-590,low?4.2:6.3+(Math.abs(x)%3)*.65,Math.abs(x)+1);
    for(const d of [-2,2])b.part(x+d,-.64,-590,2.15,2.03,1.68,'#cada99',x,
      {g:trees.plane[0].leaves,m:trees.leaf,nearby:true});
  }
  // Low planters on the basin wall clear both the quay footpath and rail deck.
  for(const z of [-539,-515,-490,-466,-444,-409,-393,-368]){
    b.part(194.25,1.22,z,.89,.35,3.18,'#986345');
    b.part(194.25,1.42,z,.96,.085,3.25,'#cf9461');
    const form=trees.plane[Math.abs(z)%2];
    for(const [g,m] of [[form.wood,form.bark],[form.leaves,trees.leaf]])
      b.part(194.25,1.46,z,2.41,3.02,2.41,'#e3dea3',z,{g,m,nearby:true});
    for(const t of [-1,1])b.part(194.25,.82,z+t,.92,1.31,1.32,'#cada99',0,{g:form.leaves,m:trees.leaf,nearby:true});
  }
  // Populate the office side of the railway too.
  for(const x of [-121,-71,-21,29,79,129]){
    footpath(x,-608.3,34,3);
    tree(x-8,-610.55,5.8,Math.abs(x)+1);
  }
  // Continuous parapets define the quays, with a full-width gap at the bridge.
  for(const side of [-1,1]){
    if(side<0)b.part(-154,.47,DOWNTOWN_Z,.46,.95,308,'#e4dfd1',0,{m:caisson});
    else{
      const gaps=quayRoad.gates.map(z=>[z-quayRoad.gateWidth/2,z+quayRoad.gateWidth/2]);
      for(const lot of eastBankLots){
        const z=lot.z;gaps.push([z-.12,z+3.59]);
        for(const gateZ of [z+.19,z+1.77,z+3.28]){
          b.part(154,.46,gateZ,.19,.88,.19,'#596561',0,{g:b.cylinder});
          solids.push({x:154,z:gateZ,w:.19,d:.19,postRadius:.095});
        }
        b.part(154.39,.088,z+1.75,1.56,.19,3.9,'#c1ae82');
      }
      let from=DOWNTOWN_Z-154;
      for(const [end,restart] of [...gaps.sort((a,b)=>a[0]-b[0]),[DOWNTOWN_Z+154,0]]){
        b.part(154,.47,(from+end)/2,.46,.95,end-from,'#e4dfd1',0,{m:caisson});
        solids.push({x:154,z:(from+end)/2,w:.46,d:end-from,kind:'barrier'});
        from=restart;
      }
    }
    const edgeZ=DOWNTOWN_Z+side*154;
    if(side<0){
      for(const [from,to] of [[-154,-84.65],[-77.97,154]])b.part((from+to)/2,.47,edgeZ,to-from,.95,.46,'#e4dfd1',0,{m:caisson});
      for(const x of [-83.36,-81.48,-79.60])solids.push({x,z:DOWNTOWN_Z-153.93,w:.18,d:.18,postRadius:.09});
    }
    else for(const [from,to] of [[-154,12.6],[25.2,72-ROAD],[72+ROAD,136]])b.part((from+to)/2,.47,edgeZ,to-from,.95,.46,'#e4dfd1',0,{m:caisson});
  }
  const updateLanding=ferryLanding(scene,b,solids);outerStreets(b,solids,caisson);
  for(let x=13.1;x<25;x+=1.72){
    b.part(x,.46,DOWNTOWN_Z+154,.16,.92,.16,'#546461',0,{g:b.cylinder});
    solids.push({x,z:DOWNTOWN_Z+154,w:.16,d:.16,postRadius:.08});
  }
  const updateHeads=pedestrianHeads(scene,b,crossingSites);
  const quayside=northQuay(scene,b,tram,transitRiders);b.finish();
  const bulbs={},matrix=new T.Matrix4();
  for(const [name,color] of Object.entries({red:0xff5837,amber:0xffbc38,green:0x56e4a0})){
    const light=new T.InstancedMesh(new T.SphereGeometry(.119,8,6),new T.MeshBasicMaterial({color}),signals.length/3);
    light.frustumCulled=false;light.count=0;scene.add(light);bulbs[name]=light;
  }
  let lastTick=-1;
  function update(cab,time,camera,storyTrain){
    updateWorks(time);updateLanding(time);updateHeads(cab);b.update(cab);walk.update(camera);quayside.update(time,cab,storyTrain);
    // Let the bridge reveal distant tower silhouettes while the harbor keeps its own haze.
    const harbor=T.MathUtils.smoothstep(cab.z,-213,-115);
    scene.fog.density=.00175+harbor*.00235;
    const tick=Math.floor(time*5);if(tick===lastTick)return;lastTick=tick;
    const count={red:0,amber:0,green:0};
    if(Math.abs(cab.z-DOWNTOWN_Z)<EDGE+120)for(const s of signals){
      if(Math.hypot(s.x-cab.x,s.z-cab.z)>133||lightState(s.ix,s.iz,s.axis,time)!==s.col)continue;
      bulbs[s.col].setMatrixAt(count[s.col]++,matrix.makeTranslation(s.x,s.y,s.z));
    }
    for(const name of Object.keys(bulbs)){bulbs[name].count=count[name];bulbs[name].instanceMatrix.needsUpdate=true;}
  }
  return {update,stationWalks,passengerRail:quayside.passengerRail,storyRail:quayside.storyRail,setOpen,marketGuests,tenderDuty:quayside.tenderDuty,withDetailAt:b.withDetailAt,ready:quayside.ready};
}
