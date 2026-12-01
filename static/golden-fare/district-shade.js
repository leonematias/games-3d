import * as T from 'three';

// Depth of Meridian's fixed architecture as seen from the afternoon sun. The
// moving local shadow map supplies finer car, pedestrian, tree and curb shadows.
export async function shadeDowntown(scene){
  const atlas=await new T.TextureLoader().loadAsync('/games-3d/static/golden-fare/assets/meridian-depth.png');
  atlas.minFilter=atlas.magFilter=T.NearestFilter;atlas.generateMipmaps=false;
  const projection=new T.Matrix4().fromArray([0.00252473309, 0.00252186483, 0.00159381901, 0, -0.0, 0.00399965974, -0.00162773006, 0, 0.00320709338, -0.00198529785, -0.00125470859, 0, 1.42074236772, -0.9874777598, -0.56520318679, 1.0]);
  const uniforms={districtDepth:{value:atlas},districtProjection:{value:projection}};
  const materials=new Set();
  scene.traverse(mesh=>{
    if(!mesh.isMesh||!mesh.receiveShadow)return;
    for(const m of [].concat(mesh.material))if(m.isMeshLambertMaterial||m.isMeshStandardMaterial||m.isMeshPhongMaterial)materials.add(m);
  });
  const prefix='#if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0\n';
  const types=prefix+'varying vec3 vDistrictSun;\n#endif\n';
  const filter=prefix+`
    uniform sampler2D districtDepth;
    float buildingBlocks(vec2 uv,float z){
      vec2 packed=texture2D(districtDepth,uv).rg;
      return step(dot(packed,vec2(255./256.,255./65536.)),z);
    }
    float streetSun(float localShade,vec4 localPosition){
      vec2 edge=abs(localPosition.xy/localPosition.w*2.-1.);
      float weight=smoothstep(.78,1.,max(edge.x,edge.y));
      if(weight<.002 || localShade<.015 || any(lessThan(vDistrictSun.xy,vec2(.002))) ||
        any(greaterThan(vDistrictSun.xy,vec2(.998))))return localShade;
      vec2 size=vec2(1792.,1408.);
      vec2 p=vDistrictSun.xy*size-.5,uv=(floor(p)+.5)/size,f=fract(p);
      float z=vDistrictSun.z-.00080;
      float lower=mix(buildingBlocks(uv,z),buildingBlocks(uv+vec2(1./size.x,0.),z),f.x);
      float upper=mix(buildingBlocks(uv+vec2(0.,1./size.y),z),buildingBlocks(uv+1./size,z),f.x);
      return min(localShade,1.-weight*mix(lower,upper,f.y));
    }
    #endif
  `;
  const lit=T.ShaderChunk.lights_fragment_begin.replace(/getShadow\( directionalShadowMap\[ i \][^;]+?vDirectionalShadowCoord\[ i \] \)/,
    'streetSun($&,vDirectionalShadowCoord[ i ])');
  for(const m of materials){
    const existing=m.onBeforeCompile.bind(m),key=m.customProgramCacheKey();
    m.customProgramCacheKey=()=>key+'-meridian-sun';
    m.onBeforeCompile=(shader,renderer)=>{
      existing(shader,renderer);Object.assign(shader.uniforms,uniforms);
      shader.vertexShader=types+'uniform mat4 districtProjection;\n'+shader.vertexShader.replace('#include <worldpos_vertex>',
        '#include <worldpos_vertex>\n'+prefix+'vDistrictSun=(districtProjection*worldPosition).xyz*.5+.5;\n#endif');
      shader.fragmentShader=types+filter+shader.fragmentShader.replace('#include <lights_fragment_begin>',lit);
    };
    m.needsUpdate=true;
  }
}
