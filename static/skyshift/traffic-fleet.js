// Civilian traffic uses the same flight pivots as the cabs. Even a goods
// carrier stays inside the interchange's existing 5 m vehicle envelope.
import * as T from 'three';
import {mergeGeometries} from '../destructable-meshes/vendor/BufferGeometryUtils.js';
import {surface,designs,ribbon,signatures} from './night-fleet.js';
import {fleet} from './world.js';

const paint='#ffffff',graphite='#252a34',glass='#132739',silver='#9daeb2',band='#f5c583';
const led='#ff2c22',cold='#65f3ff',head='#fff3d2';
const liveries={
  Kite:['#eb522a','#bfdd50','#60b3c2','#e9ae33'],
  Pacific:['#197987','#935773','#34557e','#88aab3'],
  Sunbird:['#ffb41f','#ef6b38','#ffd475','#58928b'],
  Pearl:['#fff3dc','#9ebdef','#e9a09c','#84dbc5'],
  Comet:['#425ab7','#895298','#35898f','#c04140'],
  Freight:['#f88a24','#c09b51','#a64634','#688995'],
  Shuttle:['#38afa6','#ee7340','#67a6ce','#b0576e'],
  Courier:['#d8ee52','#ff5133','#42cce8','#a384dc']
};
const services={
  Freight:{
    hull:[[-2.41,.8,.27,.73],[-1.964,1.061,.13,.91],[-.77,1.157,.08,.841],[2.42,1.149,.162,.742]],
    glass:[[-2.28,.81,.67,.799],[-1.706,.989,.713,1.431],[-.937,.992,.751,1.503],[-.793,.956,.762,1.403]],
    lights:[[[.675,.537],[1.001,.537],[1.001,.824]],[[.985,1.553],[.985,1.691]]]
  },
  Shuttle:{
    hull:[[-2.436,.755,.278,.8],[-2.138,1,.143,.928],[1.903,1.101,.143,.89],[2.413,.914,.228,.833]],
    glass:[[-2.418,.727,.676,.891],[-1.904,.912,.818,1.635],[-1.48,.994,.81,1.773],[1.708,1.02,.81,1.771],[2.305,.896,.734,1.443]],
    lights:[[[.78,.491],[.78,1.362]],[[.321,1.559],[.631,1.559]]]
  },
  Courier:{
    hull:[[-1.874,.324,.539,.683],[-1.105,.666,.291,.819],[.758,.737,.225,.876],[1.686,.512,.454,.787]],
    glass:[[-1.456,.41,.621,.786],[-.36,.534,.656,1.201],[.295,.565,.754,1.246],[1.343,.349,.739,.924]],
    lights:[[[.062,.606],[.431,.761]],[[.708,.755],[.832,.905]]]
  }
};

