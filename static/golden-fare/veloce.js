import * as T from 'three';
import {mergeGeometries} from '../destructable-meshes/vendor/BufferGeometryUtils.js';
import {paintMat,mesh,box,shell,rail,badge} from './mesh-parts.js';

// Longitudinal body stations define the flared shoulders, curved wheel openings,
// tapered nose and rear deck. The canopy has its own sill, waist and roof sections.
export function sportsTaxi(paint=paintMat('#ffb516',.48,.22),taxi=true){
  const root=new T.Group(),body=new T.Group();root.add(body);
  const black=paintMat('#12181a',.32,.32),glass=paintMat('#233a46',.66,.12),metal=paintMat('#b7b5aa',.85,.23);
  const lamp=new T.MeshStandardMaterial({color:0xffeed8,emissive:0xfff1ce,emissiveIntensity:1.3});
  const tail=new T.MeshStandardMaterial({color:0xaf1018,emissive:0xef1515,emissiveIntensity:.7});
  const stations=[[-2.29,.75,.48],[-2.13,.93,.59],[-1.75,.99,.74],[-1.36,1.03,.82],[-.95,.99,.77],[-.49,.91,.72],[.1,.92,.72],[.78,1.01,.80],[1.34,1.06,.9],[1.78,1.04,.87],[2.10,.99,.79],[2.23,.88,.69]];
  const interp=(z,k)=>{let i=1;while(i<stations.length-1&&stations[i][0]<z)i++;const a=stations[i-1],b=stations[i];return T.MathUtils.lerp(a[k],b[k],(z-a[0])/(b[0]-a[0]));};
  const rings=[];
  for(let i=0;i<=80;i++){
    const z=-2.29+4.52*i/80,w=interp(z,1),h=interp(z,2),ax=Math.min(Math.abs(z+1.36),Math.abs(z-1.34));
    const sill=ax<.417?.32+Math.sqrt(.417**2-ax**2):.225;
    rings.push([[-w*.77,.24,z],[w*.77,.24,z],[w*.87,sill,z],[w,sill+.018,z],[w,h-.055,z],[w*.83,h,z],[w*.42,h-.045,z],[0,h-.061,z],[-w*.42,h-.045,z],[-w*.83,h,z],[-w,h-.055,z],[-w,sill+.018,z],[-w*.87,sill,z]]);
  }
  shell(body,rings,paint,'Paint');
  const cabin=[[-1.20,.78,.72,.76],[-.53,.83,.74,1.19],[-.27,.81,.74,1.30],[.39,.79,.76,1.31],[.88,.76,.78,1.16],[1.42,.66,.84,.91]];
  shell(body,cabin.map(([z,w,y,h])=>[[-w,y,z],[w,y,z],[w*.78,h-.045,z],[w*.51,h,z],[-w*.51,h,z],[-w*.78,h-.045,z]]),glass,'Glass');
  box(body,black,0,1.30,.07,.91,.035,.66);
  for(const side of [-1,1]){
    rail(body,paint,[side*.77,.747,-1.14],[side*.60,1.26,-.32],.032);
    rail(body,paint,[side*.61,1.265,.42],[side*.73,.88,1.31],.043);
    rail(body,black,[side*.81,.755,.22],[side*.62,1.28,.31],.036);
    box(body,black,side*.952,.245,0,.11,.095,1.77);
    box(body,black,side*.955,.61,.73,.11,.18,.43).rotation.x=-.25;
    rail(body,black,[side*.77,.85,-.62],[side*1.04,.91,-.57],.025);
    box(body,paint,side*1.04,.93,-.56,.18,.09,.2);
    rail(body,lamp,[side*.59,.54,-2.16],[side*.88,.66,-1.91],.032);
    rail(body,black,[side*.12,.625,2.242],[side*.82,.625,2.242],.077);
    rail(body,tail,[side*.14,.64,2.294],[side*.80,.64,2.294],.022);
    box(body,black,side*.60,.405,2.23,.43,.16,.05);
    for(const y of [.35,.405,.46])box(body,metal,side*.60,y,2.26,.39,.012,.019);
    box(body,black,side*.56,.37,-2.15,.4,.15,.17);
    box(body,black,side*.69,.38,2.14,.34,.13,.16);
    for(let i=0;i<4;i++)box(body,black,side*(.18+i*.15),.25,2.11,.035,.15,.28);
  }
  for(let i=0;i<6;i++)box(body,black,0,.862-i*.006,1.52+i*.067,.91,.025,.035);
  box(body,black,0,.21,-2.14,1.75,.045,.31);box(body,black,0,.76,2.17,1.83,.045,.19);
  box(body,black,0,.24,2.205,1.63,.10,.12);
  if(taxi){box(body,black,0,1.37,.04,.53,.13,.22);badge(body,'TAXI',.49,.103,0,1.37,.153);}
  badge(body,'VELOCE   GT',.79,.109,0,.56,2.239);badge(body,'SP • GT 01',.36,.105,0,.40,2.24);
  const wheels=[];
  for(const x of [-.91,.91])for(const z of [-1.36,1.34]){
    const wheel=new T.Group();wheel.position.set(x,.33,z);root.add(wheel);wheels.push(wheel);
    const sign=Math.sign(x),cyl=(mat,r,h,offset)=>{const m=mesh(wheel,new T.CylinderGeometry(r,r,h,32),mat,offset,0,0);m.rotation.z=Math.PI/2;return m;};
    const tyre=cyl(black,.33,.235,0);tyre.name='Wheel GT';cyl(metal,.255,.018,sign*.117);cyl(black,.223,.022,sign*.128);
    const spokes=[];
    for(let j=0;j<10;j++){
      const a=j*Math.PI/5;spokes.push(new T.BoxGeometry(.023,.197,.027).rotateX(a+.16).translate(sign*.144,.131*Math.cos(a),.131*Math.sin(a)));
    }
    mesh(wheel,mergeGeometries(spokes),metal);spokes.forEach(g=>g.dispose());
    cyl(paint,.057,.03,sign*.15);
  }
  return {root,body,wheels,tail};
}
