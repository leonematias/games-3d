import * as T from 'three';

// Continue the original cylindrical shoreline into a closed sky above the rooftops.
export function baySky(map){
  const sunset={value:0};
  const profile=[[-135,490],[135,490],[184,477],[236,445],[280,395],[318,329],
    [349,251],[371,168],[384,85],[389,0]];
  const points=profile.map(([y,r])=>new T.Vector2(r,y));
  const shell=new T.LatheGeometry(points,96);
  const uv=shell.getAttribute('uv');
  for(let i=0;i<uv.count;i++)uv.setY(i,i%points.length===0?0:1);
  const material=new T.MeshBasicMaterial({map,side:T.BackSide,fog:false,toneMapped:false,depthWrite:false});
  material.onBeforeCompile=shader=>{
    shader.uniforms.sunset=sunset;
    shader.vertexShader='varying vec3 skylineRay; varying float skyHeight;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n skyHeight=position.y;skylineRay=(modelMatrix*vec4(position,1.)).xyz-cameraPosition;');
    // The panorama represents the distant shore. Its backdrop must survive a
    // high camera angle without being cut by the lens's geometry far plane.
    shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',
      '#include <project_vertex>\n gl_Position.z=gl_Position.w*.99999;');
    shader.fragmentShader='uniform float sunset; varying vec3 skylineRay; varying float skyHeight;\n'+shader.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\n diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.052,.145,.295),smoothstep(135.,370.,skyHeight));if(sunset>0.){vec3 dir=normalize(skylineRay);float r=distance(dir,normalize(vec3(-1.,.22-.29*sunset,-.11)));diffuseColor.rgb*=mix(vec3(1.),vec3(.95,.46,.61),sunset);diffuseColor.rgb+=vec3(.84,.31,.06)*exp(-r*4.)+vec3(1.,.86,.39)*(1.-smoothstep(.032,.033,r));}');
  };
  const sky=new T.Mesh(shell,material);sky.name='San Paloma sky';
  sky.userData.sunset=sunset;
  sky.scale.x=-1;sky.rotation.y=1.3;sky.renderOrder=-5;sky.frustumCulled=false;sky.position.y=114;
  sky.onBeforeRender=(_renderer,_scene,camera)=>{
    const world=camera.matrixWorld.elements;
    sky.position.x=world[12];sky.position.z=world[14];sky.updateMatrixWorld();
  };
  return sky;
}
