import * as T from 'three';

export function createRenderer(canvas,targetDepthBits){
  const options={antialias:true,stencil:true};
  const context=canvas.getContext('webgl2',options)||canvas.getContext('webgl',options);
  if(!context)throw new Error('WebGL unavailable');
  // A short near plane lets the camera clear door jambs. With only 16
  // depth bits it also puts millimetres of trim in the same depth bin.
  const logarithmicDepthBuffer=(targetDepthBits??context.getParameter(context.DEPTH_BITS))<24;
  return new T.WebGLRenderer({canvas,context,logarithmicDepthBuffer});
}

// Blend toward the next mip level so woven fabrics, tile patterns and
// foliage don't alternate between bright and dark samples during a pan.
const filteredMap=T.ShaderChunk.map_fragment.replace(
  'texture2D( map, vMapUv )','texture2D( map, vMapUv, 0.65 )');
export function filterMap(shader){
  shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',filteredMap);
}
