import {dermis} from './microstructure.js';
// A Rift Hunt attachment for the Character Creator tyrannosaurus. The sculpt
// uses bind-pose coordinates, +Z toward the snout, relative to the jaw hinge.
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const V=(...values)=>new T.Vector3(...values);
const tau=2*Math.PI;
const smooth=T.MathUtils.smoothstep;

function scales(map,wounds,mark) {
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.48});
  mat.userData.bruise=new T.Vector4(30,30,30,0);
  mat.onBeforeCompile=shader=>{
    shader.uniforms.bruise={value:mat.userData.bruise};
    shader.uniforms.mark={value:mark};
    shader.uniforms.wounds={value:wounds};
    shader.uniforms.hideMap={value:map};
    shader.vertexShader='uniform vec4 bruise; varying vec3 hidePos,hideNormal;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nhidePos=position;hideNormal=normal; transformed-=normal*bruise.w*(1.-smoothstep(.025,.32,distance(position,bruise.xyz)));');
    // Project onto the unposed mesh so the scales follow the skin through
    // every clip, including the seam where the jaw meets the throat.
    shader.fragmentShader='uniform float mark;uniform vec3 wounds[10];uniform sampler2D hideMap;varying vec3 hidePos,hideNormal;\n'+
      shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        vec3 w=pow(abs(normalize(hideNormal)),vec3(4.));
        w/=max(dot(w,vec3(1.)),.001);
        vec3 p=hidePos*1.21;
        vec3 tex=texture2D(hideMap,p.zy).rgb*w.x+texture2D(hideMap,p.xz).rgb*w.y+
          texture2D(hideMap,p.xy).rgb*w.z;
        float relief=dot(tex,vec3(.48,.42,.1));
        vec3 mottled=mix(vec3(relief),tex,.46);
        float fleck=texture2D(hideMap,hidePos.zy*.31).r;
        float phase=hidePos.z*11.8+sin(hidePos.y*7.+hidePos.z)*1.38+fleck*3.1+relief;
        phase+=sin(hidePos.z*4.3+hidePos.y*2.3)*.94;
        phase+=sin(hidePos.z*19.+hidePos.y*9.6)*.43;
        float stripe=smoothstep(-.36,.86,sin(phase))*smoothstep(1.31,2.14,hidePos.y)
          *(1.-smoothstep(1.91,2.53,hidePos.z));
        float back=smoothstep(1.5,2.43,hidePos.y+fleck*.21);
        vec3 pigment=mix(vec3(1.03,1.,.85),vec3(.52,.68,.54),back);
        pigment=mix(pigment,vec3(.125,.143,.12),stripe);
        // The younger hunter has a mossy dorsal stripe. The old bull has
        // faded banding, while the charger has rust-red shoulders.
        if(mark==1.)pigment*=mix(vec3(.94,1.,.93),vec3(.36,.68,.49),back);
        if(mark==2.)pigment=mix(pigment,vec3(1.38,1.44,1.35),.53);
        if(mark==3.)pigment*=mix(vec3(1.),vec3(1.77,.65,.38),smoothstep(1.19,2.,hidePos.y));
        pigment*=.72+fleck*1.14;
        // Sepia eye mask and ochre nasal/cranial ridges.
        vec3 q=hidePos-vec3(0.,2.207,2.20);
        float face=smoothstep(-.24,.06,q.z);
        float brow=smoothstep(.3,.45,q.y+fleck*.093);
        pigment=mix(pigment,vec3(1.55,.78,.43),brow*face*.67);
        float mask=1.-smoothstep(.035,.135,abs(q.y-.279+.084*sin(5.*q.z-.94)));
        pigment*=1.-.69*face*mask*(1.-smoothstep(.29,.64,q.z));
        // Healed cuts stay in bind space as the head turns. One fine
        // slash, a fan of old claw scores, or a split over the right brow.
        if(q.z>-.4&&((mark!=3.&&q.x<-.07)||mark==2.||mark==3.&&q.x>.03)){
          float gash=q.z+.48*q.y+.017*sin(q.y*23.)+.018*relief;
          float edge=min(abs(gash-.533),abs(gash-.594)*1.6);
          if(mark==1.)edge=abs(gash-.72);
          if(mark==2.){
            float cut=gash+.36*q.y-.24*sign(q.x);
            edge=min(abs(cut-.24),min(abs(cut-.36),abs(cut-.47)))*.59;
          }
          if(mark==3.)edge=min(abs(gash-.39),abs(q.z-.31*q.y-.15)*1.6)*.51;
          float scar=(1.-smoothstep(.008,.018,edge))*smoothstep(.01,.105,q.y);
          pigment=mix(pigment,vec3(2.93,1.24,.76),scar);
          pigment*=1.-.76*(1.-smoothstep(.001,.005,edge))*scar;
        }
        // Darken folds around the jaw hinge and undersides of the toes.
        float joint=(1.-smoothstep(.015,.154,abs(q.y+.08))) * face;
        pigment*=1.-.49*joint;
        pigment*=.52+.48*smoothstep(.02,.19,hidePos.y);
        diffuseColor.rgb*=mottled*pigment*1.93;
        float blood=0.;
        for(int i=0;i<10;i++){
          vec3 scar=hidePos-wounds[i];
          float cut=length(scar*vec3(1.,.81,1.));
          float trail=length(vec3(scar.x+.011*sin(scar.y*53.),(scar.y+.077)*.16,scar.z));
          float radius=.087+.073*fleck+.061*(relief-.5);
          blood=max(blood,1.-smoothstep(.55*radius,radius,min(cut,trail*3.7)));
        }
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.29,.004,.002)*(.51+relief),blood*.91);
      `).replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
        vec3 u=cross(dy,normal),v=cross(normal,dx);
        float det=dot(dx,u);
        vec3 grad=dFdx(relief)*u+dFdy(relief)*v;
        normal=normalize(normal-clamp(grad*.005*sign(det)/max(abs(det),1e-8),vec3(-.5),vec3(.5)));
      `);
    dermis(shader,'hidePos','hideNormal',1.63);
  };
  return mat;
}

