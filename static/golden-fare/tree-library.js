import * as T from 'three';
import {mergeGeometries} from '../destructable-meshes/vendor/BufferGeometryUtils.js';

// Coordinates use the library ginkgo's height as one unit. Meridian's tip
// is the center of the final bark ring; its side shoot starts one quarter
// of the way back down the limb. The harbor uses its existing shoot origins.
const ginkgoForks=[
  {harbor:[.014,.562,.202],tip:[.01444,.56351,.20360],side:[.0124,.5246,.1756]},
  {harbor:[.149,.600,.030],tip:[.15003,.59753,.03041],side:[.1294,.5539,.0262]},
  {harbor:[-.160,.615,.058],tip:[-.16027,.61454,.05698],side:[-.1382,.5686,.0491]},
  {harbor:[-.067,.550,-.119],tip:[-.06671,.54650,-.11860],side:[-.0575,.5099,-.1023]},
  {harbor:[.068,.497,-.101],tip:[.06601,.49547,-.09909],side:[.0569,.4659,-.0855]}
];

function withGinkgoSprays(tree,leafIndex,meridian){
  const positions=[],uvs=[];
  for(const {harbor,tip,side} of ginkgoForks){
    const end=meridian?tip:harbor;
    const heading=Math.atan2(end[2],end[0]);
    for(const fork of [-1,1]){
      const lateral=meridian&&fork<0;
      const [x,y,z]=lateral?side:end;
      const angle=heading+fork*(lateral?1.05:.56),dx=Math.cos(angle),dz=Math.sin(angle);
      const width=fork<0?.052:.064,height=fork<0?.105:.132;
      function vertex(u,v){
        const reach=v*(.064+.020*v)+.019*(1-Math.abs(u))*(1-Math.abs(v-.55));
        const across=u*width*(.58+.42*Math.sin(Math.PI*v));
        const along=reach-(meridian?.019*.45:.009);
        positions.push(x+along*dx-across*dz,y+v*height-.012*u*u,z+along*dz+across*dx);
        // The TGC loader keeps image V=0 at the top. The stem occupies the
        // center of row .97, just inside the transparent bottom margin.
        uvs.push((u+1)*.5,meridian?.97*(1-v):v);
      }
      for(const left of [-1,0]){
        const right=left+1;
        for(const [base,top] of [[0,.56],[.56,1]]){
          vertex(left,base);vertex(right,base);vertex(left,top);
          vertex(right,base);vertex(right,top);vertex(left,top);
        }
      }
    }
  }
  const shoots=new T.BufferGeometry();
  shoots.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  shoots.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));shoots.computeVertexNormals();
  for(const [name,attr] of Object.entries(tree.attributes)){
    if(shoots.hasAttribute(name))continue;
    const fill=name==='color'?1:0;
    shoots.setAttribute(name,new T.BufferAttribute(new attr.array.constructor(positions.length/3*attr.itemSize).fill(fill),attr.itemSize,attr.normalized));
  }
  const merged=mergeGeometries([tree,shoots],false),n=tree.getAttribute('position').count;
  if(tree.groups.length)for(const group of tree.groups)merged.addGroup(group.start,group.count,group.materialIndex);
  else merged.addGroup(0,n,leafIndex);
  // Existing leaf faces are the final group in the original library mesh.
  // Coalesce adjoining leaves to keep the same resident draw count.
  const last=merged.groups.at(-1);
  if(last.materialIndex===leafIndex&&last.start+last.count===n)last.count+=positions.length/3;
  else merged.addGroup(n,positions.length/3,leafIndex);
  shoots.dispose();return merged;
}

// Normalize each species about its own trunk. The library assets use different native units.
export async function loadStreetTrees(library){
  const species=[['GinkgoTree','ginkgo'],['ItalianCypress','cypress'],['JapaneseMaple','maple'],['AmericanElm','elm']];
  return Promise.all(species.map(async ([name,leafTexture])=>{
    const src=await library('Trees/'+name,leafTexture);
    src.updateMatrixWorld(true);
    const box=new T.Box3().setFromObject(src),height=box.max.y-box.min.y;
    const scale=new T.Matrix4().makeScale(1/height,1/height,1/height);
    scale.multiply(new T.Matrix4().makeTranslation(0,-box.min.y,0));
    const parts=[];
    src.traverse(o=>{
      if(!o.isMesh)return;
      const g=o.geometry.clone().applyMatrix4(o.matrixWorld).applyMatrix4(scale);
      const materials=Array.isArray(o.material)?o.material:[o.material];
      let leafIndex=-1;
      for(const [i,mat] of materials.entries()){
        if(mat.transparent||mat.alphaTest>0){
          leafIndex=i;mat.transparent=false;mat.alphaTest=name==='GinkgoTree'?.31:.36;mat.alphaToCoverage=true;mat.depthWrite=true;
          // Upright needles transmit some sky light between the dark branches.
          if(name==='ItalianCypress'){
            mat.emissiveMap=mat.map;mat.emissive.setRGB(.22,.25,.18);mat.emissiveIntensity=.85;
          }
        }
        mat.side=T.DoubleSide;
      }
      if(name==='GinkgoTree'&&leafIndex>=0){
        parts.push({
          g:withGinkgoSprays(g,leafIndex,false),
          downtownGeometry:withGinkgoSprays(g,leafIndex,true),
          m:o.material
        });
        g.dispose();
      }else parts.push({g,m:o.material});
    });
    return parts;
  }));
}
