import {muzzle,plumage} from './predator-sculpt.js';
import {armour} from './armour.js';
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {sculpture} from './sculpture.js';
import {wrap} from './fieldcraft.js';

const V=(...p)=>new T.Vector3(...p),{smoothstep:smooth,lerp}=T.MathUtils;
const tau=2*Math.PI,ivory=0xffe4b2,horn=0x514436,black=0x100f0c,cream=0xe4c396;
const up=V(0,1,0),sides=[-1,1];

// All species share the herd's sectional sculpt and skinning format. Only
// the rest pose is baked. The jaw, tail, feet and wing spars move separately.
function build(kind,detail){
  const sculpt=sculpture(detail);
  const {parts,bones,joint,piece,loft,oval,sections,spike}=sculpt;
  const raptor=kind==='raptor'||kind==='compy',trike=kind==='trike',club=kind==='club';
  const croc=kind==='croc',fly=kind==='flier',fish=kind==='fish';
  const coat={raptor:0xb56638,compy:0x729051,trike:0x92745c,club:0x887354,croc:0x66734d,flier:0xad6c42,fish:0x57a99b}[kind];
  const back=trike?1.54:club?1.18:raptor?1.05:croc?.45:fly?.2:.12;
  const body=joint(V(0,back,0)),head=joint(trike?V(0,1.72,1.49):club?V(0,1,1.63):
    raptor?V(0,1.37,.75):croc?V(0,.53,1.02):fly?V(0,.38,.47):V(0,.12,.1));
  const jaw=joint(bones[head].position.clone());
  const tail=joint(V(0,back,raptor?-.46:fish?-.09:club?-1.4:-1));
  const feet=[],wings=[];
  function taper(a,b,r,w,c,bone,zone=1){
    const dir=b.clone().sub(a),g=new T.CylinderGeometry(w,r,dir.length(),detail?10:6);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(up,dir.normalize()));
    g.translate(...a.lerp(b,.5).toArray());piece(g,c,bone,zone);
  }
  function trunk(profile){
    const root=bones[tail].position.z,neck=bones[head].position.z;
    loft(profile,24,profile.length*4,coat,(z,y)=>z<0?[body,tail,smooth(-z,-root*.61,-root*1.47)]:
      [body,head,smooth(z,neck*.65,neck*1.07)],0,V(),.06);
  }
  function eyes(x,y,z,r){
    const iris=croc?0x988042:0xc68a31;
    for(const s of sides){
      const eye=(u,v,w,width,height,depth,c,zone=1,tilt=0)=>
        oval(V(s*(x+u*r),y+v*r,z+w*r),r*width,r*height,r*depth,c,head,zone,tilt);
      eye(-.332,0,-.22,.921,1.29,1.62,0x402f1f);
      eye(.128,0,0,.642,.87,.987,black,2);
      eye(.549,.012,.186,.303,.626,.668,iris,2);
      eye(.777,0,.271,.12,.424,croc?.148:.39,black,2);
      eye(.338,-.689,.02,.433,.217,1.124,0xb38e65,1,-.07);
      eye(.038,.873,-.226,.748,.417,1.83,coat,1,.175);
      if(detail)eye(.893,.259,.398,.075,.119,.108,0xfff5db,2);
    }
  }
  if(raptor){
    const compy=kind==='compy';
    trunk([[-2.281,1.206,.002,.005],[-1.59,1.164,.046,.061],[-.84,1.073,.108,.128],
      [-.425,1.058,.173,.206],[-.164,1.031,.248,.273],[.094,.995,.236,.319],
      [.321,.987,.213,.287],[.47,1.079,.163,.229],[.496,1.261,.129,.171],
      [.582,1.424,.127,.154],[.726,1.441,.112,.108],[.855,1.394,.039,.022]]);
    muzzle(sculpt,detail,kind,coat,head,jaw);
    eyes(compy?.113:.137,1.436,.872,compy?.036:.034);
    const feather=plumage(sculpt,detail);
    for(const s of sides){
      const arm=joint(V(.167*s,1.092,.346));wings.push(arm);
      sections([[.333,1.176,.018,.033,s*.145],[.329,1.072,.089,.094,s*.186],
        [.233,.918,.065,.087,s*.253],[.181,.817,.056,.063,s*.272],
        [.196,.779,.008,.027,s*.272]],coat,arm,1,true);
      sections([[.146,.825,.027,.024,s*.27],[.217,.826,.051,.061,s*.284],
        [.36,.841,.049,.048,s*.319],[.528,.899,.033,.034,s*.341],
        [.597,.869,.034,.039,s*.342],[.64,.849,.016,.019,s*.34]],coat,arm);
      for(let j=0;j<3;j++){
        const x=s*(.324+j*.025),z=.712-.027*Math.abs(j-1);
        taper(V(s*.341,.882,.572),V(x,.811,z),.016,.011,0x84633f,arm);
        spike(V(x,.818,z-.005),V(.994*x,.749,z+.044),V(.93*x,.702,z-.014),.015,0x362d21,arm,.75,true);
      }
      if(!compy){
        // Broken rows of overlapping coverts on the neck, chest and upper arm.
        for(let i=0;i<(detail?3:1);i++)for(let j=0;j<11;j++){
          const t=j/10,v=i/3;
          const x=.067+.076*Math.sin(t*2.7)+.044*v;
          const z=.713-.179*t-.252*v;
          feather(V(s*(x-.035),1.487-.399*t,z),V(s*(x+.033),1.424-.412*t,z-.206+.029*Math.cos(j*7)),
            .052,V(.56*s,1,0),i===0?head:body,[0x764029,0x4e2c20,0x8c4e2d][(i+j)%3],i+j);
        }
        for(let j=0;j<12;j++){
          const t=j/11;
          feather(V(s*(.337-.069*t),.87-.05*t,.561-.357*t),V(s*(.498-.119*t),.541+.144*t,.294-.526*t),
            .066,V(0,0,1),arm,[0x473528,0x5c3925,0x291f1a][j%3],j);
        }
        for(let j=0;j<10;j++){
          const t=j/9;
          feather(V(s*.017,1.161,-1.49-.47*t),V(s*(.16-.11*t),1.224,-1.82-.489*t),
            .048,V(1,0,0),tail,j%4?0x503323:0xb68a50,j);
        }
        for(let j=0;j<10;j++){
          const t=j/9;
          feather(V(s*(.01+.086*t),1.524-.046*t,.816-.024*t),V(s*(.021+.111*t),1.598-.083*t+.017*Math.cos(j*4),.414+.106*t),
            .034,V(.81,s*.59,0),head,j%2?0xb26832:0x653623,j);
        }
      }
    }
  }
  if(trike||club){
    const profile=trike?[[-3.58,1.06,.01,.01],[-2.72,1.23,.17,.196],[-1.95,1.51,.33,.39],
      [-1.13,1.68,.74,.83],[-.36,1.57,.95,1.03],[.47,1.53,.933,.955],
      [1.12,1.63,.723,.736],[1.58,1.69,.48,.52],[2,1.58,.01,.01]]:
      [[-3.83,.78,.015,.015],[-3.4,.82,.168,.151],[-2.63,.97,.154,.154],[-1.81,1.088,.403,.321],
      [-1.36,1.21,.871,.561],[-.62,1.26,1.11,.749],[.24,1.21,1.14,.74],
      [1,1.16,.922,.53],[1.52,1.04,.572,.34],[1.88,1.01,.01,.01]];
    const {plate,shell,frill}=armour(sculpt,detail);
    if(trike){
      trunk(profile);frill(head);
      sections([[1.19,1.83,.04,.12],[1.53,1.776,.493,.546],[1.762,1.74,.609,.665],
        [1.974,1.675,.563,.536],[2.231,1.512,.434,.406],[2.4,1.49,.389,.361],
        [2.618,1.393,.297,.266],[2.75,1.32,.21,.137],[2.814,1.24,.005,.009]],coat,head);
      sections([[1.53,1.223,.13,.114],[1.936,1.18,.443,.252],[2.349,1.04,.322,.189],
        [2.613,1.064,.224,.112],[2.81,1.145,.016,.031]],0x99775a,jaw);
      sections([[2.44,1.161,.24,.023],[2.69,1.179,.216,.069],[2.877,1.146,.113,.019]],0x241912,head);
      sections([[2.516,1.086,.177,.077],[2.691,1.057,.241,.105],[2.864,1.112,.172,.058],
        [2.918,1.137,.015,.014]],0x5f5140,jaw);
      sections([[2.56,1.395,.08,.083],[2.711,1.344,.259,.18],[2.844,1.301,.242,.134],
        [2.935,1.223,.177,.128],[2.979,1.092,.048,.046],[2.982,1.048,.003,.003]],0x392f24,head);
      for(const s of sides){
        const socket=V(s*.379,2.058,1.921);
        oval(socket,.259,.284,.328,0x856347,head,1,-.36);
        spike(V(.379*s,2.04,1.914),V(.568*s,2.591,2.3),V(s*.486,2.738,3.263),.219,ivory,head);
        spike(V(s*.495,1.498,1.904),V(s*.78,1.326,1.813),V(s*.889,1.264,1.589),.155,0xc39f69,head);
        oval(V(s*.325,1.482,2.538),.069,.12,.168,0x80593e,head,1,.48);
        oval(V(s*.372,1.485,2.552),.03,.072,.094,black,head,1,.47);
        for(let i=0;i<7;i++)plate(V(s*(.544-.009*i),1.59-.029*i,1.807+i*.054),
          V(.948*s,.317,0),V(-.317*s,.948,0),.084,.082,.065,V(0,-.017,-.035),i,0xb38e5b,head);
      }
      spike(V(0,1.648,2.481),V(0,1.925,2.578),V(0,2.121,2.815),.184,0xe1c398,head,.79);
      eyes(.531,1.833,2.011,.061);
    }else{
      sections(profile,coat,(z)=>[body,tail,smooth(-z,.854,2.058)],0,false,1);
      shell(profile,body,tail);
      sections([[1.28,1.08,.14,.124],[1.63,1.067,.534,.394],[1.887,1.014,.593,.334],
        [2.08,.974,.452,.25],[2.227,.93,.369,.217],[2.412,.873,.294,.153],[2.472,.818,.056,.042]],0x796a4c,head);
      sections([[1.69,.776,.288,.105],[2.04,.727,.414,.121],[2.297,.685,.323,.103],
        [2.441,.703,.248,.067],[2.528,.702,.041,.024]],0x9e8862,jaw);
      sections([[2.247,.816,.282,.075],[2.37,.806,.351,.104],[2.514,.79,.293,.074],
        [2.581,.729,.157,.055],[2.603,.71,.012,.012]],horn,head);
      for(const s of sides){
        spike(V(.366*s,1.148,1.839),V(.642*s,1.261,1.673),V(.771*s,1.301,1.368),.175,0xb09870,head);
        spike(V(.447*s,.938,1.904),V(.716*s,.829,1.717),V(.786*s,.788,1.455),.157,0xaa8761,head);
        oval(V(.289*s,.965,2.32),.068,.068,.098,0x443426,head,1,.41);
        oval(V(.333*s,.968,2.355),.025,.047,.071,black,head,1,.41);
      }
      for(let i=0;i<4;i++)for(let j=i===3?-1:-2;j<=(i===3?1:2);j++){
        const x=j*(.184-i*.018),z=1.586+i*.185;
        const y=1.406-i*.079-.856*x*x;
        plate(V(x,y,z),V(x*1.43,1,.32).normalize(),V(1,-x*1.43,0).normalize(),
          .153-i*.013,.163,.107,V(0,.003,-.041),i+j,0xa68f68,head);
      }
      eyes(.457,1.044,2.075,.051);
    }
  }
  if(croc){
    trunk([[-3.86,.25,.005,.007],[-3,.303,.132,.19],[-1.95,.37,.242,.266],[-1.07,.423,.424,.356],
      [-.13,.426,.626,.414],[.64,.44,.484,.358],[1.21,.478,.276,.209],[1.42,.5,.006,.006]]);
    muzzle(sculpt,detail,kind,coat,head,jaw);eyes(.316,.703,1.286,.051);
    const {plate}=armour(sculpt,detail);
    for(const side of sides){
      for(let j=0;j<22;j++){
        const z=.88-.197*j,k=1-.029*j;
        const y=.833-.33*Math.max(0,-z-1)*.46-.112*z*z*(z>0?1:.091);
        const bind=z=>[body,tail,smooth(-z,.61,1.47)];
        for(const col of [0,1]){
          if(col&&(j>11||!detail))continue;
          const x=(col?.332:.116)*side*k;
          plate(V(x,y-(col?.118:.022),z),V(.51*side*col,1,0).normalize(),
            V(1,-.51*side*col,0).normalize(),.146*k,.156,(.131+.007*j)*k,V(0,0,-.086),j,0x7a7042,bind);
        }
      }
    }
  }
  if(fly){
    trunk([[-.61,.161,.01,.01],[-.17,.17,.186,.19],[.14,.2,.155,.164],
      [.31,.269,.099,.116],[.46,.388,.072,.084],[.59,.42,.01,.01]]);
    sections([[.282,.44,.01,.023],[.38,.466,.093,.128],[.516,.439,.116,.143],
      [.616,.433,.081,.096],[.79,.431,.048,.044],[1.178,.448,.01,.013],
      [1.296,.46,.002,.001]],0xd09a50,head,1);
    sections([[.433,.381,.068,.064],[.618,.36,.081,.057],[.825,.387,.051,.031],
      [1.19,.441,.003,.002]],0x654126,jaw);
    loft([[-.303,.819,.001,.002],[-.11,.741,.028,.044],[.196,.598,.059,.111],
      [.39,.508,.099,.117],[.559,.517,.061,.038],[.614,.49,.002,.002]],14,21,0xb75327,head,1);
    eyes(.105,.473,.511,.027);
    for(const s of sides){
      const wing=joint(V(s*.11,.21,.03));wings.push(wing);
      const edge=[[.082,.234,.199,-.53],[.299,.17,.146,-.452],[.56,.15,.099,-.391],
        [.867,.207,.227,-.388],[1.041,.271,.305,-.36],[1.392,.249,.21,-.354],
        [1.77,.204,.007,-.373],[2.134,.162,-.205,-.394],[2.42,.176,-.419,-.423]];
      const pos=[],ids=[],steps=detail?12:5;
      for(const [j,[x,y,f,b]] of edge.entries()){
        for(let i=0;i<=steps;i++){
          const t=i/steps;
          pos.push(s*x,y+(.112-.024*x)*Math.sin(t*Math.PI)*(f-b),lerp(f,b,t));
          const k=j*(steps+1)+i;
          if(j&&i)ids.push(k-steps-2,k-steps-1,k,k,k-1,k-steps-2);
        }
        if(j){
          const [u,v,w]=edge[j-1];
          taper(V(s*u,v,w),V(s*x,y,f),.061-j*.0067,.055-j*.0067,horn,wing);
        }
      }
      const g=new T.BufferGeometry();g.setIndex(ids);g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
      g.computeVertexNormals();
      const membrane=new T.Color(0xc58358);
      piece(g,(c,i)=>{
        const t=i%(steps+1)/steps;
        c.setHex(0x5f3a29).lerp(membrane,Math.sin(t*Math.PI));
      },wing,1);
      oval(V(.617*s,.158,.154),.073,.064,.146,coat,wing,1,0,.98*s);
      for(let i=0;i<3;i++)spike(V(s*(.992+i*.027),.265,.283),V(s*(.965+i*.037),.309,.358),
        V(s*(.952+i*.043),.276,.373),.012,ivory,wing,.88,true);
      taper(V(.1*s,.184,-.148),V(.228*s,.059,-.66),.044,.013,cream,body);
    }
  }
  if(fish){
    trunk([[-.36,.147,.004,.104],[-.222,.12,.023,.043],[.02,.13,.085,.136],[.237,.143,.06,.082],[.313,.136,.004,.005]]);
    oval(V(0,.22,-.058),.013,.066,.13,0xf7ab52,body,1);
    eyes(.046,.16,.229,.019);
  }
  if(!fly&&!fish)for(const s of sides)for(const rear of raptor?[true]:[true,false]){
    const x=s*(raptor?.161:croc?.425:club?.68:.612);
    const z=raptor?-.135:rear?-.966:.983;
    const r=raptor?.137:croc?.142:club?.257:.295;
    const hip=V(x,back,z),knee=V(x*(croc?1.65:1.05),back*.591,z+(rear?1:-1)*(raptor?.298:.173));
    const heel=V(x*(croc?1.54:1),raptor?.29:r*.8,z-(rear?.112:-.11));
    const thigh=joint(hip),shin=joint(knee),pad=joint(heel);
    feet.push({hip,knee,heel,thigh,shin,pad,rear,s,l1:hip.distanceTo(knee),l2:knee.distanceTo(heel)});
    // The stifle, calf and pad are sections of a continuous weighted limb.
    // Blend across the knee and hock instead of joining rigid cylinders.
    const skinning=(z,y)=>{
      if(y>heel.y+r*.64)return [shin,thigh,smooth(y,knee.y-r*.68,knee.y+r*.99)];
      return [pad,shin,smooth(y,heel.y-r*.41,heel.y+r*.543)];
    };
    const leg=(y,z,w,h,dx=x)=>[z,y,w*r,h*r,dx];
    const hideColor=new T.Color(coat);
    const thick=rear?1.29:1.06;
    sections([
      leg(back+1.71*r,z-.04,.03,.04,x*.67),
      leg(back+1.23*r,z-.057,.85,1.28,x*.78),
      leg(back+.51*r,z,thick,1.57,x*.94),
      leg(back-.44*r,lerp(z,knee.z,.26),thick,1.52,lerp(x,knee.x,.39)),
      leg(lerp(back,knee.y,.66),lerp(z,knee.z,.78),.963,1.16,lerp(x,knee.x,.8)),
      leg(knee.y,knee.z,.772,.814,knee.x),
      leg(lerp(knee.y,heel.y,.32),lerp(knee.z,heel.z,.29),raptor?.674:.758,.893,knee.x),
      leg(lerp(knee.y,heel.y,.76),lerp(knee.z,heel.z,.81),raptor?.374:.593,raptor?.49:.671,heel.x),
      leg(heel.y,heel.z,raptor?.36:.623,raptor?.438:.681,heel.x),
      leg(r*.49,heel.z+(raptor?.117:.037),.751,.926,heel.x),
      leg(r*.24,heel.z+(raptor?.13:.053),.886,1.02,heel.x),
      leg(.011,heel.z+(raptor?.15:.06),.687,.837,heel.x),
      leg(.006,heel.z+.051,.01,.01,heel.x)
    ],(c,i,pos)=>c.setHex(horn).lerp(hideColor,smooth(pos.getY(i),.063,knee.y+.16)),skinning,1,true);
    for(let i=-1;i<=1;i++){
      const raised=kind==='raptor'&&i===-s;
      const reach=raptor?.294:croc?.193:r*.886;
      const tx=heel.x+r*i*.583,tz=heel.z+reach-Math.abs(i)*.032;
      const y=r*.275+(raised?.069:0);
      oval(V(tx,y+.014,tz-.022),r*.359,r*.327,raptor?.168:r*.567,
        0x705543,pad,1,raised?-.52:0,i*.211);
      if(raised){
        spike(V(tx,y+.058,tz+.081),V(tx,y+.299,tz+.173),V(tx,y+.029,tz+.27),.053,0x2d2118,pad,.64);
      }else if(raptor||croc){
        spike(V(tx,y+.016,tz+.068),V(tx+i*.03,y+.023,tz+.146),V(tx+i*.051,.009,tz+.182),.036,horn,pad,.78,true);
      }else{
        oval(V(tx,y*.966,tz+r*.342),r*.297,r*.238,r*.352,0x847463,pad,1,.18,i*.27);
      }
    }
  }
  const geometry=mergeGeometries(parts);
  geometry.computeBoundingSphere();
  return {geometry,bones,body,head,jaw,tail,feet,wings,back};
}

