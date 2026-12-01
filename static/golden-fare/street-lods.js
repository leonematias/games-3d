import * as T from 'three';
import {GLTFLoader} from '../castle-siege/vendor/GLTFLoader.js';
import {wardrobe} from './cab-occupants.js';

let library;
export function streetLods(){
  return library??=new GLTFLoader().loadAsync('/games-3d/static/golden-fare/assets/street-lods.glb').then(asset=>asset.scene);
}

// A solid mesh with photographs of the finished fleet baked onto its panels.
// All four wheels belong to the same draw. Braking still lights the tail lenses.
export function middleTraffic(scene,library,capacity,palette){
  const styles=['suv','hatch','van','suv','van','sedan','suv',null,'panel-van'];
  const near=new WeakSet(),models=styles.map((name,style)=>{
    if(!name)return null;
    const source=library.getObjectByName(name),g=source.geometry.clone(),uv=g.attributes.uv;
    for(let i=0;i<uv.count;i++)uv.setY(i,(uv.getY(i)+(style===8?7:style))/8);
    const brakes=new T.InstancedBufferAttribute(new Float32Array(capacity),1);
    brakes.setUsage(T.DynamicDrawUsage);g.setAttribute('braking',brakes);
    const m=new T.MeshStandardMaterial({map:source.material.map,metalness:.40,roughness:.255});
    const paint=new T.Color(palette[style===8?7:style]);
    m.onBeforeCompile=s=>{
      s.uniforms.fleetPaint={value:paint};
      s.vertexShader='attribute float _panel, braking; varying vec2 surface;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n surface=vec2(_panel,braking);');
      s.fragmentShader='uniform vec3 fleetPaint; varying vec2 surface;\n'+s.fragmentShader
        .replace('#include <map_fragment>','#include <map_fragment>\n vec3 photo=diffuseColor.rgb; if(abs(surface.x-1.)<.1)diffuseColor.rgb=fleetPaint;')
        .replace('#include <opaque_fragment>',`
          if(abs(surface.x-2.)<.1)outgoingLight=mix(photo,outgoingLight,.53);
          else if(abs(surface.x-1.)>.1)outgoingLight=mix(photo,outgoingLight,.20);
          if(surface.x>2.9)outgoingLight+=vec3(.58,.033,.009)*surface.y;
          #include <opaque_fragment>`);
    };
    const batch=new T.InstancedMesh(g,m,capacity);
    batch.name='Middle traffic '+style;batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
    batch.frustumCulled=false;batch.castShadow=batch.receiveShadow=true;batch.count=0;scene.add(batch);
    return batch;
  });
  return {
    begin(){for(const m of models)if(m)m.count=0;},
    detailed(car,d2){
      const threshold=near.has(car)?44:38;
      if(d2<threshold*threshold){near.add(car);return true;}
      near.delete(car);return false;
    },
    draw(car,matrix){
      const m=models[car.style],i=m.count++;
      m.setMatrixAt(i,matrix);m.geometry.attributes.braking.setX(i,car.braking?1:0);
    },
    end(){for(const m of models)if(m){m.visible=m.count>0;if(m.visible){m.instanceMatrix.needsUpdate=true;m.geometry.attributes.braking.needsUpdate=true;}}}
  };
}

// One indexed, atlas-textured draw bound to the live actor's original bones.
// The six wardrobe combinations share geometry across all walkers of each cast.
export function residentLods(library){
  const names=['sarah','coach-bea','mechanic-jo'],looks=new Map(),materials=new Map();
  return (model,index)=>{
    const name=names[index%names.length],key=index%6,source=library.getObjectByName(name);
    if(!looks.has(key)){
      const g=source.geometry.clone(),mask=g.attributes._tint,col=g.attributes.color;
      const tints=[null,...['jacket','pants_long','hair_long_wavy'].map(name=>new T.Color(wardrobe({name},index)))];
      for(let i=0;i<col.count;i++){
        const c=tints[mask.getX(i)];if(c)col.setXYZ(i,col.getX(i)*c.r,col.getY(i)*c.g,col.getZ(i)*c.b);
      }
      g.setAttribute('skinIndex',g.attributes._joints);g.setAttribute('skinWeight',g.attributes._weights);
      for(const attr of ['_joints','_weights','_tint'])g.deleteAttribute(attr);
      looks.set(key,g);
    }
    if(!materials.has(name)){
      const m=new T.MeshStandardMaterial({map:source.material.map,vertexColors:true,roughness:.83,side:T.DoubleSide});
      m.onBeforeCompile=s=>{
        s.vertexShader='attribute vec3 _patch; varying vec3 outfitPatch;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n outfitPatch=_patch;');
        s.fragmentShader='varying vec3 outfitPatch;\n'+s.fragmentShader.replace('#include <map_fragment>',
          T.ShaderChunk.map_fragment.replace('vMapUv','outfitPatch.xy+(2./96.+fract(vMapUv)*92./96.)*outfitPatch.z'));
      };
      materials.set(name,m);
    }
    const full=[];model.traverseVisible(o=>{if(o.isMesh)full.push(o);});
    const original=full.find(o=>o.isSkinnedMesh);
    const middle=new T.SkinnedMesh(looks.get(key),materials.get(name));
    middle.name='Street outfit';middle.frustumCulled=false;middle.receiveShadow=true;
    middle.visible=false;middle.bindMode=original.bindMode;middle.bind(original.skeleton,original.bindMatrix);
    middle.position.copy(original.position);middle.quaternion.copy(original.quaternion);middle.scale.copy(original.scale);
    original.parent.add(middle);
    return distanceSq=>{
      const threshold=middle.visible?20:25,active=distanceSq>threshold*threshold;
      if(active!==middle.visible){for(const part of full)part.visible=!active;middle.visible=active;}
      return active;
    };
  };
}
