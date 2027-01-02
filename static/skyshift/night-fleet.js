// Night fleet. Coordinates in metres from the flight pivot, +Z aft.
// Each station cuts across an armoured hull [z, half beam, sole, belt].
// The glass has its own stations so the cabs needn't share a roof line.
import * as T from 'three';
import {paint} from './world.js';

export const designs={
  Sunbird:{
    hull:[[-2.43,.84,.42,.59],[-2.13,1.04,.23,.72],[-1.31,1.079,.1,.855],
      [.82,1.1,.1,.94],[1.93,1.109,.14,1.07],[2.39,1.02,.21,1]],
    glass:[[-1.78,.89,.76,.81],[-1.08,.94,.82,1.2],[-.37,.95,.84,1.416],
      [.11,.95,.84,1.46],[.721,.94,.84,1.451],[1.38,.91,.87,1.32],[2.25,.79,.91,1.04]],
    ribs:[2,4],marker:1.18
  },
  Kite:{
    hull:[[-1.68,.87,.19,.64],[-1.27,.99,.11,.77],[.86,.99,.11,.92],[1.6,.97,.17,1.12],[1.86,.84,.28,1.04]],
    glass:[[-1.53,.83,.46,.64],[-1.22,.9,.56,1.52],[-1.05,.91,.63,1.65],
      [-.76,.91,.64,1.71],[.04,.91,.68,1.74],[.95,.91,.78,1.69],[1.45,.85,.86,1.49],[1.78,.81,.98,1.07]],
    ribs:[3,4,5],marker:.74
  },
  Pacific:{
    hull:[[-2.49,.83,.38,.49],[-2.17,1.01,.21,.64],[-1.21,1.07,.12,.79],
      [1.4,1.07,.12,.83],[2.22,1,.28,.91],[2.48,.84,.46,.84]],
    glass:[[-2.05,.83,.6,.66],[-1.36,.93,.7,1.01],[-.58,.96,.72,1.27],
      [.12,.96,.73,1.34],[1.04,.94,.74,1.3],[1.64,.91,.76,1.16],[2.36,.78,.78,.86]],
    ribs:[2,4],marker:1
  },
  Pearl:{
    hull:[[-1.78,.7,.3,.63],[-1.52,.93,.14,.65],[-.89,1,.09,.62],
      [1.1,1,.09,.64],[1.7,.93,.18,.93],[1.93,.83,.27,.93]],
    glass:[[-1.83,.63,.48,.66],[-1.71,.78,.43,1.05],[-1.44,.85,.35,1.4],
      [-1,.92,.31,1.65],[-.5,.96,.25,1.77],[.04,.96,.24,1.81],[.65,.96,.25,1.76],
      [1.14,.92,.34,1.58],[1.49,.85,.56,1.27],[1.84,.74,.75,.94]],
    ribs:[3,5,6,7],marker:.65
  },
  Comet:{
    hull:[[-2.46,.54,.36,.53],[-2.06,.98,.23,.63],[-1.42,1.04,.16,.74],
      [.79,1.13,.1,.82],[1.93,1.17,.17,1.01],[2.42,1.03,.28,.99]],
    glass:[[-1.89,.59,.62,.68],[-.94,.82,.68,1.04],[-.26,.85,.7,1.24],
      [.49,.84,.71,1.29],[1.14,.81,.73,1.23],[2,.73,.85,1]],
    ribs:[2,4],marker:.87
  }
};

const alloy='#72818b',edge='#46505b',carbon='#242a33',rubber='#10141b',ink='#060a10';
const amber='#ffae45',ice='#56eeff',ivory='#fff4cf',red='#ff231e';
const glass='#101c29';
// Fine scale brushed grain in local coordinates. Repeat the same tile across
// every panel so highlights stay attached to the metal when the cab banks.
const grain=paint(512,512,c=>{
  let seed=18;
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  c.fillStyle='#f9f9f9';c.fillRect(0,0,512,512);
  for(let i=0;i<47500;i++){
    c.fillStyle=i%3?'#14142227':'#11111124';
    c.fillRect(rand()*512,rand()*512,i%7?1:rand()*15,.9);
  }
});
grain.wrapS=grain.wrapT=T.RepeatWrapping;

