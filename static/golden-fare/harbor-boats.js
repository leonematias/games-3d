import * as T from 'three';
import {canvasTexture} from './city.js';
import {batch,box,mesh,rail,shell} from './mesh-parts.js';

const enamel=new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,shininess:32,specular:0x323d41});
const ivory='#ede6cb',steel='#a9b4b4',wire='#5b696d',glass='#244252',teak='#aa764b';
const paint=new Map();
function mat(color){
  if(!paint.has(color))paint.set(color,new T.MeshLambertMaterial({color}));
  return paint.get(color);
}
// Bake fittings into one vertex-colored mesh, keeping textured sailcloth separate.
function finish(group){
  group.traverse(o=>{
    if(!o.isMesh||o.material.map)return;
    const count=o.geometry.attributes.position.count,colors=new Float32Array(count*3);
    for(let i=0;i<count;i++)o.material.color.toArray(colors,i*3);
    o.geometry.setAttribute('color',new T.BufferAttribute(colors,3));
    o.material=enamel;
  });
  batch(group);
  return group;
}
function line(g,color,a,b,r=.018){rail(g,mat(color),a,b,r);}
function block(g,color,...dims){return box(g,mat(color),...dims);}

// Longitudinal stations. Local +X is the bow, y=0 is the loaded waterline.
const stations=[
  [-5.15,1.03,.89],[-4.6,1.23,.87],[-3.4,1.45,.84],[-2,1.57,.82],
  [-.5,1.59,.82],[1,1.50,.86],[2.3,1.25,.91],[3.45,.88,.99],[4.42,.47,1.07],[5.38,.025,1.16]
];
function hull(g,color){
  const rings=stations.map(([x,w,h])=>{
    const rake=x>3?(x-3)*.21:x<-4?(x+4)*.32:0;
    return [[x,h,-w],[x-rake,.02,-w*.89],[x-1.5*rake,-.67,-w*.48],
      [x-1.5*rake,-.84,0],[x-1.5*rake,-.67,w*.48],[x-rake,.02,w*.89],[x,h,w]];
  });
  shell(g,rings,mat(color),'Displacement hull');
  shell(g,stations.map(([x,w,h])=>[[x,h,-w],[x,h,w],[x,h+.048,w],[x,h+.048,-w]]),mat(ivory),'Deck');
  for(const side of [-1,1]){
    let previous;
    for(const [x,w,h] of stations){
      const z=side*w;
      line(g,steel,[x,h,z],[x,h+.61,z],.017);
      if(previous){
        const [px,py,pz]=previous;
        for(const [height,r,tint] of [[-.12,.021,ivory],[.03,.032,teak],[.31,.009,wire],[.61,.014,steel]]){
          line(g,tint,[px,py+height,pz],[x,h+height,z],r);
        }
      }
      previous=[x,h,z];
    }
    for(const x of [-3,-1]){
      line(g,wire,[x,1.39,side*1.49],[x,.78,side*1.6],.014);
      mesh(g,new T.CapsuleGeometry(.108,.42,3,8),mat('#d3d7ca'),x,.53,side*1.62);
    }
  }
}
function cabin(g,a,b,y,w,h){
  function ring(level){
    const lo=a+.18*level,hi=b-.49*level,beam=w-.15*level,top=y+level*h;
    return [[lo,top,-beam],[hi-.28,top,-beam],[hi,top,-beam+.23],
      [hi,top,beam-.23],[hi-.28,top,beam],[lo,top,beam]];
  }
  for(const [low,high,tint] of [[0,.39,ivory],[.39,.84,glass],[.84,1,ivory]]){
    shell(g,[ring(low),ring(high)],mat(tint),'Raked cabin');
  }
  const corners=ring(.39),roof=ring(.84);
  corners.forEach((p,i)=>line(g,ivory,p,roof[i],.041));
  for(const side of [-1,1])for(const fraction of [.33,.65]){
    const x=a+(b-a)*fraction;
    line(g,ivory,[x,y+h*.39,side*(w-.058)],[x-.08,y+h*.84,side*(w-.126)],.034);
  }
}
function sail(g,main,number,accent){
  // Curved sections taper toward the head. UVs retain panel and insignia scale.
  const positions=[],uv=[],indices=[],rows=18,cols=10;
  for(let row=0;row<=rows;row++){
    const v=row/rows,taper=1-.994*v;
    for(let col=0;col<=cols;col++){
      const u=col/cols;
      const luff=main?.64:5.18-4.33*v;
      const reach=taper*(main?4.48+.93*v:4.87);
      const x=luff-u*reach,y=main?2.43+10.84*v:1.36+11.18*v+.52*u*taper;
      const z=taper*(u*(main?.32:.52)+.49*Math.sin(Math.PI*u));
      positions.push(x,y,z);uv.push(1-u*taper,v);
      if(row&&col){
        const n=row*(cols+1)+col;
        indices.push(n-cols-2,n-1,n,n-cols-2,n,n-cols-1);
      }
    }
  }
  const map=canvasTexture(512,1024,c=>{
    c.fillStyle=main?'#eee7d2':'#dfdfd3';c.fillRect(0,0,512,1024);
    c.strokeStyle='#b9b6a5';c.lineWidth=2;
    for(let y=62;y<1080;y+=86){
      c.beginPath();c.moveTo(0,y);c.quadraticCurveTo(262,y+12,512,y-34);c.stroke();
    }
    for(const y of [886,911]){
      c.fillStyle=accent;c.fillRect(0,y,512,y===886?13:5);
    }
    if(main){
      c.save();
      // Put the registration on the shore-facing side of each mooring.
      if(number===281){c.translate(766,0);c.scale(-1,1);}
      c.textAlign='center';c.fillStyle=accent;c.font='bold 40px sans-serif';
      c.fillText('SP',383,489);c.fillText(number,383,535);c.restore();
    }
    c.fillStyle='#bfbda9';c.fillRect(506,0,6,1024);
  });
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geometry.setIndex(indices);geometry.computeVertexNormals();
  mesh(g,geometry,new T.MeshLambertMaterial({map,side:T.DoubleSide,emissive:0x252523}));
}