// Moldings follow the width of the cabin at each longitudinal station.
// Keep every return attached when the body tapers towards the nose.
function fittings(name,body,trim,lights){
  for(const s of [-1,1]){
    if(name==='Freight'){
      // A ribbed power rail under the container, a two-tone driver's hatch
      // and protective corners keep the industrial van readable broadside.
      body.pod(paint,[[-1.93,s*1.019,.211,.199,.78],[-1.67,s*1.049,.164,.153,.887],[-.853,s*1.078,.177,.153,.827]]);
      trim.block(graphite,s*1.139,.514,-1.371,.078,.545,.591);
      body.block(paint,s*1.156,.504,-1.371,.055,.489,.543);
      trim.block(silver,s*1.19,.663,-1.214,.025,.041,.171);
      trim.block(graphite,s*1.139,.417,.809,.064,.304,3.093);
      for(let j=0;j<3;j++){
        const z=-.167+j*.983;
        trim.block('#4a5662',s*1.171,.436,z,.021,.208,.871);
        for(let k=0;k<5;k++)trim.block('#151c29',s*1.187,.45,z+.069*k-.35,.018,.124,.035);
        lights.block('#ff9e35',s*1.192,.309,z+.301,.021,.041,.171);
      }
      trim.block(graphite,s*.773,.419,-2.422,.143,.291,.074);
      lights.block(head,s*.764,.43,-2.464,.069,.164,.012);
      trim.block(silver,s*.39,.369,-2.418,.372,.053,.033);
      trim.block(graphite,s*.738,.289,2.421,.689,.198,.095);
      for(let i=0;i<4;i++)trim.block(silver,s*(.341+i*.151),.519,2.469,.063,.039,.039);
    }else if(name==='Shuttle'){
      // Silver articulated door frame, kick panels and a double waist stripe.
      trim.block(graphite,s*1.044,.875,-1.168,.102,1.347,.727);
      body.block(paint,s*1.095,.513,-1.168,.035,.558,.687);
      trim.block(silver,s*1.117,.871,-1.168,.024,1.303,.028);
      lights.block('#ffc352',s*1.104,.211,-1.168,.025,.028,.633);
      trim.block(graphite,s*1.061,.47,.616,.102,.443,2.709);
      for(let j=0;j<3;j++){
        const z=j*.89-.276;
        body.block(paint,s*1.092,.473,z,.058,.404,.866);
        trim.block(silver,s*1.126,.582,z,.018,.049,.861);
        trim.block(band,s*1.126,.508,z,.019,.019,.861);
      }
      for(const z of [-1.671,1.642]){
        trim.pod(graphite,[[z-.431,s*.815,.407,.084,.211],[z+.411,s*.815,.407,.084,.211]]);
        lights.block(cold,s*1.024,.141,z,.024,.026,.466);
      }
      trim.block(graphite,s*.681,.542,-2.445,.143,.369,.046);
      lights.block(head,s*.681,.562,-2.471,.062,.235,.014);
      trim.block(silver,s*.416,.511,2.425,.573,.038,.032);
    }else{
      // Tiny delivery skiff with a load case and a metal dorsal guard.
      trim.pod('#47525e',[[.504,s*.341,.248,.851,1.244],[.646,s*.333,.311,.839,1.277],[1.343,s*.336,.295,.849,1.113]],.046);
      trim.block(graphite,s*.756,.628,.575,.334,.129,.697);
      for(let j=0;j<4;j++){
        const z=.704+j*.111;
        trim.block(graphite,s*.991,.558+.045*j,z,.054,.163,.043);
      }
      body.pod(paint,[[-1.366,s*.501,.113,.453,.579],[-.36,s*.737,.351,.178,.55],[.766,s*.84,.369,.253,.718]]);
      trim.face(graphite,[[s*.523,.469,-1.343],[s*.914,.373,-.351],[s*1.034,.454,.803],
        [s*1.034,.603,.803],[s*.914,.461,-.351]]);
      lights.face('#ffcb58',[[s*.922,.408,-.34],[s*1.039,.512,.809],[s*1.039,.542,.809],[s*.922,.437,-.34]]);
      trim.block(graphite,s*.362,.682,1.671,.389,.245,.049);
    }
  }
}

