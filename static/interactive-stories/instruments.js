import * as T from 'three';

// The dock monitor shows what the probe sees. Each instrument has a different
// before/after reading, so the last control has a visible physical consequence.
export function monitor(scene){
  const canvas=document.createElement('canvas');canvas.width=480;canvas.height=272;
  const c=canvas.getContext('2d'),map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  const panel=new T.Mesh(new T.PlaneGeometry(1.65,.94),new T.MeshBasicMaterial({map}));
  scene.add(panel);panel.visible=false;
  const names=['HYDROPHONE','FREQUENCY FILTER','SURVEY OVERLAY','DEPTH LINE','LAMP CAMERA',
    'HULL CAMERA','LATCH TEMPERATURE','SAMPLE CAPSULE','TOW TELEMETRY','SHAFT BEACON'];
  function line(points,color='#91ebec',width=6){
    c.strokeStyle=color;c.lineWidth=width;c.beginPath();
    points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.stroke();
  }
  function circle(x,y,r,color){c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fillStyle=color;c.fill();}
  function draw(index,done){
    c.fillStyle='#0c1a24';c.fillRect(0,0,480,272);
    c.strokeStyle='#3f646d';c.lineWidth=1;
    for(let x=18;x<480;x+=28)c.strokeRect(x,62,28,183);
    for(let y=62;y<245;y+=26)line([[18,y],[463,y]],'#3f646d',1);
    c.fillStyle='#f5bd78';c.font='bold 22px monospace';c.fillText(names[index],24,40);
    const wave=(f,noise=0)=>Array.from({length:112},(_,i)=>[20+i*4,156+28*Math.sin(i*f)+noise*Math.sin(i*2.6)]);
    if(index===0){
      line(Array.from({length:111},(_,i)=>[20+i*4,164-(done&&i%34>14&&i%34<20?69:0)]));
    }else if(index===1){line(wave(.14,done?0:32));}
    else if(index===2){
      line([[37,211],[85,193],[127,152],[191,171],[231,145]]);
      c.save();c.translate(231,145);c.rotate(done?0:Math.PI);line([[0,0],[44,-38],[76,-14],[146,-65]],'#f8c579');c.restore();
    }else if(index===3){
      const y=done?93:204;line([[240,65],[240,y]]);circle(240,y+12,12,'#f8c579');
      line(wave(.11).map(([x,y])=>[x,185+y*.12]));if(done)circle(240,y+33,6,'#78cee5');
    }else if(index===4||index===5){
      c.fillStyle='#4e666c';c.fillRect(109,102,260,98);
      for(const x of [125,352])for(const y of [119,181])circle(x,y,6,'#d3dfd9');
      if(index===5&&done){c.fillStyle='#e2ece1';c.font='bold 37px monospace';c.fillText('KESTREL',157,166);}
      if(!done)for(let i=0;i<64;i++)circle(70+(i*97)%334,84+(i*63)%142,5+(i%10),'#afc6c9');
    }else if(index===6){
      line([[56,202],[144,202],[187,done?116:194],[252,done?116:194],[292,202],[425,202]],'#ffaf68');
    }else if(index===7){
      c.strokeStyle='#a9d8e2';c.lineWidth=7;c.strokeRect(124,131,229,57);
      c.fillStyle='#ffb46b';c.fillRect(done?352:385,121,12,78);circle(218,150,10,'#9cdded');
    }else if(index===8){
      line([[38,207],[121,191],[210,102],[294,176],[421,194]],'#a3b1aa',15);
      line(done?[[60,93],[108,104],[165,142],[183,159]]:[[60,93],[163,81],[311,117]],'#f6ba73');
    }else{
      line([[28,208],[179,198],[216,221],[262,198],[446,200]],'#addce1',9);
      line([[271,191],[271,130]],'#d3ded6');circle(271,125,8,done?'#ffc274':'#59737c');
      if(done)for(const r of [23,44,65]){c.beginPath();c.arc(271,125,r,Math.PI,2*Math.PI);c.strokeStyle='#ffd78d';c.lineWidth=4;c.stroke();}
    }
    map.needsUpdate=true;
  }
  return {hide(){panel.visible=false;},show(index,side,done){
    panel.visible=true;panel.position.set(side*1.92,2.98,-3.75);draw(index,done);
  }};
}
