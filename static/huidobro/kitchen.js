import * as T from 'three';
import {box,group,cyl,mesh,paint,oval,rod,tube,panel,pi,maps,white,iron,brass} from '../navidad/mesh.js';
import {sheet,soft,fan,picture} from './house.js';
import {laundry} from './laundry.js';

const wine=0x9f1025,cream=0xfff2d7,steel=0xb6bcb9,walnut=0x50281b,pine=0x9b512a;
const light=new T.MeshBasicMaterial({color:0xf1ffff});
function bright(name,gain=1){
  return new T.MeshBasicMaterial({map:maps[name],color:new T.Color().setScalar(gain)});
}
function wall(g,x,z,w,yaw=0){
  const a=group(g,x,0,z);a.rotation.y=yaw;
  sheet(a,0xbb8c58,0,.615,0,w,1.23);
  sheet(a,'plaster',0,2.115,0,w,1.77,0,0,w/1.7);
  for(const y of [.04,1.23])box(a,walnut,0,y,.01,w,y<1?.08:.02,.012);
}
function shell(g){
  const stone=new T.MeshStandardMaterial({map:maps.slate,color:0xc1cbd9});
  sheet(g,stone,1.8,0,.6,3.6,5.4,0,-pi/2,4.5,6.75,.045);
  sheet(g,'pine',1.8,3,.6,3.6,5.4,0,pi/2,3,9);
  for(let i=0;i<=6;i++){
    const z=-2.07+i*.89;
    box(g,pine,1.8,2.931,z,3.44,.138,.076);
    sheet(g,'pine',1.8,2.856,z,3.44,.076,0,-pi/2,2,.15);
  }
  for(const x of [.04,3.56])box(g,pine,x,2.93,.6,.08,.14,5.39);
  fan(g,1.84,.95,true);
  for(let i=0;i<3;i++){
    const a=group(g,1.84,2.6,.95);a.rotation.y=i*pi*2/3;
    rod(a,iron,[.07,0,0],[.145,-.09,0],.014);
    for(let j=0;j<3;j++)cyl(a,white,.145,-.08-j*.017,0,.058,.012);
    oval(a,light,.145,-.153,0,.044,.057,.044);
  }
  wall(g,0,-1.3,1.6,pi/2);
  wall(g,0,1.9,2.8,pi/2);
  sheet(g,'plaster',0,2.55,0,1,.9,pi/2);
  wall(g,3.6,-.7225,2.755,-pi/2);
  wall(g,3.6,2.9075,.785,-pi/2);
  sheet(g,0xbb8c58,3.6,.45,1.585,1.86,.9,-pi/2);
  box(g,walnut,3.592,.04,1.585,.016,.08,1.86);
  sheet(g,'plaster',3.6,2.57,1.585,1.86,.86,-pi/2);
  wall(g,.21,3.3,.42,pi);
  wall(g,2.98,3.3,1.24,pi);
  sheet(g,'plaster',1.39,2.62,3.3,1.94,.76,pi);
  // The pleated door stacks against one jamb, leaving a continuous threshold.
  box(g,'terrazzo',-.08,-.023,0,.16,.046,1);
  for(const s of [-1,1])box(g,cream,-.08,1.05,s*.49,.22,2.1,.047);
  box(g,'oak',-.08,2.085,0,.225,.138,1.02);
  for(let i=0;i<6;i++){
    const a=group(g,-.07,1.01,-.451+i*.026);
    a.rotation.y=i%2?1.41:-1.41;
    box(a,'oak',0,0,0,.019,2.01,.16);
    for(let j=0;j<3;j++)box(a,0xeedac0,0,-.182+j*.396,0,.022,.332,.087);
  }
  rod(g,brass,[.02,.83,-.31],[.02,1.02,-.31],.012);
  oval(g,light,.021,1.99,-.823,.102,.104,.173);
  box(g,white,.032,1.99,-.823,.186,.021,.356);
}
function windowWall(g){
  const a=group(g,3.589,0,1.585);a.rotation.y=-pi/2;
  for(let i=0;i<9;i++)box(a,0x193c32,0,.939+i*.145,-.074,1.938,.013,.015);
  for(const x of [-.95,0,.95])box(a,walnut,x,1.53,.032,.048,1.32,.06);
  for(const y of [.882,2.165])box(a,walnut,0,y,.046,1.94,.06,.091);
  rod(a,brass,[-1.12,2.225,.129],[1.12,2.225,.129],.011);
  for(const s of [-1,1]){
    const cloth=mesh(a,new T.PlaneGeometry(.34,1.66,36,28),white,s*.963,1.395,.142);
    const p=cloth.geometry.attributes.position;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),pinch=Math.exp(-((y+.278)**2)/.077);
      p.setXYZ(i,x*(1-.64*pinch)+s*(.08*pinch-.038*y),y,.03*Math.cos(90*x));
    }
    cloth.geometry.computeVertexNormals();
    sheet(a,'valance',s*.94,2.025,.177,.344,.17);
    oval(a,wine,s*1.05,1.117,.138,.088,.023,.057);
  }
  soft(a,white,0,2.54,.106,.92,.433,.212,.043);
  sheet(a,bright('split'),0,2.54,.218,.877,.39);
  panel(a,'island',-.16,.581,.021,.537,.326);
  box(a,iron,.654,.331,.159,.532,.656,.277);
  for(let j=0;j<8;j++)box(a,0x47464b,.654,.657,.046+j*.033,.49,.01,.013);
}
function cupboards(g,x,z,w,n,yaw=0,upper=true){
  const a=group(g,x,0,z);a.rotation.y=yaw;
  const h=upper?1.105:.778,y=upper?2.31:.475,d=upper?.35:.58;
  box(a,wine,0,y,d/2+.003,w,h,d-.006);
  if(upper)box(a,light,0,1.75,.282,w,.011,.046);
  else box(a,steel,0,.886,.307,w,.042,.594);
  for(let j=0;j<n;j++){
    const u=w*((j+.5)/n-.5),knob=u+(j%2?-1:1)*(w/n*.5-.093);
    soft(a,cream,u,y+.016,d+.008,w/n-.014,h-.103,.029,.009);
    const v=y+(upper?-.425:.272);
    tube(a,walnut,[[knob-.048,v,d+.022],[knob,v-.009,d+.05],[knob+.048,v,d+.022]],.006,6);
  }
}
function stove(g){
  const a=group(g,1.957,0,-1.8);
  soft(a,white,0,.466,0,.614,.885,.596,.023);
  box(a,iron,0,.424,.303,.536,.393,.015);
  box(a,0x474546,0,.405,.313,.475,.26,.009);
  rod(a,steel,[-.278,.652,.348],[.278,.652,.348],.018);
  for(let i=0;i<5;i++)rod(a,cream,[.114*(i-2),.786,.295],[.114*(i-2),.786,.344],.027);
  soft(a,0xffce20,.035,.539,.366,.354,.266,.025,.011);
  for(const x of [-.153,.153])for(const z of [-.14,.14]){
    cyl(a,iron,x,.923,z,.075,.023);
    for(const s of [-1,1])box(a,iron,x+s*.088,.932,z,.009,.022,.268);
  }
  for(const [x,z,c,h] of [[-.153,.14,steel,.099],[.153,-.14,iron,.16]]){
    cyl(a,c,x,.944+h/2,z,.112,h);
    cyl(a,steel,x,.95+h,z,.119,.013);
    oval(a,iron,x,.97+h,z,.03,.022,.03);
    box(a,iron,x+Math.sign(x)*.174,.912+h,z,.14,.021,.03);
  }
}
function appliances(g){
  const glaze=paint(128,c=>{
    c.fillStyle='#b4bdb9';c.fillRect(0,0,128,128);
    c.fillStyle='#ecf9fa';c.fillRect(1,1,126,126);
    c.fillStyle='#fcffff';c.fillRect(2,1,124,1);
  });
  glaze.wrapS=glaze.wrapT=T.RepeatWrapping;
  const tiles=new T.MeshStandardMaterial({map:glaze});
  sheet(g,tiles,1.8,1.5,-2.1,3.6,3,0,0,18,15);
  sheet(g,tiles,3.576,1.5,-.855,2.49,3,-pi/2,0,12.45,15);
  cupboards(g,1.8,-2.1,3.6,7);
  cupboards(g,3.6,-.677,2.13,4,-pi/2);
  cupboards(g,1.127,-2.1,1.04,2,0,false);
  cupboards(g,2.63,-2.1,.73,2,0,false);
  cupboards(g,3.6,-.849,2.495,4,-pi/2,false);
  for(let i=0;i<4;i++){
    box(g,cream,1.384,.187+i*.172,-1.477,.495,.162,.035);
    box(g,walnut,1.384,.196+i*.172,-1.448,.117,.011,.023);
  }
  soft(g,white,.31,.449,-1.792,.605,.883,.583,.03);
  for(const [r,c,z] of [[.207,steel,-1.505],[.165,iron,-1.476]])rod(g,c,[.31,.405,z],[.31,.405,z+.04],r);
  box(g,cream,.34,1.214,-1.859,.536,.638,.438);
  sheet(g,'dishrack',.34,1.214,-1.635,.476,.594);
  const fridge=group(g,.34,0,-1.137);fridge.rotation.y=pi/2;
  // Leave the lower compartment open for the moving door and cake tray.
  soft(fridge,0x919696,0,1.439,0,.703,.748,.66,.023);
  soft(fridge,steel,0,1.46,.344,.7,.7,.066,.022);
  sheet(fridge,'fridge',0,1.46,.382,.68,.675);
  for(const s of [-1,1])box(fridge,steel,s*.332,.537,0,.039,1.056,.66);
  box(fridge,steel,0,.04,0,.627,.062,.66);
  box(fridge,0x919696,0,.563,-.31,.627,1.004,.04);
  box(fridge,0x616664,0,1.064,.391,.557,.044,.04);
  box(fridge,0x438678,0,1.86,.078,.35,.09,.251);
  for(let i=0;i<5;i++)oval(fridge,cream,i*.064-.126,1.908,.09,.031,.042,.03);
  soft(g,cream,.262,.881,-.624,.504,1.608,.304);
  for(const z of [-.642,-.605])rod(g,wine,[.526,.847,z],[.526,.989,z],.01);
  for(let i=0;i<3;i++)box(g,white,.232+i*.08,1.479-i*.053,-.465+i*.004,.131,.19,.005).rotation.z=i*.1;
  for(const [x,c] of [[.512,0xb21627],[.656,0x1357a4]]){
    cyl(g,c,x,1.049,-1.701,.057,.276);
    cyl(g,steel,x,1.212,-1.701,.055,.051);
  }
  box(g,white,.898,1.24,-1.868,.596,.026,.466);
  soft(g,white,.898,1.405,-1.859,.515,.305,.405);
  sheet(g,'microwave',.898,1.405,-1.65,.49,.283);
  mesh(g,new T.CircleGeometry(.13,32),'timepiece',1.45,1.437,-2.087);
  mesh(g,new T.TorusGeometry(.128,.008,6,32),cream,1.45,1.437,-2.085);
  cyl(g,iron,.85,.997,-1.795,.14,.165);
  rod(g,steel,[1.133,.91,-1.806],[1.133,1.121,-1.806],.097,.066);
  tube(g,iron,[[1.19,.95,-1.8],[1.27,1,-1.8],[1.19,1.095,-1.8]],.014);
  box(g,iron,1.47,1.05,-1.898,.17,.295,.085);
  cyl(g,iron,1.47,.979,-1.789,.082,.13);
  cyl(g,iron,1.47,1.155,-1.789,.092,.095);
  stove(g);
  panel(g,'tools',3.571,1.344,-.968,.688,.55,-pi/2);
  panel(g,'washbasin',3.293,.912,-.815,.967,.508,-pi/2,-pi/2);
  tube(g,steel,[[3.504,.908,-.899],[3.504,1.172,-.899],[3.388,1.186,-.899],[3.33,1.119,-.899]],.015);
  for(const x of [3.193,3.476]){
    for(const z of [-.314,.323])rod(g,iron,[x,.91,z],[x,1.03,z],.008);
    rod(g,iron,[x,1.03,-.314],[x,1.03,.323],.008);
  }
  for(let i=0;i<4;i++){
    const z=.033+i*.089;
    cyl(g,i%2?0x2e5075:0xc7d5d4,3.087,1.006,z,.041,.195);
    cyl(g,i%2?0xda261f:0x194a9d,3.087,1.126,z,.021,.048);
  }
  for(let i=0;i<8;i++){
    const z=-.23+i*.062;
    cyl(g,i%3?cream:0xbf8962,3.335,1.083,z,.153-i*.005,.014).rotation.x=pi/2;
    mesh(g,new T.TorusGeometry(.132-i*.005,.006,5,24),0xd6ad84,3.335,1.083,z+.008);
  }
}
function cart(g){
  const a=group(g,3.05,0,.635);
  for(const x of [-.495,.495])for(const z of [-.18,.18])box(a,'oak',x,.436,z,.056,.86,.064);
  for(const h of [.19,.5,.87])box(a,h>.6?0xbf4c21:'oak',0,h,0,1.11,.042,.468);
  for(let i=0;i<4;i++)soft(a,i%2?'checks':cream,.113,.559+i*.076,0,.57,.078,.378,.031);
  for(const x of [-.29,.08])oval(a,white,x,.906,0,.179,.036,.15);
  for(let i=0;i<6;i++){
    const x=.08+.088*Math.cos(i*2.4),z=.077*Math.sin(i*2.4),h=.963+i*.01;
    oval(a,i%2?0xa13020:0xda5825,x,h,z,.05,.048,.05);
    rod(a,walnut,[x,h+.045,z],[x+.01,h+.064,z],.004);
  }
  for(let j=0;j<4;j++)tube(a,0xf7bd35,[[-.416,1.023,j*.036-.05],[-.31,.959,j*.036-.05],[-.187,.998,j*.029-.05]],.021);
  soft(a,'checks',.37,.969,0,.263,.152,.358,.04);
  cyl(a,white,-.704,.232,0,.142,.445);
  oval(a,white,-.704,.449,0,.143,.154,.143);
  cyl(a,iron,-.704,.454,0,.15,.035);
}
function table(g){
  const a=group(g,1.94,0,1.66);
  cyl(a,walnut,0,.378,0,.098,.754);
  cyl(a,walnut,0,.735,0,.616,.045);
  cyl(a,'leaves',0,.762,0,.631,.008);
  const skirt=new T.CylinderGeometry(.63,.672,.225,96,6,true),p=skirt.attributes.position;
  for(let i=0;i<p.count;i++){
    const t=Math.atan2(p.getX(i),p.getZ(i)),fall=.113-p.getY(i);
    const r=.63+fall*(.14+.096*Math.sin(24*t)+.04*Math.cos(16*t));
    p.setXYZ(i,r*Math.sin(t),p.getY(i)-fall*.071*Math.cos(t*4),r*Math.cos(t));
    skirt.attributes.uv.setX(i,skirt.attributes.uv.getX(i)*9);
  }
  skirt.computeVertexNormals();mesh(a,skirt,'leaves',0,.651,0);
  for(let j=0;j<4;j++){
    const b=group(a);b.rotation.y=j*pi/2+.09;
    const c=group(b,0,0,.689);
    for(const s of [-1,1]){
      tube(c,iron,[[s*.223,.015,-.231],[s*.195,.406,-.165],[s*.195,.421,.16],[s*.227,.015,.241]],.014);
    }
    tube(c,iron,[[-.198,.417,.169],[-.219,.833,.249],[-.177,.885,.244],[.177,.885,.244],[.219,.833,.249],[.198,.417,.169]],.015);
    soft(c,'leaves',0,.451,0,.407,.072,.406,.031);
    soft(c,'leaves',0,.762,.221,.392,.194,.064,.028).rotation.x=.15;
  }
  const blue=0x05458b;
  rod(a,blue,[-.051,.766,-.1],[-.051,1.052,-.1],.068,.055);
  cyl(a,0xf6bb23,-.051,.779,-.1,.071,.023);
  cyl(a,wine,-.051,1.074,-.1,.053,.043);
  tube(a,blue,[[.001,.83,-.1],[.066,.891,-.1],[.034,1.013,-.1],[-.005,1.018,-.1]],.013);
  cyl(a,cream,.117,.899,.065,.071,.266);
  cyl(a,walnut,.117,1.033,.065,.022,.002);
  box(a,white,-.332,.768,.102,.211,.004,.386);
  for(const [x,z,h,c,cap] of [[-.166,.111,.174,0x7334a7,0x71348a],[.05,-.256,.233,0xbbd8e3,blue],[-.263,-.25,.19,0xd59b12,0xee6718]]){
    cyl(a,c,x,.766+h/2,z,.037,h);
    rod(a,c,[x,.766+h,z],[x,.81+h,z],.037,.017);
    cyl(a,cap,x,.82+h,z,.017,.02);
  }
}
function lounge(g){
  box(g,'oak',.277,.158,1.646,.51,.314,1.843);
  const fabric=new T.MeshStandardMaterial({map:maps.floral});
  const padded=(...args)=>{
    const cushion=soft(g,fabric,...args);
    const uv=cushion.geometry.attributes.uv;
    for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*4,uv.getY(i)*1.5);
    return cushion;
  };
  padded(.295,.364,1.646,.528,.136,1.88,.064);
  padded(.112,.594,1.646,.18,.561,1.88,.085).rotation.z=.084;
  for(const z of [1.064,2.196])soft(g,0xce4825,.267,.616,z,.14,.352,.431,.067,.056).rotation.z=.29;
  picture(g,'island',.013,1.015,1.592,.524,.278,pi/2);
  const a=group(g,3.119,0,2.857);a.rotation.y=-pi*.746;
  box(a,'masonry',0,.465,0,1.111,.913,.529);
  box(a,iron,0,.271,.267,.724,.524,.012);
  box(a,'cherry',0,.94,0,1.17,.055,.591);
  box(a,iron,0,1.016,0,.198,.101,.085);
  box(a,iron,0,1.261,0,.746,.443,.064);
  // The powered display is added after the lighting pass.
  for(let i=0;i<50;i++){
    const x=(i/49-.5)*1.099,y=.937-.094*Math.abs(Math.cos(x*5.72));
    mesh(a,new T.OctahedronGeometry(.036),i%3?0xd5d7d6:0x688399,x,y,.309).rotation.x=i;
  }
  box(a,wine,0,.712,.325,.147,.25,.042);
  box(a,white,0,.828,.331,.166,.065,.05);
  oval(a,white,.03,.592,.325,.115,.051,.033);
}
// Local +Z runs from the stove towards the sliding doors.
export function kitchen(root){
  const g=group(root,-2.48,0,3.11);g.rotation.y=pi;
  shell(g);windowWall(g);appliances(g);cart(g);table(g);lounge(g);laundry(g);
}
