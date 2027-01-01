import * as T from 'three';
import {group,box,rod,line,oval,hoop,plane,mesh,glow,sign,canvas,finish,halo,jet,PI,tau,ease,windowed} from './craft.js';
import {watch} from './cast.js';

function skyline(root,texture,y,z,width,upper){
  const map=texture.clone();
  map.repeat.set(.998,.494);
  map.offset.set(.001,upper?.503:.003);
  map.needsUpdate=true;
  const material=new T.MeshBasicMaterial({map,color:new T.Color(upper?1.6:1,upper?1.44:1,upper?1.32:1)});
  return plane(root,material,0,y,z,width,width/3);
}
export function arrival(parent,m,sky){
  const roof=group(parent),gallery=group(parent);
  const panorama=skyline(roof,sky,4,-30,127,true);
  panorama.position.x=1;
  const helicopter=jet(roof,m);
  mesh(roof,new T.RingGeometry(5.6,5.95,128),finish(0xd3984d,.42,.34),-2.42,.012,-.7).rotation.x=-PI/2;
  for(let i=-8;i<=8;i++){
    box(roof,m.silver,2.2*i,.49,-8,.045,.98,.045);
    rod(roof,i%2===0?m.warm:m.red,i*2.2,.99,-8,.056,.15);
  }
  box(roof,m.silver,0,.92,-8,37,.034,.043);
  const cityGlow=halo(roof,-5.17,2.36,-7.96,6.42,0xffac66);
  cityGlow.material.opacity=.64;
  const facade=group(roof,4.3,0,-4.4);
  facade.rotation.y=-.48;
  const glazing=finish(0x445763,.45,.26);
  glazing.transparent=true;glazing.opacity=.41;glazing.depthWrite=false;
  box(facade,glazing,2,4,-.7,14,8,.32);
  for(const z of [-1.1,-2.2,-3.3]){
    box(facade,m.warm,1,2.56,z,11,.063,.088);
    for(let i=-4;i<=6;i++)box(facade,m.trim,i,1.32,z,.046,2.68,.06);
  }
  box(facade,m.stone,2,3,-3.7,14,6,.09);
  for(let i=-4;i<13;i++){
    box(facade,m.trim,i,3.9,-.35,.079,7.8,.165);
    box(facade,m.gold,i+.04,1.5,-.28,.022,3,.039);
    if(i%3===0)box(facade,m.warm,i,1.4,-.21,.03,2.8,.03);
    box(facade,m.gold,i,4,-.23,.025,8,.03);
  }
  for(const h of [2.75,3.54]){
    box(facade,m.gold,2,h,0,14,.064,.79);
    box(facade,m.warm,2,h,.4,14,.018,.01);
  }
  box(facade,m.trim,2,3.15,0,14,.78,.66);
  sign(facade,'TIME TRAVEL VACATIONS',-.72,3.15,.34,7.66,.81);
  for(const x of [-3.55,2.9]){
    rod(facade,m.gold,x,.39,.5,.42,.78,.28);
    for(let i=0;i<17;i++){
      const branch=group(facade,x,.7,.5);branch.rotation.y=i*2.4;
      const leaf=oval(branch,finish(i%2?0x245336:0x546832),0,.39+i*.034,.19,.08,.67,.04);
      leaf.rotation.x=.23+i*.031;
    }
  }
  const city=skyline(gallery,sky,1,-15,55,true);
  for(const x of [-2.1,2.1]){
    box(gallery,m.stone,x,1.75,4,.1,3.5,23);
    for(let i=-3;i<14;i++){
      box(gallery,m.trim,x*.96,1.75,i,.123,3.5,.096);
      box(gallery,i%2===0?m.warm:m.gold,x*.931,1.75,i,.032,3.5,.058);
      box(gallery,m.glass,x*.966,1.6,i+.49,.05,2.36,.85);
    }
    box(gallery,m.warm,x*.74,3.11,4,.075,.045,21);
  }
  box(gallery,m.black,0,3.2,4,5,.12,23);
  const doors=[-1,1].map(s=>box(gallery,m.trim,s,1.65,5.39,2,3.3,.12));
  return t=>{
    roof.visible=t<13.8;gallery.visible=t>=13.8&&t<28;
    if(roof.visible)helicopter(t);
    city.position.y=1+ease(t,21,27)*3;
    doors.forEach((door,i)=>door.position.x=(i?1:-1)*(1.003+2*(1-windowed(t,20.5,21.53,27.48,28))));
  };
}

