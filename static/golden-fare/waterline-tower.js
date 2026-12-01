import * as T from 'three';

import {parcelTrim} from './parcel-trim.js';

// The first east-bank parcel keeps its port-side masonry base. Two offset
// office wings rise from it around a sheltered, open-sided winter garden.
export function waterlineTower(batches,details,glass,x,z,base,pw,pd,limit){
  const b=parcelTrim(batches,x,z);
  const floor=3.72,n=Math.max(12,Math.floor(limit/floor)),total=n*floor;
  const metal='#919e99',light='#d0d2c5',edge='#94a5a0',stone='#b5aa95';
  const main={x:x+5.8,z:z-1.9,w:pw*.46,d:pd*.755};
  const wing={x:main.x-main.w*.5-pw*.153+.16,z:z+pd*.208,w:pw*.306,d:pd*.61};
  const top=base+total;
  function offices(p,lo,stories,tint){
    const height=stories*floor;
    b.part(p.x,lo+height*.5,p.z,p.w,height,p.d,tint,0,{m:glass});
    for(const s of [-1,1]){
      for(const end of [-1,1])b.part(p.x+s*(p.w*.5-.085),lo+height*.5,p.z+end*(p.d*.5-.085),.24,height,.24,light);
      // Fins stand proud of the glazing, with a deep west return to catch the late sun.
      for(let i=1;i<6;i++){
        const zz=p.z-p.d*.5+p.d*i/6;
        b.part(p.x+s*p.w*.5,lo+height*.5,zz,s<0?.63:.29,height,.116,metal);
      }
      for(let k=1;k<4;k++)b.part(p.x-p.w*.5+p.w*k/4,lo+height*.5,p.z+s*p.d*.5,.108,height,.275,edge);
    }
    for(let i=1;i<=stories;i++){
      const y=lo+i*floor;
      // Intermediate slab edges are thin; the expansion joint every four floors is heavier.
      const wide=i%4===0||i===stories;
      b.part(p.x,y-.115,p.z,p.w+(wide?.28:.08),wide?.25:.115,p.d+(wide?.32:.09),wide?metal:'#879591');
    }
  }
  offices(main,base,n,'#c6dee0');
  const gardenFloors=3,upper=n-gardenFloors-2;
  // The covered garden opens level with the podium roof, directly over the
  // waterfront cornice and in the sightline of a northbound driver.
  const gardenY=base+.43,gardenTop=gardenY+gardenFloors*floor;
  offices(wing,gardenTop,upper,'#c1d7d5');
  b.part(wing.x,gardenY+.09,wing.z,wing.w+.62,.20,wing.d+.52,stone);
  b.part(wing.x,gardenTop-.21,wing.z,wing.w+.62,.42,wing.d+.52,'#b0a190');
  // A narrow lobby and shafts against the adjoining wing leave a real view through.
  b.part(wing.x+wing.w*.36,gardenY+(gardenTop-gardenY)/2,wing.z-2.65,wing.w*.24,gardenTop-gardenY,wing.d*.40,'#8c9892');
  const leafMap=new T.TextureLoader().load('/games-3d/static/golden-fare/assets/canopy/elm.webp');
  leafMap.colorSpace=T.SRGBColorSpace;leafMap.anisotropy=6;
  const leaves=new T.MeshLambertMaterial({map:leafMap,alphaTest:.36,alphaToCoverage:true,side:T.DoubleSide});
  // Short sprays rise from different branches. Each spray folds along its midrib
  // so that the canopy keeps volume as the cab passes the open gallery.
  const positions=[],normals=[],uv=[];
  function triangle(a,c,d,ta,tc,td){
    positions.push(...a,...c,...d);uv.push(...ta,...tc,...td);
    for(const v of [a,c,d]){const n=new T.Vector3(v[0],.30+v[1]*.5,v[2]).normalize();normals.push(n.x,n.y,n.z);}
  }
  for(let k=0;k<16;k++){
    const az=k*2.39996,cs=Math.cos(az),sn=Math.sin(az),level=(k%4)/3;
    const spread=.49-.20*level,depth=.20-.11*level;
    const base=[cs*depth,level*.45-.44,sn*depth];
    const at=(width,y,rad)=>[base[0]+cs*rad-sn*width,base[1]+y,base[2]+sn*rad+cs*width];
    const l=at(-spread/2,.09,.10),rr=at(spread/2,.09,.10),f=at(0,0,0);
    const lt=at(-spread/2,.53,.25),rt=at(spread/2,.53,.25),t=at(0,.58,.32);
    triangle(l,f,t,[0,0],[.5,0],[.5,1]);triangle(l,t,lt,[0,0],[.5,1],[0,1]);
    triangle(f,rr,rt,[.5,0],[1,0],[1,1]);triangle(f,rt,t,[.5,0],[1,1],[.5,1]);
  }
  const crown=new T.BufferGeometry();
  for(const [key,values,n] of [['position',positions,3],['normal',normals,3],['uv',uv,2]])crown.setAttribute(key,new T.Float32BufferAttribute(values,n));
  const grasses=new T.BufferGeometry(),blades=[],bladeColors=[];
  for(let i=0;i<48;i++){
    const az=i*2.39996,cs=Math.cos(az),sn=Math.sin(az),r=.35*Math.sqrt(i/48);
    const x=r*cs,z=r*sn,h=.45+(i%7)*.076,end=.10+(i%5)*.046;
    blades.push(x-.018*sn,0,z+.018*cs,x+.018*sn,0,z-.018*cs,x+cs*end,h,z+sn*end);
    const c=new T.Color(i%4===0?'#b5a261':i%3===1?'#969757':'#89935b');for(let k=0;k<3;k++)bladeColors.push(c.r,c.g,c.b);
  }
  grasses.setAttribute('position',new T.Float32BufferAttribute(blades,3));grasses.setAttribute('color',new T.Float32BufferAttribute(bladeColors,3));grasses.computeVertexNormals();
  const grassMaterial=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  const xx=wing.x-wing.w*.5+.62,z0=wing.z-wing.d*.5+.66,z1=wing.z+wing.d*.5-.66;
  for(let k=0;k<5;k++){
    const zz=z0+(z1-z0)*k/4;
    b.part(xx,gardenY+gardenFloors*floor/2,zz,.26,gardenFloors*floor,.26,light);
    b.part(xx,gardenY+1.06,zz,.10,.13,.13,edge);
    if(k<4){
      const mid=zz+(z1-z0)/8;
      b.part(xx,gardenY+.96,mid,.085,.075,(z1-z0)/4,light);
      b.part(xx,gardenY+.54,mid,.045,.042,(z1-z0)/4,metal);
      const planterX=xx+1.44;
      b.part(planterX,gardenY+.41,mid,1.82,.62,3.55,'#a59881');
      b.part(planterX,gardenY+.745,mid,1.60,.072,3.28,'#615d47');
      // Slender multi-stem serviceberries alternate with lower amber grasses.
      // Two separated crowns rise above the balustrade while the middle bay stays open.
      if(k===0||k===3){
        const trunkX=planterX-.24,baseY=gardenY+.77;
        b.part(trunkX,baseY+.88,mid,.12,1.76,.12,'#77675c',0,{g:b.cylinder});
        const foliage=k===0?'#f2e3ac':'#cee2be';
        for(const [dx,dz,h,r] of [[-.30,-.86,2.48,1.42],[.27,.89,2.69,1.62],[-.16,.02,3.35,1.82]]){
          b.beam(trunkX,baseY+.87,mid,trunkX+dx,baseY+h-.22,mid+dz,.083,.083,'#7c6b59');
          b.part(trunkX+dx,baseY+h,mid+dz,r,1.66,r*1.15,foliage,.47*k+dz,{g:crown,m:leaves});
          b.part(trunkX+dx-.15,baseY+h+.34,mid+dz+.16,r*.81,1.04,r*.84,k===0?'#f5ecd1':'#e5eac9',.43+dz,{g:crown,m:leaves});
        }
      }else{
        for(const [j,h] of [[-1,.73],[0,.98],[1,.78]])
          b.part(planterX+.13*j,gardenY+.76,mid+j*.90,1.24,h,1.24,'#ffffff',.35*j,{g:grasses,m:grassMaterial});
      }
    }
  }
  for(const sign of [-1,1]){
    const zz=wing.z+sign*(wing.d/2-.60);
    // Keep the southern portal open toward Meridian Bridge. The northern
    // return and adjoining main core carry the lateral bracing.
    if(sign<0)b.beam(wing.x+wing.w*.45,gardenY+.25,zz,xx,gardenTop-.22,zz,.235,.31,edge);
    else{
      const outside=wing.x+wing.w*.34;
      b.part(outside,gardenY+gardenFloors*floor*.5,zz,.33,gardenFloors*floor,.33,light);
      b.part(wing.x,gardenTop-.31,zz,wing.w+.68,.64,.69,'#ae9a76');
      b.part(wing.x,gardenY+.11,zz+.41,wing.w+.68,.30,1.24,'#b9ad94');
      const px=wing.x+.60,pz=zz-.18;
      b.part(px,gardenY+.39,pz,3.75,.61,1.52,'#a99a80');
      b.part(px,gardenY+.73,pz,3.48,.08,1.26,'#655d45');
      b.part(px+.36,gardenY+2.17,pz,.16,2.86,.15,'#7b6a53',0,{g:b.cylinder});
      for(const [dx,dz,rise,span] of [[-.52,-.05,4.05,3.05],[.76,.11,4.34,2.45],[.26,-.26,5.25,2.66]]){
        b.beam(px+.36,gardenY+2.12,pz,px+dx,gardenY+rise-.30,pz+dz,.091,.105,'#7f705b');
        b.part(px+dx,gardenY+rise,pz+dz,span,2.45,span,'#dfe4b9',dx+.61,{g:crown,m:leaves});
      }
    }
    b.part(wing.x,gardenY+.98,zz,wing.w-.96,.085,.078,light);
    b.part(wing.x,gardenY+.54,zz,wing.w-.96,.045,.048,metal);
  }
  const wingTop=gardenTop+upper*floor;
  details.terrace(wing.x,wingTop+.04,wing.z,wing.w,wing.d,b.cube,18);
  b.part(main.x,top+.23,main.z,main.w+.50,.51,main.d+.56,light);
  details.terrace(main.x,top+.51,main.z,main.w,main.d,b.cube,21);
  // The inclined screen shelters two rows of cooling equipment. Its copper
  // blades stay open to the sky and its spine reads from the bridge approach.
  const crownW=main.w-.85,crownD=main.d-.92;
  for(let k=0;k<=8;k++){
    const zz=main.z-crownD/2+k*crownD/8,h=2.2+5.5*k/8;
    for(const side of [-1,1]){
      const fx=main.x+side*crownW/2;
      b.part(fx,top+.51+h*.5,zz,.15,h,.20,edge);
      if(k<8)b.beam(fx,top+.51+h,zz,fx,top+.51+h+5.5/8,zz+crownD/8,.13,.14,light);
    }
    b.beam(main.x-crownW/2,top+.51+h,zz,main.x+crownW/2,top+.51+h,zz,.17,.19,metal);
    if(k>0&&k<8)b.part(main.x,top+1.48,zz,main.w*.43,1.88,2.27,'#7e8c87');
  }
  for(let i=0;i<8;i++){
    const zz=main.z-crownD/2+(i+.5)*crownD/8,h=2.2+5.5*(i+.5)/8;
    for(let k=1;k<=Math.floor(h/.67);k++)
      b.part(main.x-crownW*.5,top+.57+k*.64,zz,.33,.21,crownD/8-.10,'#9d9e89');
  }
  b.flush();
}
