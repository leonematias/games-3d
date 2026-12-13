import * as T from 'three';

// Decode the active building's plate on demand. Keep only the two most recent
// studio source images and the shared plaster; GPU swatches belong to a visit.
const recent=new Map();
let plaster;
function fetchArt(key){
  const filename=key==='plaster'?'studio-plaster':'studio-art-'+key;
  return new T.ImageLoader().loadAsync('/games-3d/static/golden-fare/assets/'+filename+'.webp');
}
function source(key){
  if(key==='plaster'){
    plaster??=fetchArt(key).catch(error=>{plaster=null;throw error;});
    return plaster;
  }
  let request=recent.get(key);
  if(request)recent.delete(key);
  else{
    request=fetchArt(key);
    request.catch(()=>{if(recent.get(key)===request)recent.delete(key);});
  }
  recent.set(key,request);
  if(recent.size>2)recent.delete(recent.keys().next().value);
  return request;
}
const tile={
  casework:[1024,256,256,256],floor:[0,0,512,512],panel:[512,0,512,512],plaster:[0,0,512,512],
  scenery:[0,512,768,336],foyer:[768,512,512,512],secondPoster:[1024,0,256,256],hotel:[0,852,256,168],effects:[0,852,768,168]
};

export function studioCanvas(key,width,height,fallback,paint){
  const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
  const ctx=canvas.getContext('2d');ctx.fillStyle=fallback;ctx.fillRect(0,0,width,height);
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  let closed=false;map.addEventListener('dispose',()=>{closed=true;});
  source(key).then(image=>{
    if(closed)return;
    const draw=(name,x=0,y=0,w=width,h=height,trimX=0,trimY=0)=>{
      const [sx,sy,sw,sh]=tile[name];
      ctx.drawImage(image,sx+sw*trimX,sy+sh*trimY,sw*(1-2*trimX),sh*(1-2*trimY),x,y,w,h);
    };
    paint(draw,ctx);map.needsUpdate=true;
  }).catch(error=>console.warn('Could not load studio artwork',key,error));
  return map;
}