function monitor(p,m,x,y,z,reverse){
  const frame=group(p,x,y,z);
  frame.rotation.y=reverse?-.54:.54;
  box(frame,m.white,0,0,0,.61,.42,.084,.032);
  const map=canvas(512,300,c=>{
    c.fillStyle='#071819';c.fillRect(0,0,512,300);
    c.strokeStyle='#1c3b3b';c.lineWidth=1;
    for(let i=0;i<512;i+=17){c.beginPath();c.moveTo(i,0);c.lineTo(i,300);c.stroke();}
    for(let j=0;j<3;j++){
      c.strokeStyle=c.fillStyle=['#88fedc','#e4c58d','#59bbeb'][j];
      c.font='bold 47px monospace';c.fillText([72,98,16][j],410,j*90+74);
      c.beginPath();c.lineWidth=3;
      for(let i=0;i<375;i++){
        const u=i%90;
        c.lineTo(i,55+90*j+6*Math.sin(i*.07)-36*Math.exp(-((u-45)**2)/10)+15*Math.exp(-((u-53)**2)/10));
      }
      c.stroke();
    }
  });
  plane(frame,new T.MeshBasicMaterial({map}),0,0,.044,.58,.386);
  rod(frame,m.silver,0,-.68,0,.026,1.02);
  box(frame,m.white,0,-1.17,0,.62,.094,.42,.034);
  for(let i=0;i<3;i++)line(frame,m.rubber,.006,[.14+i*.04,-.16,0],[.29+i*.05,-.63,0],[.15,-.95,.1],[0,-.85,0]);
}

// Diagnostic plinth. Its local XY plane doubles as a pair of touch targets.
function diagnostics(bay,m,x,z,yaw){
  const base=group(bay,x,0,z);
  base.rotation.y=yaw;
  const deck=group(base,0,1.125,0);
  deck.rotation.x=-1.14;
  box(base,m.white,0,.51,-.045,.52,1.02,.29,.054);
  box(base,m.trim,0,.12,-.045,.54,.091,.36,.034);
  for(let i=0;i<5;i++)box(base,m.black,0,.65+i*.034,.103,.32,.016,.014);
  box(deck,m.white,0,0,-.053,.66,.44,.1,.031);
  box(deck,m.gold,0,0,0,.615,.396,.014,.01);
  box(deck,m.black,0,0,.009,.602,.38,.012);
  for(let i=-2;i<=2;i++){
    box(deck,m.glass,i*.109,.089,.018,.094,.123,.008);
    for(let j=0;j<5;j++)box(deck,m.cool,i*.109-.034+.017*j,.08,.023,.006,.08*(.57+.4*Math.sin(i+j)),.002);
  }
  for(const s of [-1,1]){
    const button=group(deck,.14*s,-.09,.025);
    hoop(button,m.cool,0,0,0,.058,.0025);
    hoop(button,m.trim,0,0,0,.046,.005);
    box(button,m.warm,0,0,0,.034,.006,.004);
    box(button,m.warm,0,0,0,.006,.034,.004);
  }
  return deck;
}

