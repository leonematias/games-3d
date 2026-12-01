import * as T from 'three';
import {canvasTexture} from './city.js';

export function fitCabTrim(body,brakes){
  const tail=body.getObjectByName('Tail');
  const lens=canvasTexture(512,192,c=>{
    const fill=c.createLinearGradient(0,0,0,192);fill.addColorStop(0,'#d6c5b6');fill.addColorStop(.28,'#fff6ec');fill.addColorStop(.71,'#f4dfd6');fill.addColorStop(1,'#c4b8b2');
    c.fillStyle=fill;c.fillRect(0,0,512,192);
    
    for(let x=3;x<509;x+=6){c.fillStyle='rgba(255,218,174,.22)';c.fillRect(x,5,2,182);}
    for(let y=7;y<190;y+=13){c.fillStyle='rgba(61,9,13,.55)';c.fillRect(0,y,512,2);}
    c.strokeStyle='#582020';c.lineWidth=7;c.strokeRect(3,3,506,186);
  });
  const g=tail.geometry,p=g.attributes.position;g.computeBoundingBox();
  const b=g.boundingBox;let inner=1;for(let i=0;i<p.count;i++)inner=Math.min(inner,Math.abs(p.getX(i)));
  const uv=new Float32Array(p.count*2);
  for(let i=0;i<p.count;i++){
    uv[i*2]=(Math.abs(p.getX(i))-inner)/(b.max.x-inner);
    uv[i*2+1]=(p.getY(i)-b.min.y)/(b.max.y-b.min.y);
  }
  g.setAttribute('uv',new T.BufferAttribute(uv,2));
  const filament=canvasTexture(256,96,c=>{
    c.fillStyle='black';c.fillRect(0,0,256,96);
    for(let band=0;band<5;band++){c.fillStyle=band%2?'#77473b':'#dcae92';c.fillRect(14,14+band*13,228,9);}
    c.fillStyle='black';c.fillRect(0,60,76,36);c.fillRect(194,0,62,47);
  });
  tail.material=new T.MeshPhysicalMaterial({map:lens,emissive:0xc91f0d,emissiveMap:filament,emissiveIntensity:.12,vertexColors:true,roughness:.21,clearcoat:.98});brakes.push(tail.material);
  const seam=new T.LineBasicMaterial({color:0x604a27,transparent:true,opacity:.62});
  const paint=body.getObjectByName('Paint'),ray=new T.Raycaster(),down=new T.Vector3(0,-1,0);
  body.updateMatrixWorld(true);
  // The decklid outline follows the stamped surface rather than floating above it.
  const corners=[[-.69,1.39],[-.71,1.61],[-.73,2.06],[-.66,2.16],[.66,2.16],[.73,2.06],[.71,1.61],[.69,1.39]];
  const points=[];
  for(let i=0;i<corners.length-1;i++)for(let k=0;k<13;k++){
    const a=corners[i],d=corners[i+1],t=k/12;
    ray.set(new T.Vector3(a[0]+(d[0]-a[0])*t,2,a[1]+(d[1]-a[1])*t),down);
    const hit=ray.intersectObject(paint,false)[0];
    if(hit){const pt=hit.point.clone();pt.y+=.003;points.push(pt);}
  }
  body.add(new T.Line(new T.BufferGeometry().setFromPoints(points),seam));
  const badge=canvasTexture(256,48,c=>{
    c.fillStyle='#3f4945';c.fillRect(0,0,256,48);c.fillStyle='#ece2bb';c.textAlign='center';c.font='bold 33px Georgia';c.fillText('PALOMA',128,35);
  });
  const lettering=new T.Mesh(new T.PlaneGeometry(.25,.046),new T.MeshStandardMaterial({map:badge,roughness:.32}));lettering.position.set(-.264,.814,2.278);body.add(lettering);
  const stop=new T.Mesh(new T.BoxGeometry(.34,.055,.058),new T.MeshBasicMaterial({color:0x671318,toneMapped:false,transparent:true,opacity:.93,depthWrite:false}));
  stop.position.set(0,1.136,1.205);stop.renderOrder=2;body.add(stop);return stop.material;
}
