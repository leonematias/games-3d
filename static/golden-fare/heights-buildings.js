import * as T from 'three';
import {ascent,avenue,descent,flowers,sample,project} from './heights-road.js';
const ivory='#ffe4b3',jade='#225959',iron='#233940',terra='#b35739',gold='#dda550',glass='#347082',red='#a52a27';
const pi=Math.PI;
export function landmarks({box,tube,orb,tree,stamp,beam,plain,cube,quad,stone,loc,ground,plots,dom,gate,atParent,group}){
  // A single type atlas keeps lettering legible on the side of a moving vehicle.
  const canvas=document.createElement('canvas');canvas.width=2048;canvas.height=1024;
  const ctx=canvas.getContext('2d'),map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;
  const signs=new T.MeshLambertMaterial({map,side:T.DoubleSide}),labels=new Map();
  function label(text,x,y,z,w,h,a=0,bg=jade){
    if(!labels.has(text)){
      const i=labels.size,u=i%4,v=Math.floor(i/4),g=new T.PlaneGeometry();
      const uv=g.attributes.uv;
      for(let j=0;j<uv.count;j++)uv.setXY(j,(u+uv.getX(j))/4,(7-v+uv.getY(j))/8);
      ctx.save();ctx.translate(u*512,v*128);
      ctx.fillStyle=bg;ctx.fillRect(0,0,512,128);ctx.strokeStyle=gold;ctx.lineWidth=3;ctx.strokeRect(6,6,500,116);
      ctx.fillStyle='#fff4cf';ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.font='bold 63px Georgia';ctx.fillText(text,256,68,466);ctx.restore();
      labels.set(text,g);
    }
    stamp(labels.get(text),signs,x,y,z,w,h,1,'white',a);
  }
  for(const [z,dir] of [[-278,-1],[-154,1]]){
    atParent(gate,()=>{
      box(144,.68,z,15,1.36,.35,jade);
      label('Finish Downtown to open',144,1.35,z+.21*dir,8.7,1.22,dir<0?pi:0);
    });
    for(const s of [-1,1]){
      box(144+7.68*s,3.4,z,.46,6.8,.46,ivory);
      tube(144+7.68*s,7,z,.36,1,.36,iron);
    }
    box(144,6.64,z,16,.37,.33,iron);
    label('PALOMA HEIGHTS',144,6.6,z+.24*dir,10.1,1.54,dir<0?pi:0);
  }
  // Stone voussoirs, intrados and paired pilasters under the cable track.
  for(let j=0;j<40;j++){
    const ring=(x,n,r)=>[x,10+Math.sin(n*pi/40)*r,-256+Math.cos(n*pi/40)*r];
    for(const x of [294.34,315.66]){
      const a=ring(x,j,11.1),b=ring(x,j+1,11.1);
      const top=p=>[x,project(305,p[2],25,ascent).y-.58,p[2]];
      quad(stone,a,b,top(b),top(a),'#ceaa81',.4,2);
      const face=x<300?x-.05:x+.05;
      quad(stone,ring(face,j,11),ring(face,j+1,11),ring(face,j+1,12.4),ring(face,j,12.4),j%2?'#ffe5b6':'#e2c49f');
    }
    quad(stone,ring(294.34,j,11),ring(294.34,j+1,11),ring(315.66,j+1,11),ring(315.66,j,11),'#c7ac91',.4,6);
  }
  for(const z of [-269,-243])for(const x of [294.5,315.5]){
    box(x,14.5,z,2.1,21,4,'#bc9170');
    for(let j=0;j<16;j++)box(x,6.3+j*1.12,z,2.25,1.06,3.6, j%4?'#d8baa0':'#f2d2ae');
    box(x,24,z,2.65,.46,4.4,ivory);
  }
  label('BELL ARCH   ✧   1912',294.19,23,-256,10,1.37,-pi/2);
  // Windows have recessed blue glazing, projecting sills, transoms and shutters.
  const pane=document.createElement('canvas');pane.width=128;pane.height=192;
  const p=pane.getContext('2d'),reflection=p.createLinearGradient(0,0,20,192);
  for(const [v,color] of [[0,'#233141'],[.18,'#395678'],[.51,'#91a5a6'],[.55,'#48596a'],[.98,'#182938']])
    reflection.addColorStop(v,color);
  p.fillStyle=reflection;p.fillRect(0,0,128,192);
  p.fillStyle='#22384666';
  for(let i=0;i<7;i++)p.fillRect(i*20,104-28*Math.sin(i*5),22,110);
  for(const x of [2,12,19,108,117]){p.fillStyle='#e3e4d433';p.fillRect(x,4,7,188);}
  const ref=new T.CanvasTexture(pane);ref.colorSpace=T.SRGBColorSpace;
  const glazing=new T.MeshPhongMaterial({map:ref,shininess:45,specular:0xbd9f73});
  function house(x,y,z,w,h,d,col,face=1,shop=false){
    plots.push([x,z,w/2,d/2]);
    const base=Math.min(y-4,ground(x,z)-9),front=x+face*w/2;
    box(x,(base+y)/2,z,w,y-base,d,'#a27a59');box(x,y+h/2,z,w,h,d,col);
    box(x,y+h+.12,z,w+.65,.35,d+.54,ivory);
    box(x,y+h+.45,z,w+.35,.44,d+.27,terra);
    box(x,y+h+.68,z,w-.54,.04,d-.64,'#876f5d');
    box(x-w*.29,y+h+1.05,z-d*.29,.96,1.5,1.07,col);
    const rows=Math.floor(h/3.2),bays=Math.floor(d/3);
    for(let k=0;k<rows;k++){
      const level=y+h-2.05-3.25*k;
      box(x,level-1.4,z,w+.16,.14,d+.16,ivory);
      for(let j=0;j<bays;j++){
        const t=z+3*(j-(bays-1)/2);
        const bay=(out,v,t0,a,b,c,color)=>box(front+face*out,level+v,t+t0,a,b,c,color);
        bay(.08,0,0,.16,2.46,1.86,ivory);
        stamp(cube,glazing,front+face*.18,level,t,.09,2.2,1.63,(j+k)%4?'#cfdddf':'#f4ddbb');
        bay(.26,.41,0,.08,.084,1.69,ivory);bay(.26,0,0,.08,2.2,.055,ivory);
        bay(.24,-1.14,0,.48,.12,2.04,ivory);
        if(!shop)for(const s of [-1,1])bay(.09,0,s*1.11,.13,2.24,.34,jade);
        if(k===0&&j%2){
          bay(.52,-1.19,0,.48,.35,1.57,terra);
          for(let n=0;n<6;n++)orb(front+face*.53,level-.95,t-.69+n*.235,.34,.32,.36,n%2?'#da477c':'#51652c');
        }
        stamp(cube,glazing,x-face*(w/2+.03),level,t,.09,2.14,1.58,ivory);
      }
      for(const side of [-1,1])for(let j=2;j<w-1;j+=3.2){
        box(x-w/2+j,level,z+side*d/2,1.76,2.3,.16,ivory);
        stamp(cube,glazing,x-w/2+j,level,z+side*(d/2+.1),1.54,2.1,.08,'white');
      }
    }
    box(front+face*.3,y+1.45,z,.34,2.9,1.68,jade);
    box(front+face*.5,y+1.86,z,.09,1.19,1.17,glass);
    box(front+face*.55,y+3.01,z,1.18,.22,2.08,ivory);
    if(shop)for(let i=0;i<19;i++)
      box(front+face*1.17,y+3.3,z+(i-9)*.48,2.5,.32,.48,i%2?ivory:red,0,0,-face*.16);
  }
  const colors=['#e09772','#e6c064','#86b5a0','#d07d7f','#85a9c2','#e1aa66'];
  for(const [x,z0,n,r,face] of [[286,-351,6,ascent,1],[374,-352,4,ascent,-1],[392,-355,8,avenue,1],
      [498,-345,9,avenue,1],[538,-321,8,avenue,-1],[287,-192,4,flowers,1]]){
    for(let j=0;j<n;j++){
      const z=z0+j*10.7,y=project(x+face*17,z,undefined,r)?.y??30;
      house(x,y,z,15,10.4+((j+x)%3)*3.21,10.4,colors[(x+j)%6],face,j===1);
      box(x+face*7.71,y-1.38,z,1.06,2.77,10.66,'#d2b399');
    }
  }
  // Clusters of villas behind the main streets step down toward the bay.
  for(const [x,z,n,s] of [[258,-350,5,1],[375,-408,3,-1],[450,-374,3,-1],
       [478,-294,4,-1],[566,-318,6,-1],[350,-87,3,1],[403,-79,4,1],[461,-106,4,-1]]){
    for(let j=0;j<n;j++){
      const v=z+j*12.6,y=ground(x,v)+.1;
      house(x,y,v,11,7.9+(j%2)*2.8,10.5,colors[(x+j)%6],s);
      // Terrace the front door into the hillside.
      const front=x+s*6.2,base=Math.min(y-.26,ground(front,v)-2.3);
      box(front,(y+base)/2,v,1.56,y-base,4.72,'#d2ae88');
      box(front,y+.03,v,1.66,.1,4.82,ivory);
      for(const t of [-1,1]){
        box(front,y+.28,v+t*2,1.26,.42,.53,terra);
        orb(front,y+.61,v+t*2,1.31,.56,.56,'#48653d');
      }
      if(j%2===1)tree(x+s*9,ground(x+s*9,v+3)-.47,v+3,9.75,1);
    }
  }
  house(330,6,-323,28,14.3,35,'#c96947',1,true);
  label('BAKERY  DOOR',344.55,11.15,-323,10.3,1.55,pi/2,red);
  box(330,21,-323,30,.35,35.2,'#e9c295');
  function stall(x,y,z,col){
    box(x,y+.51,z,2,1,4.5,col);
    for(const s of [-2,2])tube(x,y+1.51,z+s,.06,3,.06,iron);
    for(let i=0;i<11;i++)box(x,y+2.75,z+(i-5)*.47,3.3,.26,.47,i%2?ivory:col);
    for(let i=0;i<27;i++)orb(x-.62+Math.sin(i*3.1)*.46,y+1.19,z+Math.cos(i*5)*1.85,.39,.38,.37,colors[i%6]);
  }
  for(const z of [-334,-323,-312]){stall(321,21.18,z,z===-323?red:jade);tree(339,21.18,z,6,0);}
  label('FLOWER  PLAZA',320,25,-323,9.4,1.5,-pi/2);
  for(const z of [-327,-319])tube(320,23,z,.11,4,.11,gold);
  // Depot, clock tower and brass clock hands.
  house(376,6,-289,18,11,26,'#a54732',-1,true);
  label('BELL  SQUARE',366.55,11.18,-289,11,1.75,-pi/2,red);
  box(376,24,-289,8.8,15,8.8,'#b3503b');
  for(const y of [23,30.6,31.3])box(376,y,-289,9.35,.42,9.35,ivory);
  const point=new T.ConeGeometry(.707,1,4).rotateY(pi/4);
  stamp(point,plain,376,35,-289,9.9,7.1,9.9,jade);
  tube(376,39,-289,.16,2,.16,gold);
  tube(371.48,27,-289,5,.14,5,ivory,0,0,pi/2);
  for(let i=0;i<12;i++)box(371.35,27+2*Math.cos(i*pi/6),-289+2*Math.sin(i*pi/6),.1,.23,.13,iron,0,i*pi/6);
  beam([371.28,27,-289],[371.28,28,-287.5],.14,.17,iron);
  beam([371.28,27,-289],[371.28,26.1,-288.27],.22,.23,iron);
  // Conservatory with individual arched ribs and a lantern on the ridge.
  box(445,32,-301,47,16.36,42,'#d6aa80');
  const panes=new T.MeshPhongMaterial({vertexColors:true,color:0xc4edea,specular:0xffe4ba,side:T.DoubleSide,shininess:56,transparent:true,opacity:.49,depthWrite:false});
  for(const x of [429,455]){
    quad(panes,[x,40,-318],[x,40,-284],[x,46,-284],[x,46,-318],'#659eac');
    for(let z=-318;z<=-284;z+=1.13)box(x,43,z,.126,6,.067,jade);
    for(const y of [41,43.7,46])box(x,y,-301,.22,.135,34,ivory);
    box(x,40.66,-301,.36,.95,34,'#cf9963');
  }
  for(const z of [-318,-284]){
    quad(panes,[429,40,z],[455,40,z],[455,46,z],[429,46,z],'#7bb7c4');
    for(let x=429;x<=455;x+=1.3)box(x,43,z,.078,6,.113,jade);
    for(const y of [40.4,43.7,46])box(442,y,z,26,.145,.22,ivory);
  }
  for(const x of [436,448])for(const z of [-313,-304,-293]){
    tube(x,40.8,z,3.1,1.3,3.1,terra);tree(x,41,z,8.04+(z%4)*.5,0);
  }
  for(const z of [-303,-299]){
    tube(426,41.79,z,.148,3.3,.148,jade);box(428.73,41.66,z,.34,3.1,.21,ivory);
  }
  box(427,43.53,-301,4,.3,6,jade);box(428.66,41.73,-301,.28,3.13,3.6,iron);
  for(const z of [-302,-300])box(428.51,41.98,z,.04,2.24,1.32,glass);

  for(let z=-318;z<=-284;z+=3.4){
    for(const x of [429,455])tube(x,43,z,.28,6,.28,ivory);
    for(let j=0;j<20;j++){
      const profile=(n,v)=>[442+13*Math.cos(pi*n/20),46+8*Math.sin(pi*n/20),v];
      const a=profile(j,z),b=profile(j+1,z);
      beam(a,b,.23,.28,ivory);
      if(z<-285){
        const c=profile(j+1,z+3.4),d=profile(j,z+3.4);
        quad(panes,a,b,c,d,j%4?'#72cad0':'#a4d9d9');
        if(j%2===0)beam(a,d,.092,.11,jade);
        if(z===-318||z>-289){
          const u=z===-318?a:d,v=z===-318?b:c;
          quad(panes,u,v,[v[0],46,v[2]],[u[0],46,u[2]],'#68b2b3');
        }
      }
    }
  }
  box(442,54.4,-301,3.8,1.52,31,jade);box(442,55.23,-301,4.4,.25,32,ivory);
  label('THE  GLASSHOUSE',428.7,45,-301,11,1.67,-pi/2);
  for(const z of [-316,-286])tree(424.8,40.2,z,9,1);
  // Summit rotunda, fluted colonnade and opening shutter.
  box(548,51,-169,39,22.36,52,'#dac6a6');tube(555,51,-169,54,22.34,54,'#dac6a6');
  const drum=new T.CylinderGeometry(.5,.5,1,64);
  // Shallow risers join the plaza, outer promenade and colonnade.
  for(const [size,top,col] of [[47,62.41,'#ceb391'],[46,62.645,'#b49b80'],
    [39.6,62.91,ivory],[38.8,63.16,ivory]])
    stamp(drum,plain,555,(62.15+top)/2,-169,size,top-62.15,size,col);
  for(const [y,w,h,col] of [[63,38,.84,ivory],[69,28,11,'#d6ac80'],[74.6,36.8,1.48,ivory],
     [75.65,37.6,.65,'#c69154'],[78,27,4.2,ivory],[80.25,28,.53,iron]])
    stamp(drum,plain,555,y,-169,w,h,w,col);
  for(let i=0;i<24;i++){
    const t=(i+.5)*pi/12,x=555+17*Math.cos(t),z=-169+17*Math.sin(t);
    tube(x,68.64,z,.76,10.64,.76,ivory);
    for(const y of [63.8,73.65])tube(x,y,z,1.13,.6,1.13,'#e3c391');
    box(555+14*Math.cos(t),68,-169+14*Math.sin(t),.26,6.8,1.86,jade,-t);
  }
  label('PALOMA  OBSERVATORY',536,74.4,-169,17,2.11,-pi/2);
  dom.position.set(555,80.5,-169);
  const metal=new T.MeshPhongMaterial({color:0xb6d4df,specular:0xf5dab7,shininess:35});
  const shell=new T.Mesh(new T.SphereGeometry(13.65,64,28,.28,pi*2-.56,0,pi/2),metal);
  dom.add(shell);
  const shutter=new T.Mesh(new T.SphereGeometry(13.78,12,28,-.29,.58,0,pi/2),metal);dom.add(shutter);
  atParent(dom,()=>{
    orb(0,1,0,24,23,24,'#142337');
    for(let j=0;j<20;j++){
      const a=.28+j*(2*pi-.56)/19;
      for(let k=0;k<16;k++){
        const p=n=>[-13.69*Math.cos(a)*Math.cos(n*pi/32),13.69*Math.sin(n*pi/32),13.69*Math.sin(a)*Math.cos(n*pi/32)];
        beam(p(k),p(k+1),.107,.1,iron);
      }
    }
  });
  for(const z of [-187,-150]){
    stall(535,62.2,z,jade);
    for(const x of [547,563])tree(x,62.2,z,6.6,2);
    box(498,55,z,20,14.35,8,ivory);
    for(let i=0;i<3;i++)beam([493,63.43,z],[493+.61*Math.cos(i*2.1),62.18,z+.61*Math.sin(i*2.1)],.046,.046,iron);
    tube(493,63.7,z, .31,1.52,.31,ivory,0,0,1.05);
  }
  // Painted pedestrian flights run across the three levels of the hairpins.
  for(const [x0,x1] of [[305,345],[345,385],[385,428]]){
    const z=-145,a=project(x0,z,undefined,flowers),b=project(x1,z,undefined,flowers);
    const run=x1-x0-20.4;
    for(let i=0;i<44;i++){
      const y=a.y+(b.y-a.y)*i/43+.18;
      box(x0+10.2+run*i/44,y-3,z,run/44+.01,6,4,colors[Math.floor(i/4)%6]);
    }
    for(const t of [-2,2])beam([x0+10.2,a.y+1,z+t],[x1-10.2,b.y+1,z+t],.085,.085,iron);
  }
  label('←  Glasshouse   •   Flower St  ↑',305,5+27,-218,11,1.4,pi);
  // Vault follows the changing grade so neither the player nor camera cuts the roof.
  for(let i=0;i<descent.path.length-1;i++){
    const a=descent.path[i],b=descent.path[i+1];
    if(a.x>280||a.z> -86||a.z< -141)continue;
    for(let j=0;j<20;j++){
      const v=(p,n)=>loc(p,10.4*Math.cos(n*pi/20),10.4*Math.sin(n*pi/20));
      quad(stone,v(a,j),v(a,j+1),v(b,j+1),v(b,j),'#aa8161');
      if(i%5===0)beam(v(a,j),v(a,j+1),.5,.31,ivory);
    }
    if(i%4===0)for(const s of [-1,1])box(...loc(a,s*8.5,5.49),.42,.25,1.81,'#fff6c6',-a.yaw);
  }
  // The upper terrace forms a real roof over the market. Level its furnishings.
  function garden(x,y,z,col){
    box(x,y+.28,z,1.22,.53,3.35,terra);box(x,y+.56,z,1.29,.12,3.4,'#ebad7b');
    for(let j=0;j<13;j++){
      const u=x+.34*Math.cos(j*7.9),v=z-1.45+.24*j;
      orb(u,y+.71,v,.65,.54,.72,'#43552b');
      for(let n=0;n<3;n++)orb(u+.18*Math.sin(n*2.1),y+.94,v+.14*Math.cos(n*2.1),.19,.19,.23,n===2?'#fff1ae':col);
    }
  }
  function cafe(x,y,z,color){
    tube(x,y+.41,z,.105,.82,.105,iron);tube(x,y+.83,z,1.23,.09,1.23,'#a75a33');
    tube(x,y+1.44,z,.065,2.88,.065,ivory);
    for(let i=0;i<12;i++){
      const point=k=>[x+1.8*Math.cos(k*pi/6),y+2.51,z+1.8*Math.sin(k*pi/6)];
      const a=point(i),b=point(i+1);
      quad(stone,a,b,[x,y+3.15,z],[x,y+3.15,z],i%2?color:ivory);
      beam(a,b,.06,.12,i%2?color:ivory);
    }
    for(const s of [-1,1]){
      box(x+s,y+.44,z,.46,.07,.54,jade);
      for(const k of [-1,1])box(x+s,y+.2,z+k*.22,.36,.42,.039,iron);
      box(x+s*1.2,y+.7,z,.058,.55,.52,jade);
    }
  }
  for(const z of [-334,-324,-314]){cafe(330,21.2,z,'#eb6948');garden(316,21.2,z-3,'#ef4479');}
  for(const z of [-318,-314,-310,-292,-288,-284])garden(422.65,40.2,z,'#d54366');
  for(const z of [-180,-158]){cafe(532,62.2,z,jade);garden(529.4,62.2,z,'#ffc135');}
  box(498,54,-169,20,16.3,29,ivory);
  for(let z=-190;z<=-147;z+=2)tube(488.4,62.8,z,.13,1.25,.13,jade);
  for(const y of [62.7,63.35])box(488.4,y,-169,.1,.097,43.4,jade);
  for(const z of [-179,-159]){
    garden(499,62.18,z,'#d64664');
    for(let j=0;j<4;j++)box(495+j*.12,62.72,z,.09,.075,2.3,'#ab6939');
    for(const s of [-1,1])box(495.16,62.45,z+s*.95,.44,.53,.11,iron);
    box(495.43,62.98,z,.12,.65,2.3,'#a76434');
  }
  // A second crossing is a garden footbridge, with enough headroom for the chase camera.
  box(411,47.9,-320,25,.64,2.95,'#8b6849');
  for(const z of [-321.3,-318.7]){
    box(411,49.23,z,25,.118,.1,jade);
    for(let x=399;x<=423;x+=1)box(x,48.68,z,.069,1.04,.071,jade);
    for(const x of [400,422])box(x,44,z,.32,8.24,.32,ivory);
  }
  for(let j=0;j<43;j++)box(423.65,44-j*.095,-319+j*.333,1.57,8.35-j*.19,.345,ivory);
  label('BOTANIC  GARDENS',411,48.59,-318.43,9.4,1.26);
  for(const [x,z] of [[277,-272],[271,-240],[285,-274],[282,-239],[232,-239],[269,-298],[337,-236],[351,-234],[366,-237],[318,-234],
        [324,-182],[324,-170],[364,-137],[364,-125],[406,-161],[403,-174],[440,-137],[267,-155],[288,-118],
        [379,-269],[447,-346],[450,-264],[458,-229],[545,-91],[569,-113],[571,-231]]){
    tree(x,ground(x,z)-1.34,z,9+(x%5),x%3?3:2);
  }
  // Balustrades, paving seams and a brass compass rose distinguish the lookout.
  for(const x of [491,496,501,506])box(x,62.191,-169,.07,.021,43,'#ba996f');
  for(let z=-189;z<=-149;z+=5)box(498,62.191,z,19,.021,.07,'#ba996f');
  for(let i=0;i<8;i++){
    const a=i*pi/4,tip=[499+5*Math.cos(a),62.209,-169+5*Math.sin(a)];
    for(const s of [-1,1]){
      const foot=[499+1.05*Math.cos(a+s*pi/8),62.209,-169+1.05*Math.sin(a+s*pi/8)];
      quad(stone,[499,62.21,-169],tip,foot,foot,s>0?gold:jade);
    }
  }
  for(const z of [-187,-151])tree(503,62.21,z,8,2);
  // A mosaic retaining wall guides the turn at the bottom of Bell Square.
  box(366,10,-261,1.4,10.6,21,'#ad7155');
  for(let j=0;j<7;j++){
    box(365.1,11,-270+j*3,.41,9.3,.32,ivory);
    orb(364.88,13.2,-268.63+j*3,.57,1.9,2.55,'#537443');
  }
  label('←   BELL SQUARE',364.7,10.25,-262,12,2.4,-pi/2);
  // Painted panels either side of the market entrances.
  for(const t of [-1,1]){
    garden(344.85,6.19,-323+t*7,'#ff9347');
    box(333,21.71,-323+t*17.36,25.3,1.12,.25,'#ae6550');
    box(333,22.3,-323+t*17.36,25.6,.125,.37,ivory);
  }
  for(const z of [-333,-323,-313])label('FLEURS',319.29,23.87,z,2.5,.35,-pi/2,red);
  // Cypress alleys alternate with open sightlines across the bay.
  for(const r of [avenue,descent])for(let d=16;d<r.length-12;d+=12){
    const p=sample(r.path,d);
    if(p.x<245||r===avenue&&p.z>-349&&p.x>394||r===descent&&p.z<-85&&p.x<275)continue;
    for(const s of [-1,1]){
      if(s===1&&Math.sin(d/27)>.12)continue;
      const [x,y,z]=loc(p,12.6*s,0);
      if(project(x,z)?.dist<11)continue;
      tree(x,Math.min(y-.48,ground(x,z)-.7),z,12.4+2.3*Math.cos(d),1);
    }
  }
  return (time,evening)=>{shutter.rotation.y=evening?-.58:-.29*(1-Math.cos(time*.063));};
}
