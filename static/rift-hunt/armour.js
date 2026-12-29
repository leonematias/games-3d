// The plates grow out of the same cross sections used by the body. The
// buried skirt hides the joins as the shoulder and tail flex.
import * as T from 'three';
const V=(...p)=>new T.Vector3(...p),tau=Math.PI*2;
const sides=[-1,1];
export function armour({rings,spike},detail){
  function plate(base,axis,u,w,d,h,sweep,seed,tint,bone){
    const v=V().crossVectors(axis,u);
    const n=detail?10:7,steps=detail?5:3;
    const radii=detail?[.77,1,.88,.63,.34,.002]:[.79,1,.69,.002];
    const level=detail?[-.53,.01,.28,.55,.78,1]:[-.53,0,.52,1];
    rings(n,steps,(t,a,j)=>{
      const r=radii[j]*(1+.081*Math.sin(3*a+seed)+.06*Math.cos(5*a-seed));
      const ridge=1-.29*Math.abs(Math.sin(a))*r;
      return base.clone().addScaledVector(axis,h*level[j]*ridge)
        .addScaledVector(u,w*r*Math.sin(a)).addScaledVector(v,d*r*Math.cos(a))
        .addScaledVector(sweep,Math.max(0,level[j]));
    },(c,i)=>{
      const t=Math.floor(i/n)/steps;
      c.setHex(tint).multiplyScalar((.24+1.04*t)*(.96+.089*Math.cos(i% n*2.2+seed)));
    },bone);
  }
  function shell(rows,body,tail){
    const profile=new T.CatmullRomCurve3(rows.map(([,y,w,h])=>V(y,w,h)),false,'catmullrom',.39);
    const along=new T.CatmullRomCurve3(rows.map(([z])=>V(0,0,z)),false,'catmullrom',.39);
    const bind=z=>[body,tail,T.MathUtils.smoothstep(-z,.854,2.058)];
    const sample=z=>{
      let l=0,r=1;
      for(let j=0;j<12;j++){
        const m=(l+r)/2;
        if(along.getPoint(m).z<z)l=m;else r=m;
      }
      return profile.getPoint((l+r)/2);
    };
    const rim=[0x967c59,0x907855,0x756552,0xb6986b,0x887965];
    for(let j=0;j<12;j++){
      const z=1.33-.265*j;
      const {x:y,y:w,z:h}=sample(z);
      const count=j===0||j>10?3:5;
      for(let i=-count;i<=count;i++){
        if(!detail&&i%2&&Math.abs(i)<count)continue;
        const seed=(j+1)*9.71+Math.abs(i)*3.72;
        const a=(i+(j%2?.16:-.16))*(1.51/count)+.021*Math.cos(seed);
        const u=Math.sin(a),v=Math.cos(a),k=.89+.13*Math.sin(seed);
        const edge=Math.abs(i)===count;
        const base=V(w*u,y+h*v-.034,z+.032*Math.cos(i*4+j));
        const normal=V(u*h,v*w,0).normalize();
        const tangent=V(normal.y,-normal.x,0);
        const size=(edge?.221:Math.abs(i)===3?.172:.114)*k;
        plate(base,normal,tangent,(edge?.195:.169)*Math.min(1,w+.21)*k,.191,size,
          V(u*.085,.027,-.134*k),seed,rim[(j+Math.abs(i))%5],bind);
        if(edge&&j<9&&j%2===0){
          spike(base.clone().addScaledVector(normal,-.057),base.clone().add(V(.26*u,.149,-.103)),
            base.clone().add(V(u*.533*k,.202,-.37)),.185,0xc3a776,body);
        }
      }
    }
    for(let j=0;j<7;j++){
      const z=-1.73-j*.23,{x:y,y:w,z:h}=sample(z);
      for(const s of sides)plate(V(s*w*.46,y+h*.74,z),V(.45*s,.893,0),V(.893,-.45*s,0),
        w*.58,.185,.137,V(.044*s,0,-.1),j,0x9e895f,bind);
    }
    // A flattened terminal knob with a central suture, paired lobes and
    // smaller lateral scutes along the reinforced handle.
    for(const s of sides){
      plate(V(s*.152,.793,-3.485),V(0,1,0),V(1,0,0),.295,.476,.288,V(.052*s,0,-.081),s,0xa08662,tail);
      plate(V(s*.152,.801,-3.485),V(0,-1,0),V(1,0,0),.292,.469,.233,V(.046*s,0,-.069),s,0x776248,tail);
    }
  }
  function frill(head){
    // A single dished shield, with fluted edges and an irregular sunburst
    // in the vertex colours. The rim is thicker than the inner panel.
    const n=detail?116:58,steps=detail?32:16;
    const red=new T.Color(0xa34b2b),umber=new T.Color(0x412a20),sand=new T.Color(0xc39961);
    const edge=(a,r,thick)=>{
      const x=Math.sin(a),y=Math.cos(a);
      const lip=.022*Math.cos(a*28)*r**6;
      return V(1.12*x*r*(1+.15*y+lip),1.97+1.214*r*(y+lip-.103*Math.exp(-x*x*32)),
        1.522-.686*r*y-.243*r*r*x*x+.081*r*Math.cos(a*4)+thick);
    };
    rings(n,steps,(t,a)=>{
      const r=.001+.999*Math.sin(t*Math.PI);
      return edge(a,r,-Math.cos(t*Math.PI)*(.262-.162*r+.064*r**11));
    },(c,i)=>{
      const a=i%n*tau/n,t=Math.floor(i/n)/steps,r=Math.sin(t*Math.PI);
      const streak=Math.sin(19*a+4*r)+.46*Math.sin(37*a+r);
      const vein=r+.034*streak+.097*Math.sin(5*a);
      c.setHex(0x644734).lerp(red,T.MathUtils.smoothstep(vein,.48,.78))
        .lerp(umber,T.MathUtils.smoothstep(vein,.81,.92))
        .lerp(sand,T.MathUtils.smoothstep(r,.961,1))
        .multiplyScalar(.83+.19*streak+.132*Math.cos(12*a));
    },head);
    for(let j=-10;j<=10;j++){
      const a=j*tau/28,base=edge(a,.94,.006);
      const v=V(Math.sin(a),Math.cos(a),-.43).normalize();
      const h=.164+.043*Math.cos(j*3.7);
      const cross=V(Math.cos(a),-Math.sin(a),0);
      plate(base,v,cross,.155,.094,h,V(0,.021,-.039),j,0xe6c28b,head);
    }
  }
  return {plate,shell,frill};
}
