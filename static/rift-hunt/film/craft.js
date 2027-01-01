import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';

export const PI=Math.PI, tau=2*PI, V=(...xyz)=>new T.Vector3(...xyz);
export const ease=(t,a,b)=>T.MathUtils.smoothstep(t,a,b);
export const windowed=(t,a,b,c,d)=>ease(t,a,b)*(1-ease(t,c,d));
export const finish=(color,metalness=0,roughness=.51)=>new T.MeshStandardMaterial({color,metalness,roughness});
export const glow=(color,power=1)=>new T.MeshBasicMaterial({color:new T.Color(color).multiplyScalar(power)});
export function add(parent,item,x=0,y=0,z=0) {
  item.position.set(x,y,z);parent.add(item);return item;
}
export const group=(parent,...xyz)=>add(parent,new T.Group(),...xyz);
export function mesh(p,g,m,...xyz){
  const o=new T.Mesh(g,m);
  o.castShadow=o.receiveShadow=!!m.isMeshStandardMaterial;
  return add(p,o,...xyz);
}
export const box=(p,m,x,y,z,w,h,d,r=0)=>mesh(p,r?new RoundedBoxGeometry(w,h,d,2,r):new T.BoxGeometry(w,h,d),m,x,y,z);
export function oval(p,m,x,y,z,w,h,d){
  const obj=mesh(p,new T.SphereGeometry(1,32,20),m,x,y,z);
  obj.scale.set(w,h,d);return obj;
}
export const rod=(p,m,x,y,z,r,h,r2=r)=>mesh(p,new T.CylinderGeometry(r,r2,h,40),m,x,y,z);
export const hoop=(p,m,x,y,z,r,t)=>mesh(p,new T.TorusGeometry(r,t,12,88),m,x,y,z);
export function line(p,m,r,...pts){
  return mesh(p,new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(pt=>V(...pt))),24,r,8,false),m);
}
export function plane(p,m,x,y,z,w,h){
  return mesh(p,new T.PlaneGeometry(w,h),m,x,y,z);
}
export function canvas(w,h,paint){
  const sheet=document.createElement('canvas');sheet.width=w;sheet.height=h;
  paint(sheet.getContext('2d'),w,h);
  const map=new T.CanvasTexture(sheet);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;return map;
}
export function sign(p,text,x,y,z,w,h,ink='#ffe5b4',size=95){
  const map=canvas(1536,176,(c,width,height)=>{
    c.fillStyle=ink;c.font='500 '+size+'px Helvetica';c.letterSpacing='13px';
    c.textAlign='center';c.textBaseline='middle';c.shadowColor=ink;c.shadowBlur=14;
    c.fillText(text,width/2,height/2,width*.95);
  });
  return plane(p,new T.MeshBasicMaterial({map,transparent:true,color:new T.Color(2.1,1.9,1.55)}),x,y,z,w,h);
}
export function palette(){
  return {gold:finish(0xd29958,.8,.22),trim:finish(0x745035,.75,.36),
    black:finish(0x101921,.49,.29),stone:finish(0x514741,.2),white:finish(0xf1eee5,.21,.27),
    silver:finish(0xa8b5bb,.83,.23),warm:glow(0xffb659,4),cool:glow(0xbbefff,3),
    glass:finish(0x355566,.78,.13),rubber:finish(0x171a1c),red:finish(0x9b2712,.35,.29)};
}
export function halo(p,x,y,z,size,color){
  const map=canvas(128,128,c=>{
    const gradient=c.createRadialGradient(64,64,1,64,64,64);
    gradient.addColorStop(0,'#fff');gradient.addColorStop(.21,'#ffffff47');gradient.addColorStop(1,'#ffffff00');
    c.fillStyle=gradient;c.fillRect(0,0,128,128);
  });
  const s=add(p,new T.Sprite(new T.SpriteMaterial({map,color,blending:T.AdditiveBlending,depthWrite:false})),x,y,z);
  s.scale.setScalar(size);return s;
}