// Longitudinal sections [z, half width, lower edge, upper edge]. Rounded
// rectangular sections give the snout a broad bridge and a flat palate.
function loft(sections,lower=false) {
  const rings=sections.length*6,sides=64,points=[],indices=[];
  const profile=new T.CatmullRomCurve3(sections.map(([,r,b,t])=>V(r,b,t)),false,'catmullrom');
  const axis=new T.CatmullRomCurve3(sections.map(([z])=>V(0,0,z)),false,'catmullrom');
  const rounded=x=>Math.sign(x)*Math.abs(x)**.77;
  for(let j=0;j<=rings;j++){
    const z=axis.getPoint(j/rings).z;
    const {x:r,y:b,z:t}=profile.getPoint(j/rings);
    for(let i=0;i<sides;i++){
      const a=tau*i/sides,c=rounded(Math.cos(a)),s=rounded(Math.sin(a));
      let x=r*c,y=b+(t-b)*(.5+.5*s);
      if(!lower) {
        const lump=(cz,cy,w,h)=>Math.exp(-(((z-cz)/w)**2+((y-cy)/h)**2));
        const orbit=lump(.17,.28,.126,.093);
        const brow=lump(.135,.371-.23*(z-.14),.171,.06);
        const cheek=lump(.021,.117,.185,.087);
        const nose=lump(.77,.139,.061,.031);
        const temple=lump(-.068,.252,.105,.132);
        x*=1-.185*orbit+.26*brow+.124*cheek-.092*temple-.10*nose;
        y+=.042*brow+.029*lump(.017,.393,.158,.09);
        y+=.052*Math.exp(-(((z-.23)/.32)**2+((Math.abs(x)-.205)/.086)**2))*Math.max(0,s);
        // Overhang the upper teeth with a continuous irregular lip.
        const rim=smooth(z,.087,.25)*(1-smooth(z,.806,.89))*smooth(-s,.25,.89);
        x*=1+.19*rim;
        x*=1-.12*smooth(z,.26,.58)*smooth(y,.035,.24);
        // Irregular supraorbital bosses grow out of the brow instead of
        // being separate beads. A pair of ridges traces the nasal bones.
        const knob=.5+.5*Math.cos(121*z+18*y);
        x*=1+.072*knob*brow;
        // Raised scutes and shallow creases above the jaw flexure.
        const scute=Math.sin(92*z+5*x)*Math.cos(64*y+4*z);
        x+=Math.sign(x)*.011*scute*(brow+cheek);
        y+=.01*scute*(brow+cheek);
        x*=1+.027*Math.sin(82*y+31*z)*lump(-.103,.08,.196,.246);
        y+=.012*knob*brow+.012*smooth(s,.2,.8)*Math.sin(43*x+5*z)*smooth(z,.22,.46);
        y+=.037*smooth(z,.49,.79)*smooth(-s,.06,.89);
        y-=rim*(.047+.008*Math.sin(31*z)+.005*Math.sin(145*z));
      } else {
        const rim=smooth(z,.09,.24)*(1-smooth(z,.784,.84))*smooth(s,.19,.92);
        y-=.029*smooth(s,.54,1.)*smooth(z,.19,.52);
        x*=1+.26*rim;
        y+=.018*rim;
      }
      const wrinkle=Math.sin(55*z+16*y)*Math.cos(x*54+y*34)*.004;
      points.push(x+wrinkle*c,y+wrinkle*s,z);
      if(j){
        const k=j*sides+i,l=j*sides+(i+1)%sides;
        indices.push(k-sides,l-sides,k,l-sides,l,k);
      }
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.setIndex(indices);
  g.computeVertexNormals();return g;
}

const skull=[
  [-.54,.001,.12,.122],[-.39,.229,-.057,.326],[-.24,.303,-.141,.391],
  [-.088,.339,-.121,.451],[.025,.348,-.092,.465],[.132,.334,-.041,.443],
  [.242,.286,.012,.402],[.353,.256,-.002,.348],[.485,.233,-.025,.307],
  [.633,.221,-.041,.284],[.755,.199,-.04,.27],[.834,.147,-.048,.226],
  [.879,.076,-.009,.178],[.892,.001,.094,.098]
];
const mandible=[
  [-.18,.001,-.114,-.11],[-.096,.21,-.22,-.016],[.056,.275,-.275,-.083],
  [.206,.249,-.244,-.083],[.398,.198,-.206,-.094],[.588,.171,-.237,-.131],
  [.717,.16,-.259,-.131],[.802,.111,-.207,-.099],[.833,.001,-.155,-.15]
];

// Enamel arcs back toward the throat. Broad roots, worn points and
// different lengths per socket break up the two rows in silhouette.
function tooth(x,y,z,length,r,down) {
  const g=new T.CylinderGeometry(.001,r,length,10,6);
  const p=g.attributes.position;
  for(let i=0;i<p.count;i++){
    const t=p.getY(i)/length+.5;
    p.setXYZ(i,x+p.getX(i)*(1+t*.61)-x*t*t*.085,
      y+(down?-1:1)*t*length,z+p.getZ(i)*(1+t*.72)-length*.22*t*t);
  }
  if(down) {
    // Invert winding after reflecting Y, retaining the backward curve.
    const index=g.index.array;
    for(let i=0;i<index.length;i+=3)[index[i],index[i+2]]=[index[i+2],index[i]];
  }
  g.computeVertexNormals();return g;
}

function tint(g,base,variation) {
  const p=g.attributes.position,c=new T.Color(),colors=[];
  for(let i=0;i<p.count;i++){
    c.setHex(base);
    variation?.(c,p.getX(i),p.getY(i),p.getZ(i));
    colors.push(c.r,c.g,c.b);
  }
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
}
function oval(x,y,z,w,h,d,angle=0,roll=0,detail=16){
  const g=new T.SphereGeometry(1,detail,Math.max(5,detail/2));
  return g.scale(w,h,d).rotateZ(roll).rotateY(angle).translate(x,y,z);
}
function cord(points,r) {
  return new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>V(...p))),16,r,7,false);
}