function skin(map,kind,tint){
  const m=new T.MeshStandardMaterial({color:tint,vertexColors:true,roughness:kind==='fish'?.26:.57,
    side:kind==='flier'?T.DoubleSide:T.FrontSide});
  m.customProgramCacheKey=()=>'fauna';
  m.onBeforeCompile=shader=>{
    shader.uniforms.hideMap={value:map};
    shader.vertexShader='attribute float zone; varying float surface; varying vec3 rest,axis;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nrest=position;axis=normal;surface=zone;');
    shader.fragmentShader='uniform sampler2D hideMap; varying float surface; varying vec3 rest,axis;\n'+
      shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        vec3 w=pow(abs(normalize(axis)),vec3(4.));w/=max(.001,w.x+w.y+w.z);
        vec3 p=rest*1.43;
        vec3 grain=texture2D(hideMap,p.zy).rgb*w.x+texture2D(hideMap,p.xz).rgb*w.y+texture2D(hideMap,p.xy).rgb*w.z;
        float relief=dot(grain,vec3(.48,.42,.1));
        float noise=texture2D(hideMap,rest.zy*.38).r;
        if(surface<1.5||surface>2.5){
          float wave=rest.z*12.+sin(rest.y*7.+rest.z*2.)+noise*3.+sin(rest.z*24.)*.37;
          float crest=smoothstep(-.39,.67,axis.y+noise-.39);
          float band=smoothstep(.11,.86,sin(wave));
          float fleck=smoothstep(.62,.79,noise);
          vec3 skin=diffuseColor.rgb;
          if(surface>2.5&&surface<3.5){
            float brow=rest.y-1.428+.132*(rest.z-.871)-.018*sin(19.*rest.z)+.032*(noise-.5);
            float marking=1.-smoothstep(.021,.057,abs(brow));
            float mask=marking*(1.-smoothstep(.926,1.193,rest.z))*smoothstep(.62,.8,rest.z);
            skin*=1.-.77*mask;
            skin+=vec3(.295,.154,.044)*smoothstep(.021,.049,brow)*(1.-smoothstep(.045,.091,brow));
          }
          if(surface<.5){
            skin=mix(vec3(.61,.434,.242),skin,.35+.65*crest);
            skin*=1.-.773*band*crest;
            skin+=vec3(.49,.31,.15)*fleck;
          }
          diffuseColor.rgb=skin*mix(vec3(relief),grain,.36)*3.07*(.69+noise*1.06);
          diffuseColor.rgb*=.48+.52*smoothstep(.0,.51,rest.y);
        }
      `).replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        if(surface>3.5)roughnessFactor=.93;
      `).replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
        vec3 u=cross(dy,normal),v=cross(normal,dx);
        float det=dot(dx,u);
        if(surface<1.5||surface>2.5)normal=normalize(normal-clamp((dFdx(relief)*u+dFdy(relief)*v)*.003*sign(det)/max(abs(det),1e-8),vec3(-.45),vec3(.45)));
      `);
  };
  return m;
}

const end=V(),dir=V(),bend=V(),u=V(),v=V();
function pose(slot,a,s,ground){
  const {mesh,bones,shape:g,shadow}=slot;
  const k=a.kind,t=(a.dead||s.time)+a.id*1.375;
  const f=a.dead?1:Math.min(1,(s.time-a.at)*30);
  const x=lerp(a.lastX??a.x,a.x,f),z=lerp(a.lastZ??a.z,a.z,f);
  const yaw=a.yaw-(1-f)*wrap(a.yaw-(a.lastYaw??a.yaw));
  const phase=tau*lerp(a.lastTravel??a.travel,a.travel,f)/(2*(a.step||1));
  const walk=Math.min(1,a.speed/1.4),fall=a.dead?smooth(s.time-a.dead,0,.59):0;
  const base=ground(x,z),mode=a.mode;
  const pounce=mode==='leap',alert=mode==='warn',flier=k==='flier',croc=k==='croc';
  const lunge=mode==='snap'||mode==='surge',charge=mode==='charge';
  const swing=mode==='swing'?Math.sin(tau*a.left/.85):0;
  const duck=mode==='coil'?.21:mode==='eat'||mode==='steal'?.41:0;
  const y=flier?a.height:k==='fish'?-.147:croc?Math.max(base,lunge?-.243:-.63):base;
  const side=fall*g.back*a.scale;
  mesh.position.set(x-side*Math.cos(yaw),y+a.hop+side*.51,z-side*Math.sin(yaw));
  mesh.rotation.set(0,Math.PI-yaw,fall*1.47+(flier?.29:0),'YXZ');
  const root=bones[g.body],head=bones[g.head],jaw=bones[g.jaw],tail=bones[g.tail];
  root.position.copy(g.bones[g.body].position);
  root.position.y+=g.back*(.019*Math.sin(2.9*t)+.043*walk*Math.cos(phase*2)-duck);
  root.rotation.set(.12*Number(charge)+duck*.75-.14*a.hop,.27*swing,.044*walk*Math.sin(phase));
  for(const i of [g.head,g.tail,...g.wings]){
    bones[i].position.copy(g.bones[i].position).sub(g.bones[g.body].position).applyQuaternion(root.quaternion).add(root.position);
  }
  const gape=lunge?.65:pounce?.62:mode==='coil'?.43:mode==='distract'||mode==='close'?.23:0;
  const peck=mode==='eat'||mode==='steal';
  head.rotation.set((pounce?.27:0)+.053*Math.sin(2*t)+(peck?.74:charge?.26:alert?.18:0)-gape*.52-.53*a.pain,
    .18*Math.sin(t*1.63)*(1-walk)+.09*swing,.047*Math.sin(2*t));
  jaw.position.copy(head.position);jaw.rotation.copy(head.rotation);
  jaw.rotateX(gape+.036+.024*Math.sin(4*t));
  tail.rotation.set(-.3*Number(alert)-.32*Math.abs(swing),1.12*swing+Math.sin(t*2+walk*phase)*(k==='fish'?.53:.13)+.09*walk*Math.sin(phase),0);
  for(const [i,j] of g.wings.entries()){
    const flap=flier?.6*Math.sin(t*5.2)*smooth(Math.sin(t*1.2),-.32,.73):
      pounce?.49+.39*Math.sin(a.left*9+i):walk*.31*Math.sin(phase);
    bones[j].rotation.set(pounce?-.41:0,pounce?sides[i]*.33:0,sides[i]*flap);
  }
  for(const leg of g.feet){
    const {hip,knee,heel,l1,l2}=leg;
    const upper=bones[leg.thigh],lower=bones[leg.shin],pad=bones[leg.pad];
    const step=(phase/tau+(leg.s>0?.5:0)+(leg.rear?0:.63))%1;
    const lift=walk*Math.max(0,-Math.sin(step*tau));
    upper.position.copy(hip).sub(g.bones[g.body].position).applyQuaternion(root.quaternion).add(root.position);
    end.copy(heel);
    if(pounce){
      end.x+=leg.s*.101;
      end.z+=leg.s>0?.66:.435;
    }else end.z+=(step<.5?.5-step*2:smooth(step,.5,1)-.5)*walk*a.step*.84;
    const wx=x+a.scale*(Math.sin(yaw)*end.z-Math.cos(yaw)*end.x);
    const wz=z-a.scale*(Math.cos(yaw)*end.z+Math.sin(yaw)*end.x);
    end.y+=pounce?.053+.056*leg.s:lift*.27+(croc?0:clampSlope((ground(wx,wz)-base)/a.scale));
    dir.subVectors(end,upper.position);
    const d=Math.max(.06,Math.min(dir.length(),l1+l2-.001));
    dir.normalize();
    bend.set(croc?leg.s:0,0,leg.rear?1:-1);bend.addScaledVector(dir,-bend.dot(dir)).normalize();
    const along=(d*d+l1*l1-l2*l2)/(2*d);
    lower.position.copy(upper.position).addScaledVector(dir,along).addScaledVector(bend,Math.sqrt(Math.max(0,l1*l1-along*along)));
    pad.position.copy(upper.position).addScaledVector(dir,d);
    upper.quaternion.setFromUnitVectors(u.subVectors(knee,hip).normalize(),v.subVectors(lower.position,upper.position).normalize());
    lower.quaternion.setFromUnitVectors(u.subVectors(heel,knee).normalize(),v.subVectors(pad.position,lower.position).normalize());
    pad.rotation.x=pounce?-.49:lift*.49;
  }
  if(shadow){
    shadow.position.set(x,base+.058,z);shadow.rotation.y=-yaw;
  }
}
const clampSlope=y=>Math.max(-.25,Math.min(.25,y));

export async function fauna(scene,forest,state){
  const map=await (forest.hideTexture??new T.TextureLoader().loadAsync('/games-3d/static/rift-hunt/hide.jpg'));
  map.wrapS=map.wrapT=T.RepeatWrapping;map.colorSpace=T.SRGBColorSpace;
  const assets=new Map(),slots=[];
  const plane=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2);
  const contact=new T.ShaderMaterial({transparent:true,depthWrite:false,
    vertexShader:'varying vec2 st;void main(){st=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 st;void main(){gl_FragColor=vec4(.018,.011,.004,.61*(1.-smoothstep(.015,.25,dot(st,st))));}'});
  // Reuse the world's animated pterosaur rig for two local encounters.
  // They are scenery and don't enter targeting, stalking or mission counts.
  const flight=Array.from({length:state.flyovers===false?0:7},(_,i)=>({
    kind:'flier',id:state.fauna.length+i,scale:i===0?1.19:.67+.077*(i%5),
    at:0,speed:0,travel:0,hop:0,pain:0
  }));
  for(const a of [...state.fauna,...flight]){
    const k=a.kind==='calf'?'trike':a.kind;
    if(!assets.has(k)){
      const low=build(k,false);
      const shape=k==='fish'?low:build(k,true);
      assets.set(k,{shape,low,material:skin(map,k,0xffffff)});
    }
    const {shape,low,material}=assets.get(k);
    const bones=shape.bones.map(b=>b.clone());
    const finish=a.kind==='raptor'&&a.pack===1&&!a.lane?skin(map,k,0x95d3dc):material;
    const mesh=new T.SkinnedMesh(shape.geometry,finish);
    mesh.scale.setScalar(a.scale);
    mesh.add(...bones);mesh.bind(new T.Skeleton(bones));
    mesh.boundingSphere=shape.geometry.boundingSphere.clone();mesh.boundingSphere.radius+=1;
    mesh.receiveShadow=true;scene.add(mesh);forest.applyLight(mesh);
    let shadow;
    if(!['fish','flier','croc'].includes(k)){
      shadow=new T.Mesh(plane,contact);
      shadow.scale.set(2.43*a.radius,1,4.1*a.radius);
      scene.add(shadow);
    }
    slots.push({mesh,bones,shape,low,shadow});
  }
  const eggs=new T.Group(),ring=[];
  for(let i=0;i<27;i++){
    const a=i*tau/27;
    ring.push(new T.SphereGeometry(1,7,5).scale(.225,.146,.34).rotateY(-a).translate((1.06+.074*Math.sin(i*6.7))*Math.cos(a),.066+.047*Math.cos(i*9),1.06*Math.sin(a)));
  }
  eggs.add(new T.Mesh(mergeGeometries(ring),new T.MeshStandardMaterial({color:0x75432a})));
  const shell=new T.MeshStandardMaterial({color:0xd6c38b});
  for(let j=0;j<6;j++){
    const egg=new T.Mesh(new T.SphereGeometry(.211,14,11),shell);
    egg.scale.y=1.36;egg.rotation.z=Math.sin(j*2)*.47;
    egg.position.set(.57*Math.cos(j*1.047),.235,.57*Math.sin(j*1.047));eggs.add(egg);
  }
  eggs.position.set(state.nest.x,forest.ground(state.nest.x,state.nest.z),state.nest.z);
  forest.applyLight(eggs);scene.add(eggs);
  const pass=flyovers(flight,slots,forest);
  return (s,audio)=>{
    if(flight.length)pass(s,audio);
    eggs.visible=Math.hypot(s.p.x-s.nest.x,s.p.z-s.nest.z)<26;
    const sin=Math.sin(s.p.yaw),cos=Math.cos(s.p.yaw);
    for(const a of s.fauna){
      const slot=slots[a.id],{mesh,shape,low,shadow}=slot;
      const dx=a.x-s.p.x,dz=a.z-s.p.z,d=Math.hypot(dx,dz);
      const fish=a.kind==='fish';
      const show=!(fish&&a.dead)&&d<(fish?13:47)&&dx*sin-dz*cos>-.05*d-4;
      mesh.visible=show;
      if(shadow)shadow.visible=show&&d<24;
      if(!show)continue;
      mesh.geometry=d<(a.kind==='compy'?8:16)?shape.geometry:low.geometry;
      pose(slot,a,s,forest.ground);
    }
  };
}

// The first group banks over Quiet Valley. At Veil Falls two fliers
// skim the river before climbing into the light above the canopy.
function flyovers(flight,slots,forest){
  const meadow=new T.CatmullRomCurve3([
    V(-114,22,43),V(-98,11.7,54),V(-84,10,63),V(-74,12.6,69),V(-58,26,61)
  ]);
  const plunge=new T.CatmullRomCurve3([
    V(-3,23,-105),V(1,9,-95),V(0,1.5,-89),V(0,.12,-85),V(-1,1.14,-81),
    V(-3,10,-77),V(-8,24,-72)
  ]);
  const pos=V(),dir=V();
  let start=-100,route,last=-1,called=false;
  const seen=new Set();
  return (s,audio)=>{
    if(s.time<last){seen.clear();start=-100;route=null;}
    last=s.time;
    const {x,z}=s.p;
    const next=x< -62&&z<=86&&z>50?meadow:Math.abs(x)<12&&z< -53&&z> -93?plunge:null;
    if(next&&!seen.has(next)){
      route=next;seen.add(route);start=s.time;called=false;
      for(const a of flight)a.splashed=false;
    }
    const dive=route===plunge;
    for(const [i,a] of flight.entries()){
      const {mesh,low,shape}=slots[a.id];
      const time=s.time-start-i*(dive?.69:.43);
      const u=time/(dive?6.45:6.85);
      mesh.visible=!!route&&u>=0&&u<=1&&(!dive||i<3);
      if(!mesh.visible)continue;
      route.getPointAt(u,pos);route.getTangentAt(u,dir);
      const offset=(i%2?1:-1)*Math.ceil(i/2);
      a.x=pos.x+(dive?offset*.85:0);a.z=pos.z+(dive?0:offset*2.55);
      a.height=pos.y+(dive?(i===2?3.3:0):Math.abs(offset)*1.38+Math.sin(i+time*2)*.31);
      a.yaw=Math.atan2(dir.x,-dir.z);
      const distance=Math.hypot(a.x-x,a.z-z);
      if(distance>45){mesh.visible=false;continue;}
      mesh.geometry=distance<21?shape.geometry:low.geometry;
      pose(slots[a.id],a,s,forest.ground);
      mesh.rotation.x=-Math.asin(dir.y);
      mesh.rotation.z=dive?.32*Math.sin(u*9)*smooth(a.height,.42,6):.37*Math.sin(6*u+i*.25);
      if(dive&&a.height<1.6){
        for(const [j,index] of shape.wings.entries())slots[a.id].bones[index].rotation.z=sides[j]*.19;
        if(a.height<.26&&!a.splashed){
          a.splashed=true;
          forest.reactions.skim(a.x,a.z,s.time);
        }
      }
      if(!called&&distance<29&&u>.24){
        called=true;audio?.cue('screech',s,a);
      }
    }
  };
}
