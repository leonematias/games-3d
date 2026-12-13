import * as T from 'three';
import {block,finish,group,inscription} from './models.js';
import {voyageTable} from './table.js';

export function room({step,decide,availability,notice}) {
  const canvas=document.querySelector('#room canvas');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let renderer;
  try {
    renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true});
  }catch{
    return {
      reset(){availability(true,'WebGL is unavailable. Use the buttons to play the scene.');},
      select:decide,
    };
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  const scene=new T.Scene();
  const camera=new T.OrthographicCamera(-5,5,5,-5,.1,70);
  camera.position.set(0,8.6,11.2);camera.lookAt(0,.55,.12);
  scene.add(new T.HemisphereLight(0xfff4dc,0xc3d7d6,2.05));
  const sun=new T.DirectionalLight(0xffedcb,2.12);sun.position.set(-3,8,4);sun.castShadow=true;
  Object.assign(sun.shadow.camera,{left:-6,right:6,top:6,bottom:-6});
  sun.shadow.mapSize.set(1024,1024);sun.shadow.normalBias=.012;scene.add(sun);
  const world=voyageTable(scene);
  const backdrop=group();scene.add(backdrop);
  block(backdrop,[7.98,2.88,.12],finish('#956b40'),0,1.39,-2.42);
  const print=new T.Mesh(new T.PlaneGeometry(7.8,2.70),new T.MeshBasicMaterial());
  print.position.set(0,1.39,-2.35);backdrop.add(print);
  const prints=new Map(), loader=new T.TextureLoader();
  const cards=[],ray=new T.Raycaster(),cursor=new T.Vector2();
  let current,stage=0,wrongTile,wrongTime=0;
  function removeCards(){
    for(const card of cards){
      card.removeFromParent();
      card.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.map?.dispose();o.material.dispose();}});
    }
    cards.length=0;
    wrongTile=null;
  }
  function tile(text,x,width,choiceId){
    const card=group();
    block(card,[width,.095,1.14],finish('#a47c45'),0,0,0);
    const face=inscription(text,width-.04,1.10,{font:'bold 61px Georgia'});
    face.position.y=.049;card.add(face);
    card.userData.choice=choiceId;
    card.position.set(x,.01,2.68);world.table.add(card);cards.push(card);
  }
  function renderStage(animate){
    world.show(current,stage,animate&&!reduced.matches);
    removeCards();
    if(step())step().choices.forEach((c,i)=>tile(c.label,i?1.85:-1.85,3.48,c.id));
    else tile(current.title,0,6.8,null);
  }
  function reset(page){
    current=page;stage=0;
    if(!prints.has(page.art)){
      const texture=loader.load(page.art,t=>{
        const ratio=t.image.width/t.image.height;
        const fraction=Math.min(1,ratio/(7.8/2.7));
        t.repeat.y=fraction;t.offset.y=(1-fraction)*.62;
      });
      texture.colorSpace=T.SRGBColorSpace;prints.set(page.art,texture);
    }
    print.material.map=prints.get(page.art);print.material.needsUpdate=true;
    availability(true);
    renderStage(false);
  }
  function select(id){
    const move=step();
    if(!move||!move.choices.some(c=>c.id===id))return;
    if(decide(id)){stage++;renderStage(true);}
    else{
      const i=move.choices.findIndex(c=>c.id===id);
      wrongTile=cards[i];wrongTime=performance.now();
      world.reject(i);
      const paragraph=current.lines.findIndex(line=>line.includes(move.clue))+1;
      notice(move.miss+' Look again at paragraph '+paragraph+'.');
    }
  }
  canvas.addEventListener('click',e=>{
    const rect=canvas.getBoundingClientRect();
    cursor.set((e.clientX-rect.left)/rect.width*2-1,1-(e.clientY-rect.top)/rect.height*2);
    ray.setFromCamera(cursor,camera);
    const hit=ray.intersectObjects(cards,true)[0];
    if(hit?.object.parent.userData.choice)select(hit.object.parent.userData.choice);
  });
  function resize(){
    const w=canvas.clientWidth,h=canvas.clientHeight,aspect=w/Math.max(1,h);
    const width=Math.max(8.85,7.8*aspect);
    camera.left=-width/2;camera.right=width/2;camera.top=width/aspect/2;camera.bottom=-camera.top;
    camera.updateProjectionMatrix();renderer.setSize(w,h,false);
  }
  new ResizeObserver(resize).observe(canvas);resize();
  renderer.setAnimationLoop(time=>{
    if(!current)return;
    world.tick(time,reduced.matches);
    if(wrongTile){
      const t=Math.min(1,(time-wrongTime)/500);
      wrongTile.rotation.z=reduced.matches?0:.055*Math.sin(t*Math.PI*4)*(1-t);
      if(t===1)wrongTile=null;
    }
    renderer.render(scene,camera);
  });
  return {reset,select};
}