// Batch the bevels, insets and trim into one surface per finish. Quads are
// flat shaded except for the canopy which carries continuous arch normals.
export function surface(){
  const positions=[],colors=[],coords=[],normals=[];
  function face(color,points,smooth,uv){
    const tint=new T.Color(color);
    const [a,b,c]=points.slice(0,3).map(p=>new T.Vector3(...p));
    const n=b.sub(a).cross(c.sub(a)).normalize();
    const side=Math.abs(n.x)>.6,top=Math.abs(n.y)>.6;
    for(let j=2;j<points.length;j++)for(const k of [0,j-1,j]){
      const p=points[k];
      positions.push(...p);colors.push(tint.r,tint.g,tint.b);
      normals.push(...(smooth?smooth[k]:n.toArray()));
      coords.push(...(uv?uv[k]:[side?p[2]:p[0],top?p[2]:p[1]]));
    }
  }
  function geo(){
    const g=new T.BufferGeometry();
    for(const [name,data,item] of [['position',positions,3],['normal',normals,3],['color',colors,3],['uv',coords,2]])
      g.setAttribute(name,new T.Float32BufferAttribute(data,item));
    return g;
  }
  function join(color,a,b,closed=true){
    for(let i=0;i<a.length-(closed?0:1);i++){
      const j=(i+1)%a.length;
      face(color,[a[i],a[j],b[j],b[i]]);
    }
  }
  function loft(color,rings){
    face(color,[...rings[0]].reverse());
    for(let i=1;i<rings.length;i++)join(color,rings[i-1],rings[i]);
    face(color,rings.at(-1));
  }
  function block(color,x,y,z,w,h,d){
    const slice=t=>[[x-w/2,y-h/2,t],[x+w/2,y-h/2,t],[x+w/2,y+h/2,t],[x-w/2,y+h/2,t]];
    loft(color,[slice(z-d/2),slice(z+d/2)]);
  }
  // A chamfered longitudinal pod with independently changing beam and height.
  function pod(color,rows,bevel=.07){
    loft(color,rows.map(([z,x,w,b,t])=>{
      const r=Math.min(w*.4,(t-b)*.4,bevel),l=x-w/2,h=x+w/2;
      return [[l+r,b,z],[h-r,b,z],[h,b+r,z],[h,t-r,z],[h-r,t,z],[l+r,t,z],[l,t-r,z],[l,b+r,z]];
    }));
  }
  return {face,geo,join,loft,block,pod};
}

function canopy(body,windows,design,round,doors){
  const stations=design.glass;
  // Superellipse, from starboard sill over the roof to the port sill.
  const curve=(z,w,b,t)=>{
    const pts=[],p=round ? .92:.48;
    for(let i=0;i<=16;i++){
      const a=i*Math.PI/16,c=Math.cos(a);
      pts.push([w*Math.sign(c)*Math.abs(c)**p,b+(t-b)*Math.sin(a)**p,z]);
    }
    return pts;
  };
  const rows=stations.map(r=>curve(...r));
  const v=p=>new T.Vector3(...p);
  const normals=rows.map((row,i)=>row.map((_,k)=>{
    const across=v(row[Math.min(k+1,16)]).sub(v(row[Math.max(k-1,0)]));
    const aft=v(rows[Math.min(i+1,rows.length-1)][k]).sub(v(rows[Math.max(i-1,0)][k]));
    return across.cross(aft).normalize().toArray();
  }));
  for(let i=1;i<rows.length;i++){
    for(let k=1;k<=16;k++){
      const indices=[[i-1,k-1],[i-1,k],[i,k],[i,k-1]];
      const strip=data=>indices.map(([r,j])=>data[r][j]);
      const pane=doors&&(i===3||i===4)&&(k<=2||k>=15)
        ?doors[k<=2?1:-1].pane:windows;
      pane.face(glass,strip(rows),strip(normals));
    }
  }
  windows.face(glass,[...rows[0]].reverse());windows.face(glass,rows.at(-1));
  const offset=([x,y,z],d)=>[x*1.012,y+.009,z+d];
  for(const i of design.ribs){
    const row=rows[i];
    body.join(rubber,row.map(p=>offset(p,-.024)),row.map(p=>offset(p,.024)),false);
    body.join(edge,row.map(([x,y,z])=>[x*1.014,y+.012,z-.023]),row.map(([x,y,z])=>[x*1.014,y+.012,z-.016]),false);
  }
  for(const k of [2,13])for(let i=1;i<rows.length;i++){
    const rail=row=>[offset(row[k],0),offset(row[k+1],0)];
    body.join(carbon,rail(rows[i-1]),rail(rows[i]),false);
  }
}