export function yacht(index){
  const g=new T.Group(),color=['#19405b','#782d30','#245650'][index];
  g.name=['Solana','Caleta','Marisma'][index];
  hull(g,color);cabin(g,-1.87,2.25,.84,1.05,.72);
  block(g,glass,-.56,1.575,0,.74,.032,.61);
  block(g,teak,-3.36,.93,0,2.6,.08,1.48);
  for(const side of [-1,1]){
    block(g,ivory,-3.25,1.06,side*.87,2.52,.32,.29);
    block(g,teak,-3.25,1.24,side*.87,2.52,.04,.30);
    line(g,steel,[-2.22,1.25,side*.87],[-2.22,1.42,side*.87],.083);
    for(const x of [-1.48,-.81,.08]){
      const z=side*(1.54-Math.abs(x+.55)*.033);
      const rim=mesh(g,new T.SphereGeometry(1,12,8),mat(steel),x,.5,z);
      rim.scale.set(.191,.081,.027);
      const pane=mesh(g,new T.SphereGeometry(1,12,8),mat(glass),x,.5,z+side*.015);
      pane.scale.set(.168,.063,.026);
    }
    line(g,steel,[.74,7.32,0],[.57,7.37,side*1.22],.029);
    line(g,wire,[.72,13.25,0],[.57,7.37,side*1.22],.011);
    line(g,wire,[.57,7.37,side*1.22],[.43,.9,side*1.49],.011);
    line(g,wire,[.72,7.32,0],[.05,.88,side*1.49],.012);
  }
  line(g,ivory,[-3.95,.96,0],[-3.95,1.58,0],.073);
  mesh(g,new T.TorusGeometry(.36,.021,6,24),mat(steel),-4.03,1.58,0).rotation.y=Math.PI/2;
  for(let i=0;i<6;i++)line(g,steel,[-4.03,1.58,0],[-4.03,1.58+.36*Math.cos(i*Math.PI/3),.36*Math.sin(i*Math.PI/3)],.012);
  line(g,steel,[.73,1.5,0],[.73,13.55,0],.068);
  const pennant=new T.BufferGeometry();
  pennant.setAttribute('position',new T.Float32BufferAttribute([.71,13.54,0,.71,13.34,0,.04,13.42,.09],3));
  pennant.computeVertexNormals();mesh(g,pennant,mat('#b85035'));
  line(g,steel,[.73,2.36,0],[-3.91,2.36,.32],.061);
  line(g,wire,[.73,13.39,0],[-4.99,.99,0],.014);
  line(g,index===2?ivory:wire,[.73,12.88,0],[5.27,1.19,0],index===2?.047:.015);
  line(g,wire,[-3.81,2.36,.32],[-3.38,1,0]);
  sail(g,true,[281,604,173][index],color);
  if(index!==2)sail(g,false,'',color);
  return finish(g);
}