function consent(screen){
  const display=canvas(1200,720,()=>{});
  const c=display.image.getContext('2d');
  const panel=plane(screen,new T.MeshBasicMaterial({map:display}),0,0,.001,.296,.178);
  let last=-1;
  return t=>{
    const scan=ease(t,86.48,87.32),frame=Math.round(scan*45);
    if(frame===last)return;
    last=frame;
    const done=frame===45,ink=done?'#6fffd0':'#ffc880';
    c.fillStyle='#061a20';c.fillRect(0,0,1200,720);
    c.fillStyle='#fff2d7';c.font='600 66px Helvetica';c.fillText('RELEASE OF LIABILITY',62,107);
    c.fillStyle='#2b5055';c.fillRect(65,151,1070,4);
    c.font='34px monospace';c.fillStyle='#94c7cf';c.fillText('L. VALE   /   VIP  003',555,243);
    c.fillText('BIOMETRIC CONSENT',555,312);
    c.strokeStyle=ink;c.lineWidth=6;c.beginPath();c.arc(302,427,205,0,tau);c.stroke();
    c.save();c.translate(302,410);c.scale(.85,1);
    c.lineWidth=7;c.lineCap='round';
    for(let i=0;i<11;i++){
      const r=16+i*13;
      c.beginPath();c.moveTo(-r-24,77-i*2);
      c.bezierCurveTo(-r,66,-r,0,-r,-10);c.arc(0,-10,r,PI,2*PI);
      c.bezierCurveTo(r,25,r-16,62,r-53,108-i*2);c.stroke();
    }
    c.restore();
    c.fillStyle=ink;c.font='bold 57px Helvetica';
    c.fillText(done?'✓  SIGNED':scan?'SCANNING':'TOUCH TO SIGN',550,461);
    c.fillStyle='#193d43';c.fillRect(550,530,540,13);c.fillStyle=ink;c.fillRect(550,530,540*scan,13);
    if(scan&&!done){c.fillStyle='#87fffd';c.fillRect(89,235+380*scan,425,10);}
    panel.material.map.needsUpdate=true;
  };
}

