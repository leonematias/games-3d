import * as T from 'three';

// The same instances are supplied to the offline shadow baker and live culler.
export function landmarks({land,shapes,byTile,materials,add,range,mud,roots,forestMaterial,tree,level}){
  const {ground,gap,bank}=land;
  function register(g,material,distance=46){
    g.userData.range=distance;
    byTile.push(material);
    return shapes.push(g)-1;
  }
  function rockMaterial(map,color){
    return forestMaterial(new T.MeshPhongMaterial({map,bumpMap:map,color,bumpScale:.29,shininess:9}),'stone');
  }
  const rock=new T.IcosahedronGeometry(1,2);
  const {position,uv}=rock.attributes;
  for(let i=0;i<position.count;i++){
    const x=position.getX(i),y=position.getY(i),z=position.getZ(i);
    const r=1+.093*Math.sin(11*x+6*z)*Math.cos(y*8)+.08*Math.sin(z*8+y*2);
    const block=v=>Math.sign(v)*Math.abs(v)**.61*r;
    position.setXYZ(i,block(x),block(y),block(z));
    uv.setXY(i,uv.getX(i)*3,uv.getY(i)*2);
  }
  rock.computeVertexNormals();
  const stone=register(rock,rockMaterial(mud,0x9aa7a2));
  const moss=register(rock,rockMaterial(roots,0x719442));
  const basalt=register(rock,rockMaterial(mud,0x798990),72);
  const umbrella=register(shapes[4].clone(),forestMaterial(materials[2].clone(),'crown'));
  const trunk=new T.CylinderGeometry(.64,1,1,15,10).translate(0,.5,0);
  const pos=trunk.attributes.position;
  for(let i=0;i<pos.count;i++){
    const y=pos.getY(i);
    pos.setX(i,pos.getX(i)*(1+.09*Math.sin(pos.getZ(i)*11))+.16*Math.sin(y*6));
    trunk.attributes.uv.setY(i,y*3);
  }
  trunk.computeVertexNormals();
  const fork=register(trunk,materials[0]);
  const pale=register(trunk,rockMaterial(roots,0xffebd8));
  const limb=register(new T.CylinderGeometry(.21,1,1,12,6).translate(0,.5,0),byTile[pale]);
  const bough=register(shapes[18].clone(),materials[1]);
  function crown(x,z,red,angle){
    const y=ground(x,z),r=range(.78,1.4),h=range(3.3,4.95);
    const base=angle??range(0,6.28),count=red?2:6;
    add(red?pale:fork,x,y-.2,z,r,h+.3,r,base,red?3.4:1.9);
    for(let i=0;i<6;i++)add(1,x,y,z,r*.49,h*.84,r,base+i*1.047,1.25);
    for(let j=0;j<count;j++){
      const a=base+j*6.283/count,span=range(3.5,5.6),lift=red?range(5.5,7.8):range(2,3.8);
      const u=Math.sin(a),v=Math.cos(a);
      if(red){
        const reach=Math.hypot(span,lift*.63);
        add(limb,x,y+h-.6,z,.65*r,reach*1.08,.65*r,a,4.6,Math.atan2(span,lift*.63));
        add(bough,x+u*span*.62,y+h-.6+lift*.38,z+v*span*.62,3,4,2.7,a+1.32,1.88);
      }else add(bough,x,y+h-.54,z,5,lift,span,a,1.66);
      const bx=x+u*span,bz=z+v*span,by=y+h-.54+.63*lift;
      for(let k=0;k<5;k++){
        const t=a+2.4*k;
        add(umbrella,bx+1.4*Math.sin(t),by+range(-.84,.16),bz+1.4*Math.cos(t),
          range(4.1,6.9),red?3.8:2.65,2,t,range(.75,1.45),range(-.65,.65));
      }
    }
  }
  // Vary trunk spacing along the dense outer edge. Arch and waterfall
  // openings stay free of competing trunks.
  const signature=[];
  for(const side of [-1,1]){
    for(const [x,z,a] of [[88.7,1,1.57],[75,-8,1.57],[90,-21,1.26],[17,13,.4],[13,27,.09],[37,18,.7]]){
      const px=side*x,pz=z+(side<0?-.85:0);
      if(gap(px,pz)>-.5)continue;
      signature.push([px,pz]);crown(px,pz,side>0,a);
    }
  }
  for(let z=-114;z<114;z+=1.32)for(let x=-114;x<114;x+=1.32){
    const px=x+range(-.43,.43),pz=z+range(-.43,.43),d=gap(px,pz);
    if(signature.some(([a,b])=>(a-px)**2+(b-pz)**2<5)||d>-.61||d< -2.18||bank(px,pz)<.14||pz< -98&&Math.abs(px)<17)continue;
    const grove=Math.abs(px)>48&&pz<19&&pz> -52;
    if(grove&&signature.every(([a,b])=>(a-px)**2+(b-pz)**2>90)){
      signature.push([px,pz]);crown(px,pz,px>0);continue;
    }
    if(pz>43&&px< -27&&range(0,1)<.31){
      const h=range(1.3,4.8);
      add(stone,px,ground(px,pz)+.3,pz,1.52,h,1.41,x,1.37);
      add(moss,px,ground(px,pz)+h,pz,1.41,.37,1.4,x,1.21);
    }else tree(px,pz,range(.72,1.28),range(0,1)<.69);
  }
  for(let i=0;i<5300;i++){
    const x=range(-119,119),z=range(-119,119),d=gap(x,z);
    if(d< -2.15&&bank(x,z)>0&&!(z< -97&&Math.abs(x)<13))tree(x,z,range(.36,1.14),false);
  }
  // Quiet Valley gateway
  for(let i=0;i<=18;i++){
    const a=i*Math.PI/18,x=-88+6.52*Math.cos(a),z=88+.39*Math.sin(5*a),y=2.3+6.6*Math.sin(a);
    add(stone,x,y,z,range(1.74,2.37),range(1.38,2.1),range(1.5,2.3),a,1.65);
    add(moss,x,y+1.51,z,1.85,.57,1.96,a,1.78);
    add(5,x,y+1,z+1.82,range(1.1,2.8),range(2,4.5),1,a*.38,.92);
    add(4,x,y+1.44,z,3.3,1.68,1,a,.92);
  }
  // Basalt ledges span the head of the river.
  for(let i=-10;i<=10;i++){
    const x=i*2.05,z=-108+Math.abs(x)*.17,h=range(14.2,15.7);
    add(basalt,x,h*.45,z,1.62,h*.55,2.7,i*.23,1.85);
    add(moss,x,h,z,1.83,.75,2.55,i,1.64);
    add(5,x,h,z+2.5,3.4,range(2,5),1,0,1.06);
    if(Math.abs(x)>6)add(stone,x,2,z+3,2.1,range(2,6),2.1,i,1.26);
  }
  for(let i=0;i<1100;i++){
    const z=range(-101,104),x=land.river(z)+range(-7,7);
    if(Math.abs(bank(x,z))>1.24)continue;
    const r=range(.13,.91);
    add(stone,x,ground(x,z)-.14,z,r,r*.65,r*1.17,x,1.57);
  }
  // Two umbrella trees overhang the animals' feeding stops. Broad low
  // limbs carry the smaller animal's forage below the adult crown.
  for(const [x,z] of level.pasture){
    const y=ground(x,z),inward=x< -85?1:-1;
    add(0,x,y-.23,z,1.07,14.1,1.07,0,1.18);
    for(let j=0;j<7;j++){
      const a=j*2.4;
      add(1,x,y,z,.58,3.2,1.32,a,.84);
      const length=range(3.6,5.1),height=range(3.2,5.4);
      add(18,x,y+9.25,z,4.3,height,length,a,1.25);
      for(let n=0;n<6;n++){
        add(4,x+length*Math.sin(a)+range(-1.4,1.4),y+9.1+height*.61+range(-.7,.5),
          z+length*Math.cos(a)+range(-1.4,1.4),5.7,range(2.4,4.1),1.6,n*1.6,1.22,range(-.65,.65));
      }
    }
    for(const [h,w] of [[5.97,6.6],[9.47,3.55]]){
      const side=h<7?1.98:0;
      add(18,x,y+h-1.7,z,2.1,2.6,w,inward*1.57+side*.154,1.18);
      for(let i=0;i<12;i++){
        const dx=inward*(w+range(-1.15,.55)),dz=range(-1.05,1.05)-inward*side;
        add(4,x+dx,y+h+range(-.26,.52),z+dz,range(2.2,3.4),2.18,1.1,i*1.76,1.32,range(-.7,.7));
        if(i%3===0)add(5,x+dx,y+h+.51,z+dz,1.37,1.65,1,i,.86);
      }
    }
  }
  // Broken, vine-covered escarpment at the far side of the basin.
  for(let j=0;j<19;j++){
    const x=-111+j*2.6,z=35+range(-1.6,1.6),h=range(9,15)+4*Math.cos(j*.6);
    add(basalt,x,h*.45,z,range(1.9,3.3),h*.61,2.5,j,1.62);
    add(moss,x,h,z,2.68,1.42,2.65,j,1.82);
    add(5,x,h,z+2.3,3.7,range(3.7,8),1,.21,1.33);
    add(4,x,h-.9,z,5.4,4.3,1,j,1.22);
  }
  return {umbrella};
}
