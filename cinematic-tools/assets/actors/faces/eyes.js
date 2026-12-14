import * as T from 'three';
import {surface,pigment,clamp,bell,mix,sq,rng} from './surface.js';
import {depth} from './sculpt.js';

function cornea(p){
  const mat=pigment(0xffffff,.51);
  const offset={value:new T.Vector2()};
  const pupil={value:1};
  mat.name='portrait_cornea';
  mat.onBeforeCompile=shader=>{
    shader.uniforms.gaze=offset;
    shader.uniforms.pupil=pupil;
    shader.uniforms.irisColor={value:new T.Color(p.iris)};
    shader.vertexShader='varying vec2 eyePoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\neyePoint=uv;');
    shader.fragmentShader=`
      uniform vec3 irisColor;
      uniform vec2 gaze;
      uniform float pupil;
      varying vec2 eyePoint;
    `+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 xy=(eyePoint-gaze)/6.67;
      float d=length(xy);
      float a=atan(xy.y,xy.x);
      float fibres=.12*sin(73.*a+d*3.)+.13*sin(37.*a+sin(a*17.))+.11*sin(129.*a);
      float radial=.55+.35*sin(d*3.)-xy.y*.41+fibres;
      vec3 iris=mix(irisColor*radial,vec3(.018,.013,.013),smoothstep(.78,1.,d));
      iris=mix(vec3(.005,.003,.009),iris,smoothstep(.4*pupil,.49*pupil,d));
      vec3 eye=mix(iris,vec3(.52,.48,.46),smoothstep(.99,1.05,d));
      diffuseColor.rgb*=eye;
      float shine=1.-smoothstep(.09,.21,length(xy-vec2(-.29,.23)));
      shine+=.55*(1.-smoothstep(.04,.1,length(xy-vec2(.46,-.22))));
    `).replace('#include <opaque_fragment>',`
      outgoingLight+=.14*diffuseColor.rgb+vec3(1.,1.2,1.45)*shine;
      #include <opaque_fragment>
    `);
  };
  return {mat,offset,pupil};
}

// Thin tapered triangles. Their roots follow the animated margin so a
// blink or a lifted eyebrow never leaves hairs behind in space.
function fringe(group,name,count,mat,rand){
  const geometry=new T.BufferGeometry();
  const position=new T.Float32BufferAttribute(new Float32Array(count*9),3);
  const color=new T.Float32BufferAttribute(new Float32Array(count*9),3);
  const samples=[];
  for(let i=0;i<count;i++){
    const tone=.48+rand()*.88;
    for(let k=0;k<3;k++)color.setXYZ(i*3+k,tone,tone,tone);
    samples.push([(i+rand())/count,rand(),rand()]);
  }
  geometry.setAttribute('position',position);
  geometry.setAttribute('color',color);
  const mesh=new T.Mesh(geometry,mat);
  mesh.name=name;
  mesh.frustumCulled=false;
  group.add(mesh);
  return fn=>{
    for(let i=0;i<count;i++){
      const [x,y,z,dx,dy,dz,w]=fn(...samples[i]);
      position.setXYZ(i*3,x-w,y,z);
      position.setXYZ(i*3+1,x+w,y+.08,z);
      position.setXYZ(i*3+2,x+dx,y+dy,z+dz);
    }
    geometry.computeVertexNormals();
    position.needsUpdate=true;
  };
}

export function eyes(group,p){
  const {mat,offset,pupil}=cornea(p),skin=pigment(p.skin),hair=pigment(p.hair);
  const lash=pigment(0x281820),wet=pigment(0xc17c70,.27);
  if(p.finish){mat.roughness=.28;wet.roughness=.14;wet.color.set(0xebada2);}
  const animate=[];
  lash.side=hair.side=T.DoubleSide;
  for(const side of [-1,1]){
    const strip=(name,w,h,m,down=false)=>surface(group,name,w,h,m,(side<0)!==down);
    const eye=strip('eye_window',36,10,mat),brow=strip('brow',46,5,hair);
    const lids=[false,true].map(down=>({
      down,skin:strip('lid',36,9,skin,down),edge:strip('rim',36,2,down?wet:lash,down)
    }));
    const lane=(u,y)=>depth(p,side*(p.eye+u*15.7),y);
    // Cache tissue depths by column. The two lid edges share the same
    // curve as the exposed cornea, including on the fully closed frame.
    const columns=Array.from({length:37},(_,i)=>{
      const u=i/18-1;
      const face=Array.from({length:33},(_,i)=>lane(u,i-16));
      return {x:side*(p.eye+u*15.7),arc:Math.pow(Math.max(0,1-u*u),.93),
        base:face[16],face};
    });
    const rand=rng(p.seed+side);
    const browNoise=Array.from({length:47},()=>rand()-.5);
    const lashes=fringe(group,'lashes',52,lash,rand);
    const hairs=fringe(group,'brow_hairs',86,hair,rand);
    animate.push(s=>{
      const closure=clamp(s.blink),lift=1.4*s.lift+Math.max(-.6,200*s.brow);
      const worry=clamp(s.tilt*127);
      const rise=1000*(s.brow+(side>0?s.asymmetric:0));
      for(let i=0;i<columns.length;i++){
        const col=columns[i],u=i/18-1;
        const {arc}=col;
        const seam=1.7*u-2.5*arc;
        col.top=mix(1.7*u+(5.72-1.1*u+lift-.84*p.age-1.3*u*worry)*arc,seam,closure);
        col.bottom=mix(1.7*u+(-4.15+.4*lift-.7*u+110*s.smile)*arc,seam,closure);
        col.z=col.base+.46+5.8*arc;
      }
      eye.obj.visible=closure<.976;
      if(eye.obj.visible){
        eye.plot((u,v,i,j)=>{
          const {x,top,bottom,z,arc}=columns[i];
          const y=mix(bottom,top,v);
          eye.uv.setXY(j*37+i,x-side*p.eye,y);
          const tone=(.35+.56*arc)*(1-.83*v*v);
          return [x,y,z-.038*sq(y),tone,tone,tone];
        });
        eye.uv.needsUpdate=true;
      }
      for(const lid of lids){
        const lower=lid.down,sign=lower?-1:1;
        lid.skin.plot((u,v,i)=>{
          const {x,top,bottom,z,arc,face}=columns[i],start=lower?bottom:top;
          const y=start+sign*v*(3+arc*7.9);
          const k=Math.min(31,Math.max(0,Math.floor(y+16)));
          const base=mix(face[k],face[k+1],y+16-k);
          const shade=lower ? .89-.16*bell((v-.48)/.28):.81-.35*bell((v-.53)/.125);
          // Feather both ends into the socket instead of a rectangular patch.
          const volume=arc*(lower?1.15:1.6)*Math.sin(v*3.14);
          const edge=z-.038*sq(start)+.16;
          const surface=mix(edge,base-1.5,v)+volume-2.3*sq(1-arc)*v;
          return [x,y,surface,shade,shade*.81,shade*.79];
        });
        lid.edge.plot((u,v,i)=>{
          const {x,top,bottom,z,arc}=columns[i],y=lower?bottom:top;
          return [x,y+sign*v*arc*(lower ? (p.finish?.78:.46):1.75),z-.038*sq(y)+.39+v*arc*.53];
        });
      }
      lashes((u,r,t)=>{
        const k=Math.floor(u*34)+1;
        const {x,z,arc,top}=columns[k];
        const length=(1.4+2.1*r)*(.4+.6*arc)*(1-.46*p.age);
        return [x+side*(t-.5),top+.59*arc,z-.038*sq(top)+.54,
          side*(u-.22)*length,arc*length*(1.06-closure*1.5),length*.86,.25+.18*r];
      });
      brow.plot((u,v,i)=>{
        const x=side*(11+44*u);
        const peak=bell((u-.59)/.38);
        const y=13.7+p.arch+peak*4.6-2*u+rise+1170*s.tilt*(1-u)**1.45-1.8*u*worry+
          (v-.5)*(4.35+2*p.age)*(1-u**3)*Math.min(1,.04+u*6)+.65*browNoise[i];
        const value=.89+.38*v+.54*browNoise[i];
        return [x,y,depth(p,x,y)+1.25+.24*rise+.16*s.tilt*1000*(1-u),value];
      });
      hairs((u,r,t)=>{
        const col=1+Math.floor(43*u),row=Math.floor(r*4);
        const k=row*47+col;
        const h=Math.sin(Math.PI*Math.sqrt(u));
        return [brow.p.getX(k),brow.p.getY(k),brow.p.getZ(k)+.18,
          side*(.42+3.7*u),(.9+2.36*t)*h-1.35*u,.51-u*2.95,.24+.17*r];
      });
    });
  }
  return s=>{
    pupil.value=s.pupil??1;
    offset.value.set(s.eyes*5.4,s.lift*3.5+.8);
    for(const fn of animate)fn(s);
  };
}