function sculpt(base,skin,rig) {
  const groups=new Map();
  const joint=name=>base.skeleton.bones.findIndex(b=>b.name.endsWith(name));
  const head=joint('Head'),jaw=joint('Jaw');
  if(head<0||jaw<0)throw Error("Tyrannosaurus requires Head and Jaw bones");
  const hinge=V().applyMatrix4(base.skeleton.boneInverses[jaw].clone().invert());
  const enamel=new T.MeshStandardMaterial({vertexColors:true,roughness:.28});
  const flesh=new T.MeshStandardMaterial({vertexColors:true,roughness:.32});
  flesh.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 tissue;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\ntissue=position;');
    shader.fragmentShader='varying vec3 tissue;\n'+shader.fragmentShader.replace(
      '#include <opaque_fragment>',`
        float fold=sin(140.*tissue.z+cos(tissue.x*19.)*4.)*.045;
        float depth=smoothstep(2.34,3.02,tissue.z);
        outgoingLight*=(.035+depth*.75)*(.91+fold);
        #include <opaque_fragment>`);
  };
  const eyes=new T.MeshStandardMaterial({vertexColors:true,roughness:.14});
  // Keep the pupil, corneal highlight and amber iris together as the
  // animal tracks movement. A blink draws the exposed disc under the lids.
  const gaze=rig.gaze=new T.Vector2();
  const iris=new T.MeshBasicMaterial({vertexColors:true});
  for(const mat of [eyes,iris]){
    mat.onBeforeCompile=shader=>{
      shader.uniforms.gaze={value:gaze};
      shader.vertexShader='uniform vec2 gaze;\n'+shader.vertexShader.replace(
        '#include <begin_vertex>',`
        #include <begin_vertex>
        if(position.z<2.64){
          transformed.x+=.009*gaze.x;
          transformed.z-=.006*sign(position.x)*gaze.x;
          transformed.y=mix(position.y,2.485,gaze.y);
          transformed.x*=1.-.059*gaze.y;
        }`);
    };
  }
  const saliva=new T.MeshStandardMaterial({roughness:.11,transparent:true,opacity:.53,
    vertexColors:true,depthWrite:false});
  rig.saliva=saliva;
  function add(mat,bone,g,color,paint) {
    tint(g,color,paint);
    const count=g.attributes.position.count;
    const indices=new Uint16Array(count*4),weights=new Float32Array(count*4);
    for(let i=0;i<count;i++){
      indices[i*4]=head;indices[i*4+1]=jaw;
      const lower=typeof bone==='function'?bone(i):Number(bone===jaw);
      weights[i*4]=1-lower;weights[i*4+1]=lower;
    }
    g.setAttribute('skinIndex',new T.Uint16BufferAttribute(indices,4));
    g.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
    g.translate(hinge.x,hinge.y,hinge.z);g.deleteAttribute('uv');
    if(!groups.has(mat))groups.set(mat,[]);
    groups.get(mat).push(g);
  }
  add(skin,head,loft(skull),0xd6c3a2,(c,x,y,z)=>{
    const orbit=Math.exp(-(((z-.162)/.175)**2+((y-.265)/.126)**2));
    c.multiplyScalar((1-.83*orbit)*(.56+.45*smooth(y,-.01,.066)));
    if(y>.3)c.lerp(new T.Color(0xb68665),.54*smooth(y,.3,.42));
  });
  add(skin,jaw,loft(mandible,true),0xe6d7bc,(c,x,y,z)=>{
    c.multiplyScalar(.56+.54*smooth(-y,.131,.26));
  });

  // A pleated cheek web blends between the two rigid bones.
  for(const side of [-1,1]){
    const web=new T.PlaneGeometry(1,1,12,8),p=web.attributes.position;
    const weights=[];
    for(let i=0;i<p.count;i++) {
      const u=p.getX(i)+.5,v=.5-p.getY(i);
      weights.push(v);
      p.setXYZ(i,side*(.222-.035*u+.006*Math.sin(26*u)),.057-.232*v,
        -.023+u*(.383-.104*Math.sin(v*Math.PI)));
    }
    web.computeVertexNormals();
    add(flesh,i=>weights[i],web,0x823b32);
  }
  flesh.side=T.DoubleSide;
  add(flesh,head,oval(0,-.056,.479,.18,.08,.322),0x682324);
  add(flesh,jaw,oval(0,-.132,.461,.16,.064,.329),0x81312a);
  add(flesh,jaw,oval(0,-.104,.423,.115,.047,.269),0x943c3c,
    (c,x,y,z)=>c.multiplyScalar((.4+.59*smooth(z,.15,.65))*(.68+.32*smooth(Math.abs(x),0,.022))));
  // Close the throat with a flexible back wall between palate and tongue.
  const throat=new T.PlaneGeometry(.434,.26,18,12),tp=throat.attributes.position;
  for(let i=0;i<tp.count;i++){
    tp.setZ(i,.118+2.6*tp.getX(i)**2+.012*Math.cos(56*tp.getX(i)));
    tp.setY(i,tp.getY(i)-.049);
  }
  throat.computeVertexNormals();
  add(flesh,i=>.5-(tp.getY(i)+.049)/.26,throat,0x210808);
  for(let i=0;i<8;i++){
    const z=.37+i*.045;
    add(flesh,head,cord([[-.15,-.061,z],[0,-.114,z-.038],[.15,-.061,z]],.013),0x822d2d);
  }

  for(const side of [-1,1]) {
    const x=side*.263, y=.278,z=.194, angle=side*.69;
    add(eyes,head,oval(x,y,z,.061,.044,.032,angle),0x140c06);
    function eyeLayer(mat,offset,width,height,color,shift=0) {
      add(mat,head,oval(x+Math.sin(angle)*offset,y+shift,z+Math.cos(angle)*offset,
        width,height,.008,angle),color);
    }
    eyeLayer(iris,.031,.034,.03,0x9f5211);
    eyeLayer(iris,.035,.027,.026,0xda8717);
    eyeLayer(eyes,.041,.012,.018,0x090602);
    eyeLayer(iris,.05,.005,.005,0xffefd5,.01);
    for(const top of [-1,1]) {
      const lip=[];
      for(let j=0;j<=8;j++){
        const u=j/4-1;
        lip.push([x+side*(.039*u+.022),y+top*(.01+.024*(1-u*u))+.03*u,z-.075*u+.022]);
      }
      add(skin,head,cord(lip,top>0 ? .019 : .013),0x9e845d);
    }
    // Thin mucous threads on the inside edge of each gum. Distribute
    // weights along the strand so each end follows a different jaw.
    for(let j=0;j<3;j++){
      const z=.38+j*.156+.042*side,x=side*(.149-j*.018);
      const strand=new T.CylinderGeometry(.003,.004,.1,5,12,true);
      const p=strand.attributes.position,weights=[];
      for(let i=0;i<p.count;i++){
        const u=.5-p.getY(i)*10;
        weights.push(u);
        const r=.44+4.8*(u-.5)**2;
        p.setXYZ(i,x+p.getX(i)*r+.008*Math.sin(u*Math.PI),-.046-u*.087,
          z+p.getZ(i)*r-.018*Math.sin(u*Math.PI));
      }
      strand.computeVertexNormals();
      add(saliva,i=>weights[i],strand,0xd8c59b);
    }
    // A row of irregular keratin plates over the cheek and the jawline.
    for(let i=0;i<13;i++){
      const u=i/12,w=.014+.009*Math.sin(i*7.1)**2;
      const z=.037+.66*u,y=.157-.082*u+.012*Math.sin(i*2.1);
      const cheek=.227+.151*Math.exp(-((u/.311)**2))-.031*u;
      add(skin,head,oval(side*cheek,y,z,w,w*.8,w*1.52,0,side*.3,8),0xcab793);
      add(skin,jaw,oval(side*(.239-.078*u),-.15-.029*u,.139+.535*u,
        w*.8,w*.79,w*1.38,0,.15,8),0xac9170);
    }
    // The nostril sits inside a raised skin fold.
    add(skin,head,oval(side*.132,.15,.78,.066,.033,.021,side*.68,side*.27),0x795b3e);
    add(eyes,head,oval(side*.141,.153,.789,.047,.019,.014,side*.67,side*.27),0x130b05);
    for(let i=0;i<18;i++){
      const u=i/17;
      add(skin,head,oval(side*(.231-.03*u),.082+.01*Math.sin(17*u),.363+.37*u,
        .009,.008,.012,0,0,8),0x795736);
    }

    for(const lower of [false,true]){
      const bone=lower?jaw:head,row=[];
      for(let i=0;i<15;i++){
        const u=(i+(lower ? .36 : 0))/14.46;
        const a=Math.max(0,(u-.64)/.36)*1.57;
        const x=side*((lower ? .169 : .205)-.052*Math.min(u,.64))*Math.cos(a);
        const z=(lower ? .242 : .217)+.67*Math.min(.64,u)+(lower ? .107 : .156)*Math.sin(a);
        const y=lower?-.127+.008*Math.cos(u*3.1):-.022-.044*Math.sin(u*2.58);
        row.push([x,y,z]);
        const wear=(i===4&&side===1||i===9&&side===-1)?.64:1;
        const len=(lower ? .085 : .128)*(.74+.32*Math.sin(u*3.2)+.14*Math.sin(i*4.2+side))*wear;
        add(enamel,bone,tooth(x,y,z,len,.016+(lower?0:.005),!lower),0xe5d2aa,
          (c,x,h)=>c.multiplyScalar((.19+1.06*smooth(Math.abs(h-y)/len,.05,.73))*(.55+.52*smooth(z,.24,.69))));
      }
      add(flesh,bone,cord(row,.022),0x762d2e);
      row.forEach(([x,y,z],i)=>{
        if(i%2===0)add(flesh,bone,oval(x,y,z,.026,.027,.031,0,0,8),0x8c4240);
      });
    }
  }
  // One skinned batch per finish. Saliva cannot stop an arrow.
  for(const [material,parts] of groups){
    const mesh=new T.SkinnedMesh(mergeGeometries(parts),material);
    if(material!==saliva)mesh.userData.region=material===flesh?'mouth':material===eyes||material===iris?'eye':'skull';
    mesh.bind(base.skeleton,base.bindMatrix);
    for(const part of parts)part.dispose();
    mesh.castShadow=material!==saliva;mesh.frustumCulled=false;
    base.parent.add(mesh);
  }
}