const metalFinish=()=>new T.MeshStandardMaterial({vertexColors:true,metalness:.36,roughness:.57,envMapIntensity:.52,map:grain,side:T.DoubleSide});
const lampFinish=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
function attach(group,part,material,name){
  const mesh=new T.Mesh(part.geo(),material);
  mesh.name=name;group.add(mesh);
  return mesh;
}
function markings(car,spec,end,compact){
  const map=paint(384,160,c=>{
    c.fillStyle='#efe3cd';
    c.font='italic 900 158px Arial';c.textAlign='center';c.fillText(spec.id,192,137,340);
    c.clearRect(0,76,384,3);
  });
  const marks=surface();
  function stamp(points,color='#e2d6bd'){
    marks.face(color,points,null,[[0,0],[1,0],[1,1],[0,1]]);
  }
  for(const s of [-1,1]){
    const comet=spec.name==='Comet';
    const x=s*(compact?1.157:comet?1.219:1.158),z=compact?1.251:comet?1.212:1.474;
    const y=compact ? .636:.57,w=compact ? .327:comet ? .34:.407;
    stamp([[x,y-.16,z+s*w],[x,y-.16,z-s*w],[x,y+.16,z-s*w],[x,y+.16,z+s*w]],spec.name==='Pearl'?'#302e30':'#cec3af');
  }
  const [cx,cy]=({Sunbird:[-.653,.569],Pacific:[0,.597],Pearl:[0,.637],Kite:[-.313,.676],Comet:[0,.707]})[spec.name];
  stamp([[cx-.196,cy-.078,end+.075],[cx+.196,cy-.078,end+.075],[cx+.196,cy+.078,end+.075],[cx-.196,cy+.078,end+.075]]);
  attach(car,marks,new T.MeshBasicMaterial({map,vertexColors:true,side:T.DoubleSide,alphaTest:.35}),'Fleet number');
}

function liftVanes(car,compact){
  const blades=surface();
  for(const s of [-1,1])for(const t of [-1,1]){
    const x=s*.84,z=t*(compact?1.23:1.5);
    blades.pod(rubber,[[z-.31,x,.32,.02,.25],[z+.31,x,.32,.02,.25]]);
    blades.block(alloy,x,-.005,z,.21,.14,.38);
    blades.pod(edge,[[z-.21,x,.26,-.23,-.09],[z-.12,x,.3,-.23,.05],[z+.22,x,.3,-.23,.05],[z+.3,x,.26,-.23,-.09]],.026);
    for(let i=-2;i<=2;i++)blades.block(i%2?carbon:'#d59a51',x+s*.151,-.19,z+i*.08,.01,.05,.063);
    blades.block('#ed9c41',x+s*.165,.055,z,.012,.026,.28);
  }
  return attach(car,blades,metalFinish(),'Lift vanes');
}

// Stations are shared with the chase effects so each plume actually starts
// in the corresponding aperture. Values are x, height, width and cant.
const drives={
  Sunbird:[[.65,.31,.55,0]],
  Pacific:[[.585,.358,.795,0]],
  Pearl:[[.323,.306,.399,0]],
  Kite:[[.704,.333,.397,0]],
  Comet:[[.52,.342,.317,.13],[.88,.395,.253,.13]]
};

// Each outline is one side of the tail, read from the centre towards the edge.
// Traffic at distance uses the same light signatures as the high detail cabs.
export const signatures={
  Sunbird:[[[.22,.817],[.54,.817],[.63,.889],[1.009,.906]]],
  Kite:[[[.69,.825],[.914,.825],[.914,1.265],[.69,1.265]],[[.73,1.045],[.855,1.045]]],
  Pearl:[[[.827,.492],[.827,.949],[.877,.999],[.937,.999],[.987,.949],[.987,.492],[.827,.492]]],
  Pacific:[[[0,.77],[.77,.77],[.974,.811]]],
  Comet:[[[.455,.643],[.69,.925]],[[.65,.643],[.881,.925]],[[.848,.643],[1.075,.925]]]
};
export function ribbon(surface,color,path,z,s,width){
  for(let i=1;i<path.length;i++){
    const [a,b]=path[i-1],[x,y]=path[i];
    const r=.5*width/Math.hypot(a-x,b-y);
    const u=(b-y)*r,v=(x-a)*r;
    surface.face(color,[[s*(a-u),b-v,z],[s*(x-u),y-v,z],[s*(x+u),y+v,z],[s*(a+u),b+v,z]]);
  }
}