function serviceParts(name,body,trim,lights,near){
  if(near)fittings(name,body,trim,lights);
  // A panel van has a separate driver's wedge and lashed cargo module.
  if(name==='Freight'){
    body.pod(paint,[[-.854,0,2.094,.564,1.639],[-.647,0,2.238,.562,1.88],[2.238,0,2.238,.524,1.89],[2.424,0,2.158,.481,1.766]],.157);
    trim.block(graphite,0,1.163,2.427,1.834,1.276,.027);
    if(near){
      for(const z of [-.571,.78,2.114])
        trim.pod(graphite,[[z-.064,0,2.312,.488,1.929],[z+.064,0,2.312,.488,1.929]],.126);
      for(let k=0;k<9;k++)trim.block('#62707a',0,.673+k*.117,2.448,1.484,.094,.027);
      trim.block(silver,0,1.164,2.473,.067,1.1,.036);
      for(const side of [-1,1]){
        trim.block(graphite,side*1.12,.721,.77,.039,.195,3.04);
        for(let k=0;k<10;k++)trim.block(band,side*1.141,.725,-.393+.26*k,.018,.127,.119);
        trim.block(graphite,side*1.13,1.329,.775,.024,.132,2.638);
        lights.block('#ffb039',side*1.158,1.339,.775,.034,.041,2.42);
        trim.block(graphite,side*.962,1.011,-1.64,.074,.525,.085);
      }
    }
  }else if(name==='Shuttle'){
    // Minibus with a floating roof, window mullions and illuminated route box.
    body.pod(paint,[[-2.146,0,1.771,1.456,1.543],[-1.615,0,2.061,1.598,1.841],[1.768,0,2.069,1.618,1.843],[2.306,0,1.87,1.419,1.546]]);
    trim.block(glass,0,1.147,2.332,1.746,.682,.074);
    if(near){
      trim.pod(graphite,[[-.905,0,1.211,1.795,1.914],[.867,0,1.211,1.798,1.914]]);
      for(let j=0;j<9;j++)trim.block(silver,0,1.912,j*.186-.74,1.059,.026,.079);
      for(const side of [-1,1]){
        for(let j=0;j<5;j++)trim.block(graphite,side*1.002,1.243,j*.804-1.594,.073,.799,.077);
        trim.block(silver,side*1.069,.862,.585,.076,.061,2.714);
        for(let j=0;j<4;j++)lights.block('#ffe9b5',side*1.021,1.517,j*.803-1.206,.037,.038,.607);
      }
      trim.block(graphite,0,1.502,-2.078,1.099,.221,.182);
      for(let j=-3;j<=3;j++)lights.block('#ffc639',j*.125,1.502,-2.184,.097,.081,.018);
    }
  }else{
    // One-seat dispatch sled. Narrow central canopy between two swept runners.
    for(const s of [-1,1]){
      body.pod(paint,[[-1.131,s*.595,.208,.387,.528],[.013,s*.733,.343,.288,.649],
        [1.242,s*.867,.415,.278,1.104],[1.717,s*.798,.388,.37,.954]],.069);
      if(near){
        trim.block(graphite,s*.801,.527,1.724,.344,.244,.032);
        trim.block(silver,s*.69,.465,-.291,.107,.123,1.207);
        for(let i=0;i<4;i++)trim.block(graphite,s*1.046,.461+.089*i,1.261,.033,.035,.346);
        lights.block(cold,s*.621,.471,-1.138,.118,.036,.017);
      }
    }
  }
}

// Coarse hulls keep the wheel-free silhouette at distance. The same station
// tables feed the close traffic models, so changing detail never swaps cars.
export function lowHull(name,near=false){
  const spec=designs[name]||services[name];
  const {hull,glass:roof}=spec;
  const [nose]=hull[0],[aft,w,,t]=hull.at(-1);
  const short=name==='Kite'||name==='Pearl',service=!!services[name];
  const shell=surface(),trim=surface(),lights=surface();
  const frame=(z,width,y,h)=>[[-width,y,z],[width,y,z],[width,h,z],[-width,h,z]];
  if(near)shell.pod(paint,hull.map(([z,x,b,t])=>[z,0,x*2,b,t]),.086);
  else shell.loft(paint,hull.map(([z,x,b,t])=>frame(z,x,b,t)));
  const roofRows=roof.length>5?[roof[0],roof[1],roof[Math.floor(roof.length/2)],roof.at(-2),roof.at(-1)]:roof;
  trim.loft(glass,roofRows.map(([z,x,b,h])=>[[-x,b,z],[x,b,z],[x*.81,h,z],[-x*.81,h,z]]));
  if(service)serviceParts(name,shell,trim,lights,near);
  else{
    const [, , ,peak]=roof[Math.floor(roof.length/2)];
    lights.face('#ffb332',frame(spec.marker+.11,.274,peak-.024,peak+.061));
    trim.face(graphite,frame(aft+.003,w,.202,t));
  }
  if(near)trim.pod(graphite,[[nose+.18,0,1.086,.255,.533],[nose+.84,0,1.416,.109,.417],[aft-.27,0,1.364,.105,.382]]);
  for(const side of [-1,1]){
    if(short){
      const tip=name==='Kite'?-1.975:-1.95;
      const pair=(z,x,width,y,h)=>frame(z,width,y,h).map(([a,b,c])=>[a+side*x,b,c]);
      shell.loft(paint,[pair(tip,.779,.225,.213,.737),pair(nose+.65,.793,.316,.159,.92)]);
      shell.loft(paint,[pair(aft-.726,.88,.213,.264,1.185),pair(aft,.874,.213,.297,name==='Kite'?1.377:1.043)]);
    }
    const tip=short?(name==='Kite'?-1.975:-1.95):nose;
    const y=short ? .512:hull[0][3]-.103;
    const edge=short ? .962:hull[0][1]-.04;
    const headPath=[[short ? .608:edge*.196,y],[edge,y]];
    if(service)ribbon(trim,graphite,headPath,tip-.014,side,.157);
    ribbon(lights,head,headPath,tip-.022,side,.073);
    for(const path of spec.lights||signatures[name])ribbon(lights,led,path,aft+.087,side,.086);
    const cx=name==='Courier' ? .794:name==='Pearl' ? .32:.615;
    const cy=name==='Courier' ? .541:.318;
    const width=name==='Courier' ? .119:.21;
    ribbon(lights,cold,[[cx-width,cy],[cx+width,cy]],aft+.088,side,.056);
  }
  return [[shell.geo(),1],[trim.geo(),0],[lights.geo(),3]];
}

