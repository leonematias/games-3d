import * as T from 'three';

// The clearing's sunlit ground cover uses the same wind and spatial batches
// as the surrounding fern beds. Each clump shares a folded blade mesh.
export function meadow({shapes,byTile,range,add,gap,ground,forestMaterial}){
  const white=new T.DataTexture(new Uint8Array([255,255,255,255]),1,1);
  white.needsUpdate=true;
  function register(bloom){
    const pos=[],uv=[],color=[],flex=[],idx=[];
    for(let i=0;i<(bloom?5:15);i++){
      const base=pos.length/3,a=2.4*i,u=Math.sin(a),v=Math.cos(a);
      const r=range(.02,.32),h=range(.47,1.14),lean=range(.07,.46),w=bloom?.011:range(.012,.037);
      function vertex(t,bend,side,c){
        pos.push(u*(r+bend)+v*side,h*t,v*(r+bend)-u*side);
        uv.push(t,side+.5);flex.push(t*t);
        color.push(...c);
      }
      const mid=[.26,.4,.064],bottom=[.023,.058,.008];
      vertex(0,0,-w,bottom);vertex(0,0,w,bottom);
      vertex(.56,lean*.25,-w*.67,mid);vertex(.56,lean*.25,w*.67,mid);
      vertex(1,lean,0,[.72,.77,.17]);
      idx.push(base,base+1,base+2,base+2,base+1,base+3,base+2,base+3,base+4);
      if(bloom){
        const c=i%2?[1.45,.38,.038]:[1.5,.89,.19];
        for(let k=0;k<5;k++){
          const f=2.513*k;
          vertex(1.08+.03*Math.cos(f),lean+.083*Math.sin(f),.085*Math.cos(f),c);
          idx.push(base+4,base+5+k,base+5+(k+1)%5);
        }
      }
    }
    const g=new T.BufferGeometry();
    for(const [name,values,n] of [['position',pos,3],['uv',uv,2],['color',color,3],['flex',flex,1]])
      g.setAttribute(name,new T.Float32BufferAttribute(values,n));
    g.setIndex(idx);g.computeVertexNormals();g.userData.range=36;
    byTile.push(forestMaterial(new T.MeshBasicMaterial({map:white,side:T.DoubleSide,vertexColors:true}),'leaves'));
    return shapes.push(g)-1;
  }
  const grass=register(false),flowers=register(true);
  for(let i=0;i<7200;i++){
    const x=range(-111,-58),z=range(40,82);
    if(gap(x,z)<.2)continue;
    const density=.42*Math.sin(x*.87-z*.61)+.47*Math.cos(z*1.12+x*.36)+.3*Math.sin(z*.3-x*.27);
    const d=Math.min(Math.abs(x+88),Math.abs(x+69),Math.abs(z-69),Math.abs(z-51));
    if(density<-.5||d<.63&&density<.45)continue;
    const height=range(.23,.65)*(.79+density*.45)*(.39+.61*T.MathUtils.smoothstep(d,.45,1.8));
    const y=ground(x,z)-.037,angle=range(0,6.28);
    add(grass,x,y,z,.8,height,.8,angle,range(.55,1.17));
    if(density>.52&&i%3===0)add(flowers,x,y,z,.84,height+.11,.84,angle,1.21);
  }
}
