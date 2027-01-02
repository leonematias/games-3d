import * as T from 'three';
import {mergeGeometries} from '../destructable-meshes/vendor/BufferGeometryUtils.js';
import {district,outline,sunDirection,tileWidth,tileHeight,columns} from './district.mjs';

const key=new T.Vector3(...sunDirection).normalize();
const palette=['#38e2ff','#ff577e','#ffb451','#98a2ff'];
const sky=`
  uniform vec3 sun;
  float bank(float y){return 1.-smoothstep(16.,58.,y);}
  const vec3 mist=vec3(.041,.089,.22);
  vec3 horizon(vec3 ray,float y){
    float high=smoothstep(36.,390.,y);
    float west=max(0.,dot(ray,sun));
    vec3 c=mix(vec3(.012,.061,.124),vec3(.23,.129,.265),high);
    c+=vec3(1.,.285,.079)*pow(west,14.)*high;
    c+=vec3(.32,.135,.039)*pow(west,70.)*high;
    return mix(c,vec3(.009,.021,.089),smoothstep(.02,.87,ray.y));
  }`;
export function heavens(scene,clouds){
  const material=new T.ShaderMaterial({
    uniforms:{sun:{value:key},clouds:{value:clouds}},side:T.BackSide,depthWrite:false,
    vertexShader:`varying vec3 dir;
      void main(){
        dir=position;
        gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*dir,1.)).xyww;
      }`,
    fragmentShader:sky+`
      uniform sampler2D clouds;
      varying vec3 dir;
      void main(){
        vec3 ray=normalize(dir);
        float d=distance(ray,sun);
        vec3 c=horizon(ray,cameraPosition.y);
        // Thin high clouds share the harbour's baked noise, projected
        // onto a distant horizontal layer, with a warm sunward rim.
        vec2 uv=ray.xz*.26/max(.035,ray.y+.12);
        float cloud=texture2D(clouds,uv).r*.74+texture2D(clouds,uv*2.7).r*.26;
        float veil=smoothstep(.32,.69,cloud)*smoothstep(.02,.15,ray.y);
        c=mix(c,vec3(.19,.142,.27)+vec3(1.,.305,.085)*exp(-d*3.4),veil*.65);
        c+=vec3(1.,.54,.18)*(.56*exp(-d*10.)+2.*(1.-smoothstep(.029,.0305,d)));
        gl_FragColor=vec4(mix(c,mist,bank(cameraPosition.y)),1.);
        #include <colorspace_fragment>
      }`
  });
  const skybox=new T.Mesh(new T.BoxGeometry(),material);
  skybox.frustumCulled=false;skybox.renderOrder=5;scene.add(skybox);
}

