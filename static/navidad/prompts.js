import {clamp} from './mesh.js';
import {places} from './explore.js';

// Anchor each label to the prop, including the two actions by the dog.
// Restrict by room as well as distance so labels never point through the house.
const details={
  tv:['M3 5h18v12H3z M8 21h8 M12 17v4',0,7.5],
  juice:['M5 6h14l-2 15H7z M6 11h12 M15 11l2-9h4',0,5.5],
  water:['M12 2C9 7 5 10 5 14a7 7 0 0 0 14 0c0-4-4-7-7-12z M9 14q0 3 3 3',-2.6,0,'Regar'],
  tree:['M12 2 6 10h3l-5 7h16l-5-7h3z M12 17v5',-2.6,0],
  feed:['M2 11h20l-3 8H5z M6 11a3 3 0 0 1 3-4 3 3 0 0 1 6 0 3 3 0 0 1 3 4',-7.9,-3.68,'Dar de comer'],
  fetch:['M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0 M4 8q9 1 9 13 M12 3q0 10 9 12',-7.9,-3.68,'Jugar'],
  swim:['M2 13q3 3 6 0 4 3 8 0 3 3 6 0 M2 18q3 3 6 0 4 3 8 0 3 3 6 0 M5 11V6a2 2 0 0 1 4 0 M13 11V6a2 2 0 0 1 4 0 M5 9h8',-12.5,-6.1,'Nadar']
};
export function prompts(parent,activities,walk){
  const buttons=Object.entries(details).map(([key,[icon,min,max,short]])=>{
    const button=document.createElement('button');
    button.id='use-'+key;
    button.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+icon+'"/></svg><span></span><i></i>';
    const label=button.querySelector('span'),line=button.querySelector('i');
    button.onclick=()=>walk(...places[key].where,key);
    parent.append(button);
    const {where,target}=places[key];
    // Keep the match and the character's head clear of the pointer.
    const anchor=[...target];
    anchor[1]+=({tv:.23,juice:.34,tree:.27,water:.17})[key]||0;
    const anchors=[anchor];
    // From the walkway, only the far corner of the water may be visible.
    if(key==='swim')anchors.push([1.84,1.073,-11.77],[1.84,1.073,-7.88]);
    return {key,min,max,button,label,line,short,where,anchors};
  });
  return (pos,screen,star,headerBottom)=>{
    const w=innerWidth,h=innerHeight;
    const occupied=[star];
    for(const id of ['reverse','stick']){
      const b=document.getElementById(id).getBoundingClientRect();
      occupied.push({x:b.left+b.width/2,y:h,half:b.width/2,gap:h-b.top+27});
    }
    for(const item of buttons){
      const {button,key,min,max,where,anchors,short,line,label}=item;
      const near=pos.z>=min&&pos.z<=max&&Math.hypot(pos.x-where[0],pos.z-where[1])<=4.3;
      const point=near&&anchors.map(screen).find(([x,y,z])=>z>=0&&z<1&&x>=-.09*w&&x<=1.09*w&&y>=0&&y<=h);
      if(!point){button.hidden=true;continue}
      const [sx,sy]=point;
      button.hidden=false;
      const name=activities.label(key);
      if(item.nameShown!==name){
        item.nameShown=name;label.textContent=short||name;
        button.setAttribute('aria-label',name);
      }
      const half=button.offsetWidth/2;
      const top=headerBottom+29,bottom=h-(h<510?93:164);
      const above=[0,-51],below=[0,51],side=[sx>w/2?-half-62:half+62,0];
      const options=key==='feed'?[below,above]:[above,below];
      if(key==='tv'&&h<510)options.unshift(side);
      options.push(side,[0,-99],[0,99],[0,-147],[0,147]);
      const candidates=options.map(([dx,dy])=>[clamp(sx+dx,half+10,w-half-10),clamp(sy+dy,top,bottom)]);
      const [x,y]=candidates.find(([x,y])=>occupied.every(o=>
        Math.abs(o.x-x)>half+o.half+5||Math.abs(o.y-y)>o.gap))||candidates[0];
      occupied.push({x,y,half,gap:46});
      button.style.transform='translate('+Math.round(x-half)+'px,'+Math.round(y-22)+'px)';
      const dx=clamp(sx,5,w-5)-x,dy=sy-y;
      line.style.width=Math.hypot(dx,dy)+'px';
      line.style.transform='rotate('+Math.atan2(dy,dx)+'rad)';
    }
  };
}
