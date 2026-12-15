import {fitSuit} from './powered-suit.js';
import {dressCrew,unitStripes} from '../armor.js';
import {personalize} from './field-gear.js';

export function suitUp(team,environment,sky,foley){
  const mats=dressCrew(team,environment,sky);
  const mark=unitStripes(mats);
  for(const s of team){
    personalize(s,mats,mark);
    fitSuit(s,s.mixer.getRoot(),foley);
  }
}

// Repeat fine abrasions in world coordinates, including on merged meshes.
export function ageMetal(fort){
  const processed=new Set();
  for(const root of [fort.root,fort.ship]){
    root.traverse(o=>{
      const m=o.material;
      if(!m?.isMeshStandardMaterial||processed.has(m))return;
      processed.add(m);m.color.multiplyScalar(.58);m.envMapIntensity=.45;
      m.onBeforeCompile=shader=>{
        shader.vertexShader='varying vec3 steelP;\n'+shader.vertexShader.replace('#include <begin_vertex>',
          '#include <begin_vertex>\nsteelP=(modelMatrix*vec4(position,1.)).xyz;');
        shader.fragmentShader='varying vec3 steelP;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
          #include <color_fragment>
          vec3 p=steelP;
          vec2 deck=p.xz;
          float scuff=fract(sin(dot(floor(p*65.),vec3(1.73,9.61,4.13)))*8525.);
          float grime=sin(13.*p.x+7.*p.z+5.*sin(p.z*14.))*sin(p.y*18.+sin(39.*p.x));
          diffuseColor.rgb*=.68+.4*scuff+.13*grime;
          vec2 seams=abs(fract(deck*vec2(1.,2.))-.5);
          if(abs(p.y-${fort.deck.toFixed(2)})<.07){
            diffuseColor.rgb*=.47+.53*smoothstep(.004,.027,min(seams.x,seams.y));
            if(length(seams)<.044)diffuseColor.rgb*=.28;
          }
        `);
      };
    });
  }
}
