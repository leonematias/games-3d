// Offsets in rest space follow the head through the existing skeletal animation.
// Use each actor's eye height as the reference for eyelids, brows and jaw.
export function expression(root) {
  const pieces = [];
  let eyeY;
  root.traverse(node=>{
    const name=node.material?.name;
    if (!name || !/^(eye_|face_brows|face_lashes|skin_head$|skin_kit_1$)/.test(name)) return;
    const position=node.geometry.attributes.position;
    if(name==='eye_white') {
      node.geometry.computeBoundingBox();
      const {min,max}=node.geometry.boundingBox;
      eyeY=(min.y+max.y)*.5;
    }
    pieces.push({name,position,base:position.clone()});
  });
  if(!eyeY) return ()=>{};
  return (time,speaking,uneasy)=>{
    const beat=(time+eyeY*7)%(uneasy?2.67:4.51);
    const blink=Math.exp(-((beat-.86)**2)/.0044);
    const breath=Math.sin(3.12*time);
    const brow=uneasy?.0046:.0011;
    const jaw=speaking?.003+.006*Math.sin(time*12)**2+.002*Math.sin(time*19):0;
    for(const {name,position,base} of pieces) {
      for(let i=0;i<base.count;i++) {
        const x=base.getX(i),y=base.getY(i),z=base.getZ(i),dy=y-eyeY;
        const inner=Math.max(0,1-Math.abs(x)/.054);
        if(name.startsWith('eye_')) {
          const focus=name==='eye_white'?0:.0013*Math.sin(time*1.32);
          position.setXYZ(i,x+focus,eyeY+dy*(1-.97*blink),z-.004*blink);
        } else if (name==='face_brows') {
          position.setY(i,y+brow*(inner-.27)+breath*.0009);
        } else if(name==='face_lashes'){
          position.setY(i,y-blink*.009);
        } else if(z>.085 && Math.abs(x)<.065) {
          const chin=Math.min(1,Math.max(0,(-dy-.046)/.021))*(.22+.78*inner);
          const lid=Math.exp(-(((Math.abs(x)-.029)/.016)**2+(dy/.015)**2));
          const smile=Math.exp(-((dy+.054)**2)/.00009)*Math.min(1,Math.abs(x)/.026)*inner;
          position.setXYZ(i,x,y-chin*jaw+smile*(uneasy?-.003:.003)-blink*dy*lid,z+.004*blink*lid-.25*jaw*chin);
        }
      }
      position.needsUpdate=true;
    }
  };
}