function tail(body,light,z,color,name){
  function cross(c,rows){body.pod(c,rows.map(([d,w,b,t])=>[z+d,0,w,b,t]),.067);}
  if(name==='Kite'){
    // An upright split cargo hatch framed by two red crash pillars.
    cross(carbon,[[-.67,1.9,.186,1.605],[-.2,1.89,.162,1.497],[.02,1.81,.28,1.417]]);
    body.block(rubber,0,.91,z+.021,.038,1.033,.019);
    for(let i=0;i<5;i++)body.block(edge,0,.277+i*.036,z+.036,.64,.013,.03);
  }else if(name==='Pacific'){
    // Low boat tail. The nickel waist wraps around the full-width brake line.
    cross(color,[[-.66,2.12,.185,1.02],[-.225,2.039,.272,.946],[.04,1.872,.329,.794]]);
    cross('#adb8c4',[[-.445,2.151,.719,1.005],[.024,2.012,.713,.881]]);
    body.block(ink,0,.76,z+.046,1.91,.104,.028);
    body.block(alloy,0,.473,z+.05,1.714,.025,.023);
  }else if(name==='Pearl'){
    // A glazed central hatch nests between the two high ceramic fenders.
    cross(rubber,[[-.417,1.554,.169,1.058],[.019,1.441,.204,.89]]);
    cross(glass,[[-.575,1.35,.527,1.132],[-.119,1.31,.505,.986],[.044,1.126,.494,.954]]);
    body.block(alloy,0,.48,z+.05,1.045,.017,.015);
  }else if(name==='Comet'){
    cross(ink,[[-.73,2.185,.19,.978],[-.17,2.285,.235,1.012],[.03,2.029,.313,.943]]);
    for(const y of [.472,.541,.863,.932])body.block(edge,0,y,z+.043,.177+y*.521,.025,.055);
    body.block(ink,0,.703,z+.05,.452,.207,.025);
  }else{
    // Recess the grille between the two halves of Sunbird's stepped tail.
    body.pod(ink,[[z-.15,0,.56,.32,1],[z+.006,0,.46,.34,.98]],.03);
    for(let j=0;j<7;j++)body.block(carbon,0,.425+j*.06,z+.013,.24+j*.017,.019,.024);
    cross(carbon,[[-1.03,1.45,1.12,1.357],[-.27,1.51,.932,1.165],[0,1.42,.909,1.02]]);
  }
  for(const s of [-1,1]){
    const pod=(c,rows,r=.055)=>body.pod(c,rows.map(([d,x,w,b,t])=>[z+d,s*x,w,b,t]),r);
    const panel=(c,points,d=.047)=>body.face(c,points.map(([x,y])=>[s*x,y,z+d]));
    if(name==='Kite'){
      pod(color,[[-.79,.907,.315,.24,1.612],[-.224,.883,.461,.213,1.53],[.037,.837,.446,.274,1.374]],.089);
      body.block(glass,s*.307,1.12,z+.039,.527,.494,.025);
      body.block(ink,s*.828,1.04,z+.045,.345,.555,.034);
      body.block(color,s*.32,.677,z+.041,.55,.309,.028);
      for(let j=0;j<4;j++)body.block(carbon,s*.819,.508+j*.047,z+.048,.322,.024,.021);
      for(const y of [.608,1.207])body.block(alloy,s*1.098,y,z-.23,.025,.092,.161);
    }else if(name==='Pearl'){
      pod(color,[[-.95,.894,.448,.179,1.179],[-.55,.854,.536,.192,1.235],
        [-.187,.85,.573,.221,1.147],[.051,.861,.454,.314,1.057]],.108);
      body.block(ink,s*.904,.742,z+.061,.252,.595,.028);
      body.block(alloy,s*.894,.393,z+.052,.236,.033,.021);
    }else if(name==='Comet'){
      pod(color,[[-1.27,.912,.465,.737,1.061],[-.47,.928,.496,.658,1.277],
        [-.12,.953,.486,.613,1.177],[.04,.84,.577,.548,.993]]);
      panel(rubber,[[.359,.599],[.918,.599],[1.111,.949],[.623,.949]],.052);
      panel(color,[[.071,.266],[.286,.294],[.591,.975],[.432,.994]],.054);
      for(let j=0;j<4;j++){
        const d=z-.754+j*.108;
        body.block(ink,s*.902,1.211+j*.014,d,.302,.028,.061);
      }
    }else if(name==='Pacific'){
      pod('#a9b6bf',[[-.995,.951,.421,.78,1.042],[-.49,.923,.425,.718,1.012],[.024,.887,.267,.728,.881]]);
      body.block(color,s*.935,.593,z-.036,.144,.206,.088);
      body.block(alloy,s*.742,.661,z+.054,.281,.019,.021);
    }else{
      pod(carbon,[[-.371,.61,.958,.181,1.064],[.042,.617,.968,.232,.986]],.098);
      panel('#353842',[[.093,.25],[.972,.25],[1.098,.39],[1.098,.857],[.98,.985],[.23,.985],[.137,.46],[.093,.43]]);
      panel(edge,[[.115,.43],[.218,.99],[.232,.99],[.139,.44]],.049);
      panel(ink,[[.199,.746],[1.075,.821],[.991,.978],[.209,.978]],.051);
      pod(color,[[-.832,.863,.581,.901,1.237],[-.29,.834,.609,.88,1.21],[.051,.816,.518,.921,1.017]]);
      for(const [width,c,dy] of [[.099,edge,.012],[.079,ink,.015]]){
        body.face(c,[[s*(.69-width),1.173+dy,z-.225],[s*(.69+width),1.173+dy,z-.225],
          [s*(.67+width),1.039+dy,z-.023],[s*(.67-width),1.039+dy,z-.023]]);
      }
      body.block(edge,s*.304,.565,z+.049,.134,.167,.009);
      body.block(carbon,s*.304,.565,z+.055,.116,.15,.007);
      for(const dy of [-.051,.051])body.block(alloy,s*.304,.565+dy,z+.06,.017,.014,.008);
      for(let j=0;j<3;j++)body.block(ink,s*.415,1.315-j*.052,z-.86+j*.192,.294,.021,.072);
    }
    const width=name==='Pearl' ? .041 : name==='Pacific' ? .039 : .058;
    for(const path of signatures[name]){
      ribbon(light,'#981320',path,z+.078,s,width+.029);
      ribbon(light,red,path,z+.08,s,width);
      ribbon(light,'#ff9586',path,z+.082,s,width*.32);
    }
    for(const [x,y,w,a] of drives[name]){
      const vent=(part,c,h,dy,d,extra=0)=>ribbon(part,c,[[x-w/2-extra,y+dy-a*w/2],[x+w/2+extra,y+dy+a*w/2]],z+d,s,h);
      vent(body,edge,.158,.023,.058,.052);
      vent(body,ink,.125,.023,.064,.036);
      for(let j=-3;j<=3;j++)body.block(edge,s*(x+w*j/7),y+.028+w*a*j/7,z+.068,.01,.086,.016);
      vent(light,'#15889e',.018,.046,.078);
      vent(light,ice,.041,0,.08);
      vent(light,'#eaffff',.014,0,.083);
    }
  }
}
function nose(body,light,color,name,z){
  for(const s of [-1,1]){
    const pod=(c,rows,b)=>body.pod(c,rows.map(([z,x,...rest])=>[z,s*x,...rest]),b);
    if(name==='Kite'){
      pod(color,[[z,.76,.6,.28,.66],[-1.55,.77,.7,.16,.81],[-.84,.8,.63,.14,.86],[-.28,.83,.53,.2,1.03],[-.18,.82,.51,.21,1.02]]);
      body.block(rubber,s*.76,.48,z-.01,.51,.206,.022);
      for(const dx of [-.107,.107])light.block(ivory,s*.76+dx,.49,z-.025,.175,.105,.018);
      if(s>0)for(let k=0;k<4;k++)body.block(carbon,0,.26+.082*k,-1.698,.92,.044,.042);
    }else if(name==='Pearl'){
      pod(color,[[z,.85,.37,.24,.83],[-1.71,.86,.52,.13,.98],[-1.21,.88,.57,.12,1.01],
        [-.91,.9,.45,.13,.98],[-.46,.9,.43,.13,.28]],.098);
      const x=s*.85;
      body.block(carbon,x,.53,z-.006,.23,.509,.025);
      for(const dx of [-.075,.075])light.block(ivory,x+dx,.53,z-.025,.034,.412,.018);
      for(const dy of [-.199,.199])light.block(ivory,x,.53+dy,z-.025,.18,.03,.018);
    }else if(name==='Comet'){
      pod(color,[[z+.02,.65,.45,.34,.55],[-2.09,.8,.64,.23,.65],[-.76,.91,.49,.28,.84],[.8,.96,.42,.21,.96],[1.86,1,.42,.17,1.19],[2.38,.87,.4,.45,1]]);
      body.face(ink,[[s*.4,.33,z],[s*.78,.33,z],[s*.93,.56,z],[s*.5,.56,z]]);
      for(const x of [.57,.68])light.face(ivory,[[s*x,.36,z-.01],[s*(x+.046),.36,z-.01],[s*(x+.18),.535,z-.01],[s*(x+.13),.535,z-.01]]);
      body.block(rubber,s*1.212,.655,1.939,.025,.69,.57);
      for(let i=0;i<6;i++)body.block(edge,s*1.231,.37+i*.106,1.92,.036,.043,.56);
    }else{
      const limo=name==='Pacific';
      pod(limo?alloy:color,[[z,.64,.43,.46,limo ? .513:.6],[-2.12,.75,.59,.395,.756],[-1.34,.84,.52,.28,.91],[-.96,.91,.38,.29,.93]]);
      const w=limo?1.61:.52,y=limo ? .434:.509;
      if(!limo||s===1){
        body.block(rubber,limo?0:s*.59,y,z-.012,w+.087,.105,.04);
        light.block(ivory,limo?0:s*.59,y,z-.036,w,.048,.014);
      }
      light.face(ivory,[[s*.844,y-.015,z-.03],[s*1.047,.56,-2.12],[s*1.047,.596,-2.12],[s*.844,y+.029,z-.03]]);
    }
  }
}

