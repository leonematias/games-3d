import * as T from 'three';

// One tile shared by the understory, scales and the hunter. Store the slow
// growth pattern, cell height, fine grain and eroded borders independently.
let tile;
export function microstructure(){
  if(tile)return tile;
  const size=384,data=new Uint8Array(size*size*4);
  let seed=817;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const grid=Float32Array.from({length:256*256},rand);
  const sample=(x,y,n)=>grid[(x&(n-1))+256*(y&(n-1))];
  const smooth=x=>x*x*(3-2*x);
  const mix=(x,y,t)=>x+t*(y-x);
  function noise(u,v,n){
    const a=u*n,b=v*n,x=Math.floor(a),y=Math.floor(b),t=smooth(a-x);
    return mix(mix(sample(x,y,n),sample(x+1,y,n),t),
      mix(sample(x,y+1,n),sample(x+1,y+1,n),t),smooth(b-y));
  }
  for(let i=0;i<size*size;i++){
    const u=i%size/size,v=Math.floor(i/size)/size;
    const a=noise(u,v,4),b=noise(u,v,16),c=noise(u,v,32),d=noise(u,v,128);
    const x=16*u+.14*c+.04*d,y=16*v+.24*b+.05*d;
    let first=8,next=8;
    for(let j=Math.floor(y)-1;j<=Math.floor(y)+1;j++)
      for(let k=Math.floor(x)-1;k<=Math.floor(x)+1;k++){
        const dx=x-k-.14-.72*sample(k,j,16),dy=y-j-.14-.72*sample(j+5,k+8,16);
        const dist=dx*dx+dy*dy;
        if(dist<first){next=first;first=dist;}
        else if(dist<next)next=dist;
      }
    const rim=Math.sqrt(next)-Math.sqrt(first);
    data[4*i]=255*(.42*a+.26*noise(u,v,8)+.15*b+.09*c+.05*d+.03*rand());
    data[4*i+1]=255*smooth(Math.min(1,rim*4.5))*(1-.46*Math.min(1,first));
    data[4*i+2]=255*(.28*c+.3*d+.42*rand());
    data[4*i+3]=255*(1-smooth(Math.min(1,rim*8)));
  }
  tile=new T.DataTexture(data,size,size);
  tile.wrapS=tile.wrapT=T.RepeatWrapping;
  tile.generateMipmaps=true;tile.magFilter=T.LinearFilter;tile.minFilter=T.LinearMipmapLinearFilter;
  tile.needsUpdate=true;
  return tile;
}

// Project in bind space. The crease pattern stays attached through skinning.
// Use a screen differential to convert plate height to a view-space normal.
export function dermis(shader,position,axis,scale){
  shader.uniforms.plates={value:microstructure()};
  shader.fragmentShader='uniform sampler2D plates;\n'+shader.fragmentShader
    .replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      vec3 skinP=${position};
      vec3 axes=abs(normalize(${axis}));
      axes*=axes;axes*=axes;
      axes/=max(.001,axes.x+axes.y+axes.z);
      float limb=smoothstep(1.7,2.12,skinP.z)*(1.-smoothstep(2.18,2.5,skinP.z));
      vec3 coord=skinP*${scale.toFixed(2)};
      vec4 plate=texture2D(plates,coord.zy)*axes.x+texture2D(plates,coord.xz)*axes.y+
                 texture2D(plates,coord.xy)*axes.z;
      float groove=sin(83.*skinP.z-13.*skinP.y+2.7*plate.r+sin(22.*skinP.y));
      float crease=limb*pow(max(0.,groove),5.);
      float armor=plate.g-.39*plate.a-.52*crease+.31*plate.b;
      diffuseColor.rgb*=.78+.38*armor;
      diffuseColor.rgb+=vec3(.057,.041,.021)*smoothstep(.65,.83,plate.r)*plate.g;
      roughnessFactor=clamp(roughnessFactor+.18-.26*plate.g-.11*plate.r,.23,.81);
    `).replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      vec3 dU=dFdx(-vViewPosition),dV=dFdy(-vViewPosition);
      vec3 gx=cross(dV,normal),gy=cross(normal,dU);
      float area=dot(gx,dU);
      vec3 slopeN=dFdx(armor)*gx+dFdy(armor)*gy;
      normal=normalize(normal-clamp(.004*sign(area)*slopeN/max(abs(area),1e-8),vec3(-.48),vec3(.48)));
    `);
}