function glassMaterial(windows,light){
  return new T.ShaderMaterial({
    uniforms:{windows:{value:windows},light:{value:light},sun:{value:key}},
    vertexShader:`
      attribute vec2 atlas;
      attribute vec3 trim;
      attribute vec2 style;
      varying vec2 lookup,form,metres;
      varying vec3 edge,world,n;
      void main(){
        lookup=atlas;edge=trim;form=style;metres=uv;
        world=position;n=normal;
        gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
      }`,
    fragmentShader:sky+`
      uniform sampler2D windows,light;
      varying vec2 lookup,form,metres;
      varying vec3 edge,world,n;
      // Integrate the luminous strip over a pixel even when seen edge-on.
      float line(float d,float width,float aa){
        return (1.-smoothstep(width-aa,width+aa,d))*min(1.,width/aa);
      }
      void main(){
        vec3 view=world-cameraPosition;
        float range=length(view);
        vec3 ray=view/max(.01,range);
        vec2 lightData=texture2D(light,lookup).rg;
        float access=lightData.r;
        float sunlit=lightData.g*max(dot(n,sun),0.);
        float family=form.y;
        vec2 uv=metres;
        float side=min(uv.x,form.x-uv.x);
        float level=mod(uv.y,44.+family*9.);
        float floorDist=abs(level-2.);
        vec2 size=max(fwidth(uv)*.58,vec2(.028));
        vec2 pane=uv/vec2(86.-family*10.,67.+family*6.);
        vec3 room=texture2D(windows,pane).rgb;
        vec3 reflectRay=reflect(ray,n);
        vec3 skyLight=horizon(reflectRay,world.y);
        float grazing=1.-abs(dot(ray,n));
        float reflectivity=.078+.41*grazing*grazing;
        // An opposite bank of windows moves across the glazing as the cab banks.
        vec2 across=vec2(dot(reflectRay.xz,vec2(n.z,-n.x)),reflectRay.y);
        vec3 opposite=texture2D(windows,pane*.68+across*.92).rgb;
        vec3 mirror=skyLight*(.34+access)+vec3(.25,.32,.53)*opposite.b+vec3(.42,.24,.14)*opposite.r;
        vec3 base=vec3(.006,.012,.029)+vec3(.042,.069,.128)*access+sunlit*vec3(.68,.27,.085);
        vec3 c=base*.48+mirror*reflectivity*room.g*(.55+.67*access);
        vec3 lamps=room.r*vec3(1.,.54,.205)+room.b*mix(vec3(.27,.62,1.),edge,.35);
        c+=lamps*(.68+family*.18);
        // Warm reflected ceilings between darker floor slabs. The close
        // return moves with the eye while the office lighting stays fixed.
        float reveal=abs(fract(pane.y*16.+.11)-.5);
        c+=lamps*.38*line(reveal,.085,size.y*.21);
        c+=vec3(.85,.275,.065)*sunlit*pow(grazing,3.)*room.g;
        // Dark mechanical storeys, bronze fins and vertical service channels.
        float rib=abs(mod(uv.x+3.,12.+family*2.)-3.);
        float structure=max(line(rib,.34,size.x),max(line(side,1.45,size.x),line(floorDist,2.2,size.y)));
        c=mix(c,base*(.34+.36*smoothstep(.0,1.,rib)),structure);
        float sill=line(abs(floorDist-2.22),.11,size.y);
        c+=sill*(vec3(.065,.107,.152)+vec3(.9,.4,.09)*sunlit);
        // Recessed maintenance alcoves repeat along the horizontal bands.
        float bay=abs(fract((uv.x+family*2.)*.16)-.5);
        float recess=line(bay,.37,size.x*.16)*line(floorDist,.83,size.y);
        c=mix(c,vec3(.002,.006,.017)+edge*line(abs(level-2.28),.11,size.y)*.38,recess);
        float rail=abs(side-.88);
        float band=abs(floorDist-1.43);
        float lit=step(1.,family);
        float run=smoothstep(2.,4.,level)*(1.-smoothstep(40.+family*9.,44.+family*9.,level));
        float upright=line(rail,.145,size.x)*run;
        float belt=line(band,.105,size.y)*(.24+.64*(1.-lit));
        float spill=exp(-rail*1.58)*run+exp(-band*1.26)*.32;
        c+=edge*(1.38*upright+1.28*belt+.22*spill);
        // Louvred ventilation strips flank the window banks on office towers.
        float channel=abs(side-4.4);
        float louvre=1.-smoothstep(.92,1.12,channel);
        float dash=line(abs(fract(uv.y*.33)-.5),.09,size.y*.33);
        c=mix(c,base*.43+dash*(.06+edge*.38),louvre*step(1.5,family));
        c+=vec3(.5,.74,1.)*line(abs(rib-.3),.054,size.x)*.21;
        c+=vec3(1.,.56,.29)*pow(max(0.,dot(reflectRay,sun)),52.)*lightData.g*room.g;
        // Separate the cool harbour haze from the sunlit air aloft.
        float high=smoothstep(80.,395.,cameraPosition.y);
        float fog=range*mix(.0033,.00225,high);
        c+=vec3(.62,.232,.071)*lightData.g*pow(max(dot(ray,sun),0.),9.)*high*
           (1.-exp(-range*.0036));
        c=mix(c,horizon(ray,cameraPosition.y),1.-exp(-fog*fog));
        // Merge the foot of the tower into the cloud deck. At low altitude
        // the same short visibility range must apply to distant walls and sky.
        c=mix(vec3(.128,.228,.365),c,smoothstep(4.,34.,world.y));
        c=mix(c,mist,bank(cameraPosition.y)*smoothstep(12.,74.,range));
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`
  });
}