// Pack the original cab panels once, without occupants, fleet numbers,
// landing gear or player effects. Material index 1 is the only repaintable
// surface. Glass, metal and LEDs retain their own finish in each instance.
function pack(parts,original){
  const geometries=parts.map(([source,kind])=>{
    const g=source.clone(),color=g.attributes.color,finish=new Float32Array(color.count);
    for(let i=0;i<color.count;i++){
      const painted=kind===1||original&&kind===0&&Math.abs(color.getX(i)-original.r)+
        Math.abs(color.getY(i)-original.g)+Math.abs(color.getZ(i)-original.b)<.0001;
      if(painted)color.setXYZ(i,1,1,1);
      finish[i]=painted?1:kind;
    }
    g.setAttribute('finish',new T.BufferAttribute(finish,1));
    return g;
  });
  return mergeGeometries(geometries).translate(0,-.67,0);
}
function closeModel(name,cabs){
  if(services[name])return pack(lowHull(name,true));
  const index=fleet.findIndex(spec=>spec.name===name),parts=[];
  const kinds={Body:0,Glass:2,'Running lights':3};
  cabs[index].car.traverse(o=>{
    if(o.isMesh&&Object.hasOwn(kinds,o.name))parts.push([o.geometry,kinds[o.name]]);
  });
  return pack(parts,new T.Color(fleet[index].color));
}

function trafficMaterial(){
  const m=new T.MeshStandardMaterial({vertexColors:true,metalness:.29,roughness:.46,side:T.DoubleSide});
  m.onBeforeCompile=shader=>{
    shader.vertexShader='attribute float finish; varying float surfaceKind;\n'+shader.vertexShader.replace('#include <color_vertex>',`
      surfaceKind=finish;
      vColor=color*mix(vec3(1.),instanceColor,float(finish==1.));
    `);
    shader.fragmentShader='varying float surfaceKind;\n'+shader.fragmentShader
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n if(abs(surfaceKind-2.)<.1)roughnessFactor=.18;')
      .replace('#include <opaque_fragment>','if(surfaceKind>2.5)outgoingLight=vColor.rgb;\n#include <opaque_fragment>');
  };
  return m;
}

export function trafficFleet(scene,cars,cabs){
  const names=Object.keys(liveries),styles=new Map();
  // Shuffle each pack so a route (every fourth slot) has no fixed body or
  // colour. Keep the assignment on the vehicle across merges and culling.
  let seed=281;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const packNames=[];
  for(const car of cars){
    if(!packNames.length){
      packNames.push(...names);
      for(let i=packNames.length-1;i>0;i--){
        const j=Math.floor(random()*(i+1));
        [packNames[i],packNames[j]]=[packNames[j],packNames[i]];
      }
    }
    car.style=packNames.pop();
    const colors=liveries[car.style];
    car.color=new T.Color(colors[Math.floor(random()*colors.length)]);
  }
  const material=trafficMaterial(),batches=[];
  for(const name of names){
    const capacity=cars.filter(c=>c.style===name).length;
    function batch(geometry,lod){
      const m=new T.InstancedMesh(geometry,material,capacity);
      m.name=name+' '+lod;m.frustumCulled=false;
      m.setColorAt(0,cars[0].color);
      m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.instanceColor.setUsage(T.DynamicDrawUsage);
      scene.add(m);batches.push(m);
      return m;
    }
    styles.set(name,{near:batch(closeModel(name,cabs),'near'),far:batch(pack(lowHull(name)),'far')});
  }
  return {
    batches,
    draw(car,matrix,d2){
      const model=styles.get(car.style);
      car.close=d2<(car.close?54:46)**2;
      const m=car.close?model.near:model.far;
      m.setColorAt(m.count,car.color);
      m.setMatrixAt(m.count++,matrix);
    }
  };
}