// A glazed cabin with a sliding door, separate rotor hubs and open passenger step.
export function jet(p,m){
  const root=group(p,-2.49,0,-.63), body=finish(0x141b22,.64,.19);
  cabin(root,body,m);
  for(const s of [-1,1]){
    line(root,m.silver,.055,[s*1.09,.13,-2],[s*1.09,.11,1.75],[s*1.09,.19,2.06],[s*1.09,.36,2.25]);
    for(const z of [-1.1,1.1])line(root,m.black,.063,[s*.58,.82,z],[s*.89,.49,z],[s*1.09,.14,z]);
    box(root,m.black,s*.99,1.34,.08,.32,1.65,1.4,.13);
    box(root,m.rubber,s*1.15,1.35,.08,.038,1.46,1.25,.016);
    box(root,m.trim,s*1.19,.85,.08,.26,.41,1.04,.09);
    box(root,m.silver,s*1.28,.48,.02,.36,.069,1.47,.028);
  }
  const door=group(root,1.2,1.42,.05);
  box(door,body,0,0,0,.12,1.59,1.37,.056);
  box(door,m.glass,.062,.25,0,.05,.87,1.16,.02);
  box(door,m.silver,.111,-.32,.38,.05,.05,.26,.02);
  rod(root,body,0,1.68,-4,.46,5,.16).rotation.x=PI/2;
  box(root,body,0,2.06,-6.23,.14,1.45,.53,.06).rotation.x=-.36;
  rod(root,m.silver,0,2.73,-.25,.11,.62);
  const blades=group(root,0,3,-.25);
  rod(blades,m.black,0,0,0,.29,.22);
  for(let i=0;i<4;i++){
    const arm=group(blades);arm.rotation.y=i*PI/2;
    box(arm,body,2.88,0,0,5.75,.033,.225);
    box(arm,m.gold,5.6,.001,0,.12,.036,.23);
  }
  const lamp=halo(root,.47,.92,2.56,1.08,0xffcf93);
  return t=>{
    const landing=1-ease(t,-.38,2.91);
    root.position.y=landing*2.43+.042*windowed(t,2.79,2.98,3,3.39);
    root.position.z=-.63-landing*3;
    root.rotation.z=.035*landing*Math.sin(t*4);
    door.position.z=.08-1.51*ease(t,3.09,4.37);
    lamp.material.opacity=1-.68*ease(t,2,3.9);
    blades.rotation.y=t*23;
  };
}

// Loft height, half-beam and canopy rake together. The sills, window seals
// and lamps all sample the same surface as the fuselage.
function cabin(root,body,m){
  const sections=[
    [-2.75,.18,1.42,1.92],[-2.32,.56,.99,2.13],[-1.72,.91,.63,2.32],
    [-.9,1.09,.46,2.39],[.28,1.12,.43,2.4],[.84,1.1,.45,2.35],
    [1.36,1.04,.49,2.21],[1.83,.92,.55,1.97],[2.21,.73,.65,1.62],
    [2.46,.46,.78,1.31],[2.56,.25,.89,1.15],[2.592,.001,1.01,1.012]
  ];
  const side=new T.CatmullRomCurve3(sections.map(([z,w,b])=>V(z,w,b)));
  const top=new T.CatmullRomCurve3(sections.map(([z,,,h])=>V(z,0,h)));
  function point(u,a,s,offset=0){
    const {x:z,y:w,z:b}=side.getPoint(u/11),h=top.getPoint(u/11).z;
    const shape=x=>Math.sign(x)*Math.pow(Math.abs(x),.81);
    return [s*(w+offset)*shape(Math.cos(a)),(b+h)/2+((h-b)/2+offset)*shape(Math.sin(a)),z+offset*.5];
  }
  const canopy=finish(0x163342,.48,.18);
  // Sky reflected high on smoked glass, dark at the lower edge.
  canopy.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float horizon=dot(inverseTransformDirection(reflect(-normalize(vViewPosition),normalize(vNormal)),viewMatrix),vec3(0.,1.,0.));
      diffuseColor.rgb+=vec3(.034,.065,.107)*smoothstep(-.4,.25,horizon);
    `);
  };
  for(const s of [-1,1]){
    const sill=u=>-.24+.45*ease(u,5.6,9.6);
    const upper=u=>.84+.73*ease(u,5.35,7.14);
    const sweep=a=>5.03+.58*a;
    function panel(mat,nu,nv,sample){
      const pts=[],idx=[];
      for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){
        pts.push(...sample(i/nu,j/nv));
        if(i===nu||j===nv)continue;
        const a=j*(nu+1)+i,b=a+nu+1;
        if(s>0)idx.push(a,b,a+1,a+1,b,b+1);
        else idx.push(a,a+1,b,b,a+1,b+1);
      }
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(pts,3));
      geo.setIndex(idx);geo.computeVertexNormals();mesh(root,geo,mat);
    }
    panel(body,88,48,(u,v)=>point(11*u,(v-.5)*PI,s));
    const pane=(i,j)=>{
      const u=T.MathUtils.lerp(sweep(j),9.17+.48*j,i);
      return point(u,T.MathUtils.lerp(sill(u),upper(u),j),s,.014);
    };
    panel(canopy,42,24,pane);
    const trim=(material,r,f)=>line(root,material,r,...Array.from({length:21},(_,i)=>f(i/20)));
    trim(body,.027,j=>pane(0,j));
    trim(body,.025,i=>pane(i,0));
    trim(body,.022,j=>pane(1,j));
    trim(body,.029,j=>pane(.39-.086*j,j));
    trim(body,.023,i=>pane(i,1));
    trim(m.gold,.012,i=>point(1.78+7.58*i,-.42+.22*i,s,.016));
    trim(m.trim,.009,i=>point(1.78+7.58*i,-.49+.21*i,s,.012));
    const light=group(root,...point(9,-.49,s,.014));
    light.rotation.y=s*.5;
    oval(light,m.rubber,0,0,0,.142,.074,.052);
    oval(light,m.warm,0,0,.036,.092,.037,.025);
    for(let i=0;i<7;i++)box(root,m.rubber,s*.755,2.1,-1.54+.1*i,.08,.28,.046,.01).rotation.x=-.34;
  }
  oval(root,body,0,2.22,-.75,.78,.4,1.5);
  oval(root,m.black,0,.58,1.98,.21,.112,.23);
}
