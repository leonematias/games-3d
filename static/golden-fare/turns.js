// A quadratic through the two lane tangents carries a car across the junction.
// Distance along the curve is integrated using the derivative of the curve.
export function planTurn(car,cross,dir){
  const vertical=car.axis==='z',cx=vertical?car.road:cross,cz=vertical?cross:car.road;
  const nx=vertical?dir:0,nz=vertical?0:dir;
  const outX=cx-nz*2.45,outZ=cz+nx*2.45;
  return {x0:car.x,z0:car.z,x1:vertical?car.x:outX,z1:vertical?outZ:car.z,
    x2:outX+nx*10,z2:outZ+nz*10,axis:vertical?'x':'z',road:cross,dir,u:0};
}
export function followTurn(a,dt){
  const t=a.turn,u=t.u,dx=2*((1-u)*(t.x1-t.x0)+u*(t.x2-t.x1)),dz=2*((1-u)*(t.z1-t.z0)+u*(t.z2-t.z1));
  t.u=Math.min(1,u+a.speed*dt/Math.max(2,Math.hypot(dx,dz)));
  const v=t.u,r=1-v;a.x=r*r*t.x0+2*r*v*t.x1+v*v*t.x2;a.z=r*r*t.z0+2*r*v*t.z1+v*v*t.z2;
  a.yaw=Math.atan2(dx,-dz);
  if(v===1){a.axis=t.axis;a.road=t.road;a.dir=t.dir;a.position=a.axis==='x'?a.x:a.z;a.avoid=0;a.turn=null;}
}
