import * as T from 'three';

// A facade is folded along its architectural bays. Mapping the source continuously
// across those folds keeps window frames and their masonry returns aligned.
export function facadeGeometry(kind){
  const bay=[0,.06,.11,.29,.34,.65,.7,.88,.93,1];
  const hotel=[0,.014,.025,.184,.198,.355,.367,.385,.615,.631,.645,.798,.81,.971,.984,1];
  const cafe=[0,.068,.085,.096,.416,.427,.443,.608,.625,.644,.949,.979,.991,1];
  const u=kind===6?cafe:kind===0?hotel:kind===4?bay:[0,.033,.19,.205,.385,.4,.595,.61,.79,.805,.968,1];
  const v=kind===6?[0,.219,.228,.249,.307,.316,.96,1]:kind===0?[0,.15,.158,.17,.244,.255,.31,.97,1]:[0,.023,.248,.263,.275,.307,.315,.957,.971,.988,1];
  const pos=[],uv=[],index=[];
  const upper=(s)=>{
    if(kind===4)return [0,0,.044,.044,.002,.002,.044,.044,0,0][u.indexOf(s)];
    if(kind===2||kind===6)return .007*Math.cos(s*Math.PI*4);
    return [0,.006,.006,-.004,-.004,.006,.006,-.004,-.004,.006,.006,0][u.indexOf(s)];
  };
  for(let face=0;face<4;face++){
    const a=face*Math.PI/2,cs=Math.cos(a),sn=Math.sin(a),start=pos.length/3;
    for(const t of v)for(const s of u){
      // Keep the hotel's continuous painted lintels straight from grazing angles.
      // The physical hotel cornice is a separate stone extrusion.
      const awning=(s>=.025&&s<=.355)||(s>=.645&&s<=.971);
      const canvasDepth=awning&&(t===.158||t===.17)?.043:awning&&t===.244?.004:0;
      const cafeBay=(s>=.085&&s<=.427)||(s>=.625&&s<=.979);
      const cafeDepth=cafeBay&&(t===.228||t===.249)?.041:cafeBay&&t===.307?.004:0;
      const relief=.5+(kind===6?cafeDepth:kind===4?(t>=.315?upper(s):0):kind===0?canvasDepth:upper(s)*.62);
      pos.push((s-.5)*cs+relief*sn,t,relief*cs-(s-.5)*sn);
      uv.push((kind%2)*.5+.002+s*.496,(kind%4<2?.5:0)+.002+t*.496);
    }
    for(let j=0;j<v.length-1;j++)for(let i=0;i<u.length-1;i++){
      const p=start+j*u.length+i;index.push(p,p+1,p+u.length,p+1,p+u.length+1,p+u.length);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(index);g.computeVertexNormals();return g;
}

export function makeTrees(foliage,canvasTexture){
  const leaf=new T.MeshLambertMaterial({map:foliage,alphaTest:.45,side:T.DoubleSide,color:0xe3e3c4});
  function trunkMaterial(palm){
    const map=canvasTexture(144,320,c=>{
      const pixels=c.createImageData(144,320);
      function hash(x,y){
        let n=Math.imul(x+47,374761393)+Math.imul(y+11,668265263);
        n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967296;
      }
      function noise(x,y){
        const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j;
        const a=hash(i,j)*(1-u)+hash(i+1,j)*u,b=hash(i,j+1)*(1-u)+hash(i+1,j+1)*u;
        return a*(1-v)+b*v;
      }
      for(let y=0;y<320;y++)for(let x=0;x<144;x++){
        const warp=noise(x/24,y/73),grain=(hash(x,y)-.5)*19;
        const fibre=noise(x/(palm?2:5)+3*warp,y/19)*14;
        const patches=noise(x/15+warp*2,y/25+warp*2);
        const scars=palm?Math.max(0,Math.sin(y*.49+warp*3)-.77)*28:Math.tanh((patches-.56)*12)*9;
        const grey=107+grain+fibre+patches*20-scars,k=(y*144+x)*4;
        pixels.data[k]=grey+11;pixels.data[k+1]=grey+4;pixels.data[k+2]=grey-8;pixels.data[k+3]=255;
      }
      c.putImageData(pixels,0,0);
    });
    map.wrapS=map.wrapT=T.RepeatWrapping;return new T.MeshLambertMaterial({map});
  }
  function form(palm,variant=0){
    const leaves={pos:[],uv:[],idx:[]},wood={pos:[],uv:[],idx:[]};
    function branch(base,tip,r0,r1){
      const axis=tip.clone().sub(base).normalize(),t=axis.clone().cross(new T.Vector3(0,0,1)).normalize(),b=axis.clone().cross(t),idx=wood.pos.length/3;
      for(let j=0;j<2;j++)for(let i=0;i<=8;i++){
        const a=i*Math.PI/4,r=j?r1:r0;
        const p=(j?tip:base).clone().addScaledVector(t,Math.cos(a)*r).addScaledVector(b,Math.sin(a)*r);
        wood.pos.push(p.x,p.y,p.z);wood.uv.push(i/8,j);
      }
      for(let i=0;i<8;i++){const k=idx+i;wood.idx.push(k,k+1,k+9,k+1,k+10,k+9);}
    }
    function spray(base,a,len,width,rise,droop,bank){
      const idx=leaves.pos.length/3;
      for(let i=0;i<=6;i++)for(let j=0;j<2;j++){
        const t=i/6,s=j-.5;
        const rad=t*len,side=width*s*Math.cos(bank),y=base.y+rise*t-droop*t*t+s*width*Math.sin(bank);
        leaves.pos.push(base.x+rad*Math.cos(a)-side*Math.sin(a),y,base.z+rad*Math.sin(a)+side*Math.cos(a));
        leaves.uv.push(.001+t*.998,(palm?.516:.002)+j*(palm?.48:.499));
      }
      for(let i=0;i<6;i++){const k=idx+2*i;leaves.idx.push(k,k+1,k+2,k+1,k+3,k+2);}
    }
    const point=(x,y,z)=>new T.Vector3(x,y,z);
    if(palm){
      const crown=point(.065,.85,.026),mid=point(.024,.43,.025);
      branch(point(0,0,0),mid,.022,.016);branch(mid,crown,.016,.014);
      branch(point(.061,.79,.026),crown,.022,.031);
      for(let i=0;i<21-variant*2;i++){
        const outer=i<13-variant; spray(crown,i*2.39996+variant*Math.sin(i*3.1)*.29,outer?.32+(i%3)*.018+variant*.029:.23+(i%3)*.018,outer?.146:.12,outer?.25:.45,outer?.34+(i%3)*.025:.36,(i%2?1:-1)*(.39+i%3*.14));
      }
    }else{
      const fork=point(.012,.35,.021);branch(point(0,0,0),fork,.028,.022);
      for(let i=0;i<9-variant;i++){
        const a=i*2.39996+variant*.35*Math.cos(i),high=i>5,r=high?.1:.188+variant*.038,e=point(r*Math.cos(a),high?.79:.61+(i%3)*.037,r*Math.sin(a));
        branch(fork,e,.019,.006);
        for(let j=0;j<6;j++){
          const ang=a+(j-2.5)*.62,spread=.19+(j%3)*.017;
          spray(e,ang,spread,.18,.08+(j%3)*.033,.055,(j%2?1:-1)*(.65+.13*(j%3)));
        }
      }
    }
    function geometry(s){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(s.pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(s.uv,2));g.setIndex(s.idx);g.computeVertexNormals();return g;}
    return {wood:geometry(wood),leaves:geometry(leaves),bark:trunkMaterial(palm)};
  }
  return {palm:[form(true),form(true,1)],plane:[form(false),form(false,1)],leaf};
}

export function makeRoadDetails(canvasTexture){
  const paint=canvasTexture(80,224,c=>{
    c.fillStyle='white';c.fillRect(0,0,80,224);
    let n=1942;const random=()=>((n=Math.imul(1664525,n)+1013904223>>>0)/4294967296);
    for(let i=0;i<1800;i++){
      const x=random()*80,y=random()*224,edge=x<8||x>72;
      c.fillStyle='rgba(49,51,54,'+(edge?.7:.12+random()*.42)+')';
      c.fillRect(x,y,1+random()*(edge?5:2),1+random()*3);
    }
  });
  const manhole=canvasTexture(192,192,c=>{
    c.fillStyle='#494b49';c.fillRect(0,0,192,192);
    for(let i=0;i<6;i++){c.strokeStyle=i%2?'#414241':'#7f7a70';c.lineWidth=2;c.beginPath();c.arc(96,96,93-i*2,0,Math.PI*2);c.stroke();}
    c.save();c.beginPath();c.arc(96,96,78,0,Math.PI*2);c.clip();c.translate(96,96);c.rotate(.58);
    for(let x=-84;x<=84;x+=12)for(let y=-84;y<=84;y+=12){c.fillStyle='#77756c';c.fillRect(x,y,7,3);c.fillStyle='#373a38';c.fillRect(x,y+3,7,2);}
    c.restore();c.fillStyle='#575850';c.fillRect(52,82,88,27);c.fillStyle='#aaa494';c.font='bold 13px sans-serif';c.textAlign='center';c.fillText('PALOMA',96,100);
  });
  const iron=new T.CircleGeometry(.5,32);iron.rotateX(-Math.PI/2);
  return {white:new T.MeshLambertMaterial({map:paint,color:0xf5edd5,emissive:0x282719,emissiveIntensity:.3}),yellow:new T.MeshLambertMaterial({map:paint,color:0xf2bd48,emissive:0x342308,emissiveIntensity:.34}),iron,cover:new T.MeshLambertMaterial({map:manhole})};
}