let hide;
export async function dressTyrant(rig,crown) {
  hide??=new T.TextureLoader().loadAsync('/games-3d/static/rift-hunt/hide.jpg');
  const map=await hide;
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  rig.wounds=Array.from({length:10},()=>V(30,30,30));
  const skin=rig.skin=scales(map,rig.wounds,crown?.mark??0);
  skin.color.setHex(crown?.tint??0xffffff);
  let base;
  rig.model.traverse(n=>{
    if(!n.isMesh)return;
    const name=n.material.name;
    if(name==='cloth_th_head_tyrant') base=n;
    if(/head_tyrant|part_tyrant_/.test(name)){n.visible=false;return;}
    n.userData.region=name==='skin_neck'?'neck':name==='skin_torso'?'torso':
      /legs|feet/.test(name)?'leg':'body';
    if(name.endsWith('_claws'))return;
    // Keep proportions local to this encounter. Widen the shoulder girdle,
    // throat and upper thighs, preserving the foot and tail attachment points.
    n.geometry=n.geometry.clone();
    const {position,normal}=n.geometry.attributes;
    for(let i=0;i<position.count;i++){
      const x=position.getX(i),y=position.getY(i),z=position.getZ(i);
      const shoulder=Math.exp(-(((z-1.44)/.69)**2));
      const thigh=Math.exp(-(((y-1.59)/.59)**2+((z-.03)/.69)**2));
      const neck=Math.exp(-(((z-1.81)/.42)**2));
      const bulk=1+((crown?.width??1)-1)*Math.max(shoulder,thigh,neck);
      position.setX(i,x*bulk*(1+.18*shoulder+.13*thigh+.12*neck));
      if(name==='skin_legs'){
        const bulge=.052*thigh+.028*Math.exp(-(((y-.58)/.23)**2));
        position.setZ(i,z+normal.getZ(i)*bulge);
      }
      if(name==='cloth_th_ridge_scale'){
        position.setY(i,y+.024*Math.sin(z*17.)+.014*Math.sin(z*39.));
      }
    }
    tint(n.geometry,name==='cloth_th_ridge_scale'?0x836344:0xcfc2a5,(c,x,y,z)=>{
      const belly=1-smooth(y,1.36,1.99);
      if(name==='skin_torso'||name==='skin_neck')c.lerp(new T.Color(0xffe9b9),belly*.88);
    });
    n.material=skin;
  });
  if(!base)throw Error("Missing tyrannosaurus head attachment");
  sculpt(base,skin,rig);
}
