import * as T from 'three';

const V=(...p)=>new T.Vector3(...p),sides=[-1,1],{lerp}=T.MathUtils;

// Use one jaw profile for the lip, upper palate, mandible and both tooth
// rows. Each station is [length, width, gum, brow height, chin height].
export function muzzle(sculpt,detail,kind,coat,head,jaw){
  const {sections,oval,spike}=sculpt;
  const croc=kind==='croc',compy=kind==='compy';
  const rows=croc?[
    [.73,.011,.43,.54,.36],[1.036,.392,.421,.767,.215],[1.29,.412,.393,.717,.179],
    [1.48,.336,.406,.606,.228],[1.61,.259,.392,.538,.241],[1.826,.238,.423,.521,.278],
    [2.034,.212,.403,.519,.276],[2.244,.21,.414,.567,.303],
    [2.359,.23,.437,.598,.311],[2.448,.184,.425,.542,.336],[2.497,.029,.427,.479,.357]]:
    [[.584,.011,1.31,1.432,1.25],[.68,.114,1.318,1.519,1.226],
    [.775,.145,1.319,1.552,1.214],[.845,.149,1.328,1.546,1.216],
    [.925,.127,1.319,1.49,1.232],[1.004,.096,1.318,1.446,1.253],
    [1.123,.072,1.329,1.416,1.265],[1.185,.066,1.326,1.41,1.274],
    [1.227,.045,1.331,1.397,1.286],[1.241,.002,1.342,1.366,1.312]];
  if(compy)for(const row of rows){
    row[1]*=.85;row[3]-=.011;row[4]+=.006;
    if(row[0]>.92)row[0]=.92+(row[0]-.92)*1.17;
  }
  const gap=croc?.031:.011;
  const skull=[],chin=[],palate=[],tongue=[];
  for(const [z,w,y,roof,floor] of rows){
    skull.push([z,(roof+y)/2,w,(roof-y)/2]);
    chin.push([z,(y-gap+floor)/2,w*.91,(y-gap-floor)/2]);
    palate.push([z,y+gap*.12,w*.94,gap*.76]);
    tongue.push([z,y-gap*1.51,w*.775,gap*(.97+.21*Math.sin(16*z))]);
  }
  sections(skull,coat,head,croc?1:3,false,.705);
  sections(chin,croc?0x9e8e65:0xb49771,jaw,1,false,.782);
  sections(palate,0x4c1b14,head,2,false,.61);
  sections(tongue,(c,i,p)=>{
    const forward=(p.getZ(i)-rows[0][0])/(rows.at(-1)[0]-rows[0][0]);
    const groove=Math.exp(-Math.abs(p.getX(i))*1.62/gap);
    c.setHex(0x76221e).multiplyScalar((.24+.83*forward)*(.98-.51*groove));
  },jaw,4,false,.74);
  const n=croc?19:12,first=croc?1.345:.86,last=rows.at(-2)[0];
  // A tooth starts inside the lip. Staggered sockets keep the interlocking
  // rows visible when the jaw is nearly shut.
  for(const s of sides)for(let j=0;j<n;j++){
    for(const lower of [false,true]){
      if(lower&&!detail)continue;
      const z=lerp(first,last,(j+(lower?.43:0)+.07*Math.sin(j*3.8))/n);
      const k=rows.findIndex(row=>row[0]>=z),a=rows[k-1],b=rows[k];
      const f=(z-a[0])/(b[0]-a[0]),y=lerp(a[2],b[2],f),w=lerp(a[1],b[1],f);
      const size=(croc?.102:compy?.031:.046)*(.89+.17*Math.sin(j*4.63)+(croc&&j%6===1?.46:0));
      const x=s*w*(lower?.708:.758);
      const gum=lower?y-gap*2.26:y+gap*1.72;
      const length=lower?size*.72:-size;
      spike(V(x,gum,z),V(x*1.065,gum+.6*length,z+.002),
        V(x*.982,gum+length,z-size*(croc?.057:.24)),size*.211,0xe1c693,lower?jaw:head,.85,true);
    }
  }
  if(croc){
    oval(V(0,.415,1.242),.295,.123,.251,0x401715,jaw,1);
    for(const s of sides){
      oval(V(.096*s,.568,2.331),.068,.047,.099,0x575636,head,1,.212);
      oval(V(.097*s,.609,2.351),.031,.012,.047,0x191d0f,head,2,.217);
      oval(V(.226*s,.683,1.24),.127,.106,.208,coat,head,1,.134);
      if(detail)sections([[1.211,.735,.021,.032,s*.205],[1.424,.607,.074,.048,s*.19],
        [1.626,.489,.05,.046,s*.168],[1.895,.49,.036,.024,s*.138],
        [2.095,.508,.032,.022,s*.121],[2.317,.565,.017,.016,s*.088]],0x777348,head);
    }
  }else{
    for(const s of sides){
      const x=compy?.051:.061,z=compy?1.192:1.149;
      oval(V(s*x,1.379,z),.017,.024,.042,0x664427,head,1,.213);
      oval(V(s*(x+.01),1.38,z+.006),.009,.012,.028,0x180f0c,head,2,.22);
      // The cheek and tendon fill the rear corner of the gape.
      const w=compy?.089:.107;
      oval(V(s*w,1.343,.776),.041,.079,.122,coat,head,3,.27);
      oval(V(s*w,1.312,.8),.031,.047,.101,0x704432,jaw,1,.13);
    }
  }
}

// A feather has a central ridge, dark vane roots, lighter edges and a
// swept tip. Both faces share the same joint as the underlying forearm.
export function plumage({rings},detail){
  const band=new T.Color(0xccaa75);
  return (root,tip,width,side,bone,tint,seed)=>{
    const axis=tip.clone().sub(root).normalize();
    const across=side.clone().addScaledVector(axis,-axis.dot(side)).normalize();
    const depth=V().crossVectors(axis,across);
    const steps=detail?7:4;
    rings(6,steps,(t,a,j)=>{
      const w=width*(.023+Math.sin(Math.PI*t**.72)**.71);
      return root.clone().lerp(tip,t).addScaledVector(across,w*Math.sin(a)*(1+.055*Math.cos(j*7+seed)))
        .addScaledVector(depth,w*(.18*Math.cos(a)+.37*t));
    },(c,i)=>{
      const t=Math.floor(i/6)/steps;
      c.setHex(tint).multiplyScalar(.31+.71*t+.12*Math.cos(i%6*2.094));
      if(t>.78&&t<1)c.lerp(band,.29);
    },bone,1);
  };
}
