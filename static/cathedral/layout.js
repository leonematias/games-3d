import * as T from '../nuclear-tank-mobile/vendor/three.module.js';
import {kit} from '../lighting/mesh.js';
import {glass} from './glass.js';

export const views=[
  ['Nave',0,10.35,0,.211],
  ['Votives',-1.04,6.95,.03,-.043],
  ['Rose',.12,-5.8,0,.68],
  ['Aisle',6.65,7.1,-.76,.27]
];
const {PI,sin,cos}=Math;
const stone=0xcbbba5,pale=0xe4d5be,gold=0xe2a855,oak=0x764329,navy=0x243359;
const marble=1,wood=2,brass=3,vault=4,side=5,rose=6,pane=7,wax=8,flame=9,wall=10;

export function build(){
  const {add,box,tube,plane,rod,block,lamp,finish,random}=kit(963);
  const glasswork=glass(),flames=[];
  function ring(x,y,z,r,d,c=gold,id=brass,rx=0){
    add(new T.TorusGeometry(r,d,6,r>1?80:18),c,x,y,z,[rx,0,0],id,false);
  }
  function rib(points,width,color,id=0){
    const curve=new T.CatmullRomCurve3(points.map(v=>new T.Vector3(...v)));
    add(new T.TubeGeometry(curve,points.length-1,width,7),color,0,0,0,0,id,width>.085);
  }
  function point(t){return [2*cos(t*PI/3)-1,sin(t*PI/3)/sin(PI/3)];}
  function arch(path,width,c,id=0){
    for(const sign of [-1,1]){
      rib(Array.from({length:13},(_,i)=>{
        const [a,b]=point(i/12);return path(a*sign,b);
      }),width,c,id);
    }
  }
  function sheet(nx,ny,f,c,id){
    const g=new T.PlaneGeometry(1,1,nx,ny),a=g.attributes.position;
    for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++)a.setXYZ(i+j*(nx+1),...f(i/nx,j/ny));
    g.computeVertexNormals();
    add(g,c,0,0,0,0,id);
  }
  function pier(x,z){
    block(x,z,1.32,1.32);
    tube(stone,x,7.59,z,.51,15.18,0,0,.48,true,16);
    for(let k=0;k<8;k++){
      const a=k*PI/4,u=x+.48*cos(a),v=z+.48*sin(a);
      const full=Math.abs(sin(a))<.1,h=full?14.9:5.86;
      tube(pale,u,h/2,z+.48*sin(a),.136,h,0,0,.123,true,8);
      tube(stone,u,h-.25,v,.14,.35,0,0,.234,false,8);
      tube(gold,u,h-.42,v,.153,.055,brass,0,.153,false,8);
    }
    for(const [y,r,h,top,id] of [[.16,.78,.32,.78,0],[.415,.74,.19,.62,0],[.55,.65,.08,.68,0],
      [5.55,.59,.45,.79,0],[5.81,.81,.06,.81,brass],[5.94,.835,.2,.835,0],[14.71,.62,.48,.84,0],[14.96,.86,.08,.86,brass]]){
      tube(id?gold:stone,x,y,z,r,h,id,0,top,true,12);
    }
  }
  plane(0xb5a692,0,0,0,17,30,[-PI/2,0,0],marble,.135,true);
  for(const s of [-1,1]){
    const x=s*5.25;
    for(let k=0;k<=5;k++)pier(x,-15+k*6);
    box(stone,s*8.59,4.9,0,.2,9.8,30,wall,0,.48);
    box(stone,s*6.88,9.89,0,3.24,.2,30,vault,0,.55);
    // The glowing upper wall uses the same coordinates as the solar plane.
    plane(stone,x,12.75,0,30,5.5,[0,-s*PI/2,0],side,.31,false);
    for(const [y,w,h,id] of [[9.78,.63,.42,0],[10.05,.82,.11,brass],[9.47,.68,.14,0],[15.29,.6,.5,0]]){
      box(id?gold:pale,x,y,0,w,h,30,id,0,.64);
    }
    for(let z=-12;z<=12;z+=6){
      for(const sign of [-1,1])sheet(12,4,(u,v)=>{
        const [a,b]=point(u);
        const rise=sign===s?v:1-v;
        return [x,6+3.6*b+(3.78-3.6*b)*rise,z+sign*3*a];
      },stone,0);
      for(const [dx,w,h,r] of [[0,2.85,3.48,.265],[-.24,2.79,3.41,.118],[.24,2.79,3.41,.118],[-.32,2.94,3.57,.061]]){
        arch((a,b)=>[x+s*dx,5.98+h*b,z+a*w],r,dx===-.32?gold:pale,dx===-.32?brass:0);
      }
      for(let q=-1;q<=1;q++){
        const az=z+q*1.47;
        arch((a,b)=>[x-s*.12,13.06+b*1.04,az+a*.68],.079,pale);
        for(const e of [-1,1])tube(stone,x-s*.11,11.55,az+e*.68,.071,3.03,0,0,.071,false,8);
      }
      add(new T.TorusGeometry(.84,.083,6,30),pale,x-s*.09,14.62,z,[0,PI/2,0],0,false);
      for(const q of [-1,1]){
        const az=z+q*1.14;
        plane(stone,s*8.46,4.87,az,1.83,6,[0,-s*PI/2,0],pane,.38,false);
        arch((a,b)=>[s*8.36,6.31+1.56*b,az+.92*a],.152,stone);
        for(const e of [-1,1])tube(stone,s*8.35,4.06,az+e*.93,.135,4.5);
      }
      box(pale,s*8.29,1.76,z,.47,.19,4.65);
      lamp(s*7.96,4.78,z,.92,3.9,1);
      lamp(x-s*.65,12.79,z,1.4,10,1);
    }
    // Two curved webs meet along the nave. Their seams are hidden by ribs.
    sheet(26,78,(u,v)=>{
      const [a,b]=point(u);
      return [x*a,15.08+b*5.1,s*(30*v-15)];
    },navy,vault);
  }
  for(let z=-15;z<=15;z+=6){
    arch((a,b)=>[5.25*a,14.97+5.1*b,z],.184,pale);
    arch((a,b)=>[5.25*a,14.79+5.08*b,z],.063,gold,brass);
    if(z===15)continue;
    for(const s of [-1,1])arch((a,b)=>[5.25*a,14.9+5.1*b,z+3+s*3*a],.102,gold,brass);
    tube(gold,0,19.93,z+3,.31,.25,brass,0,.4,false);
  }
  // The rose and the five lancets are set into the east and west ends.
  for(const s of [-1,1]){
    const z=s*14.86;
    box(stone,0,10,s*15.17,17.4,20.5,.34,wall,0,.43);
    plane(stone,0,12.53,z,8.28,8.28,[0,s<0?0:PI,0],rose,.43,false);
    for(const [r,d,c,id] of [[4.11,.1,gold,brass],[4.32,.17,pale,0],[4.58,.075,gold,brass],[.85,.067,stone,0],[2.79,.08,stone,0]]){
      ring(0,12.53,z-s*.07,r,d,c,id);
    }
    for(let i=0;i<16;i++){
      const a=(i+.5)*PI/8;
      rod(stone,[.83*cos(a),12.53+.83*sin(a),z-s*.055],[2.79*cos(a),12.53+2.79*sin(a),z-s*.055],.054);
      const b=i*PI/8;
      ring(3.35*cos(b),12.53+3.35*sin(b),z-s*.055,.588,.065,pale,0);
    }
    for(let i=-2;i<=2;i++){
      const x=i*1.86;
      plane(stone,x,5.52,z,1.53,4.94,[0,s<0?0:PI,0],pane,.3,false);
      arch((a,b)=>[x+.808*a,6.7+1.33*b,z-s*.14],.116,pale);
      for(const q of [-1,1])tube(pale,x+.81*q,4.85,z-s*.13,.107,3.75);
      lamp(x,5,z-s*.45,.72,3.6,1);
    }
    for(const y of [2.91,8.24])box(pale,0,y,z,10.45,.18,.41);
  }
  // Adapt the library bench's sloped back and 45 cm seat to this longer bay.
  for(const s of [-1,1])for(let j=-5;j<=7;j++){
    if(j===0||j===4)continue;
    const z=j*1.35,x=s*2.98;
    block(x,z,2.75,.59);
    box(oak,x,.42,z,2.75,.085,.45,wood,0,.32);
    box(oak,x,.742,z+.193,2.74,.49,.075,wood,[.14,0,0],.27);
    box(0x8c4e29,x,.985,z+.226,2.77,.07,.116,wood);
    for(const dx of [-1.31,1.31]){
      const u=x+dx;
      box(oak,u,.32,z,.144,.64,.59,wood);
      box(oak,u,.79,z+.172,.148,.484,.237,wood);
      tube(oak,u,1.075,z+.174,.113,.16,wood,0,.031,true,8);
      tube(gold,u,1.021,z+.174,.107,.035,brass,0,.107,false,8);
      box(0x965631,u,.61,z,.175,.069,.62,wood);
    }
    for(const dx of [-.86,-.285,.285,.86]){
      box(0x925635,x+dx,.75,z+.239,.042,.445,.045,wood);
    }
  }
  function votive(x,y,z,size){
    const h=1.01*size;
    block(x,z,.66,.66);
    const profile=[[0,0],[.25,0],[.26,.05],[.16,.09],[.13,.18],[.052,.24],[.056,.56],
      [.095,.6],[.059,.69],[.056,.8],[.11,.86],[.29,.94],[.31,1],[.31,1.01],[0,1.01]];
    add(new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r*size,h*size)),18),gold,x,y,z,0,brass);
    for(const [b,r] of [[.08,.205],[.604,.095],[.944,.287],[1.013,.306]]){
      ring(x,y+b*size,z,r*size,.011,gold,brass,PI/2);
    }
    for(let i=0;i<7;i++){
      const a=i*PI/3,u=x+(i?.206*size*sin(a):0),v=z+(i?.206*size*cos(a):0);
      const height=(i?.13+.235*random():.468)*size,top=y+h+height;
      tube(0xffdda0,u,y+h+height/2,v,.049*size,height,wax,0,.049*size,false,18);
      for(let j=0;j<3;j++){
        const t=j*2.094+i*.9,d=.026+.04*(1+sin(i*4+j*7));
        const geo=new T.SphereGeometry(.008,6,5);
        geo.scale(1,d/.016,1);
        add(geo,0xfbd098,u+.048*size*sin(t),top-d*.48,v+.048*size*cos(t),0,wax,false);
      }
      tube(0x35180a,u,top+.012,v,.004,.032,wood,0,.004,false,5);
      const geo=new T.LatheGeometry([[0,-.049],[.012,-.046],[.017,-.03],[.014,-.003],[.007,.024],[.001,.056]].map(
        ([a,b])=>new T.Vector2(a*size,b*size)),8);
      add(geo,0xffcc76,u,top+.07*size,v,0,flame,false);
      flames.push(u,top+.07*size,v);
    }
    lamp(x,y+h+.37*size,z,.2,1.18*size,0);
  }
  for(const s of [-1,1]){
    for(const z of [-8.1,0,5.4,11.7])votive(s*1.671,0,z,1.09);
    votive(s*2.59,.48,-11.94,1.4);
  }
  for(let i=0;i<4;i++)box(pale,0,.06+i*.12,-12.2-i*.18,9.3-i*.32,.12,5.51-i*.36,0,0,.4);
  block(0,-12.22,9.3,5.51);
  box(stone,0,1,-12.18,3.28,1.05,1.11,0,0,.18);
  box(pale,0,1.59,-12.18,3.79,.174,1.32);
  box(0x8d1d1c,0,1.181,-11.604,.8,1.02,.052);
  for(const x of [-1.6,-.98,-.4,.4,.98,1.6])box(gold,x,1.02,-11.567,.054,1.04,.061,brass);
  for(let i=-3;i<=3;i++){
    const h=4.35-.67*Math.abs(i),x=i*.58;
    tube(gold,x,h/2+.481,-13.73,.143,h,brass,0,.132);
    tube(gold,x,h+.975,-13.73,.242,.99,brass,0,.003);
    for(const y of [1.2,h+.4,h+.5])tube(gold,x,y,-13.73,.239,.061,brass);
    arch((a,b)=>[x+.276*a,h-.22+.781*b,-13.515],.044,gold,brass);
    for(const dx of [-.22,.22])tube(gold,x+dx,h/2+.25,-13.56,.035,h-.48,brass);
    box(0x764030,x,h*.45+.45,-13.95,.59,h*.9,.18,wood);
  }
  box(gold,0,3.128,-13.15,.122,2.62,.14,brass);
  box(gold,0,3.65,-13.15,1.25,.135,.153,brass);
  lamp(0,2.62,-12.51,.32,7.4,0);
  const lighting={samples:80,bounces:2,offset:.009,range:8.6,radius:.79,
    colors:[[1,.326,.055],[.27,.43,.91]],sky:[.14,.24,.45],
    sun:{origin:[-5.25,10,-15],u:[0,0,30],v:[0,5.5,0],size:[2560,512],direction:[-1,2.26,-1.12],
      color:[5.9,4.8,4.38],depth:23,filter:glasswork.filter},
    cubes:[[0,2,0]],resolution:96};
  return {...finish(),bake:lighting,glasswork,flames};
}
