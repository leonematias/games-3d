// Keep the curb marker and the dispatch card legible when the curb projects behind the card.
export function farePin(pin,ticket){
  let card=ticket.getBoundingClientRect();
  const measure=()=>{card=ticket.getBoundingClientRect();};
  new ResizeObserver(measure).observe(ticket);window.addEventListener('resize',measure);
  const range=pin.querySelector('#pin-range');
  return function place(projected,distance,visible){
    pin.hidden=!visible;if(!visible)return;
    let x=(projected.x*.5+.5)*innerWidth,y=(-projected.y*.5+.5)*innerHeight;
    let edge='';
    if(x+20>card.left-4&&x-20<card.right+4&&y>card.top-4&&y-48<card.bottom+4){
      const right=card.right+26,below=card.bottom+54;
      if(right<innerWidth-20&&right-x<below-y){x=right;edge='left';}
      else{y=below;edge='up';}
    }
    pin.style.left=x+'px';pin.style.top=y+'px';
    if(pin.dataset.edge!==edge)pin.dataset.edge=edge;
    const label=Math.round(distance)+' m';if(range.textContent!==label)range.textContent=label;
  };
}