function sides(body,light,color,name,end,doors){
  const kite=name==='Kite',pearl=name==='Pearl',compact=kite||pearl;
  const limo=name==='Pacific',comet=name==='Comet';

  for(const s of [-1,1]){
    let skin=body;
    function plate(c,depth,profile){
      skin.face(c,profile.map(([z,y])=>[s*depth,y,z]));
    }
    const paint=name==='Sunbird'||kite?'#38373b':color;
    const rear=comet?1.214:compact?1.151:1.153;
    const dx=pearl ? .977:comet?1.184:compact?1.056:1.131;
    const back=comet?1.634:end-.15;
    const belt=kite?1.51:pearl?1.16:limo ? .84:comet ? .98:.95;
    // Bevelled outer plates close the return from each panel to the frame.
    function armour(c,d,profile){
      const ring=x=>profile.map(([z,y])=>[s*x,y,z]);
      const face=ring(d);
      skin.face(c,face);
      skin.join(edge,ring(d-.167),face);
    }
    const top=pearl?1.117:kite?1.408:comet ? .951:limo ? .797:.879;
    armour(paint,rear,[[.701,.242],[back-.1,.242],[back,.37],[back,top-.159],
      [back-.13,top],[pearl?1.06:.831,top]]);
    plate(rubber,rear+.002,[[.774,.261],[back-.108,.261],[back-.1,.275],[.773,.275]]);
    for(let j=0;j<3;j++){
      const z=.843+.062*j;
      plate(pearl?carbon:alloy,rear+.003,[[z,.31],[z+.033,.31],[z+.067,.383],[z+.034,.383]]);
    }
    if(!compact){
      const hh=limo ? .951:1.192;
      body.pod(limo?'#aeb7bd':color,[[.74,s*.947,.4,.819,.955],[1.217,s*.95,.443,.852,hh+.061],
        [end-.69,s*.94,.482,.87,hh+.038],[end-.29,s*.918,.417,.849,hh+.018]],.057);
      body.block(carbon,s*1.176,hh-.096,1.465,.015,.084,.15);
    }
    const h=kite?1.566:pearl?1.186:limo ? .801:comet ? .889:.916;
    const front=kite?-.14:pearl?-.49:-.47;
    const panel=b=>[[front+b,.229+b],[front+.05+b,.185+b],[.637-b,.185+b],[.68-b,.23+b],[.824-b,h-.05-b],[front+.112+b,h-b]];
    if(doors)skin=doors[s].panel;
    armour(rubber,dx,panel(0));
    plate(pearl?glass:color,dx+.006,panel(.018));
    plate(edge,dx+.009,[[front+.052,.219],[.63,.219],[.67,.251],[front+.027,.251]]);
    skin.block(rubber,s*(dx+.017),h-.119,front+.295,.023,.088,.234);
    skin.block(alloy,s*(dx+.032),h-.12,front+.295,.019,.031,.179);
    body.block(rubber,s*(dx-.033),.148,.103,.17,.071,.997);
    light.block(amber,s*(dx+.026),.153,.103,.066,.022,.845);
    for(const [z,y] of [[front+.09,.287],[.596,.287],[.74,h-.111],[.757,h-.202]]){
      skin.block(rubber,s*(dx+.012),y,z,.01,.024,.024);
      skin.block(alloy,s*(dx+.018),y+.003,z,.009,.011,.013);
    }
    skin=body;
    if(!compact){
      const f=-1.324;
      armour(limo||comet?color:carbon,dx-.011,[[f,.333],[front-.022,.19],[front+.095,h-.028],[f+.09,.805]]);
      for(let i=0;i<3;i++)body.block(ink,s*dx,.46+.039*i,f+.326,.018,.021,.233);
      if(name==='Sunbird'){
        const x=1.091;
        plate(ink,x,[[-1.832,.47],[-1.542,.455],[-1.47,.696],[-1.765,.689]]);
        plate(color,x+.004,[[-1.814,.479],[-1.552,.466],[-1.486,.684],[-1.751,.679]]);
        for(const z of [-1.738,-1.538])body.block(edge,s*(x+.008),.637,z,.01,.023,.022);
      }
      if(limo){
        body.block('#adb9bf',s*1.145,.822,.266,.013,.042,2.851);
        plate('#b3bfc3',1.143,[[-1.38,.692],[-1.18,.799],[1.038,.799],[1.379,.974],[1.551,.971],[1.107,.847],[-1.201,.847]]);
      }
    }
    if(kite||pearl)body.pod(color,[[.69,s*.948,.23,.259,belt-.36],[1.08,s*.91,.36,.28,belt],[1.36,s*.881,.42,.35,belt],[1.73,s*.84,.36,.37,belt-.129]],.071);
  }
}

