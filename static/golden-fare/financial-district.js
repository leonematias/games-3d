import {railwayWorkshops} from './railway-workshops.js';
import * as T from 'three';
import {civicLobbies,lobbyDepth} from './civic-lobbies.js';
import {waterlineTower} from './waterline-tower.js';
import {destinationFronts} from './destination-fronts.js';
import {eastBankLots,northBankLots} from './north-bank.js';
import {ferryGardens} from './ferry-gardens.js';
import {towerDetails} from './tower-details.js';
import {DOWNTOWN_Z,BLOCK,coordinates} from './streets.js';
import {downtownTexture,facadeMaterial} from './downtown-batches.js';

const knownFronts={
  '1/0/2':['CLOCKTOWER SQUARE','NORTH ESPLANADE','#67513e'],
  '3/2/3':['MERIDIAN EXCHANGE','THE TRADING HALL','#294d48'],
  '2/2/2':['ARCADE BOOKS','BOOKSELLERS  •  SINCE 1938','#413828'],
  '1/0/3':['NORTHLINE TERMINAL','REGIONAL RAIL  •  CONCOURSE','#28464d'],
  '2/3/2':['THE ORPHEUM','BOX OFFICE  •  UNION STREET','#672d37']
};
const shops=['LUCENT COFFEE','BAKER & VALE','PACIFIC SUPPLY','THE NEWSROOM','HOLLIS OPTICAL','STUDIO NORTH','ATLAS FLORAL','MARINER BOOKS','PALOMA PRINT','SALT & RYE','UNION TAILORS','PORTSIDE RECORDS'];
const masonry=['#e2d3bc','#bbb6a8','#ded9ce','#d3b99b','#c8c2b0'];
const glassTints=['#a5bfca','#9baeb6','#beada1','#bbc1bf','#9daeb4'];
const bayG=new T.PlaneGeometry(1,1);
function arcadeSpandrel(){
  // The opening is cut all the way back to the recessed shop glazing.
  const s=new T.Shape();s.moveTo(-.5,0);s.lineTo(-.37,0);s.lineTo(-.37,.48);
  s.bezierCurveTo(-.37,.84,-.18,.95,0,.95);s.bezierCurveTo(.18,.95,.37,.84,.37,.48);
  s.lineTo(.37,0);s.lineTo(.5,0);s.lineTo(.5,1);s.lineTo(-.5,1);s.closePath();
  const g=new T.ExtrudeGeometry(s,{depth:1,bevelEnabled:false,curveSegments:9});g.translate(0,-.5,-.5);return g;
}
export function buildFinancialDistrict(b,solids,riders){
  const marketGuests=[];
  const limestone=facadeMaterial('exchange-limestone.webp',12.8,14);
  const glass=facadeMaterial('meridian-glass.webp',14.6,20.4,true);
  const shop=new T.MeshLambertMaterial({map:downtownTexture('downtown-shops.webp')});
  const entryMap=new T.MeshLambertMaterial({map:downtownTexture('downtown-entrances.webp')});
  const portals=Array.from({length:4},(_,i)=>{
    const g=bayG.clone(),uv=g.attributes.uv;
    for(let j=0;j<uv.count;j++)uv.setXY(j,(i%2+.008+uv.getX(j)*.984)/2,(1-Math.floor(i/2)+.008+uv.getY(j)*.984)/2);
    return g;
  });
  const ashlar=new T.MeshLambertMaterial({map:downtownTexture('downtown-ashlar.webp')});
  ashlar.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
      vec3 worldP=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
      vec3 n=abs(normalize(mat3(instanceMatrix)*normal));
      vMapUv=(n.y>.75?worldP.xz:vec2(n.x>n.z?worldP.z:worldP.x,worldP.y)) / vec2(3.8,3.2);`);
  };
  const arch=arcadeSpandrel(),storefronts=Array.from({length:3},(_,i)=>{
    const g=bayG.clone(),uv=g.attributes.uv;
    for(let j=0;j<uv.count;j++)uv.setX(j,(i+.015+uv.getX(j)*.97)/3);return g;
  });
  const cylinder=b.cylinder,details=towerDetails(b);
  const destinationFront=destinationFronts(b);
  const civicLobby=civicLobbies(b,ashlar,arch,entryMap);
  function tower(x,z,w,d,bottom,height,style,seed,landmark=false){
    const classic=style%3!==1,tint=classic?masonry[seed%masonry.length]:glassTints[seed%glassTints.length];
    const shell=classic?limestone:glass,lip=classic?'#c5b79e':'#79898a';
    const profile=landmark?details.bevel:!classic&&seed%4===1?details.oval:!classic&&seed%3===0?details.wedge:seed%4===2?details.bevel:b.cube;
    const square=profile===b.cube;
    const scale=style===3?.88:.78;
    const fractions=landmark?[.64,.36]:classic&&height>55?[.61,.25,.14]:[.82,.18];
    let y=bottom;
    for(const [i,fraction] of fractions.entries()){
      const h=height*fraction;
      b.part(x,y+h/2,z,w,h,d,tint,0,{m:shell,g:profile});
      b.part(x,y+h+.07,z,w+.36,.31,d+.36,lip,0,{g:profile});
      details.terrace(x,y+h+.235,z,w,d,profile,seed+i);
      if(classic){
        // Real returns in the corner piers keep the sunlit edges visible from the street.
        if(square)for(const sx of [-1,1])for(const sz of [-1,1])
          b.part(x+sx*(w/2-.19),y+h/2,z+sz*(d/2-.19),.60,h+.2,.60,lip,0,{detailRange:185});
        if(landmark||i===0)for(const side of [-1,1])for(const p of [-.31,-.105,.105,.31])
          b.part(x+p*w,y+h/2,z+side*d/2,.32,h+.45,.45,lip,0,{detailRange:185});
      }else{
        for(const side of [-1,1]){
          b.part(x+side*w/2,y+h/2,z,.52,h+.58,.9,'#a5aaaa',0,{detailRange:185});
          if(i===0)for(const k of [.32,.66])b.part(x,y+h*k,z,w+.28,.28,d+.31,'#798686',0,{g:profile,detailRange:185});
        }
      }
      // Some slabs step back toward the service end, leaving a full floor terrace.
      if(!landmark&&square&&seed%2===1)z-=(1-scale)*d*.36;
      y+=h;w*=scale;d*=scale;
    }
    if(landmark){
      details.exchangeCrown(x,y+.27,z,w/scale,d/scale);
    }else if(height>32&&w>7){
      details.plantScreen(x,y+.27,z,w*.72,d*.55);
    }else{
      b.part(x-.8,y+1.0,z+.6,w*.56,2.0,d*.56,'#7b7f78');
      for(const k of [-1,1])b.part(x+k*w*.27,y+.65,z-d*.31,1.6,1.3,1.6,'#909287',0,{g:cylinder});
    }
  }
  function streetFront(x,z,width,depth,yaw,theme,ix,iz,face,address){
    const seed=ix*13+iz*7+face*3,sn=Math.sin(yaw),cs=Math.cos(yaw);
    function piece(u,y,out,w,h,d,col,options={}){
      b.part(x+u*cs+sn*(depth/2+out),y,z-u*sn+cs*(depth/2+out),w,h,d,col,yaw,{detailRange:options.nearby===false?0:89,...options});
    }
    const unit=width/6,entry=knownFronts[ix+'/'+iz+'/'+face];
    const portal=entry?({'MERIDIAN EXCHANGE':0,'NORTHLINE TERMINAL':1,'THE ORPHEUM':2,'CLOCKTOWER SQUARE':3}[entry[0]]):undefined;
    if(portal===0||portal===1){
      civicLobby(portal===1,x-depth/2,z,width,depth/6);
    }else{
      // The west parcel turns the south corner for one bay on the incoming fare route.
      const firstShop=address&&face===0?1:0;
      for(let i=firstShop;i<6;i++){
        const u=(i-2.5)*unit,f=(i+seed)%3,arcade=theme===0||theme===3;
        if(portal!==undefined&&(i===2||i===3))continue;
        piece(u,2.42,.025,unit-.14,4.38,1,'white',{g:storefronts[f],m:shop,nearby:false});
        if(arcade){
          piece(u,2.82,.77,unit,5.15,.86,'#cfc2a8',{g:arch,m:ashlar});
          piece(u-unit*.435,.41,.80,unit*.16,.32,1.05,'#c9b99e');
          piece(u-unit*.435,2.71,.83,unit*.155,.23,1.01,'#dbceb4');
        }else{
          piece(u-unit*.49,2.69,.22,.32,4.88,.45,'#aca796');
          if((i+seed)%3===0){
            piece(u,3.86,.86,unit-.32,.21,1.7,theme===1?'#436057':'#663d39');
            piece(u,3.68,1.65,unit-.32,.29,.15,theme===1?'#304d45':'#5a3130');
          }
        }
      }
      if(portal!==undefined){
        const width=unit*2;
        piece(0,4.58,.48,width-.12,8.66,.88,'#8b8170',{m:ashlar,nearby:false});
        piece(0,4.58,.94,width-.32,8.48,1,'white',{g:portals[portal],m:entryMap,nearby:false});
        for(const side of [-1,1]){
          piece(side*width*.507,4.48,1.03,.59,8.49,1.65,'#c1b39c',{m:ashlar});
          piece(side*width*.507,.66,1.09,.83,.84,1.85,'#9d927d',{m:ashlar});
          piece(side*width*.43,2.59,1.21,.27,.89,.23,'#efc77c');
        }
      }
    }
    if(entry){
      const permanent={nearby:false};
      if(portal===0){
        // A deep exchange portico reads in silhouette down the whole boulevard.
        for(const u of [-9.3,-6.5,6.5,9.3]){
          piece(u,.56,2.48,1.32,.63,1.34,'#b8aa8f',permanent);
          piece(u,4.36,2.48,.92,7.12,.92,'#d4c6a9',{g:cylinder,nearby:false});
          piece(u,7.98,2.48,1.37,.49,1.38,'#d8c9a9',permanent);
        }
        piece(0,8.42,1.68,21.3,.64,3.65,'#cab995',permanent);
        piece(0,9.98,1.73,20.9,.38,3.62,'#ad9976',permanent);
      }
      if(portal===3){
        // Leave Imani's boarding line clear on the south sidewalk of North Esplanade.
        const clockX=x+5.5,clockZ=z-depth/2-2.25;
        destinationFront('square',clockX,clockZ,0);
        solids.push({x:clockX,z:clockZ,w:1.36,d:1.36});
      }
      if(portal===1||portal===2){
        destinationFront(portal===1?'station':'theater',x+sn*depth/2,z+cs*depth/2,yaw,width);
        return;
      }
      const [title,sub,bg]=entry,span=title==='MERIDIAN EXCHANGE'?15.5:12.2;
      const signY=portal===undefined?5.02:9.03;
      piece(0,signY,1.36,span,1.22,2.68,bg);
      piece(0,signY+.02,2.71,span-.2,1.09,1,'white',{g:bayG,m:b.label(title,sub,bg,'#f2dfb0')});
      piece(0,signY-.66,1.38,span+.14,.12,2.78,'#b59f6d');
      for(let k=-5;k<=5;k++)piece(k*span/12,signY-.74,2.62,.14,.08,.13,'#ffda94');
    }else if((seed+face)%3===0){
      const col=theme%2?'#304a43':'#58463b';
      piece(unit,4.83,.35,unit*1.78,.66,.73,col);
      piece(unit,4.84,.73,unit*1.74,.57,1,'white',{g:bayG,m:b.label(shops[seed%shops.length],'',col,'#ead9b3','sans-serif')});
    }
  }
  for(let ix=0;ix<4;ix++)for(let iz=0;iz<4;iz++){
    const x=coordinates[ix]+BLOCK/2,z=DOWNTOWN_Z+coordinates[iz]+BLOCK/2;
    const seed=ix*11+iz*17+3,theme=seed%5,w=45+(seed%4)*.8,d=45.4+(seed%3)*.8;
    if(iz===3&&ix<2){marketGuests.push(...ferryGardens(b,solids,x,z,ix===1,riders));continue;}
    const core=Math.max(0,1-Math.hypot(ix-1.75,iz-1.65)/2.8);
    const sight=(x-6)/(-104-z);
    const historic=sight>-.45&&sight<.03;
    const waterfront=iz===3;
    const plinth=historic?6.7+(seed%3)*.82:waterfront&&ix!==3?10.2:8.2+(seed%4)*2.6+core*6.8;
    const westTenant=knownFronts[ix+'/'+iz+'/3']?.[0];
    const address=westTenant==='MERIDIAN EXCHANGE'?'exchange':westTenant==='NORTHLINE TERMINAL'?'station':null;
    const recess=address?lobbyDepth:0;
    // Keep the tower bearing on its podium and tuck the wharf roof behind the headhouse.
    const setback=address==='exchange'?1.4:recess;
    const upperX=x+setback/2,upperW=w-setback;
    b.part(x+recess/2,2.8,z,w-recess,5.17,d,masonry[theme]);
    b.part(upperX,5.46,z,upperW+.86,.44,d+.86,'#c6b9a2');
    b.part(upperX,5.68+(plinth-5.68)/2,z,upperW,plinth-5.68,d,masonry[theme],0,{m:limestone});
    b.part(upperX,plinth+.05,z,upperW+.56,.46,d+.56,'#b9b3a1');
    details.terrace(upperX,plinth+.30,z,upperW,d,b.cube,seed);
    solids.push({x,z,w,d,kind:'building'});
    for(const [face,yaw] of [0,Math.PI/2,Math.PI,-Math.PI/2].entries())
      streetFront(x,z,face%2?d:w,face%2?w:d,yaw,theme,ix,iz,face,address);
    if(historic){
      // The wharf conservation blocks retain their long market roofs and clerestories.
      if(iz===2){
        details.northlights(x,plinth+.32,z,w,d);
        if(ix===0)details.wharfTank(x-10,plinth+.32,z+d*.44);
      }else for(let i=-2;i<=2;i++){
        b.part(x+i*7.7,plinth+.95,z,5.3,1.36,d*.77,'#8e9b90');
        b.part(x+i*7.7,plinth+1.72,z,5.75,.20,d*.79,'#bcc1ae');
      }
      continue;
    }
    if(waterfront&&ix===3){
      // The waterfront steps down toward the bridge, with the twin garden
      // towers marking the eastern landing and the low lofts to its west.
      const rise=24+core*65+(seed*19%31);
      waterlineTower(b,details,glass,x,z,plinth,w,d,rise);
      continue;
    }
    if(waterfront){
      // Broad quay lofts leave sky between the bridge arches and the office district.
      const upper=ix===2?8.8:15.4,loftWidth=w*.76,loftDepth=d*.74;
      b.part(x,plinth+upper/2,z-3,loftWidth,upper,loftDepth,'#c6aa8c',0,{m:limestone});
      b.part(x,plinth+upper+.15,z-3,loftWidth+.64,.40,loftDepth+.64,'#b6a894');
      details.terrace(x,plinth+upper+.37,z-3,loftWidth,loftDepth,b.cube,seed);
      if(ix===2)details.wharfTank(x+13,plinth+upper+.43,z+8);
      else details.plantScreen(x-8,plinth+upper+.43,z+5,13,6);
      continue;
    }
    // Keep the historic wharf's diagonal sightline to the distant shore open.
    const viewX=6+(z+111)*.19;
    const corridor=Math.exp(-(((x-viewX)/43)**2));
    // Step the tallest office roofs up from the quay to the inland plazas.
    const officeHeight=(21+core*49+(seed*19%23))*(1-.78*corridor);
    const roofLimit=iz===2?80:86;
    const h=Math.min(officeHeight,roofLimit-plinth);
    if(seed%3===0&&(ix+iz)!==0){
      tower(x-4.2,z+2.2,w*.69,d*.82,plinth,h,theme,seed);
      tower(x+15.4,z-7.7,w*.25,d*.49,plinth,13+core*26,1,seed+1);
    }else{
      const east=(seed%2?1:-1);
      tower(x+east*9,z-5.1,w*.54,d*.71,plinth,h,theme,seed);
      tower(x-east*12.1,z+7.8,w*.36,d*.58,plinth,14+core*32+(seed%5)*3,theme+1,seed+3);
    }
  }
  // The deep east-bank lots carry office towers beside the industrial quays.
  for(const [i,{x,z,w,d}] of eastBankLots.entries()){
    if(i!==1)b.part(x,3.12,z,w+6,6.48,d+7,'#bdaf97',0,{m:limestone});
    if(i!==1)tower(x,z,w,d,6.36,[32,67,49,76][i],i+1,51+i*7);
  }
  // Denser rooflines beyond the playable streets complete the view at long intersections.
  const carriageShops=railwayWorkshops(b);
  for(const [i,{x,z,w,d}] of northBankLots.entries()){
    const s=i*11+5,h=(27+(s*9)%51)*(x< -60&&x> -150?.28:1);
    const ray=(x-6)/(-104-z);
    if(ray>-.44&&ray<.04){
      carriageShops.add(x,z,i);
    }else if(i===5){
      // The far end of Meridian Boulevard frames the copper lantern from the cab.
      tower(x,z,32,27,-.1,94,0,s,true);
    }else tower(x,z,w,d,-.1,h,s%5,s);
  }
  carriageShops.finish();
  return marketGuests;
}
