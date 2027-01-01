// Signed clearance in metres. Rasterize only the bounding rectangle of each
// trail segment. Planting, movement, pursuit, and sight use the same boundary.
export function landscape(level){
  const edge=level.edge, n=edge*4+1;
  const field=new Float32Array(n*n).fill(-16);
  for(const [radius,...points] of level.paths){
    for(let i=1;i<points.length;i++){
      const [a,b]=points[i-1],[c,d]=points[i],u=c-a,v=d-b;
      const low=x=>Math.max(0,Math.floor(2*(edge+x-radius-16)));
      const high=x=>Math.min(n-1,Math.ceil(2*(edge+x+radius+16)));
      for(let j=low(Math.min(b,d));j<=high(Math.max(b,d));j++)
        for(let k=low(Math.min(a,c));k<=high(Math.max(a,c));k++){
          const x=k*.5-edge-a,z=j*.5-edge-b;
          const t=Math.min(1,Math.max(0,(x*u+z*v)/(u*u+v*v)));
          const value=radius-Math.sqrt((x-t*u)**2+(z-t*v)**2);
          field[j*n+k]=Math.max(value,field[j*n+k]);
        }
    }
  }
  function gap(x,z){
    const u=2*(x+edge),v=2*(z+edge);
    if(u<0||v<0||u>=n-1||v>=n-1)return -16;
    const i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,k=j*n+i;
    return (1-b)*((1-a)*field[k]+a*field[k+1])+b*((1-a)*field[k+n]+a*field[k+n+1]);
  }
  function river(z){
    const points=level.river;
    for(let i=1;i<points.length;i++){
      const [x,b]=points[i];
      if(z>b)continue;
      const [a,c]=points[i-1];
      return a+(x-a)*Math.max(0,(z-c)/(b-c))+.46*Math.sin(z*.29);
    }
    return points.at(-1)[0];
  }
  const bank=(x,z)=>Math.abs(x-river(z))-(2.9+.45*Math.cos(z*.23)+3.2*smooth((-z-78)/16));
  function smooth(t){t=Math.min(1,Math.max(0,t));return t*t*(3-2*t);}
  function ground(x,z){
    const h=.16*Math.sin(.53*x+.2*z)+.13*Math.cos(.43*z-.2*x)+.035*Math.sin(x*1.5+z);
    const ridge=smooth(-gap(x,z)/10)*(2+7*smooth((z-32)/22)+1.9*Math.cos(z*.29+x*.18));
    const valley=2.7*smooth((-x-40)/47)*smooth((z-45)/52);
    const shore=smooth((bank(x,z)+1.6)/3.3);
    // The arch overlooks a gentle descent and a level meadow.
    const meadow=smooth((-x-49)/12)*smooth((z-32)/10)*smooth((91-z)/14);
    return ridge+valley*(1-meadow)+h*(.34+.66*shore)*(1-.78*meadow)+.64*shore-.35;
  }
  return {gap,ground,river,bank};
}