function bladeAtlas(){
  const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=768;
  const ctx=canvas.getContext('2d');
  ['PALOMA','RIALTO','METRO','HOTEL','ASTRA','NORTE','SOL','OPERA'].forEach((word,i)=>{
    ctx.save();ctx.translate(128*i,0);
    ctx.fillStyle='#09152e';ctx.fillRect(0,0,128,768);
    ctx.shadowColor=ctx.strokeStyle=palette[i%4];ctx.shadowBlur=15;ctx.lineWidth=5;
    ctx.strokeRect(9,10,110,748);
    ctx.fillStyle='#fff8d7';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 88px Arial';
    [...word].forEach((l,j)=>ctx.fillText(l,64,390+(j-(word.length-1)/2)*104,88));
    ctx.fillStyle=palette[i%4];
    for(const y of [52,716]){ctx.beginPath();ctx.arc(64,y,10,0,Math.PI*2);ctx.fill();}
    ctx.restore();
  });
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
  return map;
}

export async function cityTextures(){
  const loader=new T.TextureLoader();
  const [windows,light,art,clouds,...decks]=await Promise.all(['windows.png','light.png','skylines.jpg','clouds.png','market.png','northline.png']
    .map(file=>loader.loadAsync(new URL('./assets/'+file,import.meta.url).href)));
  light.flipY=false;light.generateMipmaps=false;light.minFilter=T.LinearFilter;
  windows.wrapS=windows.wrapT=T.RepeatWrapping;
  art.colorSpace=T.SRGBColorSpace;
  windows.anisotropy=art.anisotropy=2;
  for(const deck of decks)deck.colorSpace=T.SRGBColorSpace;
  clouds.wrapS=clouds.wrapT=T.RepeatWrapping;
  return {windows,light,art,decks,clouds};
}

