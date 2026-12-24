import {box,panel,group,bake,floor,oval,pi,white} from './mesh.js';
import {pot,lights} from './garden.js';

export function house(scene){
  // The yard-facing elevation is seen looking back along +Z.
  const g=group(scene);g.rotation.y=pi;
  box(g,0xe5dfcb,-.92,7.14,-2.09,9.18,3.27,4.15);
  box(g,0xd8c9a4,-.92,8.698,-.017,9.22,.357,.185);
  box(g,'muro',2.164,3.207,-.151,2.992,4.812,.206);
  box(g,'muro',-2.895,4.275,-1.839,5.213,2.634,.232);
  box(g,white,-.558,5.648,-.021,.187,6.354,.274);
  box(g,white,-2.948,3.055,-.819,5.14,.132,1.835);
  for(const [x,w] of [[-4.312,1.934],[-2.01,2.396],[1.586,3.32]]){
    panel(g,'blanca',x,7.135,.013,w,1.417);
    box(g,0x81765e,x,6.401,.023,w,.052,.115);
    panel(g,'persiana',x,4.171,x>0?.012:-1.7,w,2.017);
    if(x>0)panel(g,'persiana',2.098,2.025,.013,2.656,1.583);
  }
  for(const [x,y,z] of [[1.987,6.321,.196],[-4.916,5.036,-1.539]]){
    box(g,0xd8d6c8,x,y,z,.862,.526,.33);
    panel(g,'aire',x,y,z+.17,.863,.525);
  }
  for(let i=0;i<60;i++)box(g,0x836240,-5.386+i*.141,3.552,.087,.014,.862,.013);
  for(const y of [3.188,3.776,3.985])box(g,0x745440,-1.242,y,.084,8.351,.025,.027);
  lights(g,-5.34,.162,3.523,.162,3.982,32,.355);
  lights(g,-3.88,.147,3.413,.147,8.789,25,.269);
  floor(g,'baldosa',2.201,1,.978,2.848,1.964,3,2);
  box(g,0x9e3e35,1.991,.507,1.921,3.311,1.007,.15);
  box(g,'rojo',.786,.517,.968,.233,1.034,1.963);
  for(let j=0;j<4;j++)pot(g,.786,1.034,.264+j*.441,.88);
  const hut=group(g,1.775,1,.793);
  box(hut,0xe5c18f,0,.522,0,1.133,1.043,.992);
  panel(hut,'casita',0,.522,.501,1.132,1.044);
  for(const s of [-1,1]){
    box(hut,0xb5463c,.314*s,1.146,0,.708,.066,1.134).rotation.z=-.346*s;
    for(let i=0;i<7;i++)box(hut,0xbd4436,.314*s,1.176,i*.17-.52,.707,.043,.038).rotation.z=-.346*s;
  }
  oval(hut,0xe9cb9d,0,1,.01,.512,.234,.496);
  return bake(g);
}
