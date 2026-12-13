import {drawStreets} from './navigation.js';
import {BRIDGE_X,DOWNTOWN_Z,EDGE,routeFrom,streetRoute} from './streets.js';

const colors={vista:'#ffb68e',mission:'#f7c352',garage:'#a4dbbf',dealer:'#b9c8ee'};
const letters={vista:'★',mission:'◆',garage:'G',dealer:'D'};

export function cityMap(dialog,apply,close){
  const canvas=dialog.querySelector('#atlas'),ctx=canvas.getContext('2d');
  const list=dialog.querySelector('#map-stops'),submit=dialog.querySelector('#set-gps');
  let choices=[],selected,active,cab,bridgeOpen,buildings,pins=[];
  function draw(){
    if(!dialog.open)return;
    const w=canvas.clientWidth,h=canvas.clientHeight,ratio=Math.min(devicePixelRatio,2);
    if(!w||!h)return;
    canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);ctx.setTransform(ratio,0,0,ratio,0,0);
    const scale=Math.min((w-32)/1230,(h-52)/(2*EDGE-DOWNTOWN_Z+30));
    const xx=x=>w/2+(x-65)*scale,zz=z=>h/2+(z-DOWNTOWN_Z/2)*scale;
    drawStreets(ctx,w,h,scale,xx,zz);
    // Draw the same building footprints and bridge landings used by the driver.
    ctx.fillStyle='#69796d';ctx.strokeStyle='#40554c';ctx.lineWidth=.65;
    for(const b of buildings){
      const x=xx(b.x-b.w/2),z=zz(b.z-b.d/2);
      ctx.fillRect(x,z,b.w*scale,b.d*scale);ctx.strokeRect(x,z,b.w*scale,b.d*scale);
    }
    ctx.fillStyle=bridgeOpen?'#d8c797':'#b89966';
    ctx.fillRect(xx(BRIDGE_X)-scale,zz(DOWNTOWN_Z+EDGE),2*scale,(-DOWNTOWN_Z-2*EDGE)*scale);
    if(!bridgeOpen){
      ctx.strokeStyle='#ddad75';ctx.lineWidth=3;ctx.beginPath();
      ctx.moveTo(xx(BRIDGE_X-10),zz(-EDGE-10));ctx.lineTo(xx(BRIDGE_X+10),zz(-EDGE-10));ctx.stroke();
    }
    function label(text,x,y,align='center',color='#f8efdb'){
      ctx.textAlign=align;ctx.lineJoin='round';ctx.lineWidth=4;ctx.strokeStyle='#324f4e';ctx.strokeText(text,x,y);
      ctx.fillStyle=color;ctx.fillText(text,x,y);
    }
    ctx.font='700 15px Georgia';
    label('Lantern Key',xx(-396),zz(-92));
    label('Paloma Heights',xx(416),zz(-455));
    label('Downtown',xx(0),zz(DOWNTOWN_Z-EDGE)-10);
    label('Harbor District',xx(0),zz(EDGE)+20);
    ctx.font='600 12px sans-serif';
    label(bridgeOpen?'Meridian Bridge':'Meridian Bridge · Closed',xx(BRIDGE_X)-10,zz(DOWNTOWN_Z/2)+3,'right');
    const path=selected.path;
    ctx.lineJoin=ctx.lineCap='round';ctx.beginPath();
    path.forEach((p,i)=>i?ctx.lineTo(xx(p.x),zz(p.z)):ctx.moveTo(xx(p.x),zz(p.z)));
    ctx.lineWidth=6;ctx.strokeStyle='#523f24';ctx.stroke();ctx.lineWidth=3.5;ctx.strokeStyle='#ffd365';ctx.stroke();
    pins=[];
    for(const choice of choices){
      const x=xx(choice.point.x),y=zz(choice.point.z);
      pins.push({x,y,choice});
      ctx.fillStyle=choice.reason?'#687b76':colors[choice.type];ctx.strokeStyle='#203a33';ctx.lineWidth=2;
      ctx.beginPath();ctx.arc(x,y,9,0,Math.PI*2);ctx.fill();ctx.stroke();
      if(choice===selected){ctx.beginPath();ctx.arc(x,y,13,0,Math.PI*2);ctx.strokeStyle='#ffe9a6';ctx.stroke();}
      ctx.fillStyle='#1c332d';ctx.textAlign='center';ctx.font='bold 10px sans-serif';ctx.fillText(letters[choice.type],x,y+3.5);
      if(w>520&&choice.type!=='mission'){
        const left=choice.point.x<0||choice.site?.id==='vista-2'||choice.site?.id==='vista-0';
        ctx.font='600 13px sans-serif';
        label(choice.point.name,x+(left?-15:15),y+(choice.site?.id==='vista-1'?-9:4),left?'right':'left');
      }
    }
    ctx.save();ctx.translate(xx(cab.x),zz(cab.z));ctx.rotate(cab.yaw);
    ctx.beginPath();ctx.moveTo(0,-10);ctx.lineTo(6.5,6);ctx.lineTo(0,3);ctx.lineTo(-6.5,6);ctx.closePath();
    ctx.strokeStyle='#173c39';ctx.lineWidth=2.5;ctx.fillStyle='#fffbe9';ctx.fill();ctx.stroke();ctx.restore();
    ctx.font='600 11px sans-serif';
    label('Your taxi',xx(cab.x)+12,zz(cab.z)+13,'left');
    const from=16,to=from+50*scale,y=h-18;
    ctx.strokeStyle='#e8edda';ctx.lineWidth=1.5;ctx.beginPath();
    ctx.moveTo(from,y-4);ctx.lineTo(from,y);ctx.lineTo(to,y);ctx.lineTo(to,y-4);ctx.stroke();
    label('50 m',from,y-7,'left');
  }
  function select(choice){
    if(!choice||choice.reason)return;
    selected=choice;
    choices.forEach(c=>c.button.setAttribute('aria-pressed',String(c===selected)));
    draw();
  }
  function move(direction){
    const available=choices.filter(c=>!c.reason);
    const next=available[(available.indexOf(selected)+direction+available.length)%available.length];
    select(next);next?.button.focus();
  }
  function confirm(){if(selected&&!selected.reason)apply(selected.site);}
  canvas.onclick=e=>{
    const r=canvas.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;
    const hit=pins.filter(p=>!p.choice.reason).sort((a,b)=>Math.hypot(a.x-x,a.y-y)-Math.hypot(b.x-x,b.y-y))[0];
    if(hit&&Math.hypot(hit.x-x,hit.y-y)<17)select(hit.choice);
  };
  dialog.querySelector('#close-map').onclick=close;submit.onclick=confirm;
  dialog.addEventListener('cancel',e=>{e.preventDefault();close();});
  new ResizeObserver(draw).observe(canvas);
  return {move,confirm,open(options){
    ({cab,choices,bridgeOpen,active,buildings}=options);list.replaceChildren();
    for(const c of choices){
      const road=c.road??streetRoute(cab,c.point);c.path=routeFrom(cab,c.point,road);
      const meters=Math.round(c.path.reduce((sum,p,i)=>i?sum+Math.hypot(p.x-c.path[i-1].x,p.z-c.path[i-1].z):0,0));
      const b=document.createElement('button');b.type='button';b.className='atlas-stop';b.disabled=Boolean(c.reason);
      b.dataset.stop=c.site?.id??'mission';b.style.setProperty('--pin',colors[c.type]);
      const icon=document.createElement('b');icon.className='atlas-icon';icon.textContent=letters[c.type];icon.setAttribute('aria-hidden','true');
      const body=document.createElement('span'),category=document.createElement('small'),name=document.createElement('strong'),detail=document.createElement('span');
      category.textContent=c.label+(c.site===active?' · Active GPS':'');name.textContent=c.point.name;
      detail.textContent=c.reason||c.district+' · '+meters+' m';
      body.append(category,name,detail);b.append(icon,body);c.button=b;b.onclick=()=>select(c);
      b.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();e.stopPropagation();select(c);confirm();}};
      list.append(b);
    }
    dialog.showModal();select(choices.find(c=>c.site===active&&!c.reason)??choices.find(c=>!c.reason));
    selected.button.focus({preventScroll:true});
  }};
}