// Build the same three solid tiers as the traffic simulation. Only their
// visible skin is chamfered. Keep decorative pylons inside the roof setbacks.
export function skyline(scene,{windows,light,art,clouds}){
  heavens(scene,clouds);
  const blocks=district(),solids=[];
  const parts=[],posters=[],blades=[],roofs=[],caps=[];
  const position=[],normal=[],uv=[],atlas=[],trim=[],style=[],indices=[];
  function fixture(g,colour,x,y,z){
    const c=new T.Color(colour),rgb=[];
    g.translate(x,y,z);
    for(let i=0;i<g.attributes.position.count;i++)rgb.push(c.r,c.g,c.b);
    g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
    parts.push(g);
  }
  function bar(x,y,z,w,h,d,colour){
    fixture(new T.BoxGeometry(w,h,d),colour,x,y,z);
  }
  function placard(list,index,width,height,x,y,z,angle){
    const g=new T.PlaneGeometry(width,height),uv=g.attributes.uv;
    for(let k=0;k<4;k++)uv.setX(k,(index+.012+.976*uv.getX(k))/(list===posters?4:8));
    g.rotateY(angle).translate(x,y,z);list.push(g);
  }
  const steel='#1b2942',cap='#263958';
  for(const b of blocks){
    const {x,z,w,d,top,type,id,near}=b;
    const hue=palette[(b.accent+type+(x>0?1:0))%4],c=new T.Color(hue);
    for(let tier=0;tier<3;tier++){
      const scale=1-.19*tier,points=outline(b,scale);
      const low=tier?top+20*(tier-1):-8,high=top+20*tier;
      solids.push({x,z,w:w*scale/2+2.8,d:d*scale/2+2.8,low:tier?low:-110,top:high+2});
      points.forEach(([ax,az],side)=>{
        const [bx,bz]=points[(side+1)%8],len=Math.hypot(bx-ax,bz-az);
        const nx=(az-bz)/len,nz=(bx-ax)/len;
        const start=position.length/3;
        for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]){
          const y=v?high:low;
          position.push(u?bx:ax,y,u?bz:az);normal.push(nx,0,nz);
          uv.push(u*len,y+id*7);trim.push(c.r,c.g,c.b);style.push(len,type);
          atlas.push(((id%columns*8+side)*tileWidth+.5+u*(tileWidth-1))/(columns*8*tileWidth),
            (Math.floor(id/columns)*tileHeight+.5+v*(tileHeight-1))/(tileHeight*blocks.length/columns));
        }
        indices.push(start,start+1,start+2,start,start+2,start+3);
        if(!tier&&near&&Math.abs(x)<100){
          const left=x<0,forward=side===(left?1:7),back=side===(left?3:5);
          const route=Math.min(top-34,366+z*.31);
          if(forward||back){
            const seq=Math.round((-z-75)/150);
            const poster=(seq%2===0)===left;
            const face=poster?posters:blades;
            const width=poster?Math.min(18,len*.95):Math.min(8,len*.77);
            const y=forward?route+9:route-6;
            const index=poster?(seq+(back?2:0)+4)%4:(seq+(back?3:0)+8)%8;
            placard(face,index,width,width*(poster?2.65:5.4),(ax+bx)/2+nx*.16,y,(az+bz)/2+nz*.16,Math.atan2(nx,nz));
          }
        }
      });
      // Fan triangulation of the convex roof. The top is inset above the
      // illuminated parapet and shares a single vertex buffer across town.
      const start=roofs.length/3;
      for(const [u,v] of points)roofs.push(u,high,v);
      for(let k=1;k<7;k++)caps.push(start,start+k,start+k+1);
      if(near)for(let k=0;k<8;k++){
        const [ax,az]=points[k],[bx,bz]=points[(k+1)%8];
        const rim=new T.PlaneGeometry(Math.hypot(ax-bx,az-bz),tier===2?1.2:.56);
        rim.rotateY(Math.atan2(az-bz,bx-ax));
        fixture(rim,hue,x+((ax+bx)/2-x)*1.002,high-.65,z+((az+bz)/2-z)*1.002);
      }
    }
    if(!near)continue;
    for(const s of [-1,1]){
      const px=x+s*(w*.5+.65);
      for(let y=33+type*8;y<top-12;y+=72+type*12){
        bar(px,y,z,2.8,3.6,d*.46,steel);
        bar(px,y+1.35,z,3,.36,d*.46+.4,hue);
        for(let j=-1;j<=1;j++)bar(px,y-.3,z+j*10,3,1.65,8,'#e4a86a');
      }
    }
    // Aviation beacons sit on the setbacks, outside the next tier.
    for(const sign of [-1,1]){
      const px=x+sign*w*.415;
      for(let i=-1;i<=1;i++){
        const h=(type===1?20:15)-5*Math.abs(i);
        bar(px,top+h/2,z+i*4,1.7,h,2,steel);
        bar(px+sign*.86,top+h/2,z+i*4,.15,h,.4,hue);
        bar(px,top+h,z+i*4,1.75,.85,2.05,'#ff4770');
      }
    }
    if(type%2===0){
      for(const r of [12,14]){
        const helipad=new T.RingGeometry(r-.4,r,36).rotateX(-Math.PI/2);
        fixture(helipad,hue,x,top+40.1,z);
      }
      bar(x,top+40.1,z,10,.16,1.8,hue);
      for(const sign of [-1,1])bar(x+sign*5,top+40.1,z,2,.16,14,hue);
    }
  }
  for(const x of [-150,150])for(let j=0;j<6;j++){
    const z=-75-150*j,top=110+(j*67)%200;
    bar(x,top-3,z,100,6,10,steel);
    bar(x,top-2,z,100,.6,10.3,'#6ffffa');
    bar(x,top-4,z,100,1.8,10.1,'#ffb575');
    solids.push({x,z,w:52,d:7,low:top-8,top:top+2});
  }
  const skin=new T.BufferGeometry();
  for(const [attr,data,count] of [['position',position,3],['normal',normal,3],['uv',uv,2],['atlas',atlas,2],['trim',trim,3],['style',style,2]]){
    skin.setAttribute(attr,new T.Float32BufferAttribute(data,count));
  }
  skin.setIndex(indices);
  const roof=new T.BufferGeometry();
  roof.setAttribute('position',new T.Float32BufferAttribute(roofs,3));roof.setIndex(caps);
  scene.add(new T.Mesh(roof,new T.MeshBasicMaterial({color:cap})));
  scene.add(new T.Mesh(skin,glassMaterial(windows,light)));
  scene.add(new T.Mesh(mergeGeometries(parts),new T.MeshBasicMaterial({vertexColors:true})));
  scene.add(new T.Mesh(mergeGeometries(posters),new T.MeshBasicMaterial({map:art})));
  scene.add(new T.Mesh(mergeGeometries(blades),new T.MeshBasicMaterial({map:bladeAtlas()})));
  return solids;
}
