import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {tools,braceTime} from './hunter.js';

const v=(...args)=>new T.Vector3(...args);
const up=v(0,1,0),shapes=new Map();
const coal=0x231513,hide=0x723516,bone=0xe5be7e,jade=0x1eaaa0;
export const tip={spear:1.19,axe:.44,knife:.304};

// Model in metres about the palm, +Y down the length of the shaft. The
// first-person, airborne, lodged and recoverable versions share geometry.
// Fine pitting on the flint and long grain on the shaft. Keep the pattern
// continuous across facets, including the high contrast knapped edge.
function surface(seed,stone){
  const size=256,texels=new Uint8Array(size*size*4);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const t=2*Math.PI/size,u=t*x,a=t*y;
    const wave=stone?Math.sin(11*a+4*Math.sin(u*4)+9*u):
      Math.sin(37*u+3*Math.sin(2*a+u)+Math.cos(7*a));
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const l=Math.floor(211+16*wave+52*((seed/4294967296)-.5));
    const j=(x+size*y)*4;
    texels[j]=texels[j+1]=texels[j+2]=l;texels[j+3]=255;
  }
  const tex=new T.DataTexture(texels,size,size);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;
  tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;
  tex.generateMipmaps=true;tex.needsUpdate=true;
  return tex;
}
const maps=[surface(13,false),surface(31,true)];
function build(name){
  const pieces=[[],[]],axe=name==='axe',spear=name==='spear';
  function part(g,color,stone=false){
    const c=new T.Color(color),p=g.attributes.position,colors=[];
    for(let i=0;i<p.count;i++){
      const grain=.94+.09*Math.sin(173*p.getX(i)+7*p.getY(i)+417*p.getZ(i));
      colors.push(c.r*grain,c.g*grain,c.b*grain);
    }
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    const uv=[];
    for(let i=0;i<p.count;i++)uv.push((p.getX(i)+p.getZ(i)*.71)*7,p.getY(i)*(stone?6:2));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    pieces[+stone].push(g.index?g.toNonIndexed():g);
  }
  function band(y,r,h,color,top=r){
    part(new T.CylinderGeometry(top,r,h,18).translate(0,y,0),color);
  }
  function cord(points,r,color){
    part(new T.TubeGeometry(new T.CatmullRomCurve3(points),points.length*2,r,5),color);
  }
  function wrap(y,end,r,color,turns){
    const points=[];
    for(let i=0;i<=turns*14;i++){
      const a=i*Math.PI/7;
      points.push(v(r*Math.cos(a),y+(end-y)*i/(14*turns),r*Math.sin(a)));
    }
    cord(points,.0033,color);
  }
  // Two flaked faces with a stepped bevel and a highlight on each chipped edge.
  function knap(outline,cx,cy,depth){
    function facet(a,b,c,tint){
      const g=new T.BufferGeometry().setFromPoints([a,b,c]);g.computeVertexNormals();
      part(g,tint,true);
    }
    for(const sign of [1,-1]){
      const peak=v(cx,cy,depth*sign);
      const edge=outline.map(([x,y],i)=>v(x,y,.001*Math.cos(i*8)));
      const inner=edge.map((a,i)=>a.clone().lerp(peak,.18+.067*Math.sin(i*7.3)).add(v(0,0,sign*depth*.21)));
      for(let i=0;i<edge.length;i++){
        const j=(i+1)%edge.length;
        facet(edge[i],edge[j],inner[i],i%3?0x97a9af:0xd8cbb4);
        facet(inner[i],inner[j],edge[j],i%2?0x4c6267:0x627477);
        facet(inner[i],inner[j],peak,[0x19242d,0x263743,0x33444c,0x142128,0x2b313d][i%5]);
      }
    }
  }
  const neck=spear?.91:axe?.336:.081,base=spear?-.82:axe?-.16:-.118;
  const r=spear?.021:.018;
  band((neck+base)/2,r,neck-base,0x733816,r*.92);
  for(let i=0;i<13;i++){
    const a=2.4*i;
    cord(Array.from({length:9},(_,j)=>v(Math.sin(a+j*.025)*r*(1-j*.01),
      base+(neck-base)*j/8,Math.cos(a+j*.025)*r*(1-j*.01))),.00075,i%3?0x512409:0xb07038);
  }
  for(const y of [base+.02,neck-.124]){
    band(y,r+.002,.045,coal);
    for(const k of [-1,1])band(y+.019*k,r+.003,.005,bone);
    band(y,r+.003,.013,jade);
  }
  band(0,.023,.14,coal);
  wrap(-.069,.068,.022,hide,16);
  if(axe){
    knap([[-.172,.438],[-.131,.411],[-.062,.402],[.061,.393],[.073,.371],[.07,.307],
      [.021,.303],[-.068,.288],[-.122,.244],[-.137,.222],[-.153,.247],[-.166,.28],
      [-.164,.288],[-.175,.324],[-.173,.336],[-.18,.373]],-.054,.352,.038);
    band(.34,.028,.147,coal,.031);
    for(const a of [-1,1])for(let i=-1;i<=1;i++){
      cord([v(.014*a,.272+i*.006,.021),v(0,.338+i*.006,.041),v(-.021*a,.41+i*.006,.016),
        v(-.024*a,.41+i*.006,-.019),v(0,.338+i*.006,-.041),v(.014*a,.272+i*.006,-.021)],.004,i?0xb47c46:bone);
    }
    band(.418,.033,.009,bone);
  }else{
    const w=spear?.077:.037;
    const outline=[[0,1],[.31,.78],[.34,.73],[.71,.49],[.67,.46],[1,.26],[.88,.17],[.65,.18],[.51,0],
      [-.52,0],[-.57,.15],[-1,.19],[-.94,.35],[-.83,.38],[-.82,.45],[-.47,.72],[-.39,.73]];
    knap(outline.map(([x,y])=>[w*x+(spear?0:.026*y*y),neck+(tip[name]-neck)*y]),0,neck+.078,spear?.026:.016);
    if(!spear)band(.08,.029,.018,bone,.045);
    band(neck,.022,.068,coal,.025);
    wrap(neck-.036,neck+.034,.024,bone,10);
    for(const a of [-1,1])cord([v(.021*a,neck-.031,.012),v(0,neck,.027),v(-.022*a,neck+.029,.016)],.004,hide);
  }
  if(spear||axe){
    wrap(neck-.095,neck-.05,.021,hide,6);
    // Two striped feathers tied through a turquoise bead.
    for(const side of [0,1]){
      const x=.026+side*.017,y=neck-.118;
      cord([v(.018,neck-.067,0),v(x,y,.008),v(x+.035,y-.13,.009)],.002,bone);
      part(new T.SphereGeometry(.011,9,8).translate(x,y,.007),jade);
      for(let i=0;i<14;i++){
        const length=.015*Math.sin((i+1)*.21);
        for(const dir of [-1,1]){
          const feather=new T.ConeGeometry(.005,length+.012,4).rotateZ(-dir*1.04);
          part(feather.translate(x+.003*i+dir*length*.58,y-.028-i*.007,.01),i<3?coal:i<5?bone:side?0xbb4817:0x107779);
        }
      }
    }
  }
  return pieces.map(group=>mergeGeometries(group));
}

