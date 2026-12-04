import * as T from 'three';
import {hills} from './heights-road.js';

// Use the same diagonal for the ground sampler and the rendered triangles.
export function hillside(scene,grass,height){
  const pos=[],uv=[],indices=[],colors=[],cols=60,rows=77;
  for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
    const x=202+i*8,z=-510+j*8,y=height(x,z);
    pos.push(x,y,z);uv.push(x/5,z/5);
    const dry=.52+.24*Math.sin(x/29+Math.cos(z/15))+.22*Math.sin(z/23-x/34);
    const color=new T.Color('#a3b796').lerp(new T.Color('#ffe2ae'),dry);
    colors.push(color.r,color.g,color.b);
    const a=i*rows+j;
    if(i+1<cols&&j+1<rows)indices.push(a,a+1,a+rows+1,a,a+rows+1,a+rows);
  }
  const g=new T.BufferGeometry();
  for(const [name,data,n] of [['position',pos,3],['uv',uv,2],['color',colors,3]])
    g.setAttribute(name,new T.Float32BufferAttribute(data,n));
  g.setIndex(indices);g.computeVertexNormals();
  // Rotate and warp independent samples. The broad meadow patches stay fixed
  // in world space even over a steep bank or across a triangle boundary.
  grass.onBeforeCompile=s=>{
    s.vertexShader='varying float bankY;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n bankY=position.y;');
    s.fragmentShader='varying float bankY;\n'+s.fragmentShader.replace('#include <map_fragment>',`
      vec2 t=vMapUv+.36*sin(vMapUv.yx*.91+.8*sin(vMapUv*.53));
      vec3 grain=texture2D(map,t).rgb*.54+texture2D(map,mat2(.51,-.41,.41,.51)*t).rgb*.46;
      vec3 clumps=texture2D(map,mat2(.031,.014,-.014,.031)*vMapUv).rgb;
      grain*=clamp(.72+1.9*clumps.g,.8,1.28);
      vec3 rock=vec3(1.,.89,.76)*(.14+.78*grain.g);
      diffuseColor.rgb*=mix(rock,grain,smoothstep(-.45,2.3,bankY+clumps.g*3.));
    `);
  };
  const mesh=new T.Mesh(g,grass);mesh.name='Paloma hillside';mesh.receiveShadow=true;scene.add(mesh);
  return (x,z)=>{
    const u=(x-202)/8,v=(z+510)/8,i=Math.floor(u),j=Math.floor(v);
    if(i<0||j<0||i>=cols-1||j>=rows-1)return height(x,z);
    const a=i*rows+j,f=u-i,h=v-j,y=k=>pos[3*k+1];
    return y(a)*(1-Math.max(f,h))+y(a+rows+1)*Math.min(f,h)+Math.abs(f-h)*y(a+(f>h?rows:1));
  };
}

// Folded foliage sprays form low aromatic shrubs with a few flowering tips.
function scrub(){
  const positions=[],uv=[],indices=[];
  for(let i=0;i<13;i++){
    const a=i*2.4,co=Math.cos(a),si=Math.sin(a),base=positions.length/3;
    for(let j=0;j<=3;j++)for(const side of [-1,1]){
      const t=j/3,r=.04+t*(i<8?.65:.36),w=side*.28;
      positions.push(co*r-si*w,-.14+.39*Math.sin(t*2.4)+t*(i<8?.22:.54)+w*.35,si*r+co*w);
      uv.push(.002+.995*t,side<0?.004:.492);
    }
    for(let j=base;j<base+6;j+=2)indices.push(j,j+1,j+2,j+2,j+1,j+3);
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();return g;
}

export function plantHills({stamp,ground,plots,tree,plain},forms){
  let seed=1572;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const road=hills.flatMap(r=>r.path.filter((p,i)=>i%2===0));
  plots.push([445,-301,24,22],[554,-169,28,26],[498,-169,11,23],[365,-145,64,3],
    [330,-322,17,20],[265,-113,18,35]);
  function clear(x,z,r){
    if(plots.some(([a,b,w,d])=>Math.abs(x-a)<w+r&&Math.abs(z-b)<d+r))return false;
    const width=11+r;
    return !road.some(p=>Math.abs(x-p.x)<width&&(x-p.x)**2+(z-p.z)**2<width**2);
  }
  const bush=scrub(),stone=new T.IcosahedronGeometry(.5,0);
  const greens=['#dae6ae','#b3c896','#f8d687','#90b5a4'];
  for(let a=214;a<661;a+=10)for(let b=-495;b<86;b+=10){
    const x=a+rand()*9,z=b+rand()*9,y=ground(x,z);
    if(y<-.8||!clear(x,z,1))continue;
    const grove=.58+.24*Math.sin(x/23+Math.sin(z/29))+.2*Math.cos(z/18);
    // Keep the sightline from the telescope across the bay.
    const lookout=x>417&&x<491&&Math.abs(z+169)<25;
    if(y>1&&!lookout&&rand()<grove&&clear(x,z,4.1)){
      const h=6+rand()*7+grove*2,k=rand();
      if(k<.18)tree(x,y-.48,z,h,k<.07?1:k<.11?2:3);
      else{
        const form=forms.plane[k>.54?1:0],w=h*(.73+rand()*.28);
        stamp(form.wood,form.bark,x,y-.43,z,w,h,w,'#d1c1b4',z);
        stamp(form.leaves,forms.leaf,x,y-.43,z,w,h,w,greens[Math.floor(rand()*4)],z);
      }
    }
    if(y<1||rand()<.17)stamp(stone,plain,x,y-.2,z,2+rand()*3,1+rand()*2,2.1,'#978974',x);
    if(y<.5||rand()>.38+grove*.6)continue;
    const color=greens[Math.floor(rand()*4)];
    for(let j=0,n=3+rand()*5;j<n;j++){
      const u=x+rand()*6-3,v=z+rand()*6-3,h=ground(u,v),size=1+rand()*1.9;
      if(h<.3||!clear(u,v,1.2))continue;
      stamp(bush,forms.leaf,u,h-.11,v,size,size*.92,size,color,u+v);
      if(j%3===0&&grove<.55)for(let k=0;k<5;k++)
        stamp(stone,plain,u+Math.sin(k*2.4)*size*.22,h+size*(.56+.06*Math.sin(k)),v+Math.cos(k*2.4)*size*.23,
          .17,.2,.17,x%3<1?'#fcb644':'#bb91e9');
    }
  }
}
