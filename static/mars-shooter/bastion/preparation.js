const rows=[
  ['Rebuild turret','Reinforce the forward station against direct hits.'],
  ['Brace barricade','Double the strength of the forward barrier.'],
  ['Treat wounded','Heal the squad and absorb the next hit on each suit.'],
  ['Restore power','Give the generator a second bank of cells.'],
  ['Emergency ammo','Carry another magazine, six shells and two missiles.']
];
export function preparation(team,deploy){
  const pane=document.createElement('section');
  pane.id='fieldPrep';pane.hidden=true;
  document.getElementById('film').append(pane);
  let index,remaining,choice;
  function paint(){
    pane.querySelector('time').textContent=Math.ceil(remaining)+' s';
    pane.querySelectorAll('li').forEach((node,i)=>node.classList.toggle('chosen',i+1===choice));
  }
  function start(i){
    index=i;remaining=20;choice=5;
    const alive=team.filter(s=>s.hp>0);
    pane.hidden=false;
    pane.innerHTML='<small>CONTACT IN <time></time> &nbsp; / &nbsp; '+alive.length+' ON COMMS</small>'+
      '<h2>'+['','Foundry line','Inner fort','South wall','Landing pad'][i]+'</h2>'+
      '<p>One job before wave 0'+(i+1)+'</p><ol>'+rows.map(([title,desc],j)=>{
        if(j===4&&i<3)desc='Carry another magazine and six extra shells.';
        if(i===4)desc=['Run the north turret on a reserve battery.','Buy the relay time against the Titan.','Patch Finn’s suit and absorb his next hit.','Bring the surviving stations and lights back online.',desc][j];
        return '<li><b>'+(j+1)+'</b><div><strong>'+title+'</strong><div>'+desc+'</div></div></li>';
      }).join('')+'</ol><p>1 – 5 &nbsp; SELECT &nbsp; / &nbsp; ENTER &nbsp; CONFIRM</p>';
    paint();
  }
  function commit(){pane.hidden=true;deploy(index,false,choice);}
  function input(code){
    if(code==='Enter')commit();
    else if(/^Digit[1-5]$/.test(code)){choice=Number(code.at(-1));paint();}
    else if(code==='ArrowUp'||code==='ArrowDown'){choice=1+(choice+(code==='ArrowUp'?3:5))%5;paint();}
    return true;
  }
  function update(dt){
    remaining-=dt;
    if(remaining<=0)commit();else paint();
  }
  return {start,input,update,get active(){return !pane.hidden;}};
}