// Sunbird's passenger bay has an opening on either side. The lower panel and
// its own curved section of the canopy move together on a plug-and-slide track.
function boardingBay(car,doors,body,light){
  const inside=surface();
  inside.block('#332728',0,.244,.162,2.19,.051,1.12);
  inside.block('#251c20',0,1.365,.166,1.778,.06,1.14);
  for(const s of [-1,1]){
    const {panel,pane}=doors[s],slider=new T.Group(),step=surface();
    car.add(slider);
    attach(slider,panel,metalFinish(),'Body');
    attach(slider,pane,windowFinish(),'Glass');
    step.block(carbon,0,0,0,.325,.051,.891);
    step.block('#ffb453',s*.163,.012,0,.009,.021,.837);
    for(let i=-3;i<=3;i++)step.block(alloy,i*.039,.028,0,.016,.009,.798);
    for(const z of [-.405,.405])step.block(edge,-s*.136,.077,z,.034,.155,.031);
    const foot=attach(car,step,lampFinish,'Boarding step');
    Object.assign(doors[s],{slider,foot,amount:0});
    // Sill, ceiling light and the two door jambs.
    light.block('#ffc066',s*.848,1.328,.168,.054,.019,.867);
    body.block(rubber,s*.956,.758,-.367,.193,1.084,.054);
    body.block(rubber,s*.957,.752,.703,.201,1.105,.061);
    inside.block('#c68348',s*.934,.823,-.332,.032,.549,.023);
    inside.block('#955c3a',s*.958,.789,.666,.026,1.043,.024);
    const x=s*.461;
    // Chestnut vinyl, piping, separate headrests and front seat backs.
    inside.pod('#85432e',[[.198,x,.723,.372,.469],[.318,x,.744,.325,.509],[.72,x,.751,.343,.512]]);
    inside.pod('#633128',[[.541,x,.683,.48,.538],[.672,x,.731,.46,1.02],[.735,x,.725,.474,1.03]]);
    for(let i=-3;i<=3;i++)inside.block('#a75d38',x+.084*i,.752,.615,.013,.428,.015);
    inside.pod('#452728',[[.518,x,.356,1.012,1.133],[.573,x,.417,.987,1.178],[.685,x,.392,1.006,1.154]],.038);
    inside.block('#441d14',x,.343,.233,.682,.139,.061);
    inside.block('#c38b5b',x,.443,.215,.647,.015,.012);
    inside.block('#372125',x,.765,-.318,.702,.572,.135);
    inside.block('#644031',x,1.11,-.318,.419,.212,.131);
    inside.block('#ffab41',x,.892,-.245,.183,.059,.021);
  }
  const upholstery=new T.MeshStandardMaterial({
    vertexColors:true,side:T.DoubleSide,roughness:.82,envMapIntensity:.19,emissive:'#240900'
  });
  const seats=attach(car,inside,upholstery,'Passenger cabin');
  return (near,dt)=>{
    let open=false;
    for(const s of [-1,1]){
      const d=doors[s];
      d.amount=near===null?0:T.MathUtils.damp(d.amount,s===near?1:0,5.3,dt);
      const slide=T.MathUtils.smoothstep(d.amount,.13,1);
      d.slider.position.set(s*T.MathUtils.smoothstep(d.amount,0,.16)*.283,0,slide*1.21);
      d.foot.position.set(s*(1.036+.269*slide),.105-.142*slide,.134);
      d.foot.visible=slide>.06;
      open||=d.amount>.001;
    }
    seats.visible=open;
  };
}