export function laboratory(parent,m,sky,forest,delivery){
  const bay=group(parent),desk=group(bay,0,0,1.91);
  const horizon=skyline(bay,sky,2.36,-8.2,16,false);
  horizon.position.x=-2.15;
  const eruption=halo(bay,2.62,3.47,-8.01,1.95,0xff5512);
  const vista=plane(bay,new T.MeshBasicMaterial({map:forest}),0,2.5,-8.12,15,8.45);
  const tracks=group(bay,0,1.43,-6.6);
  for(let i=0;i<3;i++){
    const print=group(tracks,(i-1)*.85,(i%2)*.35,0);
    print.rotation.z=(1-i)*.22;
    for(let j=-1;j<2;j++){
      const toe=group(print);toe.rotation.z=-j*.62;
      oval(toe,m.warm,0,.172,0,.046,.151,.016);
    }
    oval(print,m.warm,0,0,0,.128,.094,.019);
  }
  const gate=group(bay,0,1.45,-2.58);
  const amber=glow(0xffb561,5);
  for(const sign of [-1,1]){
    const x=sign*5;
    box(bay,m.glass,x,2,0,.16,6,18);
    for(let i=-7;i<9;i++){
      box(bay,m.gold,x*.97,2,i,.14,5.5,.13);
      box(bay,i%3?m.trim:m.warm,x*.955,2,i,.041,5.5,.038);
    }
    box(bay,m.warm,x*.64,4.18,0,.042,.022,16);
    box(bay,m.warm,x*.87,.15,0,.14,.17,14);
    for(const z of [-4,-1.2]){
      monitor(bay,m,sign*(z===-4?3.4:1.63),1.42,z,sign===1);
      box(bay,m.white,sign*3.88,.48,z,.98,.93,1.87,.064);
      for(let j=0;j<4;j++)box(bay,m.gold,sign*3.88,.22+.2*j,z+.946,.66,.027,.04);
    }
  }
  for(let i=-6;i<7;i++)box(bay,m.trim,i*1.14,2,-8,.033,6,.082);
  for(const side of [-1,1]){
    const cart=group(bay,side*1.23,0,-.77);
    box(cart,m.white,0,.68,0,.46,.156,.36,.035);
    rod(cart,m.silver,0,.91,0,.017,1.56);
    for(let i=0;i<4;i++){
      const offset=.073*i-.119;
      rod(cart,m.glass,offset,.85,.08,.027,.204);
      rod(cart,m.gold,offset,.961,.08,.027,.018);
      line(cart,i===1?m.gold:m.silver,.0045,[offset,.96,.08],[offset,1.37,-.04],[offset+.02,1.61,0],[.28*side,1.27,.25],[.04,.4,.26]);
    }
    box(cart,m.silver,0,1.69,0,.37,.038,.061);
    box(cart,m.white,0,.089,0,.39,.061,.31,.026);
  }
  box(bay,m.stone,0,4.35,-1,11,.15,15);
  for(const r of [2.94,3.08,3.72])hoop(bay,m.warm,0,4.17,-2.8,r,.021).rotation.x=PI/2;
  // Concentric baked enamel, copper winding, inspection ports and lights.
  for(let j=0;j<6;j++){
    const z=-j*.58;
    hoop(gate,m.white,0,0,z,1.183,.347);
    hoop(gate,m.gold,0,0,z+.265,1.104,.123);
    hoop(gate,m.trim,0,0,z+.256,.954,.064);
    hoop(gate,amber,0,0,z+.31,.963,.02);
    hoop(gate,m.silver,0,0,z+.31,1.345,.033);
  }
  for(let i=0;i<48;i++){
    const port=group(gate);port.rotation.z=i*tau/48;
    box(port,i%6?m.trim:m.warm,0,1.14,.392,.04,.104,.013,.006);
    if(i%3===0)box(port,m.cool,0,1.256,.365,.08,.016,.012);
  }
  box(bay,m.white,0,.48,-1.84,.94,.96,3.21,.12);
  const trolley=group(bay);
  box(trolley,m.silver,0,.882,-.85,.92,.18,3.56,.075);
  box(trolley,m.white,0,.994,-.85,.851,.125,3.56,.059);
  for(const s of [-1,1]){
    box(trolley,amber,.456*s,.886,-.85,.013,.021,3.37);
    line(trolley,m.gold,.02,[s*.43,.92,.32],[s*.43,1.126,.16],[s*.43,1.126,-.64],[s*.43,.91,-.86]);
  }
  const portal=group(gate,0,0,-.42);
  const throat=mesh(portal,new T.CircleGeometry(.9,80),new T.MeshBasicMaterial({map:forest}));
  const flecks=[];
  for(let i=0;i<69;i++){
    const g=group(portal);
    oval(g,i%3===0?m.warm:i%2?m.gold:finish(0x719730),0,0,0,.009,.006,.031);
    flecks.push(g);
  }
  // Thin nested caustics travel out of the bore as the machine releases.
  const pulses=Array.from({length:5},()=>{
    const edge=glow(0xffdc8f,2.6);edge.transparent=true;edge.depthWrite=false;
    return hoop(portal,edge,0,0,0,.88,.004);
  });
  const sun=halo(portal,.4,.38,.43,2.65,0xffd575);
  const radiance=new T.PointLight(0xffad47,0,4);
  portal.add(radiance);radiance.position.set(.3,.45,1.23);
  const cot=group(trolley);
  box(cot,m.white,0,1.122,.68,.59,.154,.44,.075);
  const sheet=new T.PlaneGeometry(.99,1.92,52,72), pos=sheet.attributes.position;
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),z=pos.getY(i);
    const fold=.012*Math.sin(62*x+9*z)+.008*Math.cos(z*41-24*x);
    const h=.195*Math.cos(x*3.7)+.018*Math.cos((z-.88)*3)+fold-.16*Math.pow(Math.abs(x)*2,5);
    pos.setXYZ(i,x,h,-z);
  }
  sheet.computeVertexNormals();
  const weave=canvas(512,512,c=>{
    c.fillStyle='#fffcf6';c.fillRect(0,0,512,512);c.fillStyle='#96816118';
    for(let i=0;i<512;i+=3){c.fillRect(i,0,1,512);c.fillRect(0,i,512,1);}
  });
  const linen=finish(0xe4dfd2);
  linen.map=weave;linen.bumpMap=weave;linen.bumpScale=.0007;
  const shadowStrength={value:0};
  linen.onBeforeCompile=shader=>{
    shader.uniforms.fern=shadowStrength;
    shader.fragmentShader='uniform float fern;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 leaf=vMapUv*vec2(1.,1.9);
      float shade=0.;
      for(int i=0;i<4;i++){
        float a=float(i)*.54+.17;
        vec2 q=mat2(cos(a),sin(a),-sin(a),cos(a))*(leaf-vec2(.1*float(i),fern*.81-.3));
        float spine=abs(q.x-.42);
        float shaft=1.-smoothstep(.004,.011,spine);
        float blade=abs(fract(14.*(q.y-.55*spine))-.5);
        shade=max(shade,max(shaft,(1.-smoothstep(.15,.26,blade))*(1.-smoothstep(.11,.19,spine))));
      }
      diffuseColor.rgb*=1.-.46*shade*fern;
    `);
  };
  const blanket=mesh(cot, sheet,linen,0,1.172,-.56);
  blanket.material.side=T.DoubleSide;
  const socket=group(trolley,.39,1.105,.74);
  box(socket,m.black,.025,-.033,0,.19,.22,.19,.042);
  for(const [x,r] of [[.118,.076],[.14,.058],[.149,.036]])rod(socket,x===.14?m.gold:m.rubber,x,0,0,r,.018).rotation.z=PI/2;
  const deck=diagnostics(bay,m,-1.09,-.05,-1.11);
  const stations=[diagnostics(bay,m,-1.89,-2.55,-1.25),diagnostics(bay,m,1.89,-2.11,1.25)];
  const plug=group(socket,.31,0,0);
  const led=glow(0xff8120,2);
  hoop(socket,led,.131,0,0,.066,.003).rotation.y=PI/2;
  for(const z of [-.021,.021])rod(socket,m.black,.159,0,z,.009,.004).rotation.z=PI/2;
  for(const [x,r,w,mat] of [[.009,.043,.019,m.red],[.026,.049,.014,m.gold],[.043,.043,.022,m.red],
      [.087,.031,.068,m.red],[.126,.034,.009,m.trim],[.14,.024,.02,m.rubber]]){
    rod(plug,mat,x,0,0,r,w).rotation.z=PI/2;
  }
  for(let i=0;i<18;i++){
    const tab=group(plug);tab.rotation.x=tau*i/18;
    box(tab,m.red,.039,.044,0,.02,.005,.005);
  }
  for(const z of [-.021,.021])rod(plug,m.gold,-.023,0,z,.007,.047).rotation.z=PI/2;
  line(plug,m.rubber,.014,[.144,0,0],[.25,-.05,0],[.3,-.62,-.12],[.1,-.87,-.8]);
  // The admission counter, valuables tray and waiver.
  box(desk,m.trim,0,.51,.17,2.45,.96,.64,.025);
  box(desk,m.silver,0,1.018,.15,2.55,.062,.76,.03);
  box(desk,m.gold,0,.96,.525,2.53,.015,.012);
  box(desk,m.gold,-.39,1.066,.065,.387,.03,.238,.014);
  box(desk,m.rubber,-.39,1.081,.065,.367,.012,.218,.006);
  const timepiece=watch(desk,m);
  const waiver=group(desk,.41,1.072,.06);
  box(waiver,m.gold,0,0,0,.314,.028,.201,.012);
  box(waiver,m.black,0,.015,0,.305,.01,.195);
  const screen=group(waiver,0,.021,0);screen.rotation.x=-PI/2;
  const updateScreen=consent(screen);
  const sensor=group(screen,-.073,-.017,.002);
  const fabric=finish(0x43562b);
  const briefs=group(desk,0,1.09,.055);
  for(const s of [-1,1]){
    const leg=rod(briefs,fabric,.065*s,0,.021,.078,.114,.067);leg.rotation.x=PI/2;leg.scale.z=.31;
    oval(briefs,fabric,.052*s,0,-.026,.111,.027,.082);
  }
  oval(briefs,fabric,0,0,.012,.065,.024,.043);
  box(briefs,finish(0x314322),0,.004,-.089,.288,.047,.039,.018);
  const caseRig=group(desk,-.28,1.099,.085);
  box(caseRig,m.black,0,0,0,1.112,.11,.287,.027);
  for(const x of [-.37,.37])box(caseRig,m.gold,x,0,.144,.063,.084,.009,.004);
  const lid=group(caseRig,0,.06,.141);
  box(lid,m.rubber,0,.043,-.14,1.11,.086,.28,.013);
  box(caseRig,finish(0x89532b),-.3,.066,0,.43,.039,.097,.02);
  rod(caseRig,m.silver,.16,.076,0,.018,.46).rotation.z=PI/2;
  const clock=group(desk,0,1.42,.055);
  box(clock,m.black,0,0,0,.86,.24,.016,.008);
  sign(clock,'ARRIVE     RECALL     ASH FRONT',0,.05,.011,.78,.076,'#8ed8d8',66);
  sign(clock,'09:00    12:00    12:09',0,-.034,.014,.806,.113);
  const photo=plane(desk,new T.MeshBasicMaterial({map:delivery}),0,1.42,.09,.748,.42);
  const armrest=group(bay);
  const mat=finish(0x121922);
  box(armrest,mat,-.56,.75,1.33,.44,.13,.46,.058);
  rod(armrest,m.silver,-.56,.37,1.33,.068,.74);
  return {trolley,plug,deck,stations,gate,desk,sensor,briefs,timepiece,waiver,update(t){
    bay.visible=t>=28;
    if(!bay.visible)return;
    desk.visible=t>=34.5&&t<94;
    armrest.visible=t<93;
    deck.parent.visible=t<94;
    plug.visible=t>=98.3;
    updateScreen(t);
    caseRig.visible=t>=52.8&&t<58.9;lid.rotation.x=1.4*(1-ease(t,53.24,54.28));
    clock.visible=t>=65.75&&t<69.6;
    photo.visible=t>=58.9&&t<61.8;
    const lift=ease(t,88.2,90.3);
    briefs.position.set(.195+.31*lift,1.089+.24*lift,.196-.42*lift);
    briefs.rotation.x=lift*1.31;
    briefs.scale.z=1+.4*lift;briefs.visible=t<92;
    timepiece.visible=t>=64.7;
    timepiece.position.set(-.41,1.126+.097*(1-ease(t,78.59,78.89)),.038);
    waiver.position.x=.41-.29*ease(t,81,82.17)-.27*ease(t,84,85.6);

    vista.visible=t<45.3;
    eruption.visible=t>=45.3&&t<51;
    eruption.material.opacity=.26+.21*Math.sin(17*t);
    tracks.visible=t>=35&&t<41;
    tracks.children.forEach((g,i)=>g.scale.setScalar(.01+ease(t,35+i*.84,35.65+i*.84)));
    horizon.material.color.setScalar(1+.48*windowed(t,45.3,45.9,46,47.1));
    trolley.position.z=-.94*ease(t,95,100);
    cot.visible=t>=93;
    blanket.scale.y=.26+.74*windowed(t,93.4,95,108.4,109.7);
    blanket.position.y=1.08+.057*windowed(t,93.4,95,108.4,109.7);
    const lock=ease(t,101.57,102.04);
    plug.position.x=.311-.15*lock;
    plug.rotation.x=-.42+.42*ease(t,102.02,102.33);
    led.color.setRGB(3-2.9*lock,.39+3*lock,.03+2*lock);
    shadowStrength.value=ease(t,102.7,107.52);
    portal.visible=t>=102;
    if(portal.visible){
      const k=ease(t,102,105);throat.scale.setScalar(.001+k);
      sun.material.opacity=k*(.7+.26*Math.sin(t*7));
      radiance.intensity=5*k;amber.color.setRGB(4+6*k,2+4*k,.65+k);
      pulses.forEach((hoop,i)=>{
        const phase=((t-102)*.53+i/5)%1;
        hoop.position.z=3.4*phase;
        hoop.material.opacity=.43*Math.sin(PI*phase);
        hoop.scale.setScalar(.76+.31*phase);
      });
      flecks.forEach((g,i)=>{
        const a=i*2.4+t*.62,r=.17+.61*Math.abs(Math.sin(i*22));
        const z=((t-102)*(.8+(i%7)*.11)+i)%4;
        g.position.set(r*Math.cos(a),r*Math.sin(a)+.12*z,z);
        g.rotation.set(t+i,i+t*2,a);
      });
    }else amber.color.setRGB(4,2,.65);
  }};
}