export function implement(name){
  if(!shapes.has(name))shapes.set(name,build(name));
  const root=new T.Group();
  shapes.get(name).forEach((geometry,i)=>root.add(new T.Mesh(geometry,
    new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,map:maps[i],bumpMap:maps[i],
      bumpScale:i?.00061:.00032,roughness:i?.38:.76,metalness:i?.33:0}))));
  return root;
}

export function equipped(){
  const root=new T.Group(),models={};
  for(const name of Object.keys(tools)){models[name]=implement(name);root.add(models[name]);}
  function update(s,bob,lower){
    const h=s.hunter,k=h.weapon,tool=tools[k];
    root.visible=!!tool;
    if(!tool)return;
    const spear=k==='spear',knife=k==='knife';
    for(const name in models)models[name].visible=k===name;
    const pull=h.attack?1-h.attack/tool.windup:0;
    const rest=h.recovery/(tool.cycle-tool.windup);
    const lift=Math.sin(Math.PI*Math.min(1,pull*1.22)),strike=knife?Math.sin(Math.PI*Math.max(0,1-rest)):0;
    const brace=h.braced?Math.min(1,(braceTime-h.braced)*6):0;
    const work=h.work?Math.sin(Math.PI*Math.min(1,h.work/.53)):0;
    const dip=(knife?0:rest*rest)+h.draw*3+work*.46;
    const x=(spear?.316:knife?.212:.365)*Math.min(1,innerWidth/innerHeight*.75);
    root.position.set(x+.008*Math.sin(s.pace*.5)-.204*brace-.23*strike-.16*work,
      (spear?-.31:knife?-.225:-.28)+bob*.39-.33*dip-.095*lower+.075*lift+.124*brace,
      (spear?-.433:knife?-.358:-.47)-.17*pull-.18*strike-.085*work);
    root.rotation.set((spear?-.99:-.34)-.45*brace+.81*lift-1.34*pull**5-1.38*strike-.66*work,
      (spear?.022+.06*brace:.44)-.19*lift,(spear?.13:.21)+.24*strike-.4*lift+.45*work,'YXZ');
    root.visible=knife||!!h[k]&&rest<.72;
  }
  return {root,update};
}