function windowFinish(){
  return new T.MeshStandardMaterial({vertexColors:true,metalness:.78,roughness:.23,envMapIntensity:.24,side:T.DoubleSide});
}
export function buildCab(spec){
  const {name,color}=spec,design=designs[name];
  const compact=name==='Kite'||name==='Pearl';
  const car=new T.Group(),body=surface(),windows=surface(),light=surface();
  car.name=spec.id+' '+name;
  const end=design.hull.at(-1)[0];
  const bow=name==='Kite'?-1.975:name==='Pearl'?-1.95:design.hull[0][0];
  const hull=design.hull.map(([z,w,b,t])=>[z,0,w*2,b,t]);
  const doors=name==='Sunbird'?{}:null;
  if(doors){
    for(const s of [-1,1])doors[s]={panel:surface(),pane:surface()};
    body.pod(carbon,[...hull.slice(0,3),[-.36,0,2.2,.1,.89]],.117);
    body.pod(carbon,[[.711,0,2.2,.1,.919],...hull.slice(3)],.117);
    body.block(rubber,0,.175,.169,2.167,.127,1.121);
  }else body.pod(carbon,hull,.117);
  body.pod(rubber,[[bow+.27,0,1.38,.255,.51],[bow+.9,0,1.67,.029,.33],[end-.63,0,1.63,.038,.25],[end-.07,0,1.37,.194,.33]]);
  canopy(body,windows,design,name==='Pearl',doors);
  sides(body,light,color,name,end,doors);
  const board=doors?boardingBay(car,doors,body,light):null;
  nose(body,light,color,name,bow);
  tail(body,light,end,color,name);
  const z=design.marker;
  const [a,b]=design.glass.slice(design.glass.findIndex(r=>r[0]>=z)-1);
  const y=T.MathUtils.lerp(a[3],b[3],(z-a[0])/(b[0]-a[0]))+.017;
  body.pod(carbon,[[z-.24,0,.64,y-.18,y+.02],[z-.045,0,.69,y-.16,y+.129],[z+.14,0,.791,y-.17,y+.106]],.026);
  for(const sign of [-1,1])for(let i=-3;i<=3;i++)
    light.block(amber,i*.076,y+.039,z+(sign<0?-.181:.147),.071,.066,.025);
  if(spec.model){
    // Coachbuilt editions use the fleet underpinnings and unique aero kits.
    const sport=spec.id==='911';
    for(const side of [-1,1]){
      body.block(carbon,side*1.13,.28,.08,.145,.21,3.26);
      light.block(color,side*1.212,.295,.08,.02,.047,3.1);
      body.block(carbon,side*.85,sport?1.22:1.02,end-.32,.105,sport?.61:.4,.33);
    }
    body.block(color,0,sport?1.55:1.23,end-.33,2.38,.087,sport?.52:.33);
    light.block('#ff6050',0,sport?1.55:1.23,end-.062,1.24,.042,.035);
  }
  attach(car,body,metalFinish(),'Body');
  attach(car,windows,windowFinish(),'Glass');
  attach(car,light,lampFinish,'Running lights');
  markings(car,spec,end,compact);
  const blades=liftVanes(car,compact);
  return {car,end,bow,blades,board,ports:drives[name]};
}
