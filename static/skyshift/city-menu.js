import {docks,SHOP,BAR,specials,parts,wallet,credit,ownedCar,tier,specs,fare} from './dispatch.js';
import {fleet} from './world.js';
import {directions} from './routes.js';

const $=id=>document.getElementById(id);
export const carSpec=index=>index===2&&ownedCar()||fleet[index];
export const model=car=>car.model||car.name;
export function cityMenu(s,show,choose,exchange){
  const balance=()=>'WALLET  $'+wallet.cash;
  const hire=(to,bonus)=>choose(fare(s.port,to,bonus));
  const close=['Back to hangar',()=>{}];
  function menu(){
    const order=[BAR,SHOP,...docks.map((_,i)=>i).filter(i=>i!==BAR&&i!==SHOP).sort((a,b)=>docks[a].id-docks[b].id)];
    const ports=order.filter(i=>i!==s.port);
    const p=docks[s.port];
    show('city',p.name+'   /   '+balance(),'San Paloma',
      'Choose a passenger fare, then board your cab. Every stop has an indoor hangar.',
      [...ports.map(i=>[docks[i].name,()=>hire(i,0)]),close]);
    ports.forEach((i,k)=>{
      const dest=docks[i],b=$('choices').children[k];
      const id=document.createElement('b');id.textContent=dest.id;
      const price=document.createElement('em');price.textContent='$'+fare(s.port,i).pay;
      const sub=document.createElement('span');
      sub.textContent=dest.room+'  ·  '+dest.y+' m';
      b.prepend(id);b.append(price,sub);b.style.setProperty('--tint',dest.color);
    });
    const map=document.createElement('div');map.className='plan';
    const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
    svg.setAttribute('viewBox','0 0 3600 2700');
    function pt(i){const q=docks[i];return q?[q.x+1800,q.z+1800]:[1800,1350];}
    function draw(ids,color,w){
      const path=document.createElementNS(ns,'polyline');
      path.setAttribute('points',ids.map(pt).join(' '));path.setAttribute('stroke',color);
      path.setAttribute('stroke-width',w);path.setAttribute('fill','none');svg.append(path);
      return path;
    }
    draw([0,12,9,11,3,2,4,1],'#467aa6',20);draw([0,10,8,5,6,7,1],'#509782',20);
    draw([0,14,1],'#c08646',20);draw([3,13,14,8],'#aa567f',20);draw([4,13,12],'#aa567f',15);
    const line=draw([],'#ffcc62',30);
    map.append(svg);
    docks.forEach((d,i)=>{
      const btn=document.createElement('button'),[x,z]=pt(i);
      btn.style.cssText='left:'+x/36+'%;top:'+z/27+'%;--tint:'+d.color;
      btn.textContent=d.id;btn.title=d.name;btn.setAttribute('aria-label',d.name+' map pin');
      btn.disabled=i===s.port;
      if(!btn.disabled){
        btn.onclick=()=>{$('panel').close();hire(i,0);};
        const row=$('choices').children[ports.indexOf(i)];
        for(const item of [btn,row]){
          item.onfocus=item.onmouseenter=()=>{
            line.setAttribute('points',directions(s.port,i).via.map(pt).join(' '));
            map.querySelector('.picked')?.classList.remove('picked');btn.classList.add('picked');
            map.dataset.route=d.name+'  /  $'+fare(s.port,i).pay;
          };
        }
      }
      map.append(btn);
    });
    map.dataset.route='YOU   /   '+p.name;
    $('prints').append(map);
  }
  function service(){
    if(s.port===SHOP)return garage();
    const p=docks[s.port],bar=s.port===BAR;
    const options=bar?[13,7,11]:[p.next];
    const bonus=bar?60:25;
    show('host',p.host+'   /   '+p.room,bar?'Last call':'A local fare',p.line,
      [...options.map(i=>[docks[i].name+'   ·   $'+fare(s.port,i,bonus).pay+'   (+$'+bonus+' tip)',()=>hire(i,bonus)]),
       ['All city fares',menu],close]);
  }
  function garage(message=''){
    const car=carSpec(s.index),stats=specs(car);
    const actions=[],notes=[];
    function item(name,desc,price,action){
      actions.push([name,action]);notes.push({desc,price});
    }
    for(const spec of specials){
      const owned=wallet.owned.includes(spec.id);
      const selected=car.id===spec.id;
      item((owned?selected?'Driving ':'Equip ':'Buy ')+model(spec),
        Math.round(specs(spec).max*3.6)+' km/h   ·   '+(spec.id==='911'?'Sprint coupe':'Grand tourer'),
        selected?null:owned?0:spec.price,()=>{
          if(owned)return equip(spec);
          show('deal','VECTOR MOTORS   /   '+balance(),model(spec)+'  ·  $'+spec.price,
            'Buy this car and park it in your bay? You keep your other cars and their parts.',
            [['Buy & equip',()=>equip(spec)],['Cancel',()=>garage()]]);
        });
    }
    if(car.id!=='018')item('Return to Sunbird 018','Factory taxi · your purchases stay in the garage',0,()=>equip(fleet[2]));
    for(const [key,name,cost,desc] of parts){
      const level=tier(car,key),price=cost*(1+level);
      item(name+'   '+level+'/2',desc+' per tier',level===2?null:price,()=>{
        if(level===2||wallet.cash<price)return garage();
        (wallet.mods[car.id]??={})[key]=level+1;
        const saved=credit(-price);
        garage(saved?name+' installed on '+model(car)+'.':'Installed for this session only.');
      });
    }
    function equip(spec){
      const price=spec.id==='018'||wallet.owned.includes(spec.id)?0:spec.price;
      if(wallet.cash<price)return garage();
      if(price)wallet.owned.push(spec.id);
      wallet.selected=spec.id;
      const saved=credit(-price);exchange();
      garage(saved?model(spec)+' is ready in your bay.':'Equipped for this session only.');
    }
    show('garage','VECTOR MOTORS   /   '+balance(),model(car)+'   ·   '+car.id,
      Math.round(stats.max*3.6)+' km/h   ·   '+stats.accel+' m/s² launch   ·   '+stats.brake+' m/s² brakes. '+
      (message||'Parts apply to this car on city routes.'),[...actions,['Choose next fare',menu],close]);
    notes.forEach(({desc,price},i)=>{
      const b=$('choices').children[i],sub=document.createElement('span');
      if(price)b.textContent+='   ·   $'+price;
      b.disabled=price===null||wallet.cash<price;
      sub.textContent=desc+(price>wallet.cash?'  ·  Need $'+(price-wallet.cash):'');b.append(sub);
    });
  }
  return {menu,service};
}