export function trawler(index){
  const g=new T.Group(),color=index?'#225462':'#824132';
  hull(g,color);cabin(g,-.68,2.34,.88,1.08,1.72);
  block(g,ivory,.65,2.63,0,2.86,.12,2.15);
  line(g,wire,[.25,2.65,0],[.15,4.91,0],.056);
  block(g,ivory,.15,4.35,0,.19,.12,1.09);
  line(g,wire,[.15,4.88,0],[.15,5.61,0],.012);
  // Working deck with a net drum suspended between two hoist frames.
  line(g,'#4f6754',[-2.4,1.51,-.8],[-2.4,1.51,.8],.49);
  for(const side of [-1,1]){
    line(g,wire,[-2.4,1.51,.79*side],[-2.4,1.51,.89*side],.56);
    block(g,color,-2.4,1.19,.91*side,.3,.7,.16);
    const top=[-3.79,3.53,side*.85];
    for(const x of [-4.37,-3.19])line(g,steel,[x,.87,side*1.12],top,.055);
    line(g,wire,top,[.22,4.26,0],.019);
    mesh(g,new T.TorusGeometry(.25,.065,8,24),mat('#d56736'),.18,1.29,side*1.12);
    block(g,side===1?'#427e66':'#b72d26',.75,2.73,.92*side,.22,.13,.10);
    for(let j=0;j<3;j++){
      mesh(g,new T.SphereGeometry(.14,10,7),mat(j===1?ivory:'#ce7441'),-1.75+j*.32,1.29,1.61*side);
    }
  }
  line(g,steel,[-3.79,3.53,-.85],[-3.79,3.53,.85],.055);
  line(g,wire,[-3.79,3.5,0],[-2.4,1.93,0]);
  return finish(g);
}

export function marinaBerths(scene){
  const docks=new T.Group(),boats=[];
  const piers=[[-96,-171,-1.37,1.04],[-24,-168,1.40,.92],[89,-174,1.32,1]];
  for(const [index,[pierZ,x,yaw,size]] of piers.entries()){
    const direction=-Math.sign(yaw),boat=yacht(index);
    waterShade(boat,10.2,3.05);
    boat.scale.setScalar(size);boat.rotation.y=yaw;
    boat.position.set(x,-1.8,pierZ+direction*(2.08+5.15*size));
    scene.add(boat);boats.push(boat);
    // Low finger docks put the cleats level with the stern. A sloped gangway
    // meets the higher stone quay, clear of the pedestrian lanes.
    block(docks,'#5a5045',-170,-1.25,pierZ,16,.48,2.65);
    for(let j=0;j<64;j++){
      const tone=['#977f61','#a0886d','#8d765b','#a28a69'][(j*7+Math.floor(j/5))%4];
      block(docks,tone,-177.875+j*.25,-.958,pierZ,.242,.11,2.68);
    }
    block(docks,'#917c63',-159.65,-.52,pierZ,4.86,.16,2.28).rotation.z=.20;
    for(const dx of [-177,-170,-163])for(const side of [-1,1]){
      const z=pierZ+side*1.25;
      line(docks,'#594940',[dx,-2.9,z],[dx,-.24,z],.115);
      line(docks,ivory,[dx,-.29,z],[dx,-.14,z],.125);
    }
    for(const side of [-1,1]){
      const cleatX=x+side*2.5,edge=pierZ+direction*1.21;
      block(docks,steel,cleatX,-.83,edge,.37,.12,.08);
      const stern=boat.localToWorld(new T.Vector3(-5.04,.95,-direction*side*.94));
      line(docks,'#806b49',stern.toArray(),[cleatX,-.8,edge],.021);
    }
  }
  scene.add(finish(docks));
  return boats;
}

// A local dark reflection follows each hull without rendering the city twice.
// Keep the patch on the sea plane when the parent hull rolls or heaves.
const waterPlane=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2);
const boatShade=new T.ShaderMaterial({
  transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,
  vertexShader:`
    varying vec2 p, towardEye;
    varying vec3 world;
    void main(){
      vec3 delta=cameraPosition-modelMatrix[3].xyz;
      vec3 dir=normalize(vec3(delta.x,.001,delta.z));
      towardEye=vec2(dot(dir,normalize(modelMatrix[0].xyz)),dot(dir,normalize(modelMatrix[2].xyz)));
      p=position.xz*vec2(3.,6.);
      world=(modelMatrix*vec4(position,1.)).xyz;
      world.y=-1.785;
      gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
    }`,
  fragmentShader:`
    varying vec2 p, towardEye;
    varying vec3 world;
    void main(){
      float ripple=sin(world.x*23.+sin(world.z*5.))*cos(world.z*13.-world.x*4.);
      vec2 drift=towardEye*vec2(.13,.55);
      vec2 q=p-drift*(1.+.35*ripple);
      float contact=1.-smoothstep(.65,1.22,length(p*vec2(.96,.85)));
      float reflection=1.-smoothstep(.76,1.32,length(q*vec2(.91,.68)));
      gl_FragColor=vec4(.016,.044,.051,max(.66*contact,reflection*(.49+.09*ripple)));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
});
export function waterShade(boat,length,beam){
  const shade=new T.Mesh(waterPlane,boatShade);
  shade.scale.set(1.5*length,1,3*beam);boat.add(shade);
}
