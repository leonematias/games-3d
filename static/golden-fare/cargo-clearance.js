// A tall coach or delivery van can fill the space between the ordinary chase
// camera and the trunk. Pull the view upward over the cab as that gap closes.
export function cargoClearance(traffic,solids){
  const high=traffic.filter(c=>c.line||c.style===8);
  let last=1,side=1,across=0;
  function slab(start,velocity,radius){
    if(Math.abs(velocity)<1e-6)return Math.abs(start)<=radius?[-Infinity,Infinity]:[Infinity,-Infinity];
    const a=(-radius-start)/velocity,b=(radius-start)/velocity;
    return a<b?[a,b]:[b,a];
  }
  return (cab,eye,aim,dt,snap,aspect)=>{
    const dx=eye.x-cab.x,dz=eye.z-cab.z,length=Math.hypot(dx,dz);
    if(length<.1){last=1;return 0;}
    let room=1,blocker=null;
    for(const car of high){
      const ox=cab.x-car.x,oz=cab.z-car.z;
      if(Math.abs(ox)>length+8||Math.abs(oz)>length+8)continue;
      const cs=Math.cos(car.yaw),sn=Math.sin(car.yaw);
      const lateral=slab(ox*cs+oz*sn,(dx*cs+dz*sn)/length,car.line?1.52:1.32);
      const longitudinal=slab(oz*cs-ox*sn,(dz*cs-dx*sn)/length,car.line?6.12:3.09);
      const entry=Math.max(lateral[0],longitudinal[0]),exit=Math.min(lateral[1],longitudinal[1]);
      if(exit<=0||entry>exit||entry>=length+.7)continue;
      const allowed=Math.max(1.15,entry-.60)/length;
      if(allowed<room){room=allowed;blocker=car;}
    }
    const sx=dz/length,sz=-dx/length;
    // At a tall rear obstacle look from the clearer shoulder. The normal street
    // horizon and both rear quarters remain visible as the repelling boom moves.
    function openSide(sign){
      let space=1;
      const tx=dx*.48+sx*sign*4.65,tz=dz*.48+sz*sign*4.65;
      for(const s of solids||[]){
        if(Math.abs(s.x-cab.x)>s.w/2+8||Math.abs(s.z-cab.z)>s.d/2+8)continue;
        const a=slab(cab.x-s.x,tx,s.w/2+.35),b=slab(cab.z-s.z,tz,s.d/2+.35);
        const start=Math.max(0,a[0],b[0]),end=Math.min(1,a[1],b[1]);
        if(start<end)space=Math.min(space,start);
      }
      return space;
    }
    if(blocker&&(last>.97||snap)){
      const away=(cab.x-blocker.x)*sx+(cab.z-blocker.z)*sz<0?-1:1;
      side=openSide(away)+.04>=openSide(-away)?away:-away;
    }
    last=snap?room:last+(room-last)*(1-Math.exp(-(room<last?19:4.4)*dt));
    if(last>.999){last=1;across=0;return 0;}
    const t=Math.min(1,(1-last)/.72),u=t*t*(3-2*t);
    const roomSide=openSide(side);
    const desired=4.65*side*u*roomSide;
    across=snap?desired:across+(desired-across)*(1-Math.exp(-12*dt));
    // A vehicle moving forward needs the lane beyond the cab in sight. Once
    // the eye has cleared the cargo box sideways it can move aft along its
    // flank, retaining the near rear corner and revealing the intersection.
    const portrait=Math.max(0,Math.min(1,(1.05-aspect)/.53));
    const depart=Math.max(0,Math.min(1,cab.speed/2.5));
    const clearFlank=Math.max(0,Math.min(1,(Math.abs(across)-1.95)/1.1));
    const aft=2.85*clearFlank*depart*portrait*roomSide;
    eye.x=cab.x+dx*(last+aft/length)+sx*across;eye.z=cab.z+dz*(last+aft/length)+sz*across;
    eye.y+=u*(1.05+1.9*(1-roomSide));
    aim.x=cab.x+(aim.x-cab.x)*(1-.87*u);
    aim.z=cab.z+(aim.z-cab.z)*(1-.87*u);
    // Narrow horizontal lenses need to follow the rear of the cab while the
    // camera moves sideways. Return the target to the road as the gap opens.
    const reframe=portrait*Math.min(1,(1-last)*2.75)*(1-.66*depart);
    aim.x+=(cab.x+dx/length*1.50-aim.x)*reframe;
    aim.z+=(cab.z+dz/length*1.50-aim.z)*reframe;
    aim.y-=.10*u;
    return portrait*depart*u*11;
  };
}
